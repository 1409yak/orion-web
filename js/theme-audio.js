/* Orion Chat — Zero-Dependency Web Audio API Theme Music Engine (24 Themes) */

const MUSIC_ENABLED_KEY = 'orion_theme_music_enabled';
const MUSIC_VOLUME_KEY = 'orion_theme_music_volume';
const MUSIC_BG_KEY = 'orion_theme_music_bg';

const THEME_TRACKS = Object.freeze({
    default:        { title: 'Orion Starlight Ambient', style: 'cosmic', baseHz: 196, noise: 0 },
    space:          { title: 'Deep Space Drift', style: 'cosmic', baseHz: 164.81, noise: 0 },
    aurora:         { title: 'Aurora Borealis Drone', style: 'cosmic', baseHz: 220, noise: 0.04 },
    'rainy-night':  { title: 'Rainy Night Lo-Fi', style: 'lofi', baseHz: 174.61, noise: 0.34, noiseColor: 'pink' },
    pastel:         { title: 'Pastel Music Box', style: 'musicbox', baseHz: 261.63, noise: 0 },
    forest:         { title: 'Forest Breeze & Harp', style: 'nature', baseHz: 196, noise: 0.14, noiseColor: 'pink' },
    spring:         { title: 'Spring Blossom Chimes', style: 'nature', baseHz: 246.94, noise: 0.08, noiseColor: 'pink' },
    mountain:       { title: 'Alpine Mist & Bells', style: 'nature', baseHz: 185, noise: 0.16, noiseColor: 'pink' },
    ocean:          { title: 'Ocean Waves & Aqua', style: 'ocean', baseHz: 196, noise: 0.24, noiseColor: 'brown' },
    tropical:       { title: 'Tropical Lagoon Drift', style: 'ocean', baseHz: 220, noise: 0.16, noiseColor: 'brown' },
    frutiger:       { title: 'Frutiger Aero Glass', style: 'ocean', baseHz: 261.63, noise: 0.07, noiseColor: 'pink' },
    sunset:         { title: 'Sunset Warm Chords', style: 'warm', baseHz: 174.61, noise: 0.05, noiseColor: 'pink' },
    summer:         { title: 'Summer Sunlit Lounge', style: 'warm', baseHz: 220, noise: 0.06, noiseColor: 'pink' },
    autumn:         { title: 'Autumn Dusk Acoustic', style: 'warm', baseHz: 164.81, noise: 0.09, noiseColor: 'pink' },
    desert:         { title: 'Desert Twilight Breeze', style: 'warm', baseHz: 146.83, noise: 0.14, noiseColor: 'brown' },
    winter:         { title: 'Winter Crystal Bells', style: 'winter', baseHz: 261.63, noise: 0.12, noiseColor: 'pink' },
    cyberpunk:      { title: 'Cyberpunk Synth Pulse', style: 'synth', baseHz: 130.81, noise: 0.08, noiseColor: 'pink' },
    synthwave:      { title: 'Synthwave Outrun Pad', style: 'synth', baseHz: 146.83, noise: 0.04, noiseColor: 'pink' },
    vaporwave:      { title: 'Vaporwave Slow Dream', style: 'synth', baseHz: 164.81, noise: 0.06, noiseColor: 'pink' },
    retro:          { title: 'Retro 2000s Chiptune', style: 'chip', baseHz: 261.63, noise: 0 },
    pixel:          { title: 'Pixel Art Lullaby', style: 'chip', baseHz: 220, noise: 0 },
    hacker:         { title: 'Terminal Cyber Hum', style: 'cyber', baseHz: 110, noise: 0.06, noiseColor: 'brown' },
    'sci-fi':       { title: 'Sci-Fi Orbital Pad', style: 'cyber', baseHz: 123.47, noise: 0.05, noiseColor: 'brown' },
    amoled:         { title: 'Nocturnal Sub-Ambient', style: 'minimal', baseHz: 98, noise: 0 },
    'high-contrast':{ title: 'Quiet Focus Hum', style: 'minimal', baseHz: 110, noise: 0 },
});

class OrionThemeAudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.sceneGain = null;
        this.activeNodes = [];
        this.noteTimer = null;
        this.waveTimer = null;
        this.enabled = this._readBool(MUSIC_ENABLED_KEY, false);
        this.playInBg = this._readBool(MUSIC_BG_KEY, false);
        this.volume = this._readVolume();
        this.quickMuted = false;
        this.currentTheme = 'default';
        this.pauseReasons = new Set();
        this.isStarted = false;
        this.playingMediaSet = new Set();
    }

    _readBool(key, fallback) {
        try {
            const v = localStorage.getItem(key);
            if (v === '1' || v === 'true') return true;
            if (v === '0' || v === 'false') return false;
        } catch (_) {}
        return fallback;
    }

    _readVolume() {
        try {
            const n = parseFloat(localStorage.getItem(MUSIC_VOLUME_KEY));
            if (Number.isFinite(n)) return Math.max(0, Math.min(1, n));
        } catch (_) {}
        return 0.35;
    }

    getTrackInfo(themeId = this.currentTheme) {
        return THEME_TRACKS[themeId] || THEME_TRACKS.default;
    }

    isEnabled() {
        return this.enabled;
    }

    isQuickMuted() {
        return this.quickMuted;
    }

    getVolume() {
        return this.volume;
    }

    isPlayInBackground() {
        return this.playInBg;
    }

    _ensureContext() {
        if (this.ctx) return this.ctx;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.0001;
            this.masterGain.connect(this.ctx.destination);
            return this.ctx;
        } catch (_) {
            return null;
        }
    }

    _shouldBeAudible() {
        return this.enabled && !this.quickMuted && this.pauseReasons.size === 0;
    }

    _targetMasterVolume() {
        return this._shouldBeAudible() ? Math.max(0.0001, this.volume * 0.42) : 0.0001;
    }

    _rampMasterGain(duration = 0.45) {
        if (!this.ctx || !this.masterGain) return;
        const now = this.ctx.currentTime;
        const g = this.masterGain.gain;
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        g.exponentialRampToValueAtTime(this._targetMasterVolume(), now + Math.max(0.05, duration));
    }

    _createNoiseBuffer(color = 'pink') {
        const ctx = this.ctx;
        const len = ctx.sampleRate * 3;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        if (color === 'brown') {
            let lastOut = 0;
            for (let i = 0; i < len; i++) {
                const white = Math.random() * 2 - 1;
                data[i] = (lastOut + 0.02 * white) / 1.02;
                lastOut = data[i];
                data[i] *= 2.4;
            }
        } else {
            // Soft pink noise filter
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < len; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + white * 0.0555179;
                b1 = 0.99332 * b1 + white * 0.0750759;
                b2 = 0.96900 * b2 + white * 0.1538520;
                b3 = 0.86650 * b3 + white * 0.3104856;
                b4 = 0.55000 * b4 + white * 0.5329522;
                b5 = -0.7616 * b5 - white * 0.0168980;
                data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
                b6 = white * 0.115926;
            }
        }
        return buf;
    }

    _stopScene(fadeSec = 1.1) {
        if (this.noteTimer) { clearInterval(this.noteTimer); this.noteTimer = null; }
        if (this.waveTimer) { clearInterval(this.waveTimer); this.waveTimer = null; }
        const oldGain = this.sceneGain;
        const oldNodes = this.activeNodes;
        this.sceneGain = null;
        this.activeNodes = [];
        if (oldGain && this.ctx) {
            try {
                const now = this.ctx.currentTime;
                oldGain.gain.cancelScheduledValues(now);
                oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
                oldGain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
            } catch (_) {}
            setTimeout(() => {
                oldNodes.forEach((n) => {
                    try { n.stop?.(); } catch (_) {}
                    try { n.disconnect?.(); } catch (_) {}
                });
                try { oldGain.disconnect(); } catch (_) {}
            }, Math.round(fadeSec * 1000) + 120);
        }
    }

    _playSoftNote(dest, freq, duration = 2.4, gainAmt = 0.08, wave = 'sine', cutoff = 1100) {
        if (!this.ctx || !this._shouldBeAudible()) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(gainAmt, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(filter);
        filter.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + duration + 0.08);
    }

    _startScene(themeId) {
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._stopScene(1.2);
        this.currentTheme = themeId || 'default';
        const track = this.getTrackInfo(this.currentTheme);

        const sceneGain = ctx.createGain();
        sceneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        sceneGain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
        sceneGain.connect(this.masterGain);
        this.sceneGain = sceneGain;

        const nodes = [];

        // Warm low-pass pad chord foundation
        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = track.style === 'minimal' ? 320 : (track.style === 'synth' ? 680 : 520);
        padFilter.connect(sceneGain);

        const ratios = track.style === 'lofi'
            ? [1, 1.189, 1.498, 1.782] // minor 7
            : (track.style === 'musicbox' || track.style === 'warm'
                ? [1, 1.26, 1.498, 1.888] // major 7
                : [1, 1.5]); // lush ambient fifth

        ratios.forEach((r, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = track.style === 'synth' ? 'sawtooth' : (idx % 2 === 0 ? 'sine' : 'triangle');
            osc.frequency.value = track.baseHz * r * (idx > 1 ? 0.5 : 1);
            if (track.style === 'synth') osc.detune.value = (idx - 1.5) * 7;
            g.gain.value = (track.style === 'minimal' ? 0.045 : 0.055) / ratios.length * 2;
            osc.connect(g);
            g.connect(padFilter);
            osc.start();
            nodes.push(osc, g);
        });
        nodes.push(padFilter);

        // Optional filtered ambient noise (rain, ocean waves, gentle wind)
        if (track.noise > 0) {
            const noiseSrc = ctx.createBufferSource();
            noiseSrc.buffer = this._createNoiseBuffer(track.noiseColor || 'pink');
            noiseSrc.loop = true;
            const nFilter = ctx.createBiquadFilter();
            nFilter.type = track.noiseColor === 'brown' ? 'lowpass' : 'bandpass';
            nFilter.frequency.value = track.noiseColor === 'brown' ? 380 : (track.style === 'lofi' ? 1400 : 820);
            nFilter.Q.value = track.noiseColor === 'brown' ? 0.7 : 0.6;
            const nGain = ctx.createGain();
            nGain.gain.value = track.noise;
            noiseSrc.connect(nFilter);
            nFilter.connect(nGain);
            nGain.connect(sceneGain);
            noiseSrc.start();
            nodes.push(noiseSrc, nFilter, nGain);

            // Gentle ocean wave swell modulation
            if (track.style === 'ocean') {
                let phase = 0;
                this.waveTimer = setInterval(() => {
                    if (!this.ctx || !this._shouldBeAudible()) return;
                    phase += 0.28;
                    const swell = 0.55 + 0.45 * Math.sin(phase);
                    nGain.gain.setTargetAtTime(track.noise * swell, this.ctx.currentTime, 0.45);
                }, 400);
            }
        }

        // Gentle melodic notes / chimes per style
        const scale = track.style === 'lofi'
            ? [1, 1.189, 1.335, 1.498, 1.782, 2]
            : (track.style === 'musicbox' || track.style === 'winter'
                ? [1, 1.122, 1.26, 1.498, 1.682, 2, 2.245]
                : (track.style === 'chip'
                    ? [1, 1.26, 1.498, 1.682, 2]
                    : [1, 1.122, 1.335, 1.498, 1.682]));

        const intervalMs = track.style === 'musicbox' ? 1500
            : (track.style === 'chip' ? 900
                : (track.style === 'minimal' ? 4800
                    : (track.style === 'lofi' ? 2400 : 2800)));

        const noteWave = track.style === 'chip' ? 'triangle' : 'sine';
        const noteCutoff = track.style === 'musicbox' || track.style === 'winter' ? 2600 : (track.style === 'chip' ? 1200 : 1400);

        this.noteTimer = setInterval(() => {
            if (!this.ctx || !this._shouldBeAudible() || !this.sceneGain) return;
            const ratio = scale[Math.floor(Math.random() * scale.length)];
            const oct = track.style === 'musicbox' || track.style === 'winter' ? 2 : 1;
            const dur = track.style === 'chip' ? 0.85 : 2.6;
            const vol = track.style === 'minimal' ? 0.032 : 0.06;
            this._playSoftNote(this.sceneGain, track.baseHz * ratio * oct, dur, vol, noteWave, noteCutoff);
        }, intervalMs);

        this.activeNodes = nodes;
        this.isStarted = true;
        this._updateMediaSession();
        this._rampMasterGain(0.8);
    }

    _updateMediaSession() {
        try {
            if (!('mediaSession' in navigator)) return;
            if (!this.playInBg || !this.enabled) {
                navigator.mediaSession.playbackState = 'none';
                return;
            }
            const track = this.getTrackInfo(this.currentTheme);
            navigator.mediaSession.metadata = new MediaMetadata({
                title: track.title,
                artist: 'Orion Chat',
                album: 'Theme Music',
            });
            navigator.mediaSession.playbackState = this._shouldBeAudible() ? 'playing' : 'paused';
            navigator.mediaSession.setActionHandler('play', () => {
                this.quickMuted = false;
                this.sync(this.currentTheme);
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                this.quickMuted = true;
                this._rampMasterGain(0.35);
                this._syncDockButton();
            });
        } catch (_) {}
    }

    _syncDockButton() {
        const btn = document.getElementById('o2-dock-music-btn');
        if (!btn) return;
        btn.style.display = this.enabled ? 'inline-flex' : 'none';
        btn.classList.toggle('is-muted', this.quickMuted || !this._shouldBeAudible());
        btn.setAttribute('aria-pressed', this._shouldBeAudible() ? 'true' : 'false');
        btn.title = this.quickMuted
            ? `Unmute Theme Music (${this.getTrackInfo().title})`
            : `Mute Theme Music (${this.getTrackInfo().title})`;
    }

    setEnabled(on) {
        this.enabled = Boolean(on);
        if (this.enabled) this.quickMuted = false;
        try { localStorage.setItem(MUSIC_ENABLED_KEY, this.enabled ? '1' : '0'); } catch (_) {}
        if (this.enabled) {
            const ctx = this._ensureContext();
            if (ctx && ctx.state === 'suspended') {
                ctx.resume().catch(() => {});
            }
            this._startScene(this.getActiveTheme());
        } else {
            this._stopScene(0.6);
            this._rampMasterGain(0.3);
        }
        this._syncDockButton();
        this._updateMediaSession();
    }

    toggleQuickMute() {
        if (!this.enabled) return;
        this.quickMuted = !this.quickMuted;
        if (!this.quickMuted && this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        this._rampMasterGain(0.35);
        this._syncDockButton();
        this._updateMediaSession();
    }

    setVolume(val) {
        const v = Math.max(0, Math.min(1, Number(val)));
        this.volume = Number.isFinite(v) ? v : 0.35;
        try { localStorage.setItem(MUSIC_VOLUME_KEY, String(this.volume)); } catch (_) {}
        this._rampMasterGain(0.12);
    }

    setPlayInBackground(on) {
        this.playInBg = Boolean(on);
        try { localStorage.setItem(MUSIC_BG_KEY, this.playInBg ? '1' : '0'); } catch (_) {}
        if (document.hidden) {
            if (this.playInBg) this.resumeReason('bg');
            else this.pauseReason('bg');
        }
        this._updateMediaSession();
    }

    pauseReason(reason) {
        this.pauseReasons.add(reason);
        this._rampMasterGain(0.35);
        this._syncDockButton();
        this._updateMediaSession();
    }

    resumeReason(reason) {
        this.pauseReasons.delete(reason);
        if (this._shouldBeAudible() && this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        this._rampMasterGain(0.5);
        this._syncDockButton();
        this._updateMediaSession();
    }

    getActiveTheme() {
        const m = (document.body?.className || '').match(/\btheme-([a-z0-9-]+)/);
        return m ? m[1] : 'default';
    }

    sync(themeId = null) {
        const nextTheme = themeId || this.getActiveTheme();
        this._syncDockButton();
        if (!this.enabled) {
            this.currentTheme = nextTheme;
            return;
        }
        if (nextTheme !== this.currentTheme || !this.isStarted) {
            this._startScene(nextTheme);
        } else {
            this._rampMasterGain(0.4);
        }
        this._updateMediaSession();
    }

    init() {
        const dockBtn = document.getElementById('o2-dock-music-btn');
        if (dockBtn && !dockBtn.dataset.bound) {
            dockBtn.dataset.bound = '1';
            dockBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleQuickMute();
            });
        }

        // First user gesture safely unlocks suspended AudioContext if music was saved ON
        const unlock = () => {
            if (this.enabled) {
                const ctx = this._ensureContext();
                if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
                if (!this.isStarted) this._startScene(this.getActiveTheme());
            }
            document.removeEventListener('pointerdown', unlock, true);
            document.removeEventListener('keydown', unlock, true);
        };
        document.addEventListener('pointerdown', unlock, true);
        document.addEventListener('keydown', unlock, true);

        // Background playback respect
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && !this.playInBg) {
                this.pauseReason('bg');
            } else if (!document.hidden) {
                this.resumeReason('bg');
            }
        });

        // Smart auto-pause for in-chat videos & voice notes
        document.addEventListener('play', (e) => {
            const el = e.target;
            if (el && (el.tagName === 'VIDEO' || el.tagName === 'AUDIO')) {
                this.playingMediaSet.add(el);
                this.pauseReason('media');
            }
        }, true);
        const onMediaStop = (e) => {
            const el = e.target;
            if (el && (el.tagName === 'VIDEO' || el.tagName === 'AUDIO')) {
                this.playingMediaSet.delete(el);
                if (this.playingMediaSet.size === 0) this.resumeReason('media');
            }
        };
        document.addEventListener('pause', onMediaStop, true);
        document.addEventListener('ended', onMediaStop, true);

        // Periodic lightweight watch for active voice note recording or voice/video call overlay
        setInterval(() => {
            const recBar = document.getElementById('orion-voice-rec-bar');
            const isRec = Boolean(recBar && recBar.style.display !== 'none');
            if (isRec) this.pauseReason('voicerec');
            else this.resumeReason('voicerec');

            const callActive = Boolean(
                document.querySelector('#call-modal.is-open, #orion-call-overlay.is-open, body.in-voice-call') ||
                window.Orion?.voice?.isInCall?.()
            );
            if (callActive) this.pauseReason('call');
            else this.resumeReason('call');
        }, 1200);

        this.currentTheme = this.getActiveTheme();
        this._syncDockButton();
    }
}

const instance = new OrionThemeAudioEngine();
window.OrionThemeAudio = instance;
window.Orion = window.Orion || {};
window.Orion.themeAudio = instance;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => instance.init(), { once: true });
} else {
    instance.init();
}
