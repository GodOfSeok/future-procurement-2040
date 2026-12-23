// 인게임 임무 2~8에 쓰는 클래식 미니게임 모음. 키 = 임무 id (missions.js의 MISSIONS[].id)
// 같은 게임을 koo/lab(미니게임 실험실)에서도 그대로 불러다 쓴다.
import star from './star.js';
import hardest from './hardest.js';
import stack from './stack.js';
import match from './match.js';
import pacman from './pacman.js';
import merge from './merge.js';
import delivery from './delivery.js';

export const ARCADE = {
  facility: star, // 임무 2 서류 확인 도장 찍기
  support: hardest, // 임무 3 사업비 가방 지키기
  stock: stack, // 임무 4 드럼통 비축 크레인
  property: match, // 임무 5 서류와 현장 짝 맞추기
  market: pacman, // 임무 6 거래망 순찰 감사
  innovation: merge, // 임무 7 혁신제품 합치기
  vrcheck: delivery, // 임무 8 검수(컨베이어) → 수송선 납품 비행(3D)
};
export const ARCADE_LIST = [star, hardest, stack, match, pacman, merge, delivery];
export { mountMini } from './core.js';
