// 커피를 마시면 달이가 하는 귀여운 한마디(마실 때마다 무작위)
export const COFFEE_LINES = [
  '아~ 맛있다! ☕ 커피 힘으로 열심히 일해 보자!',
  '카페인 충전 완료! 💪 담합 업체 다 잡으러 가자~',
  '후~ 따뜻해. 오늘 결재 도장도 쾅쾅 찍어 볼까?',
  '음~ 향 좋다! 나르미도 한 잔 줄까? 앗, 로봇이지…',
  '커피 한 잔에 에너지 100%! 세금은 아끼고 일은 빠르게!',
  '꿀꺽꿀꺽~ 드론 배달 커피는 역시 최고야 ✨',
  '하암~ 졸음 저리 가! 오늘의 임무 다 끝내 보자!',
];
export function cuteCoffeeLine() { return COFFEE_LINES[Math.floor(Math.random() * COFFEE_LINES.length)]; }

// 실제 컴퓨터 시간이 아니라 게임 속 시계에 맞춘 한 줄 감상.
export function coffeeMood(minutes) {
  const hour = ((minutes / 60) % 24 + 24) % 24;
  if (hour < 12) return '아, 기분 좋다~!! 오늘도 힘차게 시작해 보자!';
  if (hour < 17) return '커피 한 모금에 잠깐 여유~ 남은 일도 차근차근 해보자!';
  if (hour < 21) return '노을 보며 마시니 더 좋네~ 오늘도 정말 열심히 했다!';
  return '조용한 밤, 따뜻한 한 잔~ 오늘도 수고했어!';
}
