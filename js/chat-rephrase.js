/* Orion Chat — Premium AI Rephrase via Cloudflare Workers AI */
import {
    auth,
    orionState,
    CLOUDFLARE_FCM_WORKER_URL,
    showNotification,
} from './config.js';

const TONES = [
    { id: 'diplomatic', label: 'Diplomatic' },
    { id: 'articulate', label: 'Articulate' },
    { id: 'professional', label: 'Professional' },
    { id: 'calm', label: 'Calm' },
];

let activeTone = 'diplomatic';
let sourceDraft = '';
let latestRephrased = '';
let undoOriginalDraft = null;
let undoExpectedText = null;
let isApplyingProgrammaticInput = false;
let activeAbortController = null;
let isCardOpen = false;
let isLoading = false;

function isUserPremiumEligible() {
    try {
        if (typeof window.hasActivePremium === 'function' && window.currentUserData) {
            return Boolean(window.hasActivePremium(window.currentUserData));
        }
        if (typeof window.isGlobalAdmin === 'function' && window.isGlobalAdmin()) {
            return true;
        }
        return Boolean(orionState?.isCurrentUserPremium);
    } catch (_) {
        return Boolean(orionState?.isCurrentUserPremium);
    }
}

function getComposerEls() {
    return {
        input: document.getElementById('message-input'),
        btn: document.getElementById('orion-rephrase-btn'),
        card: document.getElementById('orion-rephrase-card'),
        preview: document.getElementById('orion-rephrase-preview'),
        shimmer: document.getElementById('orion-rephrase-shimmer'),
        errorEl: document.getElementById('orion-rephrase-error'),
        toneRow: document.getElementById('orion-rephrase-tones'),
        useBtn: document.getElementById('orion-rephrase-use-btn'),
        retryBtn: document.getElementById('orion-rephrase-retry-btn'),
        cancelBtn: document.getElementById('orion-rephrase-cancel-btn'),
        closeBtn: document.getElementById('orion-rephrase-close-btn'),
        undoPill: document.getElementById('orion-rephrase-undo-pill'),
        undoBtn: document.getElementById('orion-rephrase-undo-btn'),
        undoDismissBtn: document.getElementById('orion-rephrase-undo-dismiss-btn'),
        sendBtn: document.getElementById('send-btn'),
    };
}

function toSafePlainText(val) {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string') {
        const s = val.trim();
        return s.includes('[object Object]') ? '' : s;
    }
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) return val.map(toSafePlainText).filter(Boolean).join(' ').trim();
    if (typeof val === 'object') {
        const preferred = val.rephrased ?? val.text ?? val.content ?? val.message ?? val.output;
        if (preferred !== undefined) return toSafePlainText(preferred);
    }
    return '';
}

function openPremiumUpsell() {
    try {
        showNotification('AI Rephrase is an Orion Premium feature. Support Orion to unlock!', 'info');
    } catch (_) {}
    const paymentModal = document.getElementById('payment-modal');
    if (paymentModal) paymentModal.style.display = 'flex';
}

function syncButtonState() {
    const { btn } = getComposerEls();
    if (!btn) return;
    const isPrem = isUserPremiumEligible();
    btn.classList.toggle('is-locked', !isPrem);
    btn.classList.toggle('is-active', isCardOpen);
    btn.setAttribute(
        'title',
        isPrem ? 'AI Rephrase' : 'AI Rephrase (Orion Premium)'
    );
    btn.setAttribute(
        'aria-label',
        isPrem ? 'AI Rephrase message' : 'AI Rephrase (Orion Premium feature)'
    );
}

