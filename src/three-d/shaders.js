import { BLOCKS, CELL, ROAD, SIZE } from '../config.js';
const f = (n) => Number(n).toFixed(1), HALF = ((BLOCKS - 1) / 2) * CELL;
export const MAX_LIGHTS = 16;

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),u=fract(p); u=u*u*(3.-2.*u); return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
float fbm(vec2 p){ return noise(p)*.55+noise(p*2.3+7.)*.3+noise(p*5.1+3.)*.15; }`;

// Every solid thing is an instance of a few small meshes: position, size, turn, colour, material and seed.
const PLACE = `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 iP; layout(location=3) in vec3 iS;
layout(location=4) in vec2 iR; layout(location=5) in vec3 iC; layout(location=6) in vec2 iM;
vec3 turn(vec3 v){ return vec3(v.x*iR.x-v.z*iR.y, v.y, v.x*iR.y+v.z*iR.x); }`;

export const solidVS = `#version 300 es
precision highp float;${PLACE}
uniform mat4 uView, uShadowMat; out vec3 vW, vN, vL, vS, vC, vO; out vec4 vSh; flat out vec2 vM;
void main(){ vW=iP+turn(p*iS); vN=turn(normalize(n/iS)); vL=p; vS=iS; vC=iC; vM=iM; vO=n; vSh=uShadowMat*vec4(vW+vN*1.5,1.); gl_Position=uView*vec4(vW,1.); }`;
export const shadowVS = `#version 300 es
precision highp float;${PLACE}
uniform mat4 uView; void main(){ gl_Position=uView*vec4(iP+turn(p*iS),1.); }`;
export const shadowFS = `#version 300 es
precision mediump float; void main(){}`;

export const solidFS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW, vN, vL, vS, vC, vO; in vec4 vSh; flat in vec2 vM; out vec4 o;
uniform vec3 uCam, uSun, uSunCol, uSky, uEarth, uHole; uniform float uNight, uWet, uTime, uHoleZ; uniform int uN;
uniform vec4 uLP[${MAX_LIGHTS}], uLD[${MAX_LIGHTS}]; uniform vec3 uLC[${MAX_LIGHTS}]; uniform sampler2DShadow uShadow; uniform sampler2D uSigns, uNoise;
${NOISE.replace(/float noise[^\n]*/, 'float noise(vec2 p){ vec2 i=floor(p),u=fract(p); u=u*u*(3.-2.*u); return texture(uNoise,(i+u+.5)/256.).r; } // a small random picture is much faster than arithmetic')}
float shade(){ vec3 s=vSh.xyz*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.) return 1.; float a=0.; vec2 px=1./vec2(textureSize(uShadow,0));
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) a+=texture(uShadow,vec3(s.xy+vec2(i,j)*px*1.2,s.z-.0012)); return a/9.; }
vec3 zoneRoad(vec2 w){ float a=fbm(w*.02); vec3 town=vec3(.075,.08,.095);
  bool W=w.x<${f(HALF)}, E=w.x>${f(HALF + ROAD)}, N=w.y<${f(HALF)}, S=w.y>${f(HALF + ROAD)};
  if(N&&W) return mix(vec3(.13,.085,.065),vec3(.3,.17,.1),smoothstep(.45,.8,a));
  if(N&&E) return mix(vec3(.08,.09,.1),vec3(.42,.34,.2),smoothstep(.6,.9,a)*.6);
  if(S&&W) return mix(vec3(.12,.13,.16),vec3(.46,.52,.62),smoothstep(.4,.75,a)*.75);
  if(S&&E) return mix(vec3(.055,.062,.06),vec3(.05,.085,.035),smoothstep(.55,.85,a));
  return town; }
void main(){
  int m=int(vM.x+.5); vec3 N=normalize(vN), alb=vC, glow=vec3(0), V=normalize(uCam-vW); float rough=.9, spec=.04, wrap=0.;
  // Buildings between the camera and the player fade out in a dotted circle.
  if(vW.y>16. && vW.z>uHoleZ && uHole.z>0.){ float d=length(gl_FragCoord.xy-uHole.xy)/uHole.z; if(d<1. && hash(gl_FragCoord.xy)>smoothstep(.55,1.,d)*.9+.1) discard; }
  if(m==1){ // house wall or flat roof
    if(abs(vO.y)<.5){ float u=(abs(vO.x)>.5?vL.z*vS.z:vL.x*vS.x)+200., y=vW.y; float side=abs(vO.x)>.5?vO.x+2.:vO.z+6.;
      alb*=.82+.18*noise(vec2(u,y)*.6)+.05*step(.86,fract(y/4.)); alb*=.7+.3*smoothstep(2.,24.,y);
      vec2 cell=floor(vec2(u/15.,(y-19.)/17.)), q=vec2(fract(u/15.),fract((y-19.)/17.)); float h=hash(cell+vM.y*7.+side*3.);
      if(y>19.&&y<vS.y-3.){ float in1=step(.22,q.x)*step(q.x,.78)*step(.2,q.y)*step(q.y,.78), fr=step(.15,q.x)*step(q.x,.85)*step(.12,q.y)*step(q.y,.86);
        alb=mix(alb,alb*1.35+.05,fr); if(in1>.5){ alb=vec3(.03,.045,.07); rough=.12; spec=.5; float on=step(h,mix(.1,.62,uNight)); float curtain=.55+.45*noise(vec2(u*.9,h*40.));
          glow=mix(vec3(1.,.62,.26),h<.12?vec3(.45,.75,1.):vec3(1.,.74,.42),step(.3,h))*on*curtain*(.25+1.15*uNight)*(1.-.5*step(.46,abs(q.x-.5)*.0+abs(fract(q.y*2.)-.5))); } }
      else if(y<15.&&y>2.){ float s=fract(u/34.); if(s>.08&&s<.92&&y>3.5){ alb=vec3(.05); rough=.1; spec=.5; glow=mix(vec3(1.,.68,.3),vec3(.6,.9,1.),step(.7,hash(vec2(floor(u/34.),vM.y))))*(.15+1.3*uNight)*(.4+.6*noise(vec2(u*.35,y*.5))); } }
    } else alb=mix(alb,vec3(dot(alb,vec3(.33)))*vec3(1.04,1.,.94),.82)*(.6+.4*fbm(vW.xz*.12)); }
  else if(m==2){ rough=.18; spec=.6; }
  else if(m==3){ glow=vC*3.2; alb*=.2; }
  else if(m==4){ rough=.06; spec=.9; }
  else if(m==5){ float a=fbm(vW.xz*.22+vW.y*.3); alb*=.55+a*.9; N=normalize(N+.55*vec3(noise(vW.xy*.5)-.5,noise(vW.yz*.5)-.2,noise(vW.zx*.5)-.5)); wrap=.35; }
  else if(m==6){ float a=fbm(vW.xz*.06); alb*=mix(.62,1.18,smoothstep(-.4,.6,sin(vW.y*.42+a*5.)))*(.75+.5*fbm(vec2(vW.x+vW.z,vW.y*3.)*.12)); }
  else if(m==7){ float a=fbm(vW.xz*.07+vW.y*.05); alb*=.7+.6*a; float s=smoothstep(.32,.5,vL.y+a*.3-.12)*smoothstep(.05,.35,N.y); alb=mix(alb,vec3(.86,.92,1.),s); }
  else if(m==8){ // streets, and the land past the last street
    vec2 w=vW.xz; alb=zoneRoad(w)*(.72+.56*fbm(w*.35)); rough=.75;
    vec2 g=mod(w,${f(CELL)}); bool inside=w.x>0.&&w.y>0.&&w.x<${f(SIZE)}&&w.y<${f(SIZE)};
    float crack=smoothstep(.02,.0,abs(fbm(w*.045)-.5)); alb*=1.-.35*crack;
    if(inside){ float R=${f(ROAD)}; vec3 paint=vec3(0); float a=0.; float worn=.45+.55*smoothstep(.3,.6,fbm(w*.25+9.));
      vec2 c=g; for(int k=0;k<2;k++){ // both street directions
        if(c.x<R&&c.y>R){ float t=c.y-R; float L=${f(CELL - ROAD)};
          if(abs(c.x-R*.5)<1.6&&t>26.&&t<L-26.&&fract(t/26.)<.55){ a=worn; paint=vec3(.85,.6,.16); }
          if((t<18.&&t>4.||t>L-18.&&t<L-4.)&&fract(c.x/15.)<.52&&c.x>5.&&c.x<R-5.){ a=worn*.9; paint=vec3(.75); }
          if(c.x<2.5||c.x>R-2.5){ a=.5*worn; paint=vec3(.7,.68,.6); }
          float lane=abs(abs(c.x-R*.5)-R*.25); alb*=1.-.22*smoothstep(9.,0.,abs(lane-8.)); }
        c=c.yx; }
      alb=mix(alb,paint*.8,a); }
    else { bool W=w.x<${f(HALF)},E=w.x>${f(HALF + ROAD)},T=w.y<${f(HALF)},B=w.y>${f(HALF + ROAD)}; float a=fbm(w*.03);
      if(T&&W) alb=vec3(.42,.2,.1)*(.6+a*.8); else if(B&&W) alb=vec3(.7,.78,.9)*(.75+a*.4); else if(B&&E) alb=vec3(.05,.14,.05)*(.5+a);
      else if(T&&E){ float shore=smoothstep(0.,60.,max(-w.y,w.x-${f(SIZE)})+20.*a); alb=mix(vec3(.6,.48,.28),mix(vec3(.02,.3,.36),vec3(.01,.1,.2),smoothstep(0.,500.,max(-w.y,w.x-${f(SIZE)}))),shore);
        float foam=smoothstep(.75,1.,sin(max(-w.y,w.x-${f(SIZE)})*.07-uTime*1.3+a*6.)); alb+=foam*shore*.28; if(shore>.5){ rough=.12; spec=.6; N=normalize(vec3(noise(w*.08+uTime)-.5,2.2,noise(w*.08-uTime*.8)-.5)); } }
      else alb=vec3(.09,.1,.13)*(.6+a*.6); }
    if(uWet>0.){ float pud=smoothstep(.45,.62,fbm(w*.018+3.)); rough=mix(rough,mix(.42,.14,pud),uWet); spec=mix(spec,mix(.06,.3,pud),uWet); alb*=1.-.5*uWet;
      N=normalize(N+uWet*.05*vec3(noise(w*.6+uTime*5.)-.5,0,noise(w*.6-uTime*5.)-.5)); } }
  else if(m==9){ vec2 t=abs(fract(vW.xz/13.)-.5); alb*=(.75+.4*fbm(vW.xz*.2))*(1.-.28*step(.46,max(t.x,t.y))); vec2 e=abs(vL.xz)*vS.xz; float d=max(e.x,e.y)-(vS.x*.5-14.); alb*=.62+.38*smoothstep(-4.,8.,d); if(d>10.&&N.y>.5) alb*=1.25; rough=mix(.85,.45,uWet); spec=mix(.04,.1,uWet); }
  else if(m==10){ alb*=.55+.9*fbm(vW.xz*.16)*(.7+.6*noise(vW.xz*1.1)); }
  else if(m==11){ rough=.05; spec=.7; N=normalize(vec3(noise(vW.xz*.12+uTime*.7)-.5,3.,noise(vW.xz*.12-uTime*.6)-.5)); }
  else if(m==12){ alb=vec3(.03); if(vO.z>.5){ vec3 t=texture(uSigns,vec2(vL.x+.5,(floor(vM.y+.5)+1.-vL.y)/8.)).rgb; glow=t*(.7+1.9*uNight)*(fract(vM.y*7.7)>.97&&sin(uTime*31.)>.6?.3:1.); } }
  else if(m==13){ glow=vC*(.15+7.*uNight); }

  float ndl=max(dot(N,uSun),0.); ndl=mix(ndl,ndl*.65+.35,wrap); float sh=ndl>0.?shade():0.;
  vec3 light=mix(uEarth,uSky,N.y*.5+.5)+uSunCol*ndl*sh, shine=vec3(0); vec3 H=normalize(uSun+V); float pw=exp2(1.+9.*(1.-rough));
  shine+=uSunCol*sh*pow(max(dot(N,H),0.),pw)*(pw*.06+.1);
  // Street lamps stand on every block corner, so the four nearest are known without a list.
  if(uNight>.02){ vec2 g=mod(vW.xz,${f(CELL)}), base=vW.xz-g; float A=${f(ROAD + 1)},B=${f(CELL - 1)}; vec2 lo=mix(vec2(-1.),vec2(A),step(A,g)), hi=mix(vec2(A),vec2(B),step(A,g));
    if(vW.x>-40.&&vW.z>-40.&&vW.x<${f(SIZE + 60)}&&vW.z<${f(SIZE + 60)}) for(int k=0;k<4;k++){ vec3 L=vec3((k&1)==0?lo.x:hi.x,46.,(k&2)==0?lo.y:hi.y)+vec3(base.x,0,base.y)-vW; float d2=dot(L,L); L/=sqrt(d2);
      float a=uNight*2900./(d2+900.)*smoothstep(-.35,.5,L.y); light+=vec3(1.,.62,.28)*a*max(dot(N,L),0.)*.95; shine+=vec3(1.,.62,.28)*a*pow(max(dot(N,normalize(L+V)),0.),pw)*(pw*.05); } }
  for(int i=0;i<uN;i++){ vec3 L=uLP[i].xyz-vW; float r=uLP[i].w, d=length(L); if(d>r) continue; L/=d; float a=1.-d/r; a*=a; if(uLD[i].w>-1.) a*=smoothstep(uLD[i].w,uLD[i].w+.16,dot(-L,uLD[i].xyz));
    light+=uLC[i]*a*(max(dot(N,L),0.)*.85+.15); shine+=uLC[i]*a*pow(max(dot(N,normalize(L+V)),0.),pw)*(pw*.03+.1); }
  float fr=spec+(1.-spec)*pow(1.-max(dot(N,V),0.),5.)*(1.-rough); vec3 R=reflect(-V,N); vec3 sky=uSky*(.7+R.y*.55)+uSunCol*.12*smoothstep(.0,.8,dot(R,uSun));
  vec3 col=alb*light*(1.-fr*.6)+sky*fr+shine*spec*1.6+glow;
  float far=length(vW.xz-uCam.xz); col=mix(col,uSky*1.1+uSunCol*.05,smoothstep(1100.,2600.,far)*.7);
  o=vec4(col,1.); }`;

