import * as M from './model.js';
import { drawFork, drawWalk, stopX, SIDES, SUN, touch } from './scene.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), canvas = $('#land'), g = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const framed = self !== top; // shown inside another page: no downloads and no usable address to share
const today = () => M.dayString(new Date());
const niceDate = d => new Date(+d.slice(0, 4), d.slice(5, 7) - 1, +d.slice(8)).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

// ---------------------------------------------------------------- saving (only ever in this browser)
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
};
let letters = (Array.isArray(store.get('fork.letters')) ? store.get('fork.letters') : []).map(M.cleanLetter).filter(Boolean);
const saveLetters = () => store.set('fork.letters', letters);

const fresh = () => ({ screen: 'home', q: '', a: '', b: '', roads: [[], []], r: 0, i: 0, fix: false, coin: null, felt: null, chose: null, text: '', months: 6, id: null });
let S = fresh();
const SCREENS = ['home', 'walk', 'between', 'roads', 'coin', 'choose', 'letter'];
function restore(d) {
  if (!d || typeof d !== 'object' || !SCREENS.includes(d.screen)) return;
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), pick = (v, l, o) => (l.includes(v) ? v : o);
  const roads = [0, 1].map(r => M.STOPS.map((_, i) => { const a = d.roads?.[r]?.[i]; return a ? M.cleanRoad(d.roads[r])[i] : undefined; }));
  S = { screen: d.screen, q: str(d.q, 140), a: str(d.a, 60), b: str(d.b, 60), roads, r: pick(d.r, [0, 1], 0), i: pick(d.i, [0, 1, 2, 3, 4, 5], 0), fix: !!d.fix,
    coin: pick(d.coin, [0, 1], null), felt: pick(d.felt, ['relief', 'sink', 'none'], null), chose: pick(d.chose, [0, 1], null), text: str(d.text, 4000), months: pick(d.months, [1, 6, 12], 6), id: str(d.id, 40) || null };
  if (S.screen !== 'home' && S.screen !== 'letter' && !(S.a && S.b)) S.screen = 'home';
  if (['roads', 'coin', 'choose'].includes(S.screen) && !S.roads.every(M.isWalked)) S.screen = 'home';
  if (S.screen === 'letter' && !letters.some(l => l.id === S.id)) S = fresh();
}
const keep = () => { store.set('fork.draft', S); };

const names = () => [S.a, S.b];
const question = o => o.q || `${o.a} or ${o.b}?`;

const MOOD = [['#4a4066', '#8b7690'], ['#6f6592', '#c5a0a5'], ['#8f8cc4', '#f7c9b4'], ['#5a98d6', '#fbd9ab'], ['#2c9ee0', '#ffe3a1']];
const FEEL = ['days', 'months', 'years'];
/** The object you drag along the slider. `v` runs 0..4 and need not be whole. */
function knob(kind, v) {
  const k = 0.62 + v * 0.095, at = d => `<g transform="translate(32 ${kind === 'gain' || kind === 'cost' ? 52 : 32}) scale(${k})">${d}</g>`;
  const art = {
    gain: () => at('<path fill="#2b1a3f" d="M-3-20h6V0h-6z"/><circle cx="-10" cy="-24" r="12" fill="#1c7f7c"/><circle cx="10" cy="-25" r="12" fill="#1c7f7c"/><circle cx="1" cy="-37" r="13" fill="#35b58a"/><circle cx="8" cy="-27" r="10" fill="#35b58a"/>'),
    cost: () => at('<path fill="#6d5f80" d="M-22 0l4-19 13-12 16 4 11 13 1 14z"/><path fill="#a893b8" d="M-5-31l16 4 11 13 1 14H4L0-15z"/>'),
    back: () => `<g transform="translate(32 32) rotate(${-v * 9})"><path fill="none" stroke="#2b1a3f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M12 13h-16a10 10 0 010-20h16M4-15l9 8-9 8" transform="scale(-1 1) translate(-3 -2)"/></g>`,
  }[kind] ?? (() => at(`<circle r="17" fill="${['#8b7690', '#c5a0a5', '#f3b46b', '#ffb81c', '#ffb81c'][Math.round(v)]}"/>${v > 1.5 ? [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path stroke="#ffb81c" stroke-width="5" stroke-linecap="round" d="M0-23v-${2 + (v - 1.5) * 2.4}" transform="rotate(${a})"/>`).join('') : ''}`));
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${art()}</svg>`;
}
/** How a road feels over time, drawn as the sun's height across a changing sky. */
function sunPath(road, name) {
  const v = [3, 4, 5].map(i => road[i]?.v ?? null), X = [50, 160, 270], y = a => 92 - a * 17, id = `p${name}`;
  const cols = v.map(a => (a === null ? ['#8d809c', '#cfc5da'] : MOOD[a]));
  const seg = [0, 1].filter(i => v[i] !== null && v[i + 1] !== null).map(i => `<path d="M${X[i]} ${y(v[i])}C${X[i] + 55} ${y(v[i])} ${X[i] + 55} ${y(v[i + 1])} ${X[i + 1]} ${y(v[i + 1])}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="1 8" stroke-linecap="round"/>`).join('');
  const label = i => (v[i] === null ? 'Fog' : M.STOPS[i + 3].levels[v[i]]);
  return `<svg class="sunpath" viewBox="0 0 320 128" role="img" aria-label="${[0, 1, 2].map(i => `${M.STOPS[i + 3].sign}: ${label(i)}`).join(', ')}"><defs>${[0, 1].map(k => `<linearGradient id="${id}${k}">${cols.map((c, i) => `<stop offset="${[0.12, 0.5, 0.88][i]}" stop-color="${c[k]}"/>`).join('')}</linearGradient>`).join('')}<linearGradient id="${id}m" x2="0" y2="1"><stop offset=".1" stop-color="#fff" stop-opacity="0"/><stop offset=".95" stop-color="#fff"/></linearGradient><mask id="${id}k"><path fill="url(#${id}m)" d="M0 0h320v128H0z"/></mask></defs>
    <path fill="url(#${id}0)" d="M0 0h320v128H0z"/><path fill="url(#${id}1)" mask="url(#${id}k)" d="M0 0h320v128H0z"/>${seg}
    ${v.map((a, i) => (a === null ? `<g fill="#fff" opacity=".85"><ellipse cx="${X[i]}" cy="56" rx="38" ry="9"/><ellipse cx="${X[i] - 14}" cy="68" rx="32" ry="8"/><ellipse cx="${X[i] + 16}" cy="46" rx="26" ry="7"/></g>` : `<circle cx="${X[i]}" cy="${y(a)}" r="22" fill="#fff6cf" opacity="${0.1 + a * 0.06}"/><circle cx="${X[i]}" cy="${y(a)}" r="13" fill="#fff6cf" opacity="${0.55 + a * 0.11}"/>`)).join('')}
    <path fill="#2b1a3f" d="M-2 101q81-9 162-2t162-3v36H-2z"/><g fill="#fff" font-size="14" font-weight="700" text-anchor="middle">${X.map((x, i) => `<text x="${x}" y="119">${M.STOPS[i + 3].sign}</text>`).join('')}</g></svg>`;
}
const envelope = (side, cls) => `<div class="env ${cls}" style="--c:${colour(side)}" aria-hidden="true"><i class="inside"></i><i class="sheet"></i><i class="front"></i><i class="flap"></i><i class="seal"></i></div>`;

