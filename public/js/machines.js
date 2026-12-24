// The working sound of each machine, placed where the machine stands. Near is loud, and a wall between you makes it dull.
import * as THREE from 'three';
const V3 = THREE.Vector3, rnd = (a, b) => a + (b - a) * Math.random();
// part: [sound, loudness, pitch]
export const NOISE = {
  AI_Pilot: ['computer', .5, 1], Radar_Table_3D: ['holo', .7, 1], Flight_Controls: ['computer', .4, 1.2], Planet_Scanner: ['scan', .6, 1], Black_Hole_Warning: ['throb', .5, .7], Far_Radio: ['radio', .55, 1], Jump_Route_Planner: ['computer', .5, .9], Gravity_Wave_Steering: ['throb', .4, 1], AI_Companion: ['hover', .35, 1.4], Black_Box_Recorder: ['disk', .4, 1],
  Reactor_Core: ['plasma', 1.5, 1], Antimatter_Trap: ['magnet', .9, 1.5], Giant_Batteries: ['mains', .8, 1], Emergency_Generator: ['idle', .35, 1], Reactor_Controls: ['computer', .4, .8], Engine_Feed_Wall: ['pump', 1, .8], Time_Core_Window: ['throb', .9, .5], Robot_Engineer: ['servo', .5, 1], Time_Core_Controls: ['computer', .4, 1.3],
  Air_Water_Maker: ['pump', .8, 1.2], Alien_Life_Lab: ['bubble', .5, 1.2], Signal_Wall_Controls: ['radio', .35, 1.5], Universal_Translator: ['radio', .4, .8], Portable_Power: ['mains', .4, 2], Popup_Home_Dome: ['fan', .4, 1.1], Suit_Rack: ['fan', .4, 1.4], Planet_Beacon: ['scan', .35, .6], Tracker_Bands: ['computer', .2, 1.8],
  Factory_Printer: ['printer', .9, 1], Refinery_Line: ['furnace', 1, 1], Shield_Forge: ['magnet', .9, .8], Recycler: ['grind', .7, 1], Robot_Dock: ['servo', .6, .8], Solar_Wing_Motors: ['motor', .6, .8], Group_Shield_Model: ['holo', .4, 1.4], Fire_Control: ['fan', .3, .8], Submarine_Hatch: ['water', .35, .5],
  Food_Printer: ['printer', .5, 1.5], Fridge: ['fridge', .55, 1], Kitchen_Counter: ['fridge', .25, 1.5], Family_Wall_Screen: ['mains', .15, 2], Sleep_Pod_1: ['fan', .3, .7], Sleep_Pod_2: ['fan', .3, .75], Bathroom_1: ['water', .15, 1.4], Bathroom_2: ['water', .15, 1.4], Air_Water_Recycler: ['pump', .8, 1], Treadmill: ['motor', .4, 1], Exercise_Bike: ['motor', .2, 1.5], Laundry: ['drum', .7, 1], Germ_Check_Chamber: ['fan', .6, 1.2], Mind_Care_Egg: ['holo', .5, .5], Quarantine_Room: ['fan', .6, .8], Calm_Lights: ['holo', .25, .7], Pet_Room: ['bubble', .3, .8],
  Body_Scanner: ['magnet', .5, 1.2], Healing_Bed: ['holo', .4, .8], Medbay_Screen: ['heart', .5, 1], Organ_Printer: ['printer', .5, 1.2], Robot_Surgeon: ['servo', .5, 1.3], Medicine_Printer: ['bubble', .35, 1.5], Recovery_Bed: ['fan', .25, .9], Microscope_Table: ['fan', .2, 1.6], Solar_System_Model: ['holo', .35, 1.1], Pool_Side: ['water', 1, 1], Hologram_Fire: ['fire', .7, 1], Cinema_Screen: ['mains', .15, 1.5], Hologram_Reef: ['water', .4, .6], Hologram_Whale: ['whale', .8, 1], Fish_Tanks: ['bubble', .9, 1], Vertical_Farm: ['pump', .4, 1.5], Star_Projector: ['holo', .4, .9] };
