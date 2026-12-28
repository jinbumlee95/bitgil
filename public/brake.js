// 젖은 노면 등급으로 대략의 제동거리를 구한다.
// 등급은 제동력지수(G)의 구간이고 거리는 G에 반비례한다. 여기서는 등급마다 가장 낮은 G를 쓴다.
export const G_MIN = { 1: 1.55, 2: 1.4, 3: 1.25, 4: 1.1 };
// 66이면 시속 80km에서 1등급과 4등급의 차이가 약 17m다. 한국타이어 안내의 '최대 18m, 30%'에 맞춘 값이다.
export const BASE = 66;
// 제동거리는 속도의 제곱에 비례한다.
export const stopDistance = (grade, kmh = 80) => (BASE / G_MIN[grade]) * (kmh / 80) ** 2;
export const stopTime = (grade, kmh = 80) => (2 * stopDistance(grade, kmh)) / (kmh / 3.6);
// 브레이크를 밟고 t초 뒤까지 간 거리
export function travelled(grade, t, kmh = 80) {
  return along(stopDistance(grade, kmh), t, kmh);
}
// d미터에서 멈추는 차가 일정하게 느려질 때 걸리는 시간과, t초 뒤까지 간 거리
export const timeFor = (d, kmh) => (2 * d) / (kmh / 3.6);
export function along(d, t, kmh) {
  const T = timeFor(d, kmh), v = kmh / 3.6;
  return t >= T ? d : v * t - (v / T / 2) * t * t;
}
// 눈길은 등급이 없어 계산하지 않고, 한국타이어가 시속 40km 눈길에서 시험한 거리를 그대로 쓴다. (뉴시스 2026-12-24)
export const SNOW = { kmh: 40, names: ['사계절용', '스노우 타이어'], dist: [37.84, 18.49] };
// 같은 크기에 등급이 둘 이상 등록돼 있으면 낮은 쪽을 쓴다.
export const gradeOf = (tire, size) => (tire.sizes[size] ? Math.max(...tire.sizes[size]) : null);
export function verdict(a, b, size, kmh = 80) {
  const [ga, gb] = [gradeOf(a, size), gradeOf(b, size)];
  if (ga === gb) return { gap: 0, longer: null };
  return { gap: Math.round(Math.abs(stopDistance(ga, kmh) - stopDistance(gb, kmh))), longer: ga > gb ? 0 : 1 };
}
