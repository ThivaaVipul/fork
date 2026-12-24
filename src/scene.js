// Draws the land. Two views: `drawFork` (both roads from above) and `drawWalk` (beside the traveller).
// Every picture is made from the numbers that shapeOf() returns.

export const PLUM = '#2b1a3f', CORAL = '#ff5a3c', MARIGOLD = '#ffb81c';
export const SIDES = [CORAL, MARIGOLD];
const SIGN = '"Stick No Bills", Overpass, "Noto Sans Sinhala", "Noto Sans Tamil", system-ui, sans-serif';

// What the pointer is doing to the land. The page eases these; the drawing only reads them.
export const touch = { x: 0, y: 0, on: 0, gust: 0, time: 0 };
const NIGHT = '43,26,63';

// The land in three moods: heavy, plain, bright.
const MOODS = [
  { top: '#3a3352', low: '#8b7690', far: '#6d5f80', mid: '#51466a', near: '#3b3153', ground: '#2f2546', leaf: '#5a5073', sun: '#cbb6c4', road: '#a99aae' },
  { top: '#8f8cc4', low: '#f7c9b4', far: '#ab95ba', mid: '#7f6da3', near: '#5b4b86', ground: '#443669', leaf: '#7a6bb0', sun: '#fff0d8', road: '#e6cfc6' },
  { top: '#2c9ee0', low: '#ffe3a1', far: '#86cfc4', mid: '#3fa79c', near: '#1c7f7c', ground: '#125f63', leaf: '#35b58a', sun: '#fff6cf', road: '#fbe6c8' },
].map(m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16))])));

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const rand = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const rgb = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const pop = t => t + Math.sin(t * Math.PI) * 0.16; // things spring up a little too far, then settle
const mood = (light, part) => {
  const l = clamp(light) * 2, i = l < 1 ? 0 : 1;
  return mix(MOODS[i][part], MOODS[i + 1][part], l - i);
};
const dark = (c, t) => mix(c, [30, 18, 50], t);
const pale = (c, t) => mix(c, [255, 246, 230], t);

