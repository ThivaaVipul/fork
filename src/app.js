import * as M from './model.js';
import { drawFork, drawWalk, stopX, SIDES } from './scene.js';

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

// ---------------------------------------------------------------- small pictures for the answers
const MOOD = [['#4a4066', '#8b7690'], ['#6f6592', '#c5a0a5'], ['#8f8cc4', '#f7c9b4'], ['#5a98d6', '#fbd9ab'], ['#2c9ee0', '#ffe3a1']];
let uid = 0;
function icon(kind, v) {
  const [t, l] = MOOD[['days', 'months', 'years'].includes(kind) ? v : 3], id = `s${uid++}`;
  const sky = `<defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${t}"/><stop offset="1" stop-color="${l}"/></linearGradient></defs><path fill="url(#${id})" d="M0 0h80v56H0z"/>`;
  const hill = '<path fill="#1c7f7c" d="M0 44q20-6 40-2t40-3v17H0z"/>';
  const art = {
    gain: () => hill + [40, 16, 63, 29, 52].slice(0, v + 1).map((x, i) => { const s = 0.55 + v * 0.13 - i * 0.05; return `<path fill="#125f63" d="M${x - 1.5} 46v-${14 * s}h3v${14 * s}z"/><circle fill="#35b58a" cx="${x}" cy="${46 - 20 * s}" r="${11 * s}"/>`; }).join(''),
    cost: () => { const w = 5 + v * 7; return `${hill}<path fill="#6d5f80" d="M${40 - w} 47l${w * 0.2}-${w * 0.7} ${w * 0.6}-${w * 0.5} ${w * 0.8} ${w * 0.15} ${w * 0.4} ${w * 1.05}z"/><path fill="#a893b8" d="M${40 - w * 0.2} ${47 - w * 1.2}l${w * 0.8} ${w * 0.15} ${w * 0.4} ${w * 1.05}h-${w * 0.7}z"/>`; },
    back: () => { const h = v * 10; return `<path fill="#1c7f7c" d="M0 50L80 ${48 - h}V56H0z"/><path stroke="#fff" stroke-width="4" stroke-dasharray="9 6" d="M2 ${50}L80 ${48 - h}"/>`; },
    fog: () => `${hill}<g fill="#efe9f5" opacity=".88"><ellipse cx="22" cy="37" rx="30" ry="9"/><ellipse cx="60" cy="29" rx="28" ry="8"/><ellipse cx="44" cy="47" rx="38" ry="8"/></g>`,
  }[kind] ?? (() => `<circle cx="56" cy="${40 - v * 6}" r="8" fill="#fff6cf" opacity="${0.35 + v * 0.16}"/><path fill="${['#3b3153', '#4c3f6d', '#5b4b86', '#3a6a82', '#1c7f7c'][v]}" d="M0 42q20-8 42-2t38-4v20H0z"/>`);
  return `<svg viewBox="0 0 80 56" aria-hidden="true">${sky}${art()}</svg>`;
}

// ---------------------------------------------------------------- screens
const EXAMPLES = [
  ['Should I change jobs?', 'Stay in this job', 'Take the new one'],
  ['Where should I live?', 'Stay close to home', 'Move abroad'],
  ['What comes after school?', 'Go to university', 'Start working'],
];
const colour = i => ['var(--coral)', 'var(--teal)'][i];

const roadColumns = (o, clear) => `<div class="roads">${[o.a, o.b].map((n, r) => {
  const road = o.roads[r], cell = i => {
    const st = M.STOPS[i], a = road[i];
    const level = a && a.v !== null ? st.levels[a.v] : null, note = a?.note ? esc(a.note) : '';
    const body = i < 2 ? (level ? `${note || 'Not written down'} <i>(${i ? 'weighs' : 'matters'} ${level.toLowerCase()})</i>` : note) : [level, note].filter(Boolean).join('. ');
    const fog = !level && clear ? `<button class="plain clear" data-act="clear" data-r="${r}" data-i="${i}">Clear this fog</button>` : !level ? '<i>In fog</i>' : '';
    return `<div class="fact"><b>${st.row}</b>${body}${body && fog ? '<br>' : ''}${fog}</div>`;
  };
  return `<div style="--c:${colour(r)}"><h2>${esc(n)}</h2><p class="say">${M.describe(road)}</p>
    <div class="weather">${[3, 4, 5].map(i => { const v = road[i]?.v, m = v == null ? ['#ddd5e6', '#efe9f5'] : MOOD[v]; return `<div style="background:linear-gradient(${m[0]},${m[1]});color:${v === 0 ? '#fff' : '#2b1a3f'}">${v == null ? 'Fog' : M.STOPS[i].levels[v]}<br>${M.STOPS[i].sign}</div>`; }).join('')}</div>
    ${[0, 1, 2, 3, 4, 5].map(cell).join('')}</div>`;
}).join('')}</div>`;