const KIT = {
  // k.osc(type, hz, gain) · k.noise(filter, hz, q, gain) · k.lfo(hz, depth, param) · k.every(min, max, fn)
  computer(k, p) { k.noise('bandpass', 1500 * p, 1.2, .05); k.osc('sine', 118 * p, .02); k.every(1.2, 5, () => { for (let i = 0, n = 1 + Math.floor(rnd(0, 3)); i < n; i++) k.ping(rnd(1300, 2400) * p, .04, .035, i * .09); }); },
  holo(k, p) { const a = k.osc('sine', 220 * p, .05), b = k.osc('sine', 331 * p, .035); k.osc('sine', 110 * p, .06); k.lfo(.21, 3, a.frequency); k.lfo(.17, 4, b.frequency); k.noise('bandpass', 4200, 6, .012); },
  scan(k, p) { k.noise('bandpass', 900 * p, 1, .03); k.every(2.4, 2.6, () => k.sweep(420 * p, 1300 * p, 1.1, .05)); },
  throb(k, p) { const g = k.osc('sine', 54 * p, .26); k.osc('triangle', 81 * p, .05); k.trem(.55, .8); k.lfo(.09, 2, g.frequency); },
  radio(k, p) { const n = k.noise('bandpass', 1400 * p, 2.5, .07); k.lfo(.23, 700, n.frequency); k.every(2, 7, () => { for (let i = 0; i < 6; i++) k.ping(rnd(500, 1700) * p, rnd(.04, .12), .03, i * rnd(.08, .16)); }); },
  hover(k, p) { const o = k.osc('triangle', 176 * p, .06); k.lfo(.8, 9, o.frequency); k.noise('bandpass', 1900, 1, .04); },
  disk(k, p) { k.noise('bandpass', 2300 * p, 2, .03); k.every(.3, 1.6, () => k.tick(3200, .03)); },
  plasma(k, p) { k.osc('sine', 41 * p, .34); k.osc('sawtooth', 82 * p, .045); const o = k.osc('sawtooth', 123.4 * p, .03); k.lfo(.31, 2.2, o.frequency); const n = k.noise('bandpass', 310, 1.1, .34); k.lfo(.37, 110, n.frequency); k.noise('highpass', 5200, .5, .012); k.trem(.42, .25); k.every(.5, 2.2, () => k.crackle(.05)); k.level = 'reactor'; },
  magnet(k, p) { k.osc('sawtooth', 100 * p, .035); k.osc('sine', 200 * p, .07); k.osc('sine', 401 * p, .03); k.trem(1.7, .3); },
  mains(k, p) { k.osc('sine', 100 * p, .09); k.osc('triangle', 200 * p, .03); k.osc('sine', 300 * p, .02); k.every(4, 12, () => k.tick(1500, .05)); },
  idle(k, p) { k.noise('lowpass', 140 * p, .7, .15); k.osc('triangle', 47 * p, .05); },
  pump(k, p) { k.osc('triangle', 58 * p, .10); const n = k.noise('bandpass', 420 * p, 1.4, .22); k.lfo(1.45 * p, 170, n.frequency); k.trem(1.45 * p, .55); k.every(.68 / p, .70 / p, () => k.thud(92 * p, .10)); },
  servo(k, p) { k.noise('bandpass', 2600, 1, .010); k.every(1.4, 5, () => { const f = rnd(260, 420) * p; k.sweep(f, f * rnd(1.3, 1.9), rnd(.25, .7), .035, 'sawtooth'); k.thudAt(120, .05, .5); }); },
  bubble(k, p) { k.noise('bandpass', 700 * p, 1, .05); k.osc('sine', 100, .012); k.every(.07, .5, () => k.bub(rnd(380, 1100) * p, .055)); },
  fan(k, p) { const n = k.noise('bandpass', 640 * p, .7, .16); k.osc('sine', 146 * p, .022); k.lfo(.12, 60, n.frequency); },
  printer(k, p) { k.noise('bandpass', 1700 * p, 1.4, .035); k.every(.32, .9, () => { const f = rnd(300, 760) * p; k.sweep(f, f * rnd(.7, 1.4), rnd(.12, .5), .030, 'square'); }); k.every(3, 6, () => k.thudAt(130, .09, 0)); },
  furnace(k, p) { const n = k.noise('lowpass', 260 * p, .8, .5); k.lfo(.7, 90, n.frequency); k.osc('sine', 52 * p, .12); k.every(2, 6, () => k.hiss(1800, .7, .06)); },
  grind(k, p) { k.osc('sawtooth', 44 * p, .06); k.noise('bandpass', 330 * p, 2, .16); k.trem(5.3, .4); k.every(.3, 1.6, () => k.tick(rnd(700, 2100), .06)); },
  motor(k, p) { k.osc('sawtooth', 92 * p, .028); k.osc('triangle', 184 * p, .035); k.noise('bandpass', 1100 * p, 1, .04); k.trem(7, .15); },
  fridge(k, p) { k.osc('sine', 100 * p, .07); k.osc('triangle', 50 * p, .05); k.noise('bandpass', 260, 1, .05); k.trem(.9, .12); },
  drum(k, p) { k.noise('bandpass', 380, .9, .15); k.osc('triangle', 63 * p, .07); k.trem(.8, .6); k.every(1.24, 1.26, () => k.thud(74, .16)); },
  heart(k, p) { k.noise('bandpass', 1200, 1, .02); k.every(.93, .95, () => k.ping(988 * p, .09, .06, 0)); },
  water(k, p) { const n = k.noise('bandpass', 760 * p, .8, .22); k.lfo(.27, 260, n.frequency); k.every(.3, 1.6, () => k.bub(rnd(500, 1400) * p, .05)); },
  fire(k, p) { const n = k.noise('lowpass', 420, .6, .20); k.lfo(2.1, 160, n.frequency); k.every(.05, .5, () => k.tick(rnd(1200, 4200), .07)); },
  whale(k) { k.noise('lowpass', 220, .6, .08); k.every(6, 13, () => { const f = rnd(120, 240); k.sweep(f, f * rnd(1.2, 1.9), 1.6, .12); k.sweep(f * 1.7, f * .8, 2.4, .10, 'sine', 1.5); }); },
};
class Voice {
  constructor(snd, type, vol, pitch) {
    const c = this.c = snd.c; this.snd = snd; this.g = c.createGain(); this.g.gain.value = 0; this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; this.f.frequency.value = 14000; this.p = c.createPanner(); this.p.panningModel = 'HRTF'; this.p.distanceModel = 'inverse'; this.p.refDistance = 1.1; this.p.rolloffFactor = 1.5; this.m = c.createGain(); this.m.connect(this.g).connect(this.f).connect(this.p); this.p.connect(snd.dry); this.send = c.createGain(); this.send.gain.value = .5; this.p.connect(this.send).connect(snd.wet); this.vol = vol; this.src = []; this.jobs = []; this.end = false; KIT[type](this, pitch);
  }
  osc(t, f, g) { const o = this.c.createOscillator(), a = this.c.createGain(); o.type = t; o.frequency.value = f * rnd(.995, 1.005); a.gain.value = g; o.connect(a).connect(this.m); o.start(); this.src.push(o); return o; }
  noise(t, f, q, g) { const n = this.snd.loopNoise(t, f, q, g); n.a.connect(this.m); this.nz = (this.nz || []).concat(n); return n.fl; }
  lfo(f, d, param) { const o = this.c.createOscillator(), a = this.c.createGain(); o.frequency.value = f; a.gain.value = d; o.connect(a).connect(param); o.start(); this.src.push(o); }
  trem(f, d) { this.m.gain.value = 1 - d / 2; this.lfo(f, d / 2, this.m.gain); }
  every(a, b, fn) { this.jobs.push({ a, b, fn, t: rnd(0, b) }); }
  tick2(dt) { for (const j of this.jobs) { j.t -= dt; if (j.t <= 0) { j.t += rnd(j.a, j.b); if (j.t < 0) j.t = j.b; if (this.near) j.fn(); } } }
  env(node, g, d, at = 0, att = .006) { const t = this.c.currentTime + at, a = this.c.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + att); a.gain.exponentialRampToValueAtTime(.0001, t + d); node.connect(a).connect(this.m); node.start(t); node.stop(t + d + .03); }
  ping(f, d, g, at) { const o = this.c.createOscillator(); o.frequency.value = f; this.env(o, g, d + .03, at); }
  sweep(f, to, d, g, type = 'sine', at = 0) { const o = this.c.createOscillator(), t = this.c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); this.env(o, g, d, at, d * .25); }
  bub(f, g) { const o = this.c.createOscillator(), t = this.c.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + .07); this.env(o, g, .08); }
  thud(f, g) { const o = this.c.createOscillator(), t = this.c.currentTime; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .5, t + .14); this.env(o, g, .16); }
  thudAt(f, g, at) { const o = this.c.createOscillator(); o.frequency.value = f; this.env(o, g, .10, at); }
  burst(type, f, q, d, g) { const s = this.c.createBufferSource(), fl = this.c.createBiquadFilter(); s.buffer = this.snd.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; s.connect(fl); const t = this.c.currentTime, a = this.c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0001, t + d); fl.connect(a).connect(this.m); s.start(t, rnd(0, 3)); s.stop(t + d + .02); }
  tick(f, g) { this.burst('bandpass', f, 4, .03, g * 4); } crackle(g) { for (let i = 0; i < 4; i++) setTimeout(() => { if (!this.end) this.burst('highpass', rnd(2500, 6000), 1, .02, g * 2); }, rnd(0, 260)); } hiss(f, d, g) { this.burst('bandpass', f, .7, d, g * 2); }
  stop() { this.end = true; this.g.gain.setTargetAtTime(0, this.c.currentTime, .15); setTimeout(() => { for (const s of this.src) s.stop(); for (const n of this.nz || []) n.a.disconnect(); this.p.disconnect(); this.send.disconnect(); }, 900); }
}
export class Machines {
  constructor(ship, snd) { this.ship = ship; this.snd = snd; this.on = new Map(); this.t = 0; this.power = 1; this.list = Object.entries(NOISE).map(([n, a]) => ({ n, a, g: ship.part(n) })).filter(m => m.g); }
  // k: name of the machine -> 0..1, set by switches and by the reactor
  update(dt, cam, zone, active, open) {
    if (!this.snd.on) return; const c = this.snd.c, L = c.listener; this.t -= dt; const p = cam.position, f = new V3(), u = new V3(0, 1, 0).applyQuaternion(cam.quaternion); cam.getWorldDirection(f); if (L.positionX) { const T = c.currentTime + .03; L.positionX.linearRampToValueAtTime(p.x, T); L.positionY.linearRampToValueAtTime(p.y, T); L.positionZ.linearRampToValueAtTime(p.z, T); L.forwardX.linearRampToValueAtTime(f.x, T); L.forwardY.linearRampToValueAtTime(f.y, T); L.forwardZ.linearRampToValueAtTime(f.z, T); L.upX.linearRampToValueAtTime(u.x, T); L.upY.linearRampToValueAtTime(u.y, T); L.upZ.linearRampToValueAtTime(u.z, T); } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    for (const v of this.on.values()) v.tick2(dt); if (this.t > 0) return; this.t = .15; const q = new V3(), near = [];
    if (active) for (const m of this.list) { this.ship.centre(m.g, q); const d = q.distanceTo(p); if (d < 17) near.push([d * (m.g.userData.zone === zone ? 1 : 1.8), m, q.clone(), d]); } near.sort((a, b) => a[0] - b[0]); const keep = new Set();
    for (const [, m, pos] of near.slice(0, 9)) { keep.add(m.n); let v = this.on.get(m.n); if (!v) { v = new Voice(this.snd, ...m.a); this.on.set(m.n, v); } const mz = m.g.userData.zone, same = mz === zone, way = same || open.has(mz), T = c.currentTime; v.near = true; v.p.positionX.value = pos.x; v.p.positionY.value = pos.y; v.p.positionZ.value = pos.z; const lv = this.level ? this.level(m.n, mz) : 1; v.g.gain.setTargetAtTime(v.vol * (same ? 1 : way ? .75 : .30) * lv * .9, T, .25); v.f.frequency.setTargetAtTime(same ? 14000 : way ? 5200 : 420, T, .2); }
    for (const [n, v] of this.on) if (!keep.has(n)) { v.stop(); this.on.delete(n); }
  }
}