function poly(g, pts, fill) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fillStyle = fill; g.fill();
}
function land(g, W, H, top, fill) {
  g.beginPath(); g.moveTo(-2, H + 2);
  for (let x = -2; x <= W + 8; x += 6) g.lineTo(x, top(x));
  g.lineTo(W + 8, H + 2); g.closePath(); g.fillStyle = fill; g.fill();
}
function sky(g, W, h, light) {
  const s = g.createLinearGradient(0, 0, 0, h);
  s.addColorStop(0, rgb(mood(light, 'top'))); s.addColorStop(1, rgb(mood(light, 'low')));
  g.fillStyle = s; g.fillRect(0, 0, W, h + 2);
}
function sun(g, x, y, r, light) {
  const c = mood(light, 'sun'), glow = g.createRadialGradient(x, y, r * 0.6, x, y, r * 4.5);
  glow.addColorStop(0, rgb(c, 0.15 + light * 0.55)); glow.addColorStop(1, rgb(c, 0));
  g.fillStyle = glow; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = rgb(c, 0.35 + light * 0.65); g.fill();
}
function cloud(g, x, y, s, light, alpha) {
  if (alpha <= 0.02) return;
  const shape = (dy, c) => {
    g.beginPath();
    for (const [dx, up, r] of [[-46, 0, 17], [-20, -13, 25], [14, -9, 22], [42, 0, 15]]) { g.moveTo((dx + r) * s + x, up * s + y + dy); g.arc(x + dx * s, y + up * s + dy, r * s, 0, 7); }
    g.rect(x - 46 * s, y - 4 * s + dy, 88 * s, 20 * s + (dy ? 0 : -1)); g.fillStyle = c; g.fill();
  };
  g.save(); g.globalAlpha = alpha;
  const c = pale(mood(light, 'low'), 0.25 + light * 0.4);
  shape(0, rgb(dark(c, 0.16))); g.beginPath(); g.rect(x - 80 * s, y - 60 * s, 160 * s, 62 * s); g.clip(); shape(-3 * s, rgb(c));
  g.restore();
}
function sway(g, x, y, s, draw) {
  const lean = Math.sin(touch.time * 1.3 + x * 0.02) * 0.02 + touch.gust * Math.exp(-(((x - touch.x) / 110) ** 2));
  g.save(); g.translate(x, y); g.transform(1, 0, -lean, 1, 0, 0); g.translate(-x, -y); draw(); g.restore();
}
function tree(g, x, y, s, light, kind) {
  if (s < 0.04) return;
  sway(g, x, y, s, () => plant(g, x, y, s, light, kind));
}
function plant(g, x, y, s, light, kind) {
  const leaf = mood(light, 'leaf'), h = (54 + kind * 34) * s;
  g.fillStyle = 'rgba(30,18,50,.22)'; g.beginPath(); g.ellipse(x - 12 * s, y + 1, 26 * s, 5 * s, 0, 0, 7); g.fill();
  g.fillStyle = rgb(dark(mood(light, 'ground'), 0.45)); g.fillRect(x - 2.5 * s, y - h * 0.6, 5 * s, h * 0.6 + 1);
  const crown = () => {
    g.beginPath();
    if (kind > 0.55) { g.moveTo(x, y - h * 1.45); g.quadraticCurveTo(x + 21 * s, y - h * 0.75, x + 17 * s, y - h * 0.34); g.quadraticCurveTo(x, y - h * 0.2, x - 17 * s, y - h * 0.34); g.quadraticCurveTo(x - 21 * s, y - h * 0.75, x, y - h * 1.45); }
    else for (const [dx, dy, r] of [[-13, 0.62, 16], [12, 0.66, 17], [0, 0.98, 19]]) { g.moveTo(x + (dx + r) * s, y - h * dy); g.arc(x + dx * s, y - h * dy, r * s, 0, 7); }
  };
  crown(); g.fillStyle = rgb(dark(leaf, 0.28)); g.fill();
  g.save(); crown(); g.clip(); g.translate(6 * s, -4 * s); crown(); g.fillStyle = rgb(leaf); g.fill();
  g.translate(9 * s, -7 * s); crown(); g.fillStyle = rgb(pale(leaf, 0.22), 0.55); g.fill(); g.restore();
}
function stone(g, x, y, s, light, seed) {
  if (s < 0.04) return;
  const c = pale(mood(light, 'far'), 0.12), w = (24 + rand(seed) * 22) * s, h = w * (0.7 + rand(seed + 1) * 0.35);
  g.fillStyle = 'rgba(30,18,50,.24)'; g.beginPath(); g.ellipse(x - w * 0.2, y + 1, w * 1.05, w * 0.18, 0, 0, 7); g.fill();
  const outline = [[-w, 2], [-w * 0.86, -h * 0.55], [-w * 0.25, -h], [w * 0.45, -h * 0.86], [w, -h * 0.2], [w * 0.95, 2]].map(([a, b]) => [x + a, y + b]);
  poly(g, outline, rgb(dark(c, 0.3)));
  poly(g, [[-w * 0.25, -h], [w * 0.45, -h * 0.86], [w, -h * 0.2], [w * 0.95, 2], [w * 0.12, 2], [-w * 0.05, -h * 0.5]].map(([a, b]) => [x + a, y + b]), rgb(c));
}
function flower(g, x, y, s, seed) {
  if (s < 0.1) return;
  sway(g, x, y, s, () => bloom(g, x, y, s, seed));
}
function bloom(g, x, y, s, seed) {
  g.strokeStyle = 'rgba(20,70,70,.7)'; g.lineWidth = 1.6 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1.5 * s, y - 11 * s); g.stroke();
  g.fillStyle = ['#ffd84d', '#ff7f6b', '#ffffff'][Math.floor(rand(seed) * 3)]; g.beginPath(); g.arc(x + 1.5 * s, y - 13 * s, 3.6 * s, 0, 7); g.fill();
}
function puff(g, x, y, rx, ry, alpha) {
  const dx = x - touch.x, dy = y - touch.y, far = Math.hypot(dx, dy) || 1, reach = rx * 0.95;
  if (far < reach) { const push = (1 - far / reach) * touch.on; x += (dx / far) * push * reach * 0.8; y += (dy / far) * push * ry * 0.5; alpha *= 1 - push * 0.75; }
  if (alpha <= 0.01) return;
  g.save(); g.translate(x, y); g.scale(1, ry / rx);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  f.addColorStop(0, `rgba(240,234,246,${alpha})`); f.addColorStop(0.55, `rgba(236,229,244,${alpha * 0.7})`); f.addColorStop(1, 'rgba(236,229,244,0)');
  g.fillStyle = f; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
}
function fitText(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  const ch = [...new Intl.Segmenter().segment(text)].map(s => s.segment);
  while (ch.length > 1 && g.measureText(ch.join('') + '…').width > max) ch.pop();
  return ch.join('').trimEnd() + '…';
}

