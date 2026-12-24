// Matériaux des décors. Tous passent par la courbure du monde (bend.js) et le brouillard de la scène.
import * as THREE from 'three';
import { applyBend, bend, BEND_GLSL } from '../bend.js';
import { texBruit, texCouches, texDecalques, texSprites } from './textures.js';

const PLAT = { value: new THREE.Vector4(0, 0, 0, 6) }; // sans courbure
const v3 = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
// Uniformes partagés par tous les matériaux d'un monde
export function uniformes() {
  return {
    uTemps: { value: 0 }, uNuit: { value: 0 }, uVent: { value: 1 }, uEclair: { value: 0 }, uCam: { value: 0 }, uFondu: { value: new THREE.Vector2(1e5, 2e5) },
    uCouches: { value: texCouches() }, uBruit: { value: texBruit() },
    uVallee: { value: new THREE.Vector4(-2, -14, 0, 0) }, uValleeC: { value: new THREE.Vector3(0.5, 0.6, 0.7) }, // brume de vallée : y haut, y bas, force
    uLampe: { value: v3('#ffc56a') }, uLum: { value: new THREE.Vector3(1, 1, 1) }, uCiel: { value: new THREE.Vector3(0.6, 0.7, 0.8) },
  };
}

// ---------- décor (bords, flancs, lointain) ----------
export function matDecor(U, lointain = false) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  return applyBend(m, (sh) => {
    Object.assign(sh.uniforms, U); if (lointain) sh.uniforms.uBend = PLAT; // le lointain est posé d'un bloc sur la ligne d'horizon (voir worlds.js)
    sh.vertexShader = 'attribute vec4 aux; attribute float agite; varying vec4 vAux; varying float vHaut; varying float vVoile; uniform float uTemps, uVent, uCam; uniform vec2 uFondu;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAux = aux; vHaut = transformed.y; vVoile = agite;
      ${lointain ? '' : `
      float zm = transformed.z;
      #ifdef USE_INSTANCING
        zm = (instanceMatrix * vec4(transformed, 1.0)).z;
      #endif
      if (transformed.y > 0.0) transformed.y *= 1.0 - smoothstep(uFondu.x, uFondu.y, uCam + 9.0 - zm); // les accessoires sortent de terre dans la brume au lieu de s'y découper
      if (agite != 0.0) {
        float ph = position.x * 0.45 + position.z * 0.3 + position.y * 0.5;
        #ifdef USE_INSTANCING
          ph += instanceMatrix[3].z * 0.7 + instanceMatrix[3].x;
        #endif
        transformed.x += agite * (sin(uTemps * 1.6 + ph) * 0.6 + sin(uTemps * 2.9 + ph * 1.7) * 0.3) * uVent;
        transformed.z += agite * cos(uTemps * 2.1 + ph * 1.3) * 0.45 * uVent;
      }`}`);
    sh.fragmentShader = 'precision highp sampler2DArray; uniform sampler2DArray uCouches; uniform float uNuit, uEclair, uTemps; uniform vec4 uVallee; uniform vec3 uValleeC, uLampe; varying vec4 vAux; varying float vHaut; varying float vVoile;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cou = floor(vAux.z + 0.5); vec2 mat = texture(uCouches, vec3(vAux.x, vAux.y + step(13.5, cou) * uTemps * 0.09, cou)).rg;
        diffuseColor.rgb *= mat.r * 2.0;
        float fen = step(8.5, cou) * step(cou, 9.5);
        totalEmissiveRadiance += mix(vColor.rgb * (0.4 + mat.r * 1.2), uLampe, fen) * (max(vAux.w, 0.0) + max(-vAux.w, 0.0) * uNuit) * mat.g;`)
      .replace('#include <opaque_fragment>', `
        outgoingLight *= 1.0 + uEclair * 0.5;
        ${lointain ? '' : 'outgoingLight = mix(outgoingLight, uValleeC, (1.0 - smoothstep(uVallee.y, uVallee.x, vHaut)) * uVallee.z);'}
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', lointain ? `
        #ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * (1.0 + uEclair * 0.35), clamp(vVoile + (1.0 - vVoile) * (1.0 - smoothstep(-7.0, 9.0, vHaut)) * 0.62, 0.0, 1.0));
        #endif` : '#include <fog_fragment>');
  }, lointain ? 'dl' : 'dp');
}

