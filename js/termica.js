// Imagem térmica: depois do cenário, desenha de novo só os corpos, em branco, respeitando o que está
// na frente deles (usa a profundidade já gravada).
import * as THREE from 'three';

const LAYER = 5;
let mat = null;
export function renderHeat(r, scene, camera, game) {
  mat = mat || new THREE.ShaderMaterial({
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vN = normalize(normalMatrix * objectNormal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
  gl_Position.z -= 0.00002 * gl_Position.w;
}`,
    fragmentShader: `varying vec3 vN;
void main() { gl_FragColor = vec4(vec3(0.62 + 0.38 * abs(normalize(vN).z)), 1.0); }`,
    side: THREE.DoubleSide,
  });
  let any = false;
  for (const c of game.combatants) {
    if (c === game.player || !c.alive || !c.model || !c.model.root) continue;
    any = true;
    c.model.root.traverse((o) => { if (o.isMesh) o.layers.enable(LAYER); });
  }
  if (!any) return;
  const { background, overrideMaterial } = scene, mask = camera.layers.mask, auto = r.shadowMap.needsUpdate;
  scene.background = null;
  scene.overrideMaterial = mat;
  camera.layers.set(LAYER);
  r.shadowMap.needsUpdate = false;
  r.render(scene, camera);
  camera.layers.mask = mask;
  scene.background = background;
  scene.overrideMaterial = overrideMaterial;
  r.shadowMap.needsUpdate = auto;
}
