/* Orion Chat — Private Summarize Chat ("Catch Me Up") via Cloudflare Workers AI */
import {
    auth,
    orionState,
    allChatsStore,
    CLOUDFLARE_FCM_WORKER_URL,
    escapeHTML,
    showNotification,
    isSavedMessagesChatId,
} from './config.js';

const SUMMARY_CACHE_PREFIX = 'orion_summary_v1:';
const CATCHUP_MIN_UNREAD = 8;

let activeSummaryScope = 'last25';
let activeSummaryChatId = '';
let activeSummaryTextForCopy = '';
let activeUnreadCountForChat = 0;
let dismissBannerForChat = new Set();
let activeAbortController = null;

function getSafeUserName() {
    const u = window.currentUserData || {};
    return String(u.displayName || u.username || window.currentUsername || auth?.currentUser?.displayName || 'You').trim() || 'You';
}

function getChatMeta(chatId) {
    if (!chatId) return {};
    return allChatsStore?.get?.(chatId) || (chatId === orionState?.currentChatId ? orionState?.currentChatData : null) || {};
}

function isGroupChat(chatId, meta) {
    if (!chatId) return false;
    return Boolean(
        meta?.isGroup ||
        meta?.isChannel ||
        meta?.groupId ||
        meta?.type === 'channel' ||
        String(chatId).startsWith('group_') ||
        String(chatId).startsWith('channel_')
    );
}

function getChatDisplayTitle(chatId, meta) {
    const headerTitle = document.getElementById('chat-title-text')?.textContent?.trim();
    return String(meta?.groupName || meta?.title || meta?.name || headerTitle || 'Chat').trim();
}

function getChatUnreadCount(chatId) {
    if (!chatId) return 0;
    try {
        const meta = getChatMeta(chatId);
        const raw = Number(meta?.unreadCount || meta?.unread || 0);
        if (Number.isFinite(raw) && raw > 0) return Math.floor(raw);
        const el = document.querySelector(`#chats-list .chat-link[data-chat-id="${CSS.escape(chatId)}"] .unread-badge, #chats-list .chat-link[data-chat-id="${CSS.escape(chatId)}"] .o2-unread-pill`);
        if (el) {
            const parsed = parseInt(String(el.textContent || '').replace(/[^\d]/g, ''), 10);
            if (Number.isFinite(parsed) && parsed > 0) return parsed;
        }
    } catch (_) {}
    return 0;
}

function formatMessageForSummary(m) {
    if (!m || typeof m !== 'object') return null;
    if (m.deleted || m.isDeleted || m.type === 'deleted') return null;
    const sender = String(m.sender_name || m.senderName || m.sender || 'Someone').trim() || 'Someone';
    const ts = Number(m.timestamp || m.createdAt || 0);
    const rawText = String(m.text || m.caption || '').trim();
    const parts = [];
    if (m.imageUrl || m.type === 'image') parts.push('[Photo]');
    if (m.videoUrl || m.type === 'video') parts.push('[Video]');
    if (m.audioUrl || m.voiceUrl || m.type === 'audio' || m.type === 'voice') parts.push('[Voice note]');
    if (m.fileUrl || m.type === 'file') parts.push(m.fileName ? `[File: ${String(m.fileName).slice(0, 48)}]` : '[File]');
    if (rawText) parts.push(rawText);
    const text = parts.join(' ').trim();
    if (!text) return null;
    return {
        id: String(m.id || m.key || `${ts}_${text.slice(0, 12)}`),
        sender,
        text,
        ts,
        type: String(m.type || 'text'),
    };
}

