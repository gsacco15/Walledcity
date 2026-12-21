// One uber material for the whole city plus the post chain. All lighting is precomputed
// (tools/bake.*): two lightmap layers + a 3D irradiance volume; the torch is analytic.
export const COMMON = `
precision highp float; precision highp sampler3D;
uniform sampler2D tNoise; uniform sampler3D tVA, tVB, tVD; uniform vec3 uV0, uV1;
uniform float uDay, uPow, uTime, uTorch, uFogK; uniform vec3 uEye, uTorchP, uTorchD, uSkyTint;
uniform vec3 uTvP,uTvN,uTvC;
float lum(vec3 c){ return dot(c, vec3(.3,.6,.1)); }
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
uniform vec3 uFlA[2],uFlB[2],uFlC[2],uFl0[2],uFl1[2]; uniform float uFlS[8]; uniform vec4 uDr[6];
vec3 volUV(vec3 p){ return clamp((p-uV0)/uV1, vec3(0.), vec3(1.)); }
vec3 dq(vec3 c){ return c*c*6.; }
vec3 torchLight(vec3 p, out vec3 L){ vec3 d=p-uTorchP; float r2=dot(d,d); L=-d*inversesqrt(r2+1e-5); float c=dot(-L,uTorchD); float k=smoothstep(.86,.985,c)*.8+smoothstep(.955,.996,c)*.9+smoothstep(.6,.95,c)*.07; k*=.88+.12*sin(acos(clamp(c,-1.,1.))*70.); return vec3(1.,.86,.66)*uTorch*k*7./(r2+.9); }
// the tubes that struggle to strike are lit live, clipped to the space they hang in
vec3 flDir(int i, vec3 p, out float r2){ vec3 ab=uFlB[i]-uFlA[i]; float t=clamp(dot(p-uFlA[i],ab)/max(dot(ab,ab),1e-4),0.,1.); vec3 l=uFlA[i]+ab*t-p; r2=dot(l,l); return l*inversesqrt(r2+1e-5); }
float flIn(int i, vec3 p){ vec3 a=smoothstep(uFl0[i]-.02,uFl0[i]+.02,p)*smoothstep(uFl1[i]+.02,uFl1[i]-.02,p); return a.x*a.y*a.z; }
vec3 flLight(vec3 p){ vec3 s=vec3(0.); for(int i=0;i<2;i++){ float r2; flDir(i,p,r2); s+=uFlC[i]*flIn(i,p)*.6/(r2+.35); } return s; }
`;
export const VERT = `
#ifndef GLB
attribute vec4 col; attribute vec2 h;
#endif
#ifdef LM
attribute vec2 luv; varying vec2 vL;
#endif
#ifdef USE_INSTANCING
#endif
uniform float uTime; uniform mat4 uMirM; 
varying vec3 vP, vN; varying vec2 vUv, vH; varying vec4 vC;
#ifdef RELIEF
uniform sampler2D map, tRel; uniform float uDepth, uTalk; uniform vec4 uRig, uNose; uniform vec2 uSize, uTurn;
#endif
void main(){
  vec3 p=position, n=normal; vUv=uv;
#ifdef GLB
  vC=vec4(1.); vH=vec2(1.);
#else
  vC=col; vH=h;
#endif
#ifdef RELIEF
  float hh=textureLod(tRel,uv,0.).a, ph=vH.y; p.z+=hh*uDepth; float up=smoothstep(.45,1.,uv.y), T=uTime;
  if(uRig.w>1.5){ for(int i=0;i<4;i++){ vec2 c=i==0?vec2(.14,.89):i==1?vec2(.355,.9):i==2?vec2(.6,.87):vec2(.83,.89); float f=float(i), m=smoothstep(.13,.03,length((uv-c)*vec2(1.2,1.))); p.x+=m*sin(T*(.5+f*.13)+f*2.)*.022; p.z+=m*sin(T*(.37+f*.1)+f*4.)*.03; p.y-=m*max(0.,sin(T*(.43+f*.09)+f*1.7))*.012; vec2 hd=i==0?vec2(.3,.61):i==1?vec2(.36,.74):i==2?vec2(.49,.63):vec2(.67,.6); float k=smoothstep(.09,.015,length((uv-hd)*vec2(1.3,1.))), g=pow(max(0.,sin(T*(.55+f*.17)+f*2.6)),3.); p.y+=k*g*.035; p.z+=k*g*.05; } }
  else { float br=sin(T*1.5+ph); float chest=smoothstep(.55,.72,uv.y)*smoothstep(.9,.78,uv.y); p.z+=chest*br*.007; p.x+=(uv.x-.5)*chest*br*.014; p.y+=up*(br*.0035);
    float sway=sin(T*.47+ph)*.6+sin(T*.31+ph*2.)*.4; p.x+=sway*.011*up*uRig.w; p.z+=uTalk*(.5+.5*sin(T*.8+ph))*.03*up;
    float m=uRig.z*step(.001,uRig.z)*smoothstep(.28,.42,abs(uv.x-.5))*smoothstep(.74,.58,uv.y)*smoothstep(.34,.44,uv.y); float ge=(.5+.5*sin(T*2.1+ph+sign(uv.x-.5)))*uTalk+.12*sin(T*.9); p.y+=m*ge*.075; p.z+=m*ge*.09;
    float hm=smoothstep(uRig.y-.035,uRig.y+.025,uv.y)*smoothstep(.62,.45,abs(uv.x-uRig.x)); float nose=exp(-dot((uv-uNose.xy)*uNose.zw,(uv-uNose.xy)*uNose.zw)); p.z+=nose*.02; vec3 c=vec3((uRig.x-.5)*uSize.x,uRig.y*uSize.y,.02); vec3 q=p-c;
    float yw=uTurn.x+sin(T*.41+ph)*.07+sin(T*.93+ph*3.)*.05*(.4+uTalk), rl=uTurn.y+sin(T*.57+ph*2.)*.03+sin(T*1.9)*.025*uTalk, nd=sin(T*.63+ph)*.04+(sin(T*2.7)+sin(T*4.3))*.035*uTalk;
    q=vec3(q.x*cos(yw)+q.z*sin(yw),q.y,q.z*cos(yw)-q.x*sin(yw)); q.xy=vec2(q.x*cos(rl)-q.y*sin(rl),q.x*sin(rl)+q.y*cos(rl)); q.yz=vec2(q.y*cos(nd)-q.z*sin(nd),q.y*sin(nd)+q.z*cos(nd)); p=mix(p,c+q,hm); }
#endif
  mat4 M=modelMatrix;
#ifdef USE_INSTANCING
  M=M*instanceMatrix;
#endif
#ifdef USE_INSTANCING_COLOR
  vC.rgb*=instanceColor;
#endif
#ifdef CLOTH
  float s=vH.x*vH.x; vec3 wn=n; p+=wn*(sin(uTime*1.3+vH.y*3.)*.05+sin(uTime*2.1+vH.y*7.+p.y*3.+p.x*2.)*.02)*min(s*3.,1.); 
#endif
  vec4 w=M*vec4(p,1.); vP=w.xyz; mat3 m3=mat3(M); vN=normalize(m3*(n/vec3(dot(m3[0],m3[0]),dot(m3[1],m3[1]),dot(m3[2],m3[2]))));
#ifdef LM
  vL=luv;
#endif
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
export const FRAG = COMMON + `
varying vec3 vP, vN; varying vec2 vUv, vH; varying vec4 vC;
uniform samplerCube tEnvA, tEnvB; uniform float uEnvMix, uEnvK, uXR, uExp, uWet;
uniform sampler2D tMir; uniform vec2 uMirRes; uniform float uMirOn;
uniform vec4 uMat; // grime, roughness, metal, bump
#ifdef MAPPED
uniform sampler2D map, tNor, tArm;
#endif
#ifdef LM
uniform sampler2D tLA, tLB; varying vec2 vL;
#endif
#if defined(SIGN) || defined(SIGNE) || defined(CLOTH)
uniform sampler2D map;
#endif
#ifdef CLOTH
uniform sampler2D tNor;
#endif
#ifdef RELIEF
uniform sampler2D map, tRel; uniform vec3 uTint; uniform vec4 uMouth, uEyes; uniform vec3 uFace; // mouth: u,v,half width,(open 0..1); eyes: u,v,u,v; face: aspect, eye half width, blink
vec2 lidUv(vec2 u, vec2 e, inout float dk){ vec2 d=(u-e)*vec2(uFace.x,1.)/uFace.y; float x2=1.-d.x*d.x; if(x2<=0.||uFace.z<.02) return u; float hi=.5*x2, lo=-.36*x2, l=mix(hi,lo,uFace.z); if(d.y<hi&&d.y>l){ dk*=mix(1.,.4,smoothstep(.16,.02,d.y-l)*x2); d.y=hi+.06+(hi-d.y)*.35; return e+d*uFace.y/vec2(uFace.x,1.); } return u; }
vec2 faceUv(vec2 u, inout float dk, inout float mth){ if(uMouth.z<=0.) return u; u=lidUv(u,uEyes.xy,dk); u=lidUv(u,uEyes.zw,dk); vec2 d=(u-uMouth.xy)*vec2(uFace.x,1.)/uMouth.z; float g=uMouth.w*.62, x=abs(d.x); if(d.y>0.||x>2.4||d.y<-3.6) return u; float gap=g*max(0.,1.-x*x); if(d.y>-gap){ mth=smoothstep(0.,.1,-d.y)*smoothstep(0.,.1,d.y+gap); return u; } float sh=mix(gap,g*smoothstep(2.4,.3,x),smoothstep(0.,-.9,d.y))*smoothstep(-3.6,-1.3,d.y); d.y+=sh; return uMouth.xy+d*uMouth.z/vec2(uFace.x,1.); }
#endif
vec3 bumpN(vec3 N, vec3 m, vec2 uv){ vec3 a=dFdx(vP), b=dFdy(vP); vec2 c=dFdx(uv), d=dFdy(uv); vec3 q=cross(b,N), r=cross(N,a), T=q*c.x+r*d.x, B=q*c.y+r*d.y; float s=dot(T,T)+dot(B,B); if(s<1e-20) return N; float k=inversesqrt(max(dot(T,T),dot(B,B))+1e-20); return normalize(T*k*m.x+B*k*m.y+N*m.z); }
vec3 tone(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); v=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v; return clamp(v,0.,1.); }
void fin(vec3 c, float a){ if(uXR>.5) c=pow(tone(c*uExp),vec3(1./2.2)); gl_FragColor=vec4(c,a); }
vec3 envAt(vec3 r, float ro){ float l=sqrt(ro)*5.5; vec3 a=textureLod(tEnvA,r,l).rgb; if(uEnvMix<.999){ vec3 b=textureLod(tEnvB,r,l).rgb; a=mix(b,a,uEnvMix);} return a*uEnvK; }
#ifdef GLASS
vec3 roomCol(vec2 p, vec3 T, vec3 N, vec3 V, float rnd, out float curtain){
  vec3 d=vec3(dot(V,T),V.y,dot(V,N)); float bay=floor(p.x/3.); float id=rnd*57.+floor(vP.y/2.8)*7.1+bay; vec3 o=vec3(mod(p.x,3.),p.y,0.); vec3 q=1./(abs(d)+1e-5)*sign(d+1e-6);
  float dep=2.6+h11(id+4.)*1.4; float tx=((d.x>0.?3.:0.)-o.x)*q.x, ty=((d.y>0.?2.7:0.)-o.y)*q.y, tz=(-dep-o.z)*q.z; float t=min(tx,min(ty,tz)); vec3 h=o+d*t;
  float lit=step(h11(id+9.),.62)*uPow; vec3 L=h11(id+2.)<.45?vec3(.86,1.,.84):h11(id+2.)<.75?vec3(1.,.72,.42):vec3(.85,.95,1.); if(h11(id+2.)>.95) L=vec3(1.,.3,.25);
  vec3 wall=mix(vec3(.45,.5,.42),vec3(.55,.42,.3),h11(id+3.)); vec3 c=wall; if(t==ty) c=d.y>0.?vec3(.5):vec3(.2,.17,.14); else c*=.75+.4*texture2D(tNoise,h.xy*.21+id).r;
  vec2 g=t==tx?h.zy:h.xy; if(t!=ty){ float b=h11(floor(g.x/.62)+id*3.); float top=.7+b*1.3; if(h.y<top&&b>.25){ c=mix(vec3(.12,.08,.05),vec3(.38,.3,.24),h11(floor(g.x/.62)*3.+id)); c*=.6+.5*step(.06,fract(h.y/.4)); } if(h11(id+floor(g.x*1.6)*5.)>.8&&h.y>1.4&&h.y<1.95) c=vec3(.6,.25,.15); }
  vec3 lp=vec3(1.5,2.5,-dep*.5); float a=.55/(.35+dot(h-lp,h-lp)); vec3 r=c*L*(a*1.5+.18)*lit*1.5; float tb=smoothstep(.09,.0,abs(h.z-lp.z))*step(abs(h.x-1.5),.6)*step(2.65,h.y); r+=L*tb*5.*lit; r+=c*.035*uDay;
  curtain=step(.62,h11(id+6.)); if(curtain>.5){ float f=.7+.3*sin(p.x*46.+sin(p.y*3.)); vec3 cc=mix(vec3(.6,.5,.38),vec3(.35,.5,.45),h11(id+7.))*f; float ex=h11(id+8.)*1.; if(mod(p.x,3.)>.3+ex) r=mix(r,cc*(L*lit*.42+.08*uDay),.93);} return r; }