// ---------- sol ----------
export function matSol(U, tex, S) {
  const m = new THREE.MeshLambertMaterial({ map: tex });
  const u = {
    uPlaque: { value: new THREE.Vector4(...(S.plaque || [0.6, 0.7, 0, 0])) }, uPlaqueC: { value: v3(S.plaqueC || '#ffffff') },
    uBande: { value: new THREE.Vector4(...(S.bande || [0, 0, 0, 0])) }, uBandeC: { value: v3(S.bandeC || '#ffffff') }, uFiletC: { value: v3(S.filetC || '#f2b63c') },
    uFlaque: { value: S.flaque || 0 }, uSouffle: { value: S.souffle || 0 }, uVeine: { value: v3(S.veineC || '#ff7a2a') }, uTeinte: { value: v3(S.teinte || '#ffffff').multiplyScalar(S.clair || 1) }, uDec: { value: new THREE.Vector2(S.dx || 0, S.dz || 0) },
  };
  return applyBend(m, (sh) => {
    Object.assign(sh.uniforms, U, u);
    sh.vertexShader = 'attribute float bord; varying float vBord; varying vec2 vSol; uniform vec2 uDec;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vBord = bord; vec4 ps = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        ps = instanceMatrix * ps;
      #endif
      ps = modelMatrix * ps; vSol = ps.xz; vMapUv = vec2(vSol.x + uDec.x, -vSol.y + uDec.y) * 0.125;`);
    sh.fragmentShader = `varying float vBord; varying vec2 vSol; uniform sampler2D uBruit; uniform float uTemps, uFlaque, uSouffle, uEclair; uniform vec4 uPlaque, uBande; uniform vec3 uPlaqueC, uBandeC, uFiletC, uVeine, uTeinte, uCiel;\n` + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec4 tx = texture2D(map, vMapUv); diffuseColor.rgb *= tx.rgb * uTeinte;
        vec4 n1 = texture2D(uBruit, vSol * 0.017), n2 = texture2D(uBruit, vSol * 0.059 + 0.37), n3 = texture2D(uBruit, vSol * 0.27);
        diffuseColor.rgb *= 0.87 + 0.26 * (n1.r * 0.55 + n2.g * 0.45);
        float lum = dot(tx.rgb, vec3(0.4));
        float pl = smoothstep(uPlaque.x, uPlaque.y, n2.r * 0.5 + n1.g * 0.27 + n3.a * 0.23 + uPlaque.w * (1.0 - smoothstep(0.0, 2.6, vBord))) * uPlaque.z;
        diffuseColor.rgb = mix(diffuseColor.rgb, uPlaqueC * (0.72 + n3.a * 0.34 + lum * 0.3), pl);
        if (uBande.z > 0.0) {
          float dans = smoothstep(uBande.x - 0.02, uBande.x + 0.02, vBord) * (1.0 - smoothstep(uBande.y - 0.02, uBande.y + 0.02, vBord));
          float ray = uBande.w > 0.5 ? smoothstep(0.46, 0.5, abs(fract((vSol.x + vSol.y) * 0.8) - 0.5) * 2.0) : 1.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, uBandeC * (0.55 + lum * 0.75), dans * uBande.z * ray);
          float fi = (1.0 - smoothstep(0.045, 0.075, abs(vBord - uBande.x))) + (1.0 - smoothstep(0.045, 0.075, abs(vBord - uBande.y)));
          diffuseColor.rgb = mix(diffuseColor.rgb, uFiletC * (0.6 + lum * 0.7), min(1.0, fi) * uBande.z);
        }
        if (uSouffle > 0.0) { float so = texture2D(uBruit, vec2(vSol.x * 0.03 + uTemps * 0.11, vSol.y * 0.16 + sin(vSol.x * 0.2 + uTemps * 0.7) * 0.02)).r; diffuseColor.rgb = mix(diffuseColor.rgb, uPlaqueC, smoothstep(0.55, 0.85, so) * uSouffle); }
        diffuseColor.rgb *= mix(0.58, 1.0, smoothstep(-0.05, 0.95, vBord));
        totalEmissiveRadiance += uVeine * tx.a * (0.75 + 0.35 * sin(uTemps * 1.7 + n1.g * 18.0));
        float fl = 0.0; if (uFlaque > 0.0) { float fv = n2.g * 0.6 + n1.r * 0.34 + (0.62 - lum) * 0.1; fl = smoothstep(0.60, 0.68, fv) * uFlaque; diffuseColor.rgb *= 1.0 - 0.2 * smoothstep(0.42, 0.62, fv) * uFlaque; }`)
      .replace('#include <opaque_fragment>', `
        if (fl > 0.0) { float go = texture2D(uBruit, vSol * 0.55 + vec2(uTemps * 0.31, -uTemps * 0.27)).b; float rid = 1.0 - smoothstep(0.02, 0.12, abs(go - 0.3)); outgoingLight = mix(outgoingLight * 0.72, uCiel * (1.05 + rid * 0.5 + uEclair), fl * (0.34 + 0.22 * smoothstep(12.0, 46.0, vViewPosition.z))); }
        outgoingLight *= 1.0 + uEclair * 0.35;
        #include <opaque_fragment>`);
  }, 'sol');
}

