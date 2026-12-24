// Courbure du monde : la sim reste droite, seule la projection à l'écran se courbe (pistes qui tournent, montent, plongent).
// Les ombres sont calculées dans l'espace droit, elles restent donc justes.
import * as THREE from 'three';
export const bend = { uBend: { value: new THREE.Vector4(0, 0, 0, 6) } }; // x: courbe latérale, y: courbe verticale, z: origine (z three de la caméra), w: distance plate
export const BEND_GLSL = 'uniform vec4 uBend;\nvec3 bendPos(vec3 p){ float d = max(0.0, uBend.z - p.z - uBend.w); p.x += uBend.x*d*d; p.y += uBend.y*d*d; return p; }\n';
export const BEND_PROJECT = `
vec4 bw = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  bw = batchingMatrix * bw;
#endif
#ifdef USE_INSTANCING
  bw = instanceMatrix * bw;
#endif
bw = modelMatrix * bw;
bw.xyz = bendPos( bw.xyz );
vec4 mvPosition = viewMatrix * bw;
gl_Position = projectionMatrix * mvPosition;`;
// Ajoute la courbure à un matériau three standard. extra(shader) permet d'ajouter ses propres modifications.
export function applyBend(mat, extra, key = '') {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBend = bend.uBend;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + BEND_GLSL).replace('#include <project_vertex>', BEND_PROJECT);
    if (extra) extra(sh);
  };
  mat.customProgramCacheKey = () => 'bend' + key;
  return mat;
}
// Même formule côté JS (étiquettes, projection). p : THREE.Vector3 en repère three, modifié sur place.
export function bendVec(p) { const b = bend.uBend.value, d = Math.max(0, b.z - p.z - b.w); p.x += b.x * d * d; p.y += b.y * d * d; return p; }