// ---------------------------------------------------------------- screens
const EXAMPLES = [
  ['Should I change jobs?', 'Stay in this job', 'Take the new one'],
  ['Where should I live?', 'Stay close to home', 'Move abroad'],
  ['What comes after school?', 'Go to university', 'Start working'],
];
const colour = i => ['var(--coral)', 'var(--marigold)'][i];

const board = (name, r, tag = 'h2') => `<${tag} class="board ${r ? 'right' : 'left'}" style="--c:${colour(r)}"><span>${esc(name)}</span></${tag}>`;
const roadColumns = (o, clear) => `<div class="roads">${[o.a, o.b].map((n, r) => {
  const road = o.roads[r];
  const facts = M.STOPS.map((st, i) => {
    const a = road[i], level = a && a.v !== null ? st.levels[a.v] : null, note = a?.note ? esc(a.note) : '';
    if (i > 2 && level && !note) return ''; // the sun's path already shows it
    const body = i < 2 && level ? `${note || 'You didn’t write it down.'}<br><i>${i ? 'Weighs' : 'Matters'} ${level.toLowerCase()}.</i>` : [i > 2 && note ? '' : level, note].filter(Boolean).join('. ');
    const fog = level ? '' : clear ? `<button class="plain clear" data-act="clear" data-r="${r}" data-i="${i}">Clear this fog</button>` : '<i>In fog</i>';
    return `<div class="fact"><b>${st.row}</b>${body}${body && fog ? '<br>' : ''}${fog}</div>`;
  }).join('');
  return `<section>${board(n, r)}<p class="say">${M.describe(road)}</p>${sunPath(road, r)}${facts}</section>`;
}).join('')}</div>`;

