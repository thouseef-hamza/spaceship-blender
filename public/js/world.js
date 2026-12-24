// Space around the ship: stars, dust clouds, an invented ocean planet and its sun.
import * as THREE from 'three';
import { loadImage } from './assets.js';
export const SUN = new THREE.Vector3(-.42, .78, .45).normalize();
const FS = `varying vec2 q; void main(){ q=uv; gl_Position=vec4(position.xy,1.,1.); }`;
const SKY = `precision highp float; varying vec3 d; uniform vec3 sun; uniform float n;
float h(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ float s=0.,a=.5; for(int i=0;i<7;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }
vec3 stars(vec3 d,float s,float dens,float size){ vec3 p=d*s,i=floor(p); vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){ vec3 j=i+vec3(x,y,z); float r=h(j); if(r<dens){ vec3 o=vec3(h(j+1.7),h(j+5.1),h(j+9.3)); vec3 st=normalize(j+o); float a=length(d-st)*s; float m=pow(h(j+3.3),9.)*7.+.05; float w=size; vec3 t=mix(vec3(1.,.72,.50),vec3(.65,.80,1.),h(j+8.8)); c+=t*m*exp(-a*a/(w*w)); } } return c; }
void main(){ float pxk=clamp(1400./n,.75,1.6); vec3 v=normalize(d); vec3 ax=normalize(vec3(.25,.35,.9)); float b=dot(v,ax); float w=fb(v*2.2+4.)-.5; float band=exp(-pow((b+w*.35)*3.1,2.)); float cl=fb(v*5.+w*2.); float dark=smoothstep(.42,.72,fb(v*7.+20.+w*3.));
 vec3 c=stars(v,60.,.012,.034*pxk)*1.9+stars(v,150.,.008+.02*band,.070*pxk)*.40+stars(v,330.,.02+.12*band,.15*pxk)*.06;
 c+=(vec3(.034,.035,.046)*pow(cl,1.6)*1.5+vec3(.026,.018,.013)*pow(fb(v*9.),2.)*1.6)*band*(1.-.86*dark); c+=vec3(.010,.013,.020)*pow(fb(v*1.6+9.),2.)*1.4;
 float m=max(dot(v,sun),0.); c+=vec3(1.,.93,.82)*(pow(m,6000.)*180.+pow(m,900.)*.8+pow(m,60.)*.035); gl_FragColor=vec4(c,1.); }`;
