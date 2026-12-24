// Loads the packed ship: one file per area, plus the shared surface pictures.
import * as THREE from 'three';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.mjs';
export const BASE = new URL('../data/', import.meta.url).href;
const VER = '?v=2';
export const LAYERS = ['hull','wall','floor','plain','cloth','leather','wood','tile','mosaic','foil','brushed','nife','rock','leaf','carbon','paint'];

export async function getJSON(f) { const r = await fetch(BASE + f + VER); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); }
// big files are stored squeezed (gzip) and opened here, so they are small on any web host
const open_ = async b => { const h = new Uint8Array(b, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return b; return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
export async function getBuffer(f, onBytes) {
  const r = await fetch(BASE + f + VER); if (!r.ok) throw new Error(f + ' ' + r.status);
  if (!r.body || !onBytes) return open_(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const o = new Uint8Array(n); let p = 0; for (const c of parts) { o.set(c, p); p += c.length; } return open_(o.buffer);
}
async function bitmap(f, onBytes) { const b = await getBuffer(f, onBytes); return createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); }
function pixels(bm, x, y, w, h, W = w, H = h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, x, y, w, h, 0, 0, W, H); return g.getImageData(0, 0, W, H).data;
}
// each surface picture is a 2x2 grey sheet: tone | normal x / normal y | roughness
function unpack(bm, out, off, N) {
  const s = bm.width / 2, q = [[0, 0], [s, 0], [0, s], [s, s]];
  for (let k = 0; k < 4; k++) { const d = pixels(bm, q[k][0], q[k][1], s, s, N, N); for (let i = 0, j = off + k, n = N * N * 4; i < n; i += 4, j += 4) out[j] = d[i]; }
}
function arrayTex(data, w, h, n, srgb, aniso) {
  const t = new THREE.DataArrayTexture(data, w, h, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = srgb ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export async function loadSurfaces(q, aniso, onBytes) {
  const B = q.big, S = q.small, big = new Uint8Array(B * B * 4 * 3), sm = new Uint8Array(S * S * 4 * (LAYERS.length - 3));
  await Promise.all(LAYERS.map(async (n, i) => { const b = await bitmap('tex_' + n + '.webp', onBytes); if (i < 3) unpack(b, big, i * B * B * 4, B); else unpack(b, sm, (i - 3) * S * S * 4, S); b.close(); }));
  const m = await getJSON('screens.json'), sb = await bitmap('screens.webp', onBytes), w = q.screen, h = w / 2, sc = new Uint8Array(w * h * 4 * m.n);
  for (let i = 0; i < m.n; i++) { const d = pixels(sb, (i % m.nx) * m.tw, Math.floor(i / m.nx) * m.th, m.tw, m.th, w, h); for (let y = 0; y < h; y++) sc.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), i * w * h * 4 + y * w * 4); } sb.close();
  return { big: arrayTex(big, B, B, 3, false, aniso), small: arrayTex(sm, S, S, LAYERS.length - 3, false, aniso), screens: arrayTex(sc, w, h, m.n, true, aniso) };
}
export async function loadImage(f, srgb, flip = true, onBytes) {
  const b = await getBuffer(f, onBytes), bm = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'none' });
  const t = new THREE.Texture(bm); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export async function loadZone(z, onBytes) {
  await MeshoptDecoder.ready; const buf = await getBuffer('zone_' + z + '.bin', onBytes), dv = new DataView(buf), jl = dv.getUint32(4, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), base = 8 + jl; let t = performance.now();
  for (const m of H.meshes) {
    const v = new Uint8Array(m.nv * 28); MeshoptDecoder.decodeVertexBuffer(v, m.nv, 28, new Uint8Array(buf, base + m.v[0], m.v[1]));
    const ib = m.i[2], idx = ib === 2 ? new Uint16Array(m.ni) : new Uint32Array(m.ni); MeshoptDecoder.decodeIndexBuffer(new Uint8Array(idx.buffer), m.ni, ib, new Uint8Array(buf, base + m.i[0], m.i[1]));
    const u = new Uint16Array(v.buffer), P = new Float32Array(m.nv * 3), U = new Float32Array(m.nv * 2), R = new Uint8Array(m.nv * 16), k = m.ex / 65535, ku = m.ue / 65535;
    for (let i = 0; i < m.nv; i++) { const a = i * 14; P[i * 3] = u[a] * k + m.lo[0]; P[i * 3 + 1] = u[a + 1] * k + m.lo[1]; P[i * 3 + 2] = u[a + 2] * k + m.lo[2]; U[i * 2] = u[a + 6] * ku + m.ul[0]; U[i * 2 + 1] = u[a + 7] * ku + m.ul[1]; const b = i * 28, c = i * 16; for (let q = 0; q < 4; q++) { R[c + q] = v[b + 8 + q]; R[c + 4 + q] = v[b + 16 + q]; R[c + 8 + q] = v[b + 20 + q]; R[c + 12 + q] = v[b + 24 + q]; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aUv', new THREE.BufferAttribute(U, 2));
    const nb = new THREE.InterleavedBuffer(new Int8Array(R.buffer), 16), cb = new THREE.InterleavedBuffer(R, 16); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true)); g.setAttribute('aCol', new THREE.InterleavedBufferAttribute(cb, 4, 4, true)); g.setAttribute('aAux', new THREE.InterleavedBufferAttribute(cb, 4, 8, false));
    if (m.lm) g.setAttribute('aLit', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(R.buffer), 8), 2, 6, true)); else g.setAttribute('aLit', new THREE.InterleavedBufferAttribute(cb, 3, 12, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); m.geo = g;
  }
  H.decodeMs = performance.now() - t; H.bytes = buf.byteLength; return H;
}