// ---------------------------------------------------------------- both roads

/** One side of the fork, painted across the whole canvas. `dir` is -1 for the left road and 1 for the right. */
function drawSide(g, W, H, floor, p, dir, grow) {
  const [d, m, y] = p.light, hz = floor * 0.5, endX = W / 2 + dir * W * 0.29, deep = floor - hz;
  sky(g, W, hz + 20, y);
  sun(g, W / 2 + dir * W * 0.36, hz * lerp(0.95, 0.3, y), clamp(Math.min(W, floor * 1.4) * 0.05, 15, 42), y);
  const cs = clamp(W / 1100, 0.45, 1.15);
  for (let i = 0; i < 5; i++) cloud(g, W / 2 + dir * W * (0.05 + i * 0.115 + Math.sin(touch.time * 0.06 + i * 2) * 0.03), hz * (0.24 + rand(i + 3) * 0.34), cs * (0.8 + rand(i) * 0.7), y, clamp(1.25 - y * 1.2 - i * 0.08));
  const ridge = (x, amp, f, s) => (Math.abs(Math.sin(x * f + s)) * 0.62 + Math.abs(Math.sin(x * f * 2.3 + s * 2)) * 0.38) * amp;
  land(g, W, H, x => hz + 6 - ridge(x, hz * (0.12 + p.steep * 0.42), 5.2 / W, dir + 2), rgb(pale(mood(y, 'far'), 0.22)));
  const hump = (x, k) => p.steep * hz * k * Math.exp(-(((x - endX) / (W * 0.17)) ** 2));
  const yFar = x => hz + Math.sin(x * 7 / W + dir) * hz * 0.03 - hump(x, 0.42);
  land(g, W, H, yFar, rgb(mood(y, 'far')));
  land(g, W, H, x => hz + deep * 0.27 + Math.sin(x * 6 / W + 2 * dir) * deep * 0.05 - hump(x, 0.16), rgb(mood(m, 'mid')));
  land(g, W, H, x => hz + deep * 0.6 + Math.sin(x * 5 / W - dir) * deep * 0.05, rgb(mood(d, 'near')));

  const endY = yFar(endX) + 2, base = clamp(W * 0.085, 40, 104);
  const at = t => ({
    x: lerp(W / 2, endX, Math.pow(smooth(t), 0.62)) + dir * Math.sin(t * Math.PI * 2.1) * W * 0.035 * (1 - t * 0.75),
    y: lerp(floor * 1.02, endY, 1 - Math.pow(1 - t, 1.55)),
    w: Math.max(2.5, base * Math.pow(1 - t, 1.35)),
  });
  // Scenery, far to near, kept off the road.
  const things = [];
  for (let i = 0; i < 64; i++) {
    const t = 0.06 + 0.9 * rand(i + 40 * dir), side = rand(i * 3 + 9) < 0.5 ? -1 : 1, q = at(t);
    const x = q.x + side * (q.w * 0.8 + (0.02 + rand(i * 7 + 2) * 0.22) * W * lerp(1, 0.45, t));
    if ((x - W / 2) * dir < W * 0.03 || x < -40 || x > W + 40) continue;
    things.push({ t, x, y: q.y + 2, i });
  }
  things.sort((a, b) => a.y - b.y);
  const size = clamp(floor / 420, 0.55, 1.35);
  const lightAt = t => (t < 0.45 ? d : t < 0.75 ? lerp(d, m, (t - 0.45) / 0.3) : lerp(m, y, clamp((t - 0.75) / 0.2)));
  const layer = near => {
    for (const o of things) {
      const s = size * lerp(1.15, 0.2, Math.pow(o.t, 0.7)) * pop(smooth((grow * 1.5 - o.t) * 2.4)), l = lightAt(o.t), r = rand(o.i * 5 + 1);
      if (near !== o.y > at(0.5).y) continue;
      if (o.i % 4 === 0) stone(g, o.x, o.y, s * pop(smooth((p.stones - r * 0.8) * 5)), l, o.i);
      else if (o.i % 4 === 1) flower(g, o.x, o.y, s * 1.2 * smooth((p.bloom - 0.2 - r * 0.5) * 5), o.i);
      else tree(g, o.x, o.y, s * pop(smooth((p.bloom - r * 0.85 + 0.06) * 6)), l, rand(o.i * 2));
    }
  };
  layer(false);
  for (let k = 0; k < 90 * grow; k++) {
    const a = at(k / 90), b = at((k + 1.6) / 90);
    poly(g, [[a.x - a.w / 2, a.y], [a.x + a.w / 2, a.y], [b.x + b.w / 2, b.y], [b.x - b.w / 2, b.y]], rgb(mood(lightAt(k / 90) * 0.5 + 0.4, 'road')));
  }
  for (let t = 0.03; t < 0.93 * grow; t += 0.02 + 0.05 * (1 - t)) {
    const a = at(t), b = at(t + 0.022 * (1.25 - t));
    poly(g, [[a.x - a.w * 0.035, a.y], [a.x + a.w * 0.035, a.y], [b.x + b.w * 0.035, b.y], [b.x - b.w * 0.035, b.y]], 'rgba(255,255,255,.95)');
  }
  layer(true);
  [0.16, 0.3, 0.42, 0.56, 0.74, 0.93].forEach((t, i) => {
    const q = at(t), s = lerp(1, 0.5, t);
    for (let k = -1; k < 2; k++) puff(g, q.x + dir * W * 0.03 + k * W * 0.075 * s, q.y - 14 * s + k * 5, W * 0.13 * s, floor * 0.105 * s, p.fog[i] * 0.85 * grow);
  });
  land(g, W, H, x => crest(x, W, floor), rgb(mood(d, 'ground')));
}
const crest = (x, W, floor) => floor - 10 - Math.cos((x / W - 0.5) * 5) * floor * 0.03;

