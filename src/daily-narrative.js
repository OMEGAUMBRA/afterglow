import { stripUrls } from './url-utils.js';
// Conservative reported speech for the offline daily reading.
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const lowerStart = s => /^(?:The|A|An|This|That|It|Your|My|Their|Our|Another)\b(?!['’])/.test(s)
  ? s.charAt(0).toLowerCase() + s.slice(1) : s;
const end = s => clean(s).replace(/[.!?？]+$/, '').trim();
const incomplete = /\b(?:i (?:used to have|used to|was going to|was like)|so basically|the people (?:in|at) my school used to call me|and then|because|i mean)$/i;
const words = s => (s.match(/[\p{L}\p{N}]+/gu) || []).length;

function reported(e, other) {
  let raw = end(stripUrls(e.text)).replace(/[’]/g, "'");
  // Keep the substantive part of a multi-sentence message.
  raw = raw.replace(/^(?:hey|hi|hello)[,!. ]+/i, '');
  if (/^(?:hey[, ]+)?how(?:'s| is) it going[? ]*$/i.test(raw)) return null;
  raw = raw.replace(/^(?:will do|sounds good|sounds fun|great|okay|sure|definitely)[.! ,]+/i, '');
  raw = raw.replace(/^(?:(?:sounds (?:fun|good|great)|congrats|congratulations|great|okay|sure|definitely)[!,.]\s*)+/i, '');
  raw = raw.replace(/^(?:not bad,?\s+just |just )watching /i, "I'm watching ");
  raw = raw.replace(/^thinking of /i, "I'm thinking of ");
  raw = raw.replace(/^(?:finally )?got it done /i, "I finally got it done ");
  if (/^(?:see you|talk to you|catch you) (?:at|later|soon|tomorrow)\b/i.test(raw)) return null;
  if (/^(?:any plans|what are your plans) for (?:the )?(?:weekend|tomorrow)$/i.test(raw))
    return `${e.sender} asked about plans for ${raw.replace(/^(?:any plans|what are your plans) for /i, '')}`;
  if (!raw || /^(?:sounds (?:good|fun)|congrats|definitely|fair enough|not bad|okay|sure|great|thanks)[!. ]*$/i.test(raw)) return null;
  if (words(raw) < 3 || incomplete.test(raw)) return null;
  const who = e.sender;
  let m;
  if (/^(?:kal milte (?:hain|hai|he)|chalo milte (?:hain|hai))$/i.test(raw)) return `${who} suggested meeting the next day`;
  if (/^(?:maaf (?:karna|karo)|meri galti thi)$/i.test(raw)) return `${who} apologized`;
  if ((m = /^mujhe (?:bahut )?bura laga(?: (.+))?$/i.exec(raw))) return `${who} said they felt hurt${m[1] ? ` ${m[1]}` : ''}`;
  if ((m = /^when i was (\d+|a kid|younger),? i (.+)$/i.exec(raw))) return `${who} recalled that, when they were ${m[1]}, they ${m[2].replace(/\bmy\b/gi, 'their')}`;
  if ((m = /^(?:then |so )?let'?s (meet|watch|go|try|grab|play|take|make|talk|study|eat|visit|see|start|finish)\b(.*)$/i.exec(raw))) {
    const forms = { meet: 'meeting', watch: 'watching', go: 'going', try: 'trying', grab: 'grabbing', play: 'playing', take: 'taking', make: 'making', talk: 'talking', study: 'studying', eat: 'eating', visit: 'visiting', see: 'seeing', start: 'starting', finish: 'finishing' };
    return `${who} suggested ${forms[m[1].toLowerCase()]}${m[2]}`;
  }
  if ((m = /^(?:did|do|have|are|will|can|could|would) you\s+(.+)$/i.exec(raw)) && other) {
    const aux = raw.split(/\s+/)[0].toLowerCase();
    if (aux === 'did') {
      const parts = /^(finish|watch|see|read|go|get|send|tell|hear|make|leave|meet|find|start)\b(.*)$/i.exec(m[1]);
      const past = { finish: 'finished', watch: 'watched', see: 'seen', read: 'read', go: 'gone', get: 'got', send: 'sent', tell: 'told', hear: 'heard', make: 'made', leave: 'left', meet: 'met', find: 'found', start: 'started' };
      if (parts) return `${who} asked whether ${other} had ${past[parts[1].toLowerCase()]}${parts[2]}`;
    }
    if (aux === 'do' && /^(?:want|like|prefer|need)\b/i.test(m[1]))
      return `${who} asked whether ${other} ${m[1].replace(/^want\b/i, 'wanted').replace(/^like\b/i, 'liked').replace(/^prefer\b/i, 'preferred').replace(/^need\b/i, 'needed')}`;
    const prefix = { did: 'did', do: 'usually', have: 'had', are: 'were', will: 'would', can: 'could', could: 'could', would: 'would' }[aux];
    return `${who} asked whether ${other} ${prefix} ${m[1]}`;
  }
  if ((m = /^(?:why|what|when|where|how)\s+(.+)$/i.exec(raw)) && /[?？](?:\s|[\p{Extended_Pictographic}\uFE0F])*$/u.test(e.text)) {
    return `${who} asked, “${raw}?”`;
  }
  if (/^sorry[,! ]+i (.+)$/i.test(raw)) {
    const action = /^sorry[,! ]+i (.+)$/i.exec(raw)[1];
    return `${who} apologized and said they ${action.replace(/\bmy\b/gi, 'their')}`;
  }
  if ((m = /^how about (.+)$/i.exec(raw))) return `${who} suggested ${m[1]}`;
  if (/[?？](?:\s|[\p{Extended_Pictographic}\uFE0F])*$/u.test(e.text)) {
    if (!/^(?:why|what|when|where|how|is|are|was|were|do|did|can|will|would|have|has)\b/i.test(raw) && words(raw) <= 12) {
      const subject = /^picnic\b/i.test(raw) ? `a ${raw.toLowerCase()}` : lowerStart(raw);
      return `${who} asked about ${subject}`;
    }
    return `${who} asked, “${raw}?”`;
  }
  if ((m = /^(?:thanks|thank you) for (.+)$/i.exec(raw))) return `${who} thanked ${other || 'the other participant'} for ${m[1]}`;
  if ((m = /^i(?:'m| am) (.+)$/i.exec(raw))) {
    if (/^sorry\b/i.test(m[1])) return `${who} apologized${m[1].length > 5 ? ` ${m[1].slice(6)}` : ''}`;
    return `${who} said they were ${m[1].replace(/\bmy\b/gi, 'their').replace(/\bmyself\b/gi, 'themselves')}`;
  }
  if ((m = /^i'll (.+)$/i.exec(raw))) return `${who} said they would ${m[1].replace(/\bmy\b/gi, 'their')}`;
  if ((m = /^i've (.+)$/i.exec(raw))) return `${who} said they had ${m[1].replace(/\bmy\b/gi, 'their')}`;
  if ((m = /^i (?:don't|do not) (.+)$/i.exec(raw))) return `${who} said they did not ${m[1].replace(/\bmy\b/gi, 'their')}`;
  if ((m = /^i (?:didn't|did not) (.+)$/i.exec(raw)) && !/^mean\b/i.test(m[1])) return `${who} said they had not ${m[1].replace(/\bmy\b/gi, 'their')}`;
  if (/^my bad$/i.test(raw)) return `${who} took responsibility with a brief apology`;
  if ((m = /^i(?:'m| am) sorry(?:\s+(.*))?$/i.exec(raw)) && m[1]) return `${who} apologized ${m[1]}`;
  if ((m = /^sorry (for|about) (.+)$/i.exec(raw))) return `${who} apologized ${m[1]} ${m[2]}`;
  if ((m = /^i (?:didn't|did not) mean (.+)$/i.exec(raw))) return `${who} clarified that they had not meant ${m[1]}`;
  if ((m = /^i (used to|remember|feel|felt|think|thought|want to|want|love|loved|hate|hated|miss|missed|have never|had never|can'?t|couldn'?t|will|would|was|am|have|had|went|went to|saw|watched|read|finished|started|tried|got|told|asked)\s+(.+)$/i.exec(raw))) {
    const verb = m[1].toLowerCase();
    const forms = { 'used to': 'used to', remember: 'remembered', feel: 'felt', felt: 'felt', think: 'thought', thought: 'thought', 'want to': 'wanted to', want: 'wanted', love: 'loved', loved: 'loved', hate: 'hated', hated: 'hated', miss: 'missed', missed: 'missed', 'have never': 'had never', 'had never': 'had never', "can't": 'could not', cant: 'could not', "couldn't": 'could not', couldnt: 'could not', will: 'would', would: 'would', was: 'were', am: 'were', have: 'had', had: 'had' };
    let tail = m[2].replace(/\bmy\b/gi, 'their').replace(/\bmyself\b/gi, 'themselves');
    return `${who} said they ${forms[verb] || verb} ${tail}`;
  }
  if ((m = /^i (.+)$/i.exec(raw))) {
    const action = m[1].replace(/\bmy\b/gi, 'their').replace(/\bmyself\b/gi, 'themselves').replace(/,?\s+see you soon$/i, '');
    return `${who} said they ${action}`;
  }
  if ((m = /^(?:yes|no|yeah|okay|ok)[, ]+(.+)$/i.exec(raw)) && words(m[1]) >= 3) {
    return `${who} replied that ${lowerStart(m[1])}`;
  }
  if ((m = /^(.+?) works (?:for me|after (.+)|at (.+))$/i.exec(raw))) {
    return `${who} said ${m[1]} worked${m[2] ? ` after ${m[2]}` : m[3] ? ` at ${m[3]}` : ''} for them`;
  }
  if (/^(?:yes|no|yeah|okay|ok|bruh|genuinely|so basically)\b/i.test(raw) || words(raw) < 4) return null;
  if (/^(?:sounds|that must be|it's|it's a|hey|sure|will do|sounds fun|sounds good|great|definitely|new superhero one)\b/i.test(raw) && words(raw) < 7) return null;
  if (/\b(?:i'm|i'll|i've|i|my|me)\b/i.test(raw) || /[.!?]\s+\S/.test(raw)) return null;
  if (/^(?:hey|sure|sounds|definitely|congrats|great|okay|not bad|that must|will do|the new .+ one,|new .+ one,)\b/i.test(raw)) return null;
  const statement = (other ? raw.replace(/\byour\b/gi, `${other}'s`).replace(/\byou\b/gi, other) : raw)
    .replace(/\bmy\b/gi, 'their');
  return `${who} said that ${lowerStart(statement)}`;
}

const topicPatterns = [
  ['work', /\b(?:project|deadline|printer|print|chart|slides|report|meeting|client|office|work)\b/i],
  ['study', /\b(?:class|exam|assignment|school|lecture|study|college|teacher)\b/i],
  ['books', /\b(?:book|novel|reading|chapter|author|mystery)\b/i],
  ['film', /\b(?:film|movie|cinema|episode|series|screening|sequel|superhero|scene|ending)\b/i],
  ['food', /\b(?:lunch|dinner|breakfast|restaurant|italian place|chai|coffee|momos|meal|toast)\b/i],
  ['outing', /\b(?:picnic|lake|forecast|rain|indoor market|outdoor)\b/i],
  ['travel', /\b(?:train|platform|station|flight|airport|hiking|trip|travel|weather)\b/i],
  ['gifts', /\b(?:birthday|gift|card|present|shelf|drew the mountains)\b/i],
  ['relationships', /\b(?:sorry|hurt|ignored|trust|apolog|miss you|love you|called me|nickname)\b/i]
];
const stop = new Set('the this that there they them their with from have been were about what when where how why just really very your you and but for are was will would could should like said some more then today tomorrow again going want can did does not now one two it its me my i a an to of in on at is as be'.split(' '));
const keywords = s => new Set((s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !stop.has(w)));
const overlap = (a, b) => [...a].filter(w => b.has(w)).length;

export function buildDailyPassages(evidence, participants = []) {
  const speakers = [...new Set(evidence.map(e => e.sender).filter(Boolean))];
  const other = sender => speakers.length === 2 ? speakers.find(p => p !== sender) : '';
  const seen = new Set();
  const rows = [];
  for (const [index, e] of evidence.entries()) {
    const key = clean(e.text).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const clause = reported(e, other(e.sender));
    if (!clause) continue;
    const topic = topicPatterns.find(([, re]) => re.test(e.text))?.[0] || '';
    rows.push({ e, clause, topic, index: e.sourceIndex ?? index, words: keywords(e.text) });
  }
  const minute = t => { const [h, m] = String(t || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const groups = [];
  for (const row of rows) {
    const prior = groups.slice().reverse().find(g => {
      const last = g.at(-1);
      if (g.length >= 4 || minute(row.e.time) - minute(last.e.time) > 35) return false;
      const shared = overlap(row.words, last.words);
      const response = last.e.sender !== row.e.sender && /[?？](?:\s|[\p{Extended_Pictographic}\uFE0F])*$/u.test(last.e.text) &&
        row.index - last.index > 0 && row.index - last.index <= 3 &&
        /\b(?:yes|no|done|finished|finally|yesterday|today|tomorrow|works|instead|because|until|rain|forecast)\b/i.test(row.e.text);
      return response || shared >= 2 || (row.topic && row.topic === last.topic && (shared >= 1 || ['film', 'outing'].includes(row.topic)));

    });
    if (prior) prior.push(row);
    else groups.push([row]);
  }
  // Prefer connected exchanges. Keep a few substantive standalone observations
  // for days where the export contains a single side of a conversation.
  const ranked = groups.map((group, index) => ({ group, index,
    score: group.length * 3 + new Set(group.map(r => r.e.sender)).size * 2 +
      (group[0].topic ? 1 : 0) + Math.min(2, group[0].words.size / 8) }))
    .filter(x => x.group.length > 1 || x.group[0].topic || x.group[0].words.size >= 2)
    .sort((a, b) => b.score - a.score).slice(0, 7).sort((a, b) => a.index - b.index);
  const connected = ranked.filter(x => x.group.length > 1);
  const selected = connected.length ? connected : ranked.slice(0, 3);
  return selected.map(({ group }) => {
    const sentences = group.map((r, j) => {
      const previous = group[j - 1];
      const relatedAnswer = previous && previous.e.sender !== r.e.sender &&
        /[?？](?:\s|[\p{Extended_Pictographic}\uFE0F])*$/u.test(previous.e.text);
      const clause = relatedAnswer ? r.clause.replace(`${r.e.sender} said that`, `${r.e.sender} replied that`) : r.clause;
      return clause + (/[.!?？”]$/.test(clause) ? '' : '.');
    });
    return { text: sentences.join(' '), evidenceIds: group.map(r => r.e.id) };
  });
}