const PAGES = {
  home: () => `<div class="hero"><form class="sign home" id="start" novalidate>
      <h1 tabindex="-1">Walk both roads before you choose one</h1>
      <p class="sub">Name your two options. Your answers become the land you walk through.</p>
      <div class="two">
        <label class="a">One road<input type="text" id="a" maxlength="60" autocomplete="off" value="${esc(S.a)}" placeholder="Stay here"></label>
        <label class="b">The other road<input type="text" id="b" maxlength="60" autocomplete="off" value="${esc(S.b)}" placeholder="Move abroad"></label>
      </div>
      <p class="error" id="err" role="alert"></p>
      <div class="row end"><button class="go">Start walking</button>
        <div class="chips" style="margin:0"><span class="small">Or try</span>${EXAMPLES.map((e, i) => `<button type="button" class="plain small" data-act="example" data-i="${i}">${['a new job', 'moving away', 'after school'][i]}</button>`).join('')}</div></div>
    </form></div>
    ${letters.length ? `<section class="band letters"><h2>Your letters</h2><ul>${letters.map(l => { const open = M.canOpen(l, today()); return `<li><button class="envelope" style="--c:${colour(l.chose ?? 0)}" data-act="letter" data-id="${esc(l.id)}"><b>${esc(question(l))}</b><span class="small">${open ? 'Ready to open' : `Sealed until ${niceDate(l.openAt)}`}</span></button></li>`; }).join('')}</ul></section>` : ''}
    <section class="band how"><h2>How to read the land</h2><ul>
      <li>${icon('years', 4)}<h3>Sunlight</h3><p>How good that part of the road feels to you.</p></li>
      <li>${icon('gain', 4)}<h3>Trees</h3><p>What the road gives you. More trees, more to gain.</p></li>
      <li>${icon('cost', 3)}<h3>Rocks</h3><p>What you leave behind, and how heavy it is.</p></li>
      <li>${icon('back', 4)}<h3>Steep hills</h3><p>How hard it would be to turn back.</p></li>
      <li>${icon('fog', 0)}<h3>Fog</h3><p>What you don’t know yet. You can come back and clear it.</p></li>
    </ul><footer>Fork never tells you what to do. What you write is saved only in this browser.</footer></section>`,

  walk: () => {
    const st = M.STOPS[S.i], a = S.roads[S.r][S.i];
    return `<form class="sign" id="stop"><h1 tabindex="-1">${st.ask}</h1>
      <fieldset><legend>${st.scale}</legend><div class="scale">${st.levels.map((l, v) => `<label>${icon(st.id, v)}<input type="radio" name="v" id="v${v}" value="${v}" ${a?.v === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
      <label class="unsure"><input type="radio" name="v" id="vx" value="x" ${a?.v === null ? 'checked' : ''}>I don’t know yet</label></fieldset>
      <label style="display:block;margin-top:12px">In a few words, if you like<input type="text" id="note" maxlength="200" autocomplete="off" value="${esc(a?.note ?? '')}" placeholder="${st.hint}"></label>
      <div class="row end"><button class="go" id="next" ${a ? '' : 'disabled'}>${S.fix ? 'Back to both roads' : S.i === 5 ? 'Reach the end' : 'Keep walking'}</button>${S.fix ? '' : '<button type="button" class="plain" data-act="back">Go back a step</button>'}</div></form>`;
  },

  between: () => `<section class="sign"><h1 tabindex="-1">You’re back where the road splits</h1>
      <p class="sub">You’ve walked “${esc(S.a)}”. ${M.describe(S.roads[0])} Now walk the other road as if you had already chosen it.</p>
      <div class="row end"><button class="go" data-act="second">Walk “${esc(S.b)}”</button><button class="plain" data-act="back">Go back a step</button></div></section>`,

  roads: () => {
    const fog = S.roads.reduce((n, r) => n + M.fogStops(r).length, 0);
    return `<section class="sign wide"><h1 tabindex="-1">Here are both your roads</h1>
      <p class="sub">${fog ? `${fog === 1 ? 'One part is' : `${fog} parts are`} still in fog. ${fog === 1 ? 'That’s the thing' : 'Those are the things'} worth finding out.` : 'There’s no fog left. You can see both roads clearly.'}</p>
      ${roadColumns(S, true)}
      <div class="row"><button class="go" data-act="coin">Test it with a coin</button><button class="plain" data-act="choose">Skip the coin</button><button class="plain" data-act="rewalk">Walk them again</button></div></section>`;
  },

  coin: () => {
    if (S.coin === null) return `<section class="sign"><div class="toss">${coinArt()}<div><h1 tabindex="-1">Let the coin choose for a second</h1>
      <p class="sub">You don’t have to obey it. Just notice what you feel the moment it lands. You get one flip.</p></div></div>
      <div class="row end"><button class="go" data-act="flip">Flip the coin</button><button class="plain" data-act="toroads">Back to both roads</button></div></section>`;
    return `<section class="sign"><div class="toss">${coinArt()}<div><h1 tabindex="-1">The coin says “${esc(names()[S.coin])}”</h1>
      <p class="sub">${S.felt ? esc(M.reading(S.felt, S.coin, names(), S.roads.reduce((n, r) => n + M.fogStops(r).length, 0))) : 'What did you feel first?'}</p></div></div>
      ${S.felt ? '<div class="row end"><button class="go" data-act="choose">Choose my road</button><button class="plain" data-act="toroads">Back to both roads</button></div>'
        : `<div class="picks">${[['relief', 'Relieved'], ['sink', 'My heart sank'], ['none', 'Nothing much']].map(([k, t]) => `<button class="pick" data-act="felt" data-k="${k}">${t}</button>`).join('')}</div>`}</section>`;
  },

  choose: () => `<form class="sign" id="seal"><h1 tabindex="-1">Which road are you taking?</h1>
      <div class="picks">${names().map((n, i) => `<button type="button" class="pick" style="--c:${colour(i)}" aria-pressed="${S.chose === i}" data-act="pick" data-i="${i}">${esc(n)}</button>`).join('')}</div>
      <label style="display:block;margin-top:16px">A letter to the you who has walked it<textarea id="text" maxlength="4000" placeholder="I chose this because… I’m worried about… I hope that by now…">${esc(S.text)}</textarea></label>
      <fieldset><legend>Open it in</legend><div class="when">${[[1, '1 month'], [6, '6 months'], [12, '1 year']].map(([m, t]) => `<button type="button" class="pick" aria-pressed="${S.months === m}" data-act="months" data-m="${m}">${t}</button>`).join('')}</div></fieldset>
      <p class="error" id="err" role="alert"></p>
      <div class="row end"><button class="go">Seal the letter</button><button type="button" class="plain" data-act="toroads">Not ready yet</button></div></form>`,

  letter: () => {
    const l = letters.find(x => x.id === S.id);
    if (!M.canOpen(l, today())) return `<section class="sign"><h1 tabindex="-1">Your letter is sealed until ${niceDate(l.openAt)}</h1>
      <p class="sub">${l.chose === null ? '' : `You took “${esc([l.a, l.b][l.chose])}”. `}Your letter is stored in this browser, and some browsers clear old data. ${framed ? 'Copy its text and keep it somewhere safe.' : 'Keep its link somewhere safe, and it will open on any device.'}</p>
      <div class="row">${framed ? '<button class="go" data-act="copytext">Copy the letter</button>' : '<button class="go" data-act="copylink">Copy the letter’s link</button><button class="plain" data-act="calendar">Add a calendar reminder</button>'}<button class="plain" data-act="gohome">Done</button></div>
      <p class="small" id="said" role="status" style="margin-top:8px"></p>${removeRow()}</section>`;
    const o = l.outcome;
    return `<section class="sign wide"><h1 tabindex="-1">A letter from ${niceDate(l.sealedAt)}</h1>
      <p class="sub">${esc(question(l))}${l.chose === null ? '' : ` You took “${esc([l.a, l.b][l.chose])}”.`}</p>
      <p class="paper">${l.text ? esc(l.text) : 'You didn’t write anything, but these are the roads you saw that day.'}</p>
      <h2 style="margin-top:28px">How did it turn out?</h2>
      <div class="picks">${[['better', 'Better than I expected'], ['same', 'About as I expected'], ['worse', 'Harder than I expected']].map(([k, t]) => `<button class="pick" aria-pressed="${o === k}" data-act="outcome" data-k="${k}">${t}</button>`).join('')}</div>
      ${o ? `<p class="sub">${{ better: 'Remember this next time a road looks darker than it is.', same: 'You knew yourself well. You can trust that next time.', worse: 'You chose with what you could see that day. That’s all anyone can do.' }[o]}</p>` : ''}
      ${roadColumns(l, false)}<div class="row"><button class="go" data-act="gohome">Done</button></div>${removeRow()}</section>`;
  },
};
let removing = false;
const removeRow = () => `<div class="row" style="margin-top:6px">${removing ? '<span>Delete this letter for good?</span><button class="plain" data-act="remove">Yes, delete it</button><button class="plain" data-act="keepit">Keep it</button>' : '<button class="plain small" data-act="askremove">Delete this letter</button>'}</div>`;
const coinArt = () => {
  const face = i => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#d18f16"/><circle cx="50" cy="48" r="47" fill="#ffc93c"/><circle cx="50" cy="48" r="39" fill="${SIDES[i]}"/><g fill="none" stroke-linecap="round" stroke-width="9"><path stroke="#fff" opacity=".4" d="M50 74V56Q50 44 ${i ? 32 : 68} 32"/><path stroke="#fff" d="M50 74V56Q50 44 ${i ? 68 : 32} 32"/></g></svg>`;
  return `<div class="pocket"><div class="coin" id="coin">${S.coin ? face(1) + face(0) : face(0) + face(1)}</div></div>`;
};
const helpPage = () => `<section class="sign"><h1 tabindex="-1">This isn’t one for a coin</h1>
  <p class="sub">If you’re thinking about ending your life or hurting yourself, please talk to a person now. In Sri Lanka, call 1926, the National Mental Health Helpline. Anywhere else, <a href="https://findahelpline.com">findahelpline.com</a> lists free lines by country. If you’re in danger right now, call your emergency number.</p>
  <div class="row"><button class="go" data-act="gohome">Back to the start</button></div></section>`;

// ---------------------------------------------------------------- the picture behind it all
const DEMO = [
  [{ v: 1 }, { v: 1 }, { v: 0 }, { v: 3 }, { v: 2 }, { v: 1 }],
  [{ v: 4 }, { v: 2 }, { v: 3 }, { v: 1 }, { v: 3 }, { v: 4 }],
];
const flat = p => [p.bloom, p.stones, p.steep, ...p.light, ...p.fog];
const shaped = a => ({ bloom: a[0], stones: a[1], steep: a[2], light: a.slice(3, 6), fog: a.slice(6) });
const now = { shapes: null, x: 0, light: 0.5, floor: 0 };
let dpr = 1, W = 0, H = 0, clock = 0, last = 0, stale = true, fontReady = false;

const isWalk = () => S.screen === 'walk';
function targets() {
  if (S.screen === 'home') return DEMO.map(M.shapeOf);
  if (S.screen === 'letter') return letters.find(l => l.id === S.id).roads.map(M.shapeOf);
  return S.roads.map(M.shapeOf);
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
const floorAim = () => { const s = view.querySelector('.sign'); return Math.max(190, Math.min(H, (s ? s.offsetTop : H * 0.6) + (isWalk() ? 0 : 6))); };
const near = (a, b, dt, rate) => { const n = a + (b - a) * (1 - Math.exp(-dt * rate)); return Math.abs(n - b) < 0.0015 ? b : n; };

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.12, (t - last) / 1000 || 0); last = t;
  if (!W) return;
  const quick = calm.matches; clock += quick ? 0 : dt;
  const goal = targets().map(flat);
  now.shapes ??= goal;
  let moving = false;
  now.shapes = now.shapes.map((p, r) => p.map((v, k) => { const n = quick ? goal[r][k] : near(v, goal[r][k], dt, 3.2); if (n !== v) moving = true; return n; }));
  const f = floorAim(), nf = quick || !now.floor ? f : near(now.floor, f, dt, 7); if (nf !== now.floor) { now.floor = nf; moving = true; }
  let step = 0;
  if (isWalk()) {
    const to = stopX(S.i), gap = to - now.x;
    step = quick ? gap : Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.min(330, 70 + Math.abs(gap) * 2.4));
    now.x += step;
  }
  if (scrollY > H || (!isWalk() && !moving && !stale) || (isWalk() && quick && !moving && !stale && !step)) return;
  stale = false;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  if (isWalk()) {
    const p = shaped(now.shapes[S.r]); now.light = lightHere(p);
    drawWalk(g, W, H, now.floor, p, { x: now.x, light: now.light, time: clock, moving: Math.abs(step) > 0.4 && !quick, color: SIDES[S.r], signs: M.STOPS.map(s => s.sign) });
  } else drawFork(g, W, H, now.floor, now.shapes.map(shaped), signNames(), dpr);
}

