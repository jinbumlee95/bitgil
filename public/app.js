import { stopDistance, gradeOf, verdict, along, timeFor, SNOW } from './brake.js';
import { inside, loadOnScreen, renew, isStale } from './load.js'; // 첫 HTML의 자료, 느림·오류·빈 자료 안내
import { canTilt, listen } from './tilt.js'; // 폰을 앞으로 기울여 밟기
const $ = (s) => document.querySelector(s);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const cv = $('#c'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const here = new URLSearchParams(location.search), base = document.body.dataset, snow = base.mode === 'snow'; // 눈길 화면은 시험값 두 개만 쓴다
const YELLOW = '#ffc52e', FONT = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const store = { get() { try { return JSON.parse(localStorage.getItem('bitgil')); } catch { return null; } }, set(v) { try { localStorage.setItem('bitgil', JSON.stringify(v)); return true; } catch { return false; } } };

let D, size = here.get('s') || base.size, pair = [here.get('a') || base.a, here.get('b') || base.b], kmh = [50, 80, 100].includes(+here.get('v')) ? +here.get('v') : 80;
let state = 'load', from = 0, startX = 0, now = 0, W = 0, HH = 0, signalAt = 0, reaction = null, touched = false, better = null;
const tire = (i) => D.tires.find((t) => t.name === pair[i]);
const grade = (i) => gradeOf(tire(i), size);
const v = () => kmh / 3.6;
const stopAt = (i) => (snow ? SNOW.dist[i] : stopDistance(grade(i), kmh));

const badge = (n) => el('b', { className: `g g${n}`, textContent: `${n}등급` });
function line(s) { $('#line').replaceChildren(...s.split('\n').flatMap((x, i) => (i ? [el('br'), x] : [x]))); }
const TITLE = $('#line').innerHTML.replace('<br>', '\n'); // 첫 HTML의 제목으로 되돌아간다
const opening = () => { line(TITLE); $('#what').textContent = snow ? '시속 40km, 한국타이어 시험 기준' : hint(); };
// 그 크기에서 이번 주 가장 많이 추천된 제품의 자리. 공동 1위거나 고른 두 개에 없으면 -1
function lead() { const have = D.tires.filter((t) => t.sizes[size]), m = Math.max(...have.map((t) => t.said)), l = have.filter((t) => t.said === m); return l.length > 1 ? -1 : pair.indexOf(l[0].name); }
// 새로 생긴 질문에도 나온 제품은 지난주와 바로 견줄 수 없어 이번 주 횟수만 알린다.
const trend = (t) => `이번 주 AI 추천 ${t.said}번${t.now === t.said ? `, 지난 3주 평균 ${t.was}번` : ''}`;
function hint() {
  const mine = store.get()?.tire, i = lead();
  if (mine && pair.includes(mine)) return `내 타이어, ${trend(D.tires.find((t) => t.name === mine))}`;
  if (i >= 0) return `${i ? '흰' : '파란'} 차가 이 크기의 AI 추천 1위예요`;
  return tire(0).wet && tire(1).wet ? '둘 다 AI가 빗길에 좋다던 타이어예요' : '둘 다 AI가 추천한 타이어예요';
}
function arm() { signalAt = calm ? Infinity : now + 2.5 + Math.random() * 2.5; }
// 시트의 두 칸: 멈추기 전에는 등급을 가려 두고, 멈추면 등급과 거리를 보여 준다.
function result(open) {
  if (snow) { ['#ra', '#rb'].forEach((q, i) => $(q).replaceChildren(el('b', { className: open ? `g g${i ? 1 : 3}` : 'g', textContent: open ? ['조심', '알맞아요'][i] : '눈길 ?' }), el('em', { textContent: open ? `${stopAt(i).toFixed(1)}m` : '' }))); return; }
  ['#ra', '#rb'].forEach((q, i) => $(q).replaceChildren(open ? badge(grade(i)) : el('b', { className: 'g', textContent: '?등급' }), open ? el('em', { textContent: `${Math.round(stopDistance(grade(i), kmh))}m` }) : el('small', { textContent: `AI 추천 ${tire(i).said}번` }))); }
let tilting = false, offer = !calm && canTilt(); // 기울여 밟는 중인지, 권할 수 있는지
async function tilt() {
  tilting = await listen(() => { if (state === 'run' && now >= signalAt) brake(); }); // 빨간불이 켜진 뒤에만 밟힌다
  offer = tilting; reset();
  $('#what').textContent = tilting ? '빨간불이 켜지면 폰 위쪽을 앞으로 확 기울이세요' : '기울기를 못 읽었어요. 버튼으로 밟아요';
}
function reset() {
  state = 'run'; from = now; startX = 0; reaction = null; arm(); opening();
  $('#pedal').textContent = tilting ? '기울이거나 눌러서 밟기' : '브레이크 밟기'; $('#pedal').disabled = false; $('#tilt').hidden = tilting || !offer; $('.cta').className = $('#tilt').hidden ? 'cta' : 'cta half';
  if (!snow) $('#next').hidden = true; $('#swap').hidden = true; result(false); $('#told').textContent = '';
}
const shareUrl = () => (snow ? location.pathname : `${location.pathname}?${new URLSearchParams({ s: size, a: pair[0], b: pair[1], v: kmh })}`);

const source = (q) => el('a', { href: `https://www.genrank.com/ko-kr/q/${q.slug}`, textContent: `${q.ai} 원문`, ariaLabel: `“${q.q}”에 한 ${q.ai} 답 원문` });
function fill() {
  const have = D.tires.filter((t) => t.sizes[size]);
  // 고른 제품이 이 크기에 없으면 등급이 서로 다른 두 제품으로 바꾼다.
  if (!have.some((t) => t.name === pair[0])) pair[0] = (have.find((t) => t.name !== pair[1]) ?? have[0]).name;
  if (!have.some((t) => t.name === pair[1]) || pair[1] === pair[0]) pair[1] = (have.find((t) => t.name !== pair[0] && gradeOf(t, size) !== grade(0)) ?? have.find((t) => t.name !== pair[0])).name;
  ['#na', '#nb'].forEach((id, i) => { $(id).textContent = pair[i]; });
  ['#a', '#b'].forEach((id, i) => { $(id).replaceChildren(...have.map((t) => el('option', { value: t.name, textContent: t.name, selected: t.name === pair[i] }))); });
  $('#said').replaceChildren(...[0, 1].map((i) => {
    const t = tire(i), q = t.quote;
    return el('article', {}, el('h3', {}, t.name, ' ', badge(grade(i)), t.summer ? el('small', { textContent: ' 여름용' }) : ''),
      el('p', { textContent: q.text ? `“${q.text}”` : '추천 목록에 이름이 나왔어요.' }),
      el('p', { className: 'by' }, `${D.week} 주 답 ${D.answers}개 중 ${t.said}개에 나와요 · `, source(q)));
  }));
  $('#mixed').textContent = [0, 1].filter((i) => tire(i).sizes[size].length > 1).map((i) => `${tire(i).name}: ${tire(i).sizes[size].join('·')}등급이 함께 있어 낮은 쪽으로 쟀어요.`).join(' ');
  praised();
  if (touched) history.replaceState(null, '', shareUrl());
  reset();
}

// AI가 빗길에 좋다고 한 타이어를 지금 고른 크기의 등급으로 다시 줄 세운다.
function praised() {
  const box = $('#wet'); if (!box) return;
  const all = D.tires.filter((t) => t.wet), have = all.filter((t) => t.sizes[size]).sort((x, y) => gradeOf(x, size) - gradeOf(y, size));
  $('#wet-size').textContent = have.length ? `${size}로 보면` : `${size}에는 없어요. 크기를 바꿔 보세요.`;
  box.replaceChildren(...have.map((t) => el('li', {}, el('button', { type: 'button', onclick: () => { touched = true; if (pair[0] === t.name) pair[0] = pair[1]; pair[1] = t.name; fill(); toTop(); } },
    badge(gradeOf(t, size)), el('span', { textContent: t.name }), el('em', { textContent: `${Math.round(stopDistance(gradeOf(t, size), kmh))}m` })), el('p', {}, el('span', { textContent: `“${t.quote.text}”` }), ' ', source(t.quote)))));
}
const toTop = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });

