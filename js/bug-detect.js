/* Orion Chat — Subtle Client-Side "Bug" Detection + Sender-Only Quick Report Pill */
import {
    auth,
    db,
    ref,
    push,
    set,
    orionState,
    CURRENT_APP_VERSION,
    CLOUDFLARE_FCM_WORKER_URL,
    BUG_REPORTS_CHANNEL_ID,
    getChatMessagesBasePath,
    showNotification,
} from './config.js';
import { dispatchBugReportToAppsScript } from './moderation.js';

const BUG_WORD_REGEX = /\bbug(s|gy|ged)?\b/i;
const RESOLVED_STORAGE_KEY = 'orion_quick_bug_resolved_v1';
const FORMAT_BUG_TIMEOUT_MS = 3500;

let resolvedMap = loadResolvedMap();
let observer = null;
let scanScheduled = false;

function loadResolvedMap() {
    try {
        const raw = localStorage.getItem(RESOLVED_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
        return {};
    }
}

function saveResolvedMap() {
    try {
        const keys = Object.keys(resolvedMap);
        if (keys.length > 300) {
            const trimmed = {};
            keys.slice(-250).forEach((k) => {
                trimmed[k] = resolvedMap[k];
            });
            resolvedMap = trimmed;
        }
        localStorage.setItem(RESOLVED_STORAGE_KEY, JSON.stringify(resolvedMap));
    } catch (_) {}
}

function getPlatformLabel() {
    if (window.Capacitor?.isNativePlatform?.()) {
        return window.Capacitor.getPlatform?.() || 'android';
    }
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'mobile-web' : 'web';
}

function getCurrentReporterName() {
    const u = window.currentUserData || {};
    return String(
        u.displayName || u.username || window.currentUsername || auth?.currentUser?.displayName || 'User'
    ).trim() || 'User';
}

async function formatBugWithWorkerFallback(rawText) {
    const cleanRaw = String(rawText || '').trim();
    const firstLine = cleanRaw.split(/\r?\n/)[0].trim();
    const fallback = {
        title: firstLine.length > 72 ? `${firstLine.slice(0, 69).trim()}...` : (firstLine || 'Bug report'),
        description: cleanRaw,
    };

    try {
        const idToken = await auth?.currentUser?.getIdToken?.();
        if (!idToken) return fallback;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), FORMAT_BUG_TIMEOUT_MS);
        try {
            const resp = await fetch(`${CLOUDFLARE_FCM_WORKER_URL}/format-bug`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${idToken}`,
                },
                signal: controller.signal,
                body: JSON.stringify({ text: cleanRaw }),
            });
            if (!resp.ok) return fallback;
            const data = await resp.json().catch(() => null);
            const title = String(data?.title || '').trim();
            const description = String(data?.description || '').trim();
            if (title && description && !title.includes('[object Object]') && !description.includes('[object Object]')) {
                return { title, description };
            }
        } finally {
            clearTimeout(timer);
        }
    } catch (_) {
        // Fallback silently to raw text on timeout/network failure
    }
    return fallback;
}

const BUG_ICON_SVG = '<svg class="orion-quick-bug-ico" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="6" width="8" height="14" rx="4"></rect><path d="M9 6V4a3 3 0 0 1 6 0v2"></path><path d="M4 13h4"></path><path d="M16 13h4"></path><path d="M5 8l3 2"></path><path d="M19 8l-3 2"></path><path d="M5 18l3-2"></path><path d="M19 18l-3-2"></path></svg>';

function setReportBtnLabel(btn, text, withIcon = true) {
    btn.innerHTML = withIcon
        ? `${BUG_ICON_SVG}<span>${text}</span>`
        : `<span>${text}</span>`;
}

export async function submitOrionBugReport({
    title = '',
    description = '',
    rawMessage = '',
    source = 'quick-chat-report',
    originChatId = '',
    originMessageId = '',
    errorCode = '',
    view = '',
} = {}) {
    const myUid = auth?.currentUser?.uid || '';
    if (!myUid) {
        throw new Error('Please sign in to submit a bug report.');
    }
    const basePath = getChatMessagesBasePath(BUG_REPORTS_CHANNEL_ID, myUid);
    if (!basePath) {
        throw new Error('Bug report path unavailable.');
    }
    const reporterName = getCurrentReporterName();
    const now = Date.now();
    const platform = getPlatformLabel();
    const appVersion = String(CURRENT_APP_VERSION || 'unknown');
    const cleanTitle = String(title || '').trim().slice(0, 140);
    const cleanDesc = String(description || rawMessage || '').trim().slice(0, 1400);
    const formattedText = cleanTitle && cleanDesc && cleanTitle !== cleanDesc
        ? `[Bug] ${cleanTitle}\n${cleanDesc}`
        : `[Bug] ${cleanDesc || cleanTitle || 'Bug report'}`;

    // Save to member's private writable node: bugReports/{uid}
    // (RTDB rules keep messages/channel_bug_reports admin-only, while bugReports/{uid} allows owner read/write.)
    const bugMsgRef = push(ref(db, basePath));
    await set(bugMsgRef, {
        sender_id: myUid,
        senderName: reporterName,
        text: formattedText.slice(0, 1500),
        timestamp: now,
        appVersion,
        platform,
        userAgent: String(navigator?.userAgent || '').slice(0, 240),
        viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
        reportedBy: myUid,
        reportedByName: reporterName,
        source: String(source || 'quick-chat-report'),
        category: 'bug',
        title: cleanTitle,
        description: cleanDesc,
        originChatId: String(originChatId || ''),
        originMessageId: String(originMessageId || ''),
        ...(errorCode ? { errorCode: String(errorCode).slice(0, 32) } : {}),
        ...(view ? { view: String(view).slice(0, 64) } : {}),
    });

    // Also log to Apps Script Bugs Doc via protected Worker route (non-blocking)
    dispatchBugReportToAppsScript({
        username: reporterName,
        message: formattedText,
        category: 'bug',
    }).catch(() => {});

    return { ok: true, id: bugMsgRef.key || '' };
}

window.submitOrionAutoBugReport = async function({
    errorMessage = '',
    errorCode = '',
    view = '',
    source = 'auto-failed-notif',
} = {}) {
    const cleanMsg = String(errorMessage || '').replace(/\s+/g, ' ').trim().slice(0, 400);
    if (!cleanMsg) return { ok: false, reason: 'empty' };
    const codePart = errorCode ? ` (${errorCode})` : '';
    const shortMsg = cleanMsg.length > 72 ? `${cleanMsg.slice(0, 69)}…` : cleanMsg;
    const title = `[Auto] Failed notification${codePart}: ${shortMsg}`;
    const descLines = [
        `Error: ${cleanMsg}`,
        errorCode ? `Code: ${errorCode}` : '',
        view ? `View: ${view}` : '',
        `Version: ${String(CURRENT_APP_VERSION || 'unknown')}`,
        `Platform: ${getPlatformLabel()}`,
        `Viewport: ${window.innerWidth || 0}x${window.innerHeight || 0}`,
    ].filter(Boolean);
    return submitOrionBugReport({
        title,
        description: descLines.join('\n'),
        rawMessage: cleanMsg,
        source,
        errorCode,
        view,
    });
};

async function submitQuickBugReport(msgId, rawText, pillEl, reportBtn) {
    const myUid = auth?.currentUser?.uid || '';
    if (!myUid || !msgId || !rawText) return;

    reportBtn.disabled = true;
    setReportBtnLabel(reportBtn, 'Reporting…', false);
    pillEl.classList.add('is-busy');

    try {
        const { title, description } = await formatBugWithWorkerFallback(rawText);
        await submitOrionBugReport({
            title,
            description,
            rawMessage: rawText,
            source: 'quick-chat-report',
            originChatId: orionState?.currentChatId || '',
            originMessageId: msgId,
            view: 'chat',
        });

        resolvedMap[msgId] = 'reported';
        saveResolvedMap();

        pillEl.classList.remove('is-busy');
        pillEl.classList.add('is-reported');
        setReportBtnLabel(reportBtn, '✓ Reported', false);
        reportBtn.disabled = true;
        const dismissBtn = pillEl.querySelector('.orion-quick-bug-dismiss');
        if (dismissBtn) dismissBtn.style.display = 'none';

        showNotification('Saved to Bugs & Suggestions', 'success', null, { reportable: false });
    } catch (err) {
        pillEl.classList.remove('is-busy');
        reportBtn.disabled = false;
        setReportBtnLabel(reportBtn, 'Report', true);
        showNotification(`Could not save bug report: ${err?.message || 'try again'}`, 'error', null, { reportable: false });
    }
}

function createBugPill(msgId, rawText, state) {
    const pill = document.createElement('div');
    pill.className = 'orion-quick-bug-pill';
    pill.dataset.bugMsgId = msgId;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'orion-quick-bug-btn';

    if (state === 'reported') {
        pill.classList.add('is-reported');
        setReportBtnLabel(btn, '✓ Reported', false);
        btn.disabled = true;
        pill.appendChild(btn);
        return pill;
    }

    setReportBtnLabel(btn, 'Report', true);
    btn.setAttribute('aria-label', 'Report this message as a bug to Bugs & Suggestions');
    btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        submitQuickBugReport(msgId, rawText, pill, btn);
    });

    const dismissBtn = document.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'orion-quick-bug-dismiss';
    dismissBtn.setAttribute('aria-label', 'Dismiss bug report suggestion');
    dismissBtn.textContent = '×';
    dismissBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        resolvedMap[msgId] = 'dismissed';
        saveResolvedMap();
        pill.remove();
    });

    pill.appendChild(btn);
    pill.appendChild(dismissBtn);
    return pill;
}

function inspectMessageNode(wrap) {
    if (!wrap || wrap.nodeType !== 1) return;
    if (!wrap.dataset?.msgId) return;

    const activeChatId = orionState?.currentChatId || '';
    if (activeChatId === BUG_REPORTS_CHANNEL_ID) return;

    const myUid = auth?.currentUser?.uid || '';
    if (!myUid) return;

    // Sender ONLY — other participants never see the hint
    const senderUid = wrap.dataset.senderId || '';
    if (!senderUid || senderUid !== myUid) return;

    if (wrap.dataset.isSpecial === '1') return;
    if (wrap.classList.contains('system-msg') || wrap.classList.contains('is-deleted')) return;

    const msgId = wrap.dataset.msgId;
    if (resolvedMap[msgId] === 'dismissed') return;

    if (wrap.querySelector('.orion-quick-bug-pill')) return;

    const rawText = String(wrap.dataset.textValue || '').trim();
    if (!rawText || !BUG_WORD_REGEX.test(rawText)) return;

    const pill = createBugPill(msgId, rawText, resolvedMap[msgId]);
    wrap.classList.add('has-quick-bug-hint');
    // Mount strictly inside the message content column — never underneath the avatar
    const contentCol = wrap.querySelector('.msg-content-col') || wrap.querySelector('.msg-body') || wrap.querySelector('.message-content');
    if (contentCol) {
        contentCol.appendChild(pill);
    } else {
        wrap.appendChild(pill);
    }
}

function scanMessagesContainer() {
    scanScheduled = false;
    const container = document.getElementById('messages-container');
    if (!container) return;
    const nodes = container.querySelectorAll('[data-msg-id]');
    for (let i = 0; i < nodes.length; i++) {
        inspectMessageNode(nodes[i]);
    }
}

function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(scanMessagesContainer);
}

function initBugDetect() {
    const container = document.getElementById('messages-container');
    if (container && !observer) {
        observer = new MutationObserver((mutations) => {
            for (let i = 0; i < mutations.length; i++) {
                const m = mutations[i];
                if (m.addedNodes && m.addedNodes.length > 0) {
                    scheduleScan();
                    return;
                }
            }
        });
        observer.observe(container, { childList: true, subtree: false });
    }
    scheduleScan();

    window.Orion = window.Orion || {};
    window.Orion.bugDetect = {
        scan: scanMessagesContainer,
    };
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBugDetect, { once: true });
} else {
    initBugDetect();
}