function collectChatMessages(chatId) {
    const rawList = [];
    try {
        const stored = window.Orion?.store?.getMessages?.(chatId);
        if (Array.isArray(stored) && stored.length > 0) {
            stored.forEach((m) => rawList.push(m));
        }
    } catch (_) {}

    if (rawList.length === 0) {
        try {
            const cached = window.chatMessageCache?.get?.(chatId);
            if (Array.isArray(cached)) {
                cached.forEach((m) => rawList.push(m));
            }
        } catch (_) {}
    }

    // Fallback to live DOM messages if store/cache is empty
    if (rawList.length === 0) {
        document.querySelectorAll('#messages-container .message-item').forEach((el) => {
            if (el.classList.contains('is-deleted')) return;
            const sender = el.querySelector('.message-sender, .msg-author, .sender-name')?.textContent?.trim() || 'Someone';
            const textEl = el.querySelector('.message-text, .msg-text');
            let text = textEl ? textEl.textContent.trim() : '';
            if (!text) {
                if (el.querySelector('video')) text = '[Video]';
                else if (el.querySelector('img:not(.avatar):not(.message-avatar)')) text = '[Photo]';
                else if (el.querySelector('audio')) text = '[Voice note]';
                else if (el.querySelector('.chat-file-card')) text = '[File]';
            }
            if (text) {
                rawList.push({
                    id: el.dataset.messageId || el.dataset.msgId || `${sender}_${text.slice(0, 16)}`,
                    sender,
                    text,
                    ts: Number(el.dataset.timestamp || 0),
                    type: 'text',
                });
            }
        });
    }

    const formatted = rawList.map(formatMessageForSummary).filter(Boolean);
    formatted.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    return formatted;
}

function sliceMessagesByScope(messages, scope, unreadCount) {
    if (!messages.length) return { items: [], label: 'Recent' };
    if (scope === 'unread' && unreadCount > 0) {
        const n = Math.min(80, Math.max(unreadCount, 1));
        return { items: messages.slice(-n), label: `Unread (${n})` };
    }
    if (scope === 'today') {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const todayItems = messages.filter((m) => m.ts >= startOfDay.getTime());
        return { items: todayItems.slice(-80), label: 'Today' };
    }
    if (scope === 'last50') {
        return { items: messages.slice(-50), label: 'Last 50' };
    }
    return { items: messages.slice(-25), label: 'Last 25' };
}

function getCacheKey(chatId, scope, lastMsgId) {
    return `${SUMMARY_CACHE_PREFIX}${chatId}:${scope}:${lastMsgId || 'none'}`;
}

function renderLoading(bodyEl) {
    bodyEl.innerHTML = `
        <div class="orion-summary-shimmer" aria-busy="true" aria-label="Generating summary">
            <div class="orion-sum-skel" style="width: 46%; height: 14px;"></div>
            <div class="orion-sum-skel" style="width: 96%;"></div>
            <div class="orion-sum-skel" style="width: 88%;"></div>
            <div class="orion-sum-skel" style="width: 72%; margin-top: 10px;"></div>
            <div class="orion-sum-skel" style="width: 84%;"></div>
            <div class="orion-sum-skel" style="width: 65%;"></div>
        </div>
    `;
}

function renderMessageNote(bodyEl, metaEl, copyBtn, text, isError = false) {
    bodyEl.innerHTML = `<div class="orion-summary-note ${isError ? 'is-error' : ''}">${escapeHTML(text)}</div>`;
    if (isError && typeof window.createOrionAutoReportButton === 'function') {
        const noteEl = bodyEl.querySelector('.orion-summary-note');
        const btn = window.createOrionAutoReportButton(text, { view: 'summarize', source: 'auto-failed-notif' });
        if (noteEl && btn) {
            noteEl.appendChild(document.createTextNode(' '));
            noteEl.appendChild(btn);
        }
    }
    metaEl.textContent = 'Private to you';
    copyBtn.disabled = true;
    activeSummaryTextForCopy = '';
}