function brake() {
  if (state === 'load') return;
  if (state !== 'run') return reset();
  if (now >= signalAt) reaction = now - signalAt;
  startX = calm ? 0 : v() * (now - from); state = 'brake'; from = now; $('#tilt').hidden = true; $('.cta').className = 'cta';
  $('.cta').classList.add('on'); navigator.vibrate?.([40, 30, 40, 30, 40, 30, 200]);
  line('밟았어요\n아직 미끄러지는 중이에요'); $('#pedal').textContent = '멈추는 중';
}
function done() {
  state = 'stop'; $('#pedal').textContent = '다시 밟기';
  const r = snow ? { gap: Math.round(SNOW.dist[0] - SNOW.dist[1]), longer: 0 } : verdict(tire(0), tire(1), size, kmh);
  line(r.gap ? `${pair[r.longer]},\n약 ${r.gap}m 더 밀렸어요` : `둘 다 ${grade(0)}등급이라\n차이를 알 수 없어요`);
  $('#what').textContent = !r.gap ? '다른 타이어로 다시 밟아 보세요' : !snow && lead() === r.longer ? `AI 추천 1위가 ${r.gap >= 5 ? `승용차 ${Math.round(r.gap / 4.6)}대만큼` : '횡단보도 하나만큼'} 더 갔어요` : r.gap >= 5 ? `승용차 약 ${Math.round(r.gap / 4.6)}대 길이예요` : '짧아도 횡단보도 앞에선 커요';
  result(true);
  if (snow) { $('#swap').textContent = '내 타이어는 괜찮을까?'; $('#swap').hidden = false; $('.cta').className = 'cta two'; } else after();
}
// 멈춘 뒤 이어서 할 일
function after() {
  const best = Math.min(grade(0), grade(1)), have = D.tires.filter((t) => t.sizes[size] && !pair.includes(t.name));
  const top = have.filter((t) => gradeOf(t, size) < best).sort((x, y) => x.summer - y.summer || gradeOf(x, size) - gradeOf(y, size) || y.said - x.said);
  better = top[0] ?? (grade(0) === grade(1) ? have.find((t) => grade(0) !== gradeOf(t, size)) : null) ?? null;
  $('#react').hidden = reaction === null;
  if (reaction !== null) $('#react').textContent = `빨간불에 ${reaction.toFixed(2)}초 만에 밟았어요. 그사이 간 ${Math.round(v() * reaction)}m는 빼고 쟀어요.`;
  $('#swap').hidden = !better && !$('#top');
  if (top[0]) {
    const g1 = gradeOf(better, size);
    $('#next-h').textContent = `${size}에는 ${g1}등급도 있어요`;
    $('#next-p').textContent = `${better.name}, 약 ${Math.round(stopDistance(best, kmh) - stopDistance(g1, kmh))}m 더 먼저 서요.${better.summer ? ' 여름용이라 겨울엔 맞지 않아요.' : ''}`;
  } else { $('#next-h').textContent = `이 크기에선 ${best}등급이 최고예요`; $('#next-p').textContent = `이 크기의 AI 추천 ${have.length + 2}개를 견줬어요.${[0, 1].some((i) => tire(i).summer && grade(i) === best) ? ' 여름용은 겨울에 맞지 않아요.' : ''}`; }
  if (better) $('#swap').textContent = top[0] ? `${gradeOf(better, size)}등급 끼워 보기` : '다른 등급 끼워 보기';
  else $('#swap').textContent = '다른 크기도 그럴까?';
  $('.cta').className = $('#swap').hidden ? 'cta' : 'cta two';
  $('#next').hidden = false;
}
// 멈춘 도로를 오려 결과 그림 한 장을 만든다.
async function picture() {
  const k = cv.width / W, y = Math.max(0, TOP - 6), h = HH - LAP - y; if (state !== 'stop' || h < 80) return null;
  const c = el('canvas', { width: 1080, height: Math.round(510 + h * 1080 / W) }), p = c.getContext('2d');
  p.fillStyle = YELLOW; p.fillRect(0, 0, 1080, c.height); p.drawImage(cv, 0, y * k, cv.width, h * k, 0, 510, 1080, c.height - 510); p.fillStyle = '#1a1c20';
  const put = (s, size, w, yy) => { do p.font = `${w} ${size--}px ${FONT}`; while (p.measureText(s).width > 960); p.fillText(s, 60, yy); };
  put(snow ? '눈길 몇 미터' : `빗길 몇 미터, 시속 ${kmh}km`, 36, 700, 92); $('#line').innerText.split('\n').forEach((s, i) => put(s, 92, 800, 218 + i * 112)); put($('#what').textContent, 38, 600, 394); put('www.jblee.app/bitgil  출처: GenRank.com', 28, 600, 464);
  const b = await new Promise((r) => { c.toBlob(r, 'image/png'); }); return b && new File([b], 'bitgil.png', { type: 'image/png' });
}
async function share() {
  const url = new URL(shareUrl(), location.href).href, text = $('#line').innerText.replace(/\n/g, ' '), plain = () => copy(`${text} ${url}`, '결과 주소를 복사했어요.');
  if (!navigator.share) return plain();
  try { const file = await picture(), data = { title: document.title, text, url }; if (file && navigator.canShare?.({ files: [file] })) data.files = [file]; await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') plain(); } // 직접 닫았을 때만 조용히 넘어간다
}
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); $('#told').textContent = ok; } catch { $('#told').textContent = text; } }

