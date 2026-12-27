// Afterglow 9:16 (1080×1920) Wrapped Story Card Engine
// Pure browser <canvas> renderer with zero external dependencies.

export const STORY_CARD_SITE_URL = 'omegaumbra.github.io/afterglow';

export const STORY_CARD_STYLES = [
  { id: 'wrap', label: 'Wrap' },
  { id: 'verdict', label: 'Verdict' },
  { id: 'rhythm', label: 'Rhythm' },
  { id: 'receipt', label: 'Receipt' },
];

const THEME_PALETTES = {
  bubblegum: {
    bg0: '#120814',
    bg1: '#230d24',
    glow1: 'rgba(244, 63, 148, 0.42)',
    glow2: 'rgba(99, 102, 241, 0.34)',
    glow3: 'rgba(251, 146, 200, 0.18)',
    accent: '#ff4fa0',
    accent2: '#7c8cff',
    ink: '#fff7fc',
    muted: 'rgba(255, 240, 248, 0.68)',
    glass: 'rgba(255, 255, 255, 0.065)',
    glassBorder: 'rgba(255, 255, 255, 0.16)',
    chipBg: 'rgba(255, 79, 160, 0.18)',
    chipBorder: 'rgba(255, 130, 190, 0.42)',
    heat: ['rgba(255,255,255,0.07)', '#5d2647', '#9e2e6f', '#e13b8e', '#ff64ad', '#7c8cff'],
  },
  anime: {
    bg0: '#0a0e1a',
    bg1: '#151c30',
    glow1: 'rgba(255, 107, 61, 0.38)',
    glow2: 'rgba(79, 140, 255, 0.38)',
    glow3: 'rgba(139, 92, 246, 0.18)',
    accent: '#ff7043',
    accent2: '#5b9dff',
    ink: '#f8fafc',
    muted: 'rgba(226, 232, 240, 0.68)',
    glass: 'rgba(255, 255, 255, 0.06)',
    glassBorder: 'rgba(255, 255, 255, 0.15)',
    chipBg: 'rgba(91, 157, 255, 0.18)',
    chipBorder: 'rgba(128, 178, 255, 0.42)',
    heat: ['rgba(255,255,255,0.07)', '#1e325c', '#2f579d', '#4f8cff', '#ff8257', '#ffb380'],
  },
  cafe: {
    bg0: '#120d0a',
    bg1: '#231710',
    glow1: 'rgba(232, 164, 92, 0.38)',
    glow2: 'rgba(180, 104, 62, 0.32)',
    glow3: 'rgba(255, 214, 165, 0.14)',
    accent: '#f0b166',
    accent2: '#d97a4a',
    ink: '#fdf6ee',
    muted: 'rgba(250, 236, 218, 0.68)',
    glass: 'rgba(255, 245, 232, 0.06)',
    glassBorder: 'rgba(240, 177, 102, 0.24)',
    chipBg: 'rgba(240, 177, 102, 0.16)',
    chipBorder: 'rgba(240, 177, 102, 0.42)',
    heat: ['rgba(255,245,232,0.07)', '#3d281b', '#6d4426', '#a46432', '#d98a45', '#f5c07a'],
  },
};

const W = 1080;
const H = 1920;
const PAD_X = 76;
const INNER_W = W - PAD_X * 2;

function getPalette(themeId) {
  return THEME_PALETTES[themeId] || THEME_PALETTES.bubblegum;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}

function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  const used = lines.join(' ').split(/\s+/).length;
  if (used < words.length && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function drawLines(ctx, lines, x, startY, lineHeight, align = 'left') {
  ctx.textAlign = align;
  let y = startY;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function formatHourLabel(hour) {
  const h = Number(hour) || 0;
  return `${String(h).padStart(2, '0')}:00`;
}

function computePeakHour(hourly) {
  const list = Array.isArray(hourly) ? hourly : [];
  let best = { hour: 21, total: 0 };
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const total = Number(item?.total || 0);
    const hour = item?.hour !== undefined ? Number(item.hour) : i;
    if (total > best.total) best = { hour, total };
  }
  return { ...best, label: formatHourLabel(best.hour) };
}

function computeLateNightPct(hourly) {
  const list = Array.isArray(hourly) ? hourly : [];
  let late = 0;
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const h = item?.hour !== undefined ? Number(item.hour) : i;
    const t = Number(item?.total || 0);
    total += t;
    if (h >= 22 || h < 4) late += t;
  }
  return total ? Math.round((late / total) * 100) : 0;
}

