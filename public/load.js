// 자료를 받는 동안과 못 받았을 때 화면에 보이는 말은 모두 이 파일에 있다.
// 느린 응답 → 버튼에 안내, 실패·빈 자료 → 이유와 "다시 불러오기" 버튼.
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
};

/** 화면에 안내하면서 받는다. 실패하면 안내를 띄우고 null을 준다. box: 안내 칸, button: 브레이크 버튼, retry: 다시 부를 함수 */
export async function loadOnScreen(url, { box, button, retry }) {
  box.hidden = true; button.disabled = true; button.textContent = SAY.wait;
  try { return await load(url, { onSlow: () => { button.textContent = SAY.slow; } }); }
  catch (e) {
    const add = (tag, text) => box.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
    box.replaceChildren(); add('b', SAY.title); add('span', e.message);
    Object.assign(add('button', SAY.retry), { type: 'button', onclick: retry });
    box.hidden = false; button.textContent = SAY.stop;
    return null;
  }
}

export async function load(url, { onSlow = () => {}, slow = 2500, limit = 12000, get = fetch } = {}) {
  const t = setTimeout(onSlow, slow);
  try {
    let r;
    try { r = await get(url, { signal: AbortSignal.timeout(limit) }); }
    catch (e) { throw Error(e.name === 'TimeoutError' ? SAY.late : SAY.offline); }
    if (!r.ok) throw Error(SAY.status(r.status));
    const d = await r.json().catch(() => { throw Error(SAY.broken); });
    if (!d.tires?.length) throw Error(SAY.empty);
    return d;
  } finally { clearTimeout(t); }
}

// 매주 갱신이 실패해 자료가 오래됐는지. 측정 주 시작일에서 9일이 지나면 알린다.
export const isStale = (week, now = Date.now()) => now - Date.parse(week) > 9 * 864e5;
