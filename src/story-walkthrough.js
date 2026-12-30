// 7-Step Interactive Story Walkthrough + Thinking -> Ready Burst Finale
// Mirrors the exact flow, pacing, and motion choreography from Yash's reference video,
// with a multi-color warm heatmap spectrum, live interactive hover preview, count-ups,
// staggered card/bubble/bar entrances, and smooth Thinking -> Ready confetti burst.

const WALK_STOP = new Set((
  'the and for you that with this have from not but are was were your they their them what when where which who whom how why can could would should will may might just really like good great best better bad got get going been being also into about over after before more most some any all out off too very now then than here there its our his her she him yes yeah yea yep nah nope okay ok alright sure fine hmm haa haan hai hain tha thi hey hello hi bye goodnight morning night today tomorrow yesterday tonight much many few both each every one two three still know think feel want need make time back well come let say tell see look even way right left same other only next last first new old big small long short little end put run try ask call keep give take wait done doing did does has had never always ever already maybe actually basically honestly really pretty almost just even though because since while until during without against between through under around along across dont cant wont didnt isnt arent wasnt werent doesnt hasnt havent youre ive ill youve thats theres whats hes shes theyre gonna wanna gotta kinda bro bruh dude man guy lol lmao omg tbh ngl fr rn idk pls plz thx thanks thank sorry btw lmk brb http https www com org net io reel reels instagram youtube spotify whatsapp snapchat telegram link attachment liked message messages unsent deleted omitted media photo video audio voice sticker gif image forwarded sent kya kyu kyun nahi nhi nai ha han na thik theek acha accha achha yaar bhai bhi toh aur par lekin mein main mujhe mera meri mere tera teri tere tujhe tum tumhe hum hume uska uski usko yeh ye woh wo koi kuch sab abhi phir fir baad pehle kar kro karo karna krna karta kiya diya liya gaya gayi gaye raha rahi rahe rha rhi hoga hogi hota hua hui hun hoon hu wala wali wale bhot bahut zyada thoda bas oye abe arre are waise aise jaise sirf lag laga raho sakta chahiye padega idhar udhar yahan wahan jab tab kab agar tak saath bina kaise kahan kaun kitna matlab samajh dekh dekho suno sun bolo bol bata batao pata puch soch aaj kal parso din raat subah shaam waqt jao aao chal chalo ruk mat sahi galat bilkul pakka sach baat kaam dena dene denge deta lena lene bhej bheja bheje bhejo baje aaspas rakh rakhna aana aaya jana jaana mil mila pad reh hona acche ache'
).split(/\s+/).filter(Boolean));

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtLongDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function fmtShortDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '';
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function topWordsPerSpeaker(messages, youName, partnerName) {
  const counts = new Map([[youName, new Map()], [partnerName, new Map()]]);
  for (const m of messages || []) {
    if (!m || m.isMediaOnly || !m.text) continue;
    const bucket = counts.get(m.sender);
    if (!bucket) continue;
    const clean = String(m.text).replace(/https?:\/\/\S+/g, ' ').replace(/['’]/g, '').toLowerCase();
    const tokens = clean.match(/[a-z]{3,18}/g) || [];
    for (const tok of tokens) {
      if (WALK_STOP.has(tok) || /(.)\1{3,}/.test(tok)) continue;
      bucket.set(tok, (bucket.get(tok) || 0) + 1);
    }
  }
  const top3 = (name) => [...(counts.get(name)?.entries() || [])]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));
  return { you: top3(youName), partner: top3(partnerName) };
}

