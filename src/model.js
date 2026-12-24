// The rules of Fork: what is asked, and how answers become a landscape.
// Nothing here touches the page, so all of it can be tested in Node. The words themselves are in src/lang.

/** What each road is asked, in walking order. */
export const STOPS = ['gain', 'cost', 'back', 'days', 'months', 'years'];

const at = (road, id) => road?.[STOPS.indexOf(id)];
/** An answer is { v: 0..4, note } or, for "I don't know yet", { v: null, note }. */
export const isFog = a => !!a && a.v === null;
export const isKnown = a => !!a && a.v !== null;

/** Turns one road's answers into the numbers the landscape is drawn from, each 0..1. */
export function shapeOf(road) {
  const level = (id, unanswered, unknown) => {
    const a = at(road, id);
    return isKnown(a) ? a.v / 4 : a ? unknown : unanswered;
  };
  return {
    bloom: level('gain', 0.15, 0.15),
    stones: level('cost', 0, 0.1),
    steep: level('back', 0.2, 0.4),
    light: ['days', 'months', 'years'].map(id => level(id, 0.5, 0.35)),
    fog: STOPS.map((_, i) => (isFog(road?.[i]) ? 1 : 0)),
  };
}

export const fogStops = road => STOPS.map((_, i) => i).filter(i => isFog(road?.[i]));
export const isWalked = road => STOPS.every((_, i) => !!road?.[i]);

/** Which sentence in `paths` fits how a road feels over time. */
export function pathOf(road) {
  const [d, m, y] = ['days', 'months', 'years'].map(id => { const a = at(road, id); return isKnown(a) ? a.v : null; });
  if ([d, m, y].filter(v => v === null).length >= 2) return 'fogMost';
  if (y === null) return 'fogEnd';
  if (d === null) return 'fogStart';
  if (m === null) return 'fogMiddle';
  if (y > d) return d > 1 ? 'brighter' : y > 2 ? 'hardThenBright' : 'hardThenEases';
  if (y < d) return d < 3 ? 'darker' : y < 2 ? 'brightThenDark' : 'brightThenLevel';
  if (m < d) return 'dips';
  if (m > d) return 'peaks';
  return d > 2 ? 'bright' : d < 2 ? 'dark' : 'level';
}
/** A road in plain words. It describes and never recommends. */
export function describe(road, t) {
  const back = at(road, 'back'), slope = !isKnown(back) ? '' : back.v >= 3 ? t.slopes.steep : back.v <= 1 ? t.slopes.gentle : '';
  return [t.paths[pathOf(road)], slope].filter(Boolean).join(' ');
}

/** A fair flip: 0 or 1. */
export const flip = (random = () => crypto.getRandomValues(new Uint8Array(1))[0]) => random() & 1;

/** What the first reaction to the coin may be saying. */
export function reading(felt, coin, names, fogCount, t) {
  if (felt === 'relief') return t.coin.relief(names[coin]);
  if (felt === 'sink') return t.coin.sink(names[coin], names[1 - coin]);
  return fogCount ? t.coin.noneInFog : t.coin.none;
}

// Dates are plain local YYYY-MM-DD strings, so they compare as text and never shift with the time zone.
export const dayString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return dayString(new Date(y, m - 1 + n, Math.min(d, last)));
}
export const canOpen = (letter, today) => today >= letter.openAt;

/** Some things should never be put to a coin. English, Tamil and Sinhala, and the last two as typed in English letters. */
const CRISIS = [
  /\b(suicid\w*|kill(ing)? (my|him|her|them)sel(f|ves)|end(ing)? (my|it) (own )?(life|all)|want to die|(live or die|die or live)|self.?harm\w*|hurt(ing)? myself)\b/i,
  /தற்கொலை|உயிரை\s*(மாய்|விட|முடி|போக்)|உயிரோட(ு)?\s*இருக்க\s*(வேண்டா|விருப்பமில்லை|பிடிக்க)|(சாக|செத்து\S*)\s*(வேண்டும்|வேணும்|போறேன்|போகிறேன்|ஆசை)|சாகணும்|சாகலாம்|செத்திடலாம்|என்னைக்\s*காயப்படுத்த/,
  /සිය\s?දිවි|දිවි\s*(නසා|තොර)|ජීවිතේ?ය?\s*(නැති\s*කර|නසා|ඉවර\s*කර)|මැරෙන්න|මැරිලා\s*යන්න|මට\s*රිදව/,
  /\b(thar?kolai|tharkolai|saaganum|saga ?poren|siya ?divi|merenna|marenna|mærenna)\b/i,
];
export const needsPerson = words => CRISIS.some(c => c.test(words.normalize('NFC')));

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const oneOf = (v, list, other = null) => (list.includes(v) ? v : other);

export function cleanRoad(road) {
  return STOPS.map((_, i) => {
    const a = Array.isArray(road) ? road[i] : null;
    if (!a || typeof a !== 'object') return null;
    return { v: oneOf(a.v, [0, 1, 2, 3, 4]), note: text(a.note, 200) };
  });
}

/** Rebuilds a letter from storage or a link, keeping only what a letter may hold. Returns null if it isn't one. */
export function cleanLetter(o) {
  const day = /^\d{4}-\d\d-\d\d$/;
  if (!o || typeof o !== 'object' || !day.test(o.openAt) || !day.test(o.sealedAt)) return null;
  const a = text(o.a, 60), b = text(o.b, 60);
  if (!a || !b) return null;
  return {
    id: text(o.id, 40).replace(/[^\w-]/g, '') || `${o.sealedAt}-link`,
    q: text(o.q, 140), a, b,
    roads: [cleanRoad(o.roads?.[0]), cleanRoad(o.roads?.[1])],
    coin: oneOf(o.coin, [0, 1]), felt: oneOf(o.felt, ['relief', 'sink', 'none']), chose: oneOf(o.chose, [0, 1]),
    text: text(o.text, 4000), sealedAt: o.sealedAt, openAt: o.openAt,
    outcome: oneOf(o.outcome, ['better', 'same', 'worse']),
  };
}

/** A whole letter packed into link-safe text. It is packed, not encrypted. */
export function pack(letter) {
  let bin = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(letter))) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unpack(s) {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return cleanLetter(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))));
  } catch { return null; }
}

/** An all-day calendar reminder. Long lines are folded at 75 bytes, as the format requires. */
export function calendarFile(letter, link, title, now = new Date()) {
  const fold = line => {
    const out = []; let cur = '', size = 0;
    for (const ch of line) {
      const n = new TextEncoder().encode(ch).length;
      if (size + n > 74) { out.push(cur); cur = ' '; size = 1; }
      cur += ch; size += n;
    }
    return [...out, cur].join('\r\n');
  };
  const day = letter.openAt.replace(/-/g, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fork//EN', 'BEGIN:VEVENT', `UID:${letter.id}@fork`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${day}`,
    `SUMMARY:${title}`, `DESCRIPTION:${link}`, `URL:${link}`, 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