#endif
void main(){
  vec3 N=normalize(vN), V=normalize(vP-cameraPosition); float dist=length(vP-cameraPosition);
#ifdef TWO
  if(!gl_FrontFacing) N=-N;
#endif
  vec3 G=N; vec4 al=vC; float ro=uMat.y, me=uMat.z, ao=1.; 
#if defined(EMIT) || defined(SIGNE)
  { float id=vH.y, on=id<-.5?1.:uPow; if(id>999.){ on=uFlS[int(id-999.5)]; } else if(id>=0.){ float f=h11(id+3.); if(f<.14){ float t=floor(uTime*13.+id*7.); on*=h11(t+id)<.12+.5*step(.7,h11(floor(uTime*.35)+id*9.))?.25:1.; } else on*=.97+.03*sin(uTime*314.+id);} 
#ifdef SIGNE
  vec4 s=texture2D(map,vUv); vec3 c=pow(s.rgb,vec3(2.2)); c=mix(vec3(.02),c,s.a)*mix(.03,1.,on)*vH.x*(.75+.5*texture2D(tNoise,vUv*3.).r); fin(c,1.); return;
#else
  fin(al.rgb*vH.x*mix(.015,1.,on),1.); return;
#endif
  }
#endif
#ifdef GLASS
  { vec3 T=normalize(cross(vec3(0.,1.,0.),N)); float cur; vec4 n=texture2D(tNoise,vP.xy*.35+vP.zy*.35); vec3 r=roomCol(vUv,T,N,V,vH.x,cur); float fr=.04+.7*pow(1.-max(0.,-dot(V,N)),5.); vec3 R=reflect(V,N); vec3 vi=dq(texture(tVA,volUV(vP+N*.5)).rgb)*uDay+dq(texture(tVB,volUV(vP+N*.5)).rgb)*uPow; vec3 sk=vi*(R.y>0.?1.1:.35); float dirt=.16+.5*smoothstep(.45,.75,n.r); vec3 c=r*(1.-fr)*(1.-dirt*.6)+sk*fr+vi*dirt*.13; vec3 tl; vec3 tt=torchLight(vP,tl); c+=tt*max(0.,dot(N,tl))*.05; fin(c,1.); return; }
#endif
#ifdef MAPPED
  vec2 uv=vUv; vec4 d=texture2D(map,uv);
  #ifdef CUT
  if(d.a<.45) discard;
  #endif
  vec3 b=pow(d.rgb,vec3(2.2));
  #ifdef DESAT
  b=mix(vec3(lum(b))*1.9,b,.3);
  #endif
  vec3 arm=texture2D(tArm,uv).rgb; vec3 nm=texture2D(tNor,uv).xyz*2.-1.; nm.xy*=uMat.w;
  #ifdef GLB
  nm.y=-nm.y;
  #endif
  ao=arm.r; ro=clamp(arm.g*uMat.y,.05,1.); me=arm.b*uMat.z; al.rgb*=b; N=bumpN(N,normalize(nm),uv);
#endif
#ifdef SIGN
  { vec4 s=texture2D(map,vUv); if(s.a<.25) discard; al.rgb*=pow(s.rgb,vec3(2.2)); ro=.62; }
#endif
  // ---- weathering, in world space
  float gr=uMat.x; vec3 wP=vP; vec2 wu=abs(G.y)>.6?wP.xz:vec2(abs(G.x)>.5?wP.z:wP.x,wP.y);
#ifndef RELIEF
  if(gr>0.01){ vec4 n1=texture2D(tNoise,wu*.13), n2=texture2D(tNoise,wu*.61+.3); 
    #ifndef GLB
    float wall=1.-abs(G.y); float st=texture2D(tNoise,vec2(wu.x*.55,wu.y*.09)).g; float low=smoothstep(1.05,0.,vH.x+n1.r*.7-.25)*wall, top=smoothstep(1.5,0.,vH.y+n2.r*.5-.1)*wall;
    float str=smoothstep(.42,.8,st)*(.35+.65*top)*wall; float bl=smoothstep(.5,.85,n1.r*.65+n2.r*.45);
    float k=gr*clamp(low*.62+str*.62+bl*.2+top*.18*n2.r,0.,.92); al.rgb*=mix(vec3(1.),vec3(.2,.165,.12),k*.8); al.rgb*=.9+.36*n1.r; al.rgb*=mix(vec3(1.),vec3(.86,.93,.78),gr*smoothstep(.55,.8,n1.b*.3+n2.r*.6)*low); ro=mix(ro,.85,k*.5); 
    #else
    al.rgb*=mix(1.,.62+.5*n2.r,gr); al.rgb*=mix(vec3(1.),vec3(.55,.47,.36),gr*.55*smoothstep(.45,.8,n1.r)); 
    #endif
  }
#endif
  // ---- standing water
  float wet=0.;
#ifdef WET
  if(G.y>.9){ float q=texture2D(tNoise,vP.xz*.17+.37).r*.7+texture2D(tNoise,vP.xz*.53).r*.3; float damp=smoothstep(.34,.56,q)*uWet; wet=smoothstep(.50,.565,q)*uWet; al.rgb*=mix(1.,.42,damp); ro=mix(ro,.32,damp); ro=mix(ro,.035,wet); vec3 rp=vec3(0.,1.,0.); float t=uTime; vec2 rr=vec2(texture2D(tNoise,vP.xz*.9+t*.013).r-.5,texture2D(tNoise,vP.xz*.9-t*.011+.5).r-.5); vec2 rq=vec2(0.); for(int i=0;i<6;i++) if(uDr[i].z>0.){ vec2 dv=vP.xz-uDr[i].xy; float dl=length(dv), a=uDr[i].z, w=dl-a*.42; rq+=dv/(dl+.01)*sin(w*62.)*exp(-w*w*190.)*exp(-a*2.2)*.5; } N=normalize(mix(N,vec3(rr.x*.05+rq.x,1.,rr.y*.05+rq.y),max(wet,damp*.5))); }
#endif
  al.rgb=clamp(al.rgb,0.,.9);
#ifdef RELIEF
  { float dk=1., mth=0.; vec2 fu=faceUv(vUv,dk,mth); vec4 s=textureGrad(map,fu,dFdx(vUv),dFdy(vUv)); if(s.a<.5) discard; al.rgb=pow(s.rgb,vec3(2.2))*uTint*dk; al.rgb=mix(al.rgb,vec3(.035,.008,.007),mth*.95); vec3 r=texture2D(tRel,fu).xyz*2.-1.; vec3 T=normalize(cross(vec3(0.,1.,0.),G)); N=normalize(T*r.x*1.2+vec3(0.,1.,0.)*r.y*1.2+G*max(r.z,.25)); ro=.75; me=0.; }
#endif
#ifdef CLOTH
  { vec4 s=texture2D(map,vUv); if(s.a<.5) discard; al.rgb*=pow(s.rgb,vec3(2.2)); vec3 nm=texture2D(tNor,vUv).xyz*2.-1.; nm.xy*=1.15; N=bumpN(N,normalize(nm),vUv); float wv=texture2D(tNoise,vUv*37.).b; al.rgb*=.9+.2*wv; ro=.95; }
#endif
  // ---- irradiance
  vec3 D=texture(tVD,volUV(vP+G*.3)).xyz*2.-1.; float m=length(D); vec3 dn=D/max(m,1e-3); vec3 E, EA, EB;
#ifdef LM
  EA=dq(texture2D(tLA,vL).rgb); EB=dq(texture2D(tLB,vL).rgb); E=EA*uDay+EB*uPow; E*=clamp(mix(1.,max(0.,dot(N,dn)+.25)/max(dot(G,dn)+.25,.3),min(1.,m*.9)),.38,2.2);
#elif defined(SKYLIT)
  E=mix(vec3(.12,.07,.045),vec3(.5,.55,.8)*uDay,N.y*.5+.5)+vec3(1.,.55,.4)*uDay*.35*max(0.,dot(N,normalize(vec3(-.7,.2,.6))));
#else
  vec3 vu=volUV(vP+G*.22); EA=dq(texture(tVA,vu).rgb); EB=dq(texture(tVB,vu).rgb); E=EA*uDay+EB*uPow; E*=max(.12,1.+1.25*dot(N,D));
#endif
  float e0=lum(E); vec3 F0=mix(vec3(.04),al.rgb,me), dif=al.rgb*(1.-me); float nv=max(1e-3,-dot(N,V)); vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
  vec3 c=dif*E*ao;
#ifdef CLOTH
  c+=dif*E*.2;
#endif
  // sharp highlight from the dominant light direction
  vec3 H=normalize(dn-V); float a2=ro*ro*ro*ro+1e-4, nh=max(0.,dot(N,H)), dd=nh*nh*(a2-1.)+1.; c+=F*E*m*min(a2/(dd*dd),60.)*.28*max(0.,dot(N,dn));
#ifndef SKYLIT
  vec3 R=reflect(V,N); vec3 ev=envAt(R,ro); float oc=clamp(e0*3.5+.08,0.,1.)*mix(ao,1.,.3); 
  #ifdef WET
  if(uMirOn>.5&&G.y>.9&&vP.y<.05){ vec2 su=gl_FragCoord.xy/uMirRes; su.x=1.-su.x; float lod=ro*9.*clamp(1.2-dist*.02,.6,1.2); vec3 mr=textureLod(tMir,su+vec2(-N.x,N.z)*.55/(1.+dist*.25),lod).rgb; ev=mix(mr,ev,smoothstep(.5,.75,ro)); oc=1.; }
  #endif
  c+=ev*F*oc;
#endif
#ifndef SKYLIT
  for(int i=0;i<2;i++) if(uFlC[i].g>.002){ float in1=flIn(i,vP+G*.05); if(in1>0.){ float r2; vec3 l=flDir(i,vP,r2); vec3 h2=normalize(l-V); float q=max(0.,dot(N,h2)); q=q*q*(a2-1.)+1.; c+=uFlC[i]*in1*((dif*ao+F*min(a2/(q*q),40.)*.16)*max(0.,dot(N,l))/(r2+.08)+dif*ao*.16/(1.+r2*.35)); } }
#endif
  { vec3 tl; vec3 tt=torchLight(vP,tl); float nl=max(0.,dot(N,tl)); if(nl>0.){ vec3 h2=normalize(tl-V); float k=max(0.,dot(N,h2)), q=k*k*(a2-1.)+1.; c+=tt*nl*(dif*.85*ao+F*min(a2/(q*q),40.)*.22); } }
#ifndef SKYLIT
  if(uTvC.g>.002){ vec3 l=uTvP-vP; float r2=dot(l,l); if(r2<30.){ l*=inversesqrt(r2+1e-4); float k=max(0.,dot(N,l))*smoothstep(-.15,.7,dot(-l,uTvN))/(r2+.12); vec3 h2=normalize(l-V); float q=max(0.,dot(N,h2)); q=q*q*(a2-1.)+1.; c+=uTvC*k*(dif*ao+F*min(a2/(q*q),30.)*.2); } }
#endif
#ifdef CITY
  { vec2 q=vec2(abs(G.x)>.5?vP.z:vP.x,vP.y); vec2 cell=floor(q/vec2(3.2,3.)); vec2 f=fract(q/vec2(3.2,3.)); float r=h11(cell.x*3.7+cell.y*17.3+vC.a*91.); float w=step(.18,f.x)*step(f.x,.82)*step(.28,f.y)*step(f.y,.78); if(abs(G.y)<.5){ vec3 wc=r<.18?vec3(1.,.72,.42):r<.4?vec3(.85,1.,.86):vec3(1.,.85,.62); c=mix(c,vec3(.02)+wc*step(r,.55-uDay*.2)*.9*(.4+h11(r*77.)),w*.9); } }
#endif
#ifdef SKYLIT
  c=mix(c,mix(vec3(.075,.06,.07),vec3(.42,.36,.47),uDay),1.-exp(-dist*uFogK));
#else
  if(uXR>.5) c=mix(c,(dq(texture(tVA,volUV(vP)).rgb)*uDay+dq(texture(tVB,volUV(vP)).rgb)*uPow)*.4,1.-exp(-dist*.012));
#endif
  fin(c,1.);
}`;
export const SKYF = `varying vec3 vD; uniform sampler2D map; uniform float uDay,uXR,uExp,uTime;
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
void main(){ vec3 d=normalize(vD); vec2 u=vec2(atan(d.z,d.x)/6.2831853+.5,1.-clamp(acos(clamp(d.y,-1.,1.))/3.14159265*(1024./544.),0.,1.)); vec3 c=textureLod(map,u,0.).rgb; c=c*c*4.; vec3 ng=mix(vec3(.10,.06,.045),vec3(.006,.009,.02),smoothstep(-.02,.45,d.y)); vec2 s=floor(u*vec2(900.,300.)); float st=step(.9975,h2(s))*smoothstep(.1,.5,d.y); c=c*uDay+(ng+st*.12)*(1.-uDay); if(uXR>.5){ c*=uExp; c=pow(c/(c+.6)*1.1,vec3(1./2.2)); } gl_FragColor=vec4(c,1.); }`;
export const SKYV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
export const FSV = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// volumetric haze: marches the baked light volume so tubes, windows and the torch glow in the air
export const FOGF = COMMON + `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uIPV; uniform float uDens, uFrame;
void main(){ float z=texture2D(tDepth,vUv).r; vec4 w=uIPV*vec4(vec3(vUv,z)*2.-1.,1.); vec3 p=w.xyz/w.w, d=p-uEye; float L=length(d); d/=L; float T=min(L,22.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*5.588238,vec2(.06711056,.00583715)))); vec3 s=vec3(0.); const int N=14; float tr=1.;
 for(int i=0;i<N;i++){ float a=(float(i)+j)/float(N); float t=T*a*a, dt=T*2.*a/float(N); vec3 q=uEye+d*t; vec3 u=volUV(q); float n=texture2D(tNoise,q.xz*.11+vec2(uTime*.012,q.y*.13)).r*1.3+.35; float k=uDens*n; vec3 l=dq(texture(tVA,u).rgb)*uDay+dq(texture(tVB,u).rgb)*uPow*1.15; vec3 tl; l+=torchLight(q,tl)*.22+flLight(q)*.5; s+=tr*l*k*dt; tr*=exp(-k*dt); }
 gl_FragColor=vec4(s,exp(-uDens*min(L,24.)*.8)); }`;
export const DOWNF = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 S(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.)); return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c; } void main(){ gl_FragColor=vec4((S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.25,1.); }`;
export const UPF = `varying vec2 vUv; uniform sampler2D t, t2; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+vec2(px.x,0.)).rgb+texture2D(t,vUv-vec2(px.x,0.)).rgb+texture2D(t,vUv+vec2(0.,px.y)).rgb+texture2D(t,vUv-vec2(0.,px.y)).rgb)*2.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor=vec4(texture2D(t2,vUv).rgb+c/16.*k,1.); }`;
export const FINALF = `varying vec2 vUv; uniform sampler2D tC, tF, tB; uniform vec2 px; uniform float uExp, uTime, uFade, uBloom; uniform vec3 uFadeC;
vec3 aces(vec3 v){ v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); v=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v; return clamp(v,0.,1.); }
float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.006; vec3 c=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
 vec4 f=vec4(0.); for(int i=0;i<4;i++) for(int j=0;j<4;j++) f+=texture2D(tF,vUv+(vec2(float(i),float(j))-1.5)*px*2.); f/=16.; c=c*f.a+f.rgb; c+=texture2D(tB,vUv).rgb*uBloom; c*=uExp*(1.-r2*.75); c=aces(c); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.08); c=mix(c,c*vec3(.93,1.02,1.0)+vec3(.0,.004,.006),1.-smoothstep(.0,.5,l)); c=pow(c,vec3(1./2.2)); c+=(n(vUv*913.+fract(uTime))-.5)*(.045*(1.-l*.6)); c=mix(c,uFadeC,uFade); gl_FragColor=vec4(c,1.); }`;
