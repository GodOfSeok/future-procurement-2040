import * as THREE from 'three';

// Instance batches are culled as ONE object. Split static city props into cells so
// off-screen blocks are rejected without changing their world positions or colors.
export function spatialInstances(source, { cellSize = 64, lowGeometry = null, lodDistance = 100 } = {}) {
  const root = new THREE.Group(); root.name = `${source.name}_CELLS`;
  root.position.copy(source.position); root.quaternion.copy(source.quaternion); root.scale.copy(source.scale);
  const cells = new Map(), matrix = new THREE.Matrix4(), position = new THREE.Vector3(), color = new THREE.Color();
  for (let i = 0; i < source.count; i++) {
    source.getMatrixAt(i, matrix); position.setFromMatrixPosition(matrix);
    const key = `${Math.floor(position.x / cellSize)},${Math.floor(position.z / cellSize)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  for (const [key, indices] of cells) {
    const [cx, cz] = key.split(',').map(Number), center = new THREE.Vector3((cx + .5) * cellSize, 0, (cz + .5) * cellSize);
    const make = geometry => {
      const mesh = new THREE.InstancedMesh(geometry, source.material, indices.length);
      mesh.name = `${source.name}_${key}`; mesh.layers.mask = source.layers.mask;
      mesh.castShadow = source.castShadow; mesh.receiveShadow = source.receiveShadow;
      indices.forEach((original, i) => {
        source.getMatrixAt(original, matrix);
        matrix.elements[12] -= center.x; matrix.elements[14] -= center.z;
        mesh.setMatrixAt(i, matrix);
        if (source.instanceColor) { source.getColorAt(original, color); mesh.setColorAt(i, color); }
      });
      mesh.computeBoundingBox(); mesh.computeBoundingSphere(); return mesh;
    };
    if (lowGeometry) {
      const lod = new THREE.LOD(); lod.position.copy(center); lod.layers.mask = source.layers.mask;
      lod.addLevel(make(source.geometry), 0); lod.addLevel(make(lowGeometry), lodDistance, 0.1); root.add(lod);
    } else {
      const mesh = make(source.geometry); mesh.position.copy(center); root.add(mesh);
    }
  }
  return root;
}