// 내 타이어: 이 기기에만 저장하고, 다시 오면 새 추천과 견줘 준다.
function mine() {
  const m = store.get(), box = $('#mine-now'), list = D.tires.filter((t) => m && t.sizes[m.size]);
  $('#mine-t').replaceChildren(el('option', { value: '', textContent: '목록에 없음' }), ...D.tires.filter((t) => t.sizes[size]).map((t) => el('option', { value: t.name, textContent: t.name, selected: m?.tire === t.name })));
  $('#mine-del').hidden = !m; box.hidden = !m;
  if (!m || !list.length) { box.hidden = true; return; }
  const t = list.find((x) => x.name === m.tire), gr = t ? gradeOf(t, m.size) : null, up = t ? list.filter((x) => gradeOf(x, m.size) < gr) : [];
  const fresh = m.week !== D.week ? list.filter((x) => !m.seen.includes(x.name)) : [];
  box.replaceChildren(el('b', { textContent: t ? `내 타이어 ${t.name}, ${m.size} ${gr}등급. ` : `내 타이어 크기 ${m.size}. ` }),
    t ? `${trend(t)}이에요. ` : '', t ? (up.length ? `더 잘 서는 추천이 ${up.length}개 있어요. ` : '추천 중 가장 높은 등급이에요. ') : `추천 타이어 ${list.length}개가 맞아요. `,
    fresh.length ? `새로 나온 추천: ${fresh.map((x) => x.name).join(', ')}.` : '');
  if (fresh.length || m.week !== D.week) store.set({ ...m, week: D.week, seen: list.map((x) => x.name) });
}
// build.py가 만든 달력 파일을 연다. 아이폰 사파리에서 일정 추가 화면이 바로 뜬다.
const calendar = () => { location.href = new URL('tire-check.ics', import.meta.url).href; };

