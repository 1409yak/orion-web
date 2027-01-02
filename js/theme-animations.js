/* Orion Chat — Unified 24-Theme Background Canvas Animation Engine */

const ANIM_ENABLED_KEY = 'orion_theme_animations_enabled';
const ANIM_INTENSITY_KEY = 'orion_appearance_particles';

const THEME_ANIM_META = Object.freeze({
    default:        { icon: 'sparkles', label: 'Starlight' },
    forest:         { icon: 'leaf', label: 'Fireflies & Leaves' },
    ocean:          { icon: 'waves', label: 'Bubbles & Caustics' },
    'rainy-night':  { icon: 'cloudRain', label: 'Diagonal Rain' },
    sunset:         { icon: 'sun', label: 'Warm Embers' },
    mountain:       { icon: 'mountain', label: 'Mist & Snow' },
    aurora:         { icon: 'sparkles', label: 'Northern Lights' },
    desert:         { icon: 'sun', label: 'Dust Motes' },
    tropical:       { icon: 'waves', label: 'Sunlit Bokeh' },
    space:          { icon: 'star', label: 'Parallax Stars' },
    spring:         { icon: 'leaf', label: 'Sakura Petals' },
    summer:         { icon: 'sun', label: 'Sun Motes' },
    autumn:         { icon: 'leaf', label: 'Autumn Leaves' },
    winter:         { icon: 'snowflake', label: 'Snowfall' },
    cyberpunk:      { icon: 'zap', label: 'Neon Rain' },
    amoled:         { icon: 'moon', label: 'OLED Glints' },
    vaporwave:      { icon: 'palette', label: 'Retro Grid' },
    retro:          { icon: 'cpu', label: 'Y2K Sparkles' },
    frutiger:       { icon: 'globe', label: 'Glossy Bubbles' },
    synthwave:      { icon: 'sun', label: 'Outrun Grid' },
    hacker:         { icon: 'terminal', label: 'Matrix Code' },
    pixel:          { icon: 'gamepad', label: '8-Bit Stars' },
    pastel:         { icon: 'star', label: 'Pastel Hearts' },
    'sci-fi':       { icon: 'rocket', label: 'HUD Nodes' },
    'high-contrast':{ icon: 'contrast', label: 'Minimal' },
});

function isEnabled() {
    try {
        const stored = localStorage.getItem(ANIM_ENABLED_KEY);
        if (stored === '0' || stored === 'false') return false;
        const legacy = localStorage.getItem(ANIM_INTENSITY_KEY);
        if (legacy === 'off') return false;
    } catch (_) {}
    return true;
}

function getIntensity() {
    if (!isEnabled()) return 'off';
    try {
        const v = localStorage.getItem(ANIM_INTENSITY_KEY);
        if (v === 'subtle') return 'subtle';
    } catch (_) {}
    return 'full';
}

function setEnabled(on) {
    const enabled = Boolean(on);
    try {
        localStorage.setItem(ANIM_ENABLED_KEY, enabled ? '1' : '0');
        if (enabled) {
            const cur = localStorage.getItem(ANIM_INTENSITY_KEY);
            if (!cur || cur === 'off') localStorage.setItem(ANIM_INTENSITY_KEY, 'full');
        }
    } catch (_) {}
    syncFromBody();
}

function setIntensity(level) {
    const norm = level === 'subtle' ? 'subtle' : (level === 'off' ? 'off' : 'full');
    try {
        localStorage.setItem(ANIM_INTENSITY_KEY, norm);
        localStorage.setItem(ANIM_ENABLED_KEY, norm === 'off' ? '0' : '1');
    } catch (_) {}
    syncFromBody();
}

function rand(min, max) {
    return min + Math.random() * (max - min);
}