export const PARTV = COMMON + `attribute vec4 seed; uniform vec3 uBox0,uBox1; uniform float uPx, uKind; varying vec4 vC; varying vec2 vS;
void main(){ vec3 p; float a=1.; vec3 s=seed.xyz; if(uKind<.5){ p=uEye+mod(s*6.+vec3(sin(uTime*.05+s.y*9.)*.5+uTime*.02,-uTime*.015,uTime*.012)-uEye,vec3(6.))-3.; a=.35; } else if(uKind<1.5){ float t=fract(uTime*(.35+s.y*.3)+s.x*7.); p=position; p.y=max(.02,position.y-t*t*4.5); a=.6; } else { float t=fract(uTime*(.12+s.y*.08)+s.x); p=position+vec3((s.x-.5)*.5+sin(t*4.+s.z*9.)*.15*t,t*1.5,(s.z-.5)*.5); a=.05*sin(t*3.14); }
 vec3 l=dq(texture(tVA,volUV(p)).rgb)*uDay+dq(texture(tVB,volUV(p)).rgb)*uPow; vec3 tl; l+=torchLight(p,tl)*.6; vC=vec4(l,a); vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float sz=uKind<.5?.0035:uKind<1.5?.011:.9; gl_PointSize=clamp(uPx*sz/-v.z,uKind<1.5?1.:2.,400.); if(uKind<.5) vC.a*=smoothstep(.2,.8,-v.z)*smoothstep(4.,1.5,-v.z); if(uKind>1.5) vC.a*=smoothstep(.4,1.5,-v.z); vS=vec2(uKind,0.); }`;
export const PARTF = `precision highp float; varying vec4 vC; varying vec2 vS; uniform float uXR,uExp; void main(){ vec2 q=gl_PointCoord*2.-1.; if(vS.x>.5&&vS.x<1.5) q.x*=3.5; float a=smoothstep(1.,0.,dot(q,q)); vec3 c=vC.rgb; if(uXR>.5) c=pow(clamp(c*uExp*.6,0.,1.),vec3(.45)); gl_FragColor=vec4(c,a*vC.a); }`;