const fogCount = () => S.roads.reduce((n, r) => n + M.fogStops(r).length, 0);
const PAGES = {
  home: () => `<form class="page" id="start" novalidate>
      <div class="post">
        <label class="board left" style="--c:var(--coral)"><span class="vh">One road</span><input type="text" id="a" maxlength="60" autocomplete="off" enterkeyhint="next" value="${esc(S.a)}" placeholder="Stay here"></label>
        <label class="board right" style="--c:var(--marigold)"><span class="vh">The other road</span><input type="text" id="b" maxlength="60" autocomplete="off" enterkeyhint="go" value="${esc(S.b)}" placeholder="Move abroad"></label>
      </div>
      <div class="ground mid"><h1 tabindex="-1">Walk both roads before you choose one</h1>
      <p>Write your two options on the signs. Your answers become the land you walk through.</p>
      <p class="error" id="err" role="alert"></p>
      <div class="row"><button class="go"><span>Start walking</span></button></div>
      <p class="tries">Or try ${EXAMPLES.map((e, i) => `<button type="button" class="plain" data-act="example" data-i="${i}">${['a new job', 'moving away', 'after school'][i]}</button>`).join(' ')}</p>
      <p class="small">Fork never tells you what to do, and what you write stays in this browser.</p>
      ${letters.length ? `<section class="letters"><h2>Your letters</h2><ul>${letters.map(l => `<li><button class="letter" data-act="letter" data-id="${esc(l.id)}">${envelope(l.chose ?? 0, 'closed')}<b>${esc(question(l))}</b><span>${M.canOpen(l, today()) ? 'Ready to open' : `Sealed until ${niceDate(l.openAt)}`}</span></button></li>`).join('')}</ul></section>` : ''}
      </div></form>`,

  walk: () => {
    const st = M.STOPS[S.i], a = S.roads[S.r][S.i], v = a?.v ?? null;
    return `<form class="page" id="stop"><div class="ground"><h1 tabindex="-1">${st.ask}</h1>
      <p id="landhint">${st.land}</p>
      <div class="ask"><span id="scale">${st.scale}</span> <output id="level" for="dial"></output></div>
      <div class="dial" id="dialbox"><div class="lane"></div><div class="knob"></div><input type="range" id="dial" min="0" max="100" step="1" value="${v === null ? 50 : v * 25}" aria-labelledby="scale" aria-describedby="landhint"></div>
      <div class="ticks">${st.levels.map((l, k) => `<button type="button" tabindex="-1" data-act="tick" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="extra"><button type="button" class="unsure" id="fog" data-act="fog" aria-pressed="false">I don’t know yet</button>
      <label class="note"><span class="vh">In a few words, if you like</span><input type="text" id="note" maxlength="200" autocomplete="off" value="${esc(a?.note ?? '')}" placeholder="${st.hint}"></label></div>
      <div class="row"><button class="go" id="next" ${a ? '' : 'disabled'}><span>${S.fix ? 'Back to both roads' : S.i === 5 ? 'Reach the end' : 'Keep walking'}</span></button>${S.fix ? '' : '<button type="button" class="plain" data-act="back">Go back a step</button>'}</div></div></form>`;
  },

  between: () => `<div class="page"><div class="ground mid"><h1 tabindex="-1">You’re back where the road splits</h1>
      <p>You’ve walked “${esc(S.a)}”. ${M.describe(S.roads[0])}</p><p>Now walk the other road as if you had already chosen it.</p>
      <div class="row"><button class="go" data-act="second"><span>Walk “${esc(S.b)}”</span></button><button class="plain" data-act="back">Go back a step</button></div></div></div>`,

  roads: () => {
    const fog = fogCount();
    return `<div class="page"><div class="ground long"><h1 tabindex="-1">Here are both your roads</h1>
      <p class="lead">${fog ? `${fog === 1 ? 'One part is' : `${fog} parts are`} still in fog. ${fog === 1 ? 'That’s the thing' : 'Those are the things'} worth finding out.` : 'There’s no fog left. You can see both roads clearly.'}</p>
      ${roadColumns(S, true)}
      <div class="row"><button class="go" data-act="coin"><span>Test it with a coin</span></button><button class="plain" data-act="choose">Skip the coin</button><button class="plain" data-act="rewalk">Walk them again</button></div></div></div>`;
  },

  coin: () => {
    const before = S.coin === null;
    return `<div class="page">${before ? `<button class="pocket" data-act="flip" id="toss" aria-label="Flip the coin">${coinArt()}</button>` : `<div class="pocket">${coinArt()}</div>`}<div class="ground mid">${before ? `<h1 tabindex="-1">Let the coin choose for a second</h1>
      <p>You don’t have to obey it. Just notice what you feel the moment it lands. You get one flip.</p>
      <div class="row"><button class="go" data-act="flip"><span>Flip the coin</span></button><button class="plain" data-act="toroads">Back to both roads</button></div>`
      : `<h1 tabindex="-1">The coin says “${esc(names()[S.coin])}”</h1>
      <p class="lead">${S.felt ? esc(M.reading(S.felt, S.coin, names(), fogCount())) : 'What did you feel first?'}</p>
      ${S.felt ? '<div class="row"><button class="go" data-act="choose"><span>Choose my road</span></button><button class="plain" data-act="toroads">Back to both roads</button></div>'
        : `<div class="picks">${[['relief', 'Relieved'], ['sink', 'My heart sank'], ['none', 'Nothing much']].map(([k, t]) => `<button class="pick" data-act="felt" data-k="${k}">${t}</button>`).join('')}</div>`}`}</div></div>`;
  },

  choose: () => `<form class="page" id="seal"><div class="ground mid"><h1 tabindex="-1">Which road are you taking?</h1>
      <div class="choice">${names().map((n, i) => `<button type="button" class="board ${i ? 'right' : 'left'}" style="--c:${colour(i)}" aria-pressed="${S.chose === i}" data-act="pick" data-i="${i}"><span>${esc(n)}</span></button>`).join('')}</div>
      <label class="paperbox">A letter to the you who has walked it<textarea id="text" maxlength="4000" placeholder="I chose this because… I’m worried about… I hope that by now…">${esc(S.text)}</textarea></label>
      <fieldset class="when"><legend>Open it in</legend>${[[1, '1 month'], [6, '6 months'], [12, '1 year']].map(([m, t]) => `<button type="button" class="pick" aria-pressed="${S.months === m}" data-act="months" data-m="${m}">${t}</button>`).join('')}</fieldset>
      <p class="error" id="err" role="alert"></p>
      <div class="row"><button class="go"><span>Seal the letter</span></button><button type="button" class="plain" data-act="toroads">Not ready yet</button></div></div></form>`,

  letter: () => {
    const l = letters.find(x => x.id === S.id), took = l.chose === null ? '' : `You took “${esc([l.a, l.b][l.chose])}”. `;
    if (!M.canOpen(l, today())) return `<div class="page">${envelope(l.chose ?? 0, justSealed ? 'big sealing' : 'big closed')}<div class="ground mid"><h1 tabindex="-1">Your letter is sealed until ${niceDate(l.openAt)}</h1>
      <p class="lead">${took}Your letter is stored in this browser, and some browsers clear old data. ${framed ? 'Copy its text and keep it somewhere safe.' : 'Keep its link somewhere safe, and it will open on any device.'}</p>
      <div class="row">${framed ? '<button class="go" data-act="copytext"><span>Copy the letter</span></button>' : '<button class="go" data-act="copylink"><span>Copy the letter’s link</span></button><button class="plain" data-act="calendar">Add a calendar reminder</button>'}<button class="plain" data-act="gohome">Done</button></div>
      <p class="small" id="said" role="status"></p>${removeRow()}</div></div>`;
    const o = l.outcome;
    return `<div class="page"><div class="ground long"><h1 tabindex="-1">A letter from ${niceDate(l.sealedAt)}</h1>
      <p class="lead">${esc(question(l))} ${took}</p>
      <p class="paper">${l.text ? esc(l.text) : 'You didn’t write anything, but these are the roads you saw that day.'}</p>
      <h2>How did it turn out?</h2>
      <div class="picks">${[['better', 'Better than I expected'], ['same', 'About as I expected'], ['worse', 'Harder than I expected']].map(([k, t]) => `<button class="pick" aria-pressed="${o === k}" data-act="outcome" data-k="${k}">${t}</button>`).join('')}</div>
      ${o ? `<p class="lead">${{ better: 'Remember this next time a road looks darker than it is.', same: 'You knew yourself well. You can trust that next time.', worse: 'You chose with what you could see that day. That’s all anyone can do.' }[o]}</p>` : ''}
      ${roadColumns(l, false)}<div class="row"><button class="go" data-act="gohome"><span>Done</span></button></div>${removeRow()}</div></div>`;
  },
};
let removing = false;
const removeRow = () => `<div class="row bin">${removing ? '<span>Delete this letter for good?</span><button class="plain" data-act="remove">Yes, delete it</button><button class="plain" data-act="keepit">Keep it</button>' : '<button class="plain small" data-act="askremove">Delete this letter</button>'}</div>`;
const coinArt = () => {
  const face = i => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="51" r="48" fill="#c98a0c"/><circle cx="50" cy="48" r="47" fill="#ffd35c"/><circle cx="50" cy="48" r="39" fill="#2b1a3f"/><path d="M50 74V28" stroke="#ffd35c" stroke-width="5" stroke-linecap="round"/><path transform="${i ? '' : 'translate(100) scale(-1 1)'}" fill="${SIDES[i]}" d="M33 36h34l11 10-11 10H33z"/></svg>`;
  return `<span class="coin" id="coin">${S.coin ? face(1) + face(0) : face(0) + face(1)}</span>`;
};
const helpPage = () => `<div class="page"><div class="ground mid"><h1 tabindex="-1">This isn’t one for a coin</h1>
  <p class="lead">If you’re thinking about ending your life or hurting yourself, please talk to a person now. In Sri Lanka, call 1926, the National Mental Health Helpline. Anywhere else, <a href="https://findahelpline.com">findahelpline.com</a> lists free lines by country. If you’re in danger right now, call your emergency number.</p>
  <div class="row"><button class="go" data-act="gohome"><span>Back to the start</span></button></div></div></div>`;

// ---------------------------------------------------------------- the picture behind it all
const DEMO = [
  [{ v: 1 }, { v: 1 }, { v: 0 }, { v: 3 }, { v: 2 }, { v: 1 }],
  [{ v: 4 }, { v: 2 }, { v: 3 }, { v: 1 }, { v: 3 }, { v: 4 }],
];
const flat = p => [p.bloom, p.stones, p.steep, ...p.light, ...p.fog];
const shaped = a => ({ bloom: a[0], stones: a[1], steep: a[2], light: a.slice(3, 6), fog: a.slice(6) });
const now = { shapes: null, x: 0, light: 0.5, floor: 0, split: 0.5, grow: 0, face: 1, grab: 0, hop: 0, hopV: 0, swing: [0, 0], swingV: [0, 0] };
let skip = false, dpr = 1, W = 0, H = 0, last = 0, stale = true, lean = null, live = null, justSealed = false;
const mouse = { x: 0, y: 0, on: 0, seen: false };

const isWalk = () => S.screen === 'walk';
function targets() {
  if (S.screen === 'home') return DEMO.map(M.shapeOf);
  if (S.screen === 'letter') return letters.find(l => l.id === S.id).roads.map(M.shapeOf);
  return S.roads.map((road, r) => {
    if (live === null || r !== S.r || !isWalk()) return M.shapeOf(road);
    const copy = [...road]; copy[S.i] = { v: live, note: '' }; return M.shapeOf(copy); // follow the finger, not just the five answers
  });
}
const signNames = () => {
  if (S.screen === 'letter') { const l = letters.find(x => x.id === S.id); return [l.a, l.b]; }
  return [S.a.trim() || 'Stay here', S.b.trim() || 'Move abroad'];
};
function lightHere(p) {
  // Plain daylight until the traveller reaches 10 days, then the light of each stop in turn.
  const at = [0.55, 0.55, 0.55, ...p.light], f = Math.min(5, Math.max(0, (now.x - stopX(0)) / 620)), i = Math.floor(f);
  return at[i] + ((at[i + 1] ?? at[i]) - at[i]) * Math.max(0, (f - i - 0.45) / 0.55);
}
function measure() {
  const r = canvas.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height);
  dpr = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== W * dpr || canvas.height !== H * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
  stale = true;
}
const floorAim = () => Math.max(150, Math.min(H, view.querySelector('.ground')?.offsetTop ?? H * 0.6));
/** Which road the picture leans towards: the one being named, chosen or pointed at. */
function leanAim() {
  if (S.screen === 'choose') return S.chose === null ? 0.5 : S.chose ? 0.2 : 0.8;
  if (S.screen === 'coin' && S.coin !== null) return S.coin ? 0.32 : 0.68;
  if (S.screen === 'letter') { const c = current()?.chose; return c === null || c === undefined ? 0.5 : c ? 0.34 : 0.66; }
  if (S.screen === 'between') return 0.36;
  if (lean !== null) return lean ? 0.36 : 0.64;
  return mouse.on && mouse.seen && mouse.y < now.floor ? 0.5 - Math.max(-0.1, Math.min(0.1, (mouse.x / W - 0.5) * 0.3)) : 0.5;
}
const near = (a, b, dt, rate) => { const n = a + (b - a) * (1 - Math.exp(-dt * rate)); return Math.abs(n - b) < 0.0015 ? b : n; };

