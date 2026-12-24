// The person you walk as: an original pressure suit, bent by a simple skeleton and walked by maths.
import * as THREE from 'three';
import { patch, roomUniforms } from './surface.js';
import { loadZone } from './assets.js';
const V3 = THREE.Vector3, TAU = Math.PI * 2;
// joints: name, parent, rest position (x forward, y left, z up)
const J = [['hips', -1, 0, 0, .95], ['spine', 0, 0, 0, 1.10], ['head', 1, .005, 0, 1.56], ['armL', 1, 0, .185, 1.445], ['foreL', 3, -.015, .285, 1.19], ['armR', 1, 0, -.185, 1.445], ['foreR', 5, -.015, -.285, 1.19], ['legL', 0, 0, .112, .93], ['shinL', 7, .005, .116, .515], ['footL', 8, -.005, .128, .15], ['legR', 0, 0, -.112, .93], ['shinR', 10, .005, -.116, .515], ['footR', 11, -.005, -.128, .15], ['handL', 4, .05, .33, .93], ['handR', 6, .05, -.33, .93]];
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export async function makeHero(scene, onBytes) {
  const H = await loadZone('hero', onBytes), g = H.meshes[0].geo, n = g.attributes.position.count, R = g.attributes.aCol.data.array, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), ao = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { const o = i * 16 + 12; si[i * 4] = R[o]; si[i * 4 + 1] = R[o + 1]; sw[i * 4] = R[o + 2] / 255; sw[i * 4 + 1] = 1 - R[o + 2] / 255; ao[i * 3] = ao[i * 3 + 1] = ao[i * 3 + 2] = R[o + 3]; }
  g.setAttribute('aLit', new THREE.BufferAttribute(ao, 3, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const own = roomUniforms(); own.uCube = { value: Array.from({ length: 6 }, () => new THREE.Color(.3, .3, .32)) }; const mat = patch(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, side: THREE.DoubleSide }), { HERO: '', VL: '' }, own);
  const B = J.map(j => { const b = new THREE.Bone(); b.name = j[0]; return b; }); J.forEach((j, i) => { const p = j[1] < 0 ? [0, 0, 0] : J[j[1]].slice(2); B[i].position.set(j[2] - p[0], j[3] - p[1], j[4] - p[2]); if (j[1] >= 0) B[j[1]].add(B[i]); });
  const root = new THREE.Group(), sk = new THREE.SkinnedMesh(g, mat); sk.frustumCulled = false; sk.castShadow = sk.receiveShadow = true; sk.add(B[0]); sk.bind(new THREE.Skeleton(B)); root.add(sk); root.matrixAutoUpdate = false; scene.add(root);
  const by = Object.fromEntries(B.map(b => [b.name, b])), cur = {}, Y = new V3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qf = new THREE.Quaternion(), T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4(), T3 = new THREE.Matrix4(), T4 = new THREE.Matrix4(), Xx = new V3(1, 0, 0), Zz = new V3(0, 0, 1); let lean = 0;
  const set = (n, y, x = 0, z = 0) => { by[n].quaternion.setFromAxisAngle(Y, y).multiply(q1.setFromAxisAngle(Xx, x)).multiply(q2.setFromAxisAngle(Zz, z)); };
  return { root, mesh: sk, own, tris: g.index.count / 3, update(p, t, dt, look) {
    if (p.float || this.fl > .01) this.fl = (this.fl || 0) + ((p.float ? 1 : 0) - (this.fl || 0)) * (1 - Math.exp(-dt * 3)); else this.fl = 0;
    const v = p.speed, w = Math.min(1, v / 1.2), r = sm(2.2, 4.0, v), a = p.phase * TAU, sL = Math.sin(a), sR = -sL, br = Math.sin(t * 1.5) * .012 * (1 - w);
    // a leg swings forward, bends as it lifts, straightens as it lands
    const leg = (s, c) => { const sw_ = (.40 + .30 * r) * w; const hip = -s * sw_ + (.06 + .12 * r) * w * Math.max(0, c); const kn = w * ((.18 + .1 * r) + (.62 + .75 * r) * Math.max(0, c) ** 1.2); return [hip - .10 * w * Math.max(0, c), kn, -hip * .5 - kn * .32 + .22 * w * Math.max(0, -s) * Math.max(0, c)]; };
    const cL = Math.cos(a), cR = -cL, l = leg(sL, cL), R = leg(sR, cR); set('legL', l[0], .02); set('shinL', l[1]); set('footL', l[2]); set('legR', R[0], -.02); set('shinR', R[1]); set('footR', R[2]);
    const am = (.36 + .35 * r) * w, eb = .10 + .16 * w + 1.0 * r; set('armL', am * sL + .04, .06 + br * 2, 0); set('foreL', -eb - .16 * w * Math.max(0, -sL)); set('armR', am * sR + .04, -.06 - br * 2, 0); set('foreR', -eb - .16 * w * Math.max(0, -sR));
    lean += ((.05 * w + .16 * r) - lean) * (1 - Math.exp(-dt * 6)); set('hips', lean * .5, .025 * w * cL * -1, .07 * w * sL); set('spine', lean * .5 + br, .02 * w * cL, -.13 * w * sL); set('head', -lean * .6 + look[1] * .5, 0, Math.max(-1, Math.min(1, look[0])) * .75);
    const drop = (.030 + .035 * r) * w; by.hips.position.z = .95 - drop + (.018 + .03 * r) * w * Math.cos(a * 2) + br * .3; by.hips.position.y = .018 * w * -cL;
    if (this.fl > 0) { // resting body in weightlessness: knees, hips and elbows bend a little and arms drift up
      const k = this.fl, S = (a, b) => Math.sin(t * a + b), B = (n, y, x = 0, z = 0) => { qf.setFromAxisAngle(Y, y).multiply(q1.setFromAxisAngle(Xx, x)).multiply(q2.setFromAxisAngle(Zz, z)); by[n].quaternion.slerp(qf, k); }, m = Math.min(1, p.vel.length() / 2.2);
      B('legL', -.34 + .24 * m + .07 * S(.7, 0), .10); B('shinL', .62 - .22 * m + .08 * S(.6, 1)); B('footL', .42); B('legR', -.16 + .14 * m + .07 * S(.63, 2), -.12); B('shinR', .48 - .1 * m + .08 * S(.5, 3)); B('footR', .46); B('armL', -.52 + .40 * m + .06 * S(.8, 1), .34 + .05 * S(.5, 2)); B('foreL', -.78 + .1 * S(.7, 4)); B('armR', -.60 + .44 * m + .06 * S(.72, 3), -.34 - .05 * S(.6, 1)); B('foreR', -.70 + .1 * S(.66, 2)); B('hips', 0); B('spine', .10 + .03 * S(.5, 0)); B('head', -Math.min(.7, p.tilt || 0) * .7 + look[1] * .4, 0, Math.max(-1, Math.min(1, look[0])) * .6);
    }
    if (p.ride) { root.matrix.copy(p.ride); root.matrixWorldNeedsUpdate = true; root.updateMatrixWorld(true); return; }
    const f = p.fwd(p.face), s = new V3().crossVectors(p.up, f); root.matrix.makeBasis(f, s, p.up).setPosition(p.pos); if (p.tilt || p.roll) { T1.makeTranslation(0, 0, .95).multiply(T2.makeRotationY(p.tilt || 0)).multiply(T3.makeRotationX(-(p.roll || 0))).multiply(T4.makeTranslation(0, 0, -.95)); root.matrix.multiply(T1); } root.matrixWorldNeedsUpdate = true; root.updateMatrixWorld(true);
  },
    // sitting in the rover or on the flying bike, hands on the wheel
    sit(M, bike, turn, lookY, t) {
      const Y2 = bike ? [-1.15, 1.75, -.45, .30] : [-1.45, 1.35, .10, .10]; set('hips', bike ? .20 : -.06); set('spine', bike ? .28 : .02 + .01 * Math.sin(t * 1.5)); set('head', bike ? -.42 : 0, 0, Math.max(-1, Math.min(1, lookY)) * .8); for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1; set('leg' + s, Y2[0], .10 * k * (bike ? 2.4 : 1)); set('shin' + s, Y2[1]); set('foot' + s, Y2[2]); set('arm' + s, -.92 + k * turn * .12, .10 * k, 0); set('fore' + s, -.42 - k * turn * .12, 0, -.18 * k); }
      by.hips.position.set(0, 0, .95); root.matrix.copy(M).multiply(T1.makeTranslation(0, 0, -.95)); root.matrixWorldNeedsUpdate = true; root.updateMatrixWorld(true);
    } };
}
