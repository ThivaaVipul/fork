// The rules of Fork: what is asked, and how answers become a landscape.
// Nothing here touches the page, so all of it can be tested in Node.

export const STOPS = [
  { id: 'gain', sign: 'Gains', ask: 'What does this road give you?', scale: 'How much does that matter to you?',
    hint: 'New friends, more money, quiet mornings', levels: ['Hardly', 'A bit', 'Quite a bit', 'A lot', 'Hugely'], land: 'The more it matters, the more trees grow.', row: 'It gives you' },
  { id: 'cost', sign: 'Costs', ask: 'What do you leave behind?', scale: 'How heavy is that?',
    hint: 'Being near family, a steady routine', levels: ['Hardly', 'A bit', 'Quite a bit', 'A lot', 'Hugely'], land: 'The heavier it is, the more rocks lie along the road.', row: 'You leave behind' },
  { id: 'back', sign: 'Way back', ask: 'If it goes wrong, can you turn back?', scale: 'Turning back would be',
    hint: 'What would it take?', levels: ['Easy', 'Doable', 'Tricky', 'Hard', 'Never'], land: 'The harder it is to undo, the steeper the road.', row: 'Turning back' },
  { id: 'days', sign: '10 days', ask: 'You are ten days down this road.', scale: 'How does it feel?',
    hint: 'What does an ordinary day look like?', levels: ['Awful', 'Hard', 'Okay', 'Good', 'Great'], land: 'Drag the sun in the sky, or use the slider.', row: 'In 10 days' },
  { id: 'months', sign: '10 months', ask: 'Ten months have gone by.', scale: 'How does it feel now?',
    hint: 'What has changed?', levels: ['Awful', 'Hard', 'Okay', 'Good', 'Great'], land: 'Drag the sun in the sky, or use the slider.', row: 'In 10 months' },
  { id: 'years', sign: '10 years', ask: 'You look back from ten years on.', scale: 'How do you feel about it?',
    hint: 'What are you glad about? What do you miss?', levels: ['Awful', 'Hard', 'Okay', 'Good', 'Great'], land: 'Drag the sun in the sky, or use the slider.', row: 'In 10 years' },
];

const at = (road, id) => road?.[STOPS.findIndex(s => s.id === id)];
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

/** One plain sentence about a road. It describes and never recommends. */
export function describe(road) {
  const [d, m, y] = ['days', 'months', 'years'].map(id => { const a = at(road, id); return isKnown(a) ? a.v : null; });
  const lost = [d, m, y].filter(v => v === null).length;
  let s;
  if (lost >= 2) s = 'Mostly fog. You can’t see yet how this one feels';
  else if (y === null) s = 'The far end is hidden in fog';
  else if (d === null) s = 'The first stretch is hidden in fog';
  else if (m === null) s = 'The middle is hidden in fog';
  else if (y > d) s = d > 1 ? 'It gets brighter as it goes' : y > 2 ? 'Hard at the start, bright later' : 'Hard at the start, then it eases';
  else if (y < d) s = d < 3 ? 'It gets darker as it goes' : y < 2 ? 'Bright at first, then it darkens' : 'Bright at first, then it levels off';
  else if (m < d) s = 'It dips in the middle, then comes back';
  else if (m > d) s = 'The best part is in the middle';
  else s = d > 2 ? 'Bright the whole way' : d < 2 ? 'Dark the whole way' : 'Level and grey the whole way';
  const back = at(road, 'back');
  if (isKnown(back) && back.v >= 3) s += '. It’s steep, so turning back is hard';
  else if (isKnown(back) && back.v <= 1) s += '. It’s gentle, so you could turn back';
  return s + '.';
}

/** A fair flip: 0 or 1. */
export const flip = (random = () => crypto.getRandomValues(new Uint8Array(1))[0]) => random() & 1;

/** What the first reaction to the coin may be saying. */
export function reading(felt, coin, names, fogCount = 0) {
  if (felt === 'relief') return `The coin said “${names[coin]}” and you were relieved. Part of you may have been hoping for it.`;
  if (felt === 'sink') return `The coin said “${names[coin]}” and your heart sank. Part of you may want “${names[1 - coin]}”.`;
  return fogCount
    ? 'You felt nothing much. There’s still fog on your roads, so you may need to find something out before you choose.'
    : 'You felt nothing much. Maybe both roads are fine, and picking one matters more than which.';
}

// Dates are plain local YYYY-MM-DD strings, so they compare as text and never shift with the time zone.
export const dayString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return dayString(new Date(y, m - 1 + n, Math.min(d, last)));
}
export const canOpen = (letter, today) => today >= letter.openAt;

/** Some things should never be put to a coin. */
export const needsPerson = text =>
  /\b(suicid\w*|kill(ing)? (my|him|her|them)sel(f|ves)|end(ing)? (my|it) (own )?(life|all)|want to die|(live or die|die or live)|self.?harm\w*|hurt(ing)? myself)\b/i.test(text);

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
export function calendarFile(letter, link, now = new Date()) {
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
    'SUMMARY:Open your letter from Fork', `DESCRIPTION:${link}`, `URL:${link}`, 'END:VEVENT', 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
