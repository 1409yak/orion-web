/* Orion Chat — Zero-Dependency Web Audio API Theme Music Engine + Seasonal New Year YouTube Adapter */

const MUSIC_ENABLED_KEY = 'orion_theme_music_enabled';
const MUSIC_VOLUME_KEY = 'orion_theme_music_volume';
const MUSIC_BG_KEY = 'orion_theme_music_bg';

const NEW_YEAR_BGM_VIDEO_ID = '8Bj3ZGjXwco';
const NEW_YEAR_BGM_CUTOFF_ISO = '2027-01-16T00:00:00Z'; // active through end of Friday, Jan 15, 2027
const NEW_YEAR_BGM_CUTOFF_MS = Date.parse(NEW_YEAR_BGM_CUTOFF_ISO);
const NEW_YEAR_BGM_SONG = 'Снег над Ленинградом';
const NEW_YEAR_BGM_ARTIST = 'Микаэл Таривердиев';
const NEW_YEAR_BGM_TITLE = `${NEW_YEAR_BGM_SONG} — ${NEW_YEAR_BGM_ARTIST}`;
const NEW_YEAR_SEASONAL_THEME_ID = 'christmas';
const YT_IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';
const YT_HOST_ID = 'orion-theme-yt-host';
const YT_LOAD_TIMEOUT_MS = 5000;

function isNewYearBgmActive(now = Date.now()) {
    const ts = typeof now === 'number' ? now : Date.parse(now);
    return Number.isFinite(ts) && ts < NEW_YEAR_BGM_CUTOFF_MS;
}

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
    christmas:      { title: 'Winter Crystal Bells', style: 'winter', baseHz: 261.63, noise: 0.12, noiseColor: 'pink' },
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

let ytApiLoadPromise = null;