// ---------------------------------------------------------------- moving between screens
let help = false;
function render({ focus = true, top: toTop = true } = {}) {
  view.innerHTML = help ? helpPage() : PAGES[S.screen]();
  $('#where').textContent = isWalk() && !help ? names()[S.r] : '';
  document.title = isWalk() ? `${names()[S.r]} · Fork` : 'Fork';
  const [a, b] = signNames();
  canvas.setAttribute('aria-label', isWalk() ? `A traveller and a dog walking the road “${names()[S.r]}”` : `A road that splits in two: “${a}” to the left and “${b}” to the right`);
  if (toTop) scrollTo(0, 0);
  if (focus) $('h1')?.focus({ preventScroll: true });
  stale = true; keep();
}
function go(screen, change = {}) {
  const wasWalk = isWalk(), r = S.r;
  Object.assign(S, change, { screen }); help = removing = false;
  if (isWalk() && (!wasWalk || r !== S.r)) now.x = stopX(S.i) - (S.fix ? 260 : 380);
  render();
}
const saveNote = () => { const a = S.roads[S.r][S.i], n = $('#note'); if (a && n) a.note = n.value.trim(); };

const ACTS = {
  example: d => { const [q, a, b] = EXAMPLES[d.i]; Object.assign(S, { q, a, b }); $('#a').value = a; $('#b').value = b; $('#err').textContent = ''; stale = true; keep(); },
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
    document.querySelector('[data-act=flip]').disabled = true;
    const side = M.flip(), coin = $('#coin');
    if (!calm.matches) await coin.animate([
      { transform: 'translateY(0) rotateX(0)', easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translateY(-190px) rotateX(${900 + side * 90}deg)`, easing: 'cubic-bezier(.6,0,.8,.4)' },
      { transform: `translateY(0) rotateX(${1800 + side * 180}deg)` }], { duration: 1700 }).finished.catch(() => {});
    if (S.screen === 'coin' && !help) go('coin', { coin: side, felt: null });
  },
  felt: d => go('coin', { felt: d.k }),
  pick: d => { S.text = $('#text').value; S.chose = +d.i; pressed('pick', b => +b.dataset.i === S.chose); $('#err').textContent = ''; keep(); },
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
  const { id, name, value } = e.target;
  if (id === 'a' || id === 'b') { if (S.q) S.q = ''; S[id] = value; stale = true; $('#err').textContent = ''; }
  if (name === 'v') { S.roads[S.r][S.i] = { v: value === 'x' ? null : +value, note: $('#note').value.trim() }; $('#next').disabled = false; }
  if (id === 'note') saveNote();
  if (id === 'text') S.text = value;
  keep();
});
view.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'start') {
    S.a = S.a.trim(); S.b = S.b.trim();
    if (!S.a || !S.b) { $('#err').textContent = 'Give both roads a name first.'; return $(S.a ? '#b' : '#a').focus(); }
    if (M.needsPerson(`${S.a} . ${S.b}`)) { help = true; return render(); }
    const same = store.get('fork.walked'), key = `${S.a}\n${S.b}`;
    if (same !== key) { S.roads = [[], []]; Object.assign(S, { coin: null, felt: null, chose: null, text: '' }); store.set('fork.walked', key); }
    if (S.roads.every(M.isWalked)) return go('roads', { fix: false });
    const r = M.isWalked(S.roads[0]) ? 1 : 0, i = M.STOPS.findIndex((_, k) => !S.roads[r][k]);
    go('walk', { r, i, fix: false });
  }
  if (e.target.id === 'stop') {
    if (!S.roads[S.r][S.i]) return;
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
    S = { ...fresh(), id }; go('letter');
    if (!saved) $('#said').textContent = 'This browser wouldn’t save the letter, so copy it now.';
  }
});
addEventListener('resize', measure);
document.fonts?.load('700 18px Overpass').then(() => { stale = true; });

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