function syncTonePills() {
    const { toneRow } = getComposerEls();
    if (!toneRow) return;
    toneRow.querySelectorAll('.orion-rephrase-tone-pill').forEach((pill) => {
        const active = pill.dataset.tone === activeTone;
        pill.classList.toggle('is-active', active);
        pill.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
}

function setLoadingState(loading) {
    isLoading = loading;
    const { shimmer, preview, errorEl, useBtn, retryBtn } = getComposerEls();
    if (shimmer) shimmer.style.display = loading ? 'flex' : 'none';
    if (preview) preview.style.display = loading ? 'none' : (latestRephrased ? 'block' : 'none');
    if (loading && errorEl) {
        errorEl.style.display = 'none';
        errorEl.textContent = '';
    }
    if (useBtn) useBtn.disabled = loading || !latestRephrased;
    if (retryBtn) retryBtn.disabled = loading;
}

function showRephraseError(msg) {
    const { errorEl, preview, useBtn, shimmer } = getComposerEls();
    if (shimmer) shimmer.style.display = 'none';
    if (preview) preview.style.display = 'none';
    if (errorEl) {
        errorEl.textContent = msg;
        errorEl.style.display = 'block';
    }
    if (useBtn) useBtn.disabled = true;
}

function hideUndoPill() {
    undoOriginalDraft = null;
    undoExpectedText = null;
    const { undoPill } = getComposerEls();
    if (undoPill) undoPill.style.display = 'none';
}

function showUndoPill(originalText, appliedText) {
    undoOriginalDraft = originalText;
    undoExpectedText = appliedText;
    const { undoPill } = getComposerEls();
    if (undoPill) undoPill.style.display = 'flex';
}

function closeCard(silent = false) {
    if (activeAbortController) {
        try { activeAbortController.abort(); } catch (_) {}
        activeAbortController = null;
    }
    isCardOpen = false;
    isLoading = false;
    const { card } = getComposerEls();
    if (card) card.style.display = 'none';
    syncButtonState();
    if (!silent) {
        const { input } = getComposerEls();
        try { input?.focus?.({ preventScroll: true }); } catch (_) {}
    }
}

async function runRephrase({ tone = activeTone, retry = false } = {}) {
    const { preview, errorEl } = getComposerEls();
    if (!isUserPremiumEligible()) {
        closeCard(true);
        openPremiumUpsell();
        return;
    }
    const text = String(sourceDraft || '').trim();
    if (text.length < 3) {
        showRephraseError('REP-01: Type at least 3 characters to rephrase.');
        return;
    }
    if (text.length > 1500) {
        showRephraseError('REP-01: Message must be 1,500 characters or fewer to rephrase.');
        return;
    }

    activeTone = TONES.some((t) => t.id === tone) ? tone : 'diplomatic';
    syncTonePills();

    if (activeAbortController) {
        try { activeAbortController.abort(); } catch (_) {}
    }
    activeAbortController = new AbortController();
    latestRephrased = '';
    setLoadingState(true);

    try {
        const idToken = await auth?.currentUser?.getIdToken?.();
        if (!idToken) {
            showRephraseError('REP-02: Please sign in again to use AI Rephrase.');
            return;
        }

        const resp = await fetch(`${CLOUDFLARE_FCM_WORKER_URL}/rephrase`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
            },
            signal: activeAbortController.signal,
            body: JSON.stringify({
                text,
                tone: activeTone,
                retry: Boolean(retry),
            }),
        });

        const data = await resp.json().catch(() => ({}));
        if (resp.status === 403 || data?.code === 'REP-03') {
            closeCard(true);
            openPremiumUpsell();
            return;
        }
        if (!resp.ok || data?.error) {
            showRephraseError(
                toSafePlainText(data?.error) || `REP-05: Could not rephrase message (HTTP ${resp.status}).`
            );
            return;
        }

        const cleaned = toSafePlainText(data?.rephrased);
        if (!cleaned) {
            showRephraseError('REP-05: AI returned an empty response. Please try again.');
            return;
        }

        latestRephrased = cleaned;
        if (errorEl) {
            errorEl.style.display = 'none';
            errorEl.textContent = '';
        }
        if (preview) {
            preview.textContent = cleaned;
            preview.style.display = 'block';
        }
        setLoadingState(false);
    } catch (err) {
        if (err?.name === 'AbortError') return;
        showRephraseError(
            `REP-05: Could not reach AI service (${err?.message || 'network error'}).`
        );
    } finally {
        activeAbortController = null;
        isLoading = false;
    }
}

