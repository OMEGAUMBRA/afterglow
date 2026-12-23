(()=>{
    const host = document.getElementById('afterglow-intro');
    if (!host) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const TOTAL_MS = 5000;
    let activeTracks = [];
    let loopTimer = 0;
    let exitTimer = 0;
    let activeMode = null;
    let exiting = false;
    let playbackRate = 1;

    // Exact original Afterglow rounded-square ECG pulse badge SVG
    const markSvg = (idSuffix='') => `
      <svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="ag-m${idSuffix}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="var(--ag-acc)"/><stop offset="100%" stop-color="var(--ag-acc2)"/>
        </linearGradient></defs>
        <rect width="40" height="40" rx="11" fill="var(--ag-mark-bg)"/>
        <path d="M5.5 21.5H10.8L14.2 14L17.8 27.5L22.2 11.2L26.2 25L29 21.5H34.5" stroke="var(--ag-mark-fg)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <circle cx="22.2" cy="11.2" r="2.6" fill="var(--ag-acc)"/>
      </svg>`;

    // Exact original 4-arm orbital circle portal SVGs
    const portalDefs = (i) => `
      <defs>
        <linearGradient id="ag-ring-${i}" x1="0" y1="0" x2=".25" y2="1">
          <stop stop-color="var(--ag-ring-a)"/><stop offset=".48" stop-color="var(--ag-ring-b)"/><stop offset="1" stop-color="var(--ag-ring-c)"/>
        </linearGradient>
        <linearGradient id="ag-beam-${i}">
          <stop stop-color="var(--ag-acc)" stop-opacity=".58"/><stop offset="1" stop-color="var(--ag-acc)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <circle r="47" fill="url(#ag-ring-${i})" stroke="#fff" stroke-opacity=".26" stroke-width="1.1"/>
      <circle r="42.5" fill="var(--ag-ring-b)" stroke="#fff" stroke-opacity=".1"/>
      <path d="M-31-34A47 47 0 0 1 22-41" stroke="#fff" opacity=".52" fill="none" stroke-width="1.4"/>`;

    const portalArt = [
      // 0: Live ECG chat pulse (Timeline)
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
         <path d="M-30 4H-16L-9-11L-2 16L6-19L13 11L18 4H30" stroke="#fff" stroke-width="2.8"/>
         <circle class="ag-pulse-dot" cx="6" cy="-19" r="3.6" fill="var(--ag-acc)"/>
         <circle class="ag-pulse-ring" cx="6" cy="-19" r="3.6" stroke="var(--ag-acc)" stroke-width="1.6"/>
       </g>`,
      // 1: Floating chat bubbles (Quotes & Search)
      `<g>
         <g class="ag-bub-1">
           <rect x="-22" y="-17" width="32" height="17" rx="8.5" fill="var(--ag-acc)"/>
           <circle cx="-13" cy="-8.5" r="1.8" fill="#fff"/>
           <circle cx="-6" cy="-8.5" r="1.8" fill="#fff"/>
           <circle cx="1" cy="-8.5" r="1.8" fill="#fff"/>
         </g>
         <g class="ag-bub-2">
           <rect x="-10" y="3" width="32" height="16" rx="8" fill="#fff"/>
           <rect x="-2" y="9.6" width="16" height="2.8" rx="1.4" fill="var(--ag-ring-b)" opacity=".65"/>
         </g>
       </g>`,
      // 2: Sweeping peak-hour clock radar (Calendar & Patterns)
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
         <g stroke="#fff" stroke-opacity=".24" stroke-width="1.1">
           <path d="M-30 0H30M0-30V30"/><circle r="26"/><circle r="13"/>
         </g>
         <path class="ag-radar" d="M0 0V-27A27 27 0 0 1 25-9Z" fill="url(#ag-beam-2)"/>
         <path class="ag-radar" d="M0 0V-27" stroke="var(--ag-acc)" stroke-width="2"/>
         <circle cx="12" cy="-13" r="2.6" fill="#fff"/>
         <circle cx="-13" cy="9" r="2.2" fill="var(--ag-acc3)"/>
         <circle cx="0" cy="0" r="2.4" fill="#fff"/>
       </g>`,
      // 3: Warm heart & sparkle (Mood & Verdict)
      `<g>
         <path class="ag-heart" d="M0 17C-16 6-22-4-22-11.5C-22-18-16.8-22-11-22C-6.4-22-2.6-19.2 0-15.4C2.6-19.2 6.4-22 11-22C16.8-22 22-18 22-11.5C22-4 16 6 0 17Z" fill="var(--ag-acc3)"/>
         <path class="ag-spark" d="M17-20L18.5-15.5L23-14L18.5-12.5L17-8L15.5-12.5L11-14L15.5-15.5Z" fill="#fff"/>
       </g>`
    ];

    const clips = [
      'polygon(0 0,100% 0,50% 50%)',
      'polygon(100% 0,100% 100%,50% 50%)',
      'polygon(100% 100%,0 100%,50% 50%)',
      'polygon(0 100%,0 0,50% 50%)'
    ];

    const buildArms = () => [0, 1, 2, 3].map((i) => `
      <div class="ag-arm">
        <div class="ag-radius">
          <div class="ag-upright">
            <div class="ag-piece" style="clip-path:${clips[i]}">${markSvg(i)}</div>
            <div class="ag-portal"><svg viewBox="-50 -50 100 100">${portalDefs(i)}${portalArt[i]}</svg></div>
          </div>
        </div>
      </div>`).join('');

    const buildIntroMarkup = () => `
      <div class="ag-veil" role="status" aria-live="polite" aria-label="Afterglow loading">
        <div class="ag-room-glow"></div>

        <!-- ACT I: Macro kinetic Afterglow ECG pulse shots + pull-back into real badge -->
        <div class="ag-layer">
          <!-- Shot 1 (0–240ms): Macro diagonal stroke of Afterglow's rising ECG line -->
          <div class="ag-macro-shot ag-shot-1">
            <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
              <path d="M 80 565 L 480 565 L 880 -40" fill="none" stroke="var(--ag-cream)" stroke-width="176" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>

          <!-- Shot 2 (240–460ms): Macro sharp ECG peak apex rising from bottom-center -->
          <div class="ag-macro-shot ag-shot-2">
            <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
              <path d="M 240 820 L 640 160 L 1040 820" fill="none" stroke="var(--ag-cream)" stroke-width="168" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>

          <!-- Shot 3 (460–720ms): Descending pulse tail left + bold cream peak dot right -->
          <div class="ag-macro-shot ag-shot-3">
            <svg viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
              <path class="ag-s3-tail" d="M -40 190 L 210 510 L 385 375 L 540 375" fill="none" stroke="var(--ag-cream)" stroke-width="132" stroke-linecap="round" stroke-linejoin="round"/>
              <circle class="ag-s3-dot" cx="850" cy="360" r="136" fill="var(--ag-cream)"/>
            </svg>
          </div>

          <!-- Shot 4 (720–1180ms): Pull-back into Afterglow's real rounded-square pulse badge -->
          <div class="ag-loop-wrap">
            <div class="ag-loop-box">
              <div class="ag-loop-spark"></div>
              <svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
                <defs><linearGradient id="ag-mpull" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="var(--ag-acc)"/><stop offset="100%" stop-color="var(--ag-acc2)"/>
                </linearGradient></defs>
                <rect width="40" height="40" rx="11" fill="var(--ag-mark-bg)"/>
                <path d="M5.5 21.5H10.8L14.2 14L17.8 27.5L22.2 11.2L26.2 25L29 21.5H34.5" stroke="var(--ag-mark-fg)" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                <circle cx="22.2" cy="11.2" r="2.6" fill="var(--ag-cream)"/>
                <circle class="ag-loop-dot-lit" cx="22.2" cy="11.2" r="2.6" fill="var(--ag-acc)" opacity="0"/>
              </svg>
            </div>
          </div>
        </div>

        <!-- ACT II: Tagline lit by sweeping volumetric lamp beam -->
        <div class="ag-tagline-wrap">
          <div class="ag-tag-pool"></div>
          <div class="ag-tagline-stack">
            <div class="ag-tag-line ag-tag-dim">PRIVATE&nbsp;&nbsp;&#183;&nbsp;&nbsp;LOCAL&nbsp;&nbsp;&#183;&nbsp;&nbsp;YOUR STORY</div>
            <div class="ag-tag-win">
              <div class="ag-tag-line ag-tag-lit">PRIVATE&nbsp;&nbsp;&#183;&nbsp;&nbsp;LOCAL&nbsp;&nbsp;&#183;&nbsp;&nbsp;YOUR STORY</div>
            </div>
          </div>
        </div>

        <!-- ACT II & III: ONE shared stage for hero spotlight + exact 4-arm orbital circle portal split -->
        <div class="ag-hero-bloom"></div>
        <div class="ag-stage">
          <div class="ag-mask"><div class="ag-word">
            <svg viewBox="0 0 296 92" preserveAspectRatio="xMinYMid meet" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="ag-hw-spot" x1="0" y1="0.18" x2="0.82" y2="0.62">
                  <stop offset="0%" stop-color="var(--ag-lamp)"/>
                  <stop offset="28%" stop-color="#fff2c8"/>
                  <stop offset="68%" stop-color="var(--ag-cream)" stop-opacity="0"/>
                </linearGradient>
              </defs>
              <text x="2" y="66">Afterglow</text>
              <text class="ag-word-lit" x="2" y="66" style="fill:url(#ag-hw-spot)" opacity="0">Afterglow</text>
            </svg>
          </div></div>
          <div class="ag-hub">
            <div class="ag-mark">${markSvg('h')}<div class="ag-mark-spot"></div></div>
            ${buildArms()}
          </div>
        </div>

        <!-- ACT II: Single-anchor architectural pendant lamp + seamless volumetric amber cone -->
        <div class="ag-lamp-stage">
          <div class="ag-lamp-track">
            <div class="ag-pendulum">
              <div class="ag-cord"></div>
              <div class="ag-pendulum-head">
                <div class="ag-beam-group">
                  <div class="ag-beam-outer"></div>
                  <div class="ag-beam-core"></div>
                </div>
                <div class="ag-mouth-glow"></div>
                <svg class="ag-lamp-svg" viewBox="-84 -32 168 136" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <linearGradient id="ag-collar-grad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#0b0a09"/>
                      <stop offset="28%" stop-color="#2c2825"/>
                      <stop offset="52%" stop-color="#191715"/>
                      <stop offset="82%" stop-color="#0c0b0a"/>
                      <stop offset="100%" stop-color="#070606"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-body" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#080808"/>
                      <stop offset="20%" stop-color="#1f1d1b"/>
                      <stop offset="36%" stop-color="#252220"/>
                      <stop offset="56%" stop-color="#121110"/>
                      <stop offset="82%" stop-color="#090808"/>
                      <stop offset="100%" stop-color="#060606"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-sheen" x1="0.14" y1="0" x2="0.62" y2="0.88">
                      <stop offset="0%" stop-color="#fff9f0" stop-opacity="0.065"/>
                      <stop offset="38%" stop-color="#e5d9c9" stop-opacity="0.025"/>
                      <stop offset="72%" stop-color="#000000" stop-opacity="0"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-bounce" x1="0.5" y1="1" x2="0.5" y2="0.45">
                      <stop offset="0%" stop-color="#35281c" stop-opacity="0.48"/>
                      <stop offset="48%" stop-color="#221912" stop-opacity="0.16"/>
                      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                    </linearGradient>
                    <radialGradient id="ag-inner-recess" cx="50%" cy="16%" r="86%">
                      <stop offset="0%" stop-color="#ffefcc" stop-opacity="0.62"/>
                      <stop offset="28%" stop-color="var(--ag-lamp)" stop-opacity="0.46"/>
                      <stop offset="56%" stop-color="#5d3618" stop-opacity="0.86"/>
                      <stop offset="84%" stop-color="#22140b" stop-opacity="0.98"/>
                      <stop offset="100%" stop-color="#0d0906"/>
                    </radialGradient>
                    <radialGradient id="ag-filament-haze" cx="50%" cy="44%" r="50%">
                      <stop offset="0%" stop-color="#ffecc4" stop-opacity="0.28"/>
                      <stop offset="32%" stop-color="var(--ag-lamp)" stop-opacity="0.16"/>
                      <stop offset="68%" stop-color="var(--ag-lamp-edge)" stop-opacity="0.06"/>
                      <stop offset="100%" stop-color="var(--ag-lamp-edge)" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="ag-inner-lip" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#4e3826" stop-opacity="0.32"/>
                      <stop offset="22%" stop-color="#b98650" stop-opacity="0.56"/>
                      <stop offset="50%" stop-color="#f7dca4" stop-opacity="0.72"/>
                      <stop offset="78%" stop-color="#b98650" stop-opacity="0.56"/>
                      <stop offset="100%" stop-color="#4e3826" stop-opacity="0.32"/>
                    </linearGradient>
                    <linearGradient id="ag-outer-rim" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#7c7369" stop-opacity="0.16"/>
                      <stop offset="30%" stop-color="#b5aba0" stop-opacity="0.34"/>
                      <stop offset="55%" stop-color="#8c8379" stop-opacity="0.22"/>
                      <stop offset="100%" stop-color="#4c4742" stop-opacity="0.14"/>
                    </linearGradient>
                  </defs>

                  <!-- Slim colinear dark-metal cylindrical stem & strain-relief collar -->
                  <path d="M -2.2 -28 L 2.2 -28 L 3.8 -21 L -3.8 -21 Z" fill="#141210"/>
                  <rect x="-5.2" y="-21" width="10.4" height="17.5" rx="1.1" fill="url(#ag-collar-grad)"/>
                  <line x1="-5.2" y1="-16.5" x2="5.2" y2="-16.5" stroke="rgba(210,196,178,0.16)" stroke-width="0.6"/>
                  <line x1="-5.2" y1="-15.4" x2="5.2" y2="-15.4" stroke="rgba(0,0,0,0.55)" stroke-width="0.7"/>
                  <path d="M -8.6 1.5 L -5.8 -3.8 L 5.8 -3.8 L 8.6 1.5 Z" fill="url(#ag-collar-grad)"/>
                  <line x1="-5.8" y1="-3.5" x2="5.8" y2="-3.5" stroke="rgba(214,200,184,0.22)" stroke-width="0.65"/>

                  <!-- Sleek spun-aluminum parabolic tapered cone shade -->
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-body)"/>
                  <!-- Whisper-soft brushed-metal directional sheen & lower warm ambient bounce -->
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-sheen)"/>
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-bounce)"/>

                  <!-- Deep recessed dark-bronze interior cone (zero protruding egg bulb) -->
                  <ellipse cx="0" cy="78" rx="64.8" ry="10.2" fill="url(#ag-inner-recess)"/>
                  <!-- Velvety tucked filament glow diffusing softly inside the cone -->
                  <ellipse cx="0" cy="76.5" rx="54" ry="8.8" fill="url(#ag-filament-haze)"/>
                  <!-- Razor-thin recessed inner warm edge & subtle outer spun-metal rim -->
                  <path d="M -64.8 78 A 64.8 10.2 0 0 0 64.8 78" fill="none" stroke="url(#ag-inner-lip)" stroke-width="0.95" stroke-linecap="round"/>
                  <path d="M -66 78 A 66 11 0 0 0 66 78" fill="none" stroke="url(#ag-outer-rim)" stroke-width="0.7" stroke-linecap="round"/>
                  <path d="M -64.8 78 A 64.8 10.2 0 0 1 64.8 78" fill="none" stroke="rgba(255,216,158,0.14)" stroke-width="0.65"/>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    const buildProcessingMarkup = (title, sub, pillText) => `
      <div class="ag-veil" role="status" aria-live="polite">
        <div class="ag-stage">
          <div class="ag-mask"><div class="ag-word" style="opacity:0">
            <svg viewBox="0 0 296 92" preserveAspectRatio="xMinYMid meet"><text x="2" y="66">Afterglow</text></svg>
          </div></div>
          <div class="ag-hub" style="transform:translate3d(0,0,0)">
            <div class="ag-mark" style="opacity:0">${markSvg('h')}</div>
            ${buildArms()}
          </div>
        </div>
        <div class="ag-caption">
          <span class="ag-cap-pill"><span class="ag-cap-dot"></span>${pillText}</span>
          <div class="ag-cap-title">${title}</div>
          <div class="ag-cap-sub">${sub}</div>
        </div>
      </div>`;

    function clearTracks() {
      clearTimeout(loopTimer);
      loopTimer = 0;
      clearTimeout(exitTimer);
      exitTimer = 0;
      for (const a of activeTracks) {
        try { a.onfinish = null; a.cancel(); } catch {}
      }
      activeTracks = [];
    }

    // Build a deterministic full-timeline WAAPI track from [{ t: ms, ...props }]
    function timeline(target, stops) {
      if (!target || !stops.length) return null;
      const frames = stops.map(({ t, ...rest }) => ({
        offset: Math.max(0, Math.min(1, t / TOTAL_MS)),
        ...rest
      }));
      const eff = new KeyframeEffect(target, frames, {
        duration: TOTAL_MS,
        fill: 'both',
        easing: 'linear'
      });
      const anim = new Animation(eff, document.timeline);
      anim.playbackRate = playbackRate;
      anim.play();
      activeTracks.push(anim);
      return anim;
    }

    function loopTrack(target, frames, duration, easing = 'linear', delay = 0) {
      if (!target) return null;
      const eff = new KeyframeEffect(target, frames, {
        delay, duration, easing, iterations: Infinity, fill: 'none'
      });
      const anim = new Animation(eff, document.timeline);
      anim.play();
      activeTracks.push(anim);
      return anim;
    }

    let bootTriggered = false;
    let bootTimer = 0;

    function triggerPageBoot() {
      if (bootTriggered) return;
      bootTriggered = true;
      clearTimeout(bootTimer);
      bootTimer = 0;
      document.documentElement.dataset.boot = 'ready';
      window.dispatchEvent(new CustomEvent('afterglow:boot-ready'));
      setTimeout(() => {
        if (document.documentElement.dataset.boot === 'ready') {
          document.documentElement.dataset.boot = 'done';
        }
      }, 2200);
    }

    function cleanup(silent = false) {
      clearTracks();
      clearTimeout(bootTimer);
      bootTimer = 0;
      removeEventListener('keydown', onKey);
      host.replaceChildren();
      activeMode = null;
      exiting = false;
      playbackRate = 1;
      if (!silent) triggerPageBoot();
    }

    function dismissSmooth() {
      if (exiting || !host.firstElementChild) return;
      exiting = true;
      clearTimeout(loopTimer);
      loopTimer = 0;
      clearTimeout(exitTimer);
      exitTimer = 0;
      if (activeMode === 'intro') triggerPageBoot();
      const veil = host.querySelector('.ag-veil');
      if (!veil) return cleanup();
      veil.classList.add('ag-exit');
      const a = veil.animate([
        { opacity: 1, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.022)' }
      ], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
      activeTracks.push(a);
      a.onfinish = cleanup;
      exitTimer = setTimeout(cleanup, 400);
    }

    function onKey(e) {
      if (activeMode === 'intro' && (e.key === 'Escape' || e.key === 'Tab')) dismissSmooth();
    }

    function scheduleEnd(fromMs = 0) {
      clearTimeout(loopTimer);
      const remaining = Math.max(0, (TOTAL_MS - fromMs) / Math.max(0.05, playbackRate));
      loopTimer = setTimeout(cleanup, remaining + 40);
    }

    function runEntrance(opts = {}) {
      if (reduced.matches && !opts.force) {
        triggerPageBoot();
        return cleanup();
      }
      const rate = typeof opts.rate === 'number' && opts.rate > 0 ? opts.rate : 1;
      cleanup(true);
      bootTriggered = false;
      document.documentElement.dataset.boot = 'wait';
      playbackRate = rate;
      activeMode = 'intro';
      host.innerHTML = buildIntroMarkup();
      const veil = host.querySelector('.ag-veil');
      const one = (s) => veil.querySelector(s);

      veil.addEventListener('click', dismissSmooth, { once: true });
      addEventListener('keydown', onKey);

      // Kick off Peeky-style masked text boot-up right as the intro veil begins dissolving
      if (!opts.paused) {
        const dissolveAt = Math.max(0, 4560 / Math.max(0.05, playbackRate));
        bootTimer = setTimeout(triggerPageBoot, dissolveAt);
      }

      // Overall veil dissolve into live site (4620–5000ms)
      timeline(veil, [
        { t: 0, opacity: 1, transform: 'scale(1)' },
        { t: 4620, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: TOTAL_MS, opacity: 0, transform: 'scale(1.022)' }
      ]);

      // Subtle warm atmospheric room glow lifting for Act II & Act III
      timeline(one('.ag-room-glow'), [
        { t: 0, opacity: 0 },
        { t: 1100, opacity: 0, easing: 'ease-out' },
        { t: 1460, opacity: 0.38 },
        { t: 1880, opacity: 0.28 },
        { t: 2240, opacity: 0.56, easing: 'ease-in-out' },
        { t: 2920, opacity: 0.44, easing: 'ease-out' },
        { t: 3680, opacity: 0.52, easing: 'ease-in-out' },
        { t: 4380, opacity: 0.3, easing: 'ease-out' },
        { t: 4660, opacity: 0.14 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT I: MACRO KINETIC AFTERGLOW PULSE + BADGE PULL-BACK (0 → 1180ms) ───

      // Shot 1 (0–240ms): Macro rising ECG diagonal
      timeline(one('.ag-shot-1'), [
        { t: 0, opacity: 1, transform: 'translate3d(-3%, 4%, 0) scale(1.08)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 236, opacity: 1, transform: 'translate3d(2%, -2%, 0) scale(1)' },
        { t: 240, opacity: 0, transform: 'translate3d(3%, -3%, 0) scale(.98)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Shot 2 (240–460ms): Macro sharp ECG peak apex
      timeline(one('.ag-shot-2'), [
        { t: 0, opacity: 0 },
        { t: 239, opacity: 0 },
        { t: 240, opacity: 1, transform: 'translate3d(0, 6%, 0) scale(1.06)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 456, opacity: 1, transform: 'translate3d(0, -1.5%, 0) scale(1)' },
        { t: 460, opacity: 0, transform: 'translate3d(0, -4%, 0) scale(.98)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Shot 3 (460–720ms): Descending pulse tail left + bold cream peak dot right
      timeline(one('.ag-shot-3'), [
        { t: 0, opacity: 0 },
        { t: 459, opacity: 0 },
        { t: 460, opacity: 1, transform: 'scale(1.03)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 716, opacity: 1, transform: 'scale(1)' },
        { t: 720, opacity: 0, transform: 'scale(.97)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-s3-tail'), [
        { t: 0, transform: 'translateX(-48px)' },
        { t: 460, transform: 'translateX(-48px)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 720, transform: 'translateX(12px)' },
        { t: TOTAL_MS, transform: 'translateX(12px)' }
      ]);
      timeline(one('.ag-s3-dot'), [
        { t: 0, transform: 'translateX(56px)' },
        { t: 460, transform: 'translateX(56px)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 720, transform: 'translateX(-12px)' },
        { t: TOTAL_MS, transform: 'translateX(-12px)' }
      ]);

      // Shot 4 (720–1180ms): Pull-back into Afterglow's real rounded-square pulse badge
      timeline(one('.ag-loop-wrap'), [
        { t: 0, opacity: 0 },
        { t: 719, opacity: 0 },
        { t: 720, opacity: 1, transform: 'translate3d(-2%, 3%, 0) scale(3.4)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 1020, opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', easing: 'ease-in-out' },
        { t: 1120, opacity: 0.94, transform: 'translate3d(0, 0, 0) scale(0.985)', easing: 'cubic-bezier(.4,0,.2,1)' },
        { t: 1270, opacity: 0, transform: 'translate3d(0, 0, 0) scale(0.88)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      // Peak dot ignites with subtle spark bloom (~960–1180ms)
      timeline(one('.ag-loop-dot-lit'), [
        { t: 0, opacity: 0 },
        { t: 940, opacity: 0, easing: 'ease-out' },
        { t: 1050, opacity: 1 },
        { t: 1270, opacity: 1 },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-loop-spark'), [
        { t: 0, opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
        { t: 950, opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)', easing: 'ease-out' },
        { t: 1080, opacity: 0.92, transform: 'translate(-50%, -50%) scale(1.18)', easing: 'ease-in' },
        { t: 1270, opacity: 0, transform: 'translate(-50%, -50%) scale(1.5)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT II: TRUE SINGLE-ANCHOR DAMPED PENDULUM SWING (1120 → 3040ms) ───
      const vw = Math.max(320, window.innerWidth || 1280);
      const vh = Math.max(480, window.innerHeight || 720);
      const isNarrow = vw < 560;
      const ceilPx = Math.max(120, Math.min(270, vh * (isNarrow ? 0.16 : 0.28)));
      const mouthTargetY = vh * (isNarrow ? 0.29 : 0.30);
      const shadeW = Math.max(96, Math.min(152, Math.min(vw * 0.26, vh * 0.16)));
      const shadeMouthOffset = shadeW * (78 / 168);
      const pendLenPx = ceilPx + mouthTargetY - shadeMouthOffset;
      const textDistY = ceilPx + vh * 0.5;
      veil.style.setProperty('--ag-ceil', `${ceilPx.toFixed(1)}px`);
      veil.style.setProperty('--ag-shade-w', `${shadeW.toFixed(1)}px`);
      veil.style.setProperty('--ag-pend-len', `${pendLenPx.toFixed(1)}px`);

      // Mathematically genuine damped harmonic pendulum: θ(u) = -A * e^(-ζu) * cos(ωu)
      // Positive CSS rotate() swings bottom LEFT; negative swings RIGHT.
      // 1.25 cycles: right apex (-A) → center (0°) → left apex (+0.58A) → center (0°) → gentle rebound (-0.34A) → rest (0°)
      const maxSafeSin = Math.min(0.42, (vw * 0.36) / Math.max(1, pendLenPx + shadeMouthOffset));
      const ampDeg = Math.min(22.5, Math.max(16, Math.asin(maxSafeSin) * (180 / Math.PI)));
      const SWING_START = 1120;
      const SWING_END = 3040;
      const SWING_DUR = SWING_END - SWING_START;
      const ZETA = 1.35;
      const OMEGA = 2.5 * Math.PI;
      const SAMPLES = 36;
      const maxVelRef = ampDeg * OMEGA; // peak velocity scale for subtle shade rotational inertia

      const sampleTheta = (u) => -ampDeg * Math.exp(-ZETA * u) * Math.cos(OMEGA * u);
      const sampleThetaVel = (u) => ampDeg * Math.exp(-ZETA * u) * (ZETA * Math.cos(OMEGA * u) + OMEGA * Math.sin(OMEGA * u));

      const pendStops = [{ t: 0, transform: `rotate(${(-ampDeg).toFixed(3)}deg)` }];
      const headStops = [{ t: 0, transform: 'rotate(0deg)' }];
      const poolStops = [{ t: 0, opacity: 0, transform: `translate3d(${(textDistY * Math.tan(ampDeg * Math.PI / 180)).toFixed(1)}px, 0, 0)` }];
      const winStops = [];
      const litStops = [];
      const tagStackEl = one('.ag-tagline-stack');
      const tagHalfW = Math.max(140, (tagStackEl && tagStackEl.offsetWidth ? tagStackEl.offsetWidth : Math.min(vw * 0.84, 520)) * 0.5);

      for (let i = 0; i <= SAMPLES; i++) {
        const u = i / SAMPLES;
        const t = Math.round(SWING_START + u * SWING_DUR);
        const deg = sampleTheta(u);
        const vel = sampleThetaVel(u);
        // Subtle heavy-shade lag opposing angular velocity (max ~2.6°, zero mechanical joint!)
        const lagDeg = Math.max(-2.6, Math.min(2.6, -2.6 * (vel / Math.max(1, maxVelRef))));
        const rad = deg * (Math.PI / 180);
        // Exact ray intersection on text centerline (y = 50dvh) from fixed ceiling anchor
        const xBeam = -textDistY * Math.tan(rad);
        const xTag = Math.max(-tagHalfW * 1.18, Math.min(tagHalfW * 1.18, xBeam));

        pendStops.push({ t, transform: `rotate(${deg.toFixed(3)}deg)` });
        headStops.push({ t, transform: `rotate(${lagDeg.toFixed(3)}deg)` });

        // Track tagline pool & golden light window strictly through pass 1 + reversal
        if (t <= 2020) {
          const poolAlpha = t < 1140 ? 0 : t < 1300 ? (t - 1140) / 160 * 0.88 : t > 1840 ? Math.max(0, 1 - (t - 1840) / 160) * 0.88 : 0.88;
          poolStops.push({ t, opacity: Number(poolAlpha.toFixed(3)), transform: `translate3d(${xTag.toFixed(1)}px, 0, 0)` });
          winStops.push({ t, transform: `translate3d(${xTag.toFixed(1)}px, 0, 0)` });
          litStops.push({ t, transform: `translate3d(${(-xTag).toFixed(1)}px, 0, 0)` });
        }
      }
      pendStops.push({ t: TOTAL_MS, transform: 'rotate(0deg)' });
      headStops.push({ t: TOTAL_MS, transform: 'rotate(0deg)' });
      poolStops.push({ t: TOTAL_MS, opacity: 0, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` });
      const lastWin = winStops[winStops.length - 1] || { t: 2020, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` };
      const firstWin = winStops[0] || { t: SWING_START, transform: `translate3d(${tagHalfW.toFixed(1)}px, 0, 0)` };
      winStops.unshift({ t: 0, transform: firstWin.transform });
      winStops.push({ t: TOTAL_MS, transform: lastWin.transform });
      const lastLit = litStops[litStops.length - 1] || { t: 2020, transform: `translate3d(${tagHalfW.toFixed(1)}px, 0, 0)` };
      const firstLit = litStops[0] || { t: SWING_START, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` };
      litStops.unshift({ t: 0, transform: firstLit.transform });
      litStops.push({ t: TOTAL_MS, transform: lastLit.transform });

      // Tagline visibility & pure-compositor dual counter-translate light window synced to θ(t)
      timeline(one('.ag-tagline-wrap'), [
        { t: 0, opacity: 0 },
        { t: 1120, opacity: 0, easing: 'ease-out' },
        { t: 1280, opacity: 1 },
        { t: 1800, opacity: 1, easing: 'ease-in' },
        { t: 1960, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-tag-pool'), poolStops);
      timeline(one('.ag-tag-win'), winStops);
      timeline(one('.ag-tag-lit'), litStops);

      // Fixed ceiling anchor fades in cleanly at right apex & gently dims into dark velvet (ZERO horizontal slide!)
      timeline(one('.ag-lamp-track'), [
        { t: 0, opacity: 0 },
        { t: 1120, opacity: 0, easing: 'ease-out' },
        { t: 1280, opacity: 1 },
        { t: 2660, opacity: 1, easing: 'ease-in-out' },
        { t: 3040, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Pure single-anchor damped harmonic pendulum swing + subtle heavy-shade lag
      timeline(one('.ag-pendulum'), pendStops);
      timeline(one('.ag-pendulum-head'), headStops);

      // Soft warm tungsten ignition & studio dimmer fade-out (smooth continuous breath)
      timeline(one('.ag-beam-group'), [
        { t: 0, opacity: 0 },
        { t: 1140, opacity: 0, easing: 'ease-out' },
        { t: 1320, opacity: 0.94 },
        { t: 2640, opacity: 0.96, easing: 'ease-in-out' },
        { t: 3040, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Shared .ag-stage appears at the left gravity-reversal apex as lamp swings back across center onto hero
      timeline(one('.ag-stage'), [
        { t: 0, opacity: 0, transform: 'scale(0.965)' },
        { t: 1900, opacity: 0, transform: 'scale(0.965)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 2140, opacity: 1, transform: 'scale(1)' },
        { t: TOTAL_MS, opacity: 1, transform: 'scale(1)' }
      ]);
      timeline(one('.ag-hero-bloom'), [
        { t: 0, opacity: 0, transform: 'scale(0.86)' },
        { t: 1920, opacity: 0, transform: 'scale(0.86)', easing: 'ease-out' },
        { t: 2240, opacity: 0.56, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 2680, opacity: 0.46, transform: 'scale(1.02)', easing: 'ease-in-out' },
        { t: 3060, opacity: 0.14, transform: 'scale(0.92)' },
        { t: 3200, opacity: 0, transform: 'scale(0.88)' },
        { t: TOTAL_MS, opacity: 0, transform: 'scale(0.88)' }
      ]);
      timeline(one('.ag-mark-spot'), [
        { t: 0, opacity: 0 },
        { t: 1940, opacity: 0, easing: 'ease-out' },
        { t: 2180, opacity: 0.88, easing: 'ease-in-out' },
        { t: 2740, opacity: 0.72, easing: 'ease-out' },
        { t: 3040, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-word-lit'), [
        { t: 0, opacity: 0 },
        { t: 1980, opacity: 0, easing: 'ease-out' },
        { t: 2280, opacity: 0.92, easing: 'ease-in-out' },
        { t: 2780, opacity: 0.78, easing: 'ease-out' },
        { t: 3040, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT III: ORIGINAL 4-ARM ORBITAL CIRCLE PORTAL REVEAL (2980 → 4640ms) ───

      // Wordmark tucks back behind mask (2980–3140), slides back out (4360–4530)
      timeline(one('.ag-word'), [
        { t: 0, transform: 'translateX(0)', opacity: 1 },
        { t: 2980, transform: 'translateX(0)', opacity: 1, easing: 'cubic-bezier(.55,0,.35,1)' },
        { t: 3140, transform: 'translateX(-100%)', opacity: 0 },
        { t: 4360, transform: 'translateX(-100%)', opacity: 0, easing: 'cubic-bezier(.65,0,.35,1)' },
        { t: 4530, transform: 'translateX(0)', opacity: 1 },
        { t: TOTAL_MS, transform: 'translateX(0)', opacity: 1 }
      ]);

      // Hub glides from lockup left to dead center (3020–3260), back left (4310–4490)
      timeline(one('.ag-hub'), [
        { t: 0, transform: 'translate3d(-28.6%, 0, 0)' },
        { t: 3020, transform: 'translate3d(-28.6%, 0, 0)', easing: 'cubic-bezier(.65,0,.35,1)' },
        { t: 3260, transform: 'translate3d(0, 0, 0)' },
        { t: 4310, transform: 'translate3d(0, 0, 0)', easing: 'cubic-bezier(.65,0,.35,1)' },
        { t: 4490, transform: 'translate3d(-28.6%, 0, 0)' },
        { t: TOTAL_MS, transform: 'translate3d(-28.6%, 0, 0)' }
      ]);

      // Solid badge swaps seamlessly with the 4 clipped triangular pieces (3260 ↔ 4370)
      timeline(one('.ag-mark'), [
        { t: 0, opacity: 1 },
        { t: 3259, opacity: 1 },
        { t: 3285, opacity: 0 },
        { t: 4350, opacity: 0 },
        { t: 4375, opacity: 1 },
        { t: TOTAL_MS, opacity: 1 }
      ]);

      veil.querySelectorAll('.ag-arm').forEach((arm, i) => {
        const angle = i * 90;
        const upright = arm.querySelector('.ag-upright');

        // 4-arm opacity envelope (zero double-stacking with solid badge)
        timeline(arm, [
          { t: 0, opacity: 0, transform: `rotate(${angle}deg)` },
          { t: 3259, opacity: 0, transform: `rotate(${angle}deg)` },
          { t: 3275, opacity: 1, transform: `rotate(${angle}deg)` },
          { t: 3650, opacity: 1, transform: `rotate(${angle}deg)`, easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 4160, opacity: 1, transform: `rotate(${angle + 180}deg)` },
          { t: 4355, opacity: 1, transform: `rotate(${angle + 180}deg)` },
          { t: 4375, opacity: 0, transform: `rotate(${angle + 180}deg)` },
          { t: TOTAL_MS, opacity: 0, transform: `rotate(${angle + 180}deg)` }
        ]);
        // Counter-rotate so every portal icon stays upright during 180° orbit
        timeline(upright, [
          { t: 0, transform: `rotate(${-angle}deg)` },
          { t: 3650, transform: `rotate(${-angle}deg)`, easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 4160, transform: `rotate(${-angle - 180}deg)` },
          { t: TOTAL_MS, transform: `rotate(${-angle - 180}deg)` }
        ]);
        // Push outward onto radial orbit (3260–3690), tuck back (4160–4370)
        timeline(arm.querySelector('.ag-radius'), [
          { t: 0, transform: 'translateY(0)' },
          { t: 3260, transform: 'translateY(0)', easing: 'cubic-bezier(.22,1,.36,1)' },
          { t: 3690, transform: 'translateY(-25%)' },
          { t: 4160, transform: 'translateY(-25%)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 4370, transform: 'translateY(0)' },
          { t: TOTAL_MS, transform: 'translateY(0)' }
        ]);
        // Triangular badge pieces shrink & fade out as portals bloom in, then reverse
        timeline(arm.querySelector('.ag-piece'), [
          { t: 0, opacity: 1, transform: 'scale(1)' },
          { t: 3260, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3320, opacity: 1, transform: 'scale(1)' },
          { t: 3520, opacity: 0, transform: 'scale(.36)' },
          { t: 4230, opacity: 0, transform: 'scale(.36)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 4335, opacity: 1, transform: 'scale(1)' },
          { t: 4375, opacity: 1, transform: 'scale(1)' },
          { t: TOTAL_MS, opacity: 1, transform: 'scale(1)' }
        ]);
        // Exact 4 original circular portals bloom in & tuck back
        timeline(arm.querySelector('.ag-portal'), [
          { t: 0, opacity: 0, transform: 'scale(.14)' },
          { t: 3260, opacity: 0, transform: 'scale(.14)', easing: 'cubic-bezier(.22,1,.36,1)' },
          { t: 3450, opacity: 1, transform: 'scale(.6)' },
          { t: 3690, opacity: 1, transform: 'scale(1)' },
          { t: 4160, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 4285, opacity: 1, transform: 'scale(.58)' },
          { t: 4370, opacity: 0, transform: 'scale(.14)' },
          { t: TOTAL_MS, opacity: 0, transform: 'scale(.14)' }
        ]);
      });

      // Deterministic portal micro-animations (scrub cleanly forward & backward!)
      timeline(one('.ag-pulse-ring'), [
        { t: 0, transform: 'scale(1)', opacity: 0.9 },
        { t: 3400, transform: 'scale(1)', opacity: 0.9, easing: 'ease-out' },
        { t: 3850, transform: 'scale(2.8)', opacity: 0 },
        { t: 3851, transform: 'scale(1)', opacity: 0.9, easing: 'ease-out' },
        { t: 4300, transform: 'scale(2.8)', opacity: 0 },
        { t: TOTAL_MS, transform: 'scale(2.8)', opacity: 0 }
      ]);
      timeline(one('.ag-bub-1'), [
        { t: 0, transform: 'translateY(0)' },
        { t: 3400, transform: 'translateY(0)', easing: 'ease-in-out' },
        { t: 3840, transform: 'translateY(-3.5px)', easing: 'ease-in-out' },
        { t: 4280, transform: 'translateY(0)' },
        { t: TOTAL_MS, transform: 'translateY(0)' }
      ]);
      timeline(one('.ag-bub-2'), [
        { t: 0, transform: 'translateY(0)' },
        { t: 3480, transform: 'translateY(0)', easing: 'ease-in-out' },
        { t: 3900, transform: 'translateY(3.5px)', easing: 'ease-in-out' },
        { t: 4320, transform: 'translateY(0)' },
        { t: TOTAL_MS, transform: 'translateY(0)' }
      ]);
      veil.querySelectorAll('.ag-radar').forEach((el) => {
        timeline(el, [
          { t: 0, transform: 'rotate(0deg)' },
          { t: 3340, transform: 'rotate(0deg)' },
          { t: 4340, transform: 'rotate(360deg)' },
          { t: TOTAL_MS, transform: 'rotate(360deg)' }
        ]);
      });
      timeline(one('.ag-heart'), [
        { t: 0, transform: 'scale(1)' },
        { t: 3420, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 3640, transform: 'scale(1.13)', easing: 'ease-in-out' },
        { t: 3860, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 4080, transform: 'scale(1.09)', easing: 'ease-in-out' },
        { t: 4300, transform: 'scale(1)' },
        { t: TOTAL_MS, transform: 'scale(1)' }
      ]);
      timeline(one('.ag-spark'), [
        { t: 0, opacity: 0.35, transform: 'scale(.75)' },
        { t: 3420, opacity: 0.35, transform: 'scale(.75)', easing: 'ease-in-out' },
        { t: 3860, opacity: 1, transform: 'scale(1.2)', easing: 'ease-in-out' },
        { t: 4300, opacity: 0.4, transform: 'scale(.8)' },
        { t: TOTAL_MS, opacity: 0.4, transform: 'scale(.8)' }
      ]);

      const startAt = Math.max(0, Math.min(TOTAL_MS, Number(opts.startAt) || 0));
      if (opts.paused) {
        for (const a of activeTracks) { a.pause(); a.currentTime = startAt; }
      } else {
        if (startAt > 0) for (const a of activeTracks) a.currentTime = startAt;
        scheduleEnd(startAt);
      }
    }

    function seek(ms) {
      if (reduced.matches && !host.firstElementChild) {
        runEntrance({ paused: true, force: true });
      }
      if (activeMode !== 'intro' || !host.firstElementChild) {
        runEntrance({ paused: true, force: true });
      }
      clearTimeout(loopTimer);
      loopTimer = 0;
      const t = Math.max(0, Math.min(TOTAL_MS, Number(ms) || 0));
      for (const a of activeTracks) {
        a.pause();
        a.currentTime = t;
      }
      return t;
    }

    function setRate(rate) {
      playbackRate = typeof rate === 'number' && rate > 0 ? rate : 1;
      if (activeMode === 'intro') {
        let cur = 0;
        for (const a of activeTracks) {
          a.playbackRate = playbackRate;
          if (typeof a.currentTime === 'number') cur = a.currentTime;
        }
        if (activeTracks.length && activeTracks[0].playState === 'running') {
          scheduleEnd(cur);
        }
      }
    }

    function showProcessing(count) {
      if (reduced.matches) return;
      clearTracks();
      removeEventListener('keydown', onKey);
      exiting = false;
      activeMode = 'processing';
      const parsedCount = count !== null && count !== undefined && count !== '' ? Number(count) : NaN;
      const num = Number.isFinite(parsedCount) && parsedCount > 0 ? parsedCount.toLocaleString() : 'your';
      host.innerHTML = buildProcessingMarkup(
        'Building your scrapbook…',
        `Reading ${num} messages inside a background worker. Nothing leaves your device.`,
        'Processing locally'
      );
      const veil = host.querySelector('.ag-veil');
      const one = (s) => veil.querySelector(s);

      activeTracks.push(veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out', fill: 'forwards' }));
      const stageIn = one('.ag-stage').animate([{ transform: 'scale(.92)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
      activeTracks.push(stageIn);
      const capIn = one('.ag-caption').animate([{ opacity: 0, transform: 'translateX(-50%) translateY(8px)' }, { opacity: 1, transform: 'translateX(-50%) translateY(0)' }], { delay: 100, duration: 320, easing: 'ease-out', fill: 'both' });
      activeTracks.push(capIn);

      veil.querySelectorAll('.ag-arm').forEach((arm, i) => {
        const angle = i * 90;
        const upright = arm.querySelector('.ag-upright');
        arm.style.opacity = '1';
        arm.querySelector('.ag-piece').style.opacity = '0';
        arm.querySelector('.ag-portal').style.opacity = '1';
        arm.querySelector('.ag-radius').style.transform = 'translateY(-25%)';
        loopTrack(arm, [{ transform: `rotate(${angle}deg)` }, { transform: `rotate(${angle + 360}deg)` }], 3800, 'linear');
        loopTrack(upright, [{ transform: `rotate(${-angle}deg)` }, { transform: `rotate(${-angle - 360}deg)` }], 3800, 'linear');
      });

      loopTrack(one('.ag-pulse-ring'), [{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(2.8)', opacity: 0 }], 1100, 'ease-out');
      loopTrack(one('.ag-bub-1'), [{ transform: 'translateY(0)' }, { transform: 'translateY(-3.5px)' }, { transform: 'translateY(0)' }], 1300, 'ease-in-out');
      loopTrack(one('.ag-bub-2'), [{ transform: 'translateY(0)' }, { transform: 'translateY(3.5px)' }, { transform: 'translateY(0)' }], 1300, 'ease-in-out', 250);
      veil.querySelectorAll('.ag-radar').forEach((el) => loopTrack(el, [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], 1600, 'linear'));
      loopTrack(one('.ag-heart'), [{ transform: 'scale(1)' }, { transform: 'scale(1.13)' }, { transform: 'scale(1)' }], 1200, 'ease-in-out');
      loopTrack(one('.ag-spark'), [{ opacity: 0.35, transform: 'scale(.75)' }, { opacity: 1, transform: 'scale(1.2)' }, { opacity: 0.35, transform: 'scale(.75)' }], 1100, 'ease-in-out');
    }

    function hideProcessing() {
      if (activeMode !== 'processing') return;
      dismissSmooth();
    }

    window.__afterglowIntro = {
      play: runEntrance,
      showProcessing,
      hideProcessing,
      seek,
      setRate,
      duration: TOTAL_MS
    };
    runEntrance();
  })();