// 위에서 본 차. x는 폭, y는 길이를 1로 본 좌표다.
const PART = Object.fromEntries(Object.entries({
  body: 'M-.3.01Q0-.015.3.01C.44.02.48.07.485.14L.5.3V.8C.5.93.47.985.38.995Q0 1.012-.38.995C-.47.985-.5.93-.5.8V.3L-.485.14C-.48.07-.44.02-.3.01Z',
  glass: 'M-.4.335Q0 .255.4.335L.345.44Q0 .395-.345.44ZM-.34.745Q0 .775.34.745L.4.845Q0 .895-.4.845ZM-.45.36L-.39.46V.7L-.445.775ZM.45.36L.39.46V.7L.445.775Z',
  crease: 'M-.31.3L-.25.075M.31.3L.25.075M-.3.965Q0 .93.3.965',
  roof: 'M-.29.47Q0 .43.29.47L.27.7Q0 .725-.27.7Z',
  front: 'M-.47.1L-.3.022-.25.04-.43.125ZM.47.1L.3.022.25.04.43.125Z',
  rear: 'M-.485.925L-.22.968V.988L-.41.985ZM.485.925L.22.968V.988L.41.985Z',
  mirror: 'M-.48.345L-.61.36-.6.39-.48.375ZM.48.345L.61.36.6.39.48.375Z',
}).map(([k, d]) => [k, new Path2D(d)]));
const PAINT = [['#3f86bf', '#8cc8f5', '#4a90c8'], ['#b9b3a6', '#fffdf6', '#c9c3b6']];
const grain = (() => { // 아스팔트 결
  const c = el('canvas', { width: 512, height: 512 }), k = c.getContext('2d'); let n = 7; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 26000; i++) { k.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; k.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6); }
  return c;
})();
// 젖은 길에 번지는 빛. 위나 아래로 길게 늘인 둥근 번짐이다.
function glow(cx, y, rx, ry, rgb, a, up) {
  g.save(); g.translate(cx, y); g.scale(rx, up ? -ry : ry);
  const l = g.createRadialGradient(0, .02, 0, 0, .5, .5); for (const [p, k] of [[0, 1], [.25, .62], [.55, .22], [1, 0]]) l.addColorStop(p, `rgba(${rgb},${a * k})`);
  g.fillStyle = l; g.fillRect(-1, 0, 2, 1); g.restore();
}
function car(cx, top, w, h, i, red, hot) {
  const P = (k) => { const p = new Path2D(); p.addPath(PART[k], new DOMMatrix([w, 0, 0, h, cx, top])); return p; }, body = P('body');
  g.save(); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = w * .5; g.shadowOffsetY = w * .12; g.fillStyle = PAINT[i][0]; g.fill(body); g.restore();
  g.fillStyle = PAINT[i][0]; g.fill(P('mirror'));
  const skin = g.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0); skin.addColorStop(0, PAINT[i][0]); skin.addColorStop(.22, PAINT[i][1]); skin.addColorStop(.7, PAINT[i][1]); skin.addColorStop(1, PAINT[i][2]);
  g.fillStyle = skin; g.fill(body);
  const pane = g.createLinearGradient(cx - w / 2, top, cx + w / 2, top + h); pane.addColorStop(0, '#48535f'); pane.addColorStop(.5, '#161b21'); pane.addColorStop(1, '#2d353e');
  g.fillStyle = pane; g.fill(P('glass')); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(P('roof'));
  g.strokeStyle = 'rgba(20,28,36,.2)'; g.lineWidth = 1; g.stroke(P('crease'));
  g.fillStyle = '#fffbe8'; g.fill(P('front'));
  g.save(); if (hot) { g.shadowColor = '#ff3b2b'; g.shadowBlur = w * .5; } g.fillStyle = red; g.fill(P('rear')); g.restore();
}