function applyTextToComposer(text) {
    const { input } = getComposerEls();
    if (!input) return;
    isApplyingProgrammaticInput = true;
    input.value = text;
    try {
        input.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (_) {}
    isApplyingProgrammaticInput = false;
    try {
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
    } catch (_) {}
}

function openCard() {
    if (!isUserPremiumEligible()) {
        openPremiumUpsell();
        return;
    }
    const { input, card } = getComposerEls();
    if (!input || !card) return;

    const currentDraft = String(input.value || '').trim();
    if (currentDraft.length < 3) {
        showNotification('Type at least 3 characters to rephrase.', 'info');
        try { input.focus({ preventScroll: true }); } catch (_) {}
        return;
    }
    if (currentDraft.length > 1500) {
        showNotification('Message is too long to rephrase (max 1,500 characters).', 'info');
        return;
    }

    sourceDraft = String(input.value || '');
    latestRephrased = '';
    isCardOpen = true;
    card.style.display = 'flex';
    syncButtonState();
    runRephrase({ tone: activeTone, retry: false });
}

function handleUseClick() {
    if (!latestRephrased || isLoading) return;
    const original = sourceDraft;
    const applied = latestRephrased;
    applyTextToComposer(applied);
    showUndoPill(original, applied);
    closeCard(false);
}

function handleUndoClick() {
    if (undoOriginalDraft === null) return;
    const original = undoOriginalDraft;
    hideUndoPill();
    applyTextToComposer(original);
}

function bindEvents() {
    const els = getComposerEls();
    if (els.btn && !els.btn.dataset.orionRephraseBound) {
        els.btn.dataset.orionRephraseBound = '1';
        els.btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isCardOpen) {
                closeCard(false);
            } else {
                openCard();
            }
        });
    }

    if (els.toneRow && !els.toneRow.dataset.orionRephraseBound) {
        els.toneRow.dataset.orionRephraseBound = '1';
        els.toneRow.addEventListener('click', (e) => {
            const pill = e.target.closest('.orion-rephrase-tone-pill');
            if (!pill) return;
            const tone = pill.dataset.tone;
            if (!tone) return;
            if (tone === activeTone && latestRephrased && !isLoading) return;
            runRephrase({ tone, retry: false });
        });
    }

    if (els.useBtn && !els.useBtn.dataset.orionRephraseBound) {
        els.useBtn.dataset.orionRephraseBound = '1';
        els.useBtn.addEventListener('click', handleUseClick);
    }

    if (els.retryBtn && !els.retryBtn.dataset.orionRephraseBound) {
        els.retryBtn.dataset.orionRephraseBound = '1';
        els.retryBtn.addEventListener('click', () => {
            runRephrase({ tone: activeTone, retry: true });
        });
    }

    if (els.cancelBtn && !els.cancelBtn.dataset.orionRephraseBound) {
        els.cancelBtn.dataset.orionRephraseBound = '1';
        els.cancelBtn.addEventListener('click', () => closeCard(false));
    }

    if (els.closeBtn && !els.closeBtn.dataset.orionRephraseBound) {
        els.closeBtn.dataset.orionRephraseBound = '1';
        els.closeBtn.addEventListener('click', () => closeCard(false));
    }

    if (els.undoBtn && !els.undoBtn.dataset.orionRephraseBound) {
        els.undoBtn.dataset.orionRephraseBound = '1';
        els.undoBtn.addEventListener('click', handleUndoClick);
    }

    if (els.undoDismissBtn && !els.undoDismissBtn.dataset.orionRephraseBound) {
        els.undoDismissBtn.dataset.orionRephraseBound = '1';
        els.undoDismissBtn.addEventListener('click', hideUndoPill);
    }

    if (els.input && !els.input.dataset.orionRephraseInputBound) {
        els.input.dataset.orionRephraseInputBound = '1';
        els.input.addEventListener('input', () => {
            if (isApplyingProgrammaticInput) return;
            if (undoExpectedText !== null && els.input.value !== undoExpectedText) {
                hideUndoPill();
            }
            if (isCardOpen && !String(els.input.value || '').trim()) {
                closeCard(true);
            }
        });
        els.input.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && isCardOpen) {
                e.preventDefault();
                e.stopPropagation();
                closeCard(false);
            }
        });
    }

    if (els.sendBtn && !els.sendBtn.dataset.orionRephraseSendBound) {
        els.sendBtn.dataset.orionRephraseSendBound = '1';
        els.sendBtn.addEventListener('click', () => {
            hideUndoPill();
            if (isCardOpen) closeCard(true);
        });
    }
}

function initRephrase() {
    bindEvents();
    syncButtonState();
    syncTonePills();

    window.Orion = window.Orion || {};
    window.Orion.rephrase = {
        open: openCard,
        close: closeCard,
        isOpen: () => isCardOpen,
        syncPremiumState: syncButtonState,
        clearUndo: hideUndoPill,
    };

    // Keep lock badge in sync whenever profile updates asynchronously
    const syncTimer = setInterval(() => {
        syncButtonState();
    }, 2500);
    window.addEventListener('beforeunload', () => clearInterval(syncTimer), { once: true });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initRephrase, { once: true });
} else {
    initRephrase();
}