// ---------- décalques posés sur la piste ----------
export function matDecalque(U) {
  const m = new THREE.MeshLambertMaterial({ map: texDecalques(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return applyBend(m, (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 cel; varying vec3 vCel;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCel = cel; vMapUv = (vec2(mod(cel.x, 4.0), 3.0 - floor(cel.x / 4.0)) + uv * 0.98 + 0.01) * 0.25;');
    sh.fragmentShader = 'varying vec3 vCel;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vCel.y; totalEmissiveRadiance += vColor.rgb * vCel.z;');
  }, 'dec');
}

// ---------- fluides : eau, lave, marais, mer de nuages ----------
const FLUIDE = {
  eau: `float n = texture2D(uBruit, p * 0.011 + t * vec2(0.004, 0.0025)).r, m = texture2D(uBruit, p * vec2(0.021, 0.034) - t * vec2(0.003, 0.006)).g;
    vec2 q = p + (vec2(n, m) - 0.5) * 5.0;
    float a = texture2D(uBruit, q * 0.052 + t * vec2(0.010, 0.016)).b, b = texture2D(uBruit, q.yx * 0.037 + 0.5 + t * vec2(-0.012, 0.007)).b;
    float w = smoothstep(0.24, 0.0, a) * smoothstep(0.75, 0.08, b) + smoothstep(0.2, 0.0, b) * smoothstep(0.7, 0.1, a) * 0.8;
    col = mix(uC1, uC2, smoothstep(0.22, 0.8, n * 0.55 + m * 0.45)); col = mix(col, uC3, min(1.0, w) * (0.14 + 0.4 * smoothstep(0.4, 0.75, m)) * proche);
    float ecl = smoothstep(0.80, 0.97, texture2D(uBruit, p * 0.16 + t * vec2(0.03, -0.022)).a) * smoothstep(0.45, 0.8, n); col += uSoleil * ecl * 0.5;
    float rive = 1.0 - smoothstep(0.0, 1.5 + 0.7 * sin(p.y * 0.7 + t) , abs(p.x) - uRive); col = mix(col, uC3, rive * smoothstep(0.75, 0.3, a) * 0.7);
    col *= uLum;`,
  lave: `float n = texture2D(uBruit, p * 0.016 + t * vec2(0.002, 0.004)).r;
    float e = texture2D(uBruit, p * 0.034 + (n - 0.5) * 0.3 + t * vec2(0.001, 0.007)).b, f = texture2D(uBruit, p * 0.05 + t * vec2(-0.006, 0.01)).g, g = texture2D(uBruit, p * 0.21).a;
    float ch = smoothstep(0.42, 0.03, e) * 0.85 + smoothstep(0.52, 0.86, f * 0.7 + n * 0.3) * 0.75;
    vec3 croute = uC1 * (0.7 + g * 0.7) * uLum; col = mix(croute, uC2 * 1.15, smoothstep(0.12, 0.75, ch)); col = mix(col, uC3 * 1.25, smoothstep(0.75, 1.35, ch)); col *= 0.92 + 0.12 * sin(t * 0.9 + n * 12.0);`,
  marais: `float n = texture2D(uBruit, p * 0.014 + t * vec2(0.0015, 0.001)).r, f = texture2D(uBruit, p * 0.052 + n * 0.1 + t * vec2(0.002, 0.003)).g, c = texture2D(uBruit, p * 0.22).b;
    float al = smoothstep(0.50, 0.60, n * 0.5 + f * 0.5); col = mix(uC1, uC1 * 1.7 + uCiel * 0.10, smoothstep(0.35, 0.75, texture2D(uBruit, p * vec2(0.02, 0.09) + t * vec2(0.0, 0.006)).r));
    col = mix(col, uC2 * (0.55 + smoothstep(0.02, 0.2, c) * 0.55), al * 0.92); float bu = texture2D(uBruit, p * 0.09 + 0.3).b; float an = abs(fract(t * 0.16 + n * 3.0) * 0.5 - bu * 0.8); col += uC3 * (1.0 - al) * (1.0 - smoothstep(0.0, 0.03, an)) * 0.35; col *= uLum;`,
  brume: `float n = texture2D(uBruit, p * 0.012 + t * vec2(0.0022, 0.0012)).r, f = texture2D(uBruit, p * 0.033 + n * 0.1 + t * vec2(0.004, 0.002)).g; col = mix(uC1, uC2, smoothstep(0.25, 0.8, n * 0.6 + f * 0.4)); col = mix(col, uC3, smoothstep(0.6, 0.9, f) * 0.5); col *= uLum;`,
  glace: `float n = texture2D(uBruit, p * 0.013).r, e = texture2D(uBruit, p * 0.019 + (n - 0.5) * 0.12).b, e2 = texture2D(uBruit, p.yx * 0.047 + (n - 0.5) * 0.1).b, g = texture2D(uBruit, p * 0.09).a, m = texture2D(uBruit, p * 0.03 + 0.4).g;
    col = mix(uC1, uC2, smoothstep(0.25, 0.75, n * 0.7 + g * 0.3)); float cr = smoothstep(0.06, 0.0, e) * 0.9 + smoothstep(0.05, 0.0, e2) * 0.4; col = mix(col, uC3, min(1.0, cr) * 0.8); col = mix(col, uC3, smoothstep(0.52, 0.66, m) * 0.85); col += uSoleil * smoothstep(0.86, 0.97, texture2D(uBruit, p * 0.31 + 0.2).a) * 0.25 * (0.5 + 0.5 * sin(t * 1.3 + n * 30.0)); col *= uLum;`,
  nuages: `float n = texture2D(uBruit, p * 0.0065 + t * vec2(0.0016, 0.0008)).r, f = texture2D(uBruit, p * 0.019 + n * 0.12 + t * vec2(0.003, 0.001)).g, g = texture2D(uBruit, p * 0.06 + f * 0.1 + t * vec2(0.004, 0.002)).a;
    float d = n * 0.55 + f * 0.33 + g * 0.12, d2 = texture2D(uBruit, (p + vec2(5.0, -4.0)) * 0.0065 + t * vec2(0.0016, 0.0008)).r * 0.55 + texture2D(uBruit, (p + vec2(3.0, -2.0)) * 0.019 + n * 0.12 + t * vec2(0.003, 0.001)).g * 0.33 + g * 0.12;
    col = mix(uC1, uC2, smoothstep(0.28, 0.66, d)); col = mix(col, uC3, smoothstep(0.02, 0.2, d - d2 + 0.06) * smoothstep(0.35, 0.6, d)); col *= uLum;`,
};
export function matFluide(U, type, c, o = {}) {
  const u = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  Object.assign(u, { uTemps: U.uTemps, uBruit: U.uBruit, uLum: U.uLum, uCiel: U.uCiel, uEclair: U.uEclair, uBend: bend.uBend, uC1: { value: v3(c[0]) }, uC2: { value: v3(c[1]) }, uC3: { value: v3(c[2]) }, uSoleil: { value: v3(o.soleil || '#fff2d0') }, uRive: { value: o.rive ?? 1e4 }, uVague: { value: o.vague ?? 0 } });
  return new THREE.ShaderMaterial({
    uniforms: u, fog: true,
    vertexShader: BEND_GLSL + `varying vec2 vP; varying float vFogDepth; uniform float uTemps, uVague; uniform sampler2D uBruit;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; if (uVague > 0.0) w.y += (texture2D(uBruit, w.xz * 0.0065 + uTemps * vec2(0.0016, 0.0008)).r - 0.5) * uVague; w.xyz = bendPos(w.xyz); vec4 mv = viewMatrix * w; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying float vFogDepth; uniform float uTemps, uRive, uEclair, fogNear, fogFar; uniform vec3 fogColor, uC1, uC2, uC3, uLum, uCiel, uSoleil; uniform sampler2D uBruit;
      void main() { vec2 p = vP; float t = uTemps; vec3 col; float proche = 1.0 - smoothstep(60.0, 170.0, vFogDepth);
        ${FLUIDE[type]}
        gl_FragColor = vec4(col * (1.0 + uEclair * 0.4), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear * ${(o.voile0 ?? 1).toFixed(2)}, fogFar * ${(o.voile1 ?? 1.25).toFixed(2)}, vFogDepth));
      }`,
  });
}

// ---------- sprites : halos, taches de lumière au sol, brumes, astres ----------
// iPos : x, y, z, phase ; iTai : largeur, hauteur, cellule, mode ; iCol : rgb (linéaire), alpha.
// mode 0 face caméra, 1 additif, 2 additif posé au sol, +4 : seulement quand il fait sombre, +8 : vacille
export function matSprites(U, ciel = false) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTemps: U.uTemps, uNuit: U.uNuit, uEclair: U.uEclair, uBend: ciel ? PLAT : bend.uBend, uSprites: { value: texSprites() } },
    fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: BEND_GLSL + `attribute vec4 iPos, iTai, iCol; varying vec2 vUv; varying vec4 vCol; varying float vAdd, vFogDepth; uniform float uTemps, uNuit, uEclair;
      void main() {
        float md = iTai.w, f = iCol.a; if (md >= 8.0) { md -= 8.0; f *= 0.86 + 0.09 * sin(uTemps * 9.0 + iPos.w * 20.0) + 0.07 * sin(uTemps * 23.0 + iPos.w * 7.0); }
        if (md >= 4.0) { md -= 4.0; f *= uNuit; }
        vec3 c = iPos.xyz; ${ciel ? 'c.x += sin(uTemps * 0.03 + iPos.w * 6.0) * iTai.x * 0.08;' : 'if (md < 0.5) { c.x += sin(uTemps * 0.11 + iPos.w * 6.3) * iTai.x * 0.22; f *= 0.75 + 0.25 * sin(uTemps * 0.23 + iPos.w * 9.0); }'}
        if (iTai.z > 5.5 && iTai.z < 6.5) f *= uEclair;
        vec4 w; vec4 mv;
        if (md > 1.5) { w = modelMatrix * vec4(c.x + position.x * iTai.x, c.y, c.z - position.y * iTai.y, 1.0); w.xyz = bendPos(w.xyz); mv = viewMatrix * w; mv.xyz *= 0.997; }
        else { w = modelMatrix * vec4(c, 1.0); w.xyz = bendPos(w.xyz); mv = viewMatrix * w; mv.xy += position.xy * iTai.xy; ${ciel ? '' : 'mv.xyz *= 1.0 - min(0.6 / max(1.0, -mv.z), 0.2);'} }
        vFogDepth = -mv.z; if (f < 0.004) mv = vec4(0.0, 0.0, 10.0, 1.0);
        vAdd = md > 0.5 ? 1.0 : 0.0; vCol = vec4(iCol.rgb, f); vUv = (vec2(mod(iTai.z, 4.0), 3.0 - floor(iTai.z / 4.0)) + (position.xy + 0.5) * 0.98 + 0.01) * 0.25;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vCol; varying float vAdd, vFogDepth; uniform sampler2D uSprites; uniform float fogNear, fogFar; uniform vec3 fogColor;
      void main() { vec4 t = texture2D(uSprites, vUv); float a = t.a * vCol.a; if (a < 0.003) discard; gl_FragColor = vec4(t.rgb * vCol.rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        ${ciel ? '' : 'a *= 1.0 - smoothstep(fogNear, fogFar * 1.1, vFogDepth); a *= smoothstep(1.0, 7.0, vFogDepth);'}
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vAdd)); }`,
  });
}

