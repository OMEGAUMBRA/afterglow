// Recover only a single missing name in a two-person export with explicit evidence.
// Keep the exported sender on every changed message so users can revise the label.
const placeholder = value => /^instagram user(?:\s*\d+)?$/iu.test(String(value || '').trim());
const normalized = value => String(value || '').normalize('NFKC').trim().toLocaleLowerCase();
const titleCaseToken = value => {
  const s = String(value || '').trim();
  if (!s || /^[\p{Script=Devanagari}]/u.test(s)) return s;
  if (s === s.toLocaleLowerCase()) return s.charAt(0).toLocaleUpperCase() + s.slice(1);
  return s;
};
const strictNameToken = /^(?:\p{Lu}[\p{L}\p{M}'’\-]{1,23}|[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]{1,23})$/u;
const casualNameToken = /^(?:[\p{L}][\p{L}\p{M}'’\-]{2,20}|[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]{1,23})$/u;

const generic = new Set((
  'there everyone guys guy bro dude man girl boy sis sister brother buddy friend mate babe baby love darling dear honey sweetheart princess king queen jaan jaanu pookie cutie ' +
  'yaar yar bhai bhaiya bhaiyya didi behen behna bahen mom mum mummy mumma mama maa amma papa dad daddy pitaji aunty uncle chacha chachi mami masi mausi bua dadi nani dada nanu ' +
  'maam sir madam boss crazy happy sad fine good great nice cool cute sweet mad tired busy free sleepy hungry late early fast slow real true sure ' +
  'sorry sry okay ok okey okie thanks thank thx pls plz pls please welcome done wait stop listen look watch check send call text msg message dm reply ' +
  'instagram insta ig user ghost reel reels link video photo pic selfie meme memes story status note notes youtube youtu spotify google whatsapp snap snapchat telegram ' +
  'me you myself yourself someone nobody anyone everybody everything nothing something anything morning evening night afternoon midnight today tomorrow yesterday tonight ' +
  'here there where when what why how which who whom whose this that these those then than now just also even still only very much more less most some many both each every ' +
  'all any are was were been being have has had did does doing going gone went come came coming get got getting make made making take took want wanted need needed know knew think thought feel felt mean meant ' +
  'really actually literally basically probably maybe definitely totally pretty little right left back home class exam work school college office food coffee chai tea dinner lunch breakfast ' +
  'kya kyu kyun kyuki nahi nahin nhi nai haan haa han thik theek acha accha achha dost mein main mujhe mera meri mere tera teri tere tujhe tum tumhe aapk aap apna apni hum hume uska uski usko ' +
  'bhi toh kar kro karo karna krna kiya liya diya gaya gayi gaye raha rahi rahe rha rhi rhe hoga hogi hota hoti tha thi hun hoon hain hai kuch koi sab yeh ye woh wo aur par lekin magar ' +
  'wala wali bahut bhot bohot zyada zada thoda thodi abhi phir fir baad pehle aaj kal parso kaise kaisa kaisi kaha kahan kaun kitna matlab mtlb samajh smjh dekh dekho suno sun bolo bol bata batao ' +
  'pata pta idhar udhar yaha yahan waha wahan jab tab kab agar tak saath sath bina sahi galat chalo chal jao aao rakho bas oye abe arre arey bkl waise sirf lag laga lagi raho sakta sakti beta beti ' +
  'jaan jaanu gm gn haha hahaha lmao lmfao rofl lol omg wtf wth idk idc tbh ngl istg btw yep yup nope nah'
).split(/\s+/));

function validName(value, excluded, allowLower = false) {
  const n = String(value || '').trim();
  if (!n) return false;
  const re = allowLower ? casualNameToken : strictNameToken;
  if (!re.test(n)) return false;
  const key = normalized(n);
  if (generic.has(key) || excluded.has(key)) return false;
  // Avoid stretched/filler words like "hiii", "noooo", "aaaa", or obvious verbs ending in -ing/-ed when lowercase
  if (/(.)\1\1/iu.test(n)) return false;
  if (allowLower && /^[a-z]+(?:ing|ed|ly|tion|ment|ness)$/i.test(n)) return false;
  return true;
}

function firstNames(text, mode, excluded) {
  const cleaned = String(text || '').replace(/(?:https?:\/\/|www\.)\S+/gi, ' ');
  const strictPatterns = mode === 'self'
    ? [/\b(?:my name is|call me|you can call me|nickname is|this is)\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu]
    : [
      /(?:^|[.!?\n]\s*)(?:hey+|hi+|hello|hii+|heyy+|namaste|yo|oye|arre|arey|sun|suno|listen|sorry|sry|thanks|thank\s+you|bye|good\s*morning|good\s*night|gm|gn|happy\s+birthday|miss\s+you|miss\s+u|bata|batao)\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
      /^\s*([\p{L}][\p{L}\p{M}'’\-]{1,23})\s*[,?!]\s*(?:\S|$)/gu,
      /^\s*([\p{L}][\p{L}\p{M}'’\-]{1,23})\s+(?:yaar|yar|ji|sun|suno|bata|batao|pls|plz|please)\b/giu
    ];
  const found = new Map();
  for (const re of strictPatterns) {
    for (const match of cleaned.matchAll(re)) {
      const raw = match[1];
      const allowLower = mode === 'self'
        || /(?:hey+|hi+|hello|hii+|heyy+|namaste|oye|arre|arey|suno|sorry|good\s*morning|good\s*night|happy\s+birthday|miss\s+you|miss\s+u|yaar|yar|ji|batao)/i.test(match[0]);
      if (validName(raw, excluded, allowLower)) {
        const key = normalized(raw);
        if (!found.has(key)) found.set(key, raw);
      }
    }
  }
  return [...found.values()];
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
    if (!map.has(key)) map.set(key, { name: titleCaseToken(name), indexes: new Set() });
    else if (/^\p{Lu}/u.test(name) && !/^\p{Lu}/u.test(map.get(key).name)) map.get(key).name = name;
    map.get(key).indexes.add(index);
  }
  messages.forEach((m, i) => {
    if (m.isMediaOnly || typeof m.text !== 'string') return;
    const isSelf = m.sender === original;
    for (const name of firstNames(m.text, isSelf ? 'self' : 'address', excluded)) {
      collect(isSelf ? self : addressed, name, i);
    }
  });

  // The export's participant list can identify the missing sender directly (highest confidence).
  const metadataNames = new Map();
  for (const thread of Array.isArray(threadMetadata) ? threadMetadata : []) {
    const names = [...new Set((thread?.participants || []).map(p => typeof p === 'string' ? p : p?.name).filter(Boolean))];
    if (names.length !== 2 || !names.some(n => normalized(n) === normalized(other))) continue;
    const candidate = names.find(n => normalized(n) !== normalized(other));
    if (!candidate || placeholder(candidate)) continue;
    const parts = candidate.trim().split(/\s+/);
    if (parts.length <= 3 && parts.every(p => validName(p, new Set(), false))) {
      metadataNames.set(normalized(parts[0]), candidate.trim());
    }
  }

  let key = null;
  let name = null;
  let reason = null;
  let evidenceCount = 0;

  if (metadataNames.size === 1) {
    key = [...metadataNames.keys()][0];
    name = metadataNames.get(key);
    reason = 'export participant list';
    evidenceCount = 1;
  } else if (self.size === 1 && addressed.size === 0) {
    key = [...self.keys()][0];
    name = self.get(key).name;
    reason = 'self-introduction';
    evidenceCount = self.get(key).indexes.size;
  } else {
    const combined = new Map();
    for (const k of new Set([...self.keys(), ...addressed.keys()])) {
      const own = self.get(k);
      const addr = addressed.get(k);
      const addrCount = addr ? addr.indexes.size : 0;
      const ownCount = own ? own.indexes.size : 0;
      // Weight self-introduction strongly while scoring distinct direct-address messages.
      combined.set(k, {
        key: k,
        name: own?.name || addr?.name,
        ownCount,
        addrCount,
        score: ownCount * 3 + addrCount,
      });
    }
    const ranked = [...combined.values()].sort((a, b) => b.score - a.score || b.ownCount - a.ownCount || b.addrCount - a.addrCount);
    if (ranked.length === 1) {
      const top = ranked[0];
      if (!top.ownCount && top.addrCount < 2) return unchanged;
      key = top.key;
      name = top.name;
      reason = top.ownCount ? 'self-introduction' : 'repeated direct address';
      evidenceCount = top.ownCount || top.addrCount;
    } else if (ranked.length >= 2) {
      const [top, second] = ranked;
      // Allow dominant partner name when a stray friend/third party was mentioned once or twice.
      // Ties (like 1 vs 1) or close runners-up stay safely unchanged.
      const strongLead = (top.score >= 3 && top.score >= second.score * 2.5)
        || (top.ownCount >= 1 && second.ownCount === 0 && second.addrCount <= 1);
      if (!strongLead) return unchanged;
      key = top.key;
      name = top.name;
      reason = top.ownCount ? 'self-introduction' : 'repeated direct address';
      evidenceCount = top.ownCount || top.addrCount;
    } else {
      return unchanged;
    }
  }

  if (!name || normalized(name) === normalized(original) || normalized(name) === normalized(other)) return unchanged;
  return {
    messages: messages.map(m => m.sender === original ? { ...m, originalSender: original, sender: name, nameRecoveryReason: reason } : m),
    suggestions: [{ original, name, reason, evidenceCount }]
  };
}