let TOP = 0, LAP = 0, lampY = 0; // 제목이 도로를 덮는 높이, 시트가 도로를 덮는 높이
function measure(r) {
  const s = $('.say').getBoundingClientRect(), over = s.right > r.left && s.left < r.right && s.top < r.bottom;
  lampY = over ? s.top - r.top + 2 : 20; TOP = over ? s.bottom - r.top : 60; LAP = Math.max(0, r.bottom - $('.sheet').getBoundingClientRect().top);
}
// 도로의 세로 거리와 차 크기는 실제 비율이다.
function draw(tm) {
  now = tm / 1000;
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3);
  if (r.width !== W || r.height !== HH) { W = r.width; HH = r.height; cv.width = W * dpr; cv.height = HH * dpr; }
  measure(r);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let t = now - from;
  if (state === 'brake' && calm) t = 99;
  const D2 = [0, 1].map(stopAt), T = D2.map((d) => timeFor(d, kmh));
  const x = [0, 1].map((i) => (state === 'run' ? (calm ? 0 : v() * t) : startX + (state === 'stop' ? D2[i] : along(D2[i], t, kmh))));
  if (state === 'brake' && t >= Math.max(...T)) done();
  const lit = state === 'run' && now >= signalAt;
  if (lit && !cv.dataset.lit) { cv.dataset.lit = 1; line(tilting ? '빨간불!\n폰을 앞으로 확!' : '빨간불!\n지금 밟으세요'); }
  if (!lit && cv.dataset.lit) delete cv.dataset.lit;
  if (lit && now > signalAt + 3) { arm(); opening(); }
  const gap = Math.abs(D2[0] - D2[1]), cam = Math.min(...x), end = HH - LAP - 18, m = Math.min((end - TOP - 14) / (Math.max(9, gap) + 4.6), 30), foot = end - 4.6 * m;
  const Y = (wx) => foot - (wx - cam) * m, mid = W / 2, side = Math.max(0, (W - 420) / 2), L = side, R = W - side, lane = (R - L) / 2;
  const lo = cam - (HH - foot) / m - 2, hi = cam + foot / m + 2;
  // 젖은 아스팔트, 눈길에서는 다져진 눈과 바퀴 자국
  const [edge, dark, pale] = snow ? ['#74808e', '#5d6977', '#6d7a89'] : ['#1b1f24', '#2a2f36', '#39414b'];
  g.fillStyle = edge; g.fillRect(0, 0, W, HH);
  const wet = g.createLinearGradient(L, 0, R, 0); for (const [p, c] of [[0, dark], [.25, pale], [.5, dark], [.75, pale], [1, dark]]) wet.addColorStop(p, c);
  g.fillStyle = wet; g.fillRect(L, 0, R - L, HH);
  if (snow) {
    for (const c of [mid - lane / 2, mid + lane / 2]) for (const p of [-.36, .36]) { const u = c + 1.95 * m * p, z = .5 * m, k = g.createLinearGradient(u - z, 0, u + z, 0); k.addColorStop(0, 'rgba(40,48,58,0)'); k.addColorStop(.5, 'rgba(40,48,58,.5)'); k.addColorStop(1, 'rgba(40,48,58,0)'); g.fillStyle = k; g.fillRect(u - z, 0, z * 2, HH); }
    // 길가에 밀어 둔 눈
    const bank = (e, d, base, tone) => { g.fillStyle = tone; g.beginPath(); g.moveTo(e, 0); for (let y = 0; y <= HH + 6; y += 6) { const w = cam + (foot - y) / m; g.lineTo(e + d * (base + Math.sin(w * .9 + e) * 5 + Math.sin(w * 2.3 + d) * 3), y); } g.lineTo(e, HH); g.fill(); };
    for (const [e, d] of [[L, 1], [R, -1]]) { bank(e, d, 26, 'rgba(226,234,242,.28)'); bank(e, d, 15, 'rgba(238,243,248,.75)'); if (side) { g.fillStyle = 'rgba(238,243,248,.75)'; g.fillRect(d > 0 ? 0 : R, 0, side, HH); } }
  }
  const roll = (cam * m) % 256; g.save(); g.translate(0, roll - 256); g.scale(.5, .5); g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, W * 2, (HH + 256) * 2); g.restore();
  g.fillStyle = `rgba(244,246,248,${snow ? .3 : .86})`; g.fillRect(L + 10, 0, 4, HH); g.fillRect(R - 14, 0, 4, HH);
  for (let k = Math.floor(lo / 8) * 8; k < hi; k += 8) g.fillRect(mid - 2, Y(k + 3), 4, 3 * m);
  const short = startX + Math.min(...D2), slow = D2[0] < D2[1] ? 0 : 1, at = (i) => mid + (i ? lane / 2 : -lane / 2);
  if (snow) g.fillStyle = 'rgba(248,250,252,.62)';
  if (state !== 'run') { // 먼저 선 차 바로 앞의 횡단보도와 거리 눈금
    const n = Math.round((R - L - 44) / 32), w = (R - L - 44) / (n * 2 - 1);
    for (let k = 0; k < n; k++) g.fillRect(L + 22 + k * w * 2, Y(short + 4.2), w, 3 * m);
    g.font = `600 12px ${FONT}`; g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,.55)';
    for (let d = 10; d <= 110; d += 10) { const y = Y(startX + d); if (y > TOP + 8 && y < end && !(state === 'stop' && !slow && y < Y(short)) && (y < Y(short + 4.6) - 4 || y > Y(short + 1.2) + 8)) { g.fillRect(L + 14, y, 8, 2); g.fillText(`${d}m`, L + 27, y + 5); } }
  }
  if (!snow) {
    g.strokeStyle = '#dce8f5'; g.lineWidth = 1; // 물이 튀는 자리
    for (let k = 0; k < 34; k++) {
      const life = (now * 1.7 + k * 0.37) % 1, seed = Math.floor(now * 1.7 + k * 0.37) * 97 + k * 131;
      g.globalAlpha = (1 - life) * .3; g.beginPath(); g.ellipse((seed * 7919) % W, (seed * 6101) % HH, 1 + life * 9, .5 + life * 5, 0, 0, 7); g.stroke();
    }
  }
  g.globalAlpha = 1;
  const bodies = []; // 빛을 먼저, 제목 뒤 그늘을 그다음, 차를 마지막에 그린다
  x.forEach((wx, i) => {
    const cx = at(i), top = Y(wx), w = 1.95 * m, h = 4.6 * m, stopping = state !== 'run', hot = stopping && (state === 'stop' || t < T[i]);
    if (stopping) { const z = Math.min(HH, Y(startX) + h); g.fillStyle = 'rgba(8,10,12,.42)'; if (z > top + h) for (const p of [-.44, .28]) g.fillRect(cx + w * p, top + h * .8, w * .16, z - top - h * .8); }
    g.save(); g.globalCompositeOperation = 'lighter'; // 젖은 길에 번지는 전조등과 제동등
    for (const p of [-.3, .3]) {
      glow(cx + w * p, top + h * .04, w * 1.9, 9 * m, '255,236,190', .55, true);
      glow(cx + w * p * 1.2, top + h * .97, w * .6, (hot ? 5 : 2.8) * m, '255,48,34', hot ? .95 : .3, false);
    }
    g.restore();
    bodies.push(() => car(cx, top, w, h, i, hot ? '#ff4a38' : '#a8322a', hot));
  });
  if (TOP > 60) { const fog = g.createLinearGradient(0, 0, 0, TOP + 70); fog.addColorStop(0, 'rgba(24,28,33,.96)'); fog.addColorStop(.62, 'rgba(24,28,33,.9)'); fog.addColorStop(1, 'rgba(24,28,33,0)'); g.fillStyle = fog; g.fillRect(0, 0, W, TOP + 70); }
  bodies.forEach((paint) => paint());
  if (state === 'stop' && gap >= .5) { // 먼저 선 차 앞의 빈 차로에 차이를 길바닥 글씨로 적는다
    const y0 = Y(startX + Math.max(...D2)), bx = at(slow), cw = Y(short + 4.4), room = cw - y0, big = Math.min(76, lane * .42, room > lane * .7 ? 76 : Math.max(26, y0 - TOP - 16)), inside = room > big * 1.6;
    g.fillStyle = YELLOW; g.fillRect(slow ? mid + 12 : L + 24, y0 - 2, lane - 36, 5);
    if (inside) { const e = (room - big * 1.25) / 2; g.fillRect(bx - 2, y0, 4, e); g.fillRect(bx - 2, cw - e, 4, e); }
    g.textAlign = 'center'; g.font = `800 ${big}px ${FONT}`; g.fillText(`${Math.round(gap)}m`, bx, inside ? (y0 + cw) / 2 + big * .36 : y0 - 12);
  }
  if (snow) { // 눈송이
    g.fillStyle = '#fff';
    const rnd = (n) => { const q = Math.sin(n * 127.1) * 43758.5453; return q - Math.floor(q); };
    for (let k = 1; k <= 110; k++) {
      const z = .8 + rnd(k) * 2.2, p = (now * (.07 + z * .05) + rnd(k + 500)) % 1, y = p * (HH + 20) - 10, sx = rnd(k + 900) * (W + 60) + Math.sin(now * .7 + k) * 12 - p * 40;
      g.globalAlpha = (.3 + z * .2) * (y < TOP ? .3 : 1); g.beginPath(); g.arc(sx, y, z, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  } else {
    g.strokeStyle = 'rgba(214,228,242,.2)'; g.lineWidth = 1; g.beginPath(); // 빗줄기
    for (let k = 0; k < 42; k++) { const p = (now * 2.6 + k * .618) % 1, rx = (k * 97.3) % (W + 40), len = 18 + (k % 5) * 7, y = p * (HH + 80) - 40; g.moveTo(rx - p * 18, y); g.lineTo(rx - p * 18 - len * .1, y + len); }
    g.stroke();
  }
  if (state !== 'stop') { // 신호등
    const lx = TOP > 60 ? W - 20 - 88 : mid - 44, stopLit = lit || state === 'brake';
    g.fillStyle = '#0c0e10'; g.beginPath(); g.roundRect(lx, lampY, 88, 34, 17); g.fill();
    [['#ff4838', stopLit], [YELLOW, false], ['#2fd072', !stopLit]].forEach(([c, on], k) => { g.save(); g.globalAlpha = on ? 1 : .16; if (on) { g.shadowColor = c; g.shadowBlur = 16; } g.fillStyle = c; g.beginPath(); g.arc(lx + 18 + k * 26, lampY + 17, 10, 0, 7); g.fill(); g.restore(); });
  }
  if (lit) { const a = .28 + .2 * Math.sin(now * 14), e = g.createLinearGradient(0, HH, 0, HH * .45); e.addColorStop(0, `rgba(255,60,45,${a})`); e.addColorStop(1, 'rgba(255,60,45,0)'); g.fillStyle = e; g.fillRect(0, 0, W, HH); }
  requestAnimationFrame(draw);
}

$('#tilt').addEventListener('click', tilt);
function bindSnow() {
  $('#pedal').addEventListener('click', brake); $('#link').addEventListener('click', share);
  $('#swap').addEventListener('click', () => $('#check').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }));
}
function bind() {
  $('#size').addEventListener('change', (e) => { touched = true; size = e.target.value; fill(); mine(); });
  $('#kmh').addEventListener('change', (e) => { touched = true; kmh = +e.target.value; fill(); });
  ['#a', '#b'].forEach((id, i) => $(id).addEventListener('change', (e) => { touched = true; if (e.target.value === pair[1 - i]) pair[1 - i] = pair[i]; pair[i] = e.target.value; fill(); }));
  $('#pedal').addEventListener('click', brake);
  $('#swap').addEventListener('click', () => { if (!better) { $('#top').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); return; } touched = true; pair[grade(0) <= grade(1) ? 1 : 0] = better.name; fill(); toTop(); });
  $('#ask').addEventListener('click', () => { const n = Math.min(grade(0), grade(1), better ? gradeOf(better, size) : 9); copy(`${size} 크기로 젖은 노면 ${n}등급인 타이어 있나요? 등록된 등급은 ${pair[0]} ${grade(0)}등급, ${pair[1]} ${grade(1)}등급이더라고요. 사계절용인지도 알려 주세요.`, '복사했어요.'); });
  $('#link').addEventListener('click', share);
  $('#mine-save').addEventListener('click', () => { const ok = store.set({ size, tire: $('#mine-t').value, week: D.week, seen: D.tires.filter((t) => t.sizes[size]).map((t) => t.name) }); mine(); $('#mine-told').textContent = ok ? '저장했어요.' : '이 브라우저에서는 저장할 수 없어요.'; });
  $('#mine-del').addEventListener('click', () => { try { localStorage.removeItem('bitgil'); } catch { /* 없음 */ } mine(); $('#mine-told').textContent = '지웠어요.'; });
  $('#mine-cal').addEventListener('click', calendar);
}

