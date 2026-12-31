import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, inside, isStale } from '../public/load.js';
import { stopDistance, stopTime, travelled, verdict, gradeOf, along, timeFor, SNOW } from '../public/brake.js';
const D = JSON.parse(readFileSync(new URL('../public/tires.json', import.meta.url)));
const by = (n) => D.tires.find((t) => t.name === n);
test('1등급과 4등급의 차이가 제조사 안내 범위(최대 18m, 30%) 안에 있다', () => {
  const gap = stopDistance(4) - stopDistance(1);
  assert.ok(gap > 15 && gap <= 18, gap); assert.ok(gap / stopDistance(4) <= 0.3);
});
test('등급이 낮을수록 더 가고, 멈춘 뒤에는 움직이지 않는다', () => {
  for (const g of [1, 2, 3]) assert.ok(stopDistance(g) < stopDistance(g + 1));
  assert.equal(travelled(3, 0), 0); assert.equal(travelled(3, 99), stopDistance(3));
  assert.ok(Math.abs(travelled(3, stopTime(3) - 1e-6) - stopDistance(3)) < 0.01);
});
test('같은 등급이면 더 밀리는 쪽을 만들지 않는다', () => {
  const t = { sizes: { a: [3] } }; assert.deepEqual(verdict(t, t, 'a'), { gap: 0, longer: null });
});
test('등급이 섞여 있으면 낮은 쪽을 쓴다', () => assert.equal(gradeOf({ sizes: { a: [2, 4] } }, 'a'), 4));
test('제조사 페이지에서 직접 본 값과 같다', { skip: !by('다이나프로 HP3') || !by('다이나프로 HPX') }, () => {
  assert.equal(gradeOf(by('다이나프로 HP3'), '235/55R19'), 4); assert.equal(gradeOf(by('다이나프로 HPX'), '235/55R19'), 3);
});
test('모든 제품에 질문 링크가 있고 등급은 1~4다', () => {
  for (const t of D.tires) { assert.ok(t.quote.slug && t.quote.ai, t.name); for (const g of Object.values(t.sizes).flat()) assert.ok(g >= 1 && g <= 4); }
});
test('속도가 두 배면 제동거리는 네 배다', () => assert.ok(Math.abs(stopDistance(3, 100) / stopDistance(3, 50) - 4) < 1e-9));
test('빈 자료로는 배포하지 않는다', () => { assert.ok(D.tires.length > 0 && D.answers > 0 && D.week); });
test('느린 응답, 오류, 빈 자료를 구분해 알린다', async () => {
  const ok = (d) => async () => ({ ok: true, json: async () => d });
  assert.equal((await load('x', { get: ok({ tires: [1] }) })).tires.length, 1);
  await assert.rejects(load('x', { get: ok({ tires: [] }) }), /비어/);
  await assert.rejects(load('x', { get: async () => ({ ok: false, status: 503 }) }), /503/);
  await assert.rejects(load('x', { get: async () => { throw new TypeError('x'); } }), /인터넷/);
  await assert.rejects(load('x', { get: async () => { throw Object.assign(new Error('x'), { name: 'TimeoutError' }); } }), /늦어요/);
  await assert.rejects(load('x', { get: async () => ({ ok: true, json: async () => { throw new SyntaxError('x'); } }) }), /깨져서/);
  let slow = 0;
  await load('x', { slow: 5, onSlow: () => { slow++; }, get: () => new Promise((r) => { setTimeout(() => r({ ok: true, json: async () => ({ tires: [1] }) }), 30); }) });
  assert.equal(slow, 1);
});
test('첫 HTML의 자료가 비었거나 깨졌으면 쓰지 않는다', () => {
  assert.equal(inside('{"tires":[]}'), null); assert.equal(inside('{"ti'), null); assert.equal(inside('{"tires":[1]}').tires.length, 1);
});
test('9일이 지난 자료는 오래됐다고 본다', () => {
  assert.equal(isStale('2026-12-27', Date.parse('2027-01-03')), false); assert.equal(isStale('2026-12-27', Date.parse('2027-01-06')), true);
});
test('눈길은 시험한 거리에서 정확히 멈춘다', () => {
  for (const d of SNOW.dist) { assert.equal(along(d, 99, SNOW.kmh), d); assert.ok(Math.abs(along(d, timeFor(d, SNOW.kmh) - 1e-6, SNOW.kmh) - d) < 0.01); }
  assert.equal(Math.round(SNOW.dist[0] - SNOW.dist[1]), 19);
});
test('겨울 답변에서 센 수는 답변 수를 넘지 않는다', () => {
  const S = JSON.parse(readFileSync(new URL('../public/snow.json', import.meta.url)));
  assert.ok(S.answers > 0 && S.mark <= S.answers && S.chain <= S.answers); for (const t of S.tires) assert.ok(t.said >= 1 && t.said <= S.answers, t.name);
});
test('AI 추천 1위가 꼴찌 등급인 크기 수를 다시 세어도 같다', () => {
  const count = (skip) => {
    const by = {}; let n = 0, low = 0, high = 0;
    for (const t of D.tires) if (!t.summer && t.name !== skip) for (const s of Object.keys(t.sizes)) (by[s] ??= []).push({ said: t.said, g: gradeOf(t, s) });
    for (const l of Object.values(by)) {
      const g = l.map((x) => x.g), most = Math.max(...l.map((x) => x.said)), first = l.filter((x) => x.said === most);
      if (l.length < 3 || new Set(g).size < 2 || first.length > 1) continue;
      n++; low += first[0].g === Math.max(...g); high += first[0].g === Math.min(...g);
    }
    return { n, low, high };
  };
  const { n, low, high, luck, lead, rest } = D.top;
  assert.deepEqual(count(), { n, low, high }); assert.deepEqual(count(lead), { n: rest.n, low: rest.low, high: rest.high }); assert.ok(luck > 0 && luck < n);
});
test('지난 3주와 견주는 횟수는 이번 주 횟수를 넘지 않는다', () => { for (const t of D.tires) assert.ok(t.now <= t.said && t.was >= 0, t.name); });