function fingerSign(g, x, y, w, h, dir, color, text) {
  const tip = h * 0.42, a = x - w / 2, b = x + w / 2;
  const shape = o => (dir < 0 ? [[a, y + h / 2], [a + tip, y], [b, y], [b, y + h], [a + tip, y + h]] : [[b, y + h / 2], [b - tip, y], [a, y], [a, y + h], [b - tip, y + h]]).map(([u, v]) => [u + o, v + o]);
  poly(g, shape(3), 'rgba(30,18,50,.35)'); poly(g, shape(0), '#fff');
  g.fillStyle = color; g.fillRect(dir < 0 ? b - 7 : a, y, 7, h);
  g.fillStyle = PLUM; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, x + dir * (3.5 - tip * 0.3), y + h / 2 + 1.5);
}

let spare;
function sinkIntoNight(g, W, H, floor) {
  const n = g.createLinearGradient(0, floor + (H - floor) * 0.3, 0, H);
  n.addColorStop(0, `rgba(${NIGHT},0)`); n.addColorStop(1, `rgb(${NIGHT})`);
  g.fillStyle = n; g.fillRect(0, floor, W, H - floor);
}
/**
 * Both roads. `names` go on the signpost where the road splits, or null to leave it off.
 * `split` (0..1) is how far the left road's world reaches across the sky; `grow` (0..1) unrolls the roads.
 */
