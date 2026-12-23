// Evidence-linked daily scenes. Every quotation points to an original message index.
import { stripUrls } from './url-utils.js';
export const SCENE_VERSION = 2;
const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const short = s => {
  const t = clean(s);
  return t.length <= 120 ? t : t.slice(0, 117).replace(/\s+\S*$/, '') + '…';
};
const usable = m => m && !m.isMediaOnly && stripUrls(m.text).length >= 5 && m.sender;
const minutes = t => { const [h, m] = String(t || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const named = [
  ['Chainsaw Man', /\b(?:chainsaw\s+man|csm)\b/i],
  ['Jujutsu Kaisen', /\b(?:jujutsu\s+kaisen|jjk)\b/i],
  ['Attack on Titan', /\b(?:attack\s+on\s+titan|aot)\b/i],
  ['Demon Slayer', /\bdemon\s+slayer\b/i],
  ['One Piece', /\bone\s+piece\b/i],
  ['Minecraft', /\bminecraft\b/i], ['Valorant', /\bvalorant\b/i],
  ['UPI', /\bupi\b/i],
];
const broad = [
  ['anime', /\banime\b/i], ['a movie', /\b(?:movie|film)\b/i],
  ['music', /\b(?:song|playlist|music|album)\b/i],
  ['a game', /\b(?:game|gaming|chess|cricket)\b/i],
  ['classes or exams', /\b(?:class|exam|assignment|lecture|viva|padhai)\b/i],
  ['food or chai', /\b(?:chai|coffee|dinner|lunch|momos|khana|breakfast)\b/i],
  ['travel', /\b(?:train|flight|metro|cab|station|airport|pahunch\w*)\b/i],
];
const common = new Set(('the this that what when where why how hey hello hi yes no okay ok i am my your you we our he she they it its just really like good great so and but oh ah well wait dude bro lol haha damn thanks thank today tomorrow yesterday remember').split(' '));
function topicsFor(text) {
  const scrubbed = stripUrls(text);
  if (scrubbed.length < 4) return [];
  const out = [];
  for (const [label, re] of [...named, ...broad]) if (re.test(scrubbed)) out.push({ label, specific: named.some(([n]) => n === label) });
  // Capitalized multiword titles can be shared even when absent from the built-in list.
  const titles = scrubbed.match(/\b\p{Lu}[\p{L}\p{M}\d'’:-]+(?:\s+(?:(?:of|on|the|and)\s+)?\p{Lu}[\p{L}\p{M}\d'’:-]+){1,3}\b/gu) || [];
  for (let title of titles) {
    const parts = title.split(/\s+/);
    while (parts.length > 1 && common.has(parts[0].toLowerCase())) parts.shift();
    title = parts.join(' ');
    if (parts.length >= 2 && !parts.every(p => p === p.toUpperCase()) &&
        !parts.some(p => /^(?:I|You|My|Your)$/i.test(p)) &&
        !out.some(t => t.label.toLowerCase() === title.toLowerCase())) out.unshift({ label: title, specific: true });
  }
  return out;
}
const rules = [
  { kind: 'repair', title: 'An attempt to clear the air', score: 6,
    re: /\b(?:i(?:'m| am) sorry|sorry (?:for|about|if|i|yaar)|my bad|i (?:didn'?t|did not) mean|maaf (?:kar|karo)|meri galti|bura mat maan)\b/i,
    lead: 'used words of apology or clarification' },
  { kind: 'tension', title: 'A moment of friction', score: 6,
    re: /\b(?:you (?:hurt|lied|ignored|deceived) me|why (?:are|is|did|do).{0,35}(?:annoying|ignore|lie|cold|upset)|i (?:feel|felt) (?:hurt|ignored|confused|upset)|everything (?:is|so) annoying|mujhe (?:bura|hurt|gussa)|tumne (?:jhooth|ignore))\b/i,
    lead: 'expressed frustration or confusion' },
  { kind: 'memory', title: 'A personal story surfaces', score: 5,
    re: /\b(?:when i was (?:\d+|a kid|younger|in (?:school|class))|i used to|my (?:ex|sister|brother|mom|dad|family|friend) (?:was|is|said|told|called)|i(?:'ve| have) (?:been|never)|i was (?:\d+|in (?:school|class)))\b/i,
    lead: 'shared something about their own experience' },
  { kind: 'identity', title: 'Names take shape', score: 6,
    re: /\b(?:my name is|call me|your name is|your name (?:sounds|is) (?:cute|nicer|better)|(?:name|nickname) (?:you|me)|save (?:my|your) name)\b/i,
    lead: 'talked about names or nicknames' },
  { kind: 'plan', title: 'A plan enters the chat', score: 4,
    re: /\b(?:let'?s (?:meet|go|watch|grab)|(?:want to|wanna) (?:meet|go|watch)|meet (?:at|tomorrow|on)|kal mil\w*|chalo (?:mil|chalte)|book (?:the )?tickets)\b/i,
    lead: 'suggested a plan' }
];

export function buildDailyScenes(messages = []) {
  const rows = messages.map((m, idx) => ({ m, idx, topics: usable(m) ? topicsFor(m.text) : [] })).filter(r => usable(r.m));
  const buckets = new Map();
  function addCandidate(candidate) {
    const key = candidate.kind === 'shared' ? `shared:${candidate.topic.toLowerCase()}` : candidate.kind;
    if (!buckets.has(key)) {
      if (buckets.size >= 128 && candidate.kind === 'shared') return;
      buckets.set(key, { seen: 0, items: [] });
    }
    const bucket = buckets.get(key);
    bucket.seen++;
    if (bucket.items.length < 16) bucket.items.push(candidate);
    else bucket.items[8 + ((bucket.seen - 17) % 8)] = candidate;
  }
  const ref = r => ({ idx: r.idx, sender: r.m.sender, time: r.m.time || '', text: short(r.m.text) });
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const next = rows.slice(i + 1, i + 9).find(n => n.m.sender !== r.m.sender &&
      minutes(n.m.time) >= minutes(r.m.time) && minutes(n.m.time) - minutes(r.m.time) <= 45);
    for (const rule of rules) if (rule.re.test(r.m.text)) {
      const linked = next && (
        (rule.kind === 'tension' && /\b(?:what|why|confus\w*|puzzl\w*|mean|kya|kyun)\b/i.test(next.m.text)) ||
        (rule.kind === 'identity' && /\b(?:name|nickname|call|cute|sounds)\b/i.test(next.m.text)) ||
        (rule.kind === 'repair' && /\b(?:okay|ok|sorry|understand|hear|thik|theek)\b/i.test(next.m.text)) ||
        r.topics.some(t => next.topics.some(n => n.label.toLowerCase() === t.label.toLowerCase()))
      );
      addCandidate({ kind: rule.kind, title: rule.title, score: rule.score,
        topic: r.topics[0]?.label || '', lead: rule.lead,
        refs: [ref(r), ...(linked ? [ref(next)] : [])], idx: r.idx });
    }
    if (next) {
      const shared = r.topics.find(t => next.topics.some(n => n.label.toLowerCase() === t.label.toLowerCase()));
      if (shared) addCandidate({
        kind: 'shared', title: shared.specific ? shared.label : `Talking about ${shared.label}`,
        topic: shared.label, specific: shared.specific, score: shared.specific ? 5.5 : 3.5,
        lead: 'both mentioned the same topic', refs: [ref(r), ref(next)], idx: r.idx
      });
    }
  }
  // Prefer distinct events, then present them in the order they occurred.
  const candidates = [...buckets.values()].flatMap(b => b.items);
  const used = new Set(), kinds = new Set(), topicKeys = new Set(), chosen = [];
  for (const c of candidates.sort((a, b) => b.score - a.score || a.idx - b.idx)) {
    const topicKey = c.kind === 'shared' ? c.topic.toLowerCase() : '';
    if (c.refs.some(r => used.has(r.idx)) || (c.kind !== 'shared' && kinds.has(c.kind)) || (topicKey && topicKeys.has(topicKey))) continue;
    chosen.push(c); c.refs.forEach(r => used.add(r.idx)); kinds.add(c.kind);
    if (topicKey) topicKeys.add(topicKey);
    if (chosen.length >= 5) break;
  }
  if (!chosen.length && rows.length) {
    const first = rows[0], second = rows.find(r => r.m.sender !== first.m.sender);
    chosen.push({ kind: 'snapshot', title: 'A moment from the chat', lead: 'wrote', score: 1,
      refs: [ref(first), ...(second ? [ref(second)] : [])], idx: first.idx, topic: '' });
  }
  return chosen.sort((a, b) => a.idx - b.idx).map(({ score, ...scene }) => scene);
}

export function describeDailyScene(scene) {
  const a = scene.refs[0], b = scene.refs[1];
  if (!a) return '';
  if (scene.kind === 'shared') {
    const firstAsked = /\?/.test(a.text);
    const favorite = /\b(?:my favou?rite|i love)\b/i.test(b.text) && !/\b(?:not|never)\b/i.test(b.text);
    if (firstAsked && favorite) {
      const reaction = /\bmy favou?rite\b/i.test(b.text) ? 'called it a favorite' : 'said they loved it';
      return `${a.sender} asked about ${scene.topic} at ${a.time}; ${b.sender} ${reaction} at ${b.time}.`;
    }
    return `${a.sender} mentioned ${scene.topic} at ${a.time}. ${b.sender} also mentioned it at ${b.time}.`;
  }
  const age = /\bwhen i was (\d{1,2})(?: years? old)?\b/i.exec(a.text);
  const relative = /\bmy (sister|brother|mom|dad|friend|ex) (?:said|told|called|was|is)\b/i.exec(a.text);
  const named = /\b(?:my name is|call me) ([\p{L}][\p{L}’'-]{1,24})/iu.exec(a.text);
  const selfName = /\bmy name is\b/i.test(a.text);
  const feeling = /\bi (?:feel|felt) (hurt|ignored|confused|upset)\b/i.exec(a.text);
  const apology = /\bsorry for ([^.!?]{3,55})/i.exec(a.text);
  const watch = /\blet'?s watch\b/i.test(a.text);
  const leads = {
    identity: named ? (selfName ? `${a.sender} introduced the name ${named[1]} at ${a.time}.`
      : `${a.sender} asked to be called ${named[1]} at ${a.time}.`) : `${a.sender} brought names or nicknames into the conversation at ${a.time}.`,
    memory: age ? `${a.sender} described an experience from age ${age[1]} at ${a.time}.`
      : relative ? `${a.sender} mentioned their ${relative[1]} at ${a.time}.`
      : `${a.sender} shared a personal detail at ${a.time}.`,
    tension: feeling ? `${a.sender} said they felt ${feeling[1]} at ${a.time}.`
      : `At ${a.time}, ${a.sender} put frustration or confusion into words.`,
    repair: apology ? `${a.sender} said sorry for ${apology[1].trim()} at ${a.time}.`
      : `${a.sender} offered an apology or clarification at ${a.time}.`,
    plan: watch && scene.topic ? `${a.sender} suggested watching ${scene.topic} at ${a.time}.`
      : `A possible plan came up when ${a.sender} wrote at ${a.time}.`,
    snapshot: `At ${a.time}, ${a.sender} wrote:`
  };
  const lead = leads[scene.kind] || `At ${a.time}, ${a.sender} wrote:`;
  return lead + (b ? ` The next turn from ${b.sender} came at ${b.time}.` : '');
}

export function summarizeDailyScenes(scenes = []) {
  if (!scenes.length) return '';
  const first = scenes[0], last = scenes[scenes.length - 1];
  const a = first.refs[0], b = last.refs[0];
  if (scenes.length === 1) return describeDailyScene(first);
  if (first.kind === 'shared' && last.kind === 'tension') {
    const middle = scenes.find(s => s.kind === 'memory');
    const memory = middle ? ` ${describeDailyScene(middle).split(' The next turn')[0]}` : '';
    return `Both mentioned ${first.topic} around ${a.time}.${memory} By ${b.time}, ${b.sender} was expressing frustration or confusion.`;
  }
  const start = first.kind === 'shared' ? `One early thread was ${first.topic}`
    : `${a.sender} ${first.lead} at ${a.time}`;
  const end = last.kind === 'shared' ? `both were mentioning ${last.topic} around ${b.time}`
    : `${b.sender} ${last.lead} at ${b.time}`;
  return `${start.charAt(0).toUpperCase() + start.slice(1)}. Later, ${end}.`;
}


export function describePersonScene(scene, sender) {
  const own = scene.refs.find(r => r.sender === sender);
  if (!own) return '';
  if (scene.kind === 'shared') return `Mentioned ${scene.topic} at ${own.time}.`;
  const descriptions = {
    identity: 'Brought up names or nicknames',
    memory: 'Shared a personal detail',
    tension: 'Expressed frustration or confusion',
    repair: 'Used words of apology or clarification',
    plan: 'Suggested a possible plan',
    snapshot: 'Wrote'
  };
  return `${descriptions[scene.kind] || 'Wrote'} at ${own.time}.`;
}
