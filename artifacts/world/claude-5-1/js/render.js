'use strict';
// 画面：WebGL2，自己写的着色。颜色和天气每次都从 G.compose()（day.js）取，这里不自己编时间。
// 太阳一直在动，影子图分成十小份、每次画一份，画完一整张再换上去。
(function () {
  const { norm, cross, dot, clamp } = MX;
  const G = window.G;
  const { X0, Z0, NX, NZ } = G.grid;
  const CX = NX / 2, CZ = NZ / 2;        // 灯的分格：2 米一格，每格记住最多 16 盏照得到的灯

  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp usampler2D;
`;
  const COMMON = `
uniform vec3 uEye,uSun,uSunCol,uSol,uSolCol,uDusk,uHor,uZen;
uniform float uFog,uTime;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.0),s=max(dot(d,uSol),0.0);
  vec3 c=mix(uHor,uZen,1.0-exp(-h*3.4));
  return c+uSolCol*(pow(s,6.0)*0.07+pow(s,40.0)*0.12)+uDusk*s*s*exp(-h*4.5);
}
vec3 tone(vec3 c){
  c*=0.72;
  c=(c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  return pow(clamp(c,0.0,1.0),vec3(0.4545));
}
vec3 fogged(vec3 c,vec3 p){
  vec3 v=p-uEye; float d=length(v);
  v.y=max(v.y,0.0)+0.0001*d;
  return mix(c,skyBase(normalize(v)),1.0-exp(-pow(d*uFog,1.2)));
}
`;
  // 小随机数，和雨点落在水面上的圈
  const HASH = `
float h21(vec2 p){ p=fract(p*vec2(0.1031,0.1137)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
vec2 ripple(vec2 p){
  vec2 g=vec2(0.0);
  for(int i=0;i<2;i++){
    vec2 q=p*(i==0?2.6:3.9)+float(i)*7.3,id=floor(q),f=fract(q)-0.5;
    float k=uTime*(0.9+0.5*h21(id+float(i)*31.0))+h21(id+17.0)*7.0,t=fract(k),n=mod(floor(k),64.0)*3.1;
    f-=(vec2(h21(id+5.0+n),h21(id+11.0+n))-0.5)*0.4;
    float r=length(f),e=r-t*0.3;
    g+=f/max(r,0.01)*sin(e*42.0)*(1.0-smoothstep(0.0,0.07,abs(e)))*(1.0-t);
  }
  return g;
}
`;
  const SHADOW = `
uniform sampler2DShadow uShadow; uniform mat4 uLight; uniform float uTexel;
float shade(vec3 p,vec3 n){
  vec3 q=(uLight*vec4(p+n*0.09,1.0)).xyz*0.5+0.5;
  if(q.x<0.001||q.y<0.001||q.x>0.999||q.y>0.999||q.z>0.999) return 1.0;
  q.z-=0.00025;
  float t=uTexel;
  float s=texture(uShadow,q)*2.0;
  s+=texture(uShadow,q+vec3(t,t*0.4,0.0))+texture(uShadow,q+vec3(-t*0.4,t,0.0));
  s+=texture(uShadow,q+vec3(-t,-t*0.4,0.0))+texture(uShadow,q+vec3(t*0.4,-t,0.0));
  return s/6.0;
}
`;
  // 从天上往下看的高度图：头顶有屋顶的地方淋不到雨
  const TOP = `
uniform sampler2DShadow uTop;
vec3 topAt(vec3 p){ return vec3((p.xz-vec2(${X0}.0,${Z0}.0))/vec2(${NX}.0,${NZ}.0),(70.0-p.y-0.15)/80.0); }
float openAt(vec3 p){
  vec3 q=topAt(p);
  if(q.x<0.002||q.y<0.002||q.x>0.998||q.y>0.998) return 1.0;
  return textureLod(uTop,q,0.0);
}
float openSoft(vec3 p){
  vec3 q=topAt(p);
  if(q.x<0.002||q.y<0.002||q.x>0.998||q.y>0.998) return 1.0;
  float s=textureLod(uTop,q+vec3(0.0013,0.0005,0.0),0.0)+textureLod(uTop,q+vec3(-0.0013,-0.0005,0.0),0.0);
  s+=textureLod(uTop,q+vec3(-0.0005,0.0012,0.0),0.0)+textureLod(uTop,q+vec3(0.0005,-0.0012,0.0),0.0);
  return s*0.25;
}
`;
  // 灯：每盏灯是一行数据，亮多少随时改；像素只算自己格子里的几盏
  const LAMPS = `
uniform usampler2D uCells; uniform sampler2D uLamps; uniform float uAny;
const vec3 LCOL=vec3(1.0,0.60,0.29);
ivec2 lampCell(vec3 p){ return ivec2(floor((p.xz-vec2(${X0}.0,${Z0}.0))*0.5)); }
bool noCell(ivec2 c){ return uAny<0.5||c.x<0||c.y<0||c.x>=${CX}||c.y>=${CZ}; }
// n 用来算照亮，m 用来算湿地上的倒影
float lampLight(vec3 p,vec3 n,vec3 m,vec3 v,float soft,float gloss,out float sp){
  float e=0.0; sp=0.0;
  ivec2 c=lampCell(p);
  if(noCell(c)) return 0.0;
  for(int j=0;j<4;j++){
    uvec4 ids=texelFetch(uCells,ivec2(c.x*4+j,c.y),0);
    for(int k=0;k<4;k++){
      int id=int(ids[k]);
      if(id==0) return e;
      vec4 L=texelFetch(uLamps,ivec2(id-1,0),0);
      float R=floor(L.w*0.5),I=L.w-2.0*R;
      vec3 d=L.xyz-p; float q=dot(d,d),x=1.0-q/(R*R);
      if(x<=0.0||I<=0.0) continue;
      d*=inversesqrt(q+0.0001);
      float w=I*x*x;
      e+=w*4.5/(q+1.2)*clamp((dot(n,d)+soft)/(1.0+soft),0.0,1.0);
      if(gloss>0.0) sp+=w*pow(max(dot(m,normalize(d+v)),0.0),gloss);
    }
  }
  return e;
}
// 最近的那盏灯亮到几成：灯笼纸和窗纸跟着它亮
float lampNear(vec3 p){
  float b=1e9,l=0.0;
  ivec2 c=lampCell(p);
  if(noCell(c)) return 0.0;
  for(int j=0;j<4;j++){
    uvec4 ids=texelFetch(uCells,ivec2(c.x*4+j,c.y),0);
    for(int k=0;k<4;k++){
      int id=int(ids[k]);
      if(id==0) return l;
      vec4 L=texelFetch(uLamps,ivec2(id-1,0),0);
      vec3 d=L.xyz-p; float q=dot(d,d);
      if(q<b){ b=q; l=clamp((L.w-2.0*floor(L.w*0.5))*1.5,0.0,1.0); }
    }
  }
  return l;
}
`;
  const VS_MAIN = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC;
uniform mat4 uVP; uniform float uTime;
out vec3 vP; out vec3 vN; out vec3 vC; out float vS; flat out int vM;
void main(){
  vM=int(aC.a*255.0/20.0+0.5);
  vec3 p=aP;
  if(vM==5){
    float w=sin(uTime*1.7+p.x*0.6+p.z*0.45)+0.5*sin(uTime*3.1+p.x*1.7+p.y);
    p.xz+=vec2(0.07,0.045)*w*aN.w;
  }
  vP=p; vN=aN.xyz; vC=aC.rgb; vS=aN.w;
  gl_Position=uVP*vec4(p,1.0);
}`;
  const FS_MAIN = HEAD + COMMON + HASH + SHADOW + TOP + LAMPS + `
in vec3 vP; in vec3 vN; in vec3 vC; in float vS; flat in int vM;
uniform sampler2D uNoise; uniform vec3 uAmb,uGnd,uIn; uniform float uWet,uRain;
out vec4 o;
void main(){
  vec3 V=uEye-vP; float dist=max(length(V),0.001); V/=dist;
  vec3 N=normalize(vN);
  if(vM!=5&&vM!=8&&dot(N,V)<0.0) N=-N;
  vec3 alb=vC*vC;
  vec3 A=abs(N);
  vec2 q=A.y>0.6?vP.xz:vec2(vP.x+vP.z,vP.y);
  vec4 n1=texture(uNoise,q*0.05),n2=texture(uNoise,q*0.43),n3=texture(uNoise,vec2(q.x*0.45,q.y*0.035));
  float near=clamp(1.0-dist/55.0,0.0,1.0);
  vec3 amb=mix(uGnd,uAmb,N.y*0.5+0.5);
  float nl=dot(N,uSun);
  if(vM==6){                                   // 灯笼纸和窗纸：白天是纸，夜里自己发光
    float lit=lampNear(vP);
    float k=(0.7+2.0*vS)*(0.94+0.06*sin(uTime*5.0+vP.x*2.0+vP.z*3.0));
    vec3 paper=vS<0.5?vec3(0.60,0.54,0.43):alb*0.85+0.01;
    vec3 g=paper*(0.85+0.3*n2.r)*(amb+uSunCol*(max(nl,0.0)*0.6*shade(vP,N)+0.08));
    g+=alb*k*(0.85+0.3*n2.r)*lit;
    if(vS>0.5) g+=vec3(0.75,0.30,0.07)*pow(max(dot(N,V),0.0),2.0)*vS*lit;
    o=vec4(tone(fogged(g,vP)),1.0); return;
  }
  float wrap=0.0,pave=1.0;
  if(vM==1){
    alb*=0.84+0.28*n1.r;
    alb*=mix(1.0,0.86,smoothstep(0.52,0.8,n3.g));
    alb*=0.96+0.08*n2.b;
  }else if(vM==2){
    float side=A.x>A.z?vP.z:vP.x;
    float a=side*20.94395;
    float r=cos(a);
    alb*=mix(0.92,0.66+0.5*smoothstep(-0.7,0.8,r),clamp(1.0-dist/75.0,0.0,1.0));
    float row=fract(vP.y*5.2);
    alb*=mix(1.0,0.78+0.3*smoothstep(0.0,0.35,row),near);
    alb*=0.72+0.5*n1.g+0.2*(n2.r-0.5);
  }else if(vM==3){
    vec2 u=A.y>0.6?vP.xz:vec2(A.x>0.5?vP.z:vP.x,vP.y);
    u/=vec2(0.86,0.42);
    float row=floor(u.y); u.x+=row*0.37;
    vec2 id=vec2(floor(u.x),row),f=fract(u);
    float e=min(min(f.x,1.0-f.x)*2.0,min(f.y,1.0-f.y));
    alb*=0.82+0.3*h21(id+17.0);
    alb*=mix(0.93,0.58+0.42*smoothstep(0.015,0.09,e),near);
    alb*=0.76+0.45*n2.r;
    alb=mix(alb,alb*vec3(0.72,0.86,0.55),smoothstep(0.55,0.75,n1.g)*0.6);
  }else if(vM==4||vM==9){
    alb*=0.70+0.6*n3.r;
    alb*=0.9+0.2*n2.g;
  }else if(vM==5){
    wrap=1.0;
  }else if(vM==7){
    amb=uIn*(0.82+0.18*N.y);
    if(A.y>0.9) alb*=mix(1.0,0.72+0.28*smoothstep(0.02,0.08,abs(fract(vP.x*3.2)-0.5)),near)*(0.85+0.3*n2.r);
    else alb*=0.88+0.2*n1.r;
  }else if(vM==8){
    float gn=n2.r*0.6+n1.b*0.4;
    alb*=0.62+0.75*gn;
    alb*=0.88+0.24*texture(uNoise,vP.xz*1.9).b;
    float steep=1.0-smoothstep(0.70,0.88,N.y);
    alb=mix(alb,vec3(0.24,0.19,0.13)*(0.6+0.8*n2.g),steep*0.85);
    float pv=smoothstep(0.36,0.62,vS+(n2.g-0.5)*0.45);
    pave=pv;
    if(pv>0.0){
      vec2 u=vP.xz*vec2(1.05,1.75);
      float row=floor(u.y); u.x+=h21(vec2(row,3.0))*0.8+0.5*mod(row,2.0);
      vec2 id=vec2(floor(u.x),row),f=fract(u);
      float e=min(min(f.x,1.0-f.x)*1.6,min(f.y,1.0-f.y));
      vec3 st=vec3(0.44,0.40,0.34)*(0.74+0.42*h21(id));
      st*=mix(0.9,0.50+0.5*smoothstep(0.02,0.11,e),near);
      st*=0.72+0.5*n2.r;
      st=mix(st,st*vec3(0.75,0.9,0.55),smoothstep(0.55,0.8,n1.r)*0.5);
      alb=mix(alb,st,pv);
      amb*=0.95;
    }
  }

  // 湿：淋得到雨的地方颜色变深，平的地方有水光，低处积成水洼
  float pud=0.0,gl=0.0; vec3 Nr=N;
  if(uWet>0.002&&vM!=7){
    float up=smoothstep(0.35,0.8,N.y);
    float wet=uWet*(vM==5?0.55:openSoft(vP+N*0.15))*(0.3+0.7*up);
    float dk=(vM==8||vM==3)?0.55:(vM==1?0.25:0.38);
    alb*=1.0-dk*smoothstep(0.0,0.55,wet);
    if(vM!=5) gl=smoothstep(0.1,0.75,wet)*up*mix(0.45,1.0,pave);
    if(gl>0.01){
      if((vM==8||vM==3)&&N.y>0.9){
        float lv=n1.g*0.62+n2.r*0.22+n1.r*0.16,th=mix(0.90,0.56,wet);
        pud=smoothstep(th,th+0.07,lv)*smoothstep(0.955,0.99,N.y)*mix(0.5,1.0,pave);
        alb*=1.0-0.35*pud;
      }
      vec3 rp=vec3(0.0);
      if(uRain>0.01&&dist<18.0&&N.y>0.8) rp.xz=ripple(vP.xz)*uRain*(1.0-dist/18.0)*0.2;
      Nr=normalize(mix(N,vec3(0.0,1.0,0.0),pud)+vec3(n2.r-0.5,0.0,n2.g-0.5)*mix(0.16,0.015,pud)+rp);
    }
  }

  float s=0.0;
  if(nl>0.0||wrap>0.5) s=shade(vP,wrap>0.5?uSun*2.0:N);
  vec3 c;
  if(wrap>0.5){
    float w=clamp(nl*0.62+0.38,0.0,1.0);
    float through=pow(max(dot(-V,uSun),0.0),3.0)*0.55;
    c=alb*(uSunCol*(w+through)*(0.18+0.82*s)+amb*1.05);
  }else{
    c=alb*(uSunCol*max(nl,0.0)*s+amb);
  }
  float sp;
  float e=lampLight(vP,N,Nr,V,wrap>0.5?0.6:0.15,gl>0.02?mix(40.0,260.0,pud):0.0,sp);
  c+=alb*LCOL*e;
  if(gl>0.01){
    vec3 R=reflect(-V,Nr); R.y=abs(R.y)+0.02;
    float fr=0.03+0.97*pow(1.0-clamp(dot(Nr,V),0.0,1.0),5.0);
    c=mix(c,skyBase(normalize(R))*0.8,fr*mix(0.38*gl,0.92,pud));
    c+=uSunCol*pow(max(dot(Nr,normalize(uSun+V)),0.0),mix(70.0,500.0,pud))*s*gl*(0.12+fr)*(0.5+pud);
    c+=LCOL*sp*gl*(0.10+0.9*fr)*mix(0.55,1.6,pud);
  }
  o=vec4(tone(fogged(c,vP)),1.0);
}`;
  // 小人：每个点记着自己属于哪块骨头，着色和景物用同一套；没显出来的东西骨头全是 0，缩成一点看不见
  const BONES = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in vec4 aC;
uniform mat4 uVP; uniform mat4 uBone[${G.BONES || 30}];
`;
  const VS_FOLK = HEAD + BONES + `
out vec3 vP; out vec3 vN; out vec3 vC; out float vS; flat out int vM;
void main(){
  mat4 b=uBone[int(aN.w*127.0+0.5)];
  vP=(b*vec4(aP,1.0)).xyz; vN=mat3(b)*aN.xyz; vC=aC.rgb; vS=0.8; vM=int(aC.a*255.0/20.0+0.5);
  gl_Position=uVP*vec4(vP,1.0);
}`;
  const FS_FOLK = FS_MAIN.replace('uniform float uWet,uRain;', 'uniform float uWet,uRain,uInside;')
    .replace('vec3 amb=mix(uGnd,uAmb,N.y*0.5+0.5);', 'vec3 amb=mix(mix(uGnd,uAmb,N.y*0.5+0.5),uIn*(0.86+0.14*N.y),uInside);')
    .replace('float lit=lampNear(vP);', 'float lit=uAny;');
  // 小人的影子：把身子沿着光压到脚下的地面上；本来就晒不到的地方不加深
  const VS_CAST = HEAD + BONES + `
uniform vec4 uPlane; uniform vec3 uCast; out vec3 vP;
void main(){
  vec3 p=(uBone[int(aN.w*127.0+0.5)]*vec4(aP,1.0)).xyz;
  p-=uCast*(max(dot(uPlane.xyz,p)-uPlane.w,0.0)/max(dot(uPlane.xyz,uCast),0.25));
  vP=p; gl_Position=uVP*vec4(p,1.0);
}`;
  const FS_CAST = HEAD + SHADOW + `
in vec3 vP; uniform float uDark; out vec4 o;
void main(){ o=vec4(0.0,0.0,0.0,uDark*shade(vP,vec3(0.0,1.0,0.0))); }`;
  // 脚边一小圈暗：阴天和屋里也站得稳
  const VS_BLOB = HEAD + `
uniform mat4 uVP; uniform vec4 uPlane; uniform vec2 uAt; out vec2 vK;
void main(){
  int k=gl_VertexID;
  vK=vec2((k==1||k==2||k==4)?1.0:-1.0,(k==2||k==4||k==5)?1.0:-1.0);
  vec2 q=uAt+vK*0.46;
  gl_Position=uVP*vec4(q.x,(uPlane.w-dot(uPlane.xz,q))/uPlane.y,q.y,1.0);
}`;
  const FS_BLOB = HEAD + `
in vec2 vK; out vec4 o;
void main(){ float a=max(1.0-length(vK),0.0); o=vec4(0.0,0.0,0.0,0.62*a*(2.0-a)*0.8); }`;

  const VS_DEPTH = HEAD + 'layout(location=0) in vec3 aP; uniform mat4 uVP; void main(){ gl_Position=uVP*vec4(aP,1.0); }';
  const FS_DEPTH = HEAD + 'void main(){}';
  // 从天上往下的高度；树不算屋顶，灯笼也不算
  const VS_TOP = HEAD + `
layout(location=0) in vec3 aP; layout(location=2) in vec4 aC;
void main(){
  int m=int(aC.a*255.0/20.0+0.5);
  vec2 u=(aP.xz-vec2(${X0}.0,${Z0}.0))/vec2(${NX}.0,${NZ}.0);
  gl_Position=(m==5||m==6||m==9)?vec4(2.0,2.0,2.0,1.0):vec4(u*2.0-1.0,(70.0-aP.y)/80.0*2.0-1.0,1.0);
}`;

  // 整屏三角形：天空
  const VS_SKY = HEAD + `
uniform vec3 uR,uU,uF; out vec3 vD;
void main(){
  vec2 p=vec2(gl_VertexID==1?3.0:-1.0,gl_VertexID==2?3.0:-1.0);
  vD=uF+uR*p.x+uU*p.y; gl_Position=vec4(p,1.0,1.0);
}`;
  const FS_SKY = HEAD + COMMON + HASH + `
in vec3 vD; uniform sampler2D uNoise; uniform vec3 uMoon,uMoonCol,uLit,uDim,uCl; uniform float uStar,uSkyT; out vec4 o;
void main(){
  vec3 d=normalize(vD); vec3 c=skyBase(d);
  float s=max(dot(d,uSol),0.0),m=max(dot(d,uMoon),0.0),k=0.0;
  float spots=texture(uNoise,d.xy*3.1+d.z).r;
  if(d.y>0.0&&uStar>0.01){
    vec2 g=d.xz/(d.y+0.35)*46.0,id=floor(g),f=fract(g)-0.5;
    float h=h21(id);
    if(h>0.76){
      vec2 p=(vec2(h21(id+3.0),h21(id+9.0))-0.5)*0.7;
      float b=1.0-smoothstep(0.0,0.11,length(f-p));
      c+=vec3(0.85,0.92,1.1)*b*(0.15+4.0*(h-0.76))*uStar*smoothstep(0.02,0.25,d.y)*(0.75+0.25*sin(uTime*(1.0+h*3.0)+h*60.0));
    }
  }
  c+=uMoonCol*(smoothstep(0.99953,0.99968,m)*(0.75+0.5*spots)+pow(m,60.0)*0.09+pow(m,8.0)*0.025);
  if(d.y>0.0){
    vec2 u=d.xz/(d.y+0.16);
    float a=texture(uNoise,u*0.055+uSkyT*0.0004).r,b=texture(uNoise,u*vec2(0.16,0.21)-uSkyT*0.0007).g;
    float n=a*0.62+b*0.38;
    k=smoothstep(uCl.x,uCl.y,n)*smoothstep(0.02,0.22,d.y);
    vec3 cl=mix(uDim,uLit,clamp(0.30+0.65*s*s+0.12*m*m+0.5*(b-0.5),0.0,1.0));
    c=mix(c,cl,k*uCl.z);
  }
  c+=uSolCol*smoothstep(0.9994,0.9998,s)*4.0*(1.0-0.8*k);
  o=vec4(tone(c)+(h21(gl_FragCoord.xy)-0.5)/255.0,1.0);
}`;

  // 海：近密远疏的网格，跟着眼睛走
  const SEA_N = 28;
  const VS_SEA = HEAD + `
uniform mat4 uVP; uniform vec3 uEye; out vec3 vP;
float w(float t){ return t*t*t*3000.0+t*40.0; }
void main(){
  int cell=gl_VertexID/6,k=gl_VertexID%6;
  int cx=cell%${SEA_N},cy=cell/${SEA_N};
  int ax=(k==1||k==2||k==4)?1:0,ay=(k==2||k==4||k==5)?1:0;
  vec2 t=vec2(float(cx+ax),float(cy+ay))/${SEA_N}.0*2.0-1.0;
  vP=vec3(uEye.x+w(t.x),0.0,uEye.z+w(t.y));
  gl_Position=uVP*vec4(vP,1.0);
}`;
  const FS_SEA = HEAD + COMMON + HASH + SHADOW + LAMPS + `
in vec3 vP; uniform sampler2D uNoise; uniform float uDeep,uRain; out vec4 o;
void main(){
  vec3 V=uEye-vP; float dist=max(length(V),0.001); V/=dist;
  vec2 a=texture(uNoise,vP.xz*0.045+vec2(uTime*0.011,uTime*0.007)).rg-0.5;
  vec2 b=texture(uNoise,vP.zx*0.13+vec2(-uTime*0.017,uTime*0.013)).gr-0.5;
  vec2 g=(a+b*(0.7+0.5*uRain))*0.42/(1.0+dist*0.012);
  if(uRain>0.01&&dist<22.0) g+=ripple(vP.xz)*uRain*(1.0-dist/22.0)*0.3;
  vec3 N=normalize(vec3(g.x,1.0,g.y));
  float nv=clamp(dot(N,V),0.0,1.0);
  float fr=0.03+0.97*pow(1.0-nv,5.0);
  vec3 R=reflect(-V,N); R.y=abs(R.y);
  float s=shade(vP,vec3(0.0,1.0,0.0));
  vec3 deep=mix(vec3(0.02,0.10,0.12),vec3(0.05,0.20,0.20),a.x+0.5)*(0.55+0.45*s)*uDeep;
  vec3 c=mix(deep,skyBase(normalize(R))*(0.6+0.4*s),fr);
  c+=uSunCol*pow(max(dot(normalize(R),uSun),0.0),180.0)*2.2*s;
  float sp,e=lampLight(vP,vec3(0.0,1.0,0.0),N,V,0.15,110.0,sp);
  c+=LCOL*(e*0.03+sp*(0.25+fr));
  o=vec4(tone(fogged(c,vP)),1.0);
}`;

  // 灯的光晕：aI 是这盏灯此刻亮到几成（灯变了才重新送），灯不亮就没有。
  // 这里和下面的雨丝都不在顶点着色里查图：有的显卡驱动会在那里出错，整个画面就没了
  const VS_GLOW = HEAD + `
layout(location=0) in vec4 aG; layout(location=1) in float aI; uniform mat4 uVP; uniform vec3 uEye; uniform float uPx; out float vK;
void main(){
  vec3 d=uEye-aG.xyz; float l=max(length(d),0.01);
  vec4 q=uVP*vec4(aG.xyz+d/l*min(0.35,l*0.5),1.0);
  gl_Position=aI>0.0?q:vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(aG.w*1.2*uPx/max(q.w,0.1),1.0,240.0);
  vK=exp(-l*0.006)*smoothstep(0.3,1.5,l)*aI;
}`;
  const FS_GLOW = HEAD + `
in float vK; uniform float uRain; out vec4 o;
void main(){
  float a=max(1.0-length(gl_PointCoord*2.0-1.0),0.0);
  o=vec4(vec3(1.0,0.50,0.20)*a*a*(0.46+0.20*uRain)*vK,1.0);
}`;

  // 雨丝：一直围着眼睛下，屋顶底下没有，经过灯旁边会亮
  // aS 是这一滴的随机数，aK 是雨丝四个角中的哪一个
  const VS_RAIN = HEAD + `
layout(location=0) in vec4 aS; layout(location=1) in vec2 aK; uniform mat4 uVP; uniform vec3 uEye; uniform float uTime,uPx,uRain; out vec3 vW; out float vA;
void main(){
  vec3 B=vec3(26.0,15.0,26.0),mid=uEye+vec3(0.0,2.0,0.0);
  vec3 w=vec3(1.3,-10.0-2.5*fract(aS.w*7.3),0.7);
  vec3 p=mod(aS.xyz*B+w*uTime-mid+B*0.5,B)-B*0.5+mid;
  vec3 d=p-uEye; float l=length(d);
  vec3 dir=normalize(w),side=normalize(cross(dir,d)+vec3(0.0001,0.0,0.0));
  float hw=max(0.0035,0.6*l/uPx);
  vec4 q=uVP*vec4(p+side*aK.x*hw+dir*aK.y*0.55,1.0);
  gl_Position=(aS.w<uRain&&l<13.0)?q:vec4(2.0,2.0,2.0,1.0);
  vW=p;
  vA=0.46*clamp(0.0035/hw+0.3,0.0,1.0)*smoothstep(0.4,1.2,l)*(1.0-smoothstep(9.0,13.0,l));
}`;
  const FS_RAIN = HEAD + COMMON + TOP + LAMPS + `
in vec3 vW; in float vA; uniform vec3 uAmb; out vec4 o;
void main(){
  if(openAt(vW)<0.5) discard;
  float sp=0.0;
  float e=lampLight(vW,vec3(0.0,1.0,0.0),vec3(0.0,1.0,0.0),vec3(0.0),4.0,0.0,sp);
  o=vec4(tone(uAmb*1.55+0.012+LCOL*e*0.7),vA);
}`;

  // 飘落的银杏叶
  const VS_LEAF = HEAD + `
layout(location=0) in vec4 aS; uniform mat4 uVP; uniform vec3 uEye,uTree; uniform float uTime,uPx,uAmt; out vec2 vK;
void main(){
  vec3 B=vec3(38.0,16.0,38.0);
  vec3 p=aS.xyz*B+vec3(0.55+0.3*aS.w,-0.7-0.35*aS.x,0.3)*uTime;
  p.x+=sin(uTime*0.9+aS.w*40.0)*0.6; p.z+=cos(uTime*0.8+aS.y*40.0)*0.5;
  p=mod(p-uEye+B*0.5,B)-B*0.5+uEye;
  float dens=uAmt*mix(0.10,1.0,1.0-smoothstep(18.0,120.0,distance(p.xz,uTree.xz)));
  vK=vec2(aS.x*6.28+uTime*(1.0+aS.y*2.0),aS.z);
  gl_Position=aS.w<dens?uVP*vec4(p,1.0):vec4(2.0,2.0,2.0,1.0);
  gl_PointSize=clamp(uPx*0.10/max(gl_Position.w,0.1),1.0,48.0);
}`;
  const FS_LEAF = HEAD + `
in vec2 vK; uniform vec3 uShine; out vec4 o;
void main(){
  vec2 c=gl_PointCoord*2.0-1.0; float s=sin(vK.x),k=cos(vK.x);
  c=vec2(c.x*k-c.y*s,c.x*s+c.y*k); c.x*=1.0+0.8*abs(sin(vK.x*0.7));
  if(length(c)>0.95||c.y<abs(c.x)*0.55-0.55) discard;
  o=vec4(mix(vec3(0.93,0.66,0.16),vec3(1.0,0.86,0.36),vK.y)*(0.86+0.14*c.y)*uShine,1.0);
}`;

  // 着色里的名字 → G.compose() 算出来的值
  const V3 = { uSun: 'sun', uSunCol: 'sunCol', uSol: 'sol', uSolCol: 'solCol', uDusk: 'dusk', uHor: 'hor', uZen: 'zen', uAmb: 'amb', uGnd: 'gnd',
    uIn: 'inn', uMoon: 'moon', uMoonCol: 'moonCol', uLit: 'lit', uDim: 'dim', uCl: 'cl', uShine: 'shine' };
  const V1 = { uFog: 'fog', uWet: 'wet', uRain: 'rain', uStar: 'star', uDeep: 'deep', uAny: 'any', uSkyT: 'skyT' };
  const UNIT = { uNoise: 0, uShadow: 1, uTop: 2, uLamps: 3, uCells: 4 };

  // plain：显卡刚出过错时用，不画雨丝和光晕，其余照旧
  G.createRenderer = function (canvas, plain) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
    if (!gl) return null;

    function program(vs, fs) {
      const p = gl.createProgram();
      for (const s of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
        const o = gl.createShader(s[0]);
        gl.shaderSource(o, s[1]); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('着色出错：' + gl.getShaderInfoLog(o));
        gl.attachShader(p, o);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('着色连接出错：' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const P = {
      main: program(VS_MAIN, FS_MAIN), depth: program(VS_DEPTH, FS_DEPTH), top: program(VS_TOP, FS_DEPTH), sky: program(VS_SKY, FS_SKY),
      sea: program(VS_SEA, FS_SEA), leaf: program(VS_LEAF, FS_LEAF),
      folk: program(VS_FOLK, FS_FOLK), cast: program(VS_CAST, FS_CAST), blob: program(VS_BLOB, FS_BLOB)
    };
    if (!plain) { P.glow = program(VS_GLOW, FS_GLOW); P.rain = program(VS_RAIN, FS_RAIN); }

    // 形状送进显卡
    function upload(c) {
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(c.buf, 0, c.n * 20), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 20, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.idx.subarray(0, c.ni), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, vb, ib, n: c.ni, lo: c.lo, hi: c.hi, d: 0 };
    }
    const solidMeshes = G.terrain.concat(G.mesh.list()).filter(c => c.ni).map(upload);
    const detail = G.detail.list().filter(c => c.ni).map(upload);
    const far = G.far.list().filter(c => c.ni).map(upload);
    const folk = G.folk.map(p => ({ p, mesh: upload(G.figureMesh(p)), lo: [0, 0, 0], hi: [0, 0, 0], plane: [0, 1, 0, 0] }));
    // 能做的事：每件自己一块形状，样子变了（t.v）才重新送
    const props = G.things.map(t => ({ t, v: 0, mesh: null }));
    let casting = solidMeshes, total = 0, madeV = -1;    // 会投影子的全部形状
    const scrap = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteBuffer(m.ib); } };
    function updateProps() {
      let changed = false;
      if (madeV !== G.madeV) {                          // 按话添了或拿走了东西
        madeV = G.madeV;
        const want = new Set(G.things.concat(G.made)), have = new Set(props.map(p => p.t));
        for (let i = props.length - 1; i >= 0; i--) if (!want.has(props[i].t)) { scrap(props[i].mesh); props.splice(i, 1); changed = true; }
        for (const t of G.made) if (!have.has(t)) props.push({ t, v: 0, mesh: null });
      }
      for (const p of props) {
        if (p.v === p.t.v) continue;
        scrap(p.mesh);
        p.mesh = upload(G.thingMesh(p.t)); p.v = p.t.v; changed = true;
      }
      if (changed) { casting = solidMeshes.concat(props.map(p => p.mesh)); total = casting.reduce((a, m) => a + m.n, 0); }
      return changed;
    }
    updateProps();
    const empty = gl.createVertexArray();
    const drawMesh = m => { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };

    // 每个点四个数；more 是另外再带的几个数（每点 size 个）
    function points(data, more, size) {
      const vao = gl.createVertexArray(), vb = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      let extra = null;
      if (more) {
        extra = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, extra);
        gl.bufferData(gl.ARRAY_BUFFER, more, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, size, gl.FLOAT, false, 0, 0);
      }
      gl.bindVertexArray(null);
      return { vao, vb, extra, n: data.length / 4 };
    }
    const lamps = G.lamps;
    let glowData = null, glow = null, lampData = null, lampSet = -1;   // 灯的盏数会变，在 layLamps 里准备
    const lr = MX.rng(9), many = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = lr(); return a; };
    const leaf = points(many(900));
    const drops = (function () {                        // 每滴雨是两个三角形，六个点用同一组随机数
      const N = 7500, seed = many(N), s = new Float32Array(N * 24), k = new Float32Array(N * 12);
      const corner = [-1, -0.5, 1, -0.5, -1, 0.5, -1, 0.5, 1, -0.5, 1, 0.5];
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < 6; j++) for (let c = 0; c < 4; c++) s[i * 24 + j * 4 + c] = seed[i * 4 + c];
        k.set(corner, i * 12);
      }
      return points(s, k, 2);
    })();

    // 一张首尾相接的噪声图，给墙、瓦、石、草、云、水共用
    gl.activeTexture(gl.TEXTURE0);
    const noiseTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, noiseTex);
    (function () {
      const S = 256, px = new Uint8Array(S * S * 4);
      const tile = (x, y, per, seed) => {
        const X = x / S * per, Y = y / S * per, i = Math.floor(X), j = Math.floor(Y);
        let a = X - i, b = Y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const i1 = (i + 1) % per, j1 = (j + 1) % per;
        const p = MX.hash(i, j, seed), q = MX.hash(i1, j, seed), r = MX.hash(i, j1, seed), s = MX.hash(i1, j1, seed);
        return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
      };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const o = (y * S + x) * 4;
        for (let c = 0; c < 2; c++) {
          const v = tile(x, y, 6, 20 + c * 9) * 0.42 + tile(x, y, 13, 21 + c * 9) * 0.27 + tile(x, y, 29, 22 + c * 9) * 0.19 + tile(x, y, 61, 23 + c * 9) * 0.12;
          px[o + c] = clamp((v - 0.5) * 1.75 + 0.5, 0, 1) * 255;
        }
        px[o + 2] = (tile(x, y, 64, 50) * 0.6 + tile(x, y, 128, 51) * 0.4) * 255;
        px[o + 3] = 255;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    })();

    // ---- 只存远近的图：两张影子轮流用，一张从天上往下 ----
    function depthMap(size) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { tex, fbo, size, vp: null, dir: null };
    }
    gl.activeTexture(gl.TEXTURE1);
    const most = gl.getParameter(gl.MAX_TEXTURE_SIZE), SM = Math.min(3072, most);
    const maps = [depthMap(SM), depthMap(SM)], top = depthMap(Math.min(2048, most));
    function openMap(m, clear) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, m.fbo);
      gl.viewport(0, 0, m.size, m.size);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      if (clear) gl.clear(gl.DEPTH_BUFFER_BIT);
    }
    const closeMap = () => { gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
    openMap(top, true);
    gl.useProgram(P.top.p);
    for (const m of solidMeshes) drawMesh(m);
    closeMap();

    // 从光的方向看过去，刚好装下整座岛
    function lightView(dir) {
      const f = dir.map(v => -v), r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      const put = p => {
        const a = dot(p, r), b = dot(p, u), c = dot(p, f);
        x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); z0 = Math.min(z0, c); z1 = Math.max(z1, c);
      };
      for (const p of G.outline) { put([p[0], -3, p[1]]); put([p[0], 30, p[1]]); }
      for (const a of [-17, 17]) for (const b of [-17, 17]) put([a, 52, G.hill.z + b]);
      return MX.mul(MX.ortho(x0 - 6, x1 + 6, y0 - 6, y1 + 6, z0 - 20, z1 + 20), MX.view(r, u, f, [0, 0, 0]));
    }
    // 从第 from 块画起，画够 budget 个点就停，返回画到哪
    function shadowPart(m, from, budget) {
      openMap(m, from === 0);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      gl.useProgram(P.depth.p); gl.uniformMatrix4fv(P.depth.u.uVP, false, m.vp);
      let i = from;
      for (let sum = 0; i < casting.length && sum < budget; i++) { drawMesh(casting[i]); sum += casting[i].n; }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      closeMap();
      return i;
    }
    let cur = 0, job = -1;                              // job：另一张画到第几块，-1 是没在画
    function updateShadow(sky) {
      const now = maps[cur], next = maps[1 - cur];
      if (now.dir && sky.power < 0.01) return;          // 没有直射光，影子看不见
      if (!now.dir || dot(sky.sun, now.dir) < 0.9985) { // 刚打开、快进过或日月交接：一次画完
        now.dir = sky.sun; now.vp = lightView(sky.sun); job = -1;
        shadowPart(now, 0, Infinity);
        return;
      }
      if (job < 0) {
        if (dot(sky.sun, now.dir) > 0.9999995) return;
        next.dir = sky.sun; next.vp = lightView(sky.sun); job = 0;
      }
      job = shadowPart(next, job, total / 10);
      if (job >= casting.length) { cur = 1 - cur; job = -1; }
    }

    // ---- 灯的数据 ----
    function dataTexture() {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    }
    gl.activeTexture(gl.TEXTURE4);
    const cellTex = dataTexture();
    gl.activeTexture(gl.TEXTURE3);
    const lampTex = dataTexture();
    // 灯多了或少了：每一格照得到哪几盏重新算
    function layLamps() {
      if (glow) { gl.deleteVertexArray(glow.vao); gl.deleteBuffer(glow.vb); gl.deleteBuffer(glow.extra); }
      glowData = new Float32Array(lamps.length); lampData = new Float32Array(lamps.length * 4);
      glow = points(new Float32Array(lamps.flatMap(l => [l.x, l.y, l.z, l.size])), glowData, 1);
      const lists = Array.from({ length: CX * CZ }, () => []), data = new Uint16Array(CX * CZ * 16);
      lamps.forEach((l, i) => {
        const R = l.reach;
        const a0 = Math.max(0, Math.floor((l.x - R - X0) / 2)), a1 = Math.min(CX - 1, Math.floor((l.x + R - X0) / 2));
        const b0 = Math.max(0, Math.floor((l.z - R - Z0) / 2)), b1 = Math.min(CZ - 1, Math.floor((l.z + R - Z0) / 2));
        for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
          const x = X0 + a * 2, z = Z0 + b * 2, dx = Math.max(x - l.x, 0, l.x - x - 2), dz = Math.max(z - l.z, 0, l.z - z - 2);
          const d2 = dx * dx + dz * dz, k = 1 - d2 / (R * R);
          if (k > 0) lists[b * CX + a].push([i + 1, l.power * k * k / (d2 + 1.2)]);
        }
      });
      lists.forEach((s, c) => {
        s.sort((p, q) => q[1] - p[1]);
        for (let i = 0; i < Math.min(16, s.length); i++) data[c * 16 + i] = s[i][0];
      });
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, cellTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16UI, CX * 4, CZ, 0, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, data);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, lampTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, lamps.length, 1, 0, gl.RGBA, gl.FLOAT, null);
    }
    let lampV = -1;
    function updateLamps() {                            // 有灯亮了或灭了才重新送
      if (lampSet !== G.day.lampSet) { lampSet = G.day.lampSet; lampV = -1; layLamps(); }
      if (lampV === G.day.lampV) return;
      lampV = G.day.lampV;
      lamps.forEach((l, i) => {
        lampData[i * 4] = l.x; lampData[i * 4 + 1] = l.y; lampData[i * 4 + 2] = l.z;
        const I = Math.min(1.9, l.power * l.level);
        lampData[i * 4 + 3] = l.reach * 2 + I;
        glowData[i] = Math.min(1, I * 1.5);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, glow.extra);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, glowData);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, lampTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lamps.length, 1, gl.RGBA, gl.FLOAT, lampData);
    }

    // 只画看得见的块
    const planes = new Float32Array(24);
    function setPlanes(m) {
      for (let i = 0; i < 6; i++) {
        const a = i >> 1, s = i & 1 ? -1 : 1;
        for (let k = 0; k < 4; k++) planes[i * 4 + k] = m[k * 4 + 3] + s * m[k * 4 + a];
      }
    }
    function visible(m) {
      for (let i = 0; i < 24; i += 4) {
        const a = planes[i], b = planes[i + 1], c = planes[i + 2];
        if (a * (a > 0 ? m.hi[0] : m.lo[0]) + b * (b > 0 ? m.hi[1] : m.lo[1]) + c * (c > 0 ? m.hi[2] : m.lo[2]) + planes[i + 3] < 0) return false;
      }
      return true;
    }
    function boxDist(m, e) {
      const dx = Math.max(m.lo[0] - e[0], 0, e[0] - m.hi[0]), dz = Math.max(m.lo[2] - e[2], 0, e[2] - m.hi[2]);
      return Math.hypot(dx, dz);
    }

    function use(prog, cam, sky) {
      const u = prog.u; gl.useProgram(prog.p);
      if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, cam.vp);
      if (u.uEye) gl.uniform3fv(u.uEye, cam.eye);
      if (u.uTime) gl.uniform1f(u.uTime, cam.t);
      if (u.uPx) gl.uniform1f(u.uPx, cam.px);
      if (u.uLight) gl.uniformMatrix4fv(u.uLight, false, maps[cur].vp);
      if (u.uTexel) gl.uniform1f(u.uTexel, 1.1 / SM);
      for (const k in V3) if (u[k]) gl.uniform3fv(u[k], sky[V3[k]]);
      for (const k in V1) if (u[k]) gl.uniform1f(u[k], sky[V1[k]]);
      for (const k in UNIT) if (u[k]) gl.uniform1i(u[k], UNIT[k]);
      return u;
    }

    // ---- 小人 ----
    function gather(t) {                                // 这一帧看得见的人，摆好姿势
      const l = [];
      if (!G.folkShown) return l;
      for (const f of folk) {
        const p = f.p, r = p.act === 'kite' ? 9.5 : 3.6;
        f.lo[0] = p.x - r; f.lo[1] = p.y - 3.8; f.lo[2] = p.z - r;
        f.hi[0] = p.x + r; f.hi[1] = p.y + r; f.hi[2] = p.z + r;
        if (!visible(f)) continue;
        G.poseFigure(p, t);
        l.push(f);
      }
      return l;
    }
    function drawFolk(l, cam, sky) {
      if (!l.length) return;
      const u = use(P.folk, cam, sky);
      for (const f of l) {
        gl.uniformMatrix4fv(u['uBone[0]'], false, f.p.bones);
        gl.uniform1f(u.uInside, f.p.indoor ? 1 : 0);
        drawMesh(f.mesh);
      }
    }
    function drawCast(l, cam, sky) {                    // 脚下的暗处和影子
      if (!l.length) return;
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1.5, -3);
      let u = use(P.blob, cam, sky);
      gl.bindVertexArray(empty);
      for (const f of l) {
        const p = f.p, e = 0.4;
        const gx = clamp((G.ground(p.x + e, p.z) - G.ground(p.x - e, p.z)) / (2 * e), -0.6, 0.6), gz = clamp((G.ground(p.x, p.z + e) - G.ground(p.x, p.z - e)) / (2 * e), -0.6, 0.6);
        const n = norm([-gx, 1, -gz]);
        f.plane = [n[0], n[1], n[2], n[0] * p.x + n[1] * (p.y + (p.indoor ? 0.05 : 0.03)) + n[2] * p.z];
        gl.uniform4fv(u.uPlane, f.plane); gl.uniform2f(u.uAt, p.x, p.z);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      if (sky.power > 0.02) {
        const s = sky.sun, amb = sky.amb[0] * 0.3 + sky.amb[1] * 0.59 + sky.amb[2] * 0.11, dir = norm([s[0], Math.max(s[1], 0.35), s[2]]);
        u = use(P.cast, cam, sky);
        gl.uniform3fv(u.uCast, dir); gl.uniform1f(u.uDark, 0.62 * sky.power / (sky.power + amb));
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);   // 每个点只暗一次
        for (const f of l) {
          if (f.p.indoor) continue;
          gl.uniformMatrix4fv(u['uBone[0]'], false, f.p.bones); gl.uniform4fv(u.uPlane, f.plane);
          drawMesh(f.mesh);
        }
        gl.disable(gl.STENCIL_TEST);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // 画质随电脑快慢自动降低
    const Q = { scale: 1, detail: 62, frames: 0, sum: 0, from: performance.now() + 4000 };   // 刚打开那几秒总是慢的，不算
    function tune(ms) {
      if (ms > 400 || performance.now() < Q.from) return;
      Q.sum += ms; Q.frames++;
      if (Q.frames < 30) return;
      const avg = Q.sum / Q.frames; Q.frames = 0; Q.sum = 0;
      if (avg > 23) {
        Q.scale = Math.max(0.4, Q.scale * (avg > 45 ? 0.72 : 0.87));
        Q.detail = Math.max(26, Q.detail - 8);
      }
    }

    let warm = false;                                   // 第一帧画过没有
    // view: { eye, yaw, pitch }；leafAmt 0~1
    function render(view, t, leafAmt) {
      const sky = G.compose();
      updateLamps();
      if (updateProps()) maps[cur].dir = null;           // 样子变了，影子马上重画
      updateShadow(sky);

      const cw = canvas.clientWidth || window.innerWidth || 1, ch = canvas.clientHeight || window.innerHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * Q.scale;
      const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const asp = cw / ch;
      let fov = 1.12;                                    // 上下约 64 度
      if (asp < 1) fov = 2 * Math.atan(Math.tan(0.56) * Math.min(1.35, 1 / asp));
      const sy = Math.sin(view.yaw), cy = Math.cos(view.yaw), sp = Math.sin(view.pitch), cp = Math.cos(view.pitch);
      const Fw = [sy * cp, sp, -cy * cp], R = [cy, 0, sy], U = cross(R, Fw);
      const vp = MX.mul(MX.perspective(fov, asp, 0.12, 6000), MX.view(R, U, Fw, view.eye));
      const cam = { vp, eye: view.eye, t, px: h / (2 * Math.tan(fov / 2)) };
      setPlanes(vp);
      G.view = { vp, w: cw, h: ch, eye: view.eye };      // 名字牌照着这个摆
      const crowd = gather(t);

      gl.viewport(0, 0, w, h);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      [noiseTex, maps[cur].tex, top.tex, lampTex, cellTex].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });

      use(P.main, cam, sky);
      const list = [];
      for (const m of solidMeshes) if (visible(m)) { m.d = boxDist(m, view.eye); list.push(m); }
      for (const p of props) if (visible(p.mesh)) { p.mesh.d = boxDist(p.mesh, view.eye); if (p.mesh.d < 160) list.push(p.mesh); }
      for (const m of detail) { m.d = boxDist(m, view.eye); if (m.d < Q.detail && visible(m)) list.push(m); }
      list.sort((a, b) => a.d - b.d);                    // 由近到远，少画被挡住的
      for (const m of far) list.push(m);
      for (const m of list) drawMesh(m);
      drawFolk(crowd, cam, sky);

      gl.bindVertexArray(empty);
      use(P.sea, cam, sky); gl.drawArrays(gl.TRIANGLES, 0, SEA_N * SEA_N * 6);
      const s = use(P.sky, cam, sky), ty = Math.tan(fov / 2), tx = ty * asp;
      gl.uniform3f(s.uF, Fw[0], Fw[1], Fw[2]); gl.uniform3f(s.uR, R[0] * tx, R[1] * tx, R[2] * tx); gl.uniform3f(s.uU, U[0] * ty, U[1] * ty, U[2] * ty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (leafAmt > 0.01) {
        const l = use(P.leaf, cam, sky);
        gl.uniform1f(l.uAmt, leafAmt); gl.uniform3f(l.uTree, G.hill.x, 0, G.hill.z);
        gl.bindVertexArray(leaf.vao); gl.drawArrays(gl.POINTS, 0, leaf.n);
      }
      gl.enable(gl.BLEND); gl.depthMask(false);
      drawCast(crowd, cam, sky);
      // 第一帧不管有没有灯和雨都画一遍（没有时什么也看不见），让显卡一开始就准备好，天黑、下雨时不会顿一下
      if (P.glow && (sky.any || !warm)) {
        use(P.glow, cam, sky);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.bindVertexArray(glow.vao); gl.drawArrays(gl.POINTS, 0, glow.n);
      }
      if (P.rain && (sky.rain > 0.005 || !warm)) {
        use(P.rain, cam, sky);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(drops.vao); gl.drawArrays(gl.TRIANGLES, 0, drops.n);
      }
      warm = true;
      gl.depthMask(true); gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }
    return { gl, render, tune, quality: Q };
  };
})();