function loadYouTubeIframeApi(timeoutMs = YT_LOAD_TIMEOUT_MS) {
    if (window.YT && typeof window.YT.Player === 'function') {
        return Promise.resolve(window.YT);
    }
    if (ytApiLoadPromise) return ytApiLoadPromise;

    ytApiLoadPromise = new Promise((resolve, reject) => {
        let settled = false;
        const finish = (fn, val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            fn(val);
        };

        const timer = setTimeout(() => {
            ytApiLoadPromise = null;
            reject(new Error('yt_api_timeout'));
        }, timeoutMs);

        const prevReady = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            try { if (typeof prevReady === 'function') prevReady(); } catch (_) {}
            if (window.YT && typeof window.YT.Player === 'function') {
                finish(resolve, window.YT);
            } else {
                ytApiLoadPromise = null;
                finish(reject, new Error('yt_api_missing'));
            }
        };

        const existing = document.querySelector(`script[src="${YT_IFRAME_API_SRC}"]`);
        if (existing) {
            existing.addEventListener('error', () => {
                ytApiLoadPromise = null;
                finish(reject, new Error('yt_api_script_error'));
            }, { once: true });
            return;
        }

        const tag = document.createElement('script');
        tag.src = YT_IFRAME_API_SRC;
        tag.async = true;
        tag.onerror = () => {
            ytApiLoadPromise = null;
            finish(reject, new Error('yt_api_script_error'));
        };
        (document.head || document.documentElement).appendChild(tag);
    });

    return ytApiLoadPromise;
}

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

        // Seasonal New Year YouTube adapter state
        this.ytPlayer = null;
        this.ytReady = false;
        this.ytLoading = false;
        this.ytActive = false;
        this.ytFailed = false;
        this.ytFailReason = null;
        this.ytLoadTimer = null;
        this.ytSessionGen = 0;
        this.lastYtErrorCode = null;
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

    _isOnline() {
        return typeof navigator === 'undefined' || navigator.onLine !== false;
    }

    isNewYearBgmActive(now = Date.now()) {
        return isNewYearBgmActive(now);
    }

    _shouldUseYouTubeForTheme(themeId = this.currentTheme, now = Date.now()) {
        return (
            themeId === NEW_YEAR_SEASONAL_THEME_ID &&
            this.isNewYearBgmActive(now) &&
            this._isOnline() &&
            !this.ytFailed
        );
    }

    getTrackInfo(themeId = this.currentTheme) {
        if (this._shouldUseYouTubeForTheme(themeId)) {
            return {
                title: NEW_YEAR_BGM_TITLE,
                songTitle: NEW_YEAR_BGM_SONG,
                artist: NEW_YEAR_BGM_ARTIST,
                style: 'youtube',
                baseHz: 261.63,
                noise: 0.12,
                noiseColor: 'pink',
                isYouTube: true,
                videoId: NEW_YEAR_BGM_VIDEO_ID,
            };
        }
        return THEME_TRACKS[themeId] || THEME_TRACKS.default;
    }

    getNowPlayingText(themeId = this.currentTheme) {
        if (!this.enabled) {
            return 'Relaxing ambient audio matched to your active theme.';
        }
        const track = this.getTrackInfo(themeId);
        if (themeId === NEW_YEAR_SEASONAL_THEME_ID && this.isNewYearBgmActive() && this.ytFailed) {
            return `Now playing: ${track.title} (built-in fallback)`;
        }
        if (themeId === NEW_YEAR_SEASONAL_THEME_ID && this.isNewYearBgmActive() && !this._isOnline()) {
            return `Now playing: ${track.title} (offline fallback)`;
        }
        return `Now playing: ${track.title}`;
    }

    _syncNowPlayingUI() {
        const el = document.getElementById('theme-music-now-playing');
        if (!el) return;
        el.textContent = this.getNowPlayingText(this.currentTheme);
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
        if (this.ytActive) return 0.0001;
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
        if (!this.ctx || !this._shouldBeAudible() || this.ytActive) return;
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

    _clearYtLoadTimer() {
        if (this.ytLoadTimer) {
            clearTimeout(this.ytLoadTimer);
            this.ytLoadTimer = null;
        }
    }

    _ensureYtHost() {
        let host = document.getElementById(YT_HOST_ID);
        if (!host) {
            host = document.createElement('div');
            host.id = YT_HOST_ID;
            host.setAttribute('aria-hidden', 'true');
            host.style.cssText = 'position:fixed;width:1px;height:1px;left:-9999px;top:-9999px;opacity:0;pointer-events:none;overflow:hidden;';
            (document.body || document.documentElement).appendChild(host);
        }
        return host;
    }

    _destroyYouTubePlayer() {
        this.ytSessionGen += 1;
        this._clearYtLoadTimer();
        this.ytLoading = false;
        this.ytReady = false;
        this.ytActive = false;
        if (this.ytPlayer) {
            try { this.ytPlayer.stopVideo?.(); } catch (_) {}
            try { this.ytPlayer.destroy?.(); } catch (_) {}
            this.ytPlayer = null;
        }
        const host = document.getElementById(YT_HOST_ID);
        if (host) host.innerHTML = '';
    }

    _pauseYouTubePlayer() {
        if (!this.ytPlayer || !this.ytReady) return;
        try { this.ytPlayer.pauseVideo?.(); } catch (_) {}
    }

    _syncYouTubeVolumeAndState() {
        if (!this.ytPlayer || !this.ytReady || !this.ytActive) return;
        try {
            const volPct = Math.round(this.volume * 100);
            if (typeof this.ytPlayer.setVolume === 'function') {
                this.ytPlayer.setVolume(volPct);
            }
            if (this._shouldBeAudible()) {
                if (typeof this.ytPlayer.unMute === 'function') this.ytPlayer.unMute();
                if (volPct <= 0 && typeof this.ytPlayer.mute === 'function') this.ytPlayer.mute();
                this.ytPlayer.playVideo?.();
            } else {
                this.ytPlayer.pauseVideo?.();
            }
        } catch (_) {}
    }

    _fallbackToWebAudio(reason, errorCode = null) {
        this.ytFailed = true;
        this.ytFailReason = reason;
        this.lastYtErrorCode = errorCode;
        this._destroyYouTubePlayer();
        if (this.enabled && this.currentTheme === NEW_YEAR_SEASONAL_THEME_ID) {
            this._startWebAudioScene(this.currentTheme);
        }
        this._syncDockButton();
        this._syncNowPlayingUI();
        this._updateMediaSession();
    }

    _startYouTubeScene(themeId) {
        this.currentTheme = themeId;
        this._stopScene(0.2);
        this.isStarted = true;
        this.ytActive = true;

        // If player is already ready, simply sync playback and volume
        if (this.ytPlayer && this.ytReady) {
            this._syncYouTubeVolumeAndState();
            this._updateMediaSession();
            this._syncNowPlayingUI();
            this._syncDockButton();
            return;
        }

        if (this.ytLoading) {
            this._updateMediaSession();
            this._syncNowPlayingUI();
            this._syncDockButton();
            return;
        }

        this.ytLoading = true;
        const sessionGen = ++this.ytSessionGen;
        this._clearYtLoadTimer();
        this.ytLoadTimer = setTimeout(() => {
            if (sessionGen !== this.ytSessionGen || this.ytReady) return;
            this._fallbackToWebAudio('load_timeout');
        }, YT_LOAD_TIMEOUT_MS);

        this._updateMediaSession();
        this._syncNowPlayingUI();
        this._syncDockButton();

        loadYouTubeIframeApi(YT_LOAD_TIMEOUT_MS)
            .then((YT) => {
                if (sessionGen !== this.ytSessionGen) return;
                if (!this.enabled || !this._shouldUseYouTubeForTheme(this.currentTheme)) {
                    this._destroyYouTubePlayer();
                    return;
                }
                const host = this._ensureYtHost();
                host.innerHTML = '';
                const mountEl = document.createElement('div');
                host.appendChild(mountEl);

                const playerVars = {
                    autoplay: this._shouldBeAudible() ? 1 : 0,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                    iv_load_policy: 3,
                    loop: 1,
                    modestbranding: 1,
                    playsinline: 1,
                    playlist: NEW_YEAR_BGM_VIDEO_ID,
                    rel: 0,
                };
                if (typeof window.location?.origin === 'string' && /^https?:\/\//i.test(window.location.origin)) {
                    playerVars.origin = window.location.origin;
                }

                this.ytPlayer = new YT.Player(mountEl, {
                    height: '1',
                    width: '1',
                    videoId: NEW_YEAR_BGM_VIDEO_ID,
                    playerVars,
                    events: {
                        onReady: () => {
                            if (sessionGen !== this.ytSessionGen) {
                                this._destroyYouTubePlayer();
                                return;
                            }
                            this._clearYtLoadTimer();
                            this.ytLoading = false;
                            this.ytReady = true;
                            this._stopScene(0.15);
                            this._rampMasterGain(0.15);
                            this._syncYouTubeVolumeAndState();
                            this._updateMediaSession();
                            this._syncNowPlayingUI();
                            this._syncDockButton();
                        },
                        onStateChange: (ev) => {
                            if (sessionGen !== this.ytSessionGen) return;
                            const state = ev?.data;
                            if (state === 0) {
                                // ENDED: ensure continuous looping
                                if (this._shouldBeAudible()) {
                                    try {
                                        this.ytPlayer?.seekTo?.(0);
                                        this.ytPlayer?.playVideo?.();
                                    } catch (_) {}
                                }
                            } else if (state === 1) {
                                // PLAYING
                                this._clearYtLoadTimer();
                                this._stopScene(0.15);
                                this._updateMediaSession();
                                this._syncNowPlayingUI();
                                this._syncDockButton();
                            }
                        },
                        onError: (ev) => {
                            if (sessionGen !== this.ytSessionGen) return;
                            const code = Number(ev?.data);
                            this._fallbackToWebAudio('yt_error', Number.isFinite(code) ? code : null);
                        },
                    },
                });
            })
            .catch(() => {
                if (sessionGen !== this.ytSessionGen) return;
                this._fallbackToWebAudio('api_load_failed');
            });
    }

    _startWebAudioScene(themeId) {
        this._destroyYouTubePlayer();
        const ctx = this._ensureContext();
        if (!ctx) return;
        this._stopScene(1.2);
        this.currentTheme = themeId || 'default';
        const track = THEME_TRACKS[this.currentTheme] || THEME_TRACKS.default;

        const sceneGain = ctx.createGain();
        sceneGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        sceneGain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
        sceneGain.connect(this.masterGain);
        this.sceneGain = sceneGain;

        const nodes = [];

        const padFilter = ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = track.style === 'minimal' ? 320 : (track.style === 'synth' ? 680 : 520);
        padFilter.connect(sceneGain);

        const ratios = track.style === 'lofi'
            ? [1, 1.189, 1.498, 1.782]
            : (track.style === 'musicbox' || track.style === 'warm'
                ? [1, 1.26, 1.498, 1.888]
                : [1, 1.5]);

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
            if (!this.ctx || !this._shouldBeAudible() || !this.sceneGain || this.ytActive) return;
            const ratio = scale[Math.floor(Math.random() * scale.length)];
            const oct = track.style === 'musicbox' || track.style === 'winter' ? 2 : 1;
            const dur = track.style === 'chip' ? 0.85 : 2.6;
            const vol = track.style === 'minimal' ? 0.032 : 0.06;
            this._playSoftNote(this.sceneGain, track.baseHz * ratio * oct, dur, vol, noteWave, noteCutoff);
        }, intervalMs);

        this.activeNodes = nodes;
        this.isStarted = true;
        this._updateMediaSession();
        this._syncNowPlayingUI();
        this._rampMasterGain(0.8);
    }

    _startScene(themeId) {
        const nextTheme = themeId || 'default';
        if (this._shouldUseYouTubeForTheme(nextTheme)) {
            this._startYouTubeScene(nextTheme);
            return;
        }
        this._startWebAudioScene(nextTheme);
    }

    _enforceCutoffSwitch() {
        if (!this.enabled) return;
        if (this.currentTheme === NEW_YEAR_SEASONAL_THEME_ID && this.ytActive && !this.isNewYearBgmActive()) {
            this._startWebAudioScene(NEW_YEAR_SEASONAL_THEME_ID);
            this._syncDockButton();
            this._syncNowPlayingUI();
            this._updateMediaSession();
        }
    }

    _updateMediaSession() {
        try {
            if (!('mediaSession' in navigator)) return;
            const track = this.getTrackInfo(this.currentTheme);
            if (!this.enabled || (!this.playInBg && !track.isYouTube)) {
                navigator.mediaSession.playbackState = 'none';
                return;
            }
            navigator.mediaSession.metadata = new MediaMetadata({
                title: track.isYouTube ? track.songTitle : track.title,
                artist: track.isYouTube ? track.artist : 'Orion Chat',
                album: track.isYouTube ? 'Orion Seasonal Theme' : 'Theme Music',
            });
            navigator.mediaSession.playbackState = this._shouldBeAudible() ? 'playing' : 'paused';
            navigator.mediaSession.setActionHandler('play', () => {
                this.quickMuted = false;
                this.sync(this.currentTheme);
            });
            navigator.mediaSession.setActionHandler('pause', () => {
                this.quickMuted = true;
                this._pauseYouTubePlayer();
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
            const active = this.getActiveTheme();
            if (!this._shouldUseYouTubeForTheme(active)) {
                const ctx = this._ensureContext();
                if (ctx && ctx.state === 'suspended') {
                    ctx.resume().catch(() => {});
                }
            }
            this._startScene(active);
        } else {
            this._destroyYouTubePlayer();
            this._stopScene(0.6);
            this._rampMasterGain(0.3);
        }
        this._syncDockButton();
        this._syncNowPlayingUI();
        this._updateMediaSession();
    }

    toggleQuickMute() {
        if (!this.enabled) return;
        this.quickMuted = !this.quickMuted;
        if (this.ytActive) {
            this._syncYouTubeVolumeAndState();
        } else {
            if (!this.quickMuted && this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            this._rampMasterGain(0.35);
        }
        this._syncDockButton();
        this._updateMediaSession();
    }

    setVolume(val) {
        const v = Math.max(0, Math.min(1, Number(val)));
        this.volume = Number.isFinite(v) ? v : 0.35;
        try { localStorage.setItem(MUSIC_VOLUME_KEY, String(this.volume)); } catch (_) {}
        if (this.ytActive) {
            this._syncYouTubeVolumeAndState();
        }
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
        if (this.ytActive) this._pauseYouTubePlayer();
        this._rampMasterGain(0.35);
        this._syncDockButton();
        this._updateMediaSession();
    }

    resumeReason(reason) {
        this.pauseReasons.delete(reason);
        this._enforceCutoffSwitch();
        if (this.ytActive) {
            this._syncYouTubeVolumeAndState();
        } else if (this._shouldBeAudible() && this.ctx && this.ctx.state === 'suspended') {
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
            if (this.ytPlayer || this.ytActive) this._destroyYouTubePlayer();
            this.currentTheme = nextTheme;
            this._syncNowPlayingUI();
            return;
        }
        const wantYt = this._shouldUseYouTubeForTheme(nextTheme);
        if (nextTheme !== this.currentTheme || !this.isStarted || wantYt !== this.ytActive) {
            this._startScene(nextTheme);
        } else if (this.ytActive) {
            this._syncYouTubeVolumeAndState();
        } else {
            this._rampMasterGain(0.4);
        }
        this._syncNowPlayingUI();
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

        // First user gesture safely unlocks audio playback if music was saved ON
        const unlock = () => {
            if (this.enabled) {
                const active = this.getActiveTheme();
                if (this._shouldUseYouTubeForTheme(active)) {
                    if (!this.isStarted || !this.ytActive) this._startScene(active);
                    else this._syncYouTubeVolumeAndState();
                } else {
                    const ctx = this._ensureContext();
                    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
                    if (!this.isStarted) this._startScene(active);
                }
            }
            document.removeEventListener('pointerdown', unlock, true);
            document.removeEventListener('keydown', unlock, true);
        };
        document.addEventListener('pointerdown', unlock, true);
        document.addEventListener('keydown', unlock, true);

        // Background playback respect + midnight cutoff check on foreground resume
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && !this.playInBg) {
                this.pauseReason('bg');
            } else if (!document.hidden) {
                this._enforceCutoffSwitch();
                this.resumeReason('bg');
            }
        });

        // Graceful offline/online transitions for seasonal YouTube track
        window.addEventListener('offline', () => {
            if (this.enabled && this.ytActive) {
                this._startWebAudioScene(this.currentTheme);
                this._syncDockButton();
                this._syncNowPlayingUI();
                this._updateMediaSession();
            }
        });
        window.addEventListener('online', () => {
            if (this.enabled && this.currentTheme === NEW_YEAR_SEASONAL_THEME_ID && this.isNewYearBgmActive() && !this.ytActive && !this.ytFailed) {
                this._startYouTubeScene(this.currentTheme);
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

        // Periodic lightweight watch for active voice note recording, calls, or midnight cutoff
        setInterval(() => {
            this._enforceCutoffSwitch();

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
