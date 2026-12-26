(()=>{
    const host = document.getElementById('afterglow-intro');
    if (!host) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const TOTAL_MS = 4590;
    let activeTracks = [];
    let loopTimer = 0;
    let exitTimer = 0;
    let watchdogTimer = 0;
    let introStartedWallMs = 0;
    let introStartOffsetMs = 0;
    let activeMode = null;
    let exiting = false;
    let playbackRate = 1;
    let isPaused = false;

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
                      <stop offset="0%" stop-color="#090807"/>
                      <stop offset="16%" stop-color="#191613"/>
                      <stop offset="30%" stop-color="#40372e"/>
                      <stop offset="40%" stop-color="#52463a"/>
                      <stop offset="56%" stop-color="#201c18"/>
                      <stop offset="78%" stop-color="#0f0d0c"/>
                      <stop offset="92%" stop-color="#181512"/>
                      <stop offset="100%" stop-color="#070606"/>
                    </linearGradient>
                    <linearGradient id="ag-collar-flange" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#0a0908"/>
                      <stop offset="22%" stop-color="#26201b"/>
                      <stop offset="34%" stop-color="#493d32"/>
                      <stop offset="50%" stop-color="#241f1a"/>
                      <stop offset="76%" stop-color="#110f0e"/>
                      <stop offset="92%" stop-color="#1e1a16"/>
                      <stop offset="100%" stop-color="#080707"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-body" x1="0" y1="0" x2="1" y2="0.1">
                      <stop offset="0%" stop-color="#0c0b0b"/>
                      <stop offset="10%" stop-color="#171616"/>
                      <stop offset="22%" stop-color="#2e2a27"/>
                      <stop offset="32%" stop-color="#3c3631"/>
                      <stop offset="42%" stop-color="#2a2522"/>
                      <stop offset="58%" stop-color="#141312"/>
                      <stop offset="78%" stop-color="#0b0a0a"/>
                      <stop offset="91%" stop-color="#131110"/>
                      <stop offset="97%" stop-color="#1c1917"/>
                      <stop offset="100%" stop-color="#0b0a0a"/>
                    </linearGradient>
                    <radialGradient id="ag-shade-sheen" cx="27%" cy="22%" r="64%">
                      <stop offset="0%" stop-color="#fff8ee" stop-opacity="0.22"/>
                      <stop offset="22%" stop-color="#f2e4d2" stop-opacity="0.105"/>
                      <stop offset="52%" stop-color="#c9b8a3" stop-opacity="0.02"/>
                      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="ag-shade-fill" x1="1" y1="0.25" x2="0.62" y2="0.65">
                      <stop offset="0%" stop-color="#e8d8c8" stop-opacity="0.075"/>
                      <stop offset="36%" stop-color="#b8a898" stop-opacity="0.022"/>
                      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                    </linearGradient>
                    <linearGradient id="ag-lathe-sheen" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#fff4e4" stop-opacity="0"/>
                      <stop offset="28%" stop-color="#fff2dc" stop-opacity="0.022"/>
                      <stop offset="48%" stop-color="#e5d4be" stop-opacity="0.009"/>
                      <stop offset="82%" stop-color="#c8b8a6" stop-opacity="0.003"/>
                      <stop offset="100%" stop-color="#fff4e4" stop-opacity="0"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-bounce" x1="0.5" y1="1" x2="0.5" y2="0.80">
                      <stop offset="0%" stop-color="#d89a4e" stop-opacity="0.28"/>
                      <stop offset="26%" stop-color="#a26829" stop-opacity="0.12"/>
                      <stop offset="56%" stop-color="#4e3015" stop-opacity="0.038"/>
                      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                    </linearGradient>
                    <linearGradient id="ag-shade-gi" x1="0.5" y1="1" x2="0.5" y2="0.89">
                      <stop offset="0%" stop-color="var(--ag-lamp)" stop-opacity="0.16"/>
                      <stop offset="48%" stop-color="var(--ag-lamp-edge)" stop-opacity="0.05"/>
                      <stop offset="100%" stop-color="var(--ag-lamp-edge)" stop-opacity="0"/>
                    </linearGradient>
                    <radialGradient id="ag-crown-ao" cx="50%" cy="2%" r="22%">
                      <stop offset="0%" stop-color="#000000" stop-opacity="0.72"/>
                      <stop offset="65%" stop-color="#000000" stop-opacity="0.26"/>
                      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="ag-inner-recess" cx="50%" cy="22%" r="78%">
                      <stop offset="0%" stop-color="#fff6dc" stop-opacity="0.94"/>
                      <stop offset="18%" stop-color="#ebb968" stop-opacity="0.93"/>
                      <stop offset="42%" stop-color="#9e6528" stop-opacity="0.93"/>
                      <stop offset="68%" stop-color="#3a240e" stop-opacity="0.98"/>
                      <stop offset="88%" stop-color="#1c1108" stop-opacity="0.99"/>
                      <stop offset="100%" stop-color="#0d0805"/>
                    </radialGradient>
                    <radialGradient id="ag-diffuser-core" cx="50%" cy="46%" r="50%">
                      <stop offset="0%" stop-color="#fff8e6" stop-opacity="0.7"/>
                      <stop offset="30%" stop-color="#f7dca4" stop-opacity="0.36"/>
                      <stop offset="62%" stop-color="var(--ag-lamp)" stop-opacity="0.14"/>
                      <stop offset="100%" stop-color="var(--ag-lamp-edge)" stop-opacity="0"/>
                    </radialGradient>
                    <radialGradient id="ag-filament-haze" cx="50%" cy="38%" r="50%">
                      <stop offset="0%" stop-color="#fff2d4" stop-opacity="0.33"/>
                      <stop offset="36%" stop-color="var(--ag-lamp)" stop-opacity="0.16"/>
                      <stop offset="72%" stop-color="var(--ag-lamp-edge)" stop-opacity="0.05"/>
                      <stop offset="100%" stop-color="var(--ag-lamp-edge)" stop-opacity="0"/>
                    </radialGradient>
                    <linearGradient id="ag-inner-lip" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#3f2b19" stop-opacity="0.18"/>
                      <stop offset="18%" stop-color="#9e6e3c" stop-opacity="0.48"/>
                      <stop offset="50%" stop-color="#f5daa0" stop-opacity="0.74"/>
                      <stop offset="82%" stop-color="#9e6e3c" stop-opacity="0.48"/>
                      <stop offset="100%" stop-color="#3f2b19" stop-opacity="0.18"/>
                    </linearGradient>
                    <linearGradient id="ag-outer-rim" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stop-color="#6a6259" stop-opacity="0.08"/>
                      <stop offset="18%" stop-color="#b4a89a" stop-opacity="0.32"/>
                      <stop offset="36%" stop-color="#d6cabd" stop-opacity="0.44"/>
                      <stop offset="58%" stop-color="#9d9184" stop-opacity="0.26"/>
                      <stop offset="84%" stop-color="#7c7065" stop-opacity="0.18"/>
                      <stop offset="100%" stop-color="#4c453f" stop-opacity="0.06"/>
                    </linearGradient>
                  </defs>

                  <!-- Precision-machined two-tier stepped anodized / smoked dark-brass cap -->
                  <path d="M -2.6 -28 L 2.6 -28 L 4.1 -22.5 L -4.1 -22.5 Z" fill="url(#ag-collar-grad)"/>
                  <line x1="-2.6" y1="-27.2" x2="2.6" y2="-27.2" stroke="rgba(0,0,0,0.62)" stroke-width="0.6"/>
                  <!-- Tier 1: upper anodized collar ring -->
                  <rect x="-5.4" y="-22.5" width="10.8" height="7.4" rx="0.8" fill="url(#ag-collar-grad)"/>
                  <line x1="-4.9" y1="-22.1" x2="4.9" y2="-22.1" stroke="rgba(222,202,175,0.28)" stroke-width="0.55"/>
                  <line x1="-5.2" y1="-19.2" x2="5.2" y2="-19.2" stroke="rgba(204,180,150,0.08)" stroke-width="0.45"/>
                  <line x1="-5.4" y1="-15.1" x2="5.4" y2="-15.1" stroke="rgba(0,0,0,0.72)" stroke-width="0.85"/>
                  <!-- Tier 2: knurled collar band & beveled base flange seated flush on crown -->
                  <rect x="-6.8" y="-14.2" width="13.6" height="8.4" rx="0.8" fill="url(#ag-collar-flange)"/>
                  <g stroke-width="0.45">
                    <path d="M-5.2 -13.1V-7.0 M-3.9 -13.1V-7.0 M-2.6 -13.1V-7.0 M-1.3 -13.1V-7.0 M0 -13.1V-7.0 M1.3 -13.1V-7.0 M2.6 -13.1V-7.0 M3.9 -13.1V-7.0 M5.2 -13.1V-7.0" stroke="rgba(0,0,0,0.34)"/>
                    <path d="M-4.7 -13.1V-7.0 M-3.4 -13.1V-7.0 M-2.1 -13.1V-7.0 M-0.8 -13.1V-7.0 M0.5 -13.1V-7.0 M1.8 -13.1V-7.0 M3.1 -13.1V-7.0 M4.4 -13.1V-7.0" stroke="rgba(226,204,178,0.12)"/>
                  </g>
                  <line x1="-6.3" y1="-13.8" x2="6.3" y2="-13.8" stroke="rgba(228,208,182,0.22)" stroke-width="0.5"/>
                  <path d="M -9.4 1.6 A 9.4 1.7 0 0 0 9.4 1.6 L 6.8 -5.8 L -6.8 -5.8 Z" fill="url(#ag-collar-flange)"/>
                  <line x1="-6.7" y1="-5.6" x2="6.7" y2="-5.6" stroke="rgba(228,206,178,0.24)" stroke-width="0.55"/>

                  <!-- Sleek spun-aluminum parabolic tapered cone shade -->
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-body)"/>
                  <!-- Directional softbox specular, subtle right-edge fill, crown AO & bottom-skirt warm bounce -->
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-sheen)"/>
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-fill)"/>
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-crown-ao)"/>
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-bounce)"/>
                  <path d="M -8.2 0 C -22 3, -34 15, -43 34 C -51 50, -59 65, -66 78 A 66 11 0 0 0 66 78 C 59 65, 51 50, 43 34 C 34 15, 22 3, 8.2 0 Z" fill="url(#ag-shade-gi)"/>

                  <!-- Ultra-subtle concentric lathe-spun aluminum micro-banding -->
                  <g fill="none" stroke="url(#ag-lathe-sheen)" stroke-width="0.35">
                    <path d="M -23.4 8 A 23.4 3.8 0 0 0 23.4 8"/>
                    <path d="M -30.5 15 A 30.5 4.9 0 0 0 30.5 15"/>
                    <path d="M -35.7 22 A 35.7 5.7 0 0 0 35.7 22"/>
                    <path d="M -39.9 29 A 39.9 6.4 0 0 0 39.9 29"/>
                    <path d="M -43.4 36 A 43.4 7.0 0 0 0 43.4 36"/>
                    <path d="M -47.0 43 A 47.0 7.5 0 0 0 47.0 43"/>
                    <path d="M -50.6 50 A 50.6 8.1 0 0 0 50.6 50"/>
                    <path d="M -54.2 57 A 54.2 8.7 0 0 0 54.2 57"/>
                    <path d="M -57.9 64 A 57.9 9.3 0 0 0 57.9 64"/>
                    <path d="M -61.1 70 A 61.1 9.8 0 0 0 61.1 70"/>
                    <path d="M -63.2 74 A 63.2 10.2 0 0 0 63.2 74"/>
                  </g>
                  <!-- Subtle crown seating seam along curved flange lip -->
                  <path d="M -9.4 1.6 A 9.4 1.7 0 0 0 9.4 1.6" fill="none" stroke="rgba(0,0,0,0.65)" stroke-width="0.65"/>

                  <!-- Deep velvety matte dark-bronze interior reflector (zero protruding egg bulb) -->
                  <ellipse cx="0" cy="78" rx="64.6" ry="10.1" fill="url(#ag-inner-recess)"/>
                  <!-- Soft atmospheric bounce wash inside the cone -->
                  <ellipse cx="0" cy="76.2" rx="54" ry="8.4" fill="url(#ag-filament-haze)"/>
                  <!-- Tucked recessed frosted glass diffuser rim & warm core high inside -->
                  <ellipse cx="0" cy="74.2" rx="30.5" ry="4.2" fill="url(#ag-diffuser-core)" stroke="rgba(255,224,166,0.045)" stroke-width="0.45"/>
                  <!-- Crisp beveled lower lip edge catchlight & recessed inner warm rim -->
                  <path d="M -64.6 78 A 64.6 10.1 0 0 0 64.6 78" fill="none" stroke="url(#ag-inner-lip)" stroke-width="0.85" stroke-linecap="round"/>
                  <path d="M -66 78 A 66 11 0 0 0 66 78" fill="none" stroke="url(#ag-outer-rim)" stroke-width="0.78" stroke-linecap="round"/>
                  <path d="M -64.6 78 A 64.6 10.1 0 0 1 64.6 78" fill="none" stroke="rgba(255,216,158,0.12)" stroke-width="0.55"/>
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
      clearTimeout(watchdogTimer);
      watchdogTimer = 0;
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
      document.removeEventListener('visibilitychange', onVisibility);
      host.replaceChildren();
      activeMode = null;
      exiting = false;
      isPaused = false;
      playbackRate = 1;
      introStartedWallMs = 0;
      introStartOffsetMs = 0;
      if (!silent) triggerPageBoot();
    }

    function dismissSmooth() {
      if (exiting || !host.firstElementChild) return;
      exiting = true;
      clearTimeout(loopTimer);
      loopTimer = 0;
      clearTimeout(exitTimer);
      exitTimer = 0;
      clearTimeout(watchdogTimer);
      watchdogTimer = 0;
      document.removeEventListener('visibilitychange', onVisibility);
      if (activeMode === 'intro') triggerPageBoot();
      const veil = host.querySelector('.ag-veil');
      if (!veil) return cleanup();
      veil.classList.add('ag-exit');
      if (document.hidden || reduced.matches) return cleanup();
      try {
        const a = veil.animate([
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(1.022)' }
        ], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
        activeTracks.push(a);
        a.onfinish = cleanup;
        exitTimer = setTimeout(cleanup, 400);
      } catch {
        cleanup();
      }
    }

    function onKey(e) {
      if (activeMode === 'intro' && (e.key === 'Escape' || e.key === 'Tab')) dismissSmooth();
    }

    function onVisibility() {
      if (document.hidden || activeMode !== 'intro' || isPaused || exiting) return;
      const elapsed = introStartOffsetMs + Math.max(0, Date.now() - introStartedWallMs) * playbackRate;
      if (elapsed >= TOTAL_MS - 120) {
        cleanup();
      } else {
        scheduleEnd(elapsed);
      }
    }

    function scheduleEnd(fromMs = 0) {
      clearTimeout(loopTimer);
      clearTimeout(watchdogTimer);
      const safeRate = Math.max(0.05, playbackRate);
      introStartedWallMs = Date.now();
      introStartOffsetMs = fromMs;
      const remaining = Math.max(0, (TOTAL_MS - fromMs) / safeRate);
      loopTimer = setTimeout(cleanup, remaining + 40);
      // Hard watchdog ceiling so a throttled tab or stalled WAAPI callback can never trap the screen
      watchdogTimer = setTimeout(cleanup, Math.ceil((TOTAL_MS - fromMs + 1200) / safeRate));
    }

    const INTRO_SEEN_KEY = 'ag_intro_seen';
    function wasIntroSeen() {
      try { return sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch { return false; }
    }
    function markIntroSeen() {
      try { sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch {}
    }

    function runEntrance(opts = {}) {
      if ((reduced.matches || (opts.auto && wasIntroSeen())) && !opts.force) {
        triggerPageBoot();
        return cleanup();
      }
      if (opts.auto) markIntroSeen();
      const rate = typeof opts.rate === 'number' && opts.rate > 0 ? opts.rate : (opts.auto ? 1.5 : 1);
      cleanup(true);
      bootTriggered = false;
      document.documentElement.dataset.boot = 'wait';
      playbackRate = rate;
      activeMode = 'intro';
      isPaused = Boolean(opts.paused);
      try {
      host.innerHTML = buildIntroMarkup();
      const veil = host.querySelector('.ag-veil');
      const one = (s) => veil.querySelector(s);

      veil.addEventListener('click', dismissSmooth, { once: true });
      addEventListener('keydown', onKey);
      document.addEventListener('visibilitychange', onVisibility);

      // Kick off Peeky-style masked text boot-up right as the intro veil begins dissolving
      if (!opts.paused) {
        const dissolveAt = Math.max(0, 3960 / Math.max(0.05, playbackRate));
        bootTimer = setTimeout(triggerPageBoot, dissolveAt);
      }

      // Overall veil dissolve into live site (4020–4380ms)
      timeline(veil, [
        { t: 0, opacity: 1, transform: 'scale(1)' },
        { t: 4230, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: TOTAL_MS, opacity: 0, transform: 'scale(1.022)' }
      ]);

      // Subtle warm atmospheric room glow lifting for Act II, Act III & Hero Payoff
      timeline(one('.ag-room-glow'), [
        { t: 0, opacity: 0 },
        { t: 1290, opacity: 0, easing: 'ease-out' },
        { t: 1650, opacity: 0.38 },
        { t: 2070, opacity: 0.30 },
        { t: 2470, opacity: 0.50, easing: 'ease-in-out' },
        { t: 3150, opacity: 0.36, easing: 'ease-out' },
        { t: 3650, opacity: 0.34, easing: 'ease-in-out' },
        { t: 3930, opacity: 0.48, easing: 'ease-in-out' },
        { t: 4230, opacity: 0.24, easing: 'ease-out' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT I: MACRO KINETIC AFTERGLOW PULSE + BADGE PULL-BACK (0 → 1140ms) ───

      // Shot 1 (0–240ms): Macro rising ECG diagonal
      timeline(one('.ag-shot-1'), [
        { t: 0, opacity: 1, transform: 'translate3d(-3%, 4%, 0) scale(1.08)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 305, opacity: 1, transform: 'translate3d(2%, -2%, 0) scale(1)' },
        { t: 310, opacity: 0, transform: 'translate3d(3%, -3%, 0) scale(.98)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Shot 2 (240–460ms): Macro sharp ECG peak apex
      timeline(one('.ag-shot-2'), [
        { t: 0, opacity: 0 },
        { t: 309, opacity: 0 },
        { t: 310, opacity: 1, transform: 'translate3d(0, 6%, 0) scale(1.06)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 585, opacity: 1, transform: 'translate3d(0, -1.5%, 0) scale(1)' },
        { t: 590, opacity: 0, transform: 'translate3d(0, -4%, 0) scale(.98)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Shot 3 (460–720ms): Descending pulse tail left + bold cream peak dot right
      timeline(one('.ag-shot-3'), [
        { t: 0, opacity: 0 },
        { t: 589, opacity: 0 },
        { t: 590, opacity: 1, transform: 'scale(1.03)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 905, opacity: 1, transform: 'scale(1)' },
        { t: 910, opacity: 0, transform: 'scale(.97)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-s3-tail'), [
        { t: 0, transform: 'translateX(-48px)' },
        { t: 590, transform: 'translateX(-48px)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 910, transform: 'translateX(12px)' },
        { t: TOTAL_MS, transform: 'translateX(12px)' }
      ]);
      timeline(one('.ag-s3-dot'), [
        { t: 0, transform: 'translateX(56px)' },
        { t: 590, transform: 'translateX(56px)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 910, transform: 'translateX(-12px)' },
        { t: TOTAL_MS, transform: 'translateX(-12px)' }
      ]);

      // Shot 4 (720–1140ms): Pull-back into Afterglow's real rounded-square pulse badge
      timeline(one('.ag-loop-wrap'), [
        { t: 0, opacity: 0 },
        { t: 909, opacity: 0 },
        { t: 910, opacity: 1, transform: 'translate3d(-2%, 3%, 0) scale(3.4)', easing: 'cubic-bezier(.16,1,.3,1)' },
        { t: 1210, opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)', easing: 'ease-in-out' },
        { t: 1300, opacity: 0.94, transform: 'translate3d(0, 0, 0) scale(0.985)', easing: 'cubic-bezier(.4,0,.2,1)' },
        { t: 1440, opacity: 0, transform: 'translate3d(0, 0, 0) scale(0.88)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      // Peak dot ignites with subtle spark bloom (~930–1140ms)
      timeline(one('.ag-loop-dot-lit'), [
        { t: 0, opacity: 0 },
        { t: 1140, opacity: 0, easing: 'ease-out' },
        { t: 1250, opacity: 1 },
        { t: 1440, opacity: 1 },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-loop-spark'), [
        { t: 0, opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)' },
        { t: 1150, opacity: 0, transform: 'translate(-50%, -50%) scale(0.35)', easing: 'ease-out' },
        { t: 1270, opacity: 0.92, transform: 'translate(-50%, -50%) scale(1.18)', easing: 'ease-in' },
        { t: 1440, opacity: 0, transform: 'translate(-50%, -50%) scale(1.5)' },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT II: TRUE SINGLE-ANCHOR DAMPED PENDULUM SWING (1080 → 3040ms) ───
      const vw = Math.max(320, window.innerWidth || 1280);
      const vh = Math.max(480, window.innerHeight || 720);
      const isNarrow = vw < 560;
      const ceilPx = Math.max(120, Math.min(270, vh * (isNarrow ? 0.16 : 0.28)));
      const stageSize = Math.max(260, Math.min(440, Math.min(vw * 0.78, vh * 0.56)));
      const topPortalEdgeY = vh * 0.5 - stageSize * 0.375;
      const minLampGap = isNarrow ? 60 : 64;
      const mouthTargetY = Math.max(118, Math.min(vh * (isNarrow ? 0.25 : 0.245), topPortalEdgeY - minLampGap));
      const shadeW = Math.max(96, Math.min(152, Math.min(vw * 0.26, vh * 0.16)));
      const shadeMouthOffset = shadeW * (78 / 168);
      const pendLenPx = ceilPx + mouthTargetY - shadeMouthOffset;
      const textDistY = ceilPx + vh * 0.5;
      veil.style.setProperty('--ag-ceil', `${ceilPx.toFixed(1)}px`);
      veil.style.setProperty('--ag-shade-w', `${shadeW.toFixed(1)}px`);
      veil.style.setProperty('--ag-pend-len', `${pendLenPx.toFixed(1)}px`);

      // Mathematically genuine damped harmonic pendulum: θ(u) = -A * e^(-ζu) * cos(ωu)
      // Positive CSS rotate() swings bottom LEFT; negative swings RIGHT.
      // Weighted cast-metal damping (ζ = 1.24) over 1.25 cycles: lush right apex → center → left apex → center → gentle rebound → rest
      const maxSafeSin = Math.min(0.42, (vw * 0.36) / Math.max(1, pendLenPx + shadeMouthOffset));
      const ampDeg = Math.min(22.0, Math.max(16, Math.asin(maxSafeSin) * (180 / Math.PI)));
      const SWING_START = 1290;
      const SWING_END = 3250;
      const SWING_DUR = SWING_END - SWING_START;
      const ZETA = 1.24;
      const OMEGA = 2.5 * Math.PI;
      const SAMPLES = 64;
      const maxVelRef = ampDeg * OMEGA; // peak velocity scale for fluid shade rotational inertia

      const smoothstep = (edge0, edge1, x) => {
        const k = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
        return k * k * (3 - 2 * k);
      };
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
        // Smooth tapered heavy-shade hinge lag opposing angular velocity: 0° at release, lush trail through swings, flush 0° at rest
        const lagEnv = smoothstep(0.0, 0.14, u) * (1 - smoothstep(0.70, 1.0, u));
        const lagDeg = Math.max(-2.8, Math.min(2.8, -2.8 * (vel / Math.max(1, maxVelRef)) * lagEnv));
        const rad = deg * (Math.PI / 180);
        // Exact ray intersection on text centerline (y = 50dvh) from fixed ceiling anchor
        const xBeam = -textDistY * Math.tan(rad);
        const xTag = Math.max(-tagHalfW * 1.18, Math.min(tagHalfW * 1.18, xBeam));

        pendStops.push({ t, transform: `rotate(${deg.toFixed(3)}deg)` });
        headStops.push({ t, transform: `rotate(${lagDeg.toFixed(3)}deg)` });

        // Track tagline pool & golden light window smoothly across exact 64 samples through pass 1 + dissolve
        if (t <= 2210) {
          const fadeIn = smoothstep(1290, 1490, t);
          const fadeOut = 1 - smoothstep(1990, 2180, t);
          const poolAlpha = fadeIn * fadeOut * 0.88;
          poolStops.push({ t, opacity: Number(poolAlpha.toFixed(3)), transform: `translate3d(${xTag.toFixed(1)}px, 0, 0)` });
          winStops.push({ t, transform: `translate3d(${xTag.toFixed(1)}px, 0, 0)` });
          litStops.push({ t, transform: `translate3d(${(-xTag).toFixed(1)}px, 0, 0)` });
        }
      }
      pendStops.push({ t: TOTAL_MS, transform: 'rotate(0deg)' });
      headStops.push({ t: TOTAL_MS, transform: 'rotate(0deg)' });
      poolStops.push({ t: TOTAL_MS, opacity: 0, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` });
      const lastWin = winStops[winStops.length - 1] || { t: 2630, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` };
      const firstWin = winStops[0] || { t: SWING_START, transform: `translate3d(${tagHalfW.toFixed(1)}px, 0, 0)` };
      winStops.unshift({ t: 0, transform: firstWin.transform });
      winStops.push({ t: TOTAL_MS, transform: lastWin.transform });
      const lastLit = litStops[litStops.length - 1] || { t: 2630, transform: `translate3d(${tagHalfW.toFixed(1)}px, 0, 0)` };
      const firstLit = litStops[0] || { t: SWING_START, transform: `translate3d(${(-tagHalfW).toFixed(1)}px, 0, 0)` };
      litStops.unshift({ t: 0, transform: firstLit.transform });
      litStops.push({ t: TOTAL_MS, transform: lastLit.transform });

      // Tagline visibility & pure-compositor dual counter-translate light window synced to θ(t)
      timeline(one('.ag-tagline-wrap'), [
        { t: 0, opacity: 0 },
        { t: 1290, opacity: 0, easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 1490, opacity: 1 },
        { t: 1990, opacity: 1, easing: 'cubic-bezier(.45,0,.2,1)' },
        { t: 2180, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);
      timeline(one('.ag-tag-pool'), poolStops);
      timeline(one('.ag-tag-win'), winStops);
      timeline(one('.ag-tag-lit'), litStops);

      // Fixed ceiling anchor fades in cleanly at right apex & gently dims out over the spinning orbital portals
      timeline(one('.ag-lamp-track'), [
        { t: 0, opacity: 0 },
        { t: 1290, opacity: 0, easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 1510, opacity: 1 },
        { t: 2750, opacity: 1, easing: 'cubic-bezier(.45,0,.2,1)' },
        { t: 3250, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Pure single-anchor damped harmonic pendulum swing + subtle heavy-shade lag
      timeline(one('.ag-pendulum'), pendStops);
      timeline(one('.ag-pendulum-head'), headStops);

      // Soft warm tungsten ignition & studio dimmer fade-out across Act II → Act III
      timeline(one('.ag-beam-group'), [
        { t: 0, opacity: 0 },
        { t: 1300, opacity: 0, easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 1520, opacity: 0.94 },
        { t: 2190, opacity: 0.92, easing: 'ease-in-out' },
        { t: 2670, opacity: 0.78, easing: 'cubic-bezier(.45,0,.2,1)' },
        { t: 3010, opacity: 0.36, easing: 'ease-out' },
        { t: 3250, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── ACT III: STRAIGHT INTO 4-ARM ORBITAL PORTALS (1920 → 3420ms) — NO EARLY WORDMARK! ───

      // Shared .ag-stage fades in at dead center as tagline dissolves (badge centered, wordmark HIDDEN!)
      timeline(one('.ag-stage'), [
        { t: 0, opacity: 0, transform: 'scale(0.95)' },
        { t: 2130, opacity: 0, transform: 'scale(0.95)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 2280, opacity: 1, transform: 'scale(1)' },
        { t: TOTAL_MS, opacity: 1, transform: 'scale(1)' }
      ]);

      // Soft lingering lamp glow during orbital spin → gentle warm afterglow bloom for final wordmark payoff
      timeline(one('.ag-hero-bloom'), [
        { t: 0, opacity: 0, transform: 'scale(0.86)' },
        { t: 2170, opacity: 0, transform: 'scale(0.86)', easing: 'ease-out' },
        { t: 2470, opacity: 0.44, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 3130, opacity: 0.22, transform: 'scale(0.94)', easing: 'ease-out' },
        { t: 3550, opacity: 0.14, transform: 'scale(0.90)', easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 3850, opacity: 0.52, transform: 'scale(1.02)', easing: 'ease-in-out' },
        { t: 4230, opacity: 0.34, transform: 'scale(0.98)', easing: 'ease-out' },
        { t: 4490, opacity: 0, transform: 'scale(0.90)' },
        { t: TOTAL_MS, opacity: 0, transform: 'scale(0.90)' }
      ]);

      // Warm lamp kiss on the centered badge right before split + soft afterglow on hero settle
      timeline(one('.ag-mark-spot'), [
        { t: 0, opacity: 0 },
        { t: 2150, opacity: 0, easing: 'ease-out' },
        { t: 2270, opacity: 0.68, easing: 'ease-in' },
        { t: 2360, opacity: 0 },
        { t: 3590, opacity: 0, easing: 'ease-out' },
        { t: 3810, opacity: 0.54, easing: 'ease-in-out' },
        { t: 4230, opacity: 0.28, easing: 'ease-out' },
        { t: 4470, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // Soft warm luminous highlight gliding over "Afterglow" during the SINGLE hero reveal
      timeline(one('.ag-word-lit'), [
        { t: 0, opacity: 0 },
        { t: 3630, opacity: 0, easing: 'ease-out' },
        { t: 3850, opacity: 0.92, easing: 'ease-in-out' },
        { t: 4210, opacity: 0.42, easing: 'ease-out' },
        { t: 4450, opacity: 0 },
        { t: TOTAL_MS, opacity: 0 }
      ]);

      // ─── HERO PAYOFF (3320 → 4080ms): WORDMARK REVEALS ONCE AND ONLY ONCE ───

      // Wordmark stays strictly hidden until all 4 circles finish tucking back into the badge (3380ms)
      timeline(one('.ag-word'), [
        { t: 0, transform: 'translateX(-100%)', opacity: 0 },
        { t: 3630, transform: 'translateX(-100%)', opacity: 0, easing: 'cubic-bezier(.22,1,.36,1)' },
        { t: 3850, transform: 'translateX(0)', opacity: 1 },
        { t: TOTAL_MS, transform: 'translateX(0)', opacity: 1 }
      ]);

      // Hub starts dead center for the entire Act III orbital spin, then glides left into hero lockup (3360–3560ms)
      timeline(one('.ag-hub'), [
        { t: 0, transform: 'translate3d(0, 0, 0)' },
        { t: 3570, transform: 'translate3d(0, 0, 0)', easing: 'cubic-bezier(.65,0,.35,1)' },
        { t: 3770, transform: 'translate3d(-28.6%, 0, 0)' },
        { t: TOTAL_MS, transform: 'translate3d(-28.6%, 0, 0)' }
      ]);

      // Solid badge swaps seamlessly with the 4 clipped triangular pieces (2075 ↔ 3380)
      timeline(one('.ag-mark'), [
        { t: 0, opacity: 1 },
        { t: 2285, opacity: 1 },
        { t: 2310, opacity: 0 },
        { t: 3565, opacity: 0 },
        { t: 3590, opacity: 1 },
        { t: TOTAL_MS, opacity: 1 }
      ]);

      veil.querySelectorAll('.ag-arm').forEach((arm, i) => {
        const angle = i * 90;
        const upright = arm.querySelector('.ag-upright');

        // 4-arm opacity envelope (zero double-stacking with solid badge)
        timeline(arm, [
          { t: 0, opacity: 0, transform: `rotate(${angle}deg)` },
          { t: 2285, opacity: 0, transform: `rotate(${angle}deg)` },
          { t: 2302, opacity: 1, transform: `rotate(${angle}deg)` },
          { t: 2670, opacity: 1, transform: `rotate(${angle}deg)`, easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3330, opacity: 1, transform: `rotate(${angle + 180}deg)` },
          { t: 3570, opacity: 1, transform: `rotate(${angle + 180}deg)` },
          { t: 3592, opacity: 0, transform: `rotate(${angle + 180}deg)` },
          { t: TOTAL_MS, opacity: 0, transform: `rotate(${angle + 180}deg)` }
        ]);
        // Counter-rotate so every portal icon stays upright during 180° orbit
        timeline(upright, [
          { t: 0, transform: `rotate(${-angle}deg)` },
          { t: 2670, transform: `rotate(${-angle}deg)`, easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3330, transform: `rotate(${-angle - 180}deg)` },
          { t: TOTAL_MS, transform: `rotate(${-angle - 180}deg)` }
        ]);
        // Push outward onto radial orbit (2080–2520), tuck back (3120–3380)
        timeline(arm.querySelector('.ag-radius'), [
          { t: 0, transform: 'translateY(0)' },
          { t: 2290, transform: 'translateY(0)', easing: 'cubic-bezier(.22,1,.36,1)' },
          { t: 2730, transform: 'translateY(-25%)' },
          { t: 3330, transform: 'translateY(-25%)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3590, transform: 'translateY(0)' },
          { t: TOTAL_MS, transform: 'translateY(0)' }
        ]);
        // Triangular badge pieces shrink & fade out as portals bloom in, then reverse
        timeline(arm.querySelector('.ag-piece'), [
          { t: 0, opacity: 1, transform: 'scale(1)' },
          { t: 2290, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 2350, opacity: 1, transform: 'scale(1)' },
          { t: 2570, opacity: 0, transform: 'scale(.36)' },
          { t: 3410, opacity: 0, transform: 'scale(.36)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3550, opacity: 1, transform: 'scale(1)' },
          { t: 3592, opacity: 1, transform: 'scale(1)' },
          { t: TOTAL_MS, opacity: 1, transform: 'scale(1)' }
        ]);
        // Exact 4 original circular portals bloom in & tuck back
        timeline(arm.querySelector('.ag-portal'), [
          { t: 0, opacity: 0, transform: 'scale(.14)' },
          { t: 2290, opacity: 0, transform: 'scale(.14)', easing: 'cubic-bezier(.22,1,.36,1)' },
          { t: 2490, opacity: 1, transform: 'scale(.6)' },
          { t: 2730, opacity: 1, transform: 'scale(1)' },
          { t: 3330, opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.65,0,.35,1)' },
          { t: 3480, opacity: 1, transform: 'scale(.58)' },
          { t: 3590, opacity: 0, transform: 'scale(.14)' },
          { t: TOTAL_MS, opacity: 0, transform: 'scale(.14)' }
        ]);
      });

      // Deterministic portal micro-animations (scrub cleanly forward & backward!)
      timeline(one('.ag-pulse-ring'), [
        { t: 0, transform: 'scale(1)', opacity: 0.9 },
        { t: 2430, transform: 'scale(1)', opacity: 0.9, easing: 'ease-out' },
        { t: 2970, transform: 'scale(2.8)', opacity: 0 },
        { t: 2971, transform: 'scale(1)', opacity: 0.9, easing: 'ease-out' },
        { t: 3510, transform: 'scale(2.8)', opacity: 0 },
        { t: TOTAL_MS, transform: 'scale(2.8)', opacity: 0 }
      ]);
      timeline(one('.ag-bub-1'), [
        { t: 0, transform: 'translateY(0)' },
        { t: 2430, transform: 'translateY(0)', easing: 'ease-in-out' },
        { t: 2950, transform: 'translateY(-3.5px)', easing: 'ease-in-out' },
        { t: 3470, transform: 'translateY(0)' },
        { t: TOTAL_MS, transform: 'translateY(0)' }
      ]);
      timeline(one('.ag-bub-2'), [
        { t: 0, transform: 'translateY(0)' },
        { t: 2510, transform: 'translateY(0)', easing: 'ease-in-out' },
        { t: 3010, transform: 'translateY(3.5px)', easing: 'ease-in-out' },
        { t: 3510, transform: 'translateY(0)' },
        { t: TOTAL_MS, transform: 'translateY(0)' }
      ]);
      veil.querySelectorAll('.ag-radar').forEach((el) => {
        timeline(el, [
          { t: 0, transform: 'rotate(0deg)' },
          { t: 2390, transform: 'rotate(0deg)' },
          { t: 3550, transform: 'rotate(360deg)' },
          { t: TOTAL_MS, transform: 'rotate(360deg)' }
        ]);
      });
      timeline(one('.ag-heart'), [
        { t: 0, transform: 'scale(1)' },
        { t: 2450, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 2700, transform: 'scale(1.13)', easing: 'ease-in-out' },
        { t: 2950, transform: 'scale(1)', easing: 'ease-in-out' },
        { t: 3200, transform: 'scale(1.09)', easing: 'ease-in-out' },
        { t: 3470, transform: 'scale(1)' },
        { t: TOTAL_MS, transform: 'scale(1)' }
      ]);
      timeline(one('.ag-spark'), [
        { t: 0, opacity: 0.35, transform: 'scale(.75)' },
        { t: 2450, opacity: 0.35, transform: 'scale(.75)', easing: 'ease-in-out' },
        { t: 2970, opacity: 1, transform: 'scale(1.2)', easing: 'ease-in-out' },
        { t: 3490, opacity: 0.4, transform: 'scale(.8)' },
        { t: TOTAL_MS, opacity: 0.4, transform: 'scale(.8)' }
      ]);

      const startAt = Math.max(0, Math.min(TOTAL_MS, Number(opts.startAt) || 0));
      if (opts.paused) {
        isPaused = true;
        for (const a of activeTracks) { a.pause(); a.currentTime = startAt; }
      } else {
        isPaused = false;
        if (startAt > 0) for (const a of activeTracks) a.currentTime = startAt;
        scheduleEnd(startAt);
      }
      } catch {
        cleanup();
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
      clearTimeout(watchdogTimer);
      watchdogTimer = 0;
      isPaused = true;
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
        if (!isPaused && activeTracks.length && activeTracks[0].playState === 'running') {
          scheduleEnd(cur);
        }
      }
    }

    function showProcessing(count) {
      if (reduced.matches) return;
      clearTracks();
      removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      exiting = false;
      isPaused = false;
      activeMode = 'processing';
      try {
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
      } catch {
        cleanup();
      }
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
    runEntrance({ auto: true });
  })();