function buildHeatmapGrids(days) {
  const byDate = new Map();
  const yearsSet = new Set();
  const activeCounts = [];
  let maxTotal = 1;

  for (const d of days || []) {
    if (!d?.date || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) continue;
    const yr = d.date.slice(0, 4);
    yearsSet.add(yr);
    const count = Number(d.total) || 0;
    const score = (typeof d.score === 'number' && Number.isFinite(d.score)) ? d.score : null;
    byDate.set(d.date, { count, score });
    if (count > 0) activeCounts.push(count);
    if (count > maxTotal) maxTotal = count;
  }

  const years = yearsSet.size
    ? [...yearsSet].sort((a, b) => b.localeCompare(a))
    : [String(new Date().getFullYear())];

  activeCounts.sort((a, b) => a - b);
  const hasSpread = activeCounts.length > 1 && activeCounts[activeCounts.length - 1] > activeCounts[0];
  const p90 = activeCounts.length
    ? activeCounts[Math.floor((activeCounts.length - 1) * 0.9)]
    : maxTotal;

  const rankOf = (count) => {
    if (activeCounts.length <= 1) return 1;
    let lo = 0;
    let hi = activeCounts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (activeCounts[mid] < count) lo = mid + 1;
      else hi = mid;
    }
    return lo / (activeCounts.length - 1);
  };

  const levelFor = (count, score) => {
    if (count <= 0) return 0;
    if (score !== null && score >= 8.5) return 5;
    if (hasSpread && activeCounts.length >= 8 && count >= p90) return 5;
    if (hasSpread && activeCounts.length < 8 && count === maxTotal) return 5;
    if (hasSpread && activeCounts.length >= 8) {
      const q = rankOf(count);
      if (q >= 0.72) return 4;
      if (q >= 0.45) return 3;
      if (q >= 0.2) return 2;
      return 1;
    }
    const sr = Math.sqrt(count / maxTotal);
    if (sr >= 0.78) return 4;
    if (sr >= 0.56) return 3;
    if (sr >= 0.34) return 2;
    return 1;
  };

  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  let totalActiveDays = 0;

  const grids = years.map((year, yearIdx) => {
    let activeInYear = 0;
    let dayIndex = 0;
    const isLeap = new Date(Date.UTC(Number(year), 1, 29)).getUTCMonth() === 1;
    const totalDaysInYear = isLeap ? 366 : 365;
    const yearOffset = yearIdx * 240;

    const rows = months.map((letter, mi) => {
      const mm = String(mi + 1).padStart(2, '0');
      const daysInMonth = new Date(Date.UTC(Number(year), mi + 1, 0)).getUTCDate();
      const cells = [];
      for (let day = 1; day <= 31; day++) {
        if (day > daysInMonth) {
          cells.push({ lvl: -1, date: '', count: 0, score: null, delay: 0 });
          continue;
        }
        const key = `${year}-${mm}-${String(day).padStart(2, '0')}`;
        const info = byDate.get(key) || { count: 0, score: null };
        const lvl = levelFor(info.count, info.score);
        if (info.count > 0) activeInYear += 1;
        // Smooth chronological wave across Jan -> Dec (~2.1s total sweep)
        const delay = yearOffset + Math.round((dayIndex / totalDaysInYear) * 2100);
        dayIndex += 1;
        cells.push({ lvl, date: key, count: info.count, score: info.score, delay });
      }
      return { letter, cells };
    });

    totalActiveDays += activeInYear;
    return { year, activeInYear, rows };
  });

  return { years, totalActiveDays, grids };
}

function buildConfettiMarkup() {
  const colors = ['#ff5db1', '#ffd43b', '#5ce0a8', '#60a5fa', '#a78bfa', '#fb923c'];
  const shapes = ['circle', 'square', 'pill', 'diamond'];
  return Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * 360;
    const dist = 88 + (i % 3) * 28;
    const shape = shapes[i % 4];
    const delay = (i % 5) * 0.03;
    return `<i class="wk-cf wk-cf-${shape}" style="--ang:${angle}deg;--dist:${dist}px;--c:${colors[i % colors.length]};--delay:${delay}s"></i>`;
  }).join('');
}

