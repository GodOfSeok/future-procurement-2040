import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { spatialInstances } from '../src/spatial-instances.js';

test('cell batches preserve all instance transforms, colors, material and layers', () => {
  const geometry = new THREE.BoxGeometry(), material = new THREE.MeshStandardMaterial();
  const source = new THREE.InstancedMesh(geometry, material, 3);
  source.name = 'TREES'; source.position.set(4, -30, 7); source.layers.set(4);
  const input = [[-75, 0, 12], [5, 1, 35], [170, 2, -60]], matrix = new THREE.Matrix4();
  input.forEach((p,i) => { source.setMatrixAt(i, matrix.makeTranslation(...p)); source.setColorAt(i, new THREE.Color(i === 0 ? 'red' : i === 1 ? 'green' : 'blue')); });
  const root = spatialInstances(source); root.updateMatrixWorld(true);
  let count = 0; const actual = [];
  root.traverse(o => {
    if (!o.isInstancedMesh) return;
    assert.equal(o.material, material); assert.equal(o.layers.mask, source.layers.mask);
    assert.ok(o.boundingSphere.radius > 0); assert.equal(o.frustumCulled, true);
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix); matrix.premultiply(o.matrixWorld);
      const pos = new THREE.Vector3().setFromMatrixPosition(matrix), c = new THREE.Color(); o.getColorAt(i,c);
      actual.push([pos.toArray(), c.getHex()]); count++;
    }
  });
  assert.equal(count, 3);
  input.forEach((p,i) => assert.ok(actual.some(([a,c]) => a.every((v,j) => v === p[j] + source.position.getComponent(j)) && c === [0xff0000,0x008000,0x0000ff][i])));
});

test('far cells select low geometry and retain material for day/night updates', () => {
  const material = new THREE.MeshStandardMaterial(), high = new THREE.BoxGeometry(1,1,1,4,4,4), low = new THREE.BoxGeometry();
  const source = new THREE.InstancedMesh(high,material,1); source.setMatrixAt(0,new THREE.Matrix4());
  const root = spatialInstances(source,{lowGeometry:low}); root.updateMatrixWorld(true);
  const lod = root.children[0], camera = new THREE.PerspectiveCamera(); camera.position.set(500,0,0); camera.updateMatrixWorld(); lod.update(camera);
  assert.equal(lod.levels[0].object.visible,false); assert.equal(lod.levels[1].object.visible,true);
  assert.equal(lod.levels[1].object.material,material);
});