const spring = (x, v, to, dt, k, c) => { v += ((to - x) * k - v * c) * dt; return [x + v * dt, v]; };
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.12, (t - last) / 1000 || 0), quick = calm.matches;
  if (!W || scrollY > H) { last = t; return; }
  last = t;
  const goal = targets().map(flat), rate = live !== null ? 12 : 3.6;
  now.shapes ??= goal;
  let moving = stale;
  const ease = (k, to, r) => { const n = quick ? to : near(now[k], to, dt, r); if (n !== now[k]) { now[k] = n; moving = true; } };
  now.shapes = now.shapes.map((p, r) => p.map((v, k) => { const n = quick ? goal[r][k] : near(v, goal[r][k], dt, rate); if (n !== v) moving = true; return n; }));
  if (!now.floor) now.floor = floorAim();
  ease('floor', floorAim(), 7); ease('split', leanAim(), 5); ease('grow', 1, 1.7);
  const feel = isWalk() && FEEL.includes(M.STOPS[S.i].id), atStop = Math.abs(now.x - stopX(S.i)) < 60;
  ease('grab', feel && atStop && !help ? 1 : 0, 5);
  if (!quick) {
    touch.time += dt; touch.gust *= Math.exp(-dt * 2.2);
    for (const k of ['x', 'y']) touch[k] = near(touch[k], mouse[k], dt, 14);
    touch.on = near(touch.on, mouse.on, dt, 6);
    if (now.hop > 0 || now.hopV > 0) { now.hopV -= 9 * dt; now.hop = Math.max(0, now.hop + now.hopV * dt); if (!now.hop) now.hopV = 0; }
    now.swing.forEach((x, i) => { [now.swing[i], now.swingV[i]] = spring(x, now.swingV[i], 0, Math.min(dt, 0.03), 130, 5); });
  }
  let step = 0;
  if (isWalk()) {
    const gap = stopX(S.i) - now.x;
    step = quick ? gap : Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.min(330, 70 + Math.abs(gap) * 2.4));
    now.x += step;
  }
  // Two whole worlds are costly to paint, so when only the clouds drift, every other frame is enough.
  if (!isWalk() && !moving && !now.hop && Math.abs(touch.gust) < 0.01 && Math.abs(now.swingV[0]) + Math.abs(now.swingV[1]) < 0.01 && (skip = !skip)) return;
  if (quick && !moving && !step) return; // nothing drifts for people who asked for less motion
  stale = false;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  let at;
  if (isWalk() && !help) {
    const p = shaped(now.shapes[S.r]); now.light = lightHere(p);
    at = drawWalk(g, W, H, now.floor, p, { x: now.x, light: now.light, time: touch.time, moving: Math.abs(step) > 0.4 && !quick, color: SIDES[S.r], signs: M.STOPS.map(s => s.sign), grab: now.grab, hop: now.hop });
  } else {
    const aim = leanAim(); if (Math.abs(aim - 0.5) > 0.02) now.face = aim < 0.5 ? 1 : -1;
    at = drawFork(g, W, H, now.floor, now.shapes.map(shaped), S.screen === 'home' || help || view.querySelector('.big') ? null : signNames(), { stand: middle(), dpr, split: now.split, grow: now.grow, face: now.face, hop: now.hop, swing: now.swing });
  }
  place(pet, at.dog, 56 * Math.max(0.8, at.dog.s)); 
  sunGrip.hidden = !(at.sun && feel && atStop); if (at.sun) place(sunGrip, at.sun, at.sun.r * 3.4);
}
/** Half the width of what stands at the split, when there is no room to stand beside it. */
const middle = () => { const m = view.querySelector('.pocket, .big') ?? (W >= 700 ? view.querySelector('.post') : null); return m ? m.offsetWidth / 2 : 0; };
const pet = $('#pet'), sunGrip = $('#sun');
const place = (el, p, size) => { el.style.cssText = `width:${size}px;height:${size}px;transform:translate(${Math.round(p.x - size / 2)}px,${Math.round(p.y - size / 2)}px)`; };

