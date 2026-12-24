// Film finish: soft bloom, lens flare streak, tone curve, colour grade, grain, vignette.
import * as THREE from 'three';
const V = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Film {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (f, un) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: V, fragmentShader: f, uniforms: un });
    this.down = M(`varying vec2 u; uniform sampler2D a; uniform vec2 p; uniform float first; vec3 S(vec2 o){ vec3 c=min(texture2D(a,u+o*p).rgb,vec3(40.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.6,l)*.92+.05; c/=1.+l*.04; } return c; }
      void main(){ vec3 c=S(vec2(0.))*.125+(S(vec2(-2,2))+S(vec2(2,2))+S(vec2(-2,-2))+S(vec2(2,-2)))*.03125+(S(vec2(0,2))+S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2)))*.0625+(S(vec2(-1,1))+S(vec2(1,1))+S(vec2(-1,-1))+S(vec2(1,-1)))*.125; gl_FragColor=vec4(c,1.); }`, { a: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`varying vec2 u; uniform sampler2D a; uniform vec2 p; uniform float k; void main(){ vec3 c=texture2D(a,u).rgb*4.; for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); c+=texture2D(a,u+o*p).rgb*2.; } c+=texture2D(a,u+p).rgb+texture2D(a,u-p).rgb+texture2D(a,u+vec2(p.x,-p.y)).rgb+texture2D(a,u+vec2(-p.x,p.y)).rgb; gl_FragColor=vec4(c/16.*k,1.); }`, { a: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 1 } }); this.up.blending = THREE.CustomBlending; this.up.blendSrc = THREE.OneFactor; this.up.blendDst = THREE.OneFactor; this.up.transparent = true;
    this.fin = M(`varying vec2 u; uniform sampler2D a,b; uniform float gk,ex,bl,t,vig,grain,fade,ca,heat,bp; float lu(vec2 p){ vec3 c=texture2D(a,p).rgb*ex; return pow(dot(c/(1.+c),vec3(.33)),.5); } uniform vec2 res;
      vec3 aces(vec3 x){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=A*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(B*x,0.,1.); }
      float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+t*7.13)*43758.5453); }
      void main(){ vec2 c=u-.5; float r2=dot(c,c); vec2 o=c*r2*ca; vec3 x=vec3(texture2D(a,u+o).r,texture2D(a,u).g,texture2D(a,u-o).b); vec3 g=texture2D(b,u).rgb; x=x*(1.-bl*.35)+g*bl; x*=ex*(1.-vig*smoothstep(.12,.85,r2*2.)); x=aces(x*1.25);
       float l=dot(x,vec3(.2126,.7152,.0722)); x=mix(vec3(l),x,.94); x+=gk*(vec3(-.010,.002,.016)*(1.-smoothstep(0.,.45,l))+vec3(.014,.004,-.012)*smoothstep(.45,1.,l)); x=mix(x,x*x*(3.-2.*x),.16);
       x=pow(clamp(x,0.,1.),vec3(1./2.2)); x+=(n(u*res)-.5)*grain*(1.2-l); if(bp>0.){ vec2 q=1.2/res; float e=abs(lu(u+vec2(q.x,0.))-lu(u-vec2(q.x,0.)))+abs(lu(u+vec2(0.,q.y))-lu(u-vec2(0.,q.y))); vec3 B=mix(vec3(.027,.118,.28),vec3(.86,.93,1.),clamp(e*3.4,0.,1.)*.85); x=mix(x,B,smoothstep(0.,1.,bp)); } x*=fade; gl_FragColor=vec4(x,1.); }`, { a: { value: null }, b: { value: null }, ex: { value: 1 }, gk: { value: 1 }, bl: { value: .16 }, t: { value: 0 }, vig: { value: .42 }, grain: { value: .030 }, fade: { value: 1 }, ca: { value: .010 }, heat: { value: 0 }, bp: { value: 0 }, res: { value: new THREE.Vector2() } });
  }
  resize(w, h) {
    this.main?.dispose(); this.mips?.forEach(m => m.dispose()); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.q.msaa, depthBuffer: true }); this.mips = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } this.fin.uniforms.res.value.set(w, h);
  }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, camera) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera); const info = { calls: r.info.render.calls, tris: r.info.render.triangles }; const ac = r.autoClear; r.autoClear = false; let s = this.main; const d = this.down.uniforms, p = this.up.uniforms;
    this.mips.forEach((m, i) => { d.a.value = s.texture; d.p.value.set(1 / s.width, 1 / s.height); d.first.value = i === 0 ? 1 : 0; this.pass(this.down, m); s = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { p.a.value = this.mips[i].texture; p.p.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); p.k.value = .92; this.pass(this.up, this.mips[i - 1]); }
    this.fin.uniforms.a.value = this.main.texture; this.fin.uniforms.b.value = this.mips[0].texture; this.pass(this.fin, null); r.autoClear = ac; return info;
  }
}