export function renderWalkthroughOverlay({ step, skeleton, editorial, messages, expandedLong, burst, isFirstEnter = true }) {
  const s = skeleton || {};
  const ed = editorial || {};
  const meta = s.meta || {};
  const youName = meta.youName || 'You';
  const partnerName = meta.partnerName || 'Partner';
  const days = s.days || [];

  // Interstitial Thinking -> Ready Burst Finale (step === 8)
  if (step === 8) {
    const confetti = buildConfettiMarkup();
    const fillPct = burst ? 100 : 0;
    return `
      <div class="wk-overlay wk-thinking-screen${burst ? ' is-burst' : ''}${isFirstEnter ? ' is-enter' : ''}" role="dialog" aria-modal="true" aria-label="Preparing your Afterglow report" data-wk-step="8">
        <div class="wk-thinking-stage">
          <div class="wk-aura-wrap">
            <span class="wk-aura" aria-hidden="true"></span>
            <span class="wk-orbit" aria-hidden="true">
              <i class="wk-od wk-od-1"></i>
              <i class="wk-od wk-od-2"></i>
              <i class="wk-od wk-od-3"></i>
              <i class="wk-od wk-od-4"></i>
            </span>
            <div class="wk-avatar-ring" aria-hidden="true">
              <span class="wk-avatar-arc" aria-hidden="true"></span>
              <svg class="wk-logo-svg" width="54" height="54" viewBox="0 0 64 64" fill="none">
                <defs>
                  <linearGradient id="wkLogoGrad" x1="6" y1="32" x2="58" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#ff6b9d"/>
                    <stop offset="50%" stop-color="#ffd166"/>
                    <stop offset="100%" stop-color="#60a5fa"/>
                  </linearGradient>
                </defs>
                <path class="wk-logo-ghost" d="M8 34h12l6-16 8 30 7-22 5 8h10" stroke="url(#wkLogoGrad)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"/>
                <path class="wk-logo-pulse" d="M8 34h12l6-16 8 30 7-22 5 8h10" stroke="url(#wkLogoGrad)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
                <circle class="wk-logo-dot" cx="34" cy="48" r="2.6" fill="#fff"/>
              </svg>
            </div>
            <div class="wk-thought-trail" aria-hidden="true">
              <i class="wk-tr-dot wk-tr-1"></i>
              <i class="wk-tr-dot wk-tr-2"></i>
              <span class="wk-thought-card" id="wk-thought-emoji">${burst ? '🎉' : '🤔'}</span>
            </div>
            <div class="wk-confetti-ring" id="wk-confetti-ring" aria-hidden="true">${burst ? confetti : ''}</div>
          </div>
          <h2 class="wk-think-title${burst ? ' is-ready' : ''}" id="wk-think-title">${burst ? 'Your report is ready!' : 'Afterglow is thinking...'}</h2>
          <p class="wk-think-sub" id="wk-think-sub" aria-live="polite">${burst ? 'Every quote checked against your real chat.' : 'Reading your standout moments & checking quotes…'}</p>
          <div class="wk-think-bar"><i id="wk-think-fill" style="width:${fillPct}%"></i></div>
          <div class="wk-think-actions" id="wk-think-actions">
            ${burst
              ? `<button type="button" class="wk-open-btn" id="wk-finish">Open full report →</button>`
              : `<button type="button" class="wk-skip-link" id="wk-skip">Skip</button>`}
          </div>
        </div>
      </div>`;
  }

  const pct = Math.max(14, Math.min(100, Math.round((step / 7) * 100)));
  let body = '';
  let btnDelay = 290;

  if (step === 1) {
    const cal = buildHeatmapGrids(days);
    const yearLabel = cal.years.length > 1
      ? `${cal.years[cal.years.length - 1]}–${cal.years[0]}`
      : cal.years[0];
    const defaultPreview = cal.totalActiveDays
      ? `Hover a day · ${cal.totalActiveDays.toLocaleString()} active days`
      : `Hover a day · ${yearLabel}`;
    btnDelay = 290;
    body = `
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">Your years, day by day.</h1>
      <p class="wk-sub wk-rise" style="--ri:90ms">One square per day. Warmth builds the more you talked.</p>
      <div class="wk-heat-card wk-rise" style="--ri:170ms" aria-label="Activity calendar ${esc(yearLabel)}">
        <div class="wk-heat-head">
          <div class="wk-heat-title">
            <span>Calendar</span>
            <strong>${esc(yearLabel)}</strong>
          </div>
          <div class="wk-heat-preview" id="wk-heat-preview" data-default="${esc(defaultPreview)}" aria-live="polite">${esc(defaultPreview)}</div>
        </div>
        <div class="wk-heat-years">
          ${cal.grids.map((grid) => `
            <section class="wk-heat-year-block" aria-label="${esc(grid.year)}">
              ${cal.grids.length > 1 ? `<div class="wk-heat-year-lbl">${esc(grid.year)}</div>` : ''}
              <div class="wk-heat-scroll">
                <div class="wk-heat-grid">
                  ${grid.rows.map((row, ri) => `
                    <div class="wk-heat-row" style="--rd:${Math.min(1800, ri * 95)}ms">
                      <span class="wk-heat-m">${row.letter}</span>
                      <div class="wk-heat-cells">
                        ${row.cells.map((c) => {
                          if (c.lvl < 0) return '<i class="wk-cell is-pad"></i>';
                          const shortDate = c.date ? fmtShortDate(c.date) : '';
                          const scoreStr = c.score !== null ? c.score.toFixed(1) : '';
                          const tip = c.date
                            ? `${shortDate} · ${c.count.toLocaleString()} ${c.count === 1 ? 'msg' : 'msgs'}${scoreStr ? ` · ${scoreStr}/10` : ''}`
                            : '';
                          return `<i class="wk-cell lvl-${c.lvl}" data-wk-cell="1" data-date="${esc(c.date)}" data-tip="${esc(tip)}" title="${esc(tip)}"${c.count > 0 ? ' role="button" tabindex="0"' : ''}></i>`;
                        }).join('')}
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            </section>
          `).join('')}
        </div>
        <div class="wk-heat-legend" aria-hidden="true">
          <span>Quiet</span>
          <i class="wk-leg-sw lvl-0"></i>
          <i class="wk-leg-sw lvl-1"></i>
          <i class="wk-leg-sw lvl-2"></i>
          <i class="wk-leg-sw lvl-3"></i>
          <i class="wk-leg-sw lvl-4"></i>
          <i class="wk-leg-sw lvl-5"></i>
          <span>Peak</span>
        </div>
      </div>`;
  } else if (step === 2) {
    const youTotal = Number(s.story?.you_total) || 0;
    const partnerTotal = Number(s.story?.partner_total) || 0;
    const tot = (youTotal + partnerTotal) || 1;
    const youPct = Math.round((youTotal / tot) * 100);
    const partnerPct = 100 - youPct;
    const r = 52;
    const circ = 2 * Math.PI * r;
    const youLen = (youPct / 100) * circ;
    const youOffset = circ - youLen;
    const stYou = ed.starters?.find((x) => x.name === youName) || ed.starters?.[0] || { name: youName, pct: 50 };
    const stPct = Math.max(0, Math.min(100, Number(stYou.pct) || 0));
    btnDelay = 310;
    body = `
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">Who talks, who starts.</h1>
      <div class="wk-pastel wk-p-mint wk-rise" style="--ri:0ms">
        <div class="wk-kicker">Messages</div>
        <div class="wk-msg-split">
          <div><span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span><div class="wk-big-num" data-wk-count="${youTotal}">0</div></div>
          <div><span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span><div class="wk-big-num" data-wk-count="${partnerTotal}">0</div></div>
        </div>
      </div>
      <div class="wk-pastel wk-p-lav wk-rise" style="--ri:110ms">
        <div class="wk-kicker">Share of voice</div>
        <div class="wk-donut-row">
          <svg width="136" height="136" viewBox="0 0 136 136" class="wk-donut" aria-hidden="true">
            <circle cx="68" cy="68" r="${r}" fill="none" stroke="var(--partner)" stroke-width="20"/>
            <circle class="wk-donut-seg" cx="68" cy="68" r="${r}" fill="none" stroke="var(--you)" stroke-width="20" stroke-dasharray="${circ.toFixed(1)} ${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}" data-target-offset="${youOffset.toFixed(1)}" stroke-linecap="butt" transform="rotate(-90 68 68)"/>
          </svg>
          <div class="wk-donut-legend">
            <div><span class="wk-pct" data-wk-count="${youPct}" data-wk-suffix="%">0%</span><span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span></div>
            <div><span class="wk-pct" data-wk-count="${partnerPct}" data-wk-suffix="%">0%</span><span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span></div>
          </div>
        </div>
      </div>
      <div class="wk-pastel wk-p-pink wk-rise" style="--ri:220ms">
        <div class="wk-kicker">Who starts the conversation</div>
        <div class="wk-start-row">
          <span class="wk-start-name">${esc(stYou.name)}</span>
          <div class="wk-start-track"><i class="wk-start-fill" style="width:${stPct}%"></i></div>
          <strong class="wk-start-pct" data-wk-count="${stPct}" data-wk-suffix="%">0%</strong>
        </div>
      </div>`;
  } else if (step === 3) {
    const rec = ed.recordDay || (days.slice().sort((a, b) => (b.total || 0) - (a.total || 0))[0] || { date: '', total: 0 });
    const hourly = ed.hourly || s.story?.hourly?.map((x) => x.total) || Array(24).fill(0);
    const maxH = Math.max(1, ...hourly);
    const recTotal = Number(rec.total) || 0;
    const streakDays = Number(ed.streakDays) || 0;
    const silenceDays = Number(ed.longestSilenceDays) || 0;
    btnDelay = 320;
    body = `
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">Your rhythm.</h1>
      <div class="wk-pastel wk-p-peach wk-rise" style="--ri:0ms">
        <div class="wk-kicker">Record day</div>
        <div class="wk-rec-line"><span class="wk-big-num" data-wk-count="${recTotal}">0</span> <span class="wk-unit">messages on ${esc(fmtLongDate(rec.date))}</span></div>
      </div>
      <div class="wk-bento-2">
        <div class="wk-pastel wk-p-mint wk-rise" style="--ri:90ms">
          <div class="wk-kicker">Streak</div>
          <div class="wk-big-num"><span data-wk-count="${streakDays}">0</span> <span class="wk-unit">days</span></div>
        </div>
        <div class="wk-pastel wk-p-pink wk-rise" style="--ri:160ms">
          <div class="wk-kicker">Longest silence</div>
          <div class="wk-big-num"><span data-wk-count="${silenceDays}">0</span> <span class="wk-unit">days</span></div>
        </div>
      </div>
      <div class="wk-pastel wk-p-yellow wk-rise" style="--ri:240ms">
        <div class="wk-kicker">By hour</div>
        <div class="wk-hour-bars" role="img" aria-label="24-hour message distribution">
          ${hourly.map((cnt, h) => {
            const c = Number(cnt) || 0;
            const ht = c ? Math.max(6, Math.round((c / maxH) * 100)) : 4;
            const isNight = h < 5 || h >= 22;
            const isPeak = c > 0 && c === maxH;
            const isKey = h % 6 === 0 || isPeak;
            return `<div class="wk-h-col${isNight ? ' is-night' : ''}${isPeak ? ' is-peak' : ''}${isKey ? ' is-key' : ''}" style="--hi:${h}" title="${esc(`${String(h).padStart(2, '0')}:00 · ${c.toLocaleString()} msgs`)}"><i style="height:${ht}%"></i><span>${String(h).padStart(2, '0')}</span></div>`;
          }).join('')}
        </div>
      </div>`;
  } else if (step === 4) {
    const items = (ed.longestBySpeaker || []).slice(0, 2);
    btnDelay = 280;
    body = `
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">The longest message.</h1>
      <div class="wk-long-stack">
        ${items.length ? items.map((it, idx) => {
          const isYou = it.sender === youName;
          const isExp = Boolean(expandedLong?.[idx]);
          return `
            <article class="wk-card wk-long-card wk-rise" style="--ri:${90 + idx * 120}ms">
              <div class="wk-long-head">
                <div class="wk-long-who">
                  <strong>${esc(it.sender)}</strong>
                  <span class="wk-long-date">${esc(fmtLongDate(it.date))}</span>
                </div>
                <div class="wk-long-wc">
                  <b>${(Number(it.wordCount) || 0).toLocaleString()}</b>
                  <span>words</span>
                </div>
              </div>
              <div class="wk-long-bubble ${isYou ? 'is-out' : 'is-in'}${isExp ? ' is-expanded' : ''}" data-wk-long-body="${idx}">
                <p>${esc(it.text)}</p>
                <span class="wk-fade" aria-hidden="true"></span>
              </div>
              <button type="button" class="wk-see-more" data-wk-expand="${idx}" aria-expanded="${isExp ? 'true' : 'false'}">${isExp ? 'Show less' : 'See more'}</button>
            </article>`;
        }).join('') : `<div class="wk-card wk-rise" style="--ri:90ms"><p class="wk-sub" style="margin:0">No long text messages found in this chat.</p></div>`}
      </div>`;
  } else if (step === 5 || step === 6) {
    const list = step === 5 ? (ed.firstExchange || []) : (ed.lastExchange || []);
    const dt = list[0]?.date || (step === 5 ? meta.startDate : meta.endDate);
    btnDelay = Math.min(480, 180 + Math.min(list.length, 6) * 110);
    body = `
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">${step === 5 ? 'It all started here.' : 'And for now, it ends here.'}</h1>
      <article class="wk-card wk-chat-card wk-rise" style="--ri:90ms">
        <div class="wk-card-date">${esc(fmtLongDate(dt))}</div>
        <div class="wk-bubbles">
          ${list.length ? list.map((m, i) => {
            const isOut = m.sender === youName;
            const bi = Math.min(i, 12);
            return `<div class="wk-bub-row ${isOut ? 'is-out' : 'is-in'}" style="--bi:${bi}">
              <div class="wk-bub ${isOut ? 'is-out' : 'is-in'}">
                ${!isOut ? `<span class="wk-bub-sender">${esc(m.sender)}</span>` : ''}
                <span>${esc(m.text)}</span>
              </div>
            </div>`;
          }).join('') : `<p class="wk-sub" style="margin:0">No messages recorded for this moment.</p>`}
        </div>
      </article>`;
  } else {
    const words = topWordsPerSpeaker(messages, youName, partnerName);
    const emoYou = (s.story?.top_emojis_you || []).slice(0, 3);
    const emoPartner = (s.story?.top_emojis_partner || []).slice(0, 3);
    const ambientPool = [...emoYou.map((x) => x.e), ...emoPartner.map((x) => x.e)].filter(Boolean);
    const fallbackPool = ['💬', '✨', '😂', '😭', '🫶', '🌙', '💫', '🔥'];
    const bgEmojis = Array.from({ length: 10 }, (_, i) => (ambientPool.length ? ambientPool[i % ambientPool.length] : fallbackPool[i % fallbackPool.length]));
    const bgLayer = `<div class="wk-words-bg" aria-hidden="true">${bgEmojis.map((em, i) => `<span class="wk-bg-em wk-bg-em-${i}" style="--ed:${(i * -1.3).toFixed(1)}s">${esc(em)}</span>`).join('')}</div>`;
    btnDelay = 340;
    body = `
      ${bgLayer}
      <h1 class="wk-h1 wk-rise" style="--ri:0ms">Your words.</h1>
      <div class="wk-pastel wk-p-mint wk-words-card wk-rise" style="--ri:80ms">
        <div class="wk-kicker">Most used words</div>
        <div class="wk-words-grid">
          <div>
            <span class="wk-dot-lbl wk-speaker-name"><i class="wk-dot is-you"></i>${esc(youName)}</span>
            <ul class="wk-word-list">${(words.you.length ? words.you : (ed.topWords || []).slice(0, 3)).map((w, idx) => `<li class="wk-pop-item" style="--wi:${idx}"><strong>${esc(w.word)}</strong><span>${Number(w.count) || 0}</span></li>`).join('') || '<li>—</li>'}</ul>
          </div>
          <div>
            <span class="wk-dot-lbl wk-speaker-name"><i class="wk-dot is-them"></i>${esc(partnerName)}</span>
            <ul class="wk-word-list">${(words.partner.length ? words.partner : (ed.topWords || []).slice(3, 6)).map((w, idx) => `<li class="wk-pop-item" style="--wi:${idx + 1}"><strong>${esc(w.word)}</strong><span>${Number(w.count) || 0}</span></li>`).join('') || '<li>—</li>'}</ul>
          </div>
        </div>
      </div>
      <div class="wk-pastel wk-p-yellow wk-words-card wk-rise" style="--ri:190ms">
        <div class="wk-kicker">Most used emojis</div>
        <div class="wk-words-grid">
          <div>
            <span class="wk-dot-lbl wk-speaker-name"><i class="wk-dot is-you"></i>${esc(youName)}</span>
            <div class="wk-emo-list">${emoYou.map((x, idx) => `<span class="wk-pop-item wk-emo-row" style="--wi:${idx}"><b class="wk-emo-g" style="--ei:${idx}">${esc(x.e)}</b><small>${Number(x.c) || 0}</small></span>`).join('') || '<small>—</small>'}</div>
          </div>
          <div>
            <span class="wk-dot-lbl wk-speaker-name"><i class="wk-dot is-them"></i>${esc(partnerName)}</span>
            <div class="wk-emo-list">${emoPartner.map((x, idx) => `<span class="wk-pop-item wk-emo-row" style="--wi:${idx + 1}"><b class="wk-emo-g" style="--ei:${idx + 1}">${esc(x.e)}</b><small>${Number(x.c) || 0}</small></span>`).join('') || '<small>—</small>'}</div>
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="wk-overlay${isFirstEnter ? ' is-enter' : ''}" role="dialog" aria-modal="true" aria-label="Chat story recap step ${step} of 7" data-wk-step="${step}">
      <header class="wk-topbar">
        <button type="button" class="wk-back-btn" id="wk-prev" aria-label="${step === 1 ? 'Skip recap' : 'Previous step'}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="wk-prog-track"><i style="width:${pct}%"></i></div>
        <span class="wk-step-lbl">${step} of 7</span>
        <button type="button" class="wk-skip-top" id="wk-skip">Skip</button>
      </header>
      <main class="wk-body">
        <div class="wk-step-anim" data-step="${step}">${body}</div>
        <button type="button" class="wk-continue-btn wk-rise" style="--ri:${btnDelay}ms" id="wk-next">${step === 7 ? 'Reveal full report →' : 'Continue →'}</button>
      </main>
    </div>`;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function animateWalkthroughCounts(overlay) {
  const nodes = overlay.querySelectorAll('[data-wk-count]');
  if (!nodes.length) return;
  if (prefersReducedMotion()) {
    nodes.forEach((el) => {
      const target = Number(el.dataset.wkCount) || 0;
      el.textContent = `${target.toLocaleString()}${el.dataset.wkSuffix || ''}`;
    });
    return;
  }
  nodes.forEach((el, idx) => {
    const target = Number(el.dataset.wkCount) || 0;
    const suffix = el.dataset.wkSuffix || '';
    const dur = 760;
    const delay = Math.min(idx * 45, 180);
    const start = performance.now() + delay;
    const tick = (now) => {
      if (!el.isConnected) return;
      if (now < start) {
        requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased).toLocaleString()}${suffix}`;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function triggerWalkthroughBurst(overlay, onFinish) {
  if (!overlay || overlay.classList.contains('is-burst')) return;
  overlay.classList.add('is-burst');
  const emoji = overlay.querySelector('#wk-thought-emoji');
  if (emoji) {
    emoji.textContent = '🎉';
    emoji.classList.remove('is-pop');
    void emoji.offsetWidth;
    emoji.classList.add('is-pop');
  }
  const title = overlay.querySelector('#wk-think-title');
  if (title) {
    title.textContent = 'Your report is ready!';
    title.classList.add('is-ready');
  }
  const ring = overlay.querySelector('#wk-confetti-ring');
  if (ring) {
    ring.innerHTML = buildConfettiMarkup();
  }
  const fill = overlay.querySelector('#wk-think-fill');
  if (fill) fill.style.width = '100%';
  const actions = overlay.querySelector('#wk-think-actions');
  if (actions) {
    actions.innerHTML = `<button type="button" class="wk-open-btn" id="wk-finish">Open full report →</button>`;
    actions.querySelector('#wk-finish')?.addEventListener('click', onFinish);
  }
}

let activeStep1Io = null;

export function enhanceWalkthroughOverlay(overlay, { step, burst, onJumpDate } = {}) {
  if (activeStep1Io) { activeStep1Io.disconnect(); activeStep1Io = null; }
  if (!overlay || typeof window === 'undefined') return;
  const reduced = prefersReducedMotion();

  if (step === 1) {
    const heatCard = overlay.querySelector('.wk-heat-card');
    if (heatCard) {
      const triggerWave = () => heatCard.classList.add('is-wave-in');
      if (reduced) {
        triggerWave();
      } else if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            triggerWave();
            io.disconnect();
            if (activeStep1Io === io) activeStep1Io = null;
          }
        }, { threshold: 0.1 });
        activeStep1Io = io;
        io.observe(heatCard);
        // Ensure wave runs promptly when step 1 is already visible inside overlay
        requestAnimationFrame(() => {
          const r = heatCard.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) {
            requestAnimationFrame(triggerWave);
          }
        });
      } else {
        requestAnimationFrame(() => requestAnimationFrame(triggerWave));
      }
    }

    const preview = overlay.querySelector('#wk-heat-preview');
    const yearsWrap = overlay.querySelector('.wk-heat-years') || overlay.querySelector('.wk-heat-grid');
    if (preview && yearsWrap) {
      const defText = preview.dataset.default || '';
      const showCell = (cell) => {
        const tip = cell?.dataset?.tip;
        if (!tip) return;
        preview.textContent = tip;
        preview.classList.add('is-active');
      };
      const resetPreview = () => {
        preview.textContent = defText;
        preview.classList.remove('is-active');
      };
      yearsWrap.addEventListener('pointerover', (e) => {
        const cell = e.target.closest?.('[data-wk-cell]');
        if (cell) showCell(cell);
      });
      yearsWrap.addEventListener('click', (e) => {
        const cell = e.target.closest?.('[data-wk-cell]');
        if (!cell) return;
        showCell(cell);
        const dt = cell.dataset.date;
        if (dt && !cell.classList.contains('lvl-0') && typeof onJumpDate === 'function') {
          onJumpDate(dt);
        }
      });
      yearsWrap.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const cell = e.target.closest?.('[data-wk-cell]');
        if (!cell) return;
        const dt = cell.dataset.date;
        if (dt && !cell.classList.contains('lvl-0') && typeof onJumpDate === 'function') {
          e.preventDefault();
          onJumpDate(dt);
        }
      });
      yearsWrap.addEventListener('pointerleave', resetPreview);
    }
    return;
  }

  if (step === 2 || step === 3) {
    animateWalkthroughCounts(overlay);
  }

  if (step === 2) {
    const seg = overlay.querySelector('.wk-donut-seg');
    if (seg) {
      const targetOffset = seg.dataset.targetOffset || '0';
      if (reduced) {
        seg.setAttribute('stroke-dashoffset', targetOffset);
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (seg.isConnected) seg.setAttribute('stroke-dashoffset', targetOffset);
          });
        });
      }
    }
    return;
  }

  if (step === 8 && !burst) {
    const fill = overlay.querySelector('#wk-think-fill');
    if (fill) {
      if (reduced) {
        fill.style.width = '65%';
      } else {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (fill.isConnected && !overlay.classList.contains('is-burst')) {
              fill.style.width = '65%';
            }
          });
        });
      }
    }
  }
}