function toCleanString(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') {
        const s = v.trim();
        return s.includes('[object Object]') ? '' : s;
    }
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return v.map(toCleanString).filter(Boolean).join(' ').trim();
    if (typeof v === 'object') {
        const preferred = v.text ?? v.summary ?? v.overview ?? v.content ?? v.tldr ?? v.message;
        if (preferred !== undefined) return toCleanString(preferred);
        return Object.values(v).map(toCleanString).filter(Boolean).join(' • ').trim();
    }
    return '';
}

function unwrapSummaryPayload(data) {
    const src = (data?.summary && typeof data.summary === 'object') ? data.summary : (data || {});
    const toList = (arr) => Array.isArray(arr) ? arr.map(toCleanString).filter(Boolean) : [];
    return {
        tldr: toCleanString(src.tldr ?? src.summary ?? src.overview),
        keyPoints: toList(src.keyPoints ?? src.key_points),
        mentionsForYou: toList(src.mentionsForYou ?? src.mentions_for_you),
        linksOrPlans: toList(src.linksOrPlans ?? src.links_or_plans),
        messageCount: Number(data?.messageCount ?? data?.count ?? 0) || 0,
    };
}

function isValidCachedSummary(data) {
    const unwrapped = unwrapSummaryPayload(data);
    return Boolean(unwrapped.tldr && typeof unwrapped.tldr === 'string' && !unwrapped.tldr.includes('[object Object]'));
}

function renderSummary(bodyEl, metaEl, copyBtn, data) {
    const parsed = unwrapSummaryPayload(data);
    const tldr = parsed.tldr;
    const keyPoints = parsed.keyPoints;
    const mentionsForYou = parsed.mentionsForYou;
    const linksOrPlans = parsed.linksOrPlans;
    const count = parsed.messageCount;

    const sections = [];
    if (tldr) {
        sections.push(`
            <div class="orion-summary-section">
                <div class="orion-summary-label">TL;DR</div>
                <p class="orion-summary-tldr">${escapeHTML(tldr)}</p>
            </div>
        `);
    }
    if (keyPoints.length > 0) {
        sections.push(`
            <div class="orion-summary-section">
                <div class="orion-summary-label">Key Points</div>
                <ul class="orion-summary-list">${keyPoints.map((p) => `<li>${escapeHTML(p)}</li>`).join('')}</ul>
            </div>
        `);
    }
    if (mentionsForYou.length > 0) {
        sections.push(`
            <div class="orion-summary-section is-mention">
                <div class="orion-summary-label">Mentions / For You</div>
                <ul class="orion-summary-list">${mentionsForYou.map((p) => `<li>${escapeHTML(p)}</li>`).join('')}</ul>
            </div>
        `);
    }
    if (linksOrPlans.length > 0) {
        sections.push(`
            <div class="orion-summary-section">
                <div class="orion-summary-label">Plans &amp; Links</div>
                <ul class="orion-summary-list">${linksOrPlans.map((p) => `<li>${escapeHTML(p)}</li>`).join('')}</ul>
            </div>
        `);
    }

    bodyEl.innerHTML = sections.join('') || '<div class="orion-summary-note">Nothing notable to summarize in this range.</div>';
    metaEl.textContent = `Summarized ${count || 0} messages • Private to you`;

    const copyLines = [];
    if (tldr) copyLines.push(`TL;DR: ${tldr}`);
    if (keyPoints.length) copyLines.push('\nKey Points:\n' + keyPoints.map((p) => `• ${p}`).join('\n'));
    if (mentionsForYou.length) copyLines.push('\nFor You:\n' + mentionsForYou.map((p) => `• ${p}`).join('\n'));
    if (linksOrPlans.length) copyLines.push('\nPlans & Links:\n' + linksOrPlans.map((p) => `• ${p}`).join('\n'));
    activeSummaryTextForCopy = copyLines.join('\n').trim();
    copyBtn.disabled = !activeSummaryTextForCopy;
}