// ---------------------------------------------------------------- moving between screens
let help = false, flipping = false;
function render({ focus = true, top: toTop = true, dir = 0 } = {}) {
  live = null; lean = null;
  view.innerHTML = help ? helpPage() : PAGES[S.screen](); justSealed = false;
  if (dir) { view.style.setProperty('--from', `${dir * 40}px`); view.querySelector('.ground').classList.add('arrive'); }
  if (isWalk() && !help) showDial();
  const where = isWalk() && !help; $('#where').hidden = !where;
  if (where) { $('#where').className = `board ${S.r ? 'right' : 'left'}`; $('#where').style.setProperty('--c', colour(S.r)); $('#where').innerHTML = `<span>${esc(names()[S.r])}</span>`; }
  document.body.dataset.screen = help ? 'help' : S.screen;
  document.title = isWalk() ? `${names()[S.r]} · Fork` : 'Fork';
  const [a, b] = signNames();
  canvas.setAttribute('aria-label', isWalk() ? `A traveller and a dog walking the road “${names()[S.r]}”` : `A road that splits in two: “${a}” to the left and “${b}” to the right`);
  if (toTop) scrollTo(0, 0);
  if (focus) $('h1')?.focus({ preventScroll: true });
  stale = true; keep();
}
function go(screen, change = {}) {
  const wasWalk = isWalk(), r = S.r, i = S.i, was = S.screen;
  Object.assign(S, change, { screen }); help = removing = false;
  if (isWalk() && (!wasWalk || r !== S.r)) now.x = stopX(S.i) - (S.fix ? 260 : 380);
  const order = SCREENS.indexOf(screen) - SCREENS.indexOf(was);
  render({ dir: screen === was && !isWalk() ? 0 : (order || S.i - i || 1) > 0 ? 1 : -1 });
}