export async function makeWorld(renderer, scene, q, onBytes) {
  // the sky is drawn once by the graphics card, then kept as a cube picture
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN }, n: { value: q.sky } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY }));
  const s2 = new THREE.Scene(); s2.add(box); const rt = new THREE.WebGLCubeRenderTarget(q.sky, { type: THREE.HalfFloatType, generateMipmaps: false }), cc = new THREE.CubeCamera(.1, 10, rt); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, s2); renderer.toneMapping = tm; box.geometry.dispose(); box.material.dispose();
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { m: { value: rt.texture }, k: { value: 1 } }, vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: 'varying vec3 d; uniform samplerCube m; uniform float k; void main(){ vec3 v=normalize(d); gl_FragColor=vec4(textureCube(m,vec3(-v.x,v.yz)).rgb*k,1.); }' }));
  sky.frustumCulled = false; sky.renderOrder = -100; scene.add(sky);
  const [col, aux] = await Promise.all([loadImage('planet_col.webp', true, true, onBytes), loadImage('planet_aux.webp', false, true, onBytes)]); for (const t of [col, aux]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
  const R = 1500, C = new THREE.Vector3(-760, -880, -2260), un = { col: { value: col }, aux: { value: aux }, sun: { value: SUN }, t: { value: 0 }, C: { value: C }, R: { value: R } };
  const ATM = `vec3 atm=vec3(.22,.48,1.);`;
  const pm = new THREE.ShaderMaterial({ uniforms: un, vertexShader: 'varying vec3 o,w; void main(){ o=position; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 o,w; uniform sampler2D col,aux; uniform vec3 sun,C; uniform float t; 
  vec2 ll(vec3 n){ return vec2(atan(n.y,n.x)/6.28318+.5,asin(clamp(n.z,-1.,1.))/3.14159+.5); }
  vec4 sm(sampler2D s,vec2 u){ vec2 a=dFdx(u),b=dFdy(u); a.x-=floor(a.x+.5); b.x-=floor(b.x+.5); return textureGrad(s,u,a,b); }
  void main(){ vec3 n=normalize(o),V=normalize(cameraPosition-w); ${ATM} vec2 u=ll(n); vec4 A=sm(aux,u); vec3 c=sm(col,u).rgb;
   vec2 e=vec2(1./2048.,1./1024.); vec3 E=normalize(vec3(-n.y,n.x,1e-4)),N=cross(n,E); float hx=texture2D(aux,u+vec2(e.x,0.)).g-texture2D(aux,u-vec2(e.x,0.)).g, hy=texture2D(aux,u+vec2(0.,e.y)).g-texture2D(aux,u-vec2(0.,e.y)).g; vec3 nb=normalize(n-(E*hx+N*hy)*1.6*A.b);
   vec2 cu=u+vec2(t*.00012,0.); float cl=sm(aux,cu).r; vec2 so=vec2(dot(sun,E),dot(sun,N))*.0035; float sh=texture2D(aux,cu+so).r;
   float nl=dot(n,sun),day=smoothstep(-.10,.22,nl),dl=max(dot(nb,sun),0.);
   vec3 sunc=mix(vec3(1.,.42,.18),vec3(1.,.96,.90),smoothstep(-.02,.30,nl)); vec3 g=c*c*(dl*1.15*(1.-.62*sh)+.012)*sunc;
   g=c*(dl*1.02*(1.-.62*sh)+.010)*sunc; vec3 H=normalize(sun+V); float sp=pow(max(dot(n,H),0.),90.)*.55+pow(max(dot(n,H),0.),900.)*1.4; g+=sunc*sp*(1.-A.b)*(1.-cl)*day;
   float hc=texture2D(aux,cu+so*.6).r; float cs=clamp(1.-(hc-cl)*1.6,.45,1.25); g=mix(g,sunc*vec3(.92)*(max(nl,0.)*cs+.012*day),clamp(cl*1.05,0.,1.));
   float f=1.-max(dot(n,V),0.); float hz=pow(f,2.4); vec3 sc=mix(atm,vec3(1.,.45,.20),smoothstep(.22,-.06,nl)*.7); g=mix(g,sc*day*1.05,clamp(hz*.85+.05,0.,.94)*day); gl_FragColor=vec4(g,1.); }` });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 160).rotateX(Math.PI / 2), pm); planet.position.copy(C); planet.rotation.set(.35, .5, 2.2); scene.add(planet);
  const am = new THREE.ShaderMaterial({ uniforms: un, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 w; uniform vec3 sun,C; uniform float R; void main(){ ${ATM} vec3 V=normalize(w-cameraPosition),q=C-cameraPosition; float b=dot(q,V),h=sqrt(max(dot(q,q)-b*b,0.))-R; vec3 p=normalize(cameraPosition+V*b-C); float nl=dot(p,sun); float d=exp(-max(h,0.)/(R*.0095)); float day=smoothstep(-.16,.24,nl); vec3 c=mix(atm,vec3(1.,.42,.16),smoothstep(.16,-.10,nl)*.8); gl_FragColor=vec4(c*d*day*1.25,1.); }` });
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 128, 80), am); halo.position.copy(C); scene.add(halo);
  // the sun's own planet normals live in object space, so turn the sun with it
  const inv = new THREE.Quaternion(); pm.onBeforeRender = () => {}; planet.updateMatrixWorld(); un.sunO = { value: SUN.clone() };
  pm.fragmentShader = pm.fragmentShader.replace('uniform vec3 sun,C;', 'uniform vec3 sunO,C;').replace(/\bsun\b/g, 'sunO').replace('V=normalize(cameraPosition-w)', 'V=normalize((inverse(mM)*vec4(cameraPosition,1.)).xyz-o)').replace('uniform float t;', 'uniform float t; uniform mat4 mM;'); un.mM = { value: planet.matrixWorld };
  return { sky, planet, halo, rt, update(t, dt) { un.t.value = t; planet.rotateZ(dt * .0012); planet.updateMatrixWorld(); inv.copy(planet.quaternion).invert(); un.sunO.value.copy(SUN).applyQuaternion(inv); } };
}
// floating dust gives the air in a room some depth
export function makeDust(n) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = Math.random() * 8; s[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, k: { value: 0 }, px: { value: 1 } }, vertexShader: 'attribute float s; uniform float t,px; uniform vec3 cam; varying float a; void main(){ vec3 p=position+vec3(sin(t*.11+s*40.),cos(t*.09+s*70.),sin(t*.07+s*90.))*.35; p=cam+mod(p-cam,8.)-4.; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; a=smoothstep(.3,1.,d)*smoothstep(4.,2.,d)*(.4+.6*s); gl_PointSize=px*(.8+1.6*s)*4./max(d,.4); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying float a; uniform float k; void main(){ vec2 q=gl_PointCoord-.5; float f=exp(-dot(q,q)*18.); gl_FragColor=vec4(vec3(.8,.9,1.)*f*a*k,1.); }' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
