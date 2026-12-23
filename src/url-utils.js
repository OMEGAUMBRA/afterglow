// Zero-dependency URL stripping helpers shared across parser, psych-engine, reader, and daily-scenes.
export const URL_RE = /(?:https?:\/\/|www\.)\S+|\b(?:youtu\.be|youtube\.com|instagram\.com|instagr\.am|open\.spotify\.com|spotify\.com|tiktok\.com|twitter\.com|x\.com|reddit\.com|pinterest\.com|facebook\.com|fb\.watch|bit\.ly|tinyurl\.com|t\.me|wa\.me|drive\.google\.com|docs\.google\.com|maps\.google\.com|goo\.gl)\/\S*/gi;

export const stripUrls = (s) => String(s || '').replace(URL_RE, ' ').replace(/\s+/g, ' ').trim();

export const isLinkOnlyText = (s) => {
  const raw = String(s || '').trim();
  if (!raw) return false;
  URL_RE.lastIndex = 0;
  if (!URL_RE.test(raw)) return false;
  URL_RE.lastIndex = 0;
  const without = stripUrls(raw);
  return without.length < 4 || /^(?:check(?:\s+this(?:\s+out)?)?|watch(?:\s+this)?|look(?:\s+at\s+this)?|see\s+this|dekh(?:o)?|ye\s+dekh(?:o)?|send|sent|link|reel|video|post)[!.?]*$/i.test(without);
};
