// tires.json을 받는다. 느리면 onSlow를 부르고, 실패하면 이유가 담긴 오류를 던진다.
export async function load(url, { onSlow = () => {}, slow = 2500, limit = 12000, get = fetch } = {}) {
  const t = setTimeout(onSlow, slow);
  try {
    let r;
    try { r = await get(url, { signal: AbortSignal.timeout(limit) }); }
    catch (e) { throw Error(e.name === 'TimeoutError' ? '응답이 너무 늦어요.' : '인터넷 연결을 확인해 주세요.'); }
    if (!r.ok) throw Error(`자료를 받지 못했어요(${r.status}).`);
    const d = await r.json().catch(() => { throw Error('자료가 깨져서 왔어요.'); });
    if (!d.tires?.length) throw Error('이번 주 추천 타이어가 비어 있어요.');
    return d;
  } finally { clearTimeout(t); }
}
// 매주 갱신이 실패해 자료가 오래됐는지. 측정 주 시작일에서 9일이 지나면 알린다.
export const isStale = (week, now = Date.now()) => now - Date.parse(week) > 9 * 864e5;
