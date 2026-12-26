// Afterglow Cinematic Flying Dragon — pure GPU transform + lightweight ember trail (60/120 FPS)
// Zero network dependencies, pointer-events: none, respects tab visibility & prefers-reduced-motion.

const DRAGON_SRC = 'assets/dragon-fly.webp?v=241';

const PATHS = [
  // Sweep 1: upper-left swoop -> center banking glide -> right exit
  { dir: 1,  yStart: 0.16, yMid: 0.34, yEnd: 0.18, amp: 24, dur: 11500, scale: 1.0 },
  // Sweep 2: upper-right -> graceful diagonal descent -> lower-left exit
  { dir: -1, yStart: 0.22, yMid: 0.42, yEnd: 0.28, amp: 20, dur: 12500, scale: 0.92 },
  // Sweep 3: low-left heroic climb -> soaring high-right exit
  { dir: 1,  yStart: 0.62, yMid: 0.30, yEnd: 0.12, amp: 18, dur: 13200, scale: 1.06 },
  // Sweep 4: serene high right-to-left cruise
  { dir: -1, yStart: 0.14, yMid: 0.22, yEnd: 0.15, amp: 16, dur: 14000, scale: 0.84 },
];

function quadBezier(p0, p1, p2, t) {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

export function initDragonFlight() {
  if (typeof window === 'undefined' || window.__agDragonStarted) return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.__agDragonStarted = true;

  const layer = document.createElement('div');
  layer.className = 'ag-dragon-layer';
  layer.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  canvas.className = 'ag-dragon-embers';
  const ctx = canvas.getContext('2d');

  const wrap = document.createElement('div');
  wrap.className = 'ag-dragon-actor';

  const img = document.createElement('img');
  img.src = DRAGON_SRC;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;

  wrap.appendChild(img);
  layer.appendChild(canvas);
  layer.appendChild(wrap);
  document.body.appendChild(layer);

  const resize = () => {
    const dpr = Math.min(window.innerWidth < 640 ? 1.25 : 1.75, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const MAX_EMBERS = 22;
  const embers = [];
  let pathIdx = 0;
  let flightStart = performance.now() - PATHS[0].dur * 0.28; // immediately visible soaring across the hero on frame 1!
  let resting = false;
  let restUntil = 0;
  let lastEmit = 0;
  let rafId = 0;

  const emberColors = () => {
    const t = document.documentElement.dataset.theme;
    if (t === 'anime') return ['rgba(255,190,218,', 'rgba(255,214,142,'];
    if (t === 'bubblegum') return ['rgba(255,172,110,', 'rgba(255,112,184,'];
    return ['rgba(255,198,108,', 'rgba(242,126,74,'];
  };

  const frame = (now) => {
    if (document.hidden) {
      rafId = requestAnimationFrame(frame);
      return;
    }

    const W = window.innerWidth;
    const H = window.innerHeight;
    const isMob = W < 640;
    const baseW = isMob ? 156 : Math.min(286, Math.max(210, W * 0.2));

    if (resting) {
      wrap.style.opacity = '0';
      if (now >= restUntil) {
        resting = false;
        flightStart = now;
      }
    } else if (now < flightStart) {
      wrap.style.opacity = '0';
    } else {
      const p = PATHS[pathIdx % PATHS.length];
      const t = (now - flightStart) / p.dur;
      if (t >= 1) {
        resting = true;
        restUntil = now + (isMob ? 5500 : 4200);
        pathIdx += 1;
        wrap.style.opacity = '0';
      } else {
        const margin = baseW * 1.18;
        const x0 = p.dir > 0 ? -margin : W + margin;
        const x2 = p.dir > 0 ? W + margin : -margin;
        const x = x0 + (x2 - x0) * t;
        const yBase = quadBezier(p.yStart * H, p.yMid * H, p.yEnd * H, t);
        const glide = Math.sin(t * Math.PI * 3.4) * p.amp;
        const y = yBase + glide;

        // Compute flight slope for natural pitch banking
        const dt = 0.01;
        const yNext = quadBezier(p.yStart * H, p.yMid * H, p.yEnd * H, Math.min(1, t + dt)) + Math.sin(Math.min(1, t + dt) * Math.PI * 3.4) * p.amp;
        const slopeDeg = Math.max(-18, Math.min(18, Math.atan2(yNext - y, (x2 - x0) * dt) * (180 / Math.PI) * p.dir * 0.65));

        // Organic wing-beat cadence (slightly deeper during climbs)
        const beat = Math.sin(now * 0.0052);
        const wingScaleY = 1 + beat * 0.085;
        const wingTiltX = beat * 11;
        const edgeFade = t < 0.07 ? t / 0.07 : t > 0.92 ? (1 - t) / 0.08 : 1;
        const sc = p.scale * (isMob ? 0.88 : 1);

        wrap.style.width = `${baseW}px`;
        wrap.style.opacity = (edgeFade * (isMob ? 0.88 : 0.94)).toFixed(3);
        wrap.style.transform = `translate3d(${(x - baseW * 0.5).toFixed(1)}px, ${(y - baseW * 0.3).toFixed(1)}px, 0) perspective(900px) scale(${(p.dir * sc).toFixed(3)}, ${(sc * wingScaleY).toFixed(3)}) rotateX(${wingTiltX.toFixed(1)}deg) rotateZ(${slopeDeg.toFixed(1)}deg)`;

        // Emit soft wingtip / ember trail particles
        if (ctx && now - lastEmit > (isMob ? 130 : 85) && embers.length < MAX_EMBERS) {
          lastEmit = now;
          const cols = emberColors();
          embers.push({
            x: x - p.dir * baseW * 0.16 + (Math.random() - 0.5) * 28,
            y: y + (Math.random() - 0.5) * 24,
            vx: -p.dir * (18 + Math.random() * 26),
            vy: -6 + Math.random() * 18,
            r: 1.4 + Math.random() * 2.4,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.75,
            col: cols[Math.floor(Math.random() * cols.length)],
          });
        }
      }
    }

    // Update & render lightweight glowing ember sparks
    if (ctx) {
      ctx.clearRect(0, 0, W, H);
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += 0.016;
        if (e.life >= e.maxLife) { embers.splice(i, 1); continue; }
        e.x += e.vx * 0.016;
        e.y += e.vy * 0.016;
        const a = Math.max(0, 1 - e.life / e.maxLife) * 0.72;
        ctx.beginPath();
        ctx.fillStyle = `${e.col}${a.toFixed(3)})`;
        ctx.arc(e.x, e.y, e.r * (1 - (e.life / e.maxLife) * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    rafId = requestAnimationFrame(frame);
  };

  rafId = requestAnimationFrame(frame);
  window.addEventListener('beforeunload', () => cancelAnimationFrame(rafId), { once: true });
}