function createScene(themeId, w, h, intensity, isPreview) {
    const scale = intensity === 'subtle' ? 0.55 : 1;
    const mobileFactor = isPreview ? 0.55 : (w <= 768 ? 0.65 : 1);
    const cnt = (base) => Math.max(isPreview ? 4 : 6, Math.round(base * scale * mobileFactor));
    const items = [];
    const ripples = [];
    const shootingStars = [];

    if (themeId === 'rainy-night') {
        const drops = cnt(isPreview ? 32 : 95);
        for (let i = 0; i < drops; i++) {
            const depth = i % 3; // 0 far, 1 mid, 2 near
            items.push({
                x: rand(-w * 0.15, w * 1.15),
                y: rand(-h, h),
                len: depth === 2 ? rand(24, 38) : (depth === 1 ? rand(16, 26) : rand(10, 16)),
                speed: depth === 2 ? rand(440, 580) : (depth === 1 ? rand(300, 410) : rand(190, 260)),
                alpha: depth === 2 ? rand(0.32, 0.52) : (depth === 1 ? rand(0.2, 0.34) : rand(0.1, 0.2)),
                width: depth === 2 ? 1.6 : (depth === 1 ? 1.15 : 0.8),
                depth,
            });
        }
    } else if (themeId === 'cyberpunk') {
        const drops = cnt(isPreview ? 26 : 75);
        for (let i = 0; i < drops; i++) {
            items.push({
                x: rand(0, w),
                y: rand(-h, h),
                len: rand(22, 58),
                speed: rand(280, 520),
                color: Math.random() > 0.45 ? 'rgba(0,242,255,' : 'rgba(255,0,255,',
                alpha: rand(0.18, 0.42),
                width: rand(1, 2),
            });
        }
    } else if (themeId === 'hacker') {
        const cols = Math.max(8, Math.floor(w / (isPreview ? 18 : 24)));
        const glyphs = '01ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ';
        for (let i = 0; i < cols; i++) {
            if (Math.random() > (intensity === 'subtle' ? 0.55 : 0.82)) continue;
            items.push({
                x: i * (w / cols) + 6,
                y: rand(-h, h),
                speed: rand(55, 135),
                len: Math.floor(rand(5, 13)),
                glyph: () => glyphs[Math.floor(Math.random() * glyphs.length)],
                seed: Math.floor(rand(0, 99)),
                alpha: rand(0.18, 0.46),
            });
        }
    } else if (themeId === 'forest') {
        const fireflies = cnt(28);
        for (let i = 0; i < fireflies; i++) {
            items.push({
                kind: 'firefly',
                x: rand(0, w), y: rand(0, h),
                vx: rand(-14, 14), vy: rand(-12, 12),
                r: rand(1.6, 3.6), phase: rand(0, Math.PI * 2),
                speed: rand(1.2, 2.6),
            });
        }
        const leaves = cnt(12);
        for (let i = 0; i < leaves; i++) {
            items.push({
                kind: 'leaf',
                x: rand(0, w), y: rand(-h, h),
                vx: rand(-12, 18), vy: rand(22, 46),
                r: rand(4, 8), rot: rand(0, Math.PI * 2), vrot: rand(-1.5, 1.5),
                alpha: rand(0.28, 0.52),
            });
        }
    } else if (themeId === 'ocean' || themeId === 'frutiger') {
        const bubbles = cnt(themeId === 'frutiger' ? 28 : 34);
        for (let i = 0; i < bubbles; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h + 60),
                r: themeId === 'frutiger' ? rand(5, 19) : rand(2.5, 11),
                speed: rand(18, 52),
                sway: rand(0.6, 1.8), phase: rand(0, Math.PI * 2),
                alpha: themeId === 'frutiger' ? rand(0.16, 0.36) : rand(0.14, 0.34),
            });
        }
    } else if (themeId === 'spring' || themeId === 'autumn') {
        const petals = cnt(34);
        const autumnColors = ['#ff8c42', '#d9531e', '#ffb703', '#c1492f'];
        for (let i = 0; i < petals; i++) {
            items.push({
                x: rand(-40, w + 40), y: rand(-h, h),
                vx: rand(10, 32), vy: rand(26, 56),
                r: rand(4, 8.5), rot: rand(0, Math.PI * 2), vrot: rand(-1.8, 1.8),
                phase: rand(0, Math.PI * 2),
                color: themeId === 'autumn' ? autumnColors[i % autumnColors.length] : (i % 2 === 0 ? '#ffc2d1' : '#ff9eb5'),
                alpha: rand(0.32, 0.62),
            });
        }
    } else if (themeId === 'winter' || themeId === 'mountain') {
        const flakes = cnt(themeId === 'winter' ? 68 : 34);
        for (let i = 0; i < flakes; i++) {
            items.push({
                x: rand(0, w), y: rand(-h, h),
                r: rand(1.3, 3.8),
                speed: rand(24, 66),
                sway: rand(12, 32), phase: rand(0, Math.PI * 2),
                alpha: rand(0.28, 0.72),
            });
        }
    } else if (themeId === 'sunset') {
        const embers = cnt(38);
        for (let i = 0; i < embers; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                vy: -rand(16, 42), vx: rand(-8, 12),
                r: rand(1.4, 3.8), phase: rand(0, Math.PI * 2),
                color: Math.random() > 0.45 ? 'rgba(255,158,0,' : 'rgba(255,95,65,',
                alpha: rand(0.24, 0.62),
            });
        }
    } else if (themeId === 'desert') {
        const motes = cnt(44);
        for (let i = 0; i < motes; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                vx: rand(24, 68), vy: rand(-6, 10),
                r: rand(1.2, 3.2), alpha: rand(0.18, 0.46),
            });
        }
    } else if (themeId === 'tropical') {
        const orbs = cnt(18);
        for (let i = 0; i < orbs; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                vx: rand(-10, 12), vy: rand(-8, 8),
                r: rand(14, 44),
                color: i % 2 === 0 ? 'rgba(0,220,235,' : 'rgba(255,215,90,',
                alpha: rand(0.06, 0.14),
            });
        }
    } else if (themeId === 'summer') {
        const motes = cnt(30);
        for (let i = 0; i < motes; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                vx: rand(-8, 10), vy: rand(-14, -4),
                r: rand(2.5, 9), phase: rand(0, Math.PI * 2),
                alpha: rand(0.12, 0.34),
            });
        }
    } else if (themeId === 'space') {
        const stars = cnt(isPreview ? 45 : 120);
        for (let i = 0; i < stars; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                r: rand(0.7, 2.2), speed: rand(4, 24),
                phase: rand(0, Math.PI * 2), alpha: rand(0.25, 0.85),
            });
        }
    } else if (themeId === 'amoled') {
        const glints = cnt(22);
        for (let i = 0; i < glints; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                r: rand(0.6, 1.5), phase: rand(0, Math.PI * 2),
                speed: rand(0.4, 1.1),
            });
        }
    } else if (themeId === 'vaporwave' || themeId === 'synthwave') {
        const stars = cnt(40);
        for (let i = 0; i < stars; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h * 0.56),
                r: rand(0.8, 2.4), phase: rand(0, Math.PI * 2),
            });
        }
    } else if (themeId === 'retro') {
        const sparks = cnt(28);
        for (let i = 0; i < sparks; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                r: rand(3, 8), vx: rand(-8, 8), vy: rand(-10, -2),
                phase: rand(0, Math.PI * 2),
                color: i % 2 === 0 ? 'rgba(11,119,233,' : 'rgba(120,190,255,',
            });
        }
    } else if (themeId === 'pixel') {
        const px = cnt(36);
        const colors = ['#ff9e00', '#ffd166', '#ff6b6b', '#4ecdc4'];
        for (let i = 0; i < px; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                s: Math.random() > 0.5 ? 4 : 6,
                vy: -rand(8, 26), color: colors[i % colors.length],
                phase: rand(0, Math.PI * 2),
            });
        }
    } else if (themeId === 'pastel') {
        const hearts = cnt(30);
        const colors = ['rgba(244,114,182,', 'rgba(167,139,250,', 'rgba(96,165,250,', 'rgba(251,146,60,'];
        for (let i = 0; i < hearts; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h + 30),
                vy: -rand(14, 30), sway: rand(8, 22), phase: rand(0, Math.PI * 2),
                r: rand(4.5, 9.5), color: colors[i % colors.length],
                kind: i % 3 === 0 ? 'heart' : (i % 3 === 1 ? 'sparkle' : 'puff'),
                alpha: rand(0.36, 0.56),
            });
        }
    } else if (themeId === 'sci-fi') {
        const nodes = cnt(30);
        for (let i = 0; i < nodes; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                vx: rand(-18, 18), vy: rand(-14, 14),
                r: rand(1.4, 3.2),
            });
        }
    } else if (themeId === 'aurora') {
        // Aurora uses procedural ribbons + twinkling stars
        const stars = cnt(38);
        for (let i = 0; i < stars; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h * 0.72),
                r: rand(0.7, 2.0), phase: rand(0, Math.PI * 2),
            });
        }
    } else if (themeId === 'high-contrast') {
        // Keep high contrast ultra clean (no distracting particles)
    } else {
        // Default: subtle twinkling starlight + Orion constellation feel
        const stars = cnt(44);
        for (let i = 0; i < stars; i++) {
            items.push({
                x: rand(0, w), y: rand(0, h),
                r: rand(0.7, 2.3), phase: rand(0, Math.PI * 2),
                speed: rand(0.8, 2.1),
            });
        }
    }

    return { items, ripples, shootingStars, t: 0 };
}

