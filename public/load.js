// 자료는 첫 HTML에 들어 있어 평소에는 받을 것이 없다.
// 그 자료가 비었거나 오래됐을 때만 tires.json을 새로 받고, 느림·오류·빈 자료를 화면에 알린다.
// 화면에 보이는 말은 모두 SAY에 있고, build.py가 첫 화면의 "화면이 안 될 때" 목록에도 같은 말을 넣는다.
export const SAY = {
  wait: '타이어 끼우는 중',
  slow: '조금 느려요. 기다려 주세요', // 2.5초가 넘으면
  late: '응답이 너무 늦어요.', // 12초가 넘으면
  offline: '인터넷 연결을 확인해 주세요.',
  status: (code) => `자료를 받지 못했어요(${code}).`,
  broken: '자료가 깨져서 왔어요.',
  empty: '이번 주 추천 타이어가 비어 있어요.',
  title: '타이어 자료를 불러오지 못했어요',
  retry: '다시 불러오기',
  stop: '아직 달릴 수 없어요',
  old: (week) => `${week} 주 자료로 달려요.`,
  waiting: '새 주 자료가 아직 안 나왔어요.',
};

const notice = (box, title, text, retry) => {
  const add = (tag, t) => box.appendChild(Object.assign(document.createElement(tag), { textContent: t }));
  box.replaceChildren(); add('b', title); if (text) add('span', text);
  if (retry) Object.assign(add('button', SAY.retry), { type: 'button', onclick: retry });
  box.hidden = false;
};

/** 쓸 자료가 없을 때: 도로 위에 안내하고, 받을 때까지 브레이크를 막는다. 실패하면 null */
export async function loadOnScreen(url, { box, button, retry }) {
  box.hidden = true; button.disabled = true; button.textContent = SAY.wait;
  try { return await load(url, { onSlow: () => { button.textContent = SAY.slow; } }); }
  catch (e) { notice(box, SAY.title, e.message, retry); button.textContent = SAY.stop; return null; }
}

/** 지난 자료가 있을 때: 그대로 달리게 두고 새 자료를 찾아본다. 더 새로운 자료를 받으면 돌려주고, 아니면 이유를 알리고 null */
export async function renew(url, week, { box, retry }) {
  notice(box, SAY.old(week), SAY.wait);
  try {
    const d = await load(url, { onSlow: () => notice(box, SAY.old(week), SAY.slow) });
    if (d.week > week) { box.hidden = true; return d; }
    notice(box, SAY.old(week), SAY.waiting);
  } catch (e) { notice(box, SAY.old(week), e.message, retry); }
  return null;
}

export async function load(url, { onSlow = () => {}, slow = 2500, limit = 12000, get = fetch } = {}) {
  const t = setTimeout(onSlow, slow);
  try {
    let r;
    try { r = await get(url, { signal: AbortSignal.timeout(limit), cache: 'no-cache' }); }
    catch (e) { throw Error(e.name === 'TimeoutError' ? SAY.late : SAY.offline); }
    if (!r.ok) throw Error(SAY.status(r.status));
    const d = await r.json().catch((e) => { throw Error(e.name === 'TimeoutError' ? SAY.late : SAY.broken); });
    if (!d.tires?.length) throw Error(SAY.empty);
    return d;
  } finally { clearTimeout(t); }
}

/** 첫 HTML에 든 자료. 비었거나 깨졌으면 null */
export function inside(text) { try { const d = JSON.parse(text); return d.tires?.length ? d : null; } catch { return null; } }

// 측정 주 시작일에서 9일이 지나면 오래된 자료로 본다. 새 주 자료는 그 전에 나온다.
export const isStale = (week, now = Date.now()) => now - Date.parse(week) > 9 * 864e5;
