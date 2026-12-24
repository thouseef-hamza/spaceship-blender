// The ship itself: parts, areas, doors, the lift, and everything that moves by itself.
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from '../vendor/three-mesh-bvh.js';
import { loadZone, getBuffer } from './assets.js';
import { roomMaterials, roomUniforms, U } from './surface.js';
const V3 = THREE.Vector3, X = new V3(1, 0, 0), TAU = Math.PI * 2;
export const HX = -2, RF = 25.38;
export const ZONES = { out: 'Outside', bridge: 'Bridge', cor: 'Corridors', explorer: 'Explorer hall', making: 'Making hall', engine: 'Engine room', star: 'Star-map room', garage: 'Vehicle garage', r0: 'Bedrooms', r1: 'Kitchen', r2: 'Garden', r3: 'Medbay', r4: 'School', r5: 'Pool', r6: 'Living room', r7: 'Hologram room', r8: 'Farm', r9: 'Parents room', r10: 'Gym', r11: 'Quiet room' };
// boxes used for reflections: core rooms in ship space, ring rooms in their own upright space
const BOX = { bridge: [[44.7, -5.3, -1.75], [59.5, 5.3, 1.6]], cor: [[-10.1, -2.3, -1.95], [19.9, 2.3, 1.6]], explorer: [[23.1, -6, -2.95], [41.2, 6, .78]], making: [[-31.05, -6.6, -2.7], [-12.75, 6.6, 1.35]], engine: [[-53.3, -5.6, -3.7], [-43.6, 5.6, 5.4]], star: [[34.2, -3.2, 2.7], [40.8, 3.2, 5.2]], garage: [[4.9, -5.1, -10.9], [18.7, 5.1, -6.7]] };
export function ringBasis(ang) { const t = new V3(0, -Math.sin(ang), Math.cos(ang)), up = new V3(0, -Math.cos(ang), -Math.sin(ang)); return new THREE.Matrix4().makeBasis(t, new V3(-1, 0, 0), up).setPosition(HX, RF * Math.cos(ang), RF * Math.sin(ang)); }
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export class Ship {
  constructor(data, q) {
    this.q = q; this.data = data; this.root = new THREE.Group(); this.parts = new Map(); this.zones = {}; this.loaded = {}; this.ringAngle = 0; this.ringSpeed = .419; this.ringRate = .419; this.anim = []; this.doors = []; this.pickables = [];
    data.objs.forEach((o, i) => { const g = new THREE.Object3D(); g.name = o.n; const m = o.M; g.matrix.set(m[0], m[3], m[6], m[9], m[1], m[4], m[7], m[10], m[2], m[5], m[8], m[11], 0, 0, 0, 1); g.matrix.decompose(g.position, g.quaternion, g.scale); g.userData = { i, o, rest: { p: g.position.clone(), q: g.quaternion.clone() }, zone: o.z, info: o.i, title: (o.l || o.n.replace(/_/g, ' ')).split(':')[0], meshes: [] }; this.parts.set(o.n, g); });
    for (const g of this.parts.values()) { const p = g.userData.o.p; (p ? this.parts.get(p) : this.root).add(g); }
    this.hub = this.parts.get('Home_Ring_Hub'); this.byIndex = [...this.parts.values()];
    this.root.updateMatrixWorld(true); const inP = (g, a) => new V3(...a).transformDirection(new THREE.Matrix4().copy(g.parent.matrixWorld).invert()); this.movers = new Map(); for (const g of this.parts.values()) { const o = g.userData.o; if (!o.mv || !o.ax) continue; const [kind, v] = o.mv.split(':'); this.movers.set(g.name, { g, ax: inP(g, o.ax), kind, amt: kind === 'turn' ? parseFloat(v || 60) * Math.PI / 180 : kind === 'slide' ? parseFloat(v || .1) : 1, k: 0, to: 0, sp: 0, want: 0, a: 0 }); }
    for (const d of data.web.doors) { const M = new THREE.Matrix4().fromArray(d.M.flat()).transpose(), c = new V3().setFromMatrixPosition(M), leaves = d.leaves.map(l => { this.movers.delete(l.n); const g = this.parts.get(l.n); return { g, ax: inP(g, l.ax), mv: l.mv, a: l.a, shut: l.shut }; }).filter(l => l.g); this.doors.push({ ...d, c, ax: new V3().setFromMatrixColumn(M, 0), th: new V3().setFromMatrixColumn(M, 1), leaves, open: 0, want: 0, lock: false }); }
    this.lifts = Object.fromEntries(data.web.lifts.map(l => [l.id, { ...l, M: new THREE.Matrix4().fromArray(l.M.flat()).transpose() }]));
    this.walk = data.web.walk; this.root.updateMatrixWorld(true);
  }
  async load(z, onBytes) {
    if (this.loaded[z]) return this.loaded[z];
    return this.loaded[z] = (async () => {
      const H = await loadZone(z, onBytes), out = z === 'out', own = roomUniforms(), mats = roomMaterials(out, own), Z = { name: z, own, mats, H, meshes: [], ring: z[0] === 'r', ready: false };
      own.uLight.value = H.light; let area = 0;
      if (H.lm) { const { loadImage } = await import('./assets.js'); const t = await loadImage('lm_' + z + '.webp', false, true, onBytes); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.channel = 0; own.uLM.value = t; }
      for (const m of H.meshes) {
        const g = this.byIndex[m.o], me = new THREE.Mesh(m.geo, m.t ? mats.glass : m.lm ? mats.lm : mats.vl); me.name = g.name; me.userData.part = g; me.matrixAutoUpdate = false; me.raycast = lazyRay; me.renderOrder = m.t ? 5 : 0; me.castShadow = !m.t; me.receiveShadow = true; g.add(me); g.userData.meshes.push(me); Z.meshes.push(me); if (g.userData.o.n.startsWith('FX_')) me.castShadow = false;
      }
      if (H.probe) { Z.pp = new Float32Array(H.probe.pos); Z.pv = new Float32Array(H.probe.v.map(x => (x / 127) ** 2 * H.light)); }
      if (Z.ring) { const k = +z.slice(1), B = ringBasis(k * Math.PI / 6 + Math.PI / 12); Z.frame = B; own.uBoxA.value.set(-5.5, -3.98, 0); own.uBoxB.value.set(5.5, 3.98, 2.9); own.uProbe.value.set(0, 0, 1.6); }
      else if (BOX[z]) { Z.frame = new THREE.Matrix4(); own.uBoxA.value.set(...BOX[z][0]); own.uBoxB.value.set(...BOX[z][1]); own.uProbe.value.copy(own.uBoxA.value).add(own.uBoxB.value).multiplyScalar(.5); if (z === 'engine') own.uProbe.value.set(-46, -1.2, .4); if (z === 'bridge') own.uProbe.value.set(50.4, -2.2, .6); }
      Z.ex = H.ex; this.zones[z] = Z; Z.ready = true; this.pickables = null; return Z;
    })();
  }
  updateFrames() { for (const Z of Object.values(this.zones)) if (Z.frame) { const W = Z.ring ? this.hubTurn.clone().multiply(Z.frame) : Z.frame; Z.own.uW2R.value.copy(W).invert(); } }
  get hubTurn() { const m = this._ht || (this._ht = new THREE.Matrix4()); return m.makeRotationX(this.ringAngle); }   // the hub turns about the ship's long axis (y = z = 0)
  // light at a point, for people and robots: six directions
  lightAt(z, p, out) {
    const Z = this.zones[z]; if (z === 'out') { out.forEach((c, i) => c.setRGB(...(i === 5 ? [.10, .14, .19] : [.022, .028, .036]))); return; } if (!Z || !Z.pp || !Z.pp.length) { for (const c of out) c.setRGB(.25, .27, .3); return; }
    const P = Z.pp, W = Z.pv; let sw = 0; const a = this._acc || (this._acc = new Float32Array(18)); a.fill(0);
    for (let i = 0, n = P.length / 3; i < n; i++) { const dx = P[i * 3] - p.x, dy = P[i * 3 + 1] - p.y, dz = P[i * 3 + 2] - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 3.2) continue; const lum = W[i * 18] + W[i * 18 + 6] + W[i * 18 + 12]; if (lum < 1e-4) continue; const w = Math.exp(-d2 * 1.6); sw += w; for (let k = 0; k < 18; k++) a[k] += W[i * 18 + k] * w; }
    if (sw > 0) for (let k = 0; k < 6; k++) out[k].setRGB(a[k * 3] / sw, a[k * 3 + 1] / sw, a[k * 3 + 2] / sw);
  }
  setVisible(set) { for (const [z, Z] of Object.entries(this.zones)) { const v = set.has(z); if (Z.vis !== v) { Z.vis = v; for (const m of Z.meshes) m.visible = v; } } }
  part(n) { return this.parts.get(n); }
  find(pat) { const r = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$'); return [...this.parts.values()].filter(g => r.test(g.name) && g.userData.info); }
  box(g) { if (g.userData.box) return g.userData.box; const b = new THREE.Box3(); for (const m of g.userData.meshes) b.union(m.geometry.boundingBox); if (b.isEmpty()) b.set(new V3(-.1, -.1, -.1), new V3(.1, .1, .1)); return g.userData.box = b; }
  centre(g, out = new V3()) { return this.box(g).getCenter(out).applyMatrix4(g.matrixWorld); }
  size(g) { const s = this.box(g).getSize(new V3()); return Math.max(s.x, s.y, s.z); }
  rest(g) { g.position.copy(g.userData.rest.p); g.quaternion.copy(g.userData.rest.q); g.scale.set(1, 1, 1); }
  inRing(g) { return g !== this.hub && g.parent === this.hub; }
  // -------------------------------------------------- things that always move
  setupAmbient() {
    const A = this.anim, P = n => this.parts.get(n), about = (g, fn) => { if (!g) return; const c = this.box(g).getCenter(new V3()); A.push({ g, c, fn }); };
    const spin = (n, ax, sp, own = false) => { for (const g of this.find2(n)) { const c = own ? new V3() : this.box(g).getCenter(new V3()), a = new V3(...ax), q = new THREE.Quaternion(); A.push({ g, z: g.userData.zone, fn: t => { q.setFromAxisAngle(a, t * sp); g.quaternion.copy(g.userData.rest.q).multiply(q); g.position.copy(c).applyQuaternion(q).negate().add(c).applyQuaternion(g.userData.rest.q).add(g.userData.rest.p); } }); } };
    const bob = (n, up, amp, sp, yaw = 0) => { for (const [i, g] of this.find2(n).entries()) { const u = new V3(...up), q = new THREE.Quaternion(), c = this.box(g).getCenter(new V3()); A.push({ g, z: g.userData.zone, fn: t => { const k = Math.sin(t * sp + i * 1.9); const W = this.inRing(g) ? this.upOf(g) : u; q.setFromAxisAngle(W, yaw * Math.sin(t * sp * .6 + i)); g.quaternion.copy(q); g.position.copy(c).applyQuaternion(q).negate().add(c).add(g.userData.rest.p).addScaledVector(W, amp * k); } }); } };
    spin('Radar_Head', [0, 0, 1], .55, true); spin('Time_Core_Gimbal_1', [1, 0, 0], .42); spin('Time_Core_Gimbal_2', [0, 1, 0], -.31); spin('Time_Core_Gimbal_3', [0, 0, 1], .23); spin('Mining_Drill_Bit_*', [0, 0, 1], .4); spin('Galaxy_Hologram', [0, 0, 1], .05); spin('Radar_Hologram', [0, 0, 1], .12); spin('AI_Pilot_Core', [0, 0, 1], .5);
    spin('Reactor_Plasma', [0, 0, 1], 1.6); spin('Fold_Ring_Front', [1, 0, 0], .02, false); spin('Fold_Ring_Rear', [1, 0, 0], -.02, false);
    bob('AI_Companion', [0, 0, 1], .07, 1.3, .5); bob('Repair_Drone_?', [0, .3, 1], .55, .5, .6); bob('Rescue_Drone', [0, 0, 1], .05, 1.1, .05); bob('Air_Glider', [0, 0, 1], .03, .8);
    for (const n of ['Solar_Wing_Left', 'Solar_Wing_Right']) { const g = P(n); if (g) A.push({ g, z: 'out', fn: t => { g.quaternion.setFromAxisAngle(new V3(0, 1, 0), .22 * Math.sin(t * .05)); } }); }
    for (const [i, g] of this.find2('Mining_Arm_?_*').entries()) A.push({ g, z: 'out', fn: t => { g.quaternion.setFromAxisAngle(new V3(0, 1, 0), (g.name.includes('Shoulder') ? .05 : -.09) * Math.sin(t * .22 + (i > 1 ? 1.4 : 0))); } });
    // the whale swims a slow circle, the reef sways
    const w = P('Hologram_Whale'); if (w) { const c = this.box(w).getCenter(new V3()), q = new THREE.Quaternion(); A.push({ g: w, z: 'r7', fn: t => { const u = this.upOf(w), a = t * .16; q.setFromAxisAngle(u, a); const e = new V3(1, 0, 0).applyAxisAngle(u, a - .5); w.quaternion.copy(q); w.position.copy(c).applyQuaternion(q).negate().add(c).add(w.userData.rest.p).addScaledVector(e, 1.7).addScaledVector(u, .25 * Math.sin(t * .5)); } }); }
    for (const n of ['Hologram_Reef', 'Night_Stars', 'Solar_System_Model', 'Body_Hologram']) { const g = P(n); if (!g) continue; const u = this.upOf(g), c = this.box(g).getCenter(new V3()), q = new THREE.Quaternion(), full = n === 'Solar_System_Model' || n === 'Body_Hologram'; A.push({ g, z: g.userData.zone, fn: t => { q.setFromAxisAngle(u, full ? t * .25 : .05 * Math.sin(t * .3)); g.quaternion.copy(q); g.position.copy(c).applyQuaternion(q).negate().add(c).add(g.userData.rest.p); } }); }
    for (const g of this.find2('FX_Plume_*')) A.push({ g, z: 'out', fn: t => { const k = 1 + .05 * Math.sin(t * 23 + g.id) + .04 * Math.sin(t * 41); const b = this.box(g); g.scale.set(k * (this.thrust || .55), 1, 1); g.position.copy(g.userData.rest.p).x += b.max.x * (1 - g.scale.x); } });
  }
  find2(pat) { const r = new RegExp('^' + pat.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); return [...this.parts.values()].filter(g => r.test(g.name) && !g.name.endsWith('Hive')); }
  upOf(g) { if (!this.inRing(g)) return new V3(0, 0, 1); const c = this.box(g).getCenter(new V3()).applyMatrix4(new THREE.Matrix4().compose(g.userData.rest.p, g.userData.rest.q, new V3(1, 1, 1))); const h = this.hub.userData.rest.p; return new V3(0, -(c.y), -(c.z)).normalize(); }
  pose(m, a) { const g = m.g, r = g.userData.rest; if ((m.mv || m.kind) === 'slide') g.position.copy(r.p).addScaledVector(m.ax, a); else g.quaternion.setFromAxisAngle(m.ax, a).multiply(r.q); }
  move(n, to, rate = 3.2, back) { const m = this.movers.get(n); if (m) { m.to = to; m.rate = rate; m.back = back; } return !!m; }
  spin(n, w) { const m = this.movers.get(n); if (m) m.want = w; }
  update(t, dt, busy) {
    this.ringAngle = (this.ringAngle + dt * this.ringRate) % TAU; this.hub.quaternion.setFromAxisAngle(X, this.ringAngle);
    for (const a of this.anim) { if (busy && busy.has(a.g)) continue; const Z = this.zones[a.g.userData.zone]; if (Z && Z.vis) a.fn(t); }
    for (const d of this.doors) { const s = d.want > d.open ? 2.3 : 1.7, o = d.open; d.open += Math.max(-dt * s, Math.min(dt * s, d.want - d.open)); if (d.open !== o || !d.set) { d.set = 1; const k = ease(d.open); for (const l of d.leaves) this.pose(l, (l.shut ? 1 - k : k) * l.a); } }
    for (const m of this.movers.values()) { if (m.kind === 'spin') { m.sp += (m.want - m.sp) * (1 - Math.exp(-dt * 1.1)); if (Math.abs(m.sp) < .01 && !m.want) continue; m.a = (m.a + m.sp * dt) % TAU; if (!busy?.has(m.g)) this.pose(m, m.a); } else if (m.k !== m.to) { m.k += Math.max(-dt * m.rate, Math.min(dt * m.rate, m.to - m.k)); this.pose(m, m.k * m.amt); if (m.back && m.k === m.to) { m.back = 0; m.to = 0; } } }
    this.root.updateMatrixWorld(); this.updateFrames(); U.uTime.value = t;
  }
}
function lazyRay(rc, hits) { if (this.geometry.index.count > 900) { if (!this.geometry.boundsTree) { const m = rc.ray, s = this._s || (this._s = new THREE.Sphere()); s.copy(this.geometry.boundingSphere).applyMatrix4(this.matrixWorld); if (!m.intersectsSphere(s)) return; this.geometry.boundsTree = new MeshBVH(this.geometry, { maxLeafSize: 12, maxLeafTris: 12 }); } acceleratedRaycast.call(this, rc, hits); } else THREE.Mesh.prototype.raycast.call(this, rc, hits); }
export class Nav {
  static async load(j) { const n = new Nav(); for (const k of Object.keys(j)) { const m = j[k]; m.H = new Uint16Array(await getBuffer(`nav_${k}.bin`)); n[k] = m; } n.ringLen = n.ring.na * n.ring.cell; return n; }
  h(k, a, b) { const m = this[k]; let i = Math.floor((a - m.a0) / m.cell), j = Math.floor((b - m.b0) / m.cell); if (m.wrap) i = ((i % m.na) + m.na) % m.na; if (i < 0 || j < 0 || i >= m.na || j >= m.nb) return NaN; const v = m.H[i * m.nb + j]; return v ? m.h0 + (v - 1) * m.q : NaN; }
  // can a person with radius r stand here, coming from height h?
  fits(k, a, b, h, r = .24) { const c = this.h(k, a, b); if (!(Math.abs(c - h) < .36)) return NaN; let bad = 0; for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4, q = this.h(k, a + Math.cos(t) * r, b + Math.sin(t) * r); if (!(Math.abs(q - c) < .48)) bad++; } return bad > 0 ? NaN : c; }
}
