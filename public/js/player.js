// Walking: one simple body that lives on a floor map, in the hull or inside the turning home ring.
import * as THREE from 'three';
import { HX, RF } from './ship.js';
const V3 = THREE.Vector3, TAU = Math.PI * 2;
export class Player {
  constructor(ship, nav) { this.ship = ship; this.nav = nav; this.frame = 'core'; this.level = 'core'; this.a = 47.4; this.b = 2.6; this.h = -1.75; this.sh = this.h; this.yaw = -.35; this.pitch = -.06; this.va = 0; this.vb = 0; this.speed = 0; this.face = this.yaw; this.phase = 0; this.e1 = new V3(); this.e2 = new V3(); this.up = new V3(); this.pos = new V3(); this.boom = 3.5; this.eye = 1.64; this.bob = 0; this.onStep = null; this.float = false; this.space = new V3(); this.tilt = 0; this.roll = 0; this.vel = new V3(); this.basis(); }
  // axes of the floor under the feet, in world space
  basis() {
    if (this.frame === 'space') { this.e1.set(1, 0, 0); this.e2.set(0, 1, 0); this.up.set(0, 0, 1); this.pos.copy(this.space).addScaledVector(this.up, -.95); return; }
    if (this.frame === 'core') { this.e1.set(1, 0, 0); this.e2.set(0, 1, 0); this.up.set(0, 0, 1); this.pos.set(this.a, this.b, this.sh); }
    else { const t = this.a / this.nav.ringLen * TAU + this.ship.ringAngle, c = Math.cos(t), s = Math.sin(t), r = RF - this.sh; this.e1.set(0, -s, c); this.e2.set(-1, 0, 0); this.up.set(0, -c, -s); this.pos.set(HX - this.b, r * c, r * s); }
  }
  fwd(y = this.yaw, out = new V3()) { return out.copy(this.e1).multiplyScalar(Math.cos(y)).addScaledVector(this.e2, Math.sin(y)); }
  get nk() { return this.frame === 'core' ? this.level : this.frame; }
  place(frame, a, b, h, yaw) { this.level = frame === 'garage' || frame === 'star' ? frame : 'core'; if (this.level !== 'core') frame = 'core'; this.frame = frame; this.a = a; this.b = b; const q = this.nav.h(this.nk, a, b); this.h = this.sh = isNaN(q) ? h : q; this.yaw = this.face = yaw; this.pitch = -.05; this.va = this.vb = 0; this.basis(); }
  zone() {
    if (this.frame === 'space') return 'out';
    if (this.frame === 'ring') { const t = ((this.a / this.nav.ringLen) % 1 + 1) % 1; return 'r' + Math.floor(t * 12); }
    if (this.level !== 'core') return this.level; const x = this.a; return x > 41.2 ? 'bridge' : x > 23.1 ? 'explorer' : x > -12.75 ? 'cor' : x > -31.05 ? 'making' : x > -43.6 ? 'cor' : 'engine';
  }
  blocked(a, b) { for (const d of this.ship.doors) { if (d.ring !== (this.frame === 'ring') || this.level !== 'core' && !d.ring) continue; if (d.open > .55) continue; const l = this.doorLocal(d, a, b); if (l && Math.abs(l.y) < .30 && Math.abs(l.x) < d.w / 2 + .1) return true; } return false; }
  doorLocal(d, a, b) { // position relative to a door: x across, y through
    if (!d.ring) { const x = a - d.c.x, y = b - d.c.y; return { x: x * d.ax.x + y * d.ax.y, y: x * d.th.x + y * d.th.y, dz: this.h - d.c.z }; }
    if (d._s === undefined) { d._s = (((Math.atan2(d.c.z, d.c.y) / TAU) % 1 + 1) % 1) * this.nav.ringLen; d._b = HX - d.c.x; d._ax = -d.ax.x; d._t = Math.abs(d.ax.x) > .5; }
    let s = a - d._s; const L = this.nav.ringLen; s = ((s + L * 1.5) % L) - L / 2; const c = b - d._b; return d._t ? { x: c * d._ax, y: s, dz: 0 } : { x: s, y: c, dz: 0 };
  }
  update(dt, inp, frozen) {
    const run = inp.run ? 4.6 : 1.75, f = frozen ? 0 : inp.f, r = frozen ? 0 : inp.r, l = Math.hypot(f, r), k = l > 0 ? run / Math.max(1, l) : 0; const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); const ta = (f * cy + r * sy) * k, tb = (f * sy - r * cy) * k, acc = 1 - Math.exp(-dt * (l > 0 ? 9 : 12)); this.va += (ta - this.va) * acc; this.vb += (tb - this.vb) * acc;
    const n = Math.max(1, Math.ceil(Math.hypot(this.va, this.vb) * dt / .05)); let moved = 0;
    for (let i = 0; i < n; i++) { const da = this.va * dt / n, db = this.vb * dt / n; const go = (x, y) => { if (!x && !y) return false; const a = this.a + x, b = this.b + y; if (this.blocked(a, b)) return false; let h = this.nav.fits(this.nk, a, b, this.h); if (isNaN(h) && isNaN(this.nav.fits(this.nk, this.a, this.b, this.h))) h = this.nav.fits(this.nk, a, b, this.h, .02); if (isNaN(h)) return false; this.a = a; this.b = b; this.h = h; moved += Math.hypot(x, y); return true; };
      if (!go(da, db)) { // slide along the wall
        const m = Math.hypot(da, db), t = Math.atan2(db, da); let ok = false; for (const s of [.45, -.45, .9, -.9, 1.25, -1.25]) { const q = m * Math.cos(s); if (go(Math.cos(t + s) * q, Math.sin(t + s) * q)) { ok = true; break; } } if (!ok) { this.va *= .5; this.vb *= .5; } } }
    if (this.frame === 'ring') this.a = ((this.a % this.nav.ringLen) + this.nav.ringLen) % this.nav.ringLen;
    this.sh += (this.h - this.sh) * (1 - Math.exp(-dt * 14)); const sp = dt > 0 ? moved / dt : 0; this.speed += (sp - this.speed) * (1 - Math.exp(-dt * 10));
    if (l > 0 && moved > 0) { const w = Math.atan2(this.vb, this.va); let d = w - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * (1 - Math.exp(-dt * 9)); }
    const o = this.phase, str = this.speed > 2.6 ? 1.15 : .74; this.phase += moved / str / 2; if (Math.floor(o * 2) !== Math.floor(this.phase * 2) && this.speed > .3) this.onStep?.(this.speed > 2.6);
    this.basis();
  }
  camera(cam, mode, dt, cast) {
    const cp = Math.cos(this.pitch), dir = this.fwd().multiplyScalar(cp).addScaledVector(this.up, Math.sin(this.pitch)), right = new V3().crossVectors(dir, this.up).normalize(), up = new V3().crossVectors(right, dir);
    const walk = Math.min(1, this.speed / 1.7), b = Math.abs(Math.sin(this.phase * TAU)) * .030 * walk; const p = this.pos.clone().addScaledVector(this.up, this.eye + (mode === 'first' ? b : 0));
    if (mode === 'first') { p.addScaledVector(right, Math.sin(this.phase * TAU) * .012 * walk).addScaledVector(dir, .06); this.dist = 0; }
    else { const s = p.clone().addScaledVector(this.up, .06), side = .30 + .20 * this.boom / 1.6, w = this.boom, to = s.clone().addScaledVector(right, side).addScaledVector(dir, -w); const v = to.clone().sub(s), L = v.length(); v.divideScalar(L); const hit = cast(s, v, L + .25); const want = Math.max(.35, Math.min(L, hit - .22)); this.dist = this.dist === undefined || want < this.dist ? want : this.dist + (want - this.dist) * (1 - Math.exp(-dt * 4)); if (!this.dist) this.dist = want; p.copy(s).addScaledVector(v, this.dist); }
    cam.position.copy(p); if (this.roll) { up.applyAxisAngle(dir, this.roll); right.applyAxisAngle(dir, this.roll); } const m = new THREE.Matrix4().makeBasis(right, up, dir.clone().negate()); cam.quaternion.setFromRotationMatrix(m);
  }
}
// ---------------------------------------------------------------- outside: circle the ship, or fly freely
export class Orbit {
  constructor() { this.t = new V3(-4, 0, 0); this.goal = this.t.clone(); this.az = .86; this.el = .30; this.d = 122; this.gd = 122; this.gaz = this.az; this.gel = this.el; this.idle = 0; this.vel = new V3(); this.min = 6; this.max = 420; }
  drag(dx, dy) { this.gaz -= dx * .0045; this.gel = Math.max(-1.45, Math.min(1.45, this.gel + dy * .0045)); this.idle = 0; }
  zoom(k) { this.gd = Math.max(this.min, Math.min(this.max, this.gd * k)); this.idle = 0; }
  look(p, d) { this.goal.copy(p); this.gd = Math.max(this.min, d); this.idle = 0; }
  update(dt, inp, cam) {
    this.idle += dt; const spin = this.idle > 5 ? .022 : 0; this.gaz += spin * dt; const k = 1 - Math.exp(-dt * 5); this.az += (this.gaz - this.az) * k; this.el += (this.gel - this.el) * k; this.d += (this.gd - this.d) * k;
    const o = new V3(Math.cos(this.az) * Math.cos(this.el), Math.sin(this.az) * Math.cos(this.el), Math.sin(this.el)), f = o.clone().negate(), r = new V3().crossVectors(f, new V3(0, 0, 1)).normalize(), sp = (inp.run ? 2.4 : 1) * Math.max(5, this.d * .32);
    if (inp.f || inp.r || inp.u) { this.goal.addScaledVector(f, inp.f * sp * dt).addScaledVector(r, inp.r * sp * dt).addScaledVector(new V3(0, 0, 1), (inp.u || 0) * sp * dt); this.idle = 0; if (this.goal.length() > 260) this.goal.setLength(260); }
    this.t.lerp(this.goal, k); cam.position.copy(this.t).addScaledVector(o, this.d); cam.up.set(0, 0, 1); cam.lookAt(this.t);
  }
}
