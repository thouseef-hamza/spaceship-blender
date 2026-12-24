// One surface shader for the whole ship: real materials, baked light, room reflections, live screens.
import * as THREE from 'three';
export const U = { uTime: { value: 0 }, uBig: { value: null }, uSmall: { value: null }, uScr: { value: null }, uDetail: { value: 1 }, uDust: { value: new THREE.Color(.5, .6, .75) }, uFogK: { value: 0 } };
const VERT_PARS = `
attribute vec2 aUv; attribute vec4 aCol; attribute vec4 aAux;
varying vec2 vU; flat varying vec4 vC; flat varying vec4 vA; varying vec3 vWp; uniform float uTime;
#ifdef LM
attribute vec2 aLit; varying vec2 vL;
#else
attribute vec3 aLit; varying vec3 vL;
#endif
`;
const VERT_MAIN = `
vU=aUv; vC=vec4(aCol.rgb*aCol.rgb,aCol.a*aCol.a*12.); vA=aAux; 
#ifdef LM
vL=aLit;
#else
vL=aLit*aLit;
#endif
#ifndef HERO
if(abs(aAux.z-13.)<.5){ vec3 w=position*1.7; float s=.012*(.6+fract(position.x*.37+position.y*.21)); transformed+=vec3(sin(uTime*1.1+w.y+w.z*2.),cos(uTime*.9+w.x),sin(uTime*1.3+w.x+w.y))*s; }
#endif
`;
const FRAG_PARS = `
precision highp sampler2DArray;
varying vec2 vU; flat varying vec4 vC; flat varying vec4 vA; varying vec3 vWp;
uniform sampler2DArray uBig,uSmall,uScr; uniform float uTime,uDetail,uFogK,uPower,uLight,uReflect; uniform vec3 uDust;
uniform mat4 uW2R; uniform mat3 uR2C; uniform vec3 uBoxA,uBoxB,uProbe; uniform vec3 uTintL; uniform float uScrP;
#ifdef LM
varying vec2 vL; uniform sampler2D uLM;
#else
varying vec3 vL;
#endif
#ifdef HERO
uniform vec3 uCube[6];
#endif
vec3 gLit; float gOcc;
float hash1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
vec4 detail(float l,vec2 uv){ return l<2.5?texture(uBig,vec3(uv,l)):texture(uSmall,vec3(uv,l-3.)); }
vec3 bumped(vec3 n,vec2 g,vec3 vp){ vec3 dx=dFdx(vp),dy=dFdy(vp); vec2 a=dFdx(vU),b=dFdy(vU); vec3 p=cross(dy,n),q=cross(n,dx); vec3 T=p*a.x+q*b.x,B=p*a.y+q*b.y; float m=max(dot(T,T),dot(B,B)); if(m<1e-14)return n; float s=inversesqrt(m); return normalize(T*s*g.x+B*s*g.y+n*sqrt(max(.05,1.-dot(g,g)))); }
float pn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=i.xy+i.z*37.1; return mix(mix(mix(hash1(a),hash1(a+vec2(1.,0.)),f.x),mix(hash1(a+vec2(0.,1.)),hash1(a+vec2(1.,1.)),f.x),f.y),mix(mix(hash1(a+37.1),hash1(a+vec2(38.1,37.1)),f.x),mix(hash1(a+vec2(37.1,38.1)),hash1(a+38.1),f.x),f.y),f.z); }
vec3 plasma(vec3 w,float nv){ vec3 p=w*.85; float t=uTime*.35; vec3 q=vec3(pn(p+t),pn(p+5.2-t),pn(p+9.7+t*.7)); float n=pn(p*1.6+q*2.6+t*.5)*.6+pn(p*4.1+q*3.-t)*.4; float v=pow(1.-abs(n*2.-1.),5.); return (vec3(.10,.07,.14)+vec3(.55,.42,.75)*n*n*1.6+vec3(2.6,2.1,2.8)*v)*(.55+.6*pow(1.-nv,2.)); }
vec3 screenPic(float i,vec2 uv,float es){
  float r=hash1(vec2(i,3.)); vec2 q=uv; vec3 c=texture(uScr,vec3(q,i)).rgb;
  float lum=max(c.r,max(c.g,c.b)); float sweep=fract(uTime*(.10+.06*r)+r-uv.x); 
  c*=.86+.30*smoothstep(.86,1.,sweep)+.10*sin(uTime*2.3+uv.y*9.+r*20.)*step(.12,lum);
  c+=c*(.5*step(.55,lum)*step(.965,hash1(floor(uv*vec2(26.,14.))+floor(uTime*3.+r*9.))));
  vec2 px=uv*vec2(textureSize(uScr,0).xy)*.5; float fw=length(fwidth(px)); c*=mix(1.,.80+.40*sin(px.y*6.2832)*sin(px.x*6.2832),clamp(1.-fw*1.6,0.,1.)*.6);
  return c*es*(.94+.06*sin(uTime*31.+r*6.));
}
`;
const ENV_FN = `
#ifdef USE_ENVMAP
vec3 roomDir(vec3 d){
  vec3 r=(uW2R*vec4(d,0.)).xyz;
  #ifdef BOXED
  vec3 p=(uW2R*vec4(vWp,1.)).xyz; vec3 t1=(uBoxB-p)/r,t2=(uBoxA-p)/r; vec3 t=max(t1,t2); float k=min(min(t.x,t.y),t.z); if(k>0.) r=p+r*k-uProbe;
  #endif
  return envMapRotation*(uR2C*r);
}
vec3 getIBLIrradiance(const in vec3 n){ return PI*textureLod(envMap,roomDir(transformNormalByInverseViewMatrix(n,viewMatrix)),ENVMAP_MAX_LOD).rgb*envMapIntensity; }
vec3 getIBLRadiance(const in vec3 v,const in vec3 n,const in float ro){ vec3 r=reflect(-v,n); r=normalize(mix(r,n,pow4(ro))); r=transformDirectionByInverseViewMatrix(r,viewMatrix); return textureLod(envMap,roomDir(r),roughnessToMip(ro)).rgb*envMapIntensity*gOcc; }
#endif
`;
export function patch(m, d, own) {
  m.defines = Object.assign(m.defines || {}, d); m.userData.own = own;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN).replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <envmap_physical_pars_fragment>', ENV_FN);
    f = f.replace('#include <color_fragment>', `
      float LAY=vA.z; bool SCR=LAY>31.5; vec4 D=SCR?vec4(1.,.5,.5,.5):detail(LAY,vU); 
      vec3 base=vC.rgb; float tone=D.r;
      if(!SCR){ if(LAY<.5) tone=tone*1.24; else if(LAY<1.5) tone=.80+tone*.30; else if(LAY<2.5) tone=.70+tone*.65; else if(LAY<3.5) tone=mix(1.,tone*1.1,.5); else if(LAY>14.5) tone=tone*1.10; else tone*=1.22; tone=mix(1.,tone,uDetail); }
      #ifdef GLASSY
      #else
      base*=tone;
      #endif
      diffuseColor.rgb=base;
      if(vC.a>0.&&!SCR) diffuseColor.rgb*=.2;
      if(SCR) diffuseColor.rgb=vec3(.012);`);
    f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor=SCR?.16:clamp(vA.x/255.+(D.a-.5)*(LAY<2.5?.85:.55)*uDetail,.045,1.);`).replace('#include <metalnessmap_fragment>', `float metalnessFactor=vA.y/255.;`);
    f = f.replace('#include <normal_fragment_maps>', `
      vec2 dn=(D.gb*2.-1.)*vec2(1.,-1.); if(!SCR&&uDetail>0.){ float k=LAY<.5?1.1:LAY<2.5?.9:LAY>9.5&&LAY<10.5?.35:.8; normal=bumped(normal,dn*k*uDetail,-vViewPosition); }
      #ifdef LM
      vec3 lt=texture2D(uLM,vL).rgb; gLit=lt*lt*uLight*uTintL;
      #elif defined(HERO)
      { vec3 wn=(uW2R*vec4(transformNormalByInverseViewMatrix(normal,viewMatrix),0.)).xyz; vec3 q=wn*wn; gLit=(.30+.85*vL.r)*(q.x*(wn.x>0.?uCube[0]:uCube[1])+q.y*(wn.y>0.?uCube[2]:uCube[3])+q.z*(wn.z>0.?uCube[4]:uCube[5])); }
      #else
      gLit=vL*uLight*uTintL;
      #endif
      #ifdef OUTSIDE
      gOcc=vL.r*vL.r*1.3; 
      #else
      gOcc=clamp(sqrt(dot(gLit,vec3(.33))*1.25)+.04,0.,1.15);
      #endif
      gOcc*=uReflect;`);
    f = f.replace('#include <emissivemap_fragment>', `if(SCR) totalEmissiveRadiance=screenPic(LAY-32.,vU,vC.a)*uScrP; else { float e_=vC.a; e_=e_>1.4?1.4+(e_-1.4)*.38:e_; totalEmissiveRadiance=vC.rgb*e_*uPower; if(vC.a>.1&&vC.a<.75){ float fc=saturate(abs(dot(normalize(vViewPosition),normal))),tu=.5+.5*sin(vWp.x*31.+3.*sin(vWp.y*23.))*sin(vWp.z*29.); totalEmissiveRadiance*=.10+.95*pow(fc,1.6)*(.72+.45*tu)+.55*pow(1.-fc,5.); } if(vA.w>9.5) totalEmissiveRadiance=vC.rgb*uPower*plasma(vWp,saturate(abs(dot(normalize(vViewPosition),normal)))); }`);
    f = f.replace('#include <lights_fragment_maps>', `
      #ifdef OUTSIDE
      iblIrradiance+=getIBLIrradiance(geometryNormal)*vL.r;
      #else
      irradiance+=gLit*PI;
      #endif
      #ifdef USE_ENVMAP
      radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
      #endif`);
    f = f.replace('#include <opaque_fragment>', `
      #ifdef GLASSY
        float K=vA.w; float nv=saturate(dot(normalize(vViewPosition),normal)); nv=gl_FrontFacing?nv:nv; float a_=0.;
        if(K<1.5){ float fr=.04+.96*pow(1.-nv,5.); outgoingLight=totalSpecular*1.3+uDust*.004; a_=clamp(fr*.65+.05,0.,.75); outgoingLight+=vC.rgb*vC.a*.4; }
        else if(K<2.5){ float e=pow(1.-nv,1.6); float ln=.80+.20*sin(vWp.z*70.-uTime*5.); outgoingLight=vC.rgb*vC.a*(.035+.9*pow(e,1.5))*ln*.5*uPower; if(vC.g>.45&&vC.r>.4) outgoingLight=vC.rgb*vC.a*.45*uPower; a_=0.; }
        else if(K<3.5){ float fr=.03+.97*pow(1.-nv,5.); vec2 w=vU*3.; float c=0.; for(int i=0;i<3;i++){ w=mat2(.8,.6,-.6,.8)*w*1.35+uTime*.11; c+=abs(sin(w.x+sin(w.y*1.3+uTime*.7))); } c=pow(1.-c/3.,3.); outgoingLight=totalSpecular*1.2+vec3(.02,.10,.11)*gLit+vec3(.35,.8,.8)*c*gLit*.35; a_=clamp(fr+.34,0.,.9); }
        else { float x=vU.x; float e=pow(nv,2.); outgoingLight=vC.rgb*vC.a*e*uPower*(.85+.15*sin(uTime*40.+vWp.x*.7)); a_=0.; }
        gl_FragColor=vec4(outgoingLight,a_);
      #else
        gl_FragColor=vec4(outgoingLight,1.);
      #endif
      if(uFogK>0.){ float ff=1.-exp(-length(vViewPosition)*uFogK); gl_FragColor.rgb=mix(gl_FragColor.rgb,uDust*gl_FragColor.a+gl_FragColor.rgb*(1.-gl_FragColor.a)*0.,ff*step(.5,gl_FragColor.a+1.-gl_FragColor.a*0.)*(gl_FragColor.a>.99?1.:0.)); }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'ship' + Object.keys(d).join('_'); return m;
}
export function roomUniforms() { return { uPower: { value: 1 }, uScrP: { value: 1 }, uTintL: { value: new THREE.Color(1, 1, 1) }, uLM: { value: null }, uLight: { value: 1 }, uReflect: { value: 1 }, uW2R: { value: new THREE.Matrix4() }, uR2C: { value: new THREE.Matrix3() }, uBoxA: { value: new THREE.Vector3(-1e3, -1e3, -1e3) }, uBoxB: { value: new THREE.Vector3(1e3, 1e3, 1e3) }, uProbe: { value: new THREE.Vector3() } }; }
export function roomMaterials(outside, own) {
  const mk = (d, o) => patch(new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }, o)), d, own), b = outside ? { OUTSIDE: '' } : { BOXED: '' };
  const g = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
  return { lm: mk({ ...b, LM: '' }), vl: mk({ ...b, VL: '' }), glass: mk({ ...b, GLASSY: '' }, g) };
}
// a soft rim of light over the chosen part, and bands that sweep over it
export function glowMaterial(color, strength = 1) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { c: { value: new THREE.Color(...color) }, k: { value: strength }, rim: { value: 1 }, band: { value: new THREE.Vector4(0, 0, 0, 0) }, axis: { value: new THREE.Vector3(0, 0, 1) }, t: U.uTime },
    vertexShader: `varying vec3 n,v,w; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 n,v,w; uniform vec3 c,axis; uniform float k,rim,t; uniform vec4 band; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); float a=rim*(.05+.75*pow(f,2.2)); if(band.y>0.){ float d=abs(dot(w,axis)-band.x)/band.y; a+=band.z*(exp(-d*d*6.)*.9+.05+.35*exp(-d*d*200.)); } gl_FragColor=vec4(c*a*k,1.); }` });
}