function getDayCount(day) {
  if (!day || typeof day !== 'object') return 0;
  if (Number.isFinite(day.count)) return day.count;
  if (Number.isFinite(day.total)) return day.total;
  if (Number.isFinite(day.msgCount)) return day.msgCount;
  if (Number.isFinite(day.messageCount)) return day.messageCount;
  if (Array.isArray(day.messages)) return day.messages.length;
  return 0;
}

function drawBackdrop(ctx, pal) {
  const grad = ctx.createLinearGradient(0, 0, W * 0.85, H);
  grad.addColorStop(0, pal.bg0);
  grad.addColorStop(0.55, pal.bg1);
  grad.addColorStop(1, pal.bg0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Soft atmospheric aurora blobs
  const blobs = [
    { x: 180, y: 310, r: 540, color: pal.glow1 },
    { x: 920, y: 960, r: 560, color: pal.glow2 },
    { x: 460, y: 1580, r: 490, color: pal.glow3 },
  ];
  for (const b of blobs) {
    const rg = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
    rg.addColorStop(0, b.color);
    rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle editorial dot grid
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 72; y < H; y += 64) {
    for (let x = 56; x < W; x += 64) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
}

function drawPulseIcon(ctx, cx, cy, size, pal) {
  const r = size / 2;
  ctx.save();
  const bg = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  bg.addColorStop(0, pal.accent);
  bg.addColorStop(1, pal.accent2);
  ctx.fillStyle = bg;
  roundRectPath(ctx, cx - r, cy - r, size, size, size * 0.3);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.6, size * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.56, cy + r * 0.04);
  ctx.lineTo(cx - r * 0.28, cy + r * 0.04);
  ctx.lineTo(cx - r * 0.1, cy - r * 0.38);
  ctx.lineTo(cx + r * 0.12, cy + r * 0.42);
  ctx.lineTo(cx + r * 0.28, cy - r * 0.08);
  ctx.lineTo(cx + r * 0.56, cy - r * 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawStoryChrome(ctx, pal, kicker) {
  // Top IG-safe header (y >= 165)
  drawPulseIcon(ctx, PAD_X + 26, 198, 52, pal);
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.ink;
  ctx.font = '800 32px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  ctx.fillText('Afterglow', PAD_X + 68, 209);

  // Kicker pill on top right
  if (kicker) {
    ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
    const label = kicker.toUpperCase();
    const tw = ctx.measureText(label).width;
    const pw = tw + 40;
    const px = W - PAD_X - pw;
    ctx.fillStyle = pal.chipBg;
    roundRectPath(ctx, px, 174, pw, 48, 24);
    ctx.fill();
    ctx.strokeStyle = pal.chipBorder;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.textAlign = 'center';
    ctx.fillText(label, px + pw / 2, 206);
  }

  // Bottom IG-safe viral footer (kept above y = 1735)
  const fy = 1690;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(PAD_X, fy - 42);
  ctx.lineTo(W - PAD_X, fy - 42);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Try your own chat · free', PAD_X, fy);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.ink;
  ctx.font = '700 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(STORY_CARD_SITE_URL, W - PAD_X, fy);
}

function drawGlassBox(ctx, x, y, w, h, r, pal) {
  ctx.save();
  ctx.fillStyle = pal.glass;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = pal.glassBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Subtle top sheen
  const sheen = ctx.createLinearGradient(x, y, x, y + Math.min(120, h));
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  roundRectPath(ctx, x + 2, y + 2, w - 4, Math.min(120, h - 4), Math.max(0, r - 2));
  ctx.fill();
  ctx.restore();
}

function drawHourlyBars(ctx, hourly, x, y, w, h, pal, peakHour) {
  const vals = Array.from({ length: 24 }, (_, i) => Number(hourly?.[i]?.total || 0));
  const maxVal = Math.max(1, ...vals);
  const gap = 8;
  const barW = (w - gap * 23) / 24;
  for (let i = 0; i < 24; i++) {
    const ratio = vals[i] / maxVal;
    const bh = Math.max(12, Math.round(ratio * (h - 38)));
    const bx = x + i * (barW + gap);
    const by = y + (h - 38) - bh;
    const isPeak = i === peakHour;
    const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
    if (isPeak) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, pal.accent);
      grad.addColorStop(1, pal.accent2);
    } else {
      grad.addColorStop(0, pal.accent2);
      grad.addColorStop(1, 'rgba(255,255,255,0.16)');
    }
    ctx.save();
    if (isPeak) {
      ctx.shadowColor = pal.accent;
      ctx.shadowBlur = 20;
    }
    ctx.fillStyle = grad;
    roundRectPath(ctx, bx, by, barW, bh, barW / 2);
    ctx.fill();
    ctx.restore();

    if (i % 6 === 0 || i === 23) {
      ctx.fillStyle = isPeak ? pal.ink : pal.muted;
      ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(i).padStart(2, '0'), bx + barW / 2, y + h);
    }
  }
}

