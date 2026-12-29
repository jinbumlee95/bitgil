import test from 'node:test';
import assert from 'node:assert/strict';
import { pedal } from '../public/tilt.js';
// 60분의 1초마다 각도를 넣고, 밟은 횟수를 센다
const run = (deg, sec) => { const p = pedal(); let n = 0; for (let i = 0; i <= sec * 60; i++) n += p(deg(i / 60), i * 1000 / 60); return n; };
test('앞으로 확 기울이면 한 번만 밟는다', () => assert.equal(run((t) => 55 - Math.min(30, Math.max(0, t - 1) * 120), 3), 1));
test('손떨림, 천천히 눕히기, 뒤로 젖히기는 밟은 것이 아니다', () => {
  assert.equal(run((t) => 55 + 5 * Math.sin(t * 20), 5), 0); assert.equal(run((t) => 55 - t * 10, 4), 0); assert.equal(run((t) => 30 + Math.min(50, t * 150), 2), 0);
});
test('누워서 들어도(180도를 넘어가도) 잘못 밟지 않는다', () => assert.equal(run((t) => { const d = 178 + 4 * Math.sin(t * 9); return d > 180 ? d - 360 : d; }, 4), 0));