let running = false, asked = false; // 그리기와 새 자료 찾기는 한 번만 시작한다
const go = () => requestAnimationFrame((t) => { now = t / 1000; from = now; arm(); draw(t); });
const FILE = new URL('tires.json', document.querySelector('link[rel=stylesheet]').href);
async function start() {
  D = inside($('#data').textContent) ?? await loadOnScreen(FILE, { box: $('#fail'), button: $('#pedal'), retry: start });
  if (D) show();
}
// 자료가 오래됐으면 달리는 동안 새 자료를 찾아본다. 밟는 중에는 화면을 바꾸지 않는다.
async function refresh() {
  const d = await renew(FILE, D.week, { box: $('#stale'), retry: refresh });
  if (!d) return;
  if (state === 'run' && !touched) { D = d; show(); } else { $('#stale').textContent = `${d.week} 주 자료가 나왔어요. 새로 열면 보여요.`; $('#stale').hidden = false; }
}
function show() {
  const n = {}, m = store.get(); for (const t of D.tires) for (const s of Object.keys(t.sizes)) n[s] = (n[s] ?? 0) + 1;
  if (m && n[m.size] > 1 && !here.has('s') && base.home) { size = m.size; if (m.tire) { pair[0] = m.tire; if (pair[1] === m.tire) pair[1] = base.a; } }
  if (!(n[size] > 1)) { size = base.size; pair = [base.a, base.b]; }
  $('#size').replaceChildren(...Object.keys(n).filter((s) => n[s] > 1).sort((a, b) => a.slice(-2) - b.slice(-2) || a.localeCompare(b)).map((s) => el('option', { value: s, textContent: s, selected: s === size })));
  $('#kmh').value = kmh; $('#week').textContent = D.week;
  fill(); mine();
  if (!running) { running = true; go(); }
  if (isStale(D.week) && !asked) { asked = true; refresh(); }
}
// 도로가 화면에서 벗어나면 사파리 막대 뒤의 색도 밝게 바꾼다.
new IntersectionObserver(([e]) => document.body.classList.toggle('below', !e.isIntersecting)).observe($('.road'));
if (snow) { kmh = SNOW.kmh; pair = SNOW.names; bindSnow(); reset(); go(); } else { bind(); start(); }
