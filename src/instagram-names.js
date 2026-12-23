// Recover only a single missing name in a two-person export with explicit evidence.
// Keep the exported sender on every changed message so users can revise the label.
const placeholder = value => /^instagram user(?:\s*\d+)?$/iu.test(String(value || '').trim());
const normalized = value => String(value || '').normalize('NFKC').trim().toLocaleLowerCase();
const nameToken = /^(?:\p{Lu}[\p{L}\p{M}'’\-]{1,23}|[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]{1,23})$/u;
const generic = new Set(('there everyone guys guy bro dude man sis sister brother buddy friend babe baby love darling jaan jaanu yaar bhai bhaiya didi maam sir madam crazy happy sad fine good sorry okay ok thanks thank instagram user me you myself someone nobody morning evening night').split(/\s+/));

function validName(value, excluded) {
  const n = String(value || '').trim();
  return nameToken.test(n) && !generic.has(normalized(n)) && !excluded.has(normalized(n));
}

function firstNames(text, mode, excluded) {
  const patterns = mode === 'self'
    ? [/\b(?:my name is|call me|you can call me)\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu]
    : [
      /(?:^|[.!?\n]\s*)(?:hey+|hi+|hello|hii+|heyy+|namaste)\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
      /^\s*([\p{L}][\p{L}\p{M}'’\-]{1,23})\s*,\s*\S/gu
    ];
  const found = new Set();
  for (const re of patterns) for (const match of String(text || '').matchAll(re)) {
    if (validName(match[1], excluded)) found.add(match[1]);
  }
  return [...found];
}

export function recoverInstagramNames(messages, threadMetadata = []) {
  const unchanged = { messages, suggestions: [] };
  if (!Array.isArray(messages) || !messages.length) return unchanged;
  const senders = [...new Set(messages.map(m => m.sender))];
  const missing = senders.filter(placeholder);
  if (senders.length !== 2 || missing.length !== 1) return unchanged;
  const original = missing[0];
  const other = senders.find(s => s !== original);
  const excluded = new Set([normalized(other), ...String(other).split(/\s+/).map(normalized)]);
  const self = new Map(), addressed = new Map();
  function collect(map, name, index) {
    const key = normalized(name);
    if (!map.has(key)) map.set(key, { name, indexes: new Set() });
    map.get(key).indexes.add(index);
  }
  messages.forEach((m, i) => {
    if (m.isMediaOnly || typeof m.text !== 'string') return;
    const isSelf = m.sender === original;
    for (const name of firstNames(m.text, isSelf ? 'self' : 'address', excluded)) {
      collect(isSelf ? self : addressed, name, i);
    }
  });

  // The export's participant list can identify the missing sender directly.
  const metadataNames = new Map();
  for (const thread of Array.isArray(threadMetadata) ? threadMetadata : []) {
    const names = [...new Set((thread?.participants || []).map(p => typeof p === 'string' ? p : p?.name).filter(Boolean))];
    if (names.length !== 2 || !names.some(n => normalized(n) === normalized(other))) continue;
    const candidate = names.find(n => normalized(n) !== normalized(other));
    if (!candidate || placeholder(candidate)) continue;
    const parts = candidate.trim().split(/\s+/);
    if (parts.length <= 3 && parts.every(p => validName(p, new Set()))) {
      metadataNames.set(normalized(parts[0]), candidate.trim());
    }
  }
  // Conflicting introductions or greetings are ambiguous. Never choose by frequency alone.
  const candidates = new Set([...self.keys(), ...addressed.keys(), ...metadataNames.keys()]);
  if (candidates.size !== 1) return unchanged;
  const key = [...candidates][0];
  const own = self.get(key), address = addressed.get(key), meta = metadataNames.get(key);
  if (!meta && !own && (!address || address.indexes.size < 2)) return unchanged;
  const name = meta || own?.name || address?.name;
  if (!name || normalized(name) === normalized(original) || normalized(name) === normalized(other)) return unchanged;
  const reason = meta ? 'export participant list' : own ? 'self-introduction' : 'repeated direct address';
  const evidenceCount = meta ? 1 : (own || address).indexes.size;
  return {
    messages: messages.map(m => m.sender === original ? { ...m, originalSender: original, sender: name, nameRecoveryReason: reason } : m),
    suggestions: [{ original, name, reason, evidenceCount }]
  };
}
