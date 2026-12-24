import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/model.js';

const road = (...vs) => vs.map(v => ({ v, note: '' }));

test('answers shape the land', () => {
  const s = m.shapeOf(road(4, 0, 4, 0, 2, 4));
  assert.deepEqual([s.bloom, s.stones, s.steep, s.light], [1, 0, 1, [0, 0.5, 1]]);
  assert.deepEqual(s.fog, [0, 0, 0, 0, 0, 0]);
});
test('an unknown becomes fog, and an unanswered stop does not', () => {
  assert.deepEqual(m.shapeOf([{ v: null }, undefined]).fog, [1, 0, 0, 0, 0, 0]);
  assert.deepEqual(m.fogStops(road(1, null, 1, 1, 1, null)), [1, 5]);
});
test('a road is walked only when every stop has an answer', () => {
  assert.equal(m.isWalked(road(1, 1, 1, 1, 1)), false);
  assert.equal(m.isWalked(road(1, 1, 1, null, 1, 1)), true);
});
test('every possible road gets a true description', () => {
  const vs = [null, 0, 1, 2, 3, 4];
  for (const d of vs) for (const mo of vs) for (const y of vs) for (const b of vs) {
    const s = m.describe(road(2, 2, b, d, mo, y));
    assert.match(s, /^[A-Z].*\.$/);
    assert.ok(!/undefined|null/.test(s));
    if ([d, mo, y].includes(null)) assert.match(s, /fog/);
    if (/Bright the whole/.test(s)) assert.ok(Math.min(d, mo, y) >= 3);
    if (/Dark the whole/.test(s)) assert.ok(Math.max(d, mo, y) <= 1);
    if (/brighter|bright later|eases/.test(s)) assert.ok(y > d);
    if (/Bright at first/.test(s)) assert.ok(d >= 3 && y < d);
    assert.equal(/steep/.test(s), b !== null && b >= 3);
  }
});
test('the coin is fair', () => {
  let ones = 0;
  for (let i = 0; i < 20000; i++) ones += m.flip();
  assert.ok(Math.abs(ones - 10000) < 500, `${ones} of 20000`); // about 7 standard deviations
});
test('the reading names the right road', () => {
  const names = ['Stay', 'Go'];
  assert.match(m.reading('relief', 1, names), /“Go” and you were relieved/);
  assert.match(m.reading('sink', 1, names), /may want “Stay”/);
  assert.match(m.reading('none', 0, names, 2), /fog/);
  assert.doesNotMatch(m.reading('none', 0, names, 0), /fog/);
});
test('months are added without skipping short ones', () => {
  assert.equal(m.addMonths('2026-08-31', 6), '2027-02-28');
  assert.equal(m.addMonths('2026-12-24', 1), '2027-01-24');
  assert.equal(m.addMonths('2027-12-31', 2), '2028-02-29');
  assert.equal(m.canOpen({ openAt: '2027-06-24' }, '2027-06-23'), false);
  assert.equal(m.canOpen({ openAt: '2027-06-24' }, '2027-06-24'), true);
});
const letter = { id: 'x1', q: 'Stay or go?', a: 'රැකියාව', b: 'வெளிநாடு 🌍', roads: [road(1, 2, 3, 4, 0, null), road(0, 0, 0, 0, 0, 0)],
  coin: 1, felt: 'sink', chose: 0, text: 'Dear me,\n“hello”', sealedAt: '2026-12-24', openAt: '2027-06-24', outcome: null };
test('a letter survives its link, in any script', () => {
  const s = m.pack(letter);
  assert.match(s, /^[\w-]+$/);
  assert.deepEqual(m.unpack(s), letter);
});
test('broken or hostile links are refused or cleaned', () => {
  for (const s of ['', '%%%', 'abc', m.pack({}), m.pack({ ...letter, openAt: 'soon' }), m.pack({ ...letter, a: 5 }), m.pack(null)]) assert.equal(m.unpack(s), null);
  const c = m.unpack(m.pack({ ...letter, id: '"><img>', chose: 9, coin: 'x', extra: 1, roads: [[{ v: 99 }], 'no'], text: 'a'.repeat(9999) }));
  assert.equal(c.id, 'img'); assert.equal(c.chose, null); assert.equal(c.coin, null); assert.equal(c.extra, undefined);
  assert.equal(c.roads[0][0].v, null); assert.equal(c.roads[1].length, 6); assert.equal(c.text.length, 4000);
});
test('calendar lines stay within 75 bytes and unfold to the link', () => {
  const link = 'https://example.com/#letter-' + 'a'.repeat(900);
  const f = m.calendarFile(letter, link, new Date(Date.UTC(2026, 11, 24, 1, 2, 3)));
  for (const l of f.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75);
  assert.ok(f.replace(/\r\n /g, '').includes(`DESCRIPTION:${link}\r\n`));
  assert.ok(f.includes('DTSTAMP:20261224T010203Z') && f.includes('DTSTART;VALUE=DATE:20270624'));
});
test('a crisis is not put to a coin, and everyday choices are', () => {
  for (const s of ['should I kill myself', 'end my life', 'suicide?', 'I want to die']) assert.ok(m.needsPerson(s), s);
  for (const s of ['Quit my job or stay', 'Dye my hair', 'Diet or gym', 'End my lease', 'Kill the project']) assert.ok(!m.needsPerson(s), s);
});