function getSafeNames(meta, hideNames) {
  if (hideNames) return { you: 'You', partner: 'Them', title: 'You & Them' };
  const you = String(meta?.youName || 'You').trim() || 'You';
  const partner = String(meta?.partnerName || 'Them').trim() || 'Them';
  return { you, partner, title: `${you} & ${partner}` };
}

function renderWrapCard(ctx, s, pal, opts) {
  const names = getSafeNames(s.meta, opts.hideNames);
  const st = s.psychStats || {};
  const peak = computePeakHour(s.story?.hourly);
  const totalMsgs = Number(s.meta?.messageCount || 0);
  const youTotal = Number(s.story?.you_total || 0);
  const partnerTotal = Number(s.story?.partner_total || 0);
  const sum = youTotal + partnerTotal || 1;
  const youPct = Math.round((youTotal / sum) * 100);
  const partnerPct = 100 - youPct;
  const streak = Number(s.arc?.metrics?.longestStreak || 1);
  const topEmoji = s.story?.top_emojis_you?.[0]?.e || s.story?.top_emojis_partner?.[0]?.e || '✨';

  drawBackdrop(ctx, pal);
  drawStoryChrome(ctx, pal, 'Chat Wrapped');

  // Names & date range
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${s.meta?.startDate || '—'}  →  ${s.meta?.endDate || '—'}`, PAD_X, 326);

  ctx.fillStyle = pal.ink;
  ctx.font = '800 56px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  const titleLines = wrapText(ctx, names.title, INNER_W, 2);
  let cy = drawLines(ctx, titleLines, PAD_X, 404, 66);

  // Giant hero number
  const heroBoxY = Math.max(456, cy + 16);
  drawGlassBox(ctx, PAD_X, heroBoxY, INNER_W, 286, 42, pal);

  ctx.fillStyle = pal.muted;
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL MESSAGES', PAD_X + 54, heroBoxY + 68);

  const numGrad = ctx.createLinearGradient(PAD_X + 54, heroBoxY + 108, PAD_X + 680, heroBoxY + 220);
  numGrad.addColorStop(0, '#ffffff');
  numGrad.addColorStop(0.55, pal.accent);
  numGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = numGrad;
  ctx.font = '800 128px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  ctx.fillText(totalMsgs.toLocaleString(), PAD_X + 50, heroBoxY + 198);

  ctx.font = '400 88px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(topEmoji, W - PAD_X - 54, heroBoxY + 184);

  ctx.fillStyle = pal.muted;
  ctx.font = '500 24px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Across ${Number(s.meta?.dayCount || 0)} active days · Peak around ${peak.label}`, PAD_X + 54, heroBoxY + 246);

  // Who carries the chat bar
  const barY = heroBoxY + 318;
  drawGlassBox(ctx, PAD_X, barY, INNER_W, 162, 36, pal);

  ctx.fillStyle = pal.ink;
  ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${names.you.slice(0, 18)}  ${youPct}%`, PAD_X + 44, barY + 54);
  ctx.textAlign = 'right';
  ctx.fillText(`${partnerPct}%  ${names.partner.slice(0, 18)}`, W - PAD_X - 44, barY + 54);

  const trackX = PAD_X + 44;
  const trackW = INNER_W - 88;
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRectPath(ctx, trackX, barY + 78, trackW, 32, 16);
  ctx.fill();

  const leftW = Math.max(36, Math.round((trackW * youPct) / 100));
  const barGrad = ctx.createLinearGradient(trackX, barY + 78, trackX + leftW, barY + 78);
  barGrad.addColorStop(0, pal.accent);
  barGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = barGrad;
  roundRectPath(ctx, trackX, barY + 78, leftW, 32, 16);
  ctx.fill();

  ctx.fillStyle = pal.muted;
  ctx.font = '600 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${youTotal.toLocaleString()} msgs`, trackX, barY + 138);
  ctx.textAlign = 'right';
  ctx.fillText(`${partnerTotal.toLocaleString()} msgs`, trackX + trackW, barY + 138);

  // 2x2 stat grid
  const gridY = barY + 194;
  const gap = 20;
  const tileW = (INNER_W - gap) / 2;
  const tileH = 158;
  const stats = [
    ['ACTIVE DAYS', `${Number(s.meta?.dayCount || 0)}`],
    ['PEAK STREAK', `${streak}d`],
    ['TYPICAL REPLY', st.medianReplyMins ? `${st.medianReplyMins}m` : '—'],
    ['PEAK HOUR', peak.label],
  ];
  stats.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = PAD_X + col * (tileW + gap);
    const ty = gridY + row * (tileH + gap);
    drawGlassBox(ctx, tx, ty, tileW, tileH, 30, pal);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(label, tx + 34, ty + 50);
    ctx.fillStyle = pal.ink;
    ctx.font = '800 56px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
    ctx.fillText(value, tx + 34, ty + 120);
  });

  // Mini 24h rhythm footer chart
  const rhythmY = gridY + tileH * 2 + gap + 28;
  const rhythmH = Math.min(265, 1618 - rhythmY);
  if (rhythmH >= 150) {
    drawGlassBox(ctx, PAD_X, rhythmY, INNER_W, rhythmH, 32, pal);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText('24-HOUR RHYTHM', PAD_X + 36, rhythmY + 46);
    drawHourlyBars(ctx, s.story?.hourly, PAD_X + 36, rhythmY + 68, INNER_W - 72, rhythmH - 96, pal, peak.hour);
  }
}

