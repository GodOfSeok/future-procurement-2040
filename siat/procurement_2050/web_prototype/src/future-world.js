import * as THREE from 'three';
import { mergeStatic } from './staticmerge.js';
import { setupGardenCity } from './future-city.js';
import { setupCampusArchitecture } from './future-campus.js';
import { setupLobbyHoloTable } from './future-lobby.js';
import { setupWarehouseLanes } from './future-warehouse.js';
import { EXPANDED_WORKSHOP } from './workshop-plan.js';
import { createSurfaceLibrary, finishMaterial, planarFloorUV } from './future-materials.js';

// 캐릭터와 충돌체는 건드리지 않는 공간 연출 계층. world=classic으로 제외한다.
export const futureWorld = new URLSearchParams(location.search).get('world') !== 'classic';

export function setupFutureWorld({ hall, warehouse, scene, city }) {
  const surfaces = createSurfaceLibrary();
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xe5eeeb, roughness: 0.24, metalness: 0.12, clearcoat: 0.65 });
  const floor = new THREE.MeshPhysicalMaterial({ color: 0xc8ccc3, roughness: 0.3, metalness: 0.16, clearcoat: 0.55 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x577783, metalness: 0.8, roughness: 0.23 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x102c3a, metalness: 0.3, roughness: 0.3 });
  const cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x57e5ee).multiplyScalar(1.3), toneMapped: false });
  const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd598).multiplyScalar(1.25), toneMapped: false });
  const cache = new Map();
  finishMaterial(floor, surfaces.stone, { color: true, bump: 0.018 });
  finishMaterial(metal, surfaces.metal, { bump: 0.008 });
  finishMaterial(pearl, surfaces.stone, { bump: 0.003 });
  for (const root of [hall, warehouse].filter(Boolean)) root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    // CargoField는 원본 재질 이름으로 화물 종류를 판별한다.
    // 포장 화물의 M_Panel_WhiteGloss를 건축 패널 재질로 바꾸면 검수 장비가 사라진다.
    for (let parent = o; parent; parent = parent.parent) if (parent.name === 'WH_CARGO') return;
    const old = o.material, name = old.name;
    if (old.map || old.isShaderMaterial || /Holo|Screen|Glass|Plant|Helper/.test(name)) return;
    if (/Floor_WarmWhite|Floor_Booth/.test(name)) { o.material = floor; planarFloorUV(o); }
    else if (/Panel_White|Panel_Mist|Wall_Off|Ceiling_White/.test(name)) o.material = pearl;
    else if (/Aluminum/.test(name)) o.material = metal;
    else if (/Graphite|Panel_Navy/.test(name)) o.material = dark;
    else if (/Emit/.test(name)) {
      if (!cache.has(old)) { const m = old.clone(); m.emissiveIntensity = Math.min(1.15, old.emissiveIntensity || 0.65); cache.set(old, m); }
      o.material = cache.get(old);
    }
  });

  const interior = new THREE.Group(); interior.name = 'FUTURE_ARCHITECTURE'; scene.add(interior);
  const box = (parent, size, pos, mat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat); mesh.position.set(...pos); parent.add(mesh); return mesh;
  };
  const ring = (parent, x, y, z, radius, thickness, mat, arc = Math.PI * 2) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, thickness, 6, 96, arc), mat);
    mesh.rotation.x = Math.PI / 2; mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  };
  setupCampusArchitecture(hall, scene);
  const lobby = setupLobbyHoloTable(hall, scene);
  for (const x of [-15.7, 15.7]) {
    box(interior, [0.045, 0.045, 23], [x, 0.09, -1], cyan);
    box(interior, [0.08, 0.07, 23], [x, 6.45, -1], gold);
  }
  box(interior, [24, 0.05, 0.05], [0, 0.09, -15.7], cyan);
  // 바닥 빛은 통행로를 따라 얇게만 배치한다.
  for (const radius of [3.2, 3.35]) ring(interior, 0, 0.025, 0, radius, 0.012, cyan);
  for (let z = -10; z <= 10; z += 2) for (const x of [-0.5, 0.5]) box(interior, [0.03, 0.012, 0.32], [x, 0.026, z], cyan);
  const fill = new THREE.PointLight(0x9cecff, 28, 22, 2); fill.position.set(0, 5, -2); interior.add(fill);
  const warm = new THREE.PointLight(0xffdda8, 24, 18, 2); warm.position.set(-8, 4.5, -8); interior.add(warm);
  mergeStatic(interior);

  // 이미 충돌과 좌석이 연결된 가구는 형태를 유지하고 소재만 바꾼다.
  const furniture = new Map();
  for (const name of ['LOBBY_LOUNGE', 'BOARD_VIEWING_LOUNGE', 'PLANT_STYLE_REPLACEMENTS']) {
    const furnitureRoot = scene.getObjectByName(name);
    if (furnitureRoot?.userData.designedInterior) continue;
    furnitureRoot?.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material) || o.material.map) return;
      const old = o.material;
      if (!old.isMeshStandardMaterial) return;
      if (!furniture.has(old)) {
        const m = old.clone();
        const hsl = old.color.getHSL({});
        if (hsl.s < 0.15) {
          m.color.set(hsl.l > 0.65 ? 0xdbe9e7 : hsl.l > 0.35 ? 0x406273 : 0x17303e);
          m.metalness = 0.22; m.roughness = 0.46;
          if (hsl.l > 0.25 && hsl.l < 0.65) {
            finishMaterial(m, surfaces.fabric, { bump: 0.012 });
            m.metalness = 0; m.roughness = 0.95;
          }
        } else if (hsl.h < 0.15) {
          m.color.lerp(new THREE.Color(0xc4ac88), 0.35);
        }
        furniture.set(old, m);
      }
      o.material = furniture.get(old);
    });
  }

  // 높은 천장과 낮은 바닥 표시만 추가해 로봇·물품·화면의 동선을 비운다.
  if (warehouse) {
    const logistics = new THREE.Group(); logistics.name = 'FUTURE_LOGISTICS';
    warehouse.add(logistics);
    const mint = new THREE.MeshBasicMaterial({ color: 0x79e6b5, toneMapped: false });
    for (const x of [-14, -7, 0, 7, 14]) {
      box(logistics, [0.3, 0.12, 21], [x, 8.3, -1], dark);
      box(logistics, [0.12, 0.035, 20.8], [x, 8.22, -1], cyan);
      for (let z = -10; z < 5 && !EXPANDED_WORKSHOP; z += 1.4) {
        box(logistics, [0.04, 0.008, 0.48], [x, 0.025, z], cyan);
      }
    }
    // 출고(민트)와 검수(황금색)를 기존 안내판과 같은 위치에서 강조한다.
    for (const [x, z, w, d, mat] of EXPANDED_WORKSHOP?[]:[[3.5, 8, 3.5, 1.8, mint], [9.5, 7.6, 4.6, 2.5, gold]]) {
      for (const side of [-1, 1]) {
        box(logistics, [w, 0.008, 0.035], [x, 0.027, z + side * d / 2], mat);
        box(logistics, [0.035, 0.008, d], [x + side * w / 2, 0.027, z], mat);
      }
    }
    if(!EXPANDED_WORKSHOP)setupWarehouseLanes(logistics);
    mergeStatic(logistics);
    logistics.traverse(o => { o.raycast = () => {}; });
  }
  interior.traverse(o => { o.raycast = () => {}; });

  // 광고로 가득했던 근경을 새로운 유리 스카이라인으로 교체한다.
  for (const name of ['CITY_TOWERS', 'CITY_NEON', 'CITY_LED_BOARDS']) {
    const o = city.group.getObjectByName(name); if (o) o.visible = false;
  }
  city.group.traverse(o => { if (/^CITY_TICKER_|^CITY_SHOPS_/.test(o.name)) o.visible = false; });
  setupGardenCity(city);
  // 창밖 정원이 흰 반사막 뒤에 묻히지 않도록 커튼월의 반사 농도를 낮춘다.
  hall.getObjectByName('WALL_PERIMETER')?.traverse(o => {
    if (o.isMesh && o.material.name === 'M_Glass_Curtain') {
      o.material.opacity = 0.045;
      o.material.envMapIntensity = 0.55;
    }
  });
  scene.fog = new THREE.FogExp2(0xc7dce5, 0.0015);

  // 공중 데이터 입자: 화면 전체를 번쩍이게 하지 않고 중앙 공간에만 천천히 흐른다.
  const coords = [];
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996, r = 1.5 + (i % 7) * 0.35;
    coords.push(Math.cos(a) * r, 2.6 + (i % 17) * 0.17, Math.sin(a) * r);
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  const particles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0x9afaff, size: 0.022, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(particles);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dayFog = new THREE.Color(0xb6d2df), nightFog = new THREE.Color(0x14263d);
  return { update(dt) {
    if (!reduced) particles.rotation.y += dt * 0.035;
    lobby.update(dt);
    scene.fog.color.copy(nightFog).lerp(dayFog, city.light.day);
  } };
}
