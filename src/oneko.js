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

  let skin = localStorage.getItem('ag_neko_skin_v80') || 'classic';
  if (!SKINS[skin]) skin = 'classic';

  const nekoEl = document.createElement('div');
  nekoEl.id = 'oneko';
  nekoEl.setAttribute('aria-hidden', 'true');
  nekoEl.style.cssText = [
    'width:32px', 'height:32px', 'position:fixed', 'pointer-events:none',
    'image-rendering:pixelated', 'z-index:40',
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
  let lastTimestamp = 0;
  let enabled = localStorage.getItem('ag_neko_v80') === 'on';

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

  const frame = () => {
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

    const speed = 10;
    nekoPosX -= (diffX / dist) * speed;
    nekoPosY -= (diffY / dist) * speed;
    nekoPosX = Math.min(Math.max(16, nekoPosX), window.innerWidth - 16);
    nekoPosY = Math.min(Math.max(16, nekoPosY), window.innerHeight - 16);
    nekoEl.style.left = `${nekoPosX - 16}px`;
    nekoEl.style.top = `${nekoPosY - 16}px`;
  };

  const onMove = (e) => {
    mousePosX = e.clientX;
    mousePosY = e.clientY;
  };

  const tick = (ts) => {
    if (!enabled) return;
    if (!lastTimestamp) lastTimestamp = ts;
    if (ts - lastTimestamp > 100) {
      lastTimestamp = ts;
      frame();
    }
    requestAnimationFrame(tick);
  };

  nekoEl.style.left = `${nekoPosX - 16}px`;
  nekoEl.style.top = `${nekoPosY - 16}px`;
  nekoEl.style.display = enabled ? 'block' : 'none';
  document.body.appendChild(nekoEl);
  document.addEventListener('mousemove', onMove, { passive: true });
  if (enabled) requestAnimationFrame(tick);

  return {
    isEnabled: () => enabled,
    getSkin: () => skin,
    setSkin(next) {
      if (next === 'off') {
        enabled = false;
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
        lastTimestamp = 0;
        requestAnimationFrame(tick);
      }
    },
    toggle() {
      enabled = !enabled;
      localStorage.setItem('ag_neko_v80', enabled ? 'on' : 'off');
      nekoEl.style.display = enabled ? 'block' : 'none';
      if (enabled) {
        lastTimestamp = 0;
        requestAnimationFrame(tick);
      }
      return enabled;
    },
  };
}