// ---------- particules d'ambiance : tout est calculé dans le shader ----------
// P : { n, boite:[x,y,z], bas, vit:[x,y,z], derive, taille, long (étirement), c:[hex,hex], alpha, add, clign, tourne, forme 0 rond doux | 1 feuille | 2 trait }
export function matParticules(U, P) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTemps: U.uTemps, uCam: U.uCam, uBend: bend.uBend, uBoite: { value: new THREE.Vector4(P.boite[0], P.boite[1], P.boite[2], P.bas || 0) }, uVit: { value: new THREE.Vector3(...P.vit) },
      uPar: { value: new THREE.Vector4(P.taille, P.long || 0, P.derive || 0, P.clign || 0) }, uCA: { value: v3(P.c[0]) }, uCB: { value: v3(P.c[1] || P.c[0]) }, uAl: { value: new THREE.Vector2(P.alpha, P.add ? 1 : 0) } },
    fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: BEND_GLSL + `attribute vec4 graine; varying vec2 vQ; varying vec4 vC; varying float vFogDepth; uniform float uTemps, uCam; uniform vec4 uBoite, uPar; uniform vec3 uVit, uCA, uCB; uniform vec2 uAl;
      void main() {
        float k = 0.7 + graine.w * 0.6; vec3 p = graine.xyz * uBoite.xyz + uVit * uTemps * k;
        p.x += sin(uTemps * (0.7 + graine.w) + graine.x * 40.0) * uPar.z; p.y += cos(uTemps * (0.5 + graine.z) + graine.y * 40.0) * uPar.z * 0.5;
        p.x = mod(p.x, uBoite.x) - uBoite.x * 0.5; p.y = mod(p.y, uBoite.y) + uBoite.w; p.z = mod(p.z - uCam, uBoite.z) + uCam - uBoite.z + 7.0;
        vec3 w = bendPos(p); vec4 mv = viewMatrix * vec4(w, 1.0); vFogDepth = -mv.z;
        float al = uAl.x * smoothstep(5.0, 11.0, vFogDepth) * (1.0 - smoothstep(uBoite.z * 0.6, uBoite.z, vFogDepth)); float t = uPar.x * (0.65 + graine.w * 0.7);
        if (uPar.w > 0.0) al *= smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(uTemps * uPar.w * (0.6 + graine.y) + graine.z * 60.0));
        ${P.long ? 'vec3 vv = normalize(mat3(viewMatrix) * uVit); vec3 co = normalize(cross(vv, vec3(0.0, 0.0, 1.0))); mv.xyz += co * position.x * t + vv * position.y * uPar.y;'
      : P.tourne ? 'float a = uTemps * (1.0 + graine.w * 2.0) + graine.x * 20.0; float fl = 0.35 + 0.65 * abs(cos(uTemps * 2.1 * k + graine.z * 30.0)); vec2 q = position.xy * vec2(1.0, fl) * t; mv.xy += vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));' : 'mv.xy += position.xy * t;'}
        vQ = position.xy * 2.0; vC = vec4(mix(uCA, uCB, step(0.5, graine.w)), al); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vFogDepth; uniform vec2 uAl; uniform float fogNear, fogFar; uniform vec3 fogColor;
      void main() { float d = ${P.forme === 1 ? 'length(vQ * vec2(1.0, 1.9))' : P.forme === 2 ? 'abs(vQ.x) * 0.8 + vQ.y * vQ.y * 0.3' : 'length(vQ)'}; float a = vC.a * smoothstep(1.0, ${P.forme === 1 ? '0.86' : '0.25'}, d); if (a < 0.004) discard;
        gl_FragColor = vec4(vC.rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - uAl.y)); }`,
  });
}