function renderVerdictCard(ctx, s, pal, opts) {
  const names = getSafeNames(s.meta, opts.hideNames);
  const v = s.verdict || {};
  const aiVerdict = s.meta?.aiExtras?.verdict_override || {};
  const title = v.title || aiVerdict.title || s.meta?.inferredLabel || 'Unspoken Chemistry';
  const tagline = v.tagline || aiVerdict.tagline || s.meta?.mirrorAiReport?.verdict_line || 'Built from the rhythm, jokes, and late-night pacing of your chat.';
  const category = String(v.category || s.meta?.inferredLabel || 'CHAT MATCH').toUpperCase();
  const emoji = v.emoji || s.story?.top_emojis_you?.[0]?.e || '✨';
  const quiet = v.unspoken_truth || s.meta?.mirrorAiReport?.headline || '';
  const traits = Array.isArray(v.traits) ? v.traits.slice(0, 3) : [];
  const totalMsgs = Number(s.meta?.messageCount || 0);

  drawBackdrop(ctx, pal);
  drawStoryChrome(ctx, pal, 'What Are We?');

  ctx.textAlign = 'center';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${names.title}  ·  ${totalMsgs.toLocaleString()} msgs`, W / 2, 344);

  // Glowing emblem ring
  const ecx = W / 2;
  const ecy = 550;
  ctx.save();
  const ringGrad = ctx.createLinearGradient(ecx - 130, ecy - 130, ecx + 130, ecy + 130);
  ringGrad.addColorStop(0, pal.accent);
  ringGrad.addColorStop(1, pal.accent2);
  ctx.shadowColor = pal.accent;
  ctx.shadowBlur = 65;
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(ecx, ecy, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = pal.bg0;
  ctx.beginPath();
  ctx.arc(ecx, ecy, 114, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '400 108px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(emoji, ecx, ecy + 36);

  // Category pill
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  const catW = Math.min(INNER_W, ctx.measureText(category).width + 58);
  ctx.fillStyle = pal.chipBg;
  roundRectPath(ctx, ecx - catW / 2, 728, catW, 52, 26);
  ctx.fill();
  ctx.strokeStyle = pal.chipBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = pal.ink;
  ctx.fillText(category, ecx, 762);

  // Verdict Title
  const tGrad = ctx.createLinearGradient(PAD_X, 820, W - PAD_X, 980);
  tGrad.addColorStop(0, '#ffffff');
  tGrad.addColorStop(0.55, pal.accent);
  tGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = tGrad;
  ctx.font = '800 84px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  const tLines = wrapText(ctx, title, INNER_W - 40, 3);
  let y = drawLines(ctx, tLines, ecx, 876, 94, 'center');

  // Tagline
  ctx.fillStyle = pal.ink;
  ctx.font = '500 34px "DM Sans", system-ui, sans-serif';
  const tagLines = wrapText(ctx, tagline, INNER_W - 100, 3);
  y = drawLines(ctx, tagLines, ecx, y + 36, 48, 'center');

  // Trait pills
  if (traits.length) {
    ctx.font = '600 22px "DM Sans", system-ui, sans-serif';
    const gap = 16;
    const widths = traits.map((t) => ctx.measureText(String(t)).width + 44);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (traits.length - 1);
    let px = Math.max(PAD_X, (W - totalW) / 2);
    const py = y + 32;
    traits.forEach((t, i) => {
      if (px + widths[i] <= W - PAD_X) {
        drawGlassBox(ctx, px, py, widths[i], 54, 27, pal);
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.fillText(String(t), px + widths[i] / 2, py + 35);
      }
      px += widths[i] + gap;
    });
    y = py + 84;
  } else {
    y += 28;
  }

  // Quiet truth callout
  if (quiet) {
    const qy = Math.max(y + 20, 1260);
    const qh = Math.min(280, 1600 - qy);
    if (qh >= 150) {
      drawGlassBox(ctx, PAD_X, qy, INNER_W, qh, 38, pal);
      ctx.fillStyle = pal.accent;
      ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('THE QUIET TRUTH', ecx, qy + 56);

      ctx.fillStyle = pal.ink;
      ctx.font = '600 32px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
      const qLines = wrapText(ctx, `“${quiet}”`, INNER_W - 110, 3);
      drawLines(ctx, qLines, ecx, qy + 122, 46, 'center');
    }
  }
}

function renderRhythmCard(ctx, s, pal, opts) {
  const names = getSafeNames(s.meta, opts.hideNames);
  const peak = computePeakHour(s.story?.hourly);
  const latePct = computeLateNightPct(s.story?.hourly);
  const days = Array.isArray(s.days) ? s.days : [];
  const totalMsgs = Number(s.meta?.messageCount || 0);
  const streak = Number(s.arc?.metrics?.longestStreak || 1);

  drawBackdrop(ctx, pal);
  drawStoryChrome(ctx, pal, 'Activity Map');

  ctx.textAlign = 'left';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 24px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(names.title, PAD_X, 326);

  ctx.fillStyle = pal.ink;
  ctx.font = '800 66px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  ctx.fillText('Your days,', PAD_X, 404);
  const hGrad = ctx.createLinearGradient(PAD_X, 430, PAD_X + 540, 490);
  hGrad.addColorStop(0, pal.accent);
  hGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = hGrad;
  ctx.fillText('day by day.', PAD_X, 478);

  // Activity heatmap box (up to 168 recent active/timeline slots in 14 cols × 12 rows)
  const mapY = 534;
  const mapH = 490;
  drawGlassBox(ctx, PAD_X, mapY, INNER_W, mapH, 40, pal);

  ctx.fillStyle = pal.muted;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${Number(s.meta?.dayCount || days.length)} ACTIVE DAYS`, PAD_X + 46, mapY + 62);
  ctx.textAlign = 'right';
  ctx.fillText(`${totalMsgs.toLocaleString()} MSGS`, W - PAD_X - 46, mapY + 62);

  const cols = 14;
  const rows = 8;
  const cellGap = 11;
  const gridW = INNER_W - 92;
  const gridH = mapH - 166;
  const cellByW = Math.floor((gridW - cellGap * (cols - 1)) / cols);
  const cellByH = Math.floor((gridH - cellGap * (rows - 1)) / rows);
  const cellSize = Math.max(16, Math.min(cellByW, cellByH));
  const actualGridW = cols * cellSize + (cols - 1) * cellGap;
  const actualGridH = rows * cellSize + (rows - 1) * cellGap;
  const startX = PAD_X + Math.floor((INNER_W - actualGridW) / 2);
  const startY = mapY + 88 + Math.floor((gridH - actualGridH) / 2);
  const counts = days.map(getDayCount);
  const maxC = Math.max(1, ...counts);
  const slice = counts.length > cols * rows ? counts.slice(counts.length - cols * rows) : counts;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const val = slice[idx] || 0;
      let lvl = 0;
      if (val > 0) {
        const ratio = val / maxC;
        if (ratio > 0.8) lvl = 5;
        else if (ratio > 0.55) lvl = 4;
        else if (ratio > 0.35) lvl = 3;
        else if (ratio > 0.16) lvl = 2;
        else lvl = 1;
      }
      ctx.fillStyle = pal.heat[lvl];
      roundRectPath(ctx, startX + c * (cellSize + cellGap), startY + r * (cellSize + cellGap), cellSize, cellSize, 8);
      ctx.fill();
    }
  }

  // Highlight legend
  ctx.textAlign = 'right';
  ctx.fillStyle = pal.muted;
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('Quiet  →  Peak', W - PAD_X - 46, mapY + mapH - 28);

  // Two bold rhythm pills
  const pillY = mapY + mapH + 34;
  const gap = 24;
  const pw = (INNER_W - gap) / 2;
  const pills = [
    ['PEAK HOUR', peak.label, 'busiest texting hour'],
    ['AFTER 10 PM', `${latePct}%`, `longest streak: ${streak}d`],
  ];
  pills.forEach(([k, val, sub], i) => {
    const px = PAD_X + i * (pw + gap);
    drawGlassBox(ctx, px, pillY, pw, 206, 36, pal);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.font = '700 18px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillText(k, px + 38, pillY + 56);
    ctx.fillStyle = pal.ink;
    ctx.font = '800 72px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
    ctx.fillText(val, px + 38, pillY + 138);
    ctx.fillStyle = pal.muted;
    ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(sub, px + 38, pillY + 178);
  });

  // Full 24h glowing bar chart
  const chartY = pillY + 240;
  const chartH = 330;
  drawGlassBox(ctx, PAD_X, chartY, INNER_W, chartH, 40, pal);
  ctx.textAlign = 'left';
  ctx.fillStyle = pal.muted;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('BY HOUR (00 – 23)', PAD_X + 44, chartY + 58);
  drawHourlyBars(ctx, s.story?.hourly, PAD_X + 44, chartY + 92, INNER_W - 88, chartH - 126, pal, peak.hour);
}