function updateScopeButtons(unreadCount) {
    document.querySelectorAll('#orion-summary-scopes .orion-summary-scope-pill').forEach((btn) => {
        const s = btn.dataset.scope;
        if (s === 'unread') {
            btn.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
            btn.textContent = unreadCount > 0 ? `Unread (${unreadCount})` : 'Unread';
        }
        btn.classList.toggle('is-active', s === activeSummaryScope);
    });
}

async function generateSummary(scope) {
    const bodyEl = document.getElementById('orion-summary-body');
    const metaEl = document.getElementById('orion-summary-meta');
    const copyBtn = document.getElementById('orion-summary-copy-btn');
    if (!bodyEl || !metaEl || !copyBtn) return;

    const chatId = activeSummaryChatId || orionState?.currentChatId;
    if (!chatId) {
        renderMessageNote(bodyEl, metaEl, copyBtn, 'Open a conversation first to summarize it.');
        return;
    }

    activeSummaryScope = scope || activeSummaryScope || 'last25';
    updateScopeButtons(activeUnreadCountForChat);

    const allMsgs = collectChatMessages(chatId);
    const { items, label } = sliceMessagesByScope(allMsgs, activeSummaryScope, activeUnreadCountForChat);
    if (items.length < 3) {
        renderMessageNote(bodyEl, metaEl, copyBtn, `Not enough text messages in "${label}" yet (need at least 3). Try a wider range.`);
        return;
    }

    const lastMsgId = items[items.length - 1]?.id || String(items.length);
    const cacheKey = getCacheKey(chatId, activeSummaryScope, lastMsgId);
    try {
        const cachedRaw = sessionStorage.getItem(cacheKey);
        if (cachedRaw) {
            const cachedData = JSON.parse(cachedRaw);
            if (isValidCachedSummary(cachedData)) {
                renderSummary(bodyEl, metaEl, copyBtn, cachedData);
                return;
            }
            sessionStorage.removeItem(cacheKey);
        }
    } catch (_) {
        try { sessionStorage.removeItem(cacheKey); } catch (__) {}
    }

    if (activeAbortController) {
        try { activeAbortController.abort(); } catch (_) {}
    }
    activeAbortController = new AbortController();
    renderLoading(bodyEl);
    metaEl.textContent = `Summarizing ${items.length} messages...`;
    copyBtn.disabled = true;

    try {
        const idToken = await auth?.currentUser?.getIdToken?.();
        if (!idToken) {
            renderMessageNote(bodyEl, metaEl, copyBtn, 'SUM-02: Please sign in again to generate a summary.', true);
            return;
        }
        const meta = getChatMeta(chatId);
        const resp = await fetch(`${CLOUDFLARE_FCM_WORKER_URL}/summarize`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
            },
            signal: activeAbortController.signal,
            body: JSON.stringify({
                chatTitle: getChatDisplayTitle(chatId, meta),
                isGroup: isGroupChat(chatId, meta),
                currentUserName: getSafeUserName(),
                scopeLabel: label,
                messages: items.map(({ sender, text, ts, type }) => ({ sender, text, ts, type })),
            }),
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || data?.error) {
            renderMessageNote(bodyEl, metaEl, copyBtn, data?.error || `SUM-04: Summary failed (HTTP ${resp.status})`, true);
            return;
        }

        if (isValidCachedSummary(data)) {
            try {
                sessionStorage.setItem(cacheKey, JSON.stringify(data));
            } catch (_) {}
        }
        renderSummary(bodyEl, metaEl, copyBtn, data);
    } catch (err) {
        if (err?.name === 'AbortError') return;
        renderMessageNote(bodyEl, metaEl, copyBtn, `SUM-04: Could not reach summary service (${err?.message || 'network error'}).`, true);
    } finally {
        activeAbortController = null;
    }
}