function drawFourPointSparkle(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.15, y - r * 0.15, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.15, y + r * 0.15, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.15, y + r * 0.15, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.15, y - r * 0.15, x, y - r);
    ctx.fill();
}

function drawHeart(ctx, x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y, x - s, y, x - s, y + s * 0.55);
    ctx.bezierCurveTo(x - s, y + s, x, y + s * 1.25, x, y + s * 1.6);
    ctx.bezierCurveTo(x, y + s * 1.25, x + s, y + s, x + s, y + s * 0.55);
    ctx.bezierCurveTo(x + s, y, x, y, x, y + s * 0.3);
    ctx.fill();
}

function stepAndDraw(ctx, themeId, scene, w, h, dt, intensity) {
    scene.t += dt;
    const t = scene.t;
    const alphaMult = intensity === 'subtle' ? 0.58 : 1;
    ctx.clearRect(0, 0, w, h);

    if (themeId === 'rainy-night') {
        // Subtle cool midnight mist glow
        const mist = ctx.createLinearGradient(0, h * 0.65, 0, h);
        mist.addColorStop(0, 'rgba(95, 168, 211, 0)');
        mist.addColorStop(1, `rgba(95, 168, 211, ${(0.08 * alphaMult).toFixed(3)})`);
        ctx.fillStyle = mist;
        ctx.fillRect(0, h * 0.65, w, h * 0.35);

        ctx.lineCap = 'round';
        for (const d of scene.items) {
            d.y += d.speed * dt;
            d.x -= d.speed * 0.22 * dt;
            if (d.y > h + 20 || d.x < -30) {
                if (d.depth === 2 && scene.ripples.length < 14 && Math.random() < 0.22) {
                    scene.ripples.push({ x: rand(20, w - 20), y: h - rand(14, h * 0.28), r: 2, maxR: rand(14, 28), a: 0.32 * alphaMult });
                }
                d.x = rand(-w * 0.05, w * 1.25);
                d.y = rand(-80, -10);
            }
            ctx.strokeStyle = `rgba(170, 215, 245, ${(d.alpha * alphaMult).toFixed(3)})`;
            ctx.lineWidth = d.width;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
            ctx.stroke();
        }
        // Subtle splash ripples
        for (let i = scene.ripples.length - 1; i >= 0; i--) {
            const rp = scene.ripples[i];
            rp.r += 28 * dt;
            rp.a -= 0.24 * dt;
            if (rp.a <= 0 || rp.r >= rp.maxR) {
                scene.ripples.splice(i, 1);
                continue;
            }
            ctx.strokeStyle = `rgba(145, 205, 240, ${rp.a.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.36, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    } else if (themeId === 'cyberpunk') {
        // Subtle scanline pulse
        const scanY = (t * 55) % h;
        ctx.fillStyle = `rgba(0, 242, 255, ${(0.04 * alphaMult).toFixed(3)})`;
        ctx.fillRect(0, scanY, w, 2);
        for (const d of scene.items) {
            d.y += d.speed * dt;
            if (d.y > h + 40) { d.y = -d.len; d.x = rand(0, w); }
            ctx.strokeStyle = `${d.color}${(d.alpha * alphaMult).toFixed(3)})`;
            ctx.lineWidth = d.width;
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(d.x, d.y + d.len);
            ctx.stroke();
        }
    } else if (themeId === 'hacker') {
        ctx.font = '12px monospace';
        for (const col of scene.items) {
            col.y += col.speed * dt;
            if (col.y - col.len * 14 > h) { col.y = rand(-120, -20); }
            for (let j = 0; j < col.len; j++) {
                const cy = col.y - j * 14;
                if (cy < -14 || cy > h + 14) continue;
                const a = col.alpha * (1 - j / col.len) * alphaMult;
                ctx.fillStyle = j === 0
                    ? `rgba(190, 255, 190, ${Math.min(0.8, a * 1.6).toFixed(3)})`
                    : `rgba(0, 255, 70, ${a.toFixed(3)})`;
                ctx.fillText(col.glyph(), col.x, cy);
            }
        }
    } else if (themeId === 'forest') {
        for (const p of scene.items) {
            if (p.kind === 'firefly') {
                p.x += (p.vx + Math.sin(t + p.phase) * 8) * dt;
                p.y += (p.vy + Math.cos(t * 0.8 + p.phase) * 8) * dt;
                if (p.x < -10) p.x = w + 10; if (p.x > w + 10) p.x = -10;
                if (p.y < -10) p.y = h + 10; if (p.y > h + 10) p.y = -10;
                const glow = (0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * p.speed + p.phase))) * alphaMult;
                const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.8);
                g.addColorStop(0, `rgba(215, 255, 130, ${glow.toFixed(3)})`);
                g.addColorStop(1, 'rgba(130, 255, 120, 0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 3.8, 0, Math.PI * 2);
                ctx.fill();
            } else {
                p.y += p.vy * dt;
                p.x += (p.vx + Math.sin(t + p.rot) * 14) * dt;
                p.rot += p.vrot * dt;
                if (p.y > h + 16) { p.y = -16; p.x = rand(0, w); }
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.fillStyle = `rgba(92, 184, 132, ${(p.alpha * alphaMult).toFixed(3)})`;
                ctx.beginPath();
                ctx.ellipse(0, 0, p.r, p.r * 0.48, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    } else if (themeId === 'ocean' || themeId === 'frutiger') {
        // Soft caustic rays
        ctx.save();
        for (let i = 0; i < 3; i++) {
            const rx = w * (0.2 + i * 0.3) + Math.sin(t * 0.35 + i * 2) * 35;
            const g = ctx.createLinearGradient(rx, 0, rx + 60, h * 0.8);
            g.addColorStop(0, `rgba(${themeId === 'frutiger' ? '180,240,255' : '0,212,255'}, ${(0.07 * alphaMult).toFixed(3)})`);
            g.addColorStop(1, 'rgba(0,212,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(rx - 25, 0);
            ctx.lineTo(rx + 45, 0);
            ctx.lineTo(rx + 120, h);
            ctx.lineTo(rx - 10, h);
            ctx.fill();
        }
        ctx.restore();
        for (const b of scene.items) {
            b.y -= b.speed * dt;
            b.x += Math.sin(t * b.sway + b.phase) * 10 * dt;
            if (b.y < -b.r * 2) { b.y = h + b.r * 2; b.x = rand(0, w); }
            ctx.strokeStyle = `rgba(210, 245, 255, ${(b.alpha * alphaMult).toFixed(3)})`;
            ctx.lineWidth = themeId === 'frutiger' ? 1.4 : 1;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.45 * alphaMult).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, Math.max(1.2, b.r * 0.22), 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'spring' || themeId === 'autumn') {
        for (const p of scene.items) {
            p.y += p.vy * dt;
            p.x += (p.vx + Math.sin(t * 1.1 + p.phase) * 18) * dt;
            p.rot += p.vrot * dt;
            if (p.y > h + 20 || p.x > w + 40) { p.y = -20; p.x = rand(-40, w); }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = p.alpha * alphaMult;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    } else if (themeId === 'winter' || themeId === 'mountain') {
        if (themeId === 'mountain') {
            for (let i = 0; i < 2; i++) {
                const my = h * (0.45 + i * 0.28);
                const mx = ((t * (10 + i * 5)) % (w + 300)) - 150;
                const g = ctx.createRadialGradient(mx, my, 10, mx, my, w * 0.38);
                g.addColorStop(0, `rgba(210, 225, 240, ${(0.08 * alphaMult).toFixed(3)})`);
                g.addColorStop(1, 'rgba(210, 225, 240, 0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, my - 120, w, 240);
            }
        }
        for (const f of scene.items) {
            f.y += f.speed * dt;
            f.x += Math.sin(t * 0.9 + f.phase) * f.sway * dt;
            if (f.y > h + 10) { f.y = -10; f.x = rand(0, w); }
            ctx.fillStyle = `rgba(235, 248, 255, ${(f.alpha * alphaMult).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'sunset') {
        for (const e of scene.items) {
            e.y += e.vy * dt;
            e.x += (e.vx + Math.sin(t + e.phase) * 8) * dt;
            if (e.y < -12) { e.y = h + 12; e.x = rand(0, w); }
            const pulse = (0.55 + 0.45 * Math.sin(t * 2.4 + e.phase)) * e.alpha * alphaMult;
            ctx.fillStyle = `${e.color}${pulse.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'desert') {
        for (const m of scene.items) {
            m.x += m.vx * dt;
            m.y += (m.vy + Math.sin(t + m.x * 0.01) * 6) * dt;
            if (m.x > w + 10) { m.x = -10; m.y = rand(0, h); }
            ctx.fillStyle = `rgba(255, 224, 170, ${(m.alpha * alphaMult).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'tropical') {
        for (const o of scene.items) {
            o.x += o.vx * dt; o.y += o.vy * dt;
            if (o.x < -o.r) o.x = w + o.r; if (o.x > w + o.r) o.x = -o.r;
            if (o.y < -o.r) o.y = h + o.r; if (o.y > h + o.r) o.y = -o.r;
            ctx.fillStyle = `${o.color}${(o.alpha * alphaMult).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'summer') {
        for (const m of scene.items) {
            m.x += m.vx * dt; m.y += m.vy * dt;
            if (m.y < -m.r) { m.y = h + m.r; m.x = rand(0, w); }
            const a = (0.5 + 0.5 * Math.sin(t * 1.4 + m.phase)) * m.alpha * alphaMult;
            ctx.fillStyle = `rgba(255, 225, 110, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'space') {
        for (const s of scene.items) {
            s.x -= s.speed * dt;
            if (s.x < -4) { s.x = w + 4; s.y = rand(0, h); }
            const a = (0.45 + 0.55 * Math.sin(t * 1.8 + s.phase)) * s.alpha * alphaMult;
            ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
        if (Math.random() < 0.008 * alphaMult && scene.shootingStars.length < 2) {
            scene.shootingStars.push({ x: rand(w * 0.2, w), y: rand(0, h * 0.4), vx: -360, vy: 190, life: 0.7 });
        }
        for (let i = scene.shootingStars.length - 1; i >= 0; i--) {
            const st = scene.shootingStars[i];
            st.x += st.vx * dt; st.y += st.vy * dt; st.life -= dt;
            if (st.life <= 0) { scene.shootingStars.splice(i, 1); continue; }
            const g = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 0.14, st.y - st.vy * 0.14);
            g.addColorStop(0, `rgba(255,255,255,${(st.life * alphaMult).toFixed(3)})`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(st.x, st.y);
            ctx.lineTo(st.x - st.vx * 0.14, st.y - st.vy * 0.14);
            ctx.stroke();
        }
    } else if (themeId === 'amoled') {
        for (const g of scene.items) {
            const a = Math.max(0, Math.sin(t * g.speed + g.phase)) * 0.35 * alphaMult;
            if (a < 0.03) continue;
            ctx.fillStyle = `rgba(220, 220, 230, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'vaporwave' || themeId === 'synthwave') {
        const horizon = h * 0.54;
        const lineColor = themeId === 'synthwave' ? '249,42,173' : '1,205,254';
        ctx.strokeStyle = `rgba(${lineColor}, ${(0.22 * alphaMult).toFixed(3)})`;
        ctx.lineWidth = 1;
        // Perspective vertical lines
        for (let i = -6; i <= 6; i++) {
            ctx.beginPath();
            ctx.moveTo(w / 2 + i * 24, horizon);
            ctx.lineTo(w / 2 + i * (w * 0.18), h);
            ctx.stroke();
        }
        // Scrolling horizontal grid lines
        const offset = (t * 0.35) % 1;
        for (let i = 0; i < 9; i++) {
            const p = ((i + offset) / 9);
            const gy = horizon + p * p * (h - horizon);
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
            ctx.stroke();
        }
        for (const s of scene.items) {
            const a = (0.35 + 0.6 * Math.sin(t * 1.9 + s.phase)) * 0.55 * alphaMult;
            ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'retro') {
        for (const s of scene.items) {
            s.x += s.vx * dt; s.y += s.vy * dt;
            if (s.y < -12) { s.y = h + 12; s.x = rand(0, w); }
            const a = (0.35 + 0.55 * Math.sin(t * 2.2 + s.phase)) * 0.45 * alphaMult;
            drawFourPointSparkle(ctx, s.x, s.y, s.r, `${s.color}${a.toFixed(3)})`);
        }
    } else if (themeId === 'pixel') {
        for (const p of scene.items) {
            p.y += p.vy * dt;
            if (p.y < -10) { p.y = h + 10; p.x = rand(0, w); }
            const a = (0.4 + 0.5 * Math.sin(t * 2.6 + p.phase)) * 0.5 * alphaMult;
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        }
        ctx.globalAlpha = 1;
    } else if (themeId === 'pastel') {
        for (const p of scene.items) {
            p.y += p.vy * dt;
            p.x += Math.sin(t * 1.1 + p.phase) * p.sway * dt;
            if (p.y < -20) { p.y = h + 20; p.x = rand(0, w); }
            const a = (p.alpha || 0.48) * alphaMult;
            if (p.kind === 'heart') {
                drawHeart(ctx, p.x, p.y, p.r, `${p.color}${a.toFixed(3)})`);
            } else if (p.kind === 'puff') {
                ctx.fillStyle = `${p.color}${(a * 0.55).toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
                ctx.fill();
            } else {
                drawFourPointSparkle(ctx, p.x, p.y, p.r, `${p.color}${a.toFixed(3)})`);
            }
        }
    } else if (themeId === 'sci-fi') {
        const maxDist = Math.min(130, w * 0.22);
        for (const n of scene.items) {
            n.x += n.vx * dt; n.y += n.vy * dt;
            if (n.x < 0 || n.x > w) n.vx *= -1;
            if (n.y < 0 || n.y > h) n.vy *= -1;
        }
        ctx.lineWidth = 0.8;
        for (let i = 0; i < scene.items.length; i++) {
            const a = scene.items[i];
            for (let j = i + 1; j < scene.items.length; j++) {
                const b = scene.items[j];
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                if (dist < maxDist) {
                    const op = (1 - dist / maxDist) * 0.24 * alphaMult;
                    ctx.strokeStyle = `rgba(0, 242, 255, ${op.toFixed(3)})`;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
            ctx.fillStyle = `rgba(0, 242, 255, ${(0.5 * alphaMult).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'aurora') {
        const bands = [
            { y: h * 0.24, c: '0, 255, 136', amp: 34, freq: 0.004, speed: 0.6 },
            { y: h * 0.36, c: '0, 200, 230', amp: 28, freq: 0.005, speed: -0.45 },
            { y: h * 0.48, c: '138, 86, 255', amp: 26, freq: 0.0035, speed: 0.38 },
        ];
        for (const b of bands) {
            ctx.beginPath();
            ctx.moveTo(0, b.y);
            for (let x = 0; x <= w; x += 24) {
                const yy = b.y + Math.sin(x * b.freq + t * b.speed) * b.amp;
                ctx.lineTo(x, yy);
            }
            ctx.lineTo(w, b.y + 90);
            ctx.lineTo(0, b.y + 90);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, b.y - b.amp, 0, b.y + 90);
            g.addColorStop(0, `rgba(${b.c}, ${(0.14 * alphaMult).toFixed(3)})`);
            g.addColorStop(1, `rgba(${b.c}, 0)`);
            ctx.fillStyle = g;
            ctx.fill();
        }
        for (const s of scene.items) {
            const a = (0.3 + 0.6 * Math.sin(t * 1.6 + s.phase)) * 0.45 * alphaMult;
            ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (themeId === 'high-contrast') {
        // intentionally clear
    } else {
        // Default: subtle twinkling starlight
        for (const s of scene.items) {
            const a = (0.22 + 0.62 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase))) * alphaMult;
            ctx.fillStyle = `rgba(218, 206, 255, ${a.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

function createCanvasRunner(canvas, isPreview = false) {
    let rafId = null;
    let lastTs = 0;
    let activeTheme = 'default';
    let scene = null;
    let cssW = 0;
    let cssH = 0;

    function resize() {
        const rect = isPreview
            ? canvas.getBoundingClientRect()
            : { width: window.innerWidth, height: window.innerHeight };
        cssW = Math.max(1, Math.round(rect.width || window.innerWidth));
        cssH = Math.max(1, Math.round(rect.height || window.innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (scene) {
            scene = createScene(activeTheme, cssW, cssH, getIntensity(), isPreview);
        }
    }

    function stop() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, cssW || canvas.width, cssH || canvas.height);
    }

    function tick(ts) {
        if (document.hidden || !isEnabled()) {
            stop();
            return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (ts - (lastTs || ts)) / 1000));
        lastTs = ts;
        const ctx = canvas.getContext('2d');
        if (ctx && scene) {
            stepAndDraw(ctx, activeTheme, scene, cssW, cssH, dt, getIntensity());
        }
        rafId = requestAnimationFrame(tick);
    }

    function start(themeId) {
        activeTheme = themeId || 'default';
        const holidayIds = new Set(['christmas', 'valentine', 'stpatricks', 'easter', 'halloween']);
        if (!isEnabled() || document.hidden || activeTheme === 'high-contrast' || (!isPreview && holidayIds.has(activeTheme))) {
            stop();
            return;
        }
        resize();
        scene = createScene(activeTheme, cssW, cssH, getIntensity(), isPreview);
        lastTs = 0;
        if (rafId === null) {
            rafId = requestAnimationFrame(tick);
        }
    }

    return { start, stop, resize };
}

let mainCanvas = null;
let mainRunner = null;
let previewRunner = null;

function ensureMainCanvas() {
    if (mainCanvas && mainCanvas.isConnected) return mainCanvas;
    mainCanvas = document.getElementById('orion-theme-anim-canvas');
    if (!mainCanvas) {
        mainCanvas = document.createElement('canvas');
        mainCanvas.id = 'orion-theme-anim-canvas';
        mainCanvas.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(mainCanvas, document.body.firstChild);
    }
    if (!mainRunner) {
        mainRunner = createCanvasRunner(mainCanvas, false);
    }
    return mainCanvas;
}

function getActiveBodyTheme() {
    const m = (document.body?.className || '').match(/\btheme-([a-z0-9-]+)/);
    return m ? m[1] : 'default';
}

function syncFromBody(overrideThemeId = null) {
    ensureMainCanvas();
    const themeId = overrideThemeId || getActiveBodyTheme();
    document.documentElement.dataset.themeAnim = isEnabled() ? 'on' : 'off';
    document.documentElement.dataset.particles = getIntensity();
    mainRunner.start(themeId);
}

function mountPreview(canvasEl, themeId) {
    if (previewRunner) {
        previewRunner.stop();
        previewRunner = null;
    }
    if (!canvasEl) return;
    previewRunner = createCanvasRunner(canvasEl, true);
    previewRunner.start(themeId || getActiveBodyTheme());
}

function initThemeAnimations() {
    ensureMainCanvas();
    syncFromBody();

    window.addEventListener('resize', () => {
        if (mainRunner && isEnabled()) mainRunner.resize();
        if (previewRunner && isEnabled()) previewRunner.resize();
    }, { passive: true });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            mainRunner?.stop();
            previewRunner?.stop();
        } else {
            syncFromBody();
        }
    });

    window.Orion = window.Orion || {};
    window.Orion.themeAnimations = {
        META: THEME_ANIM_META,
        isEnabled,
        getIntensity,
        setEnabled,
        setIntensity,
        sync: syncFromBody,
        mountPreview,
        stopPreview: () => previewRunner?.stop(),
    };
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeAnimations, { once: true });
} else {
    initThemeAnimations();
}