// ---------------------------------------------------------------- the slider and the sun, which are one control
const answer = () => S.roads[S.r][S.i];
function showDial(value) {
  const st = M.STOPS[S.i], a = answer(), v = value ?? (a?.v ?? 2), box = $('#dialbox'), dial = $('#dial'), fog = a?.v === null, blank = !a && value === undefined;
  if (!box) return;
  box.style.setProperty('--p', v / 4); box.style.setProperty('--tilt', st.id === 'back' && !blank && !fog ? `${-v * 0.9}deg` : '0deg');
  box.className = `dial ${blank ? 'blank' : ''} ${fog && value === undefined ? 'fogged' : ''}`;
  $('.knob').innerHTML = knob(st.id, v);
  const word = blank ? '' : fog && value === undefined ? 'Fog' : st.levels[Math.round(v)], out = $('#level');
  if (out.textContent !== word) { out.textContent = word; if (word && !calm.matches) out.animate([{ transform: 'translateY(.25em) scale(.9)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.9,.5,1)' }); }
  if (value === undefined) dial.value = v * 25;
  dial.setAttribute('aria-valuetext', word || 'Not answered yet');
  view.querySelectorAll('.ticks button').forEach((b, k) => b.classList.toggle('on', !blank && word === st.levels[k]));
  $('#fog').setAttribute('aria-pressed', fog && value === undefined); $('#next').disabled = blank && !a;
}
function setAnswer(v) {
  live = null; S.roads[S.r][S.i] = { v, note: $('#note').value.trim() }; showDial(); keep();
}
const drag = v => { live = Math.max(0, Math.min(4, v)); showDial(live); };
const settle = () => { if (live !== null) setAnswer(Math.round(live)); };
const saveNote = () => { const a = S.roads[S.r][S.i], n = $('#note'); if (a && n) a.note = n.value.trim(); };

const ACTS = {
  tick: d => setAnswer(+d.v),
  fog: () => (answer()?.v === null ? (S.roads[S.r][S.i] = undefined, showDial(), keep()) : setAnswer(null)),
  example: d => { const [q, a, b] = EXAMPLES[d.i]; Object.assign(S, { q, a, b }); $('#a').value = a; $('#b').value = b; $('#err').textContent = ''; stale = true; keep(); nudge(0); nudge(1); },
  back: () => {
    if (S.screen === 'between') return go('walk', { r: 0, i: 5 });
    saveNote();
    if (S.i > 0) go('walk', { i: S.i - 1 }); else go(S.r ? 'between' : 'home');
  },
  second: () => go('walk', { r: 1, i: 0 }),
  clear: d => go('walk', { r: +d.r, i: +d.i, fix: true }),
  rewalk: () => go('walk', { r: 0, i: 0, fix: false, coin: null, felt: null }),
  coin: () => go('coin'), toroads: () => go('roads'), choose: () => go('choose'),
  flip: async () => {
    if (flipping) return; flipping = true; nudge(0); nudge(1);
    const side = M.flip(), coin = $('#coin');
    if (!calm.matches) await coin.animate([
      { transform: 'translateY(0) rotateX(0)', easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translateY(-26vh) rotateX(${900 + side * 90}deg)`, easing: 'cubic-bezier(.6,0,.8,.4)' },
      { transform: `translateY(0) rotateX(${1800 + side * 180}deg)`, offset: 0.82 },
      { transform: `translateY(-16px) rotateX(${1800 + side * 180}deg)`, offset: 0.9 }, { transform: `translateY(0) rotateX(${1800 + side * 180}deg)` }], { duration: 1900 }).finished.catch(() => {});
    flipping = false;
    if (S.screen === 'coin' && !help) go('coin', { coin: side, felt: null });
  },
  felt: d => go('coin', { felt: d.k }),
  pick: d => { S.text = $('#text').value; S.chose = +d.i; nudge(S.chose); pressed('pick', b => +b.dataset.i === S.chose); $('#err').textContent = ''; keep(); },
  months: d => { S.months = +d.m; pressed('months', b => +b.dataset.m === S.months); keep(); },
  letter: d => go('letter', { id: d.id }),
  outcome: d => { letters.find(l => l.id === S.id).outcome = d.k; saveLetters(); render({ focus: false, top: false }); view.querySelector(`[data-k=${d.k}]`).focus(); },
  askremove: () => { removing = true; render({ focus: false, top: false }); view.querySelector('[data-act=keepit]').focus(); },
  keepit: () => { removing = false; render({ focus: false, top: false }); view.querySelector('[data-act=askremove]').focus(); },
  remove: () => { const id = S.id; go('home', { id: null }); letters = letters.filter(l => l.id !== id); saveLetters(); render(); },
  gohome: () => { help = false; go('home', S.screen === 'letter' ? { id: null } : {}); },
  copylink: () => copy(letterLink(current()), 'Link copied. Anyone who has it can read the letter, so keep it to yourself.'),
  copytext: () => { const l = current(); copy(`${question(l)}\nI took: ${l.chose === null ? '' : [l.a, l.b][l.chose]}\nWritten ${niceDate(l.sealedAt)}, to open on ${niceDate(l.openAt)}\n\n${l.text}`, 'Letter copied. Paste it somewhere safe.'); },
  calendar: () => {
    const l = current(), url = URL.createObjectURL(new Blob([M.calendarFile(l, letterLink(l))], { type: 'text/calendar' }));
    Object.assign(document.createElement('a'), { href: url, download: 'fork-letter.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000); $('#said').textContent = 'Open the downloaded file to add the reminder. It holds the letter’s link.';
  },
};
const current = () => letters.find(l => l.id === S.id);
const letterLink = l => `${location.href.split('#')[0]}#letter-${M.pack(l)}`;
const pressed = (act, on) => view.querySelectorAll(`[data-act=${act}]`).forEach(b => b.setAttribute('aria-pressed', on(b)));
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); $('#said').textContent = ok; } catch { $('#said').textContent = 'Your browser blocked copying. Try again after tapping the page.'; }
}

document.addEventListener('click', e => {
  if (e.target.closest('#home')) { if (isWalk()) saveNote(); return ACTS.gohome(); }
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACTS[b.dataset.act](b.dataset);
});
view.addEventListener('input', e => {
  const { id, value } = e.target;
  if (id === 'dial') return drag(value / 25);
  if (id === 'a' || id === 'b') { if (S.q) S.q = ''; S[id] = value; stale = true; $('#err').textContent = ''; }
  if (id === 'note') saveNote();
  if (id === 'text') S.text = value;
  keep();
});
view.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'start') {
    S.a = S.a.trim(); S.b = S.b.trim();
    if (!S.a || !S.b) { $('#err').textContent = 'Give both roads a name first.'; shake(S.a ? 'right' : 'left'); return $(S.a ? '#b' : '#a').focus(); }
    if (M.needsPerson(`${S.a} . ${S.b}`)) { help = true; return render(); }
    const same = store.get('fork.walked'), key = `${S.a}\n${S.b}`;
    if (same !== key) { S.roads = [[], []]; Object.assign(S, { coin: null, felt: null, chose: null, text: '' }); store.set('fork.walked', key); }
    if (S.roads.every(M.isWalked)) return go('roads', { fix: false });
    const r = M.isWalked(S.roads[0]) ? 1 : 0, i = M.STOPS.findIndex((_, k) => !S.roads[r][k]);
    go('walk', { r, i, fix: false });
  }
  if (e.target.id === 'stop') {
    if (!answer()) return;
    saveNote();
    if (S.fix) return go('roads', { fix: false });
    if (S.i < 5) return go('walk', { i: S.i + 1 });
    go(S.r ? 'roads' : 'between');
  }
  if (e.target.id === 'seal') {
    if (S.chose === null) { $('#err').textContent = 'Pick the road you’re taking first.'; return view.querySelector('[data-act=pick]').focus(); }
    if (M.needsPerson(S.text)) { help = true; return render(); }
    const sealedAt = today(), id = `${sealedAt}-${Math.random().toString(36).slice(2, 8)}`;
    letters.unshift(M.cleanLetter({ ...S, id, sealedAt, openAt: M.addMonths(sealedAt, S.months), outcome: null }));
    const saved = saveLetters();
    S = { ...fresh(), id }; justSealed = true; go('letter');
    if (!saved) $('#said').textContent = 'This browser wouldn’t save the letter, so copy it now.';
  }
});
view.addEventListener('change', e => { if (e.target.id === 'dial') settle(); });
view.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (e.target.id !== 'dial') return;
  if (step) { e.preventDefault(); setAnswer(Math.max(0, Math.min(4, (answer()?.v ?? 2) + step))); }
  else if (e.key === ' ') { e.preventDefault(); if (!answer()) setAnswer(2); }
});
// Tapping the slider without moving it still counts as an answer.
view.addEventListener('pointerup', e => { if (e.target.id === 'dial') setAnswer(Math.round(e.target.value / 25)); });
view.addEventListener('focusin', e => { lean = { a: 0, b: 1 }[e.target.id] ?? null; if (lean !== null) shake(lean ? 'right' : 'left'); });
view.addEventListener('focusout', () => { lean = null; });