function openSummaryDrawer(preferredScope = '') {
    const backdrop = document.getElementById('orion-summary-backdrop');
    const subtitleEl = document.getElementById('orion-summary-subtitle');
    const chatId = orionState?.currentChatId;
    if (!backdrop || !chatId) return;

    activeSummaryChatId = chatId;
    const meta = getChatMeta(chatId);
    if (subtitleEl) subtitleEl.textContent = `${getChatDisplayTitle(chatId, meta)} • Private recap`;

    if (preferredScope) {
        activeSummaryScope = preferredScope;
    } else if (activeUnreadCountForChat >= 3) {
        activeSummaryScope = 'unread';
    } else {
        activeSummaryScope = 'last25';
    }

    backdrop.style.display = 'flex';
    const banner = document.getElementById('orion-catchup-banner');
    if (banner) banner.style.display = 'none';
    generateSummary(activeSummaryScope);
}

function closeSummaryDrawer() {
    const backdrop = document.getElementById('orion-summary-backdrop');
    if (backdrop) backdrop.style.display = 'none';
    if (activeAbortController) {
        try { activeAbortController.abort(); } catch (_) {}
        activeAbortController = null;
    }
}

function syncHeaderSummarizeButton(chatId) {
    const btn = document.getElementById('chat-summarize-btn');
    if (!btn) return;
    const hide = !chatId || isSavedMessagesChatId?.(chatId);
    btn.style.display = hide ? 'none' : 'inline-flex';
}

function onChatOpened(chatId) {
    syncHeaderSummarizeButton(chatId);
    const banner = document.getElementById('orion-catchup-banner');
    const labelEl = document.getElementById('orion-catchup-label');
    if (!banner || !labelEl) return;

    if (!chatId || isSavedMessagesChatId?.(chatId)) {
        banner.style.display = 'none';
        activeUnreadCountForChat = 0;
        return;
    }

    const unread = getChatUnreadCount(chatId);
    activeUnreadCountForChat = unread;
    if (unread >= CATCHUP_MIN_UNREAD && !dismissBannerForChat.has(chatId)) {
        labelEl.textContent = `Catch me up (${unread} unread)`;
        banner.style.display = 'flex';
    } else {
        banner.style.display = 'none';
    }
}

function initSummarizeUi() {
    const headerBtn = document.getElementById('chat-summarize-btn');
    const catchupBtn = document.getElementById('orion-catchup-trigger-btn');
    const catchupDismissBtn = document.getElementById('orion-catchup-dismiss-btn');
    const backdrop = document.getElementById('orion-summary-backdrop');
    const closeBtn = document.getElementById('orion-summary-close-btn');
    const doneBtn = document.getElementById('orion-summary-done-btn');
    const copyBtn = document.getElementById('orion-summary-copy-btn');

    headerBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        openSummaryDrawer('');
    });
    catchupBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        openSummaryDrawer('unread');
    });
    catchupDismissBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const cid = orionState?.currentChatId;
        if (cid) dismissBannerForChat.add(cid);
        const banner = document.getElementById('orion-catchup-banner');
        if (banner) banner.style.display = 'none';
    });

    closeBtn?.addEventListener('click', closeSummaryDrawer);
    doneBtn?.addEventListener('click', closeSummaryDrawer);
    backdrop?.addEventListener('click', (e) => {
        if (e.target === backdrop) closeSummaryDrawer();
    });

    copyBtn?.addEventListener('click', async () => {
        if (!activeSummaryTextForCopy) return;
        try {
            await navigator.clipboard.writeText(activeSummaryTextForCopy);
            showNotification?.('Summary copied', 'success');
        } catch (_) {
            showNotification?.('Could not copy summary', 'error');
        }
    });

    document.querySelectorAll('#orion-summary-scopes .orion-summary-scope-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            const s = btn.dataset.scope;
            if (s) generateSummary(s);
        });
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && backdrop && backdrop.style.display !== 'none') {
            closeSummaryDrawer();
        }
    });

    window.OrionSummarize = {
        onChatOpened,
        open: openSummaryDrawer,
        close: closeSummaryDrawer,
    };
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSummarizeUi, { once: true });
} else {
    initSummarizeUi();
}
