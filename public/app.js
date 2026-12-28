import { SPEED, stopDistance, stopTime, travelled, gradeOf, verdict } from './brake.js';
const $ = (s) => document.querySelector(s);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const cv = $('#c'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FIRST = '비 오는 길, 시속 80km.\n브레이크를 밟아 보세요.';
const here = new URLSearchParams(location.search), base = document.body.dataset;
let D, size = here.get('s') || base.size, pair = [here.get('a') || base.a, here.get('b') || base.b], state = 'run', from = 0, startX = 0, now = 0, W = 0, HH = 0;
const tire = (i) => D.tires.find((t) => t.name === pair[i]);
const grade = (i) => gradeOf(tire(i), size);

function line(s) { const h = $('#line'); h.replaceChildren(...s.split('\n').flatMap((x, i) => (i ? [el('br'), x] : [x]))); }
function reset() { state = 'run'; from = now; startX = 0; line(FIRST); $('#pedal').textContent = '브레이크'; $('#pedal').classList.remove('down'); $('#next').hidden = true; $('#told').textContent = ''; }

function fill() {
  const have = D.tires.filter((t) => t.sizes[size]);
  // 고른 제품이 이 크기에 없으면 등급이 서로 다른 두 제품으로 바꾼다.
  if (!have.some((t) => t.name === pair[0])) pair[0] = (have.find((t) => t.name !== pair[1]) ?? have[0]).name;
  if (!have.some((t) => t.name === pair[1]) || pair[1] === pair[0]) pair[1] = (have.find((t) => t.name !== pair[0] && gradeOf(t, size) !== grade(0)) ?? have.find((t) => t.name !== pair[0]) ?? have[0]).name;
  ['#a', '#b'].forEach((id, i) => { $(id).replaceChildren(...have.map((t) => el('option', { value: t.name, textContent: t.name, selected: t.name === pair[i] }))); });
  $('#said').replaceChildren(...[0, 1].map((i) => {
    const t = tire(i), q = t.quote;
    return el('article', {}, el('h3', {}, t.name, el('b', { textContent: `젖은 노면 ${grade(i)}등급${t.summer ? ', 여름용' : ''}` })),
      el('p', { textContent: q.text ? `“${q.text}”` : '추천 목록에 이름이 나왔어요.' }),
      el('p', { className: 'by' }, `${q.ai}, `, el('a', { href: `https://www.genrank.com/ko-kr/q/${q.slug}`, textContent: `“${q.q}”에 한 답` }), ` (${D.week} 주) · 추천 답 ${D.answers}개 중 ${t.said}개에 나와요`));
  }));
  const mixed = [0, 1].filter((i) => tire(i).sizes[size].length > 1).map((i) => `${tire(i).name}: 이 크기에 ${tire(i).sizes[size].join('·')}등급이 함께 등록돼 있어 낮은 쪽으로 계산했어요.`);
  $('#mixed').textContent = mixed.join(' ');
  if (touched) history.replaceState(null, '', shareUrl());
  reset();
}

let touched = false, better = null;
const shareUrl = () => `${location.pathname}?${new URLSearchParams({ s: size, a: pair[0], b: pair[1] })}`;
// 멈춘 뒤 이어서 할 일: 더 잘 서는 추천 제품과 밟아 보기, 가게에 물어볼 말, 보내기
function after() {
  const best = Math.min(grade(0), grade(1)), have = D.tires.filter((t) => t.sizes[size] && !pair.includes(t.name));
  const top = have.filter((t) => gradeOf(t, size) < best).sort((x, y) => x.summer - y.summer || gradeOf(x, size) - gradeOf(y, size) || y.said - x.said);
  better = top[0] ?? (grade(0) === grade(1) ? have.find((t) => grade(0) !== gradeOf(t, size)) : null) ?? null;
  $('#swap').hidden = !better;
  if (top[0]) {
    const g1 = gradeOf(better, size);
    $('#next-h').textContent = `${size}에는 ${g1}등급도 있어요`;
    $('#next-p').textContent = `AI가 추천한 ${better.name}예요. ${pair[grade(0) <= grade(1) ? 0 : 1]}보다 약 ${Math.round(stopDistance(best) - stopDistance(g1))}m 먼저 서요.${better.summer ? ' 다만 여름용이라 눈길과 영하의 날씨에는 맞지 않아요.' : ''}`;
  } else { $('#next-h').textContent = `이 크기에서 가장 높은 건 ${best}등급이에요`; $('#next-p').textContent = `AI가 추천한 타이어 중 ${size}로 등록된 것만 봤어요.${[0, 1].some((i) => tire(i).summer && grade(i) === best) ? ' 여름용은 눈길과 영하의 날씨에 맞지 않아요.' : ''}`; }
  if (better) $('#swap').textContent = `${better.name} 불러와 밟기`;
  $('#next').hidden = false;
}
async function copy(text, ok) {
  try { await navigator.clipboard.writeText(text); $('#told').textContent = ok; } catch { $('#told').textContent = text; }
}

function brake() {
  if (state !== 'run') return reset();
  startX = calm ? 0 : SPEED * (now - from); state = 'brake'; from = now;
  $('#pedal').classList.add('down'); navigator.vibrate?.(60);
  line('밟았어요.\n아직 미끄러지는 중…');
}
function done() {
  state = 'stop'; $('#pedal').classList.remove('down'); $('#pedal').textContent = '다시 달리기';
  const v = verdict(tire(0), tire(1), size);
  line(v.gap ? `${pair[v.longer]} 쪽이\n약 ${v.gap}m 더 밀렸어요.` : `둘 다 ${grade(0)}등급이라\n이 자료로는 차이를 알 수 없어요.`);
  after();
}

// 도로는 가로세로 모두 실제 비율이다.
function draw(tm) {
  now = tm / 1000;
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (r.width !== W || r.height !== HH) { W = r.width; HH = r.height; cv.width = W * dpr; cv.height = HH * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let t = now - from;
  if (state === 'brake' && calm) t = 99;
  const x = [0, 1].map((i) => (state === 'run' ? (calm ? 0 : SPEED * t) : startX + (state === 'stop' ? stopDistance(grade(i)) : travelled(grade(i), t))));
  if (state === 'brake' && t >= Math.max(stopTime(grade(0)), stopTime(grade(1)))) done();
  const cam = Math.min(...x), base = HH * 0.76, m = Math.min((base - 34) / 18, W / 11.5);
  const Y = (wx) => base - (wx - cam) * m, mid = W / 2, lane = 3.3 * m;
  g.fillStyle = '#22282a'; g.fillRect(0, 0, W, HH);
  g.fillStyle = '#2b3234'; g.fillRect(mid - lane, 0, lane * 2, HH);
  const lo = cam - (HH - base) / m - 2, hi = cam + base / m + 2;
  g.fillStyle = '#f3efe2'; g.fillRect(mid - lane - 3, 0, 3, HH); g.fillRect(mid + lane, 0, 3, HH);
  for (let k = Math.floor(lo / 8) * 8; k < hi; k += 8) g.fillRect(mid - 2, Y(k + 3), 4, 3 * m);
  // 빗방울이 튀는 자리
  g.strokeStyle = 'rgba(200,220,222,.28)'; g.lineWidth = 1;
  for (let k = 0; k < 46; k++) {
    const life = (now * 1.7 + k * 0.37) % 1, seed = Math.floor(now * 1.7 + k * 0.37) * 97 + k * 131;
    g.beginPath(); g.ellipse((seed * 7919) % W, (seed * 6101) % HH, 1 + life * 7, 0.6 + life * 4, 0, 0, 7); g.globalAlpha = 1 - life; g.stroke();
  }
  g.globalAlpha = 1;
  if (state !== 'run') {
    const short = startX + Math.min(stopDistance(grade(0)), stopDistance(grade(1)));
    // 먼저 선 차 바로 앞의 횡단보도
    g.fillStyle = 'rgba(243,239,226,.86)';
    for (let k = 0; k < 9; k++) g.fillRect(mid - lane + 6 + k * ((lane * 2 - 12) / 9), Y(short + 4.4), (lane * 2 - 12) / 18, 3.4 * m);
    g.font = '700 13px "Apple SD Gothic Neo","Noto Sans KR",sans-serif'; g.textAlign = 'right'; g.fillStyle = '#a9b0ad';
    for (let d = 0; d <= 70; d += 10) { const y = Y(startX + d); if (y > -20 && y < HH + 20) { g.fillRect(mid - lane - 12, y, 9, 2); g.fillText(d ? `${d}m` : '밟은 곳', mid - lane - 17, y + 5); } }
  }
  x.forEach((wx, i) => {
    const cx = mid + (i ? lane / 2 : -lane / 2), top = Y(wx), w = 1.85 * m, h = 4.6 * m, on = state === 'brake' && t < stopTime(grade(i));
    const beam = g.createLinearGradient(0, top, 0, top - 9 * m); beam.addColorStop(0, 'rgba(255,244,205,.34)'); beam.addColorStop(1, 'rgba(255,244,205,0)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(cx - w * .42, top); g.lineTo(cx - w * .85, top - 9 * m); g.lineTo(cx + w * .85, top - 9 * m); g.lineTo(cx + w * .42, top); g.fill();
    if (state !== 'run') { const glow = g.createLinearGradient(0, top + h, 0, top + h + 4 * m); glow.addColorStop(0, `rgba(255,74,54,${on ? .6 : .3})`); glow.addColorStop(1, 'rgba(255,74,54,0)'); g.fillStyle = glow; g.fillRect(cx - w / 2, top + h, w, 4 * m); }
    g.fillStyle = i ? '#d9d4c6' : '#7fa7b0'; g.beginPath(); g.roundRect(cx - w / 2, top, w, h, [w * .32, w * .32, w * .2, w * .2]); g.fill();
    g.fillStyle = '#1b2325'; g.beginPath(); g.roundRect(cx - w * .39, top + h * .27, w * .78, h * .16, 3); g.fill(); g.beginPath(); g.roundRect(cx - w * .37, top + h * .78, w * .74, h * .1, 3); g.fill();
    g.fillStyle = '#fff3c4'; g.fillRect(cx - w * .43, top + 2, w * .2, 3); g.fillRect(cx + w * .23, top + 2, w * .2, 3);
    g.fillStyle = state === 'run' ? '#8d2b22' : '#ff4a36'; g.fillRect(cx - w * .45, top + h - 5, w * .26, 4); g.fillRect(cx + w * .19, top + h - 5, w * .26, 4);
    if (state !== 'run') { g.font = `800 ${Math.round(Math.max(18, m * 1.15))}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; g.textAlign = i ? 'left' : 'right'; g.fillStyle = '#f3efe2'; if (i) g.fillText(`${Math.round(wx - startX)}m`, mid + lane + 12, top + h * .6); else { g.textAlign = 'center'; g.fillText(`${Math.round(wx - startX)}m`, cx, top + h + 26); } }
  });
  requestAnimationFrame(draw);
}

try {
  const r = await fetch(new URL('tires.json', import.meta.url), { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status);
  D = await r.json(); if (!D.tires?.length) throw Error('empty');
  const n = {}; for (const t of D.tires) for (const s of Object.keys(t.sizes)) n[s] = (n[s] ?? 0) + 1;
  $('#size').replaceChildren(...Object.keys(n).filter((s) => n[s] > 1).sort((a, b) => a.slice(-2) - b.slice(-2) || a.localeCompare(b)).map((s) => el('option', { value: s, textContent: s, selected: s === size })));
  if (!(n[size] > 1)) { size = base.size; pair = [base.a, base.b]; }
  $('#size').value = size;
  $('#week').textContent = D.week;
  fill();
  $('#size').addEventListener('change', (e) => { touched = true; size = e.target.value; fill(); });
  ['#a', '#b'].forEach((id, i) => $(id).addEventListener('change', (e) => { touched = true; pair[i] = e.target.value; fill(); }));
  $('#pedal').addEventListener('click', brake);
  $('#swap').addEventListener('click', () => { touched = true; pair[grade(0) <= grade(1) ? 1 : 0] = better.name; fill(); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); });
  $('#ask').addEventListener('click', () => { const g = Math.min(grade(0), grade(1), better ? gradeOf(better, size) : 9); copy(`${size} 크기로 젖은 노면 ${g}등급인 타이어 있나요? ${pair[0]}는 ${grade(0)}등급, ${pair[1]}는 ${grade(1)}등급으로 등록돼 있더라고요. 사계절용인지도 알려 주세요.`, '복사했어요. 가게 채팅이나 문자에 붙여 넣으세요.'); });
  $('#link').addEventListener('click', async () => { const url = new URL(shareUrl(), location.href).href, text = $('#line').innerText.replace(/\n/g, ' '); if (navigator.share) { try { await navigator.share({ title: '빗길 몇 미터', text, url }); } catch { /* 닫음 */ } } else copy(`${text} ${url}`, '결과 주소를 복사했어요.'); });
  requestAnimationFrame((t) => { now = t / 1000; from = now; draw(t); });
} catch { line('타이어 자료를 불러오지 못했어요.\n잠시 뒤 새로고침해 주세요.'); $('#pedal').disabled = true; }