// ---------------------------------------------------------------- playing with the picture
const nudge = i => { now.swingV[i] += 2.2; };
function shake(side) {
  if (calm.matches) return;
  const d = side === 'left' ? 1 : -1;
  view.querySelector(`.post .${side}`)?.animate([0, 4, -2.6, 1.5, -0.7, 0].map(a => ({ transform: `rotate(${a * d}deg)` })), { duration: 800, easing: 'ease-out' });
}
addEventListener('pointermove', e => {
  if (mouse.seen) touch.gust = Math.max(-0.5, Math.min(0.5, touch.gust - (e.clientX - mouse.x) * 0.006));
  else { touch.x = e.clientX; touch.y = e.pageY; }
  Object.assign(mouse, { x: e.clientX, y: e.pageY, on: 1, seen: true });
}, { passive: true });
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') Object.assign(mouse, { on: 0, seen: false }); });
document.documentElement.addEventListener('pointerleave', () => { Object.assign(mouse, { on: 0, seen: false }); });

pet.addEventListener('click', () => {
  if (!now.hop) now.hopV = 3.4;
  const s = document.createElement('span'); s.className = 'woof'; s.textContent = 'Woof'; pet.append(s); setTimeout(() => s.remove(), 900);
});
sunGrip.addEventListener('pointerdown', e => {
  e.preventDefault(); sunGrip.setPointerCapture(e.pointerId); sunGrip.classList.add('held');
  const from = e.clientY, start = live ?? answer()?.v ?? 2;
  const move = m => drag(start + ((from - m.clientY) / (now.floor * (SUN.low - SUN.high))) * 4);
  const done = () => { sunGrip.removeEventListener('pointermove', move); sunGrip.classList.remove('held'); if (live === null) drag(start); settle(); };
  sunGrip.addEventListener('pointermove', move);
  for (const k of ['lostpointercapture']) sunGrip.addEventListener(k, done, { once: true });
});
// The coin can be flicked upwards as well as tapped.
let flickY = null;
view.addEventListener('pointerdown', e => { flickY = e.target.closest('#toss') ? e.clientY : null; });
addEventListener('pointerup', e => { if (flickY !== null && flickY - e.clientY > 24) ACTS.flip(); flickY = null; });

addEventListener('resize', measure);
document.fonts?.load('700 18px "Stick No Bills"').then(() => { stale = true; });

function openLink() {
  const l = location.hash.startsWith('#letter-') && M.unpack(location.hash.slice(8));
  if (!l) return false;
  if (!letters.some(x => x.id === l.id)) { letters.unshift(l); saveLetters(); }
  history.replaceState(null, '', location.pathname + location.search);
  go('letter', { id: l.id }); return true;
}
addEventListener('hashchange', openLink);
function start(saved) {
  measure(); restore(saved?.screen ? saved : store.get('fork.draft'));
  if (isWalk()) now.x = stopX(S.i);
  if (!openLink()) render({ focus: false });
  requestAnimationFrame(frame);
}
const hot = window.claude?.hot;
hot?.snapshot(() => S);
hot?.ready ? hot.ready(start) : start(hot?.data);