// Fire, smoke, sparks, marks and light beams.
export const spriteVS = `#version 300 es
precision highp float; layout(location=0) in vec2 q; layout(location=1) in vec3 iP; layout(location=2) in vec3 iZ; layout(location=3) in vec4 iC; layout(location=4) in float iK;
uniform mat4 uView; uniform vec3 uRight, uUp; out vec2 vQ; out vec4 vC; flat out float vK; out vec2 vR;
void main(){ float c=cos(iZ.z),s=sin(iZ.z); vec2 a=q*iZ.xy; vec3 w; if(iK>1.5&&iK<3.5) w=iP+vec3(a.x*c-a.y*s,0.,a.x*s+a.y*c); else if(iK>3.5&&iK<4.5) w=iP+uRight*a.x+vec3(0.,a.y+iZ.y,0.); else { vec2 r=vec2(a.x*c-a.y*s,a.x*s+a.y*c); w=iP+uRight*r.x+uUp*r.y; }
  vQ=q; vC=iC; vK=iK; vR=iP.xz; gl_Position=uView*vec4(w,1.); }`;
export const spriteFS = `#version 300 es
precision highp float; in vec2 vQ; in vec4 vC; flat in float vK; in vec2 vR; out vec4 o; ${NOISE}
void main(){ float r=length(vQ), a, add=0.;
  if(vK<.5){ a=pow(max(1.-r,0.),2.)*(.55+.9*noise(vQ*2.5+vR)); add=1.; }
  else if(vK<1.5){ a=smoothstep(1.,.2,r+.55*fbm(vQ*2.2+vR)-.2); }
  else if(vK<2.5){ a=smoothstep(1.,.35,max(abs(vQ.x),abs(vQ.y))); }
  else if(vK<3.5){ a=smoothstep(.78,.94,r)*smoothstep(1.,.95,r)+.03*step(r,.9); add=1.; }
  else if(vK<4.5){ a=(1.-abs(vQ.x))*(1.-abs(vQ.x))*pow(.5-.5*vQ.y,1.6); add=1.; }
  else { a=smoothstep(1.,.35,r); }
  a*=vC.a; if(a<.003) discard; o=vec4(vC.rgb*a,a*(1.-add)); }`;

export const screenVS = `#version 300 es
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`;
export const blurFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut;
void main(){ vec3 c=vec3(0); float w[5]=float[](.227,.194,.121,.054,.016); for(int i=-4;i<=4;i++){ vec3 t=min(texture(uTex,uv+uStep*float(i)).rgb,vec3(12.)); float l=max(t.r,max(t.g,t.b)); c+=t*(uCut>0.?max(l-uCut,0.)/max(l,.001):1.)*w[abs(i)]; } o=vec4(c,1); }`;
export const finalFS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uTex, uB1, uB2; uniform float uTime, uExp;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); }
void main(){ vec3 c=texture(uTex,uv).rgb+texture(uB1,uv).rgb*.45+texture(uB2,uv).rgb*.6; c*=uExp;
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*c*(3.-2.*c),.35);
  c=mix(c*vec3(.95,.99,1.07),c*vec3(1.03,1.,.96),l); vec2 d=uv-.5; c*=1.-dot(d,d)*.62; c+=(h(uv+fract(uTime))-.5)*.022; o=vec4(c,1); }`;