export function drawFork(g, W, H, floor, shapes, names, { dpr = 1, split = 0.5, grow = 1, face = 1, hop = 0, swing = [0, 0], stand = 0 } = {}) {
  const lean = (split - 0.5) * W, soft = W * 0.035;
  // Each world is painted only as far as it can be seen.
  const seam = [W / 2, split * W, W / 2 - (lean * (H - floor)) / floor], right = Math.max(...seam) + soft * 1.6, left = Math.min(...seam) - soft * 1.6;
  const within = (c, x, w, paint) => { c.save(); c.beginPath(); c.rect(x, 0, w, H); c.clip(); paint(); c.restore(); };
  within(g, 0, right, () => drawSide(g, W, H, floor, shapes[0], -1, grow));
  spare ??= document.createElement('canvas');
  if (spare.width !== g.canvas.width || spare.height !== g.canvas.height) { spare.width = g.canvas.width; spare.height = g.canvas.height; }
  const o = spare.getContext('2d');
  o.setTransform(dpr, 0, 0, dpr, 0, 0); o.clearRect(0, 0, W, H);
  within(o, left, W - left, () => drawSide(o, W, H, floor, shapes[1], 1, grow));
  // The two worlds meet along a line that pivots where the road splits.
  o.globalCompositeOperation = 'destination-in';
  const len = Math.hypot(floor, lean), nx = floor / len, ny = lean / len;
  const fade = o.createLinearGradient(W / 2 - nx * soft, floor - ny * soft, W / 2 + nx * soft, floor + ny * soft);
  fade.addColorStop(0, 'transparent'); fade.addColorStop(1, '#000');
  o.fillStyle = fade; o.fillRect(0, 0, W, H); o.globalCompositeOperation = 'source-over';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const cut = Math.max(0, Math.floor(left * dpr)), cw = spare.width - cut; g.drawImage(spare, cut, 0, cw, spare.height, cut, 0, cw, spare.height); g.restore();
  sinkIntoNight(g, W, H, floor);

  const u = clamp(floor / 430, 0.5, 1.15), foot = crest(W / 2, W, floor) + 7;
  if (names) {
    const fs = clamp(W * 0.026, 18, 30), h = fs * 1.6, max = W * 0.4, y = foot - 118 * u - h;
    g.fillStyle = 'rgba(30,18,50,.3)'; g.beginPath(); g.ellipse(W / 2 - 12, foot, 24, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#4a3560'; g.fillRect(W / 2 - 5, y - h * 1.4, 10, foot - y + h * 1.4); g.fillStyle = '#7a6296'; g.fillRect(W / 2 + 1, y - h * 1.4, 4, foot - y + h * 1.4);
    g.font = `700 ${fs}px ${SIGN}`;
    names.forEach((n, i) => {
      const dir = i ? 1 : -1, t = fitText(g, n, max - h * 1.2), w = Math.max(h * 2.6, g.measureText(t).width + h * 1.3), sy = y - (i ? 0 : h * 1.18);
      g.save(); g.translate(W / 2, sy + h / 2); g.rotate(swing[i] * dir); g.translate(-W / 2, -sy - h / 2);
      fingerSign(g, W / 2 + dir * (w / 2 - h * 0.45), sy, w, h, dir, SIDES[i], t); g.restore();
    });
  }
  // `stand` keeps the pair clear of whatever the page has put in the middle: one on each side of it.
  const px = W / 2 + (stand ? stand + 30 * u : 62 * u), dogX = stand ? W / 2 - stand - 34 * u : px + 58 * u;
  dog(g, dogX, crest(dogX, W, floor) + 7 - hop * 34 * u, u, 0, false, touch.time, 0, stand ? 1 : face);
  traveller(g, px, crest(px, W, floor) + 7, u * 1.12, 0.6, false, '#fff', touch.time, stand ? -1 : face);
  return { dog: { x: dogX, y: crest(dogX, W, floor) - 14 * u, s: u } };
}

// ---------------------------------------------------------------- on foot

/** Where the sun hangs beside the traveller, as shares of the picture. The page uses it to let people drag the sun. */
export const SUN = { x: 0.76, low: 0.52, high: 0.2 };
export const GAP = 620;
export const stopX = i => 430 + i * GAP;

function traveller(g, x, y, s, phase, moving, color, time, face = 1) {
  g.save(); g.translate(x, y); g.scale(s * face, s); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(30,18,50,.28)'; g.beginPath(); g.ellipse(-8, 2, 26, 4.5, 0, 0, 7); g.fill();
  const bob = moving ? Math.abs(Math.cos(phase)) * 2.6 : Math.sin(time * 2) * 0.7;
  const leg = (ph, c) => {
    const a = moving ? Math.sin(ph) * 0.55 : 0.07 * Math.sign(Math.sin(ph) || 1), bend = moving ? Math.max(0, Math.cos(ph)) * 0.8 : 0;
    const kx = Math.sin(a) * 15, ky = -29 - bob + Math.cos(a) * 15, fx = kx + Math.sin(a - bend) * 15, fy = Math.min(-1, ky + Math.cos(a - bend) * 15);
    g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -30 - bob); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
    g.strokeStyle = '#1d1230'; g.lineWidth = 6; g.beginPath(); g.moveTo(fx - 1, fy); g.lineTo(fx + 6, fy); g.stroke();
  };
  leg(phase + Math.PI, '#33244c'); 
  g.translate(0, -bob);
  g.fillStyle = '#1aa39f'; g.beginPath(); g.roundRect(-24, -62, 17, 29, 6); g.fill(); // backpack
  g.fillStyle = '#117a78'; g.beginPath(); g.roundRect(-24, -45, 17, 12, 5); g.fill();
  g.fillStyle = '#7c5cc4'; g.beginPath(); g.roundRect(-25, -68, 19, 8, 4); g.fill();
  g.translate(0, bob); leg(phase, '#46325f'); g.translate(0, -bob);
  g.fillStyle = color; g.beginPath(); g.moveTo(-11, -62); g.quadraticCurveTo(0, -69, 10, -62); g.lineTo(13, -27); g.quadraticCurveTo(0, -22, -13, -27); g.closePath(); g.fill();
  g.fillStyle = 'rgba(30,18,50,.2)'; g.beginPath(); g.moveTo(-11, -62); g.lineTo(-3, -64); g.lineTo(-4, -24.5); g.lineTo(-13, -27); g.closePath(); g.fill();
  const swing = moving ? Math.sin(phase + Math.PI) * 0.6 : 0.12;
  g.strokeStyle = color; g.lineWidth = 7.5; g.beginPath(); g.moveTo(1, -57); g.lineTo(1 + Math.sin(swing) * 13, -57 + Math.cos(swing) * 13); g.stroke();
  g.strokeStyle = 'rgba(30,18,50,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-3, -55); g.lineTo(-3 + Math.sin(swing) * 13, -55 + Math.cos(swing) * 13); g.stroke();
  g.strokeStyle = '#a8694a'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(1 + Math.sin(swing) * 14, -57 + Math.cos(swing) * 14); g.lineTo(3 + Math.sin(swing + 0.35) * 24, -57 + Math.cos(swing + 0.35) * 24); g.stroke();
  const wave = Math.sin(time * 5) * 3, scarf = color === '#fff' ? '#7c5cc4' : '#fff';
  g.strokeStyle = scarf; g.lineWidth = 6; g.beginPath(); g.moveTo(-3, -64); g.quadraticCurveTo(-16, -70 + wave, -28, -63 - wave); g.stroke();
  g.fillStyle = '#a8694a'; g.beginPath(); g.arc(3, -77, 11, 0, 7); g.fill(); g.beginPath(); g.arc(13.5, -75.5, 2.4, 0, 7); g.fill();
  g.fillStyle = '#1d1230'; g.beginPath(); g.arc(0.5, -80, 11.6, 2.5, 5.7); g.quadraticCurveTo(5, -83, -3, -72); g.fill(); g.beginPath(); g.arc(-10, -86, 5, 0, 7); g.fill();
  g.beginPath(); g.arc(8.5, -77, 1.4, 0, 7); g.fill();
  g.lineWidth = 7; g.strokeStyle = scarf; g.beginPath(); g.moveTo(-5, -65); g.lineTo(7, -65); g.stroke();
  g.restore();
}
function dog(g, x, y, s, phase, moving, time, tilt, face = 1) {
  g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s * face, s); g.lineCap = 'round';
  g.fillStyle = 'rgba(30,18,50,.25)'; g.beginPath(); g.ellipse(-4, 2, 24, 3.5, 0, 0, 7); g.fill();
  const leg = (hx, ph, c) => { const a = moving ? Math.sin(ph) * 0.7 : 0; g.strokeStyle = c; g.lineWidth = 4.6; g.beginPath(); g.moveTo(hx, -15); g.lineTo(hx + Math.sin(a) * 13, -15 + Math.cos(a) * 13); g.stroke(); };
  leg(-11, phase + 2, '#c9a184'); leg(12, phase + 5, '#c9a184');
  const wag = Math.sin(time * (moving ? 14 : 8)) * 5;
  g.strokeStyle = '#fff3e4'; g.lineWidth = 5; g.beginPath(); g.moveTo(-15, -21); g.quadraticCurveTo(-24, -26, -23 + wag, -36); g.stroke();
  g.fillStyle = '#fff3e4'; g.beginPath(); g.roundRect(-19, -26, 38, 14, 7); g.fill();
  g.fillStyle = '#b8683d'; g.beginPath(); g.ellipse(-5, -23, 9, 4.6, 0, 0, 7); g.fill();
  leg(-14, phase, '#fff3e4'); leg(15, phase + 3, '#fff3e4');
  g.fillStyle = '#fff3e4'; g.beginPath(); g.arc(22, -31, 8.4, 0, 7); g.fill(); g.beginPath(); g.roundRect(23, -32, 14, 7.5, 3.6); g.fill();
  g.fillStyle = '#b8683d'; g.beginPath(); g.ellipse(17.5, -31, 4.2, 8, 0.25, 0, 7); g.fill();
  g.fillStyle = '#1d1230'; g.beginPath(); g.arc(36, -30.5, 2.3, 0, 7); g.arc(25, -33.5, 1.4, 0, 7); g.fill();
  g.restore();
}

