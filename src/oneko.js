// Classic Oneko cursor-following pixel cat (MIT License, see assets/oneko-LICENSE.txt)

const SPRITE_SETS = {
  idle: [[-3, -3]],
  alert: [[-7, -3]],
  scratchSelf: [[-5, 0], [-6, 0], [-7, 0]],
  tired: [[-3, -2]],
  sleeping: [[-2, 0], [-2, -1]],
  N: [[-1, -2], [-1, -3]],
  NE: [[0, -2], [0, -3]],
  E: [[-3, 0], [-3, -1]],
  SE: [[-5, -1], [-5, -2]],
  S: [[-6, -3], [-7, -2]],
  SW: [[-5, -3], [-6, -1]],
  W: [[-4, -2], [-4, -3]],
  NW: [[-1, 0], [-1, -1]],
};

const SKINS = {
  classic: 'assets/oneko.gif',
  tora: 'assets/oneko-tora.gif',
  maia: 'assets/oneko-maia.gif',
  dog: 'assets/oneko-dog.gif',
  vaporwave: 'assets/oneko-vaporwave.gif',
};

export function initOneko() {
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return null;

  let skin = localStorage.getItem('ag_neko_skin_v80') || 'maia';
  if (!SKINS[skin]) skin = 'maia';

  const nekoEl = document.createElement('div');
  nekoEl.id = 'oneko';
  nekoEl.setAttribute('aria-hidden', 'true');
  nekoEl.style.cssText = [
    'width:32px', 'height:32px', 'position:fixed', 'left:0', 'top:0', 'pointer-events:none',
    'image-rendering:pixelated', 'z-index:40', 'will-change:transform',
    'backface-visibility:hidden', 'contain:layout style paint',
    `background-image:url(${SKINS[skin]})`,
  ].join(';');

  let nekoPosX = 32;
  let nekoPosY = 32;
  let mousePosX = 32;
  let mousePosY = 32;
  let frameCount = 0;
  let idleTime = 0;
  let idleAnimation = null;
  let idleAnimationFrame = 0;
  let lastMoveTs = 0;
  let lastSpriteTs = 0;
  let enabled = localStorage.getItem('ag_neko_v80') !== 'off';

  let vpW = window.innerWidth;
  let vpH = window.innerHeight;
  let rafId = 0;
  let idleTimer = 0;
  let pageHidden = Boolean(document.hidden);

  const onResize = () => {
    vpW = window.innerWidth;
    vpH = window.innerHeight;
  };

  const stopLoops = () => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
  };

  const applyPos = () => {
    nekoEl.style.transform = `translate3d(${(nekoPosX - 16).toFixed(1)}px, ${(nekoPosY - 16).toFixed(1)}px, 0)`;
  };

  const setSprite = (name, frame) => {
    const list = SPRITE_SETS[name] || SPRITE_SETS.idle;
    const [sx, sy] = list[frame % list.length];
    nekoEl.style.backgroundPosition = `${sx * 32}px ${sy * 32}px`;
  };

  const resetIdle = () => {
    idleAnimation = null;
    idleAnimationFrame = 0;
  };

  const stepIdle = () => {
    idleTime += 1;
    if (idleTime > 10 && Math.floor(Math.random() * 140) === 0 && !idleAnimation) {
      idleAnimation = Math.random() < 0.5 ? 'sleeping' : 'scratchSelf';
    }
    if (idleAnimation === 'sleeping') {
      if (idleAnimationFrame < 8) setSprite('tired', 0);
      else setSprite('sleeping', Math.floor(idleAnimationFrame / 4));
      if (idleAnimationFrame > 192) resetIdle();
      idleAnimationFrame += 1;
    } else if (idleAnimation === 'scratchSelf') {
      setSprite('scratchSelf', idleAnimationFrame);
      if (idleAnimationFrame > 9) resetIdle();
      idleAnimationFrame += 1;
    } else {
      setSprite('idle', 0);
    }
  };

  // Classic 10Hz sprite animation decoupled from buttery 60/120fps GPU movement
  const stepMovement = (dtMs) => {
    const diffX = nekoPosX - mousePosX;
    const diffY = nekoPosY - mousePosY;
    const dist = Math.hypot(diffX, diffY);
    if (dist < 44 || idleTime > 1) return;

    const speedPerSec = 100; // matches original 10px per 100ms
    const step = Math.min(dist - 40, speedPerSec * (dtMs / 1000));
    if (step <= 0) return;

    nekoPosX -= (diffX / dist) * step;
    nekoPosY -= (diffY / dist) * step;
    nekoPosX = Math.min(Math.max(16, nekoPosX), vpW - 16);
    const maxY = vpW <= 860 ? vpH - 102 : vpH - 16;
    nekoPosY = Math.min(Math.max(16, nekoPosY), Math.max(16, maxY));
    applyPos();
  };

  const stepSprite = () => {
    frameCount += 1;
    const diffX = nekoPosX - mousePosX;
    const diffY = nekoPosY - mousePosY;
    const dist = Math.hypot(diffX, diffY);

    if (dist < 44) {
      stepIdle();
      return;
    }

    resetIdle();
    if (idleTime > 1) {
      setSprite('alert', 0);
      idleTime = Math.min(idleTime, 7) - 1;
      return;
    }

    let dir = '';
    if (diffY / dist > 0.5) dir += 'N';
    if (diffY / dist < -0.5) dir += 'S';
    if (diffX / dist > 0.5) dir += 'W';
    if (diffX / dist < -0.5) dir += 'E';
    setSprite(dir || 'idle', frameCount);
  };

  const onMove = (e) => {
    const pt = e.touches?.[0] || e;
    if (typeof pt.clientX !== 'number' || typeof pt.clientY !== 'number') return;
    mousePosX = pt.clientX;
    mousePosY = pt.clientY;
    // Wake immediately from 10Hz idle sleep only when pointer actually leaves the 44px idle radius
    if (idleTimer && enabled && !pageHidden) {
      const dist = Math.hypot(nekoPosX - mousePosX, nekoPosY - mousePosY);
      if (dist >= 44) {
        clearTimeout(idleTimer);
        idleTimer = 0;
        lastMoveTs = 0;
        lastSpriteTs = 0;
        scheduleTick();
      }
    }
  };

  const scheduleTick = () => {
    if (rafId || idleTimer || !enabled || pageHidden) return;
    rafId = requestAnimationFrame(tick);
  };

  const scheduleIdleTick = () => {
    if (rafId || idleTimer || !enabled || pageHidden) return;
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      if (!enabled || pageHidden) return;
      const dist = Math.hypot(nekoPosX - mousePosX, nekoPosY - mousePosY);
      if (dist >= 44) {
        lastMoveTs = 0;
        lastSpriteTs = 0;
        scheduleTick();
        return;
      }
      stepSprite();
      scheduleIdleTick();
    }, 100);
  };

  const tick = (ts) => {
    rafId = 0;
    if (!enabled || pageHidden) return;
    if (!lastMoveTs) { lastMoveTs = ts; lastSpriteTs = ts; }
    const dt = Math.min(50, Math.max(0, ts - lastMoveTs));
    lastMoveTs = ts;
    stepMovement(dt);
    if (ts - lastSpriteTs >= 100) {
      lastSpriteTs = ts;
      stepSprite();
    }
    const dist = Math.hypot(nekoPosX - mousePosX, nekoPosY - mousePosY);
    if (dist < 44) {
      // Cat arrived & is idling/sleeping — drop to 10Hz timer so mobile GPU rests at 0 FPS
      scheduleIdleTick();
      return;
    }
    rafId = requestAnimationFrame(tick);
  };

  const onVisibility = () => {
    pageHidden = Boolean(document.hidden);
    if (pageHidden) {
      stopLoops();
      return;
    }
    lastMoveTs = 0;
    lastSpriteTs = 0;
    scheduleTick();
  };

  const onPageHide = () => {
    pageHidden = true;
    stopLoops();
  };

  const onPageShow = () => {
    pageHidden = Boolean(document.hidden);
    if (!pageHidden) {
      lastMoveTs = 0;
      lastSpriteTs = 0;
      scheduleTick();
    }
  };

  applyPos();
  nekoEl.style.display = enabled ? 'block' : 'none';
  document.body.appendChild(nekoEl);
  document.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('pointerdown', onMove, { passive: true });
  document.addEventListener('touchstart', onMove, { passive: true });
  document.addEventListener('touchmove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('resize', onResize, { passive: true });
  scheduleTick();

  return {
    isEnabled: () => enabled,
    getSkin: () => skin,
    setSkin(next) {
      if (next === 'off') {
        enabled = false;
        stopLoops();
        localStorage.setItem('ag_neko_v80', 'off');
        nekoEl.style.display = 'none';
        return;
      }
      if (SKINS[next]) {
        skin = next;
        localStorage.setItem('ag_neko_skin_v80', skin);
        nekoEl.style.backgroundImage = `url(${SKINS[skin]})`;
      }
      if (!enabled) {
        enabled = true;
        localStorage.setItem('ag_neko_v80', 'on');
        nekoEl.style.display = 'block';
        lastMoveTs = 0;
        lastSpriteTs = 0;
        scheduleTick();
      }
    },
    toggle() {
      enabled = !enabled;
      localStorage.setItem('ag_neko_v80', enabled ? 'on' : 'off');
      nekoEl.style.display = enabled ? 'block' : 'none';
      if (enabled) {
        lastMoveTs = 0;
        lastSpriteTs = 0;
        scheduleTick();
      } else {
        stopLoops();
      }
      return enabled;
    },
  };
}
