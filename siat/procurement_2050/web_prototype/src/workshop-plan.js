// 확장 전 배치: ?workshop=old (기존 스마트 창고), ?wh=old (원본 창고).
export const EXPANDED_WORKSHOP = new URLSearchParams(location.search).get('workshop') !== 'old'
  && new URLSearchParams(location.search).get('wh') !== 'old';
export const WORKSHOP_EXTENSION = EXPANDED_WORKSHOP ? 12 : 0;
export const WORKSHOP_STATION_Z = EXPANDED_WORKSHOP ? 7.5 : 3.52;
export const WORKSHOP_BELT_Z = EXPANDED_WORKSHOP ? 8.43 : 4.45;
export const WORKSHOP_HOME_Z = EXPANDED_WORKSHOP ? 6.3 : 2.35;

// 보관 구역의 좌표는 그대로 두고 앞쪽 건축만 12m 늘린다.
export function expandWarehouseShell(root, colliders) {
  if (!EXPANDED_WORKSHOP || root.userData.expandedWorkshop) return;
  for (const tree of [root, colliders]) {
    tree.updateMatrixWorld(true);
    for (const o of [...tree.children]) {
      const architecture = /^(WH_(FLOOR|ROOF|WALLS|LIGHTS|CCTV|BOLLARDS)|COL_FLOOR_|COL_WH_WALL_)/.test(o.name);
      if (architecture) {
        o.traverse(mesh => {
          if (!mesh.isMesh) return;
          mesh.geometry = mesh.geometry.clone();
          const attr = mesh.geometry.attributes.position;
          const inv = mesh.matrixWorld.clone().invert();
          // Vector3 대신 로컬→월드→로컬 계산을 속성에서 직접 수행한다.
          for (let i = 0; i < attr.count; i++) {
            const e = mesh.matrixWorld.elements;
            const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i);
            let wx=e[0]*x+e[4]*y+e[8]*z+e[12];
            const wy=e[1]*x+e[5]*y+e[9]*z+e[13];
            // 중앙 작업 좌표는 유지하고 바깥쪽 건축·충돌 영역만 좌우로 6m 확장한다.
            wx += Math.sign(wx) * 6 * Math.min(1, Math.max(0, (Math.abs(wx) - 14) / 2));
            let wz=e[2]*x+e[6]*y+e[10]*z+e[14];
            if (wz>3.5) wz+=WORKSHOP_EXTENSION*Math.min(1,(wz-3.5)/8.3);
            const a=inv.elements;
            attr.setXYZ(i,a[0]*wx+a[4]*wy+a[8]*wz+a[12],a[1]*wx+a[5]*wy+a[9]*wz+a[13],a[2]*wx+a[6]*wy+a[10]*wz+a[14]);
          }
          attr.needsUpdate=true;mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
        });
      } else {
        const p=o.getWorldPosition(root.position.clone());
        // 병합된 도크·받침은 원점에 있으므로 실제 경계 상자로 전면 부품을 판별한다.
        const front = /^(WH_(DOCK|NARMI_DOCK|PICK_|QUEST_)|COL_WH_(PICK_|DOCK_|QUEST_|BOLLARD_)|ANCHOR_WH_(PICK_|DROP_|QUEST)|ANCHOR_NARMI_HOME|SCREEN_WH_(DOCK|PICK_|QUEST)|HOLO_(FX|LAYER)_WH_(DOCK|PICK_|QUEST))/.test(o.name);
        if (front || (/^ANCHOR_WH_CCTV_/.test(o.name)&&p.z>3.5)) o.position.z+=WORKSHOP_EXTENSION;
      }
    }
    tree.updateMatrixWorld(true);
  }
  root.userData.expandedWorkshop=true;
}