/** The traveller at world position v.x, with the land drawn around them. */
export function drawWalk(g, W, H, floor, p, v) {
  const u = clamp(Math.min(W / 760, floor / 330), 0.62, 1.25), ax = W * (W < 600 ? 0.36 : 0.4), gy = floor - 44 * u, L = clamp(v.light);
  const climb = (0.03 + p.steep * 0.4) * Math.min(1, (floor * 0.42) / ((W - ax) * 0.4));
  const ground = x => -(x * climb) - (Math.sin(x * 0.0061) * 15 + Math.sin(x * 0.0143 + 1) * 6) * (0.6 + p.steep * 0.5);
  const sx = x => (x - v.x) * u + ax, sy = x => (ground(x) - ground(v.x)) * u + gy;
  sky(g, W, floor, L);
  const sunAt = { x: W * SUN.x, y: floor * lerp(SUN.low, SUN.high, L), r: 34 * u };
  sun(g, sunAt.x, sunAt.y, sunAt.r, L);
  const drift = v.time * 5 + v.x * 0.05;
  for (let i = 0; i < 7; i++) cloud(g, W + 120 - ((drift * (0.7 + rand(i) * 0.6) + i * 260 + 90) % (W + 320)), floor * (0.13 + rand(i + 20) * 0.26), u * (0.7 + rand(i + 5) * 0.8), L, clamp(1.2 - L * 1.15 - i * 0.04 + (i < 2 ? 0.3 : 0), 0, 0.95));
  if (L > 0.62) { g.strokeStyle = rgb(dark(mood(L, 'top'), 0.6), (L - 0.62) * 2.4); g.lineWidth = 2; for (let i = 0; i < 4; i++) { const bx = ((v.time * 22 + i * 47) % (W + 160)) - 80, by = floor * 0.3 + (i % 2) * 18 + i * 5, f = Math.sin(v.time * 7 + i) * 4; g.beginPath(); g.moveTo(bx - 9, by - f); g.quadraticCurveTo(bx - 3, by - 4, bx, by); g.quadraticCurveTo(bx + 3, by - 4, bx + 9, by - f); g.stroke(); } }
  const ridge = (x, s) => Math.abs(Math.sin(x * 0.0042 + s)) * 0.6 + Math.abs(Math.sin(x * 0.0097 + s * 2)) * 0.4, roll = (x, s) => Math.sin(x * 0.006 + s) * 0.5 + Math.sin(x * 0.0131 + s * 3) * 0.3;
  const lift = floor * (0.06 + p.steep * 0.05);
  land(g, W, H, x => floor * 0.74 - ridge(x / u + v.x * 0.06, 1) * floor * (0.14 + p.steep * 0.42), rgb(pale(mood(L, 'far'), 0.25)));
  land(g, W, H, x => floor * 0.77 - lift * 0.3 - roll(x / u + v.x * 0.16, 2) * floor * 0.09 - ((x - ax) * climb * 0.35), rgb(mood(L, 'far')));
  land(g, W, H, x => floor * 0.84 - roll(x / u + v.x * 0.34, 5) * floor * 0.07 - ((x - ax) * climb * 0.65), rgb(mood(L, 'mid')));
  const from = v.x - ax / u - 80, to = v.x + (W - ax) / u + 80;
  const back = x => sy(x) - 26 * u;
  land(g, W, H, x => back((x - ax) / u + v.x), rgb(mood(L, 'near')));
  for (let i = Math.floor(from / 74); i * 74 < to; i++) {
    const x = i * 74 + rand(i) * 46, r = rand(i * 5 + 1), y = back(x) + 5 * u + rand(i + 9) * 8 * u;
    if (STOP_NEAR(x)) continue;
    if (i % 4 === 0) stone(g, sx(x), y, u * 1.05 * pop(smooth((p.stones - r * 0.8) * 5)), L, i);
    else if (i % 4 === 2) flower(g, sx(x), y, u * 1.3 * smooth((p.bloom - 0.2 - r * 0.5) * 5), i);
    else tree(g, sx(x), y, u * (0.9 + r * 0.6) * pop(smooth((p.bloom - r * 0.85 + 0.06) * 6)), L, rand(i * 2));
  }
  // Road, seen from the side.
  const strip = (a, b, c) => { g.beginPath(); for (let x = from; x <= to; x += 12) g.lineTo(sx(x), sy(x) + a * u); for (let x = to; x >= from; x -= 12) g.lineTo(sx(x), sy(x) + b * u); g.closePath(); g.fillStyle = c; g.fill(); };
  strip(-13, 16, rgb(mood(L * 0.5 + 0.4, 'road'))); strip(16, 23, rgb(dark(mood(L * 0.5 + 0.4, 'road'), 0.35)));
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 3 * u; g.lineCap = 'butt';
  for (let k = Math.floor(from / 58) * 58; k < to; k += 58) { g.beginPath(); g.moveTo(sx(k), sy(k) + 2 * u); g.lineTo(sx(k + 28), sy(k + 28) + 2 * u); g.stroke(); }
  land(g, W, H, x => sy((x - ax) / u + v.x) + 23 * u, rgb(mood(L, 'ground')));
  v.signs.forEach((text, i) => {
    const x = sx(stopX(i) + 64), y = sy(stopX(i) + 64) - 12 * u;
    if (x < -120 || x > W + 120) return;
    g.font = `700 ${21 * u}px ${SIGN}`; const w = g.measureText(text).width + 26 * u, h = 32 * u;
    g.fillStyle = '#4a3560'; g.fillRect(x - 3 * u, y - 82 * u, 6 * u, 82 * u);
    g.fillStyle = 'rgba(30,18,50,.35)'; g.beginPath(); g.roundRect(x - w / 2 + 3, y - 97 * u + 3, w, h, 5 * u); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - w / 2, y - 97 * u, w, h, 5 * u); g.fill();
    g.fillStyle = v.color; g.fillRect(x - w / 2 + 5 * u, y - 70.5 * u, w - 10 * u, 2.5 * u);
    g.fillStyle = PLUM; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y - 82 * u);
  });
  const tilt = Math.atan2(sy(v.x) - sy(v.x - 62), 62 * u);
  dog(g, sx(v.x - 62), sy(v.x - 62) + 4 * u - v.hop * 38 * u, u * 0.95, v.x * 0.085, v.moving, v.time, tilt);
  traveller(g, sx(v.x), sy(v.x) + 3 * u, u * 1.12, v.x * 0.052, v.moving, v.color, v.time);
  sinkIntoNight(g, W, H, floor);
  if (L < 0.24) { g.strokeStyle = `rgba(225,215,240,${(0.24 - L) * 2})`; g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < 70; i++) { const x = rand(i) * (W + 80), y = ((rand(i + 100) + v.time * (0.9 + rand(i) * 0.4)) % 1) * floor * 1.1; g.moveTo(x, y); g.lineTo(x - 5, y + 15); } g.stroke(); }
  p.fog.forEach((f, i) => {
    if (f < 0.02) return;
    for (let k = 0; k < 5; k++) {
      const y = sy(stopX(i) + (k - 2) * 135) - (34 + (k % 2) * 58) * u;
      puff(g, sx(stopX(i) + 40 + (k - 2) * 135 + Math.sin(v.time * 0.35 + k * 2) * 34), y, 215 * u, 92 * u, f * 0.72 * clamp((floor - y) / (92 * u))); // thins out before it reaches the words
    }
  });
  if (v.grab > 0.02) { // the ring that says the sun can be moved
    const { x, y, r } = sunAt, out = r * 1.42 + Math.sin(v.time * 3) * 3;
    g.save(); g.globalAlpha = v.grab; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = rgb(mood(L, 'sun')); g.fill(); // in front of hills and fog while it can be moved
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.arc(x, y, out, 0, 7); g.stroke();
    for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x - 7, y + k * (out + 9)); g.lineTo(x, y + k * (out + 16)); g.lineTo(x + 7, y + k * (out + 9)); g.stroke(); }
    g.restore();
  }
  return { sun: sunAt, dog: { x: sx(v.x - 62), y: sy(v.x - 62) - 18 * u, s: u } };
}
const STOP_NEAR = x => { const i = Math.round((x - 494) / GAP); return i >= 0 && i < 6 && Math.abs(x - stopX(i) - 64) < 48; };