function renderReceiptCard(ctx, s, pal, opts) {
  const names = getSafeNames(s.meta, opts.hideNames);
  const st = s.psychStats || {};
  const peak = computePeakHour(s.story?.hourly);
  const topEmoji = s.story?.top_emojis_you?.[0]?.e || s.story?.top_emojis_partner?.[0]?.e || '✨';
  const pages = s.arc?.metrics?.approxBookPages || Math.max(1, Math.round((Number(s.meta?.messageCount || 0) * 6) / 250));
  const totalMsgs = Number(s.meta?.messageCount || 0);
  const youTotal = Number(s.story?.you_total || 0);
  const partnerTotal = Number(s.story?.partner_total || 0);

  drawBackdrop(ctx, pal);
  drawStoryChrome(ctx, pal, 'Official Receipt');

  const cardX = PAD_X + 24;
  const cardY = 296;
  const cardW = INNER_W - 48;
  const cardH = 1280;
  const ink = '#1d1624';
  const sub = '#64546d';

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.42)';
  ctx.shadowBlur = 70;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#fffaf3';
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.fill();
  ctx.restore();

  // Subtle top accent tape
  const tapeGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  tapeGrad.addColorStop(0, pal.accent);
  tapeGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = tapeGrad;
  roundRectPath(ctx, cardX + 250, cardY - 14, cardW - 500, 28, 14);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = sub;
  ctx.font = '700 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('AFTERGLOW · CHAT ARCHIVE', W / 2, cardY + 86);

  ctx.fillStyle = ink;
  ctx.font = '800 50px "Bricolage Grotesque", "DM Sans", system-ui, sans-serif';
  const hLines = wrapText(ctx, names.title, cardW - 120, 2);
  let ry = drawLines(ctx, hLines, W / 2, cardY + 158, 58, 'center');

  ctx.fillStyle = sub;
  ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`${s.meta?.startDate || '—'}  →  ${s.meta?.endDate || '—'}`, W / 2, ry + 14);

  const divY = ry + 58;
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(29,22,36,0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cardX + 64, divY);
  ctx.lineTo(cardX + cardW - 64, divY);
  ctx.stroke();
  ctx.setLineDash([]);

  const rows = [
    ['TOTAL MESSAGES', totalMsgs.toLocaleString()],
    ['ACTIVE DAYS', `${Number(s.meta?.dayCount || 0)} days`],
    [`${names.you.slice(0, 10).toUpperCase()} / ${names.partner.slice(0, 10).toUpperCase()}`, `${youTotal.toLocaleString()} / ${partnerTotal.toLocaleString()}`],
    ['PEAK HOUR', `${peak.label} (${peak.total})`],
    ['TYPICAL REPLY', st.medianReplyMins ? `${st.medianReplyMins} min` : '—'],
    ['BOOK PAGES', `~${pages} pages`],
    ['LONGEST STREAK', `${s.arc?.metrics?.longestStreak || 1} days`],
    ['TOP EMOJI', topEmoji],
  ];

  let y = divY + 76;
  for (const [k, val] of rows) {
    ctx.fillStyle = sub;
    ctx.font = '600 23px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(k, cardX + 64, y);
    ctx.fillStyle = ink;
    ctx.font = k === 'TOP EMOJI'
      ? '400 38px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif'
      : '700 28px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), cardX + cardW - 64, y + (k === 'TOP EMOJI' ? 6 : 0));
    y += 80;
  }

  // Second divider
  const div2Y = cardY + cardH - 290;
  ctx.setLineDash([12, 10]);
  ctx.strokeStyle = 'rgba(29,22,36,0.22)';
  ctx.beginPath();
  ctx.moveTo(cardX + 64, div2Y);
  ctx.lineTo(cardX + cardW - 64, div2Y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp barcode
  const bcY = div2Y + 46;
  ctx.fillStyle = ink;
  for (let x = cardX + 120; x < cardX + cardW - 120; x += 12) {
    const bw = ((x * 7 + totalMsgs) % 5 === 0) ? 7 : 3;
    ctx.fillRect(x, bcY, bw, 82);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = sub;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(`ORDER #${String(s.meta?.dayCount || 1).padStart(4, '0')} · AFTERGLOW`, W / 2, bcY + 122);
  ctx.fillStyle = ink;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(STORY_CARD_SITE_URL, W / 2, bcY + 158);
}

export async function renderStoryCardCanvas(skeleton, { style = 'wrap', theme = 'bubblegum', hideNames = false } = {}) {
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]);
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pal = getPalette(theme);
  const opts = { hideNames: Boolean(hideNames) };
  if (style === 'verdict') renderVerdictCard(ctx, skeleton, pal, opts);
  else if (style === 'rhythm') renderRhythmCard(ctx, skeleton, pal, opts);
  else if (style === 'receipt') renderReceiptCard(ctx, skeleton, pal, opts);
  else renderWrapCard(ctx, skeleton, pal, opts);

  return canvas;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(resolve, 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function shareOrDownloadStoryCard(canvas, { style = 'wrap', startDate = 'chat', onToast } = {}) {
  const blob = await canvasToPngBlob(canvas);
  if (!blob) {
    onToast?.('Could not generate that Story card right now.', 'info');
    return { ok: false, mode: 'error' };
  }
  const filename = `afterglow-${style}-${startDate || 'chat'}.png`;
  const file = typeof File === 'function' ? new File([blob], filename, { type: 'image/png' }) : null;

  if (file && navigator.canShare?.({ files: [file] }) && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'My Afterglow Wrap',
        text: `Made with Afterglow · https://${STORY_CARD_SITE_URL}`,
        files: [file],
      });
      return { ok: true, mode: 'shared' };
    } catch (e) {
      if (e?.name === 'AbortError') return { ok: false, mode: 'cancelled' };
    }
  }

  downloadBlob(blob, filename);
  onToast?.('Story card saved (1080×1920) — post it to IG Stories!');
  return { ok: true, mode: 'downloaded' };
}
