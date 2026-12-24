// Petit atelier de géométrie : on ajoute des primitives colorées, on obtient UNE BufferGeometry fusionnée
// avec position, normal, color, part (0 corps,1 jambe G,2 jambe D,3 bras/arme,4 socle,5 ailes/cape) et team (1 = teinté par la couleur d'équipe).
import * as THREE from 'three';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.part = []; this.team = []; this.stack = [new THREE.Matrix4()]; this._part = 0; }
  setPart(p) { this._part = p; return this; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s, s, s)); this.stack.push(this.stack[this.stack.length - 1].clone().multiply(_m)); return this; }
  pop() { this.stack.pop(); return this; }
  // o : {x,y,z, rx,ry,rz, s | sx,sy,sz, c:'#hex', team:0|1, flat:bool, shade:[bas,haut] (occlusion verticale 0..1), part}
  add(geo, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (o.flat) { if (g === geo) g = geo.clone(); g.computeVertexNormals(); }
    const s = o.s ?? 1;
    _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s));
    const M = this.stack[this.stack.length - 1].clone().multiply(_m); _n.getNormalMatrix(M);
    const flip = M.determinant() < 0;
    const P = g.attributes.position, N = g.attributes.normal, start = this.pos.length / 3;
    g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y || 1;
    _c.set(o.c || '#ffffff'); const sh = o.shade || [0.82, 1];
    const order = flip ? [0, 2, 1] : [0, 1, 2];
    for (let t = 0; t < P.count; t += 3) for (const k of order) {
      const i = t + k; const h = (P.getY(i) - y0) / Math.max(1e-5, y1 - y0), f = sh[0] + (sh[1] - sh[0]) * h;
      _v.fromBufferAttribute(P, i).applyMatrix4(M); this.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(_c.r * f, _c.g * f, _c.b * f); this.part.push(o.part ?? this._part); this.team.push(o.team || 0);
    }
    void start; return this;
  }
  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), { flat: true, ...o }); }
  cyl(rt, rb, h, n, o) { return this.add(new THREE.CylinderGeometry(rt, rb, h, n), o); }
  cone(r, h, n, o) { return this.add(new THREE.ConeGeometry(r, h, n), o); }
  sph(r, w, h, o) { return this.add(new THREE.SphereGeometry(r, w, h), o); }
  dome(r, w, h, o) { return this.add(new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2), o); }
  tor(r, t, a, b, o) { return this.add(new THREE.TorusGeometry(r, t, a, b), o); }
  lathe(pts, n, o) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), o); }
  extrude(pts, depth, o) { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); return this.add(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }), { flat: true, ...o }); }
  ico(r, d, o) { return this.add(new THREE.IcosahedronGeometry(r, d), { flat: true, ...o }); }
  build() {
    const g = new THREE.BufferGeometry(); const F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('color', F(this.col, 3)); g.setAttribute('part', F(this.part, 1)); g.setAttribute('team', F(this.team, 1));
    g.computeBoundingSphere(); g.userData.tris = this.pos.length / 9; return g;
  }
}
