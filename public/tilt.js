// 폰을 브레이크 페달처럼 쓴다: 위쪽을 앞으로 확 기울이면 밟은 것으로 본다.
// 세워 들면 90도, 눕히면 0도라서 앞으로 기울이면 각도가 줄어든다.
export const PUSH = 20; // 이만큼(도) 줄어야 밟은 것이다. 손떨림이나 천천히 고쳐 쥐는 것은 넘어간다.
export const WITHIN = 600; // 이 시간(밀리초) 안에

/** 각도를 차례로 넣으면, 확 기울인 순간 true를 준다. */
export function pedal(push = PUSH, within = WITHIN) {
  let seen = [];
  return (deg, ms) => {
    seen = seen.filter((s) => ms - s.ms <= within); seen.push({ deg, ms });
    if (!seen.some((s) => ((s.deg - deg + 540) % 360) - 180 >= push)) return false; // 180도를 넘어가도 이어서 잰다
    seen = []; return true;
  };
}

// 손에 드는 기기에서만 권한다. PC에서는 버튼으로 밟는다.
export const canTilt = () => 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;

/** 센서를 켠다. 아이폰은 누른 순간에만 허용 창을 띄울 수 있다. 1.5초 안에 값이 오면 true, 막혔거나 센서가 없으면 false */
export async function listen(onPush) {
  try { if (await DeviceOrientationEvent.requestPermission?.() === 'denied') return false; } catch { return false; }
  const push = pedal();
  return new Promise((ok) => {
    const none = setTimeout(() => { removeEventListener('deviceorientation', hear); ok(false); }, 1500);
    function hear(e) {
      if (e.beta === null) return;
      clearTimeout(none); ok(true);
      if (push(e.beta, performance.now())) onPush();
    }
    addEventListener('deviceorientation', hear);
  });
}
