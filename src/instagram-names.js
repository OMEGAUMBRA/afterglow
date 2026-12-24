// Recover only a single missing name in a two-person export with explicit evidence.
// Keep the exported sender on every changed message so users can revise the label.
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const stripInvisible = value => String(value ?? '').normalize('NFKC').replace(INVISIBLE_RE, '').trim();
const normalized = value => stripInvisible(value).toLocaleLowerCase();

export const isInstagramPlaceholder = value => /^(?:instagram[\s_]+user)(?:\s*\d+)?$/iu.test(stripInvisible(value));
const placeholder = isInstagramPlaceholder;

const SYSTEM_SENDER_RE = /^(?:meta\s+ai|instagram|system|deleted\s+user|facebook\s+user)$/iu;
const isIgnoredSystemSender = value => {
  const s = stripInvisible(value);
  return !s || SYSTEM_SENDER_RE.test(s);
};

const titleCaseToken = value => {
  const s = stripInvisible(value);
  if (!s || /^[\p{Script=Devanagari}]/u.test(s)) return s;
  if (s === s.toLocaleLowerCase()) return s.charAt(0).toLocaleUpperCase() + s.slice(1);
  return s;
};
const strictNameToken = /^(?:\p{Lu}[\p{L}\p{M}'’\-]{1,23}|[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]{1,23})$/u;
const casualNameToken = /^(?:[\p{L}][\p{L}\p{M}'’\-]{2,20}|[\p{Script=Devanagari}][\p{Script=Devanagari}\p{M}]{1,23})$/u;
const shortCapNameToken = /^(?:\p{Lu}[\p{L}\p{M}])$/u;

const generic = new Set((
  // Greetings, affirmations, interjections & discourse markers
  'there everyone guys guy bro bruh brah broski dude man woman girl lady boy sis sister brother buddy bestie friend mate homies homie pal twin fam gang team folks chat yall ' +
  'hi hii hey heyy hello helloo yo yoo sup wassup whatsup wsg wyd wya hru hy hmu bye tata ciao adios hola salut namaste salaam salam pranam ' +
  'yeah yea yeh ya yes yup yep no nope nop nah naw naww nahh ok okay okey okie okies kk alr aight alright sure fine bet word fact facts same mood vibe vibes fair valid true false right wrong ' +
  'oh ooh ah aha eh hm hmm mhm huh uhh umm erm err whoa woah wow yay aw aww awh oof ugh ew meh oops whoops yikes sheesh rip damn dang shit fuck bitch ass hell god lord jesus christ ' +
  'haha hahaha hehe hihi hoho lmao lmfao rofl lol xd jk omg wtf wth idk idc tbh ngl istg btw fr rn ik ikr brb gtg ttyl smh lmk fyi asap tbf imo imho nvm np ty tysm yw gm gn gd tc sd ily ilysm ilu imy imysm ' +
  'well so but and or if because cause cuz though tho however anyway anyways meanwhile instead besides plus also even still only very much more less most some many both each every ' +
  'actually literally basically probably maybe definitely totally completely absolutely exactly obviously apparently fortunately unfortunately seriously really simply mainly mostly purely truly ' +
  'luckily sadly happily hopefully technically personally generally normally clearly easily finally suddenly eventually immediately quickly slowly barely hardly nearly almost quite rather pretty ' +
  'after before while until since during within without against between through under over around about ' +
  // Affection / pet names / relationship labels / roles
  'babe baby bby bbg boo bae darling dear honey sweetheart sweetie lovely angel sunshine pumpkin muffin cupcake buttercup sugar doll pookie cutie cutu cutiepie princess prince king queen wifey hubby shawty shorty ' +
  'girlfriend boyfriend crush date partner soulmate roomie flatmate classmate junior senior fresher student doctor teacher chef gamer coder artist poet writer singer dancer actor lawyer hacker teammate coworker ' +
  'jaan jaanu janu jaana jana jaani jaaneman babu shona sona bacha baccha bachha betu bubu dudu kuchu puchu gugu gudiya laddu ladoo gulab moti motu chotu choti pagal pagli paglu pillu pilla sanam mehboob sajna ' +
  'mom mum mummy mumma mama maa amma mommy papa dad daddy papi pitaji aunty uncle chacha chachi mami masi mausi bua dadi nani dada nanu maam sir madam miss mrs mr ms dr prof boss ' +
  'kutti kutta kamine kamini harami chutiya gadha gadhi ullu bandar bandariya bhoot chudail dayan sher sherni raja rani saala saali sala sali ' +
  // Common adjectives, traits, identities, verbs, pronouns, nouns & time words
  'sorry sry thanks thank thx pls plz please welcome done wait stop listen look watch check send call text msg message dm reply answer hear tell ask give take keep leave stay hold come go run walk sit stand ' +
  'sleep wake eat drink read write play work study open close turn remember forget promise swear trust believe congrats congratulations cheers bless ' +
  'happy sad mad angry upset glad proud scared afraid worried nervous anxious stressed tired sleepy hungry thirsty bored lonely sick ill hurt broken lost found ready over gone back home away out off down up in on ' +
  'good great best better bad worse worst nice sweet cute pretty hot sexy handsome gorgeous amazing awesome perfect cool calm chill fun funny hilarious crazy wild psycho mental stupid dumb idiot fool silly goofy ' +
  'soft hard easy simple safe warm cold early late fast slow quick short long big small little high low new old young rich poor busy free real fake weird strange awkward gross iconic legend goat dead alive awake asleep drunk sober unfair ' +
  'honest insane beautiful savage toxic petty needy clingy jealous guilty grateful thankful lucky unlucky heartbroken single shy broke tall bald vegan vegetarian ' +
  'indian american british canadian australian punjabi kashmiri bengali marathi gujarati tamil telugu mallu delhi mumbai bangalore kolkata hyderabad chennai pune ' +
  'muslim hindu christian sikh jain buddhist atheist queer straight gay lesbian bi trans introvert extrovert ambivert lactose allergic ' +
  'honestly obsessed confused exhausted crying waiting ' +
  'me you myself yourself someone nobody anyone everybody somebody anybody everything nothing something anything ' +
  'morning evening night nighty afternoon noon midnight today tomorrow yesterday tonight later soon again always never ever sometimes usually often rarely already first second third last next once twice half full neither either ' +
  'here there where when what why how which who whom whose this that these those then than now just not non yet too ' +
  'of to at by is it as an am be we he my us tu ek se ki ka ke ko ne pe pr ' +
  'all any are was were been being have has had did does doing going gone went come came coming get got getting make made making take took want wanted need needed know knew think thought feel felt mean meant like love hate hope wish try help ' +
  'class exam test paper assignment lecture lab school college uni university office gym room bed mall shop cafe park food coffee chai tea dinner lunch breakfast rain sky life world time day week month year hour min mins minute minutes sec secs ' +
  'instagram insta ig user ghost reel reels link video photo pic selfie meme memes story status note notes youtube youtu spotify google whatsapp snap snapchat telegram ' +
  // Hinglish / Hindi fillers, verbs, pronouns, nouns & kinship terms
  'yaar yar yaara yara bhai bhaiji bhaiya bhaiyya didi behen behna bahen dost sakhi saheli mitr mittar veere veer paaji paji macha machaa machi anna akka beta beti ji jee ' +
  'kya kyu kyun kyuki kyunki nahi nahin nhi nai naii ni ha haa haan han na naa thik theek acha accha achha sahi galat bilkul pakka sach sachi sacchi kasam ' +
  'mein main mujhe mera meri mere tera teri tere tujhe tum tumhe tumhara tumhari tumhare aapk aap aapka aapki aapke apna apni apne hum hume humara humari humare uska uski usko unka unki unko iska iski isko inka inki inko ' +
  'mujhse tujhse usse unse itne utne saare sabko tabhi kabhi mat ' +
  'bhi toh kar kro karo karna krna krta krti karta karti kiya liya diya gaya gayi gaye hogya raha rahi rahe rha rhi rhe hoga hogi hoge hota hoti tha thi the hun hoon hain hai hu kuch koi sab sabhi yeh ye woh wo aur par lekin magar ya ' +
  'wala wali wale bahut bhot bohot zyada zada thoda thodi thode abhi phir fir baad bad pehle pahle aaj kal parso subah shaam raat din waqt samay kaise kaisa kaisi kaha kahan kaun kitna kitni kitne matlab mtlb samajh smjh samjha samjhi ' +
  'dekh dekho deko suno sun bolo bol bola boli bata batao pata pta puch puche soch socha sochi idhar udhar yaha yahan waha wahan jab tab kab agar tak saath sath bina ' +
  'chalo chal chalta chalti ruk ruko jao aao aaja aa ja jaa de do le lo kha khao khaa pi piyo uth utho soja sojao rakho chhod chhodo chod chodo pakdo jaane jane rehne reh bhool bhul maaf shukriya dhanyawad ' +
  'milta milti dikhta dikhti lagta lagti hua hui hue ' +
  'bas bass oye oii oi abe abey arre are arey bkl bc mc bsdk lodu waise vaise vese aise ese jaise jese sirf lag laga lagi lage raho sakta sakti sakte chahiye chaiye padega padegi hogaya hogayi ' +
  'mast badiya badhiya baat bat baatein kaam kam neend nind khana paani pani ghar bahar andar upar neeche bura buri bure badi bada bade chota choti chote pyara pyari pyaar pyar gussa nakhre drama dramaqueen ' +
  'real actual full name naam asli'
).split(/\s+/));

// Clearly 3rd-person verbs directly after a name ("hey priya told me...", "hey priya is coming", "bye priya went home").
const thirdPersonAfterRe = /^\s+(?:told|said|asked|mentioned|posted|shared|replied\s+to|texted\s+me|called\s+me|emailed|messaged|is\b|was\b|went\b|came\b|has\b|had\b|will\b|would\b|ne\s+kaha|ne\s+bola)\b/iu;
// Non-name follow-ups after "call me ..." ("call me later/at/when/back...").
const callMeNonNameFollowRe = /^(?:later|back|when|once|after|before|if|at|on|in|by|from|around|now|soon|again|tomorrow|tonight|today|always|never|asap|already|first|home|maybe|right)$/iu;
const VERB_ADJ_SUFFIX_RE = /^[a-z]+(?:ing|ed|ly|tion|ment|ness)$/i;

function isGenericWord(key) {
  if (generic.has(key)) return true;
  // Collapse trailing double letters ("yaarr" -> "yaar", "achaa" -> "acha", "pagall" -> "pagal")
  // and 3+ repeated letters without touching real internal double vowels like "Meera" or "Pooja".
  const dedupEnd = key.replace(/([\p{L}])\1$/u, '$1');
  if (dedupEnd !== key && generic.has(dedupEnd)) return true;
  const dedupTriple = key.replace(/([\p{L}])\1{2,}/gu, '$1');
  if (dedupTriple !== key && generic.has(dedupTriple)) return true;
  return false;
}

function validName(value, excluded, allowLower = false, { allowShortCap = false, checkSuffixAlways = false } = {}) {
  const n = stripInvisible(value);
  if (!n) return false;
  const isShortCap = allowShortCap && shortCapNameToken.test(n);
  const re = allowLower ? casualNameToken : strictNameToken;
  if (!isShortCap && !re.test(n)) return false;
  const key = normalized(n);
  if (isGenericWord(key) || excluded.has(key)) return false;
  // Avoid stretched/filler words like "hiii", "noooo", "aaaa".
  if (/(.)\1\1/iu.test(n)) return false;
  if ((allowLower || checkSuffixAlways) && VERB_ADJ_SUFFIX_RE.test(n)) return false;
  return true;
}

function collapseStretchedCandidate(raw, knownKeys) {
  const s = stripInvisible(raw);
  if (!s || !knownKeys?.size) return null;
  const reduced = normalized(s).replace(/([\p{L}])\1{1,}$/u, '$1');
  if (knownKeys.has(reduced)) return reduced;
  const reduced2 = normalized(s).replace(/([\p{L}])\1{2,}/gu, '$1');
  if (knownKeys.has(reduced2)) return reduced2;
  return null;
}

function cleanText(text) {
  return String(text || '').replace(/(?:https?:\/\/|www\.)\S+/gi, ' ');
}

function selfIntroNames(text, excluded) {
  const cleaned = cleanText(text);
  const found = new Map();
  const add = (raw, allowLower) => {
    const clean = stripInvisible(raw).replace(/^["'“”‘’]+|["'“”‘’]+$/g, '');
    if (!validName(clean, excluded, allowLower, { allowShortCap: true })) return;
    const key = normalized(clean);
    if (!found.has(key)) found.set(key, clean);
  };

  // High-confidence explicit self-introductions (allow lowercase).
  // Deliberately omits bare "i'm <word>" / "im <word>" to avoid false positives like "im honest", "im shy", "im single".
  const explicitPatterns = [
    /\bmy\s+(?:real\s+|actual\s+|full\s+|first\s+)?name\s+is\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\bnickname\s+is\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\b(?:you|u)\s+can\s+(?:just\s+)?call\s+me\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\b(?:people|everyone|friends)\s+calls?\s+me\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\bmera\s+(?:real\s+|asli\s+)?naam\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\bnaam\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})\s+hai\b/giu,
    /\bmyself\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /\bsave\s+(?:my\s+name|me)\s+as\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /(?:^|[.!?\n]\s*)(?:hi+|hey+|hello|hii+|heyy+|namaste)[,!\s]+(?:i['’]?m|im|i\s+am|it['’]?s|its)\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
    /^\s*(?:i['’]?m|im|i\s+am|it['’]?s|its)\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})\s+(?:here|btw|speaking|this\s+side)\b/giu,
    /^\s*([\p{L}][\p{L}\p{M}'’\-]{1,23})\s+(?:here|speaking|this\s+side)\b/giu,
  ];
  for (const re of explicitPatterns) {
    for (const match of cleaned.matchAll(re)) add(match[1], true);
  }

  // "call me <Name>" — guard against "call me later/back/at/when..." and strip quotes.
  for (const match of cleaned.matchAll(/\bcall\s+me\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})["'“”‘’]?(?![\p{L}\p{M}])/giu)) {
    const raw = match[1];
    if (callMeNonNameFollowRe.test(raw)) continue;
    add(raw, true);
  }

  // "this is <Name>" — require capitalized OR followed by speaking/here/from/btw so "this is crazy" never matches.
  for (const match of cleaned.matchAll(/\bthis\s+is\s+["'“”‘’]?([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu)) {
    const raw = match[1];
    const tail = cleaned.slice((match.index || 0) + match[0].length);
    const strongTail = /^\s+(?:speaking|here|from|btw)\b/i.test(tail);
    add(raw, strongTail);
  }

  return [...found.values()];
}

const NAME_QUESTION_RE = /\b(?:what(?:'s|’s|s|\s+is)\s+(?:your|ur|u)\s+(?:real\s+|actual\s+|full\s+|first\s+)?name|tell\s+me\s+(?:your|ur)\s+name|(?:can|may)\s+i\s+(?:know|ask)\s+(?:your|ur)\s+name|(?:your|ur)\s+(?:real\s+|actual\s+)?name\s*\?|naam\s+kya\s+hai|(?:tumhara|tera|aapka)\s+(?:real\s+|asli\s+)?naam|who\s+is\s+this|who\s+dis)\b/i;

function parseNameReply(text, excluded) {
  let s = cleanText(text)
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\p{Emoji_Modifier}]/gu, ' ')
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’.,!?…:;]+$/g, '')
    .trim();
  if (!s) return null;
  s = s.replace(/^(?:it['’]?s|its|it\s+is|i['’]?m|im|i\s+am|(?:my\s+(?:real\s+|full\s+)?)?name\s+is|mera\s+(?:real\s+|asli\s+)?naam|myself|just|call\s+me|hey|hi|hello|oh|well|actually)\s+/iu, '').trim();
  s = s.replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  s = s.replace(/\s+(?:here|hai|btw|this\s+side|ji|please|pls|plz|speaking)$/iu, '').trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length < 1 || parts.length > 2) return null;
  if (!validName(parts[0], excluded, true, { allowShortCap: true })) return null;
  if (parts.length === 2 && !validName(parts[1], excluded, true, { allowShortCap: true })) return null;
  return titleCaseToken(parts[0]);
}

const SYSTEM_NOTICE_SELF_RE = /^([\p{L}][\p{L}\p{M}'’\-]{1,23})(?:\s+[\p{L}][\p{L}\p{M}'’\-]{1,23})?\s+(?:sent an attachment|liked a message|reacted\s+\S+\s+to your message|started a video chat|missed your video chat|changed the theme|removed a reaction|shared a (?:reel|post|story)|replied to your story)\b/iu;
const SYSTEM_NOTICE_NICK_RE = /^you set the nickname for .+ to ([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/iu;

const EMOJI_TAIL = `[!?…\\p{Extended_Pictographic}\\uFE0F\\u200D\\p{Emoji_Modifier}\\s]*$`;
const TRAILING_VOCATIVE_RE = new RegExp(`,\\s*([\\p{L}][\\p{L}\\p{M}'’\\-]{1,23})\\s*[.!?…\\p{Extended_Pictographic}\\uFE0F\\u200D\\p{Emoji_Modifier}\\s]*$`, 'u');
const STANDALONE_NAME_RE = new RegExp(`^\\s*([\\p{L}][\\p{L}\\p{M}'’\\-]{1,20})\\s*${EMOJI_TAIL}`, 'u');
const STANDALONE_LOWER_RE = new RegExp(`^\\s*([\\p{L}][\\p{L}\\p{M}'’\\-]{2,20})\\s*[!?…\\p{Extended_Pictographic}\\uFE0F\\u200D\\p{Emoji_Modifier}]+\\s*$`, 'u');

function addressNames(text, excluded) {
  const cleaned = cleanText(text);
  const found = { direct: new Map(), standalone: new Map(), trailing: new Map(), rawTokens: [] };

  const record = (bucket, raw, allowLower, tail = '', opts = {}) => {
    if (thirdPersonAfterRe.test(tail)) return;
    if (!validName(raw, excluded, allowLower, opts)) {
      if (/(.)\1\1/iu.test(String(raw || ''))) found.rawTokens.push({ bucket, raw, allowLower });
      return;
    }
    const key = normalized(raw);
    if (!bucket.has(key)) bucket.set(key, raw);
  };

  const directPatterns = [
    {
      re: /(?:^|[.!?\n]\s*)(?:hey+|hi+|hello|hii+|heyy+|namaste|yo|oye|arre|arey|abe|abey|sun|suno|listen|sorry|sry|thanks|thank\s+you|bye|good\s*morning|good\s*night|goodnight|nighty|morning|night|sweet\s+dreams|sleep\s+well|take\s+care|tc|gm|gn|hbd|happy\s+birthday|happiest\s+birthday|miss\s+you|miss\s+u|love\s+you|love\s+u|proud\s+of\s+(?:you|u)|congrats|congratulations|wake\s+up|shut\s+up|come\s+on|cmon|trust\s+me|believe\s+me|tell\s+me|bata|batao|dekh|dekho|ruk|ruko|chal|chalo|soja|sojao|uth|utho|dear|ok|okay|wait|acha|accha|haan)\s*[,]?\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
      lower: true,
      opts: { allowShortCap: true },
    },
    {
      re: /(?:^|[\s,.!?])(?:good\s*morning|good\s*night|goodnight|sweet\s+dreams|sleep\s+well|take\s+care|happy\s+birthday|happiest\s+birthday|i\s+love\s+(?:you|u)|love\s+(?:you|u)|i\s+miss\s+(?:you|u)|miss\s+(?:you|u)|proud\s+of\s+(?:you|u)|thank\s+you|hbd|gm|gn|oye|arre|arey|suno|batao|soja|sojao)\s*[,]?\s+([\p{L}][\p{L}\p{M}'’\-]{1,23})(?![\p{L}\p{M}])/giu,
      lower: true,
      opts: { allowShortCap: true },
    },
    {
      re: /^\s*([\p{L}][\p{L}\p{M}'’\-]{1,23})\s*[,?!]\s*(?:\S|$)/gu,
      lower: false,
      opts: { checkSuffixAlways: true },
    },
    {
      re: /^\s*([\p{L}][\p{L}\p{M}'’\-]{2,20})\s+(?:yaar|yar|ji|sun|suno|bata|batao|dekh|dekho|pls|plz|please|soja|sojao|uth|utho|wait)\b/giu,
      lower: true,
      opts: {},
    },
    {
      re: /^\s*([\p{L}][\p{L}\p{M}'’\-]{2,20}),\s*(?:sun|suno|bata|batao|wait|listen|yaar|yar|please|pls|plz)\b/giu,
      lower: true,
      opts: {},
    },
  ];

  for (const { re, lower, opts } of directPatterns) {
    for (const match of cleaned.matchAll(re)) {
      const tail = cleaned.slice((match.index || 0) + match[0].length);
      record(found.direct, match[1], lower, tail, opts);
    }
  }

  // Sentence-final vocative: "what happened, Ananya?" / "sleep well, Sana" (strict capitalization).
  const trailingMatch = cleaned.match(TRAILING_VOCATIVE_RE);
  if (trailingMatch) {
    record(found.trailing, trailingMatch[1], false, '', { checkSuffixAlways: true });
  }

  // Standalone name call: "Sana?" / "Sana ❤️" / "ananya?" (suffix-checked even when capitalized; lower weight).
  const standaloneMatch = cleaned.match(STANDALONE_NAME_RE);
  if (standaloneMatch) {
    record(found.standalone, standaloneMatch[1], false, '', { checkSuffixAlways: true });
  } else {
    const lowerStand = cleaned.match(STANDALONE_LOWER_RE);
    if (lowerStand) {
      record(found.standalone, lowerStand[1], true, '', { checkSuffixAlways: true });
    }
  }

  return found;
}

function validMetadataName(candidate, excluded) {
  const clean = stripInvisible(candidate);
  if (!clean || placeholder(clean)) return false;
  if (excluded.has(normalized(clean))) return false;
  const parts = clean.split(/\s+/);
  return parts.length >= 1 && parts.length <= 3 && parts.every(p => validName(p, new Set(), parts.length === 1, { allowShortCap: true }));
}

export function recoverInstagramNames(messages, threadMetadata = []) {
  const unchanged = { messages, suggestions: [] };
  if (!Array.isArray(messages) || !messages.length) return unchanged;

  // Group senders case-insensitively and ignore empty/known system pseudo-senders (e.g. "Meta AI").
  const senderGroups = new Map();
  for (const m of messages) {
    const raw = stripInvisible(m?.sender);
    if (isIgnoredSystemSender(raw)) continue;
    const key = raw.toLocaleLowerCase();
    if (!senderGroups.has(key)) senderGroups.set(key, { key, canonical: raw, raws: new Set() });
    senderGroups.get(key).raws.add(raw);
  }
  const groups = [...senderGroups.values()];
  const placeholderGroups = groups.filter(g => placeholder(g.canonical));
  if (groups.length !== 2 || placeholderGroups.length !== 1) return unchanged;

  const missingGroup = placeholderGroups[0];
  const otherGroup = groups.find(g => g.key !== missingGroup.key);
  const original = missingGroup.canonical;
  const other = otherGroup.canonical;
  const isOriginalSender = sender => missingGroup.key === normalized(sender);
  const isOtherSender = sender => otherGroup.key === normalized(sender);
  const excluded = new Set([otherGroup.key, ...other.split(/\s+/).map(normalized)]);

  const sys = new Map();
  const qa = new Map();
  const self = new Map();
  const addressed = new Map();
  const standalone = new Map();
  const stretchedRefs = [];

  function collect(map, name, index) {
    const key = normalized(name);
    if (!map.has(key)) map.set(key, { name: titleCaseToken(name), indexes: new Set() });
    else if (/^\p{Lu}/u.test(name) && !/^\p{Lu}/u.test(map.get(key).name)) map.get(key).name = name;
    map.get(key).indexes.add(index);
  }

  messages.forEach((m, i) => {
    if (typeof m?.text !== 'string') return;
    const isSelf = isOriginalSender(m.sender);
    const isOther = isOtherSender(m.sender);
    if (!isSelf && !isOther) return;

    // Meta system action notices still carry the user's name in some deactivated exports.
    if (isSelf) {
      const sysHit = m.text.match(SYSTEM_NOTICE_SELF_RE);
      if (sysHit && validName(sysHit[1], excluded, false, { allowShortCap: true })) {
        collect(sys, sysHit[1], i);
      }
    } else {
      const nickHit = m.text.match(SYSTEM_NOTICE_NICK_RE);
      if (nickHit && validName(nickHit[1], excluded, true, { allowShortCap: true })) {
        collect(sys, nickHit[1], i);
      }
    }

    if (m.isMediaOnly) return;

    if (isSelf) {
      for (const name of selfIntroNames(m.text, excluded)) collect(self, name, i);
      return;
    }

    // Q&A exchange: when "other" asks for the person's name, check next 1-3 replies from "original".
    if (NAME_QUESTION_RE.test(m.text)) {
      for (let j = i + 1; j <= Math.min(messages.length - 1, i + 3); j++) {
        const reply = messages[j];
        if (!reply || !isOriginalSender(reply.sender) || reply.isMediaOnly || typeof reply.text !== 'string') continue;
        const parsed = parseNameReply(reply.text, excluded);
        if (parsed) collect(qa, parsed, j);
        break;
      }
    }

    const addr = addressNames(m.text, excluded);
    for (const name of addr.direct.values()) collect(addressed, name, i);
    for (const name of addr.trailing.values()) collect(addressed, name, i);
    for (const name of addr.standalone.values()) collect(standalone, name, i);
    for (const ref of addr.rawTokens) stretchedRefs.push({ ...ref, index: i });
  });

  // Fold stretched affectionate spellings ("Riyaaa") into an already-discovered candidate ("riya").
  const knownKeys = new Set([...sys.keys(), ...qa.keys(), ...self.keys(), ...addressed.keys(), ...standalone.keys()]);
  for (const ref of stretchedRefs) {
    const baseKey = collapseStretchedCandidate(ref.raw, knownKeys);
    if (!baseKey) continue;
    const targetMap = ref.bucket === 'standalone' ? standalone : addressed;
    collect(targetMap, baseKey, ref.index);
  }

  // Export metadata: participant list first, thread title as fallback (highest confidence).
  const metadataNames = new Map();
  const titleNames = new Map();
  for (const thread of Array.isArray(threadMetadata) ? threadMetadata : []) {
    const names = [...new Set((thread?.participants || []).map(p => stripInvisible(typeof p === 'string' ? p : p?.name)).filter(Boolean))];
    if (names.length === 2 && names.some(n => normalized(n) === otherGroup.key)) {
      const candidate = names.find(n => normalized(n) !== otherGroup.key);
      if (validMetadataName(candidate, excluded)) {
        const clean = titleCaseToken(candidate);
        metadataNames.set(normalized(clean.split(/\s+/)[0]), clean);
      }
    }
    if (thread?.title && validMetadataName(thread.title, excluded)) {
      const clean = titleCaseToken(thread.title);
      titleNames.set(normalized(clean.split(/\s+/)[0]), clean);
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
  } else if (metadataNames.size === 0 && titleNames.size === 1) {
    key = [...titleNames.keys()][0];
    name = titleNames.get(key);
    reason = 'export thread title';
    evidenceCount = 1;
  } else if (self.size === 1 && qa.size === 0 && sys.size === 0 && addressed.size === 0 && standalone.size === 0) {
    key = [...self.keys()][0];
    name = self.get(key).name;
    reason = 'self-introduction';
    evidenceCount = self.get(key).indexes.size;
  } else {
    const allKeys = new Set([...sys.keys(), ...qa.keys(), ...self.keys(), ...addressed.keys(), ...standalone.keys()]);
    const combined = [...allKeys].map((k) => {
      const sysHit = sys.get(k);
      const qaHit = qa.get(k);
      const ownHit = self.get(k);
      const addrHit = addressed.get(k);
      const standHit = standalone.get(k);
      const sysCount = sysHit ? sysHit.indexes.size : 0;
      const qaCount = qaHit ? qaHit.indexes.size : 0;
      const ownCount = ownHit ? ownHit.indexes.size : 0;
      const addrCount = addrHit ? addrHit.indexes.size : 0;
      const standCount = standHit ? standHit.indexes.size : 0;
      const strongCount = sysCount + qaCount + ownCount;
      const score = sysCount * 5 + qaCount * 4 + ownCount * 3 + addrCount + standCount * 0.5;
      const pickName = sysHit?.name || qaHit?.name || ownHit?.name || addrHit?.name || standHit?.name;
      return { key: k, name: pickName, sysCount, qaCount, ownCount, addrCount, standCount, strongCount, score };
    });
    const ranked = combined.sort((a, b) => b.score - a.score || b.strongCount - a.strongCount || b.addrCount - a.addrCount);

    const pickReason = (row) => {
      if (row.sysCount) return 'Instagram system notice';
      if (row.qaCount) return 'name question reply';
      if (row.ownCount) return 'self-introduction';
      return 'repeated direct address';
    };

    if (ranked.length === 1) {
      const top = ranked[0];
      if (!top.strongCount && top.addrCount < 2 && top.standCount < 3) return unchanged;
      key = top.key;
      name = top.name;
      reason = pickReason(top);
      evidenceCount = top.sysCount || top.qaCount || top.ownCount || top.addrCount || top.standCount;
    } else if (ranked.length >= 2) {
      const [top, second] = ranked;
      const strongLead = (top.score >= 3 && top.score >= second.score * 2.5)
        || (top.score >= 8 && top.score >= second.score * 1.8)
        || (top.strongCount >= 1 && second.strongCount === 0 && second.addrCount <= 1);
      if (!strongLead) return unchanged;
      key = top.key;
      name = top.name;
      reason = pickReason(top);
      evidenceCount = top.sysCount || top.qaCount || top.ownCount || top.addrCount || top.standCount;
    } else {
      return unchanged;
    }
  }

  if (!name || normalized(name) === missingGroup.key || normalized(name) === otherGroup.key) return unchanged;
  return {
    messages: messages.map(m => isOriginalSender(m?.sender) ? { ...m, originalSender: m.sender, sender: name, nameRecoveryReason: reason } : m),
    suggestions: [{ original, name, reason, evidenceCount }]
  };
}
