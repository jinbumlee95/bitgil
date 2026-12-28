import { stopDistance, stopTime, travelled, gradeOf, verdict } from './brake.js';
import { load, isStale } from './load.js';
const $ = (s) => document.querySelector(s);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const cv = $('#c'), g = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const here = new URLSearchParams(location.search), base = document.body.dataset;
const CAR = ['#7fa7b0', '#d9d4c6'], FONT = '"Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const WHAT = $('#what').textContent;
const store = { get() { try { return JSON.parse(localStorage.getItem('bitgil')); } catch { return null; } }, set(v) { try { localStorage.setItem('bitgil', JSON.stringify(v)); return true; } catch { return false; } } };

let D, size = here.get('s') || base.size, pair = [here.get('a') || base.a, here.get('b') || base.b], kmh = [50, 80, 100].includes(+here.get('v')) ? +here.get('v') : 80;
let state = 'load', from = 0, startX = 0, now = 0, W = 0, HH = 0, signalAt = 0, reaction = null, touched = false, better = null;
const tire = (i) => D.tires.find((t) => t.name === pair[i]);
const grade = (i) => gradeOf(tire(i), size);
const v = () => kmh / 3.6;

function line(s) { $('#line').replaceChildren(...s.split('\n').flatMap((x, i) => (i ? [el('br'), x] : [x]))); }
const opening = () => (tire(0).wet && tire(1).wet ? '둘 다 AI가 빗길에 좋다던 타이어.\n브레이크를 밟아 보세요.' : `비 오는 길, 시속 ${kmh}km.\n브레이크를 밟아 보세요.`);
function arm() { signalAt = calm ? Infinity : now + 2.5 + Math.random() * 2.5; }
function reset() {
  state = 'run'; from = now; startX = 0; reaction = null; arm(); line(opening()); $('#what').textContent = WHAT;
  $('#pedal').textContent = '브레이크'; $('#pedal').disabled = false; $('#pedal').classList.remove('down');
  $('#next').hidden = true; $('#told').textContent = '';
}
const shareUrl = () => `${location.pathname}?${new URLSearchParams({ s: size, a: pair[0], b: pair[1], v: kmh })}`;

function fill() {
  const have = D.tires.filter((t) => t.sizes[size]);
  // 고른 제품이 이 크기에 없으면 등급이 서로 다른 두 제품으로 바꾼다.
  if (!have.some((t) => t.name === pair[0])) pair[0] = (have.find((t) => t.name !== pair[1]) ?? have[0]).name;
  if (!have.some((t) => t.name === pair[1]) || pair[1] === pair[0]) pair[1] = (have.find((t) => t.name !== pair[0] && gradeOf(t, size) !== grade(0)) ?? have.find((t) => t.name !== pair[0])).name;
  ['#a', '#b'].forEach((id, i) => { $(id).replaceChildren(...have.map((t) => el('option', { value: t.name, textContent: t.name, selected: t.name === pair[i] }))); });
  $('#said').replaceChildren(...[0, 1].map((i) => {
    const t = tire(i), q = t.quote;
    return el('article', {}, el('h3', {}, t.name, el('b', { textContent: `젖은 노면 ${grade(i)}등급${t.summer ? ', 여름용' : ''}` })),
      el('p', { textContent: q.text ? `“${q.text}”` : '추천 목록에 이름이 나왔어요.' }),
      el('p', { className: 'by' }, `${q.ai}, `, el('a', { href: `https://www.genrank.com/ko-kr/q/${q.slug}`, textContent: `“${q.q}”에 한 답` }), ` (${D.week} 주) · 추천 답 ${D.answers}개 중 ${t.said}개에 나와요`));
  }));
  $('#mixed').textContent = [0, 1].filter((i) => tire(i).sizes[size].length > 1).map((i) => `${tire(i).name}: 이 크기에 ${tire(i).sizes[size].join('·')}등급이 함께 등록돼 있어 낮은 쪽으로 계산했어요.`).join(' ');
  praised();
  if (touched) history.replaceState(null, '', shareUrl());
  reset();
}

