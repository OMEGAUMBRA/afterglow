// 7-Step Interactive Story Walkthrough + Thinking -> Ready Burst Finale
// Mirrors the exact flow, pacing, and motion choreography from Yash's reference video,
// adapted cleanly to Afterglow's themes (Bubblegum, Anime/Sakura, Cafe).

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

function topWordsPerSpeaker(messages, youName, partnerName) {
  const counts = new Map([[youName, new Map()], [partnerName, new Map()]]);
  for (const m of messages || []) {
    if (!m || m.isMediaOnly || !m.text) continue;
    const bucket = counts.get(m.sender);
    if (!bucket) continue;
    const clean = String(m.text).replace(/https?:\/\/\S+/g, ' ').toLowerCase();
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

function buildHeatmapGrid(days) {
  const byDate = new Map();
  let maxTotal = 1;
  let latestYear = '';
  for (const d of days || []) {
    if (!d?.date) continue;
    const yr = d.date.slice(0, 4);
    if (yr > latestYear) latestYear = yr;
    byDate.set(d.date, d.total || 0);
    if ((d.total || 0) > maxTotal) maxTotal = d.total || 0;
  }
  const year = latestYear || String(new Date().getFullYear());
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const rows = months.map((letter, mi) => {
    const mm = String(mi + 1).padStart(2, '0');
    const daysInMonth = new Date(Date.UTC(Number(year), mi + 1, 0)).getUTCDate();
    const cells = [];
    for (let day = 1; day <= 31; day++) {
      if (day > daysInMonth) {
        cells.push({ lvl: -1, date: '', count: 0 });
        continue;
      }
      const key = `${year}-${mm}-${String(day).padStart(2, '0')}`;
      const count = byDate.get(key) || 0;
      const ratio = count / maxTotal;
      const lvl = count === 0 ? 0 : ratio >= 0.72 ? 4 : ratio >= 0.42 ? 3 : ratio >= 0.18 ? 2 : 1;
      cells.push({ lvl, date: key, count });
    }
    return { letter, cells };
  });
  return { year, rows };
}

export function renderWalkthroughOverlay({ step, skeleton, editorial, messages, expandedLong, burst }) {
  const s = skeleton || {};
  const ed = editorial || {};
  const meta = s.meta || {};
  const youName = meta.youName || 'You';
  const partnerName = meta.partnerName || 'Partner';
  const days = s.days || [];

  // Interstitial Thinking -> Ready Burst Finale (step === 8)
  if (step === 8) {
    const confetti = Array.from({ length: 18 }, (_, i) => {
      const angle = (i / 18) * 360;
      const dist = 88 + (i % 3) * 28;
      const shape = ['circle', 'square', 'pill', 'diamond'][i % 4];
      const colors = ['#ff5db1', '#ffd43b', '#5ce0a8', '#60a5fa', '#a78bfa', '#fb923c'];
      return `<i class="wk-cf wk-cf-${shape}" style="--ang:${angle}deg;--dist:${dist}px;--c:${colors[i % colors.length]};--delay:${(i % 5) * 0.03}s"></i>`;
    }).join('');
    const fillPct = burst ? 100 : 62;
    return `
      <div class="wk-overlay wk-thinking-screen${burst ? ' is-burst' : ''}" role="dialog" aria-modal="true" aria-label="Preparing your Afterglow report">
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
              <svg width="46" height="46" viewBox="0 0 64 64" fill="none">
                <path d="M8 34h12l6-16 8 30 7-22 5 8h10" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </div>
            <div class="wk-thought-trail" aria-hidden="true">
              <i class="wk-tr-dot wk-tr-1"></i>
              <i class="wk-tr-dot wk-tr-2"></i>
              <span class="wk-thought-card">${burst ? '🎉' : '🤔'}</span>
            </div>
            ${burst ? `<div class="wk-confetti-ring" aria-hidden="true">${confetti}</div>` : ''}
          </div>
          <h2 class="wk-think-title${burst ? ' is-ready' : ''}">${burst ? 'Your report is ready!' : 'Afterglow is thinking...'}</h2>
          <div class="wk-think-bar"><i style="width:${fillPct}%"></i></div>
          ${burst ? `<button type="button" class="wk-open-btn" id="wk-finish">Open full report →</button>` : `<button type="button" class="wk-skip-link" id="wk-skip">Skip</button>`}
        </div>
      </div>`;
  }

  const pct = Math.max(14, Math.min(100, Math.round((step / 7) * 100)));
  let body = '';

  if (step === 1) {
    const grid = buildHeatmapGrid(days);
    body = `
      <h1 class="wk-h1">Your years, day by day.</h1>
      <p class="wk-sub">One square per day. The brighter, the more you talked.</p>
      <div class="wk-heat-card" aria-label="Activity calendar ${esc(grid.year)}">
        <div class="wk-heat-head"><span>Calendar</span><strong>${esc(grid.year)}</strong></div>
        <div class="wk-heat-grid">
          ${grid.rows.map((row) => `
            <div class="wk-heat-row">
              <span class="wk-heat-m">${row.letter}</span>
              <div class="wk-heat-cells">
                ${row.cells.map((c) => c.lvl < 0
                  ? '<i class="wk-cell is-pad"></i>'
                  : `<i class="wk-cell lvl-${c.lvl}" title="${esc(c.date ? `${c.date}: ${c.count} msgs` : '')}"></i>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </div>`;
  } else if (step === 2) {
    const youTotal = s.story?.you_total || 0;
    const partnerTotal = s.story?.partner_total || 0;
    const tot = (youTotal + partnerTotal) || 1;
    const youPct = Math.round((youTotal / tot) * 100);
    const partnerPct = 100 - youPct;
    const r = 52;
    const circ = 2 * Math.PI * r;
    const youLen = (youPct / 100) * circ;
    const stYou = ed.starters?.find((x) => x.name === youName) || ed.starters?.[0] || { name: youName, pct: 50 };
    body = `
      <h1 class="wk-h1">Who talks, who starts.</h1>
      <div class="wk-pastel wk-p-mint">
        <div class="wk-kicker">Messages</div>
        <div class="wk-msg-split">
          <div><span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span><div class="wk-big-num">${youTotal.toLocaleString()}</div></div>
          <div><span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span><div class="wk-big-num">${partnerTotal.toLocaleString()}</div></div>
        </div>
      </div>
      <div class="wk-pastel wk-p-lav">
        <div class="wk-kicker">Share of voice</div>
        <div class="wk-donut-row">
          <svg width="136" height="136" viewBox="0 0 136 136" class="wk-donut" aria-hidden="true">
            <circle cx="68" cy="68" r="${r}" fill="none" stroke="var(--partner)" stroke-width="20"/>
            <circle cx="68" cy="68" r="${r}" fill="none" stroke="var(--you)" stroke-width="20" stroke-dasharray="${youLen.toFixed(1)} ${circ.toFixed(1)}" stroke-linecap="butt" transform="rotate(-90 68 68)"/>
          </svg>
          <div class="wk-donut-legend">
            <div><span class="wk-pct">${youPct}%</span><span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span></div>
            <div><span class="wk-pct">${partnerPct}%</span><span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span></div>
          </div>
        </div>
      </div>
      <div class="wk-pastel wk-p-pink">
        <div class="wk-kicker">Who starts the conversation</div>
        <div class="wk-start-row">
          <span class="wk-start-name">${esc(stYou.name)}</span>
          <div class="wk-start-track"><i style="width:${stYou.pct}%"></i></div>
          <strong class="wk-start-pct">${stYou.pct}%</strong>
        </div>
      </div>`;
  } else if (step === 3) {
    const rec = ed.recordDay || (days.slice().sort((a, b) => (b.total || 0) - (a.total || 0))[0] || { date: '', total: 0 });
    const hourly = ed.hourly || s.story?.hourly?.map((x) => x.total) || Array(24).fill(0);
    const maxH = Math.max(1, ...hourly);
    body = `
      <h1 class="wk-h1">Your rhythm.</h1>
      <div class="wk-pastel wk-p-peach">
        <div class="wk-kicker">Record day</div>
        <div class="wk-rec-line"><span class="wk-big-num">${(rec.total || 0).toLocaleString()}</span> <span class="wk-unit">messages on ${esc(fmtLongDate(rec.date))}</span></div>
      </div>
      <div class="wk-bento-2">
        <div class="wk-pastel wk-p-mint">
          <div class="wk-kicker">Streak</div>
          <div class="wk-big-num">${ed.streakDays || 0} <span class="wk-unit">days</span></div>
        </div>
        <div class="wk-pastel wk-p-pink">
          <div class="wk-kicker">Longest silence</div>
          <div class="wk-big-num">${ed.longestSilenceDays || 0} <span class="wk-unit">days</span></div>
        </div>
      </div>
      <div class="wk-pastel wk-p-yellow">
        <div class="wk-kicker">By hour</div>
        <div class="wk-hour-bars" role="img" aria-label="24-hour message distribution">
          ${hourly.map((cnt, h) => {
            const ht = cnt ? Math.max(6, Math.round((cnt / maxH) * 100)) : 4;
            const isNight = h < 5 || h >= 22;
            return `<div class="wk-h-col${isNight ? ' is-night' : ''}" title="${String(h).padStart(2, '0')}:00 · ${cnt} msgs"><i style="height:${ht}%"></i><span>${h % 6 === 0 ? String(h).padStart(2, '0') : ''}</span></div>`;
          }).join('')}
        </div>
      </div>`;
  } else if (step === 4) {
    const items = (ed.longestBySpeaker || []).slice(0, 2);
    body = `
      <h1 class="wk-h1">The longest message.</h1>
      <div class="wk-long-stack">
        ${items.length ? items.map((it, idx) => {
          const isYou = it.sender === youName;
          const isExp = Boolean(expandedLong?.[idx]);
          return `
            <article class="wk-card">
              <div class="wk-card-meta"><strong>${esc(it.sender)}</strong><span>${it.wordCount} words · ${esc(fmtLongDate(it.date))}</span></div>
              <div class="wk-long-bubble ${isYou ? 'is-out' : 'is-in'}${isExp ? ' is-expanded' : ''}">
                ${!isYou ? `<div class="wk-bub-sender">${esc(it.sender)}</div>` : ''}
                <p>${esc(it.text)}</p>
                ${!isExp ? '<span class="wk-fade" aria-hidden="true"></span>' : ''}
              </div>
              <button type="button" class="wk-see-more" data-wk-expand="${idx}">${isExp ? 'Show less' : 'See more'}</button>
            </article>`;
        }).join('') : `<div class="wk-card"><p class="wk-sub" style="margin:0">No long text messages found in this chat.</p></div>`}
      </div>`;
  } else if (step === 5 || step === 6) {
    const list = step === 5 ? (ed.firstExchange || []) : (ed.lastExchange || []);
    const dt = list[0]?.date || (step === 5 ? meta.startDate : meta.endDate);
    body = `
      <h1 class="wk-h1">${step === 5 ? 'It all started here.' : 'And for now, it ends here.'}</h1>
      <article class="wk-card wk-chat-card">
        <div class="wk-card-date">${esc(fmtLongDate(dt))}</div>
        <div class="wk-bubbles">
          ${list.length ? list.map((m) => {
            const isOut = m.sender === youName;
            return `<div class="wk-bub-row ${isOut ? 'is-out' : 'is-in'}">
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
    body = `
      <h1 class="wk-h1">Your words.</h1>
      <div class="wk-pastel wk-p-mint">
        <div class="wk-kicker">Most used words</div>
        <div class="wk-words-grid">
          <div>
            <span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span>
            <ul class="wk-word-list">${(words.you.length ? words.you : (ed.topWords || []).slice(0, 3)).map((w) => `<li><strong>${esc(w.word)}</strong><span>${w.count}</span></li>`).join('') || '<li>—</li>'}</ul>
          </div>
          <div>
            <span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span>
            <ul class="wk-word-list">${(words.partner.length ? words.partner : (ed.topWords || []).slice(3, 6)).map((w) => `<li><strong>${esc(w.word)}</strong><span>${w.count}</span></li>`).join('') || '<li>—</li>'}</ul>
          </div>
        </div>
      </div>
      <div class="wk-pastel wk-p-yellow">
        <div class="wk-kicker">Most used emojis</div>
        <div class="wk-words-grid">
          <div>
            <span class="wk-dot-lbl"><i class="wk-dot is-you"></i>${esc(youName)}</span>
            <div class="wk-emo-list">${emoYou.map((x) => `<span><b class="wk-emo-g">${esc(x.e)}</b><small>${x.c}</small></span>`).join('') || '<small>—</small>'}</div>
          </div>
          <div>
            <span class="wk-dot-lbl"><i class="wk-dot is-them"></i>${esc(partnerName)}</span>
            <div class="wk-emo-list">${emoPartner.map((x) => `<span><b class="wk-emo-g">${esc(x.e)}</b><small>${x.c}</small></span>`).join('') || '<small>—</small>'}</div>
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="wk-overlay" role="dialog" aria-modal="true" aria-label="Chat story recap step ${step} of 7">
      <header class="wk-topbar">
        <button type="button" class="wk-back-btn" id="wk-prev" aria-label="${step === 1 ? 'Skip recap' : 'Previous step'}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <div class="wk-prog-track"><i style="width:${pct}%"></i></div>
        <span class="wk-step-lbl">${step} of 7</span>
        <button type="button" class="wk-skip-top" id="wk-skip">Skip</button>
      </header>
      <main class="wk-body">
        <div class="wk-step-anim" key="step-${step}">${body}</div>
        <button type="button" class="wk-continue-btn" id="wk-next">${step === 7 ? 'Reveal full report →' : 'Continue →'}</button>
      </main>
    </div>`;
}