// AI가 빗길에 좋다고 한 타이어를 지금 고른 크기의 등급으로 다시 줄 세운다.
function praised() {
  const box = $('#wet'); if (!box) return;
  const all = D.tires.filter((t) => t.wet), have = all.filter((t) => t.sizes[size]).sort((x, y) => gradeOf(x, size) - gradeOf(y, size));
  $('#wet-size').textContent = have.length ? `${size}에서는 이래요. 누르면 오른쪽 차에 끼워요.` : `${size}로 등록된 제품이 없어요. 크기를 바꿔 보세요.`;
  box.replaceChildren(...have.map((t) => el('li', {}, el('button', { type: 'button', onclick: () => { touched = true; if (pair[0] === t.name) pair[0] = pair[1]; pair[1] = t.name; fill(); toTop(); } },
    el('b', { className: `g g${gradeOf(t, size)}`, textContent: gradeOf(t, size) }), el('span', {}, t.name, el('small', { textContent: `${t.quote.ai}: “${t.quote.text}”` }))))));
}
const toTop = () => scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });

function brake() {
  if (state === 'load') return;
  if (state !== 'run') return reset();
  if (now >= signalAt) reaction = now - signalAt;
  startX = calm ? 0 : v() * (now - from); state = 'brake'; from = now;
  $('#pedal').classList.add('down'); navigator.vibrate?.([40, 30, 40, 30, 40, 30, 200]);
  line('밟았어요.\n아직 미끄러지는 중…');
}
function done() {
  state = 'stop'; $('#pedal').classList.remove('down'); $('#pedal').textContent = '다시 달리기';
  const r = verdict(tire(0), tire(1), size, kmh);
  line(r.gap ? `${pair[r.longer]} 쪽이\n약 ${r.gap}m 더 밀렸어요.` : `둘 다 ${grade(0)}등급이라\n이 자료로는 차이를 알 수 없어요.`);
  if (r.gap && tire(0).wet && tire(1).wet) $('#what').textContent = '둘 다 AI가 빗길에 좋다고 한 타이어예요. 공식 등급은 이만큼 달라요.';
  after();
}
// 멈춘 뒤 이어서 할 일
function after() {
  const best = Math.min(grade(0), grade(1)), have = D.tires.filter((t) => t.sizes[size] && !pair.includes(t.name));
  const top = have.filter((t) => gradeOf(t, size) < best).sort((x, y) => x.summer - y.summer || gradeOf(x, size) - gradeOf(y, size) || y.said - x.said);
  better = top[0] ?? (grade(0) === grade(1) ? have.find((t) => grade(0) !== gradeOf(t, size)) : null) ?? null;
  $('#react').hidden = reaction === null;
  if (reaction !== null) $('#react').textContent = `신호를 보고 밟기까지 ${reaction.toFixed(2)}초. 그사이 두 차 모두 벌써 ${Math.round(v() * reaction)}m를 갔어요.`;
  $('#swap').hidden = !better;
  if (top[0]) {
    const g1 = gradeOf(better, size);
    $('#next-h').textContent = `${size}에는 ${g1}등급도 있어요`;
    $('#next-p').textContent = `AI가 추천한 ${better.name}예요. ${pair[grade(0) <= grade(1) ? 0 : 1]}보다 약 ${Math.round(stopDistance(best, kmh) - stopDistance(g1, kmh))}m 먼저 서요.${better.summer ? ' 다만 여름용이라 눈길과 영하의 날씨에는 맞지 않아요.' : ''}`;
  } else { $('#next-h').textContent = `이 크기에서는 ${best}등급이 가장 높아요`; $('#next-p').textContent = `AI가 추천한 타이어 중 ${size}로 등록된 것만 봤어요.${[0, 1].some((i) => tire(i).summer && grade(i) === best) ? ' 여름용은 눈길과 영하의 날씨에 맞지 않아요.' : ''}`; }
  if (better) $('#swap').textContent = `${better.name} 끼우고 밟기`;
  $('#next').hidden = false;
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
    t ? (up.length ? `더 잘 서는 추천 타이어가 ${up.length}개 있어요. ` : '추천 타이어 중 가장 높은 등급이에요. ') : `추천 타이어 ${list.length}개가 맞아요. `,
    fresh.length ? `지난번 뒤로 새로 나온 추천: ${fresh.map((x) => x.name).join(', ')}.` : '');
  if (fresh.length || m.week !== D.week) store.set({ ...m, week: D.week, seen: list.map((x) => x.name) });
}
function calendar() {
  const y = new Date().getFullYear() + (new Date() > new Date(new Date().getFullYear(), 5, 10) ? 1 : 0), url = new URL(shareUrl(), location.href).href;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bitgil//KO', 'BEGIN:VEVENT', `UID:bitgil-${y}@bitgil`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${y}0610`, 'RRULE:FREQ=YEARLY', 'SUMMARY:장마 전 타이어 확인', `DESCRIPTION:홈 깊이를 보고\\, 바꿀 때가 됐으면 ${size} 빗길 등급을 견줘 보세요.`, `URL:${url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:장마 전 타이어 확인', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: 'tire-check.ics' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// 도로는 가로세로 모두 실제 비율이다.
function draw(tm) {
  now = tm / 1000;
  const r = cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (r.width !== W || r.height !== HH) { W = r.width; HH = r.height; cv.width = W * dpr; cv.height = HH * dpr; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let t = now - from;
  if (state === 'brake' && calm) t = 99;
  const D2 = [0, 1].map((i) => stopDistance(grade(i), kmh)), T = [0, 1].map((i) => stopTime(grade(i), kmh));
  const x = [0, 1].map((i) => (state === 'run' ? (calm ? 0 : v() * t) : startX + (state === 'stop' ? D2[i] : travelled(grade(i), t, kmh))));
  if (state === 'brake' && t >= Math.max(...T)) done();
  const lit = state === 'run' && now >= signalAt;
  if (lit && !cv.dataset.lit) { cv.dataset.lit = 1; line('앞차가 섰어요!\n지금 밟으세요.'); }
  if (!lit && cv.dataset.lit) delete cv.dataset.lit;
  if (lit && now > signalAt + 3) { arm(); line(opening()); }
  const gap = Math.abs(D2[0] - D2[1]), cam = Math.min(...x), foot = HH * 0.74, m = Math.min((foot - 30) / Math.max(17, gap + 9), W / 11.5);
  const Y = (wx) => foot - (wx - cam) * m, mid = W / 2, lane = 3.3 * m, L = mid - lane, R = mid + lane;
  g.fillStyle = '#1d2325'; g.fillRect(0, 0, W, HH);
  const wet = g.createLinearGradient(L, 0, R, 0); wet.addColorStop(0, '#2a3234'); wet.addColorStop(.25, '#343e40'); wet.addColorStop(.5, '#2a3234'); wet.addColorStop(.75, '#343e40'); wet.addColorStop(1, '#2a3234');
  g.fillStyle = wet; g.fillRect(L, 0, lane * 2, HH);
  const lo = cam - (HH - foot) / m - 2, hi = cam + foot / m + 2;
  g.fillStyle = '#f3efe2'; g.fillRect(L - 3, 0, 3, HH); g.fillRect(R, 0, 3, HH);
  for (let k = Math.floor(lo / 8) * 8; k < hi; k += 8) g.fillRect(mid - 2, Y(k + 3), 4, 3 * m);
  g.strokeStyle = 'rgba(200,220,222,.3)'; g.lineWidth = 1; // 빗방울이 튀는 자리
  for (let k = 0; k < 60; k++) {
    const life = (now * 1.7 + k * 0.37) % 1, seed = Math.floor(now * 1.7 + k * 0.37) * 97 + k * 131;
    g.beginPath(); g.ellipse((seed * 7919) % W, (seed * 6101) % HH, 1 + life * 7, 0.6 + life * 4, 0, 0, 7); g.globalAlpha = 1 - life; g.stroke();
  }
  g.globalAlpha = 1;
  if (lit) { const a = .35 + .25 * Math.sin(now * 18), s = g.createLinearGradient(0, 0, 0, HH * .5); s.addColorStop(0, `rgba(255,74,54,${a + .3})`); s.addColorStop(1, 'rgba(255,74,54,0)'); g.fillStyle = s; g.fillRect(L, 0, lane * 2, HH * .5); }
  if (state !== 'run') {
    const short = startX + Math.min(...D2); // 먼저 선 차 바로 앞의 횡단보도
    g.fillStyle = 'rgba(243,239,226,.86)';
    for (let k = 0; k < 9; k++) g.fillRect(L + 6 + k * ((lane * 2 - 12) / 9), Y(short + 4.4), (lane * 2 - 12) / 18, 3.4 * m);
    g.font = `700 13px ${FONT}`; g.textAlign = 'right'; g.fillStyle = '#a9b0ad';
    for (let d = 0; d <= 110; d += 10) { const y = Y(startX + d); if (y > 8 && y < HH - 4) { g.fillRect(L - 12, y, 9, 2); g.fillText(d ? `${d}m` : '밟은 곳', L - 17, y + 5); } }
  }
  x.forEach((wx, i) => {
    const cx = mid + (i ? lane / 2 : -lane / 2), top = Y(wx), w = 1.85 * m, h = 4.6 * m, on = state === 'brake' && t < T[i];
    if (state !== 'run') { // 바퀴가 물을 가른 자국
      const end = Math.min(HH, Y(startX) + h); g.fillStyle = 'rgba(12,16,17,.55)'; if (end > top + h) for (const s of [-.4, .26]) g.fillRect(cx + w * s, top + h * .8, w * .14, end - top - h * .8);
    }
    const beam = g.createLinearGradient(0, top, 0, top - 9 * m); beam.addColorStop(0, 'rgba(255,244,205,.34)'); beam.addColorStop(1, 'rgba(255,244,205,0)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(cx - w * .42, top); g.lineTo(cx - w * .85, top - 9 * m); g.lineTo(cx + w * .85, top - 9 * m); g.lineTo(cx + w * .42, top); g.fill();
    if (state !== 'run') { const glow = g.createLinearGradient(0, top + h, 0, top + h + 4 * m); glow.addColorStop(0, `rgba(255,74,54,${on ? .6 : .3})`); glow.addColorStop(1, 'rgba(255,74,54,0)'); g.fillStyle = glow; g.fillRect(cx - w / 2, top + h, w, 4 * m); }
    g.fillStyle = '#0f1314'; for (const [a, b] of [[-.55, .14], [.43, .14], [-.55, .68], [.43, .68]]) { g.beginPath(); g.roundRect(cx + w * a, top + h * b, w * .12, h * .17, 2); g.fill(); }
    g.fillStyle = CAR[i]; g.beginPath(); g.roundRect(cx - w / 2, top, w, h, [w * .32, w * .32, w * .2, w * .2]); g.fill();
    g.fillStyle = '#1b2325'; g.beginPath(); g.roundRect(cx - w * .39, top + h * .27, w * .78, h * .16, 3); g.fill(); g.beginPath(); g.roundRect(cx - w * .37, top + h * .78, w * .74, h * .1, 3); g.fill();
    g.fillStyle = '#fff3c4'; g.fillRect(cx - w * .43, top + 2, w * .2, 3); g.fillRect(cx + w * .23, top + 2, w * .2, 3);
    g.fillStyle = state === 'run' ? '#8d2b22' : '#ff4a36'; g.fillRect(cx - w * .45, top + h - 5, w * .26, 4); g.fillRect(cx + w * .19, top + h - 5, w * .26, 4);
  });
  if (state === 'stop' && gap >= .5) { // 두 차 앞머리 사이의 차이
    const y0 = Y(Math.max(...x)), y1 = Y(Math.min(...x)), bx = R + 16; g.fillStyle = '#f2b522';
    g.fillRect(bx, y0, 3, y1 - y0); g.fillRect(bx - 7, y0, 17, 3); g.fillRect(bx - 7, y1 - 3, 17, 3);
    g.textAlign = 'left'; g.font = `800 ${Math.round(Math.min(46, W * .1))}px ${FONT}`; g.fillText(`${Math.round(gap)}m`, bx + 10, (y0 + y1) / 2 + 14);
  }
  requestAnimationFrame(draw);
}

function bind() {
  $('#size').addEventListener('change', (e) => { touched = true; size = e.target.value; fill(); mine(); });
  $('#kmh').addEventListener('change', (e) => { touched = true; kmh = +e.target.value; fill(); });
  ['#a', '#b'].forEach((id, i) => $(id).addEventListener('change', (e) => { touched = true; if (e.target.value === pair[1 - i]) pair[1 - i] = pair[i]; pair[i] = e.target.value; fill(); }));
  $('#pedal').addEventListener('click', brake);
  $('#swap').addEventListener('click', () => { touched = true; pair[grade(0) <= grade(1) ? 1 : 0] = better.name; fill(); toTop(); });
  $('#ask').addEventListener('click', () => { const n = Math.min(grade(0), grade(1), better ? gradeOf(better, size) : 9); copy(`${size} 크기로 젖은 노면 ${n}등급인 타이어 있나요? ${pair[0]}는 ${grade(0)}등급, ${pair[1]}는 ${grade(1)}등급으로 등록돼 있더라고요. 사계절용인지도 알려 주세요.`, '복사했어요. 가게 채팅이나 문자에 붙여 넣으세요.'); });
  $('#link').addEventListener('click', async () => { const url = new URL(shareUrl(), location.href).href, text = $('#line').innerText.replace(/\n/g, ' '); if (navigator.share) { try { await navigator.share({ title: '빗길 몇 미터', text, url }); } catch { /* 닫음 */ } } else copy(`${text} ${url}`, '결과 주소를 복사했어요.'); });
  $('#mine-save').addEventListener('click', () => { const ok = store.set({ size, tire: $('#mine-t').value, week: D.week, seen: D.tires.filter((t) => t.sizes[size]).map((t) => t.name) }); mine(); $('#mine-told').textContent = ok ? '저장했어요. 다음에 오면 새로 나온 추천과 견줘 드려요.' : '이 브라우저에서는 저장할 수 없어요.'; });
  $('#mine-del').addEventListener('click', () => { try { localStorage.removeItem('bitgil'); } catch { /* 없음 */ } mine(); $('#mine-told').textContent = '지웠어요.'; });
  $('#mine-cal').addEventListener('click', calendar);
}

async function start() {
  $('#fail').hidden = true; $('#pedal').disabled = true; $('#pedal').textContent = '타이어 끼우는 중';
  try { D = await load(new URL('tires.json', import.meta.url), { onSlow: () => { $('#pedal').textContent = '조금 느려요. 기다려 주세요'; } }); }
  catch (e) { $('#fail-why').textContent = e.message; $('#fail').hidden = false; $('#pedal').textContent = '아직 달릴 수 없어요'; return; }
  const n = {}, m = store.get(); for (const t of D.tires) for (const s of Object.keys(t.sizes)) n[s] = (n[s] ?? 0) + 1;
  if (m && n[m.size] > 1 && !here.has('s') && base.home) { size = m.size; if (m.tire) { pair[0] = m.tire; if (pair[1] === m.tire) pair[1] = base.a; } }
  if (!(n[size] > 1)) { size = base.size; pair = [base.a, base.b]; }
  $('#size').replaceChildren(...Object.keys(n).filter((s) => n[s] > 1).sort((a, b) => a.slice(-2) - b.slice(-2) || a.localeCompare(b)).map((s) => el('option', { value: s, textContent: s, selected: s === size })));
  $('#kmh').value = kmh; $('#week').textContent = D.week;
  if (isStale(D.week)) { $('#stale').textContent = `GenRank.com 새 주 자료를 아직 받지 못해 ${D.week} 주 자료를 보여 드려요.`; $('#stale').hidden = false; }
  fill(); mine();
  requestAnimationFrame((t) => { now = t / 1000; from = now; arm(); draw(t); });
}
bind(); $('#again').addEventListener('click', start); start();
