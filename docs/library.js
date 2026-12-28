// Library: one book is 100,000 tokens (fewer in a small history, more in a huge one), and every book is really there. Floors run through time, oldest at the bottom.
// After the Stuttgart City Library: an all-white stepped hall where the books are the only colour.
{
// ------------------------------------------------------------------ shaders
// Shared by every material. Sunlight is worked out exactly from the shape of the building, so its edges stay clean at
// any distance: the building widens by the same amount on every floor, so a sun ray that clears the first slab above a
// point and the last one clears them all. Only the stairs need a shadow map, drawn once.
const LIGHT=`
#include <packing>
uniform vec3 uSun,uSunC;uniform vec4 uRoof,uBody,uFin;uniform mat4 uShM;uniform sampler2D uSh;uniform float uVeil,uSunK,uShOn,uSeed,uExp;
float box1(float d,float w){return smoothstep(-w,w,d);}
float stairs(vec3 p){vec3 q=(uShM*vec4(p,1.)).xyz;if(uShOn<.5||q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 1.;float s=0.;
  for(int i=0;i<9;i++){vec2 o=vec2(mod(float(i),3.)-1.,floor(float(i)/3.)-1.);s+=step(q.z-.0009,unpackRGBAToDepth(texture2D(uSh,q.xy+o*uFin.w)));}return s/9.;}
// uRoof: roof height, half size of the glass roof, sun slope x and z. uBody: half width of the hall at floor 0, widening per floor, floor height, slab thickness
float sunAt(vec3 p){
  float up=uRoof.x-p.y,w=.004+up*.006;vec2 q=p.xz+uRoof.zw*up;
  float v=box1(uRoof.y-max(abs(q.x),abs(q.y)),w);
  float m=max(1.,ceil((p.y+uBody.w+.001)/uBody.z)),h=m*uBody.z-uBody.w;
  if(m<=uFin.z){vec2 e=p.xz+uRoof.zw*(h-p.y);v*=box1(uBody.x+uBody.y*m-max(abs(e.x),abs(e.y)),.004+(h-p.y)*.006);}
  h=uFin.z*uBody.z;
  if(h>p.y){vec2 e=p.xz+uRoof.zw*(h-p.y);v*=box1(uBody.x+uBody.y*uFin.z-max(abs(e.x),abs(e.y)),.004+(h-p.y)*.006);}
  // deep fins under the glass throw the grid of shadow
  vec2 c=q-uRoof.zw*.5*uFin.y,g=abs(fract(c/uFin.x+.5)-.5)*uFin.x,hw=.05+abs(uRoof.zw)*uFin.y*.5;
  v*=box1(g.x-hw.x,w)*box1(g.y-hw.y,w);
  return v>.001?v*stairs(p):0.;}
// Sunbeams in the air: the lit volume is a slanted box, so the length of view inside it has an exact answer, no noise.
vec3 air(vec3 c,vec3 p){
  vec3 d=p-cameraPosition;float L=length(d);vec2 a=cameraPosition.xz+uRoof.zw*(uRoof.x-cameraPosition.y),b=p.xz+uRoof.zw*(uRoof.x-p.y),v=b-a;
  v+=vec2(1e-4)*step(abs(v),vec2(1e-4));vec2 t1=(-uRoof.y-a)/v,t2=(uRoof.y-a)/v,lo=min(t1,t2),hi=max(t1,t2);
  float t0=clamp(max(lo.x,lo.y),0.,1.),te=clamp(min(hi.x,hi.y),0.,1.),len=max(0.,te-t0)*L;
  vec2 A=a+v*t0,B=a+v*te;float k=6.2832/uFin.x,m=1.;
  vec3 f=vec3(k*.5,k*.31,k*.19),pa=A.x*f+vec3(0.,1.3,4.)+A.y*f.zxy*.4,pb=B.x*f+vec3(0.,1.3,4.)+B.y*f.zxy*.4,dp=pb-pa;dp+=vec3(1e-3)*step(abs(dp),vec3(1e-3));
  vec3 s=(sin(pa+dp)-sin(pa))/dp;m=1.+.55*s.x+.5*s.y+.4*s.z;
  c=mix(c,vec3(.80,.85,.9)/uExp,1.-exp(-L*.0012));
  c+=uSunC*uSunK*len*max(0.,m)*.0010;
  return c;}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec4 finish(vec3 c){
  // soft shoulder on the brightest channel, so sunlit white keeps its shape and sunlit books keep their colour
  c*=uExp;float m=max(c.r,max(c.g,c.b)),k=m>.6?1.-.4*exp((.6-m)/.4):m;vec3 e=mix(c,1.-.4*exp((.6-c)/.4),step(vec3(.6),c));c=mix(e,c*k/max(m,1e-4),.72);
  c=mix(c,c*c*(3.-2.*c),.42);c=mix(c,vec3(.93,.94,.95),uVeil);c=pow(max(c,0.),vec3(1./2.2));c+=(hash(gl_FragCoord.xy+uSeed)-.5)/200.;     // a little noise stops bands on the white walls
  return vec4(c,1.);}
`;
const V_WORLD=`varying vec3 vP,vN;`;
const ARCH_V=`attribute vec3 aL;attribute float aM;varying vec3 vL;varying float vM;${V_WORLD}
void main(){vP=position;vN=normal;vL=aL;vM=aM;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
// aM: 0 plaster, 1 floor, 2 shelf, 3 black metal, 4 stair
const ARCH_F=`varying vec3 vL;varying float vM;${V_WORLD}${LIGHT}
void main(){
  vec3 n=normalize(vN);vec2 u=abs(n.y)>.5?vP.xz:abs(n.x)>.5?vP.zy:vP.xy;
  float far=length(vP-cameraPosition),near=1.-smoothstep(4.,16.,far);
  vec3 alb=vec3(.885,.885,.88);float g=(noise(u*1.7)-.5)*.022+(noise(u*9.)-.5)*.02*near+(noise(u*160.)-.5)*.035*(1.-smoothstep(1.,5.,far));
  if(vM>.5&&vM<1.5){vec2 j=abs(fract(u/1.2)-.5);float w=fwidth(u.x)+fwidth(u.y);g-=.05*near*(1.-smoothstep(.0,.004+w,.5-max(j.x,j.y)));alb=vec3(.86,.862,.86);}
  if(vM>2.5&&vM<3.5){alb=vec3(.035);g=0.;}
  alb+=g;
  float nl=max(0.,dot(n,uSun)),s=nl>0.?sunAt(vP+n*.012)*nl:0.;
  vec3 c=alb*(vL+uSunC*uSunK*s);
  if(vM>2.5&&vM<3.5){vec3 r=reflect(normalize(vP-cameraPosition),n);c+=.16*pow(max(0.,r.y),3.);}
  gl_FragColor=finish(air(c,vP));}`;
// One book. The unit box is squashed, leaned and placed from its own numbers, so each of them is an individual.
const BOOK_V=`attribute vec4 aA,aB,aC;attribute vec3 aK,aL;
uniform float uFill,uFillW,uHide,uHover,uHoverK,uOnly,uOnlyK;
varying vec3 vP,vK,vF,vI;varying vec4 vB,vC;varying vec2 vS;varying float vG;
void main(){
  float id=aC.w,th=aB.x,on=step(id,uFill)*step(.5,abs(id-uHide));
  float late=clamp((id-(uFill-uFillW))/uFillW,0.,1.);late*=late;
  vec3 p=position;p.z+=(normal.z>.5?(1.-4.*p.x*p.x)*th*.13:0.);   // rounded spine
  vG=aA.z;vS=position.xy;vF=normal;vB=aB;vC=aC;vK=aK;
  p*=vec3(th,aB.y,1.);p.z=position.z*aB.z+(p.z-position.z);
  float c=cos(aA.w),s=sin(aA.w);p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
  p+=vec3(aA.x,aA.y,-aA.z+late*.5+(abs(id-uHover)<.5?uHoverK*.05:0.));
  if(on<.5)p=vec3(0.,-50.,0.);
  vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vI=aL;
  gl_Position=projectionMatrix*viewMatrix*w;}`;
const BOOK_F=`varying vec3 vP,vK,vF,vI;varying vec4 vB,vC;varying vec2 vS;varying float vG;
uniform sampler2D uTxt;uniform vec4 uCell;uniform float uCellPx,uOnly,uOnlyK,uPitch,uBase;uniform vec3 uAx,uOut;${LIGHT}
// px is how many texture dots one screen dot covers. Slopes are passed in, because they jump at the edge of every digit.
float ink(vec2 uv,vec2 dx,vec2 dy,float px){float c=texture2DGradEXT(uTxt,uv,dx,dy).r,w=clamp(px*.7,.07,.5);return mix(smoothstep(.5-w,.5+w,c),min(1.,c*1.3),smoothstep(.35,.9,px));}
void main(){
  float th=vB.x,h=vB.y,sd=vB.w,kind=floor(sd*8.),fine=fract(sd*8.);
  vec3 base=pow(vK,vec3(2.2)),alb=base;vec3 n=vF;
  float y=vS.y*h,x=vS.x*th,px=fwidth(vP.y)+fwidth(dot(vP,uAx));
  vec2 gx=vec2(dFdx(x),dFdy(x)),gy=vec2(dFdx(y),dFdy(y));   // how x and y change across the screen
  float detail=1.-smoothstep(.004,.02,px);
  float lum=dot(base,vec3(.25,.65,.1));
  vec3 pale=vec3(.83,.81,.76),dark=vec3(.035,.035,.045),mark=lum>.3?dark:pale;
  if(vF.z>.5){
    float bend=vS.x*2.;n=normalize(vec3(bend*.75,0.,1.));
    float gold=0.;
    if(detail>0.){
      float aa=px*.7+.0002,a=0.;
      vec3 trim=mark;
      if(kind<2.){a=box1(.0009-abs(abs(y-h*.5)-h*.42),aa)+box1(.0004-abs(abs(y-h*.5)-h*.40),aa);}
      else if(kind<3.){float q=box1(h*.08-abs(y-h*.86),aa);alb=mix(alb,mark,q);trim=mark;a=0.;}
      else if(kind<4.){alb=mix(alb,base*.45,box1(h*.2-y,aa));a=box1(.0006-abs(y-h*.2),aa);}
      else if(kind<5.){float q=box1(h*.36-abs(y-h*.56),aa)*box1(th*.4-abs(x),aa);alb=mix(alb,pale*.98,q);mark=mix(mark,dark,q);}
      else if(kind<6.){a=0.;for(int i=0;i<4;i++)a+=box1(.0010-abs(y-h*(i<2?.155+float(i)*.03:.885+float(i)*.025)),aa);}
      else a=box1(.0015-abs(y-h*.94),aa);
      alb=mix(alb,trim,clamp(a,0.,1.)*.85*detail);
      // title down the spine, then this book's own number at the foot
      float capped=step(2.,kind)*step(kind,2.5),top=h*(kind<2.?.885:kind>4.5&&kind<5.5?.865:.905-.145*capped),ts=min(th*.62,.021)*(.8+.2*fine),len=ts*uCell.z,mx=top-h*.21;if(len>mx){ts*=mx/len;len=mx;}
      vec2 t=vec2((top-y)/len,x/ts+.5);
      if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float row=floor(vC.x+.5),col=mod(row,uCell.w);vec2 uv=vec2((col+t.x)*uCell.x,1.-(floor(row/uCell.w)+1.-t.y)*uCell.y);
        vec2 k=vec2(1./len*uCell.x,1./ts*uCell.y);alb=mix(alb,mark,ink(uv,vec2(-gy.x,gx.x)*k,vec2(-gy.y,gx.y)*k,px/ts*uCellPx)*detail);}
      float num=floor(vC.y+.5),nd=num<9.5?1.:num<99.5?2.:num<999.5?3.:num<9999.5?4.:num<99999.5?5.:6.,dw=min(.0056,th*.82/nd),dh=dw*1.45;
      vec2 e=vec2(x/dw+nd*.5,(y-h*.026)/dh);
      if(e.x>0.&&e.x<nd&&e.y>0.&&e.y<1.){float i=floor(e.x),dg=floor(mod(num/pow(10.,nd-1.-i)+.0005,10.));
        alb=mix(alb,mark,ink(vec2((dg+fract(e.x))*.0625,e.y*uCell.y),vec2(gx.x/dw*.0625,gy.x/dh*uCell.y),vec2(gx.y/dw*.0625,gy.y/dh*uCell.y),px/dh*uCellPx)*detail);}
      alb*=1.+(noise(vec2(x,y)*2600.)-.5)*.16*(1.-smoothstep(.0002,.0012,px));
    }
    float calm=smoothstep(.12,.5,px/th);alb*=mix(1.-.5*pow(abs(bend),5.),.94,calm);     // dark seam between neighbours, averaged out far away
  }else if(vF.y>.5){float e=abs(vS.x)*th;vec3 pg=vec3(.8,.77,.7)*(1.-.18*hash(vec2(floor(x*3000.),2.)));alb=mix(pg,base,step(th*.5-.0025,e));alb*=.55;alb=mix(alb,base*.55,smoothstep(.12,.45,px/th));}   // page tops melt into the binding far away, or they sparkle
  else alb*=.6;
  float other=uOnlyK*step(.5,abs(vC.x-uOnly));alb=mix(alb,vec3(.84)*(vF.z>.5?1.-.22*pow(abs(vS.x*2.),4.)*detail:.85),other);
  vec3 nw=uAx*n.x+vec3(0.,n.y,0.)+uOut*n.z;
  float up=mod(vP.y-uBase,uPitch)/uPitch;                      // 0 on the board, 1 under the next one
  float ao=mix(1.,.5,smoothstep(.45,1.,up))*mix(.8,1.,smoothstep(0.,.1,up));
  ao=mix(ao,1.,other*.55);vec3 li=vI*ao*(.8+.2*n.z+.12*n.x);
  float nl=dot(nw,uSun),s=0.;
  if(nl>0.){float drop=(1.-up)*uPitch-.022;float tl=uSun.y/max(.05,dot(uSun,uOut));s=nl*box1(drop-(vG+.004)*tl,.003);if(s>0.)s*=sunAt(vP+uOut*.01);}
  vec3 c=alb*(li+uSunC*uSunK*s*.82);
  vec3 v=normalize(cameraPosition-vP),hv=normalize(v+normalize(vec3(0.,1.,0.)+uOut*.8));
  c+=(kind>5.?.10:.025)*pow(max(0.,dot(nw,hv)),kind>5.?40.:12.)*vI.y*ao*detail;
  gl_FragColor=finish(air(c,vP));}`;
const GLASS_V=`attribute vec2 aU;varying vec2 vU;${V_WORLD}void main(){vP=position;vN=normal;vU=aU;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const GLASS_F=`varying vec2 vU;${V_WORLD}${LIGHT}
void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN);float f=pow(1.-abs(dot(v,n)),4.);
  float w=fwidth(vU.x)+.0001,j=(1.-smoothstep(.004,.004+w,abs(fract(vU.x/1.4+.5)-.5)*1.4))*min(1.,.006/w);
  float s=sunAt(vP)*.05*uSunK;
  float a=.045+f*.5+j*.4+s;vec3 c=mix(vec3(.80,.87,.87),vec3(.97),f);c=mix(c,vec3(.5,.62,.6),j*.7);
  vec4 o=finish(air(c,vP));gl_FragColor=vec4(o.rgb,a);}`;
const SKY_F=`${V_WORLD}${LIGHT}
void main(){vec2 u=vP.xz*.07+vec2(uSeed*.0,0.);float n=noise(u*1.3)*.55+noise(u*3.1+4.)*.3+noise(u*7.)*.15;
  vec3 c=mix(vec3(.60,.78,.98),vec3(1.12,1.12,1.10),smoothstep(.34,.62,n));vec3 d=normalize(vP-cameraPosition);c+=uSunC*.9*pow(max(0.,dot(d,uSun)),60.);
  gl_FragColor=finish(c*1.15);}`;
const PLAIN_V=`${V_WORLD}varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const SIGN_F=`${V_WORLD}varying vec2 vUv;uniform sampler2D map;uniform float uDim;${LIGHT}
void main(){float a=texture2D(map,vUv).r;if(a<.01)discard;vec4 o=finish(air(vec3(.05),vP));gl_FragColor=vec4(o.rgb,a*uDim);}`;
const WATER_F=`${V_WORLD}varying vec2 vUv;uniform sampler2D uRef;uniform mat4 uRefM;uniform float uT;${LIGHT}
void main(){
  vec2 p=vP.xz;vec2 g=vec2(0.);
  for(int i=0;i<4;i++){float k=2.2+float(i)*1.9,a=float(i)*2.1+.5;vec2 d=vec2(cos(a),sin(a));g+=d*cos(dot(p,d)*k+uT*(.7+float(i)*.23))*.0021;}
  for(int i=0;i<3;i++){float k=9.+float(i)*6.,a=float(i)*2.4+1.1;vec2 d=vec2(cos(a),sin(a));g+=d*cos(dot(p,d)*k+uT*(1.3+float(i)*.4))*.0007;}
  float r=length(p),rr=fract(uT*.11)*7.;g+=p/max(r,.05)*sin((r-rr)*14.)*exp(-pow((r-rr)*2.2,2.))*.006*(1.-rr/7.);g*=1./(1.+length(vP-cameraPosition)*.10);
  vec4 q=uRefM*vec4(vP,1.);vec2 uv=q.xy/q.w+g*vec2(1.,1.6);vec3 c=pow(texture2D(uRef,uv).rgb,vec3(2.2));
  vec3 v=normalize(cameraPosition-vP);float f=.12+.88*pow(1.-max(0.,dot(v,normalize(vec3(g.x*9.,1.,g.y*9.)))),3.2);
  vec3 deep=vec3(.16,.22,.25);float s=sunAt(vP);deep+=uSunC*uSunK*s*.16;
  c=mix(deep,c,clamp(.42+f*.6,0.,1.));
  gl_FragColor=finish(c);}`;
const MAN_V=`attribute vec4 iP;attribute vec4 iQ;attribute vec3 aPart;varying vec3 vC;${V_WORLD}varying float vA,vD;
void main(){ // aPart: which part, side, and unused. iP: place and heading. iQ: seed, walk phase, stride, sitting
  vec3 p=position,n=normal;float k=aPart.x,ph=iQ.y,st=iQ.z,sit=iQ.w;
  if(sit>.5&&k>2.5){if(p.y>.5){float d=.88-p.y;p=vec3(p.x,.86+p.z*.9,d*1.15);n=vec3(n.x,n.z,-n.y);}else{p.z+=.43;p.y=p.y*.86+.44;}}
  if(sit>.5&&(k>1.5&&k<2.5&&abs(aPart.y)>.5||k<.5&&abs(aPart.y)>.001)){float y=p.y-1.42,c=cos(.62),s=sin(-.62);p.yz=vec2(1.42+c*y-s*p.z,s*y+c*p.z);}
  if(st>0.&&(k>2.5||(k>1.5&&k<2.5&&abs(aPart.y)>.5))){float leg=step(2.5,k),h=leg>.5?.9:1.42,a=sin(ph+(aPart.y>0.?0.:3.1416)+(leg>.5?0.:3.1416))*st*(leg>.5?1.:.7);
    float s=sin(a),c=cos(a),y=p.y-h;p.yz=vec2(h+c*y-s*p.z,s*y+c*p.z);}
  if(st>0.)p.y+=abs(cos(ph))*.025;if(sit>.5)p.y-=.44;
  p.xz*=.96+.12*fract(iQ.x*7.3);p*=.93+.12*fract(iQ.x*3.7);
  float c=cos(iP.w),s=sin(iP.w);p.xz=vec2(c*p.x+s*p.z,-s*p.x+c*p.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);
  vP=p+iP.xyz;vN=n;vA=position.y;vD=distance(cameraPosition,iP.xyz+vec3(0.,1.,0.));
  float r=fract(iQ.x*13.7),q=fract(iQ.x*5.1);
  vec3 skin=mix(vec3(.62,.42,.31),vec3(.24,.13,.08),q*q),hair=mix(vec3(.02),vec3(.16,.1,.06),r*r),top=r<.35?vec3(.045):r<.6?vec3(.22,.23,.25):r<.85?vec3(.62,.63,.64):vec3(.1,.12,.16),leg=q<.6?vec3(.03,.032,.04):vec3(.17,.18,.2);
  vC=k<.5?skin:k<1.5?hair:k<2.5?top:k<3.5?leg:vec3(.03);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const MAN_F=`varying vec3 vC;varying float vA,vD;${V_WORLD}uniform vec3 uAmb;${LIGHT}
void main(){if(hash(floor(gl_FragCoord.xy))>smoothstep(.75,1.5,vD))discard;   // people step out of the way of the camera
  vec3 n=normalize(vN);float s=max(0.,dot(n,uSun));if(s>0.)s*=sunAt(vP);
  vec3 c=vC*(uAmb*(.62+.38*n.y)*mix(.7,1.,smoothstep(0.,1.,vA))+uSunC*uSunK*s);gl_FragColor=finish(air(c,vP));}`;
const BLOB_V=`attribute vec4 iP;attribute vec4 iQ;varying vec2 vU;${V_WORLD}void main(){vU=position.xz;vec3 p=vec3(position.x*.42,.012,position.z*.42);vP=p+iP.xyz;if(iQ.w>.5)vP.y-=.0;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const BLOB_F=`varying vec2 vU;${V_WORLD}void main(){float d=length(vU);gl_FragColor=vec4(.12,.13,.16,.42*pow(max(0.,1.-d),1.6));}`;
const MOTE_V=`attribute float aS;uniform float uT,uPx;varying float vA;${V_WORLD}
void main(){vec3 p=position+vec3(sin(uT*.11+aS*40.),sin(uT*.07+aS*70.)*.8-0.,cos(uT*.09+aS*55.))*.8;vP=p;vN=vec3(0.,1.,0.);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
  vA=smoothstep(.4,1.5,-m.z)*(1.-smoothstep(9.,20.,-m.z))*(.6+.4*sin(uT*.6+aS*90.));gl_PointSize=clamp(uPx*.012/max(.3,-m.z),1.,5.);}`;
const MOTE_F=`varying float vA;${V_WORLD}${LIGHT}void main(){float d=length(gl_PointCoord-.5)*2.;float a=vA*(1.-d*d)*sunAt(vP);if(a<.02)discard;gl_FragColor=vec4(1.,.985,.95,a*.75*(1.-uVeil));}`;
// Open book: a page with its own soft light and the dip towards the middle.
const PAGE_V=`varying vec2 vUv;varying vec3 vN;varying float vX;uniform float uFlip,uW,uSide,uArch;
void main(){vUv=uv;vec3 p=position;float x=uv.x;vec3 n=vec3(0.,0.,1.);
  if(uSide<.5){float f=uFlip,ph=f*3.14159+sin(f*3.14159)*.75*(x-.45),c=cos(ph),s=sin(ph),L=x*uW;p.x=c*L;p.z=s*L+.013*(1.-exp(-x*14.))*(1.-.6*x)+.0006;n=vec3(-s,0.,c);}
  else if(uArch>0.){float e=exp(-x*14.);p.z+=uArch*(1.-e)*(1.-.55*x);n=normalize(vec3(-(uArch*(14.*e*(1.-.55*x)-.55*(1.-e)))/uW*sign(position.x+1e-6),0.,1.));}
  vX=x;vN=normalize((modelViewMatrix*vec4(n,0.)).xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const PAGE_F=`varying vec2 vUv;varying vec3 vN;varying float vX;uniform sampler2D map,map2;uniform vec3 uCol;uniform float uKind,uSide,uShade;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 n=normalize(vN);vec3 c=uCol;bool back=uSide<.5&&!gl_FrontFacing;
  if(uKind>.5){vec2 u=vUv;if(back)u.x=1.-u.x;c=pow((back?texture2D(map2,u):texture2D(map,u)).rgb,vec3(2.2));}
  if(back)n=-n;
  float l=.70+.38*max(0.,dot(n,normalize(vec3(-.35,.6,.72))));if(uKind>.5&&uSide<1.5)l*=1.-.34*exp(-vX*11.);
  if(uKind<.5)l*=.94+.1*hash(floor(vUv*vec2(240.,340.)));
  c*=l*uShade;gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}`;

// ------------------------------------------------------------------ the data as books
// What that many tokens would be on paper, at about three words to four tokens and 250 words to a page.
const PAPER={1:'about one word',10:'about one short sentence',100:'about one paragraph',1e3:'about three pages',1e4:'about a 30-page story',1e5:'about a 300-\u2060page novel',1e6:'about ten 300-\u2060page novels',1e7:'about a hundred 300-\u2060page novels'};
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// Session colours by rank, like good cloth bindings. Everything past the twelfth gets a quiet tint.
const INKS=['#d63a24','#1d4e9e','#f0a81c','#1c7355','#ef8fa4','#2a9fb0','#6a2c55','#ee6b2d','#8fb9dc','#8c9a2f','#1f2a44','#b5503f'];
const QUIET=['#a9bccb','#cdbfa6','#a9bdab','#cfb2b0','#b5b0c8','#92a6b5','#dad3c2'];
const bound=(a,b,x)=>Math.max(a,Math.min(b,x));

// Turns a period into a list of books in time order. Every session gets its own count to within one book, the leftover
// books go to the largest remainders, and so the library as a whole is exact too.
const shelve=(P,UNIT)=>{
  const rnd=rng(11),runs=[],due=P.sessions.map(s=>({k:s.k,n:Math.floor(s.t/UNIT),f:s.t/UNIT%1})),own=new Map();let done=0,rest=Math.round(P.tokens/UNIT)-due.reduce((q,s)=>q+s.n,0);
  for(const s of due.sort((p,q)=>q.f-p.f))if(rest-->0)s.n++;
  for(const s of due)own.set(s.k,{n:s.n,t:P.sessions[P.rank.get(s.k)].t||1,sum:0,done:0});
  for(const [di,day] of P.days.entries()){
    const parts=day.rows.slice().sort((a,b)=>b.t-a.t).map(r=>{const o=own.get(r.s);o.sum+=r.t;const n=Math.round(o.sum/o.t*o.n)-o.done;o.done+=n;done+=n;return {r,n}}).filter(x=>x.n);
    // Large sessions are split into stretches with the small ones between them, the way a real shelf ends up.
    const bits=[];for(const p of parts){let n=p.n;while(n>0){const k=Math.min(n,Math.round(260+rnd()*420));bits.push([n===p.n&&p===parts[0]?-1:rnd(),p.r,k]);n-=k}}
    bits.sort((a,b)=>a[0]-b[0]);for(const [,r,n] of bits)runs.push({di,r,n});
  }
  const n=done,B={n,day:new Uint16Array(n),row:new Array(n),num:new Uint32Array(n),t:new Float32Array(n),h:new Float32Array(n),dp:new Float32Array(n),seed:new Float32Array(n),tone:new Float32Array(n),
    u:new Float32Array(n),y:new Float32Array(n),a:new Float32Array(n),set:new Float32Array(n),cell:new Uint32Array(n),count:new Map()};
  let i=0;for(const {di,r,n:k} of runs){let left=0,h=0,sd=0,tone=0,th=0;
    for(let j=0;j<k;j++,i++){
      if(!left){left=2+Math.floor(rnd()**2*26);h=.195+rnd()*.085;sd=rnd()*.999;tone=rnd();th=.024+rnd()*.022}   // a set shares its size and binding
      left--;const c=(B.count.get(r.s)||0)+1;B.count.set(r.s,c);
      B.day[i]=di;B.row[i]=r;B.num[i]=c;B.h[i]=h*(.985+rnd()*.03);B.t[i]=th*(.86+rnd()*.32);B.dp[i]=.16+h*.1;B.seed[i]=sd;B.tone[i]=tone*.8+rnd()*.2;
    }}
  return B;
};
// Puts the books on the shelves of a building whose ground floor hall has half width a0. Bays fill left to right,
// shelves top to bottom, walls clockwise, floors upwards. Returns null if they do not fit.
const stack=(B,G,a0,write)=>{
  const rnd=rng(5),own=rng(6),cells=[];let i=0;const n=B.n,{t,h}=B;
  for(let f=0;f<G.N;f++){const w=a0+f*G.step+G.depth,nb=Math.floor((2*w-2*G.edge)/.94),bw=(2*w-2*G.edge)/nb,inner=bw-.02;
    for(let s=0;s<4;s++)for(let b=0;b<nb;b++)for(let r=G.R-1;r>=0;r--){
      if(i>=n&&!write)return true;
      const i0=i,x0=-w+G.edge+b*bw+.01,y0=G.foot+r*G.pitch+G.board,fill=rnd(),room=inner*(fill<.72?1:fill<.9?.94:.8),odd=rnd();let x=0;
      // now and then the end of a shelf holds a flat pile
      const flat=odd<.045?3+Math.floor(rnd()*4):0,lie=flat?.3:0;
      while(i<n&&x+t[i]<=room-lie-(odd>.9?.05:0)){if(write){B.u[i]=x0+x+t[i]/2;B.y[i]=y0;B.a[i]=0;B.set[i]=.018+own()*.022;B.cell[i]=cells.length}x+=t[i]+.0008;i++}
      if(flat&&x>.3){let yy=0;for(let k=0;k<flat&&i<n;k++){if(yy+t[i]>G.pitch-G.board-.03)break;if(write){B.u[i]=x0+x+.012+h[i];B.y[i]=y0+yy+t[i]/2;B.a[i]=Math.PI/2;B.set[i]=.02+own()*.03;B.cell[i]=cells.length}yy+=t[i]+.0008;i++}}
      else if(odd>.9&&i<n&&x>.2&&x+t[i]+.05<inner){const a=.12+rnd()*.12;if(write){B.u[i]=x0+x+t[i]/2*Math.cos(a)+h[i]*Math.sin(a);B.y[i]=y0+t[i]/2*0;B.a[i]=a;B.set[i]=.02+own()*.02;B.cell[i]=cells.length}i++}
      if(write)cells.push({f,s,b,r,i0,i1:i,x0,bw});
    }}
  return i>=n?(write?cells:true):null;
};

// ------------------------------------------------------------------ light
// The hall is the same on all four sides, so one eighth of it is enough: rays are traced from a grid of points on
// every floor, ceiling, wall and slab edge, and the light is passed around a few times. That gives the soft shade.
const F=0,C=1,W=2,E=3,NU=14,NV=7;
const bake=(G,sun,tint)=>{
  const {N,a,w,y,th,H,s}=G,len=N*4*NU*NV,node=(n,k,u,v)=>((n*4+k)*NV+v)*NU+u;
  const uOf=i=>{const t=i/(NU-1);return .985*(1-(1-t)**1.5)},iOfU=u=>(1-(1-bound(0,1,u/.985))**(1/1.5))*(NU-1);
  const span=(n,k)=>k===F?[n?a[n]:0,w[n]]:k===C?[n<N-1?a[n+1]:s-.01,w[n]]:k===W?[0,(n<N-1?y[n+1]-th:H)-y[n]]:[-th,0];
  const hit={t:0,k:-1,n:0,side:0,x:0,y:0,along:0,v:0};
  const trace=(ox,oy,oz,dx,dy,dz)=>{
    let best=1e9,k=-1,hn=0;const e=1e-4;
    if(dy>0){const t=(H-oy)/dy;if(t>e){best=t;const m=Math.max(Math.abs(ox+dx*t),Math.abs(oz+dz*t));k=m<s?9:C;hn=N-1}}
    for(let n=0;n<N;n++){
      if(dy<0){const t=(y[n]-oy)/dy;if(t>e&&t<best){const m=Math.max(Math.abs(ox+dx*t),Math.abs(oz+dz*t));if(m<=w[n]&&(n===0||m>=a[n])){best=t;k=F;hn=n}}}
      else if(n&&dy>0){const t=(y[n]-th-oy)/dy;if(t>e&&t<best){const m=Math.max(Math.abs(ox+dx*t),Math.abs(oz+dz*t));if(m>=a[n]&&m<=w[n]){best=t;k=C;hn=n-1}}}
      for(let q=0;q<2;q++){const o=q?oz:ox,d=q?dz:dx,o2=q?ox:oz,d2=q?dx:dz;if(Math.abs(d)<1e-7)continue;const sg=d>0?1:-1;
        if(n){const t=(sg*a[n]-o)/d;if(t>e&&t<best){const yy=oy+dy*t;if(yy<=y[n]&&yy>=y[n]-th&&Math.abs(o2+d2*t)<=a[n]){best=t;k=E;hn=n}}}
        const t=(sg*w[n]-o)/d;if(t>e&&t<best){const yy=oy+dy*t;if(yy>=y[n]&&yy<=(n<N-1?y[n+1]-th:H)&&Math.abs(o2+d2*t)<=w[n]+.001){best=t;k=W;hn=n}}}
    }
    hit.t=best;hit.k=k;hit.n=hn;if(k<0)return hit;
    const x=ox+dx*best,yy=oy+dy*best,z=oz+dz*best,ax=Math.abs(x),az=Math.abs(z);
    if(k===W||k===E){hit.along=Math.min(ax,az);hit.v=yy-y[hn];hit.y=yy-y[hn];hit.side=az>=ax?(z<0?0:2):(x>0?1:3);hit.x=[x,z,-x,-z][hit.side]}
    else{hit.along=Math.min(ax,az);hit.v=Math.max(ax,az)}
    return hit;
  };
  const near=h=>{const sp=span(h.n,h.k);return node(h.n,h.k,Math.round(iOfU(h.along/w[h.n])),Math.round(bound(0,1,(h.v-sp[0])/(sp[1]-sp[0]||1))*(NV-1)))};
  const RAYS=160,dirs=[];for(let i=0;i<RAYS;i++){const u=(i+.5)/RAYS;let v=0,f=.5,j=i;while(j){v+=f*(j&1);j>>=1;f/=2}const r=Math.sqrt(u);dirs.push([r*Math.cos(6.2832*v),r*Math.sin(6.2832*v),Math.sqrt(1-u)])}
  const frame=(k)=>k===F?[[1,0,0],[0,0,1],[0,1,0]]:k===C?[[1,0,0],[0,0,1],[0,-1,0]]:[[1,0,0],[0,1,0],[0,0,1]];
  const hits=new Int32Array(len*RAYS),alb=new Float32Array(len*3),I=new Float32Array(len*3),S=new Float32Array(len),skyC=[.95,.985,1.03],sunC=[1,.93,.82];
  for(let n=0;n<N;n++)for(let k=0;k<4;k++){const sp=span(n,k),[tx,ty,tn]=frame(k);
    for(let v=0;v<NV;v++)for(let u=0;u<NU;u++){const p=node(n,k,u,v),vv=T.mix(sp[0],sp[1],bound(.02,.98,v/(NV-1))),al=uOf(u)*(k===E?a[n]:w[n]);
      const pos=k===F?[al,y[n]+.01,-vv]:k===C?[al,y[n]+span(n,W)[1]-.01,-vv]:k===W?[al,y[n]+vv,-w[n]+.01]:[al,y[n]+vv,-a[n]+.01];
      for(let i=0;i<RAYS;i++){const d=dirs[i],h=trace(...pos,tx[0]*d[0]+ty[0]*d[1]+tn[0]*d[2],tx[1]*d[0]+ty[1]*d[1]+tn[1]*d[2],tx[2]*d[0]+ty[2]*d[1]+tn[2]*d[2]);hits[p*RAYS+i]=h.k===9||h.k<0?-1:near(h)}
      const shelf=k===W&&vv<G.foot+G.R*G.pitch;for(let c=0;c<3;c++)alb[p*3+c]=shelf?.42+.2*tint[n][c]:.87;
      // average direct sun over the eight mirror images of this point
      let q=0;for(let m=0;m<8;m++){const mx=m&1?-1:1,sw=m>>1;let X=pos[0]*mx,Z=pos[2],nx=tn[0]*mx,nz=tn[2];for(let r=0;r<sw;r++){[X,Z]=[-Z,X];[nx,nz]=[-nz,nx]}
        const nl=nx*sun.x+tn[1]*sun.y+nz*sun.z;if(nl>0&&trace(X,pos[1],Z,sun.x,sun.y,sun.z).k===9)q+=nl*.7}S[p]=q/8*G.sunI;
    }}
  for(let pass=0;pass<6;pass++){const J=new Float32Array(len*3);
    for(let p=0;p<len;p++){let r=0,g=0,b=0;for(let i=0;i<RAYS;i++){const h=hits[p*RAYS+i];if(h<0){r+=skyC[0];g+=skyC[1];b+=skyC[2]}else{const q=S[h];r+=alb[h*3]*(I[h*3]+q*sunC[0]);g+=alb[h*3+1]*(I[h*3+1]+q*sunC[1]);b+=alb[h*3+2]*(I[h*3+2]+q*sunC[2])}}J[p*3]=r/RAYS;J[p*3+1]=g/RAYS;J[p*3+2]=b/RAYS}
    I.set(J)}
  // smooth along the wall
  const J=I.slice();for(let q=0;q<N*4*NV;q++)for(let u=0;u<NU;u++)for(let c=0;c<3;c++){const at=j=>J[(q*NU+bound(0,NU-1,j))*3+c];I[(q*NU+u)*3+c]=(at(u-1)+at(u)*2+at(u+1))/4}
  const out=[0,0,0];
  const at=(n,k,along,v)=>{const sp=span(n,k),fu=iOfU(Math.abs(along)/(k===E?a[n]:w[n])),fv=bound(0,1,(v-sp[0])/(sp[1]-sp[0]||1))*(NV-1),u0=Math.min(NU-2,fu|0),v0=Math.min(NV-2,fv|0),x=fu-u0,z=fv-v0;
    const p=node(n,k,u0,v0)*3,q=p+NU*3;for(let c=0;c<3;c++)out[c]=(I[p+c]*(1-x)+I[p+3+c]*x)*(1-z)+(I[q+c]*(1-x)+I[q+3+c]*x)*z;return out};
  // light at any free point, for stairs
  const free=(px,py,pz,nx,ny,nz)=>{const r=[0,0,0],up=Math.abs(ny)>.9?[1,0,0]:[0,1,0];let tx=[up[1]*nz-up[2]*ny,up[2]*nx-up[0]*nz,up[0]*ny-up[1]*nx];const l=Math.hypot(...tx);tx=tx.map(v=>v/l);const ty=[ny*tx[2]-nz*tx[1],nz*tx[0]-nx*tx[2],nx*tx[1]-ny*tx[0]];
    let m=0;for(let i=0;i<RAYS;i+=2){const d=dirs[i],h=trace(px,py,pz,tx[0]*d[0]+ty[0]*d[1]+nx*d[2],tx[1]*d[0]+ty[1]*d[1]+ny*d[2],tx[2]*d[0]+ty[2]*d[1]+nz*d[2]);m++;
      if(h.k===9||h.k<0)for(let c=0;c<3;c++)r[c]+=skyC[c];else{const q=near(h);for(let c=0;c<3;c++)r[c]+=alb[q*3+c]*(I[q*3+c]+S[q]*sunC[c])}}
    return r.map(v=>v/m)};
  return {trace,at,free,span};
};

// ------------------------------------------------------------------ the world
WORLDS.push({key:'library',label:'Library',bg:'#e9ecee',fg:'#15181c',on:'#fff',make(el,P){
  const S=T.stage(el,{fov:58,shadows:false}),{r,scene,cam}=S;r.sortObjects=true;cam.near=.03;cam.far=140;cam.rotation.order='YXZ';r.setClearColor('#eef0f1',1);
  const trash=[],keep=x=>(trash.push(x),x),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  let w=1,h=1,time=0;

  // ---- building sized to its books
  const UNIT=T.unit(P.tokens,1e5,3000,2.2e5),B=shelve(P,UNIT),big=B.n>8e4,G={N:big?7:B.n>36e3?5:4,R:big?7:B.n>36e3?6:5,step:1.25,depth:2.45,edge:.5,foot:.14,pitch:.335,board:.022,th:.42,sunI:2.3};
  G.fh=G.foot+G.R*G.pitch+(big?.86:1.1)+G.th;
  // A small collection gets fewer floors, so that every floor has something to read.
  let lo=1,hi=20;if(!big)for(const [n,r2] of [[G.N,G.R],[3,5],[3,4],[2,4],[2,3]]){G.N=n;G.R=r2;G.fh=G.foot+r2*G.pitch+1.1+G.th;lo=n>3?1:1.7;if(!stack(B,G,n>3?1.4:1.7,false))break}
  for(let i=0;i<16;i++){const m=(lo+hi)/2;if(stack(B,G,m,false))hi=m;else lo=m}
  const N=G.N,cells=stack(B,G,hi,true),A0=hi;
  G.a=[];G.w=[];G.y=[];for(let n=0;n<N;n++){G.a.push(A0+n*G.step);G.w.push(A0+n*G.step+G.depth)}for(let n=0;n<=N;n++)G.y.push(n*G.fh);
  G.s=G.w[N-1];G.H=G.y[N]+.5;const {a,w:wd,y:yf,H}=G,shelfTop=G.foot+G.R*G.pitch;
  const sun=V(.40,.74,.64).normalize();
  // walls run clockwise as you stand in the hall: right and out for each
  const RT=[[1,0],[0,1],[-1,0],[0,-1]],OUT=[[0,-1],[1,0],[0,1],[-1,0]],at=(s,x,y,o)=>[RT[s][0]*x+OUT[s][0]*o,y,RT[s][1]*x+OUT[s][1]*o];

  // ---- colours
  const srgb=c=>{const k=new THREE.Color(c);return [k.r,k.g,k.b]},ink=s=>INKS[P.rank.get(s)]||QUIET[s%QUIET.length];
  const hsl={},tone=new THREE.Color(),colorOf=i=>{const s=B.row[i].s,q=B.tone[i],top=P.rank.get(s)<12;tone.set(ink(s)).getHSL(hsl);
    // every binding is a little different, but still plainly its session's colour
    const d=(q-.5);return tone.setHSL((hsl.h+d*(top?.028:.02)+1)%1,bound(0,1,hsl.s*(1+(B.seed[i]-.5)*.22)),bound(0,1,hsl.l*(1+Math.sin(q*19)*(top?.17:.06))))};
  const tint=[],cellStart=new Map();
  for(let n=0;n<N;n++)tint.push([0,0,0,0]);
  for(const [ci,c] of cells.entries())cellStart.set(((c.f*4+c.s)*64+c.b)*8+c.r,ci);
  const rgb=new Uint8Array(B.n*3);
  for(let i=0;i<B.n;i++){const k=colorOf(i),f=tint[cells[B.cell[i]].f];rgb[i*3]=k.r*255;rgb[i*3+1]=k.g*255;rgb[i*3+2]=k.b*255;f[0]+=k.r**2.2;f[1]+=k.g**2.2;f[2]+=k.b**2.2;f[3]++}
  for(const f of tint)for(let c=0;c<3;c++)f[c]=f[3]?f[c]/f[3]:.7;
  const L=bake(G,sun,tint);

  // ---- shared shader inputs
  const fin=2*G.s/Math.round(2*G.s/1.9);
  const U={uSun:{value:sun},uSunC:{value:V(1,.925,.80).multiplyScalar(G.sunI)},uRoof:{value:new THREE.Vector4(H,G.s,sun.x/sun.y,sun.z/sun.y)},uBody:{value:new THREE.Vector4(A0,G.step,G.fh,G.th)},
    uFin:{value:new THREE.Vector4(fin,.7,N-1,1.2/2048)},uShM:{value:new THREE.Matrix4()},uSh:{value:null},uVeil:{value:0},uSunK:{value:1},uShOn:{value:0},uSeed:{value:0},uExp:{value:1.25},uT:{value:0},uPx:{value:700},
    uFill:{value:1e9},uFillW:{value:1},uHide:{value:-9},uHover:{value:-9},uHoverK:{value:0},uOnly:{value:-1},uOnlyK:{value:0},uPitch:{value:G.pitch}};
  const mat=(vs,fs,u,o)=>keep(new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{...U,...u},extensions:{derivatives:true,shaderTextureLOD:true},...o}));

  // ---- mesh building: everything architectural is quads with baked light in the corners
  const maker=()=>{const p=[],n=[],l=[],m=[],ix=[];
    const quad=(A,Bq,Cq,D,nn,lA,lB,lC,lD,k)=>{const i=p.length/3;p.push(...A,...Bq,...Cq,...D);for(let q=0;q<4;q++){n.push(...nn);m.push(k)}l.push(...lA,...lB,...lC,...lD);
      const ux=Bq[0]-A[0],uy=Bq[1]-A[1],uz=Bq[2]-A[2],vx=Cq[0]-A[0],vy=Cq[1]-A[1],vz=Cq[2]-A[2],f=(uy*vz-uz*vy)*nn[0]+(uz*vx-ux*vz)*nn[1]+(ux*vy-uy*vx)*nn[2];
      f>0?ix.push(i,i+1,i+2,i,i+2,i+3):ix.push(i,i+2,i+1,i,i+3,i+2)};
    // box from a corner and three edge vectors, one light per face
    const box=(o,ex,ey,ez,li,k)=>{const add=(...v)=>v.reduce((q,t)=>[q[0]+t[0],q[1]+t[1],q[2]+t[2]]),nm=(v,s)=>{const d=Math.hypot(...v)*s;return v.map(c=>c/d)};
      for(const [e,f,g] of [[ex,ey,ez],[ey,ez,ex],[ez,ex,ey]]){let c=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];if(c[0]*g[0]+c[1]*g[1]+c[2]*g[2]<0)c=c.map(v=>-v);
        for(const sg of [0,1]){const nn=nm(c,sg?1:-1),b=sg?add(o,g):o,q=typeof li==='function'?li(nn,b):li;quad(b,add(b,e),add(b,e,f),add(b,f),nn,q,q,q,q,k)}}};
    const mesh=mt=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Int8BufferAttribute(n.map(v=>Math.round(v*127)),3,true));g.setAttribute('aL',new THREE.Float32BufferAttribute(l,3));g.setAttribute('aM',new THREE.Uint8BufferAttribute(m,1));g.setIndex(ix);
      const q=new THREE.Mesh(g,mt);q.frustumCulled=false;return q};
    return {quad,box,mesh,p,l,m}};
  const archM=mat(ARCH_V,ARCH_F),arch=maker(),steps=maker(),lit=(n,k,x,v,f=1)=>L.at(n,k,x,v).map(q=>q*f);
  const grid=(n,k,s,nu,nv,m,pos,nn)=>{for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([p,q])=>pos(p/nu,q/nv));arch.quad(...c.map(q=>at(s,q[0],q[1],q[2])),nn(s),...c.map(q=>lit(n,k,Math.min(Math.abs(q[0]),k===W||k===E?1e9:q[2]),k===W?q[1]-yf[n]:k===E?q[1]-yf[n]:Math.max(Math.abs(q[0]),q[2]))),m)}};
  const UP=()=>[0,1,0],DN=()=>[0,-1,0],IN=s=>[-OUT[s][0],0,-OUT[s][1]],ease=t=>{const q=Math.abs(t*2-1);return (t<.5?-1:1)*(1-(1-q)**1.5)};
  const pool=Math.min(3.4,A0*.5),rim=.46,rimH=.42;
  for(let n=0;n<N;n++)for(let s=0;s<4;s++){
    const inn=n?a[n]:pool+rim,ceil=n<N-1?yf[n+1]-G.th:H,ci=n<N-1?a[n+1]:G.s-.001,co=wd[n],NUq=24;
    grid(n,F,s,NUq,7,1,(u,v)=>{const o=T.mix(inn,co,v);return [ease(u)*o,yf[n],o]},UP);
    if(n<N-1)grid(n,C,s,NUq,5,0,(u,v)=>{const o=T.mix(ci,wd[n]+.4,v);return [ease(u)*o,ceil,o]},DN);
    if(n)grid(n,E,s,NUq,2,0,(u,v)=>[ease(u)*a[n],yf[n]-G.th*(1-v),a[n]],IN);
    // flush wall above the shelves, below them and at the corners
    grid(n,W,s,NUq,5,0,(u,v)=>[ease(u)*co,T.mix(yf[n]+shelfTop+G.board,ceil,v),co],IN);
    grid(n,W,s,NUq,1,0,(u,v)=>[ease(u)*co,yf[n]+v*G.foot,co],IN);
    for(const q of [-1,1])grid(n,W,s,1,5,0,(u,v)=>[q*T.mix(co-G.edge,co,u),T.mix(yf[n]+G.foot,yf[n]+shelfTop+G.board,v),co],IN);
    // shelves
    const nb=Math.floor((2*co-2*G.edge)/.94),bw=(2*co-2*G.edge)/nb,x0=-co+G.edge,back=.27,RTs=[RT[s][0],0,RT[s][1]],LTs=RTs.map(v=>-v);
    for(let b=0;b<nb;b++){const xa=x0+b*bw,xb=xa+bw,xm=(xa+xb)/2;
      for(let q=0;q<=G.R;q++){const y0=G.foot+q*G.pitch,l=lit(n,W,xm,y0),k=f=>l.map(v=>v*f),c=[k(1),k(1)],Y=yf[n]+y0;
        arch.quad(at(s,xa,Y,co),at(s,xb,Y,co),at(s,xb,Y+G.board,co),at(s,xa,Y+G.board,co),IN(s),...c,...c,2);
        if(q<G.R)arch.quad(at(s,xa,Y+G.board,co),at(s,xb,Y+G.board,co),at(s,xb,Y+G.board,co+back),at(s,xa,Y+G.board,co+back),UP(),k(.8),k(.8),k(.28),k(.28),2);
        if(q)arch.quad(at(s,xa,Y,co),at(s,xb,Y,co),at(s,xb,Y,co+back),at(s,xa,Y,co+back),DN(),k(.6),k(.6),k(.16),k(.16),2)}
      const lA=lit(n,W,xm,.4),lB=lit(n,W,xm,shelfTop),ya=yf[n]+G.foot,yb=yf[n]+shelfTop,z=(c,f)=>c.map(v=>v*f);
      arch.quad(at(s,xa,ya,co+back),at(s,xb,ya,co+back),at(s,xb,yb,co+back),at(s,xa,yb,co+back),IN(s),z(lA,.4),z(lA,.4),z(lB,.4),z(lB,.4),2);
      for(const [xx,nn] of [[xa+.01,RTs],[xb-.01,LTs]]){arch.quad(at(s,xx,ya,co),at(s,xx,yb,co),at(s,xx,yb,co+back),at(s,xx,ya,co+back),nn,z(lA,.6),z(lB,.6),z(lB,.2),z(lA,.2),2)}
      arch.quad(at(s,xa-.01,ya,co-.001),at(s,xa+.01,ya,co-.001),at(s,xa+.01,yb,co-.001),at(s,xa-.01,yb,co-.001),IN(s),lA,lA,lB,lB,2);
    }
  }
  // glass roof grid
  for(let i=0;i<=Math.round(2*G.s/fin);i++){const q=-G.s+i*fin,l=n=>n[1]<-.5?[.62,.64,.67]:[.94,.96,.98];
    arch.box([q-.05,H-.7,-G.s],[.1,0,0],[0,.7,0],[0,0,2*G.s],l,0);arch.box([-G.s,H-.7,q-.05],[2*G.s,0,0],[0,.7,0],[0,0,.1],l,0)}
  // pool rim, which is also the bench
  for(let s=0;s<4;s++){const o=pool+rim,l=f=>[f,f,f*1.01],g=lit(0,F,0,o,.9),i=lit(0,F,0,pool,.7);
    arch.quad(at(s,-pool,rimH,pool),at(s,pool,rimH,pool),at(s,o,rimH,o),at(s,-o,rimH,o),UP(),...[0,1,2,3].map(()=>lit(0,F,0,o,1.03)),0);
    arch.quad(at(s,-o,0,o),at(s,o,0,o),at(s,o,rimH,o),at(s,-o,rimH,o),IN(s).map(v=>-v),...[.55,.55,.85,.85].map(f=>g.map(v=>v*f)),0);
    arch.quad(at(s,-pool,0,pool),at(s,pool,0,pool),at(s,pool,rimH,pool),at(s,-pool,rimH,pool),IN(s),i,i,g,g,0)}

  // ---- stairs, glass and rails
  const gp=[],gn=[],gu=[],gi=[],pane=(A,Bq,Cq,D,nn,u0,u1)=>{const i=gp.length/3;gp.push(...A,...Bq,...Cq,...D);for(let q=0;q<4;q++)gn.push(...nn);gu.push(u0,0,u1,0,u1,1,u0,1);gi.push(i,i+1,i+2,i,i+2,i+3)};
  const dark=[.5,.52,.55],rail=(M,A,Bq,t=.03)=>{const d=[Bq[0]-A[0],Bq[1]-A[1],Bq[2]-A[2]],l=Math.hypot(d[0],d[2])||1,sd=[-d[2]/l*t,0,d[0]/l*t];M.box([A[0]-sd[0]/2,A[1]-t/2,A[2]-sd[2]/2],d,[0,t,0],sd,dark,3)};
  // posts tie every handrail to what it stands on, so none of them can read as a loose line
  const post=(M,x,y0,z,y1,t=.022)=>M.box([x-t/2,y0,z-t/2],[t,0,0],[0,y1-y0,0],[0,0,t],dark,3);
  const railed=(M,A,Bq,h2=1.04)=>{const n=Math.max(1,Math.round(Math.hypot(Bq[0]-A[0],Bq[2]-A[2])/1.15));rail(M,[A[0],A[1]+h2,A[2]],[Bq[0],Bq[1]+h2,Bq[2]]);for(let i=0;i<=n;i++)post(M,T.mix(A[0],Bq[0],i/n),A[1],T.mix(A[2],Bq[2],i/n),A[1]+h2)};
  const landings=[],landing=(c,e,f)=>{const X=[c[0],e[0],f[0]],Z=[c[2],e[2],f[2]];landings.push([Math.min(...X),Math.max(...X),c[1]-.05,c[1]+1.25,Math.min(...Z),Math.max(...Z)])};
  const gaps=new Map(),hidden=new Map(),gap=(n,s,x0,x1)=>{const k=n*4+s;(gaps.get(k)||gaps.set(k,[]).get(k)).push([Math.min(x0,x1),Math.max(x0,x1)])};
  const flights=[];
  const flight=(A,Bq,width,open)=>{ // A and Bq are the middle of the first and last nosing
    const dx=Bq[0]-A[0],dz=Bq[2]-A[2],run=Math.hypot(dx,dz),rise=Bq[1]-A[1],d=[dx/run,0,dz/run],q=[-d[2]*width/2,0,d[0]*width/2],n=Math.round(rise/.172),tr=run/n,rs=rise/n;
    flights.push({A,B:Bq,d,run,rise,width});
    const P3=(t,y,o)=>[A[0]+d[0]*t+q[0]*o,A[1]+y,A[2]+d[2]*t+q[2]*o],free=[0,.5,1].map(k=>{const c=P3(k*run,k*rise,0);return [[0,1,0],[0,-1,0],[q[0]*2/width,0,q[2]*2/width],[-q[0]*2/width,0,-q[2]*2/width],[-d[0],0,-d[2]]].map((nn,j)=>L.free(c[0]+nn[0]*(j===2||j===3?width*.6:0),c[1]+(j===1?-.3:.1),c[2]+nn[2]*(j===2||j===3?width*.6:0),...nn))});
    const li=(k,j,f=1)=>{const u=k*2,i=Math.min(1,u|0),z=u-i;return [0,1,2].map(c=>T.mix(free[i][j][c],free[i+1][j][c],z)*f)};
    const sof=t=>t/run*rise-.17;
    for(let i=0;i<n;i++){const t0=i*tr,t1=t0+tr,yt=(i+1)*rs,k=(i+.5)/n,b0=Math.max(sof(t0),-.42),b1=sof(t1);
      const up=li(k,0),fr=li(k,4),dn=li(k,1);
      steps.quad(P3(t0,yt,-1),P3(t1,yt,-1),P3(t1,yt,1),P3(t0,yt,1),[0,1,0],up,up.map(v=>v*.82),up.map(v=>v*.82),up,4);
      steps.quad(P3(t0,yt-rs,-1),P3(t0,yt,-1),P3(t0,yt,1),P3(t0,yt-rs,1),[-d[0],0,-d[2]],fr.map(v=>v*.7),fr,fr,fr.map(v=>v*.7),4);
      steps.quad(P3(t0,b0,-1),P3(t1,b1,-1),P3(t1,b1,1),P3(t0,b0,1),[0,-1,0],dn,dn,dn,dn,4);
      for(const o of [-1,1]){const sl=li(k,o>0?2:3);steps.quad(P3(t0,b0,o),P3(t1,b1,o),P3(t1,yt,o),P3(t0,yt,o),[q[0]*2/width*o,0,q[2]*2/width*o],sl,sl,sl,sl,4)}}
    for(const o of [-1,1]){const e=.96*o,nn=[q[0]*2/width,0,q[2]*2/width];pane(P3(0,.05,e),P3(run,rise+.05,e),P3(run,rise+1.02,e),P3(0,1.02,e),nn,0,run);rail(steps,P3(0,1.04,e),P3(run,rise+1.04,e));
      for(let i=0;i<=n;i+=3){const j=Math.min(n-1,i),t=(j+.5)*tr,c=P3(t,0,e);post(steps,c[0],A[1]+(j+1)*rs-.01,c[2],A[1]+t/run*rise+1.04)}}
  };
  const RUN=G.fh/.172*.272,crosses=[];
  for(let n=0;n<N-1;n++){
    // straight flights along the edge, two per floor, turning a quarter each time so they zigzag up the hall
    for(const s of [n%2,n%2+2]){const dir=(n>>1)%2?-1:1,half=a[n]-.2,x0=dir*Math.max(-half,Math.min(.9,half-RUN-1.1)),x1=x0+dir*RUN,o=a[n]+G.step/2-.02,wdt=G.step-.16;
      flight(at(s,x0,yf[n],o),at(s,x1,yf[n+1],o),wdt);
      const l=[.8,.82,.84],xe=x1+dir*1.05,ln=nn=>L.free(...at(s,(x1+xe)/2,yf[n+1]+(nn[1]>0?.1:-.5),o),...nn);
      const c=at(s,x1,yf[n+1]-.2,o-wdt/2),e=at(s,xe,yf[n+1]-.2,o-wdt/2),f=at(s,x1,yf[n+1]-.2,a[n+1]+.0);steps.box(c,e.map((v,i)=>v-c[i]),[0,.2-.002,0],f.map((v,i)=>v-c[i]),nn=>ln(nn),4);
      const p0=at(s,x1,yf[n+1],o-wdt/2+.02),p1=at(s,xe,yf[n+1],o-wdt/2+.02),p2=at(s,xe,yf[n+1],a[n+1]),hi=(p,v)=>[p[0],p[1]+v,p[2]];
      pane(p0,p1,hi(p1,1.02),hi(p0,1.02),IN(s),0,1.05);pane(p1,p2,hi(p2,1.02),hi(p1,1.02),[RT[s][0],0,RT[s][1]],0,1);railed(steps,p0,p1);railed(steps,p1,p2);landing(c,e,f);
      gap(n+1,s,x1,xe);hidden.set((n+1)*4+s,[Math.min(x0,xe),Math.max(x0,xe)])}
    // and one that cuts across a corner of the open hall
    if(n>0){const s=(n*3+1)%4,t=(s+1)%4,cut=Math.min(a[n]*.95,5.1),xs=a[n]-cut,xt=-(a[n+1]-cut);
      const A=at(s,xs,yf[n],a[n]-.35),Bq=at(t,xt,yf[n+1],a[n+1]-.35);flight(A,Bq,1.25);
      for(const [sd,x,o,m] of [[s,xs,a[n],n],[t,xt,a[n+1],n+1]]){const c=at(sd,x-.75,yf[m]-.2,o-.98),e=at(sd,x+.75,yf[m]-.2,o-.98),f=at(sd,x-.75,yf[m]-.2,o+.01),ln=nn=>L.free(...at(sd,x,yf[m]+(nn[1]>0?.1:-.5),o-.5),...nn);
        steps.box(c,e.map((v,i)=>v-c[i]),[0,.198,0],f.map((v,i)=>v-c[i]),ln,4);landing(c,e,f);gap(m,sd,x-.72,x+.72)}}
  }
  for(let n=1;n<N;n++)for(let s=0;s<4;s++){let x=-a[n]-.05;const g=(gaps.get(n*4+s)||[]).sort((p,q)=>p[0]-q[0]),o=a[n]+.05;
    for(const [g0,g1] of [...g,[a[n]+.05,0]]){if(g0>x+.05){pane(at(s,x,yf[n],o),at(s,g0,yf[n],o),at(s,g0,yf[n]+1.02,o),at(s,x,yf[n]+1.02,o),IN(s),x,g0);railed(arch,at(s,x,yf[n],o),at(s,g0,yf[n],o))}x=Math.max(x,g1)}}
  const archMesh=arch.mesh(archM),stairMesh=steps.mesh(archM);scene.add(archMesh,stairMesh);
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));gg.setAttribute('normal',new THREE.Float32BufferAttribute(gn,3));gg.setAttribute('aU',new THREE.Float32BufferAttribute(gu,2));gg.setIndex(gi);
  const glass=new THREE.Mesh(gg,mat(GLASS_V,GLASS_F,{},{transparent:true,depthWrite:false,side:THREE.DoubleSide}));glass.frustumCulled=false;glass.renderOrder=5;scene.add(glass);
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2*G.s,2*G.s).rotateX(Math.PI/2).translate(0,H+.01,0),mat(PLAIN_V,SKY_F));scene.add(sky);

  // ---- lettering: every session name once, then the ten digits, in one texture the spines read from
  const max=r.capabilities.maxTextureSize,nS=P.sessions.length,Tw=Math.min(nS>250?4096:2048,max),// thousands of names need a wider sheet and more columns, so that each stays as large as it can be
    fit=c=>Math.min(Tw/c/15.5,4096/(Math.ceil(nS/c)+1)),cols=nS<=24?1:nS<=90?2:nS<=250?3:Array.from({length:30},(_,i)=>i+3).reduce((a,c)=>fit(c)>fit(a)?c:a),rowsN=Math.ceil(nS/cols)+1,cw=Tw/cols,ch=Math.max(4,fit(cols)|0);
  const tc=document.createElement('canvas');tc.width=Tw;tc.height=ch*rowsN;const tx=tc.getContext('2d');tx.fillStyle='#000';tx.fillRect(0,0,Tw,tc.height);tx.fillStyle='#fff';tx.textBaseline='middle';
  const FONTS=['700 #px "Instrument Sans",Arial','850 #px Anybody,"Arial Black"','600 #px "Instrument Sans",Arial'];
  P.sessions.forEach((s,i)=>{const f=i%3,z=ch*(f===1?.62:.74),t=T.name(s.k),x=(i%cols)*cw,y=(i/cols|0)*ch;tx.font=FONTS[f].replace('#',z);const mw=tx.measureText(t).width,k=Math.min(1,(cw-ch*.3)/mw);tx.save();tx.translate(x+ch*.1,y+ch*.53);tx.scale(k,1);tx.fillText(t,0,0);tx.restore()});
  tx.textAlign='center';tx.font=`700 ${ch*.98}px "Instrument Sans",Arial`;for(let d=0;d<10;d++){tx.save();tx.translate((d+.5)*Tw/16,tc.height-ch*.46);tx.scale(Tw/16/(ch*.80),1);tx.fillText(d,0,0);tx.restore()}
  const lum=c=>{const t=keep(new THREE.CanvasTexture(c));t.format=THREE.LuminanceFormat;t.anisotropy=8;t.generateMipmaps=true;return t};
  const names=lum(tc);
  // how much of its cell each name fills, to find the middle of a printed title
  const wideOf=i=>{const f=i%3;tx.font=FONTS[f].replace('#',ch*(f===1?.62:.74));return Math.min(cw-ch*.3,tx.measureText(T.name(P.sessions[i].k)).width)/cw};

  // ---- books: one instance each, one group per wall so walls behind you cost nothing
  const bookGeo=near=>{const p=[],n=[],ix=[],q=(v,nn)=>{const i=p.length/3;for(const c of v){p.push(...c);n.push(...nn)}ix.push(i,i+1,i+2,i,i+2,i+3)};
    const k=near?6:1;for(let i=0;i<k;i++){const x=-.5+i/k,z=x+1/k;q([[x,0,0],[z,0,0],[z,1,0],[x,1,0]],[0,0,1])}
    q([[-.5,1,0],[.5,1,0],[.5,1,-1],[-.5,1,-1]],[0,1,0]);
    if(near){q([[.5,0,0],[.5,0,-1],[.5,1,-1],[.5,1,0]],[1,0,0]);q([[-.5,0,-1],[-.5,0,0],[-.5,1,0],[-.5,1,-1]],[-1,0,0])}
    return {p:new THREE.Float32BufferAttribute(p,3),n:new THREE.Float32BufferAttribute(n,3),ix}};
  const walls=[],gN=bookGeo(true),gF=bookGeo(false);
  for(let n=0;n<N;n++)for(let s=0;s<4;s++){
    const cs=cells.filter(c=>c.f===n&&c.s===s),i0=cs[0].i0,i1=cs[cs.length-1].i1,m=i1-i0;if(!m)continue;
    const A=new Float32Array(m*4),Bb=new Float32Array(m*4),Cc=new Float32Array(m*4),Li=new Float32Array(m*3);
    for(let j=0;j<m;j++){const i=i0+j;A.set([B.u[i],B.y[i],B.set[i],B.a[i]],j*4);Bb.set([B.t[i],B.h[i],B.dp[i],B.seed[i]],j*4);Cc.set([P.rank.get(B.row[i].s),B.num[i],0,i],j*4);Li.set(L.at(n,W,B.u[i],B.y[i]+.12),j*3)}
    const ia=[['aA',A,4],['aB',Bb,4],['aC',Cc,4],['aL',Li,3]].map(([k,v,c])=>[k,new THREE.InstancedBufferAttribute(v,c)]);ia.push(['aK',new THREE.InstancedBufferAttribute(rgb.slice(i0*3,i1*3),3,true)]);
    const mt=mat(BOOK_V,BOOK_F,{uTxt:{value:names},uCell:{value:new THREE.Vector4(1/cols,1/rowsN,cw/ch,cols)},uCellPx:{value:ch},uAx:{value:V(RT[s][0],0,RT[s][1])},uOut:{value:V(-OUT[s][0],0,-OUT[s][1])},uBase:{value:yf[n]+G.foot+G.board}});
    const mk=g=>{const b=new THREE.InstancedBufferGeometry();b.setAttribute('position',g.p);b.setAttribute('normal',g.n);b.setIndex(g.ix);for(const [k,v] of ia)b.setAttribute(k,v);b.instanceCount=m;b.boundingSphere=new THREE.Sphere(V(0,shelfTop/2,0),Math.hypot(wd[n],shelfTop));
      const q=new THREE.Mesh(b,mt);q.matrix.makeBasis(V(RT[s][0],0,RT[s][1]),V(0,1,0),V(-OUT[s][0],0,-OUT[s][1])).setPosition(...at(s,0,yf[n],wd[n]));q.matrixAutoUpdate=false;scene.add(q);return q};
    walls.push({n,s,near:mk(gN),far:mk(gF)});
  }

  // ---- signs: dates painted on the slab edges, and small plates above the bay where each day starts
  // Where the same date can come round twice, dates carry their year.
  const yearOf=d=>T.date(d,{year:'numeric'}).slice(-4),YR=P.last-P.days[0].k>330&&yearOf(P.last)!==yearOf(P.days[0].k)?{year:'numeric'}:{};
  const range=(p,q,o=YR)=>p===q?T.date(p,o):`${T.date(p,o)} to ${T.date(q,o)}`;
  const floors=[];for(let n=0;n<N;n++){const c=cells.filter(c=>c.f===n&&c.i1>c.i0);if(!c.length)break;const i0=c[0].i0,i1=c[c.length-1].i1-1;floors.push({n,i0,i1,from:P.days[B.day[i0]].k,to:P.days[B.day[i1]].k})}
  const plates=[],seen=new Set();
  {const by=new Map();for(const c of cells){const k=c.f+'-'+c.s+'-'+c.b,l=by.get(k)||by.set(k,{c,i0:c.i0,i1:c.i1}).get(k);l.i0=Math.min(l.i0,c.i0);l.i1=Math.max(l.i1,c.i1)}
    for(const {c,i0,i1} of by.values()){if(i1<=i0)continue;const st=[];for(let d=B.day[i0];d<=B.day[i1-1];d++)if(!seen.has(d)){seen.add(d);st.push(P.days[d].k)}if(st.length)plates.push({c,t:range(st[0],st[st.length-1],{})})}}
  {const wall=plates.length>400,sw=wall?4096:2048,rh=56,pc=wall?16:8,fr=110,H2=N*fr+Math.ceil(plates.length/pc)*rh,c=document.createElement('canvas');c.width=sw;c.height=H2;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,sw,H2);x.fillStyle='#fff';x.textBaseline='middle';
    const p=[],u=[],nn=[],ix=[],put=(s,x0,y0,wx,hy,o,U0,V0,U1,V1)=>{const i=p.length/3;p.push(...at(s,x0,y0,o),...at(s,x0+wx,y0,o),...at(s,x0+wx,y0+hy,o),...at(s,x0,y0+hy,o));for(let q=0;q<4;q++)nn.push(...IN(s));u.push(U0,V1,U1,V1,U1,V0,U0,V0);ix.push(i,i+1,i+2,i,i+2,i+3)};
    // painted dates keep clear of a stair standing in front of them
    const signX=(n,s,wx)=>{const b=hidden.get(n*4+s);if(!b)return -wx/2;const l=b[0]+a[n],g=a[n]-b[1];return bound(-a[n]+.2,a[n]-wx-.2,(l>g?(b[0]-a[n])/2:(b[1]+a[n])/2)-wx/2)};
    for(const f of floors){const t=range(f.from,f.to,{month:'long',...YR});x.font='600 84px "Instrument Sans",Arial';const mw=Math.min(sw,x.measureText(t).width+8);x.fillText(t,4,f.n*fr+fr/2+4,sw-8);
      if(f.n)for(let s=0;s<4;s++){const hy=.30,wx=hy*mw/fr;put(s,signX(f.n,s,wx),yf[f.n]-G.th/2-hy/2,wx,hy,a[f.n]-.004,0,1-f.n*fr/H2,mw/sw,1-(f.n+1)*fr/H2)}}
    x.font='600 40px "Instrument Sans",Arial';plates.forEach((q,i)=>{const X=(i%pc)*sw/pc,Y=N*fr+(i/pc|0)*rh,mw=Math.min(sw/pc-6,x.measureText(q.t).width+6);x.fillText(q.t,X+3,Y+rh/2+2,sw/pc-8);const hy=.115,wx=hy*mw/rh;put(q.c.s,q.c.x0,yf[q.c.f]+shelfTop+G.board+.05,wx,hy,wd[q.c.f]-.003,X/sw,1-Y/H2,(X+mw)/sw,1-(Y+rh)/H2)});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);
    const m=new THREE.Mesh(g,mat(`${V_WORLD}varying vec2 vUv;void main(){vP=position;vN=normal;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,SIGN_F,{map:{value:lum(c)},uDim:{value:.9}},{transparent:true,depthWrite:false}));m.frustumCulled=false;m.renderOrder=2;scene.add(m)}

  // ---- pool that mirrors the hall
  const yW=rimH-.09,ref=keep(r.capabilities.isWebGL2?new THREE.WebGLMultisampleRenderTarget(4,4):new THREE.WebGLRenderTarget(4,4)),refCam=new THREE.PerspectiveCamera(58,1,.05,140);refCam.rotation.order='YXZ';
  const water=new THREE.Mesh(new THREE.PlaneGeometry(pool*2,pool*2).rotateX(-Math.PI/2).translate(0,yW,0),mat(PLAIN_V,WATER_F,{uRef:{value:ref.texture},uRefM:{value:new THREE.Matrix4()}}));scene.add(water);

  // ---- people, for scale
  const manGeo=(()=>{const p=[],n=[],pa=[],ix=[],add=(g,part,side)=>{const i=p.length/3,q=g.attributes;for(let j=0;j<q.position.count;j++){p.push(q.position.getX(j),q.position.getY(j),q.position.getZ(j));n.push(q.normal.getX(j),q.normal.getY(j),q.normal.getZ(j));pa.push(part,side,0)}for(const v of g.index.array)ix.push(v+i);g.dispose()};
    const tube=(pts,sx,sz,x,z,part,side)=>{const g=new THREE.LatheGeometry(pts.slice().reverse().map(q=>new THREE.Vector2(q[0],q[1])),14);g.scale(sx,1,sz);g.translate(x,0,z);g.computeVertexNormals();add(g,part,side)};
    add(new THREE.SphereGeometry(.098,18,14).scale(.9,1.18,1).translate(0,1.62,.01),0,0);add(new THREE.SphereGeometry(.102,18,10,0,6.29,0,1.72).scale(.93,1.19,1.04).rotateX(-.78).translate(0,1.632,-.014),1,0);
    tube([[.001,1.56],[.05,1.55],[.052,1.48]],1,1,0,0,0,0);
    tube([[.001,1.5],[.09,1.485],[.15,1.455],[.19,1.405],[.198,1.33],[.178,1.15],[.17,1.0],[.186,.88],[.18,.775],[.001,.77]],1,.64,0,0,2,0);
    for(const q of [-1,1]){tube([[.001,1.44],[.05,1.42],[.05,1.2],[.042,1.02],[.036,.86],[.03,.82]],1,1,q*.225,0,2,q);tube([[.03,.83],[.036,.78],[.02,.72],[.001,.71]],1,1,q*.225,.01,0,0+q*.01);
      tube([[.001,.9],[.06,.885],[.08,.84],[.086,.76],[.074,.56],[.07,.505],[.068,.495],[.066,.44],[.056,.1],[.055,.05]],1,1,q*.088,0,3,q);add(new THREE.SphereGeometry(.06,8,6).scale(.9,.75,2).translate(q*.09,.045,.05),4,q)}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('aPart',new THREE.Float32BufferAttribute(pa,3));g.setIndex(ix);return g})();
  const men=[],rp=rng(23),MEN=big?110:B.n>36e3?60:N>3?42:N>2?26:14;
  const freeSpot=f=>{for(let q=0;q<12;q++){const m=f();if(!men.some(o=>o.p&&Math.hypot(o.p[0]-m.p[0],o.p[2]-m.p[2])<.62&&Math.abs(o.p[1]-m.p[1])<1))return men.push(m)}};
  for(let i=0;i<MEN;i++){const k=rp(),n=Math.floor(rp()**.85*N),s=Math.floor(rp()*4),to=(q,sg)=>Math.atan2(OUT[q][0]*sg,OUT[q][1]*sg);
    if(k<.10)freeSpot(()=>{const q=Math.floor(rp()*4);return {kind:'sit',p:at(q,(rp()*2-1)*pool*.9,0,pool+rim-.08),yaw:to(q,1)+(rp()-.5)*.5}});
    else if(k<.20)men.push({kind:'stair',f:flights[Math.floor(rp()*flights.length)],t:rp(),v:(rp()<.5?-1:1)*(.45+rp()*.2),o:(rp()-.5)*.4});
    else if(k<.48)men.push({kind:'walk',n:n===Math.max(1,N-2)?0:n,t:rp(),v:(rp()<.5?-1:1)*(.7+rp()*.5),o:wd[n]-.95+rp()*.3});
    else if(k<.8&&!(n===Math.max(1,N-2)&&s===(n%2?2:3)))freeSpot(()=>({kind:'stand',p:at(s,(rp()*2-1)*(wd[n]-.9),yf[n],wd[n]-.42-rp()*.3),yaw:to(s,1)+(rp()-.5)*.7}));
    else{const m=Math.max(1,n);if((m-1)%2!==s%2)freeSpot(()=>({kind:'stand',p:at(s,(rp()*2-1)*(a[m]-.5),yf[m],a[m]+.33),yaw:to(s,-1)+(rp()-.5)*.6}))}}
  const iP=new THREE.InstancedBufferAttribute(new Float32Array(men.length*4),4),iQ=new THREE.InstancedBufferAttribute(new Float32Array(men.length*4),4);iP.setUsage(THREE.DynamicDrawUsage);iQ.setUsage(THREE.DynamicDrawUsage);
  manGeo.setAttribute('iP',iP);manGeo.setAttribute('iQ',iQ);manGeo.instanceCount=men.length;const folk=new THREE.Mesh(manGeo,mat(MAN_V,MAN_F,{uAmb:{value:V(.62,.63,.65)}}));folk.frustumCulled=false;scene.add(folk);
  const bg=new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(1,20).rotateX(-Math.PI/2));bg.setAttribute('iP',iP);bg.setAttribute('iQ',iQ);bg.instanceCount=men.length;
  const blobs=new THREE.Mesh(bg,mat(BLOB_V,BLOB_F,{},{transparent:true,depthWrite:false}));blobs.frustumCulled=false;blobs.renderOrder=1;scene.add(blobs);
  const moveMen=dt=>{men.forEach((m,i)=>{let p=m.p,yaw=m.yaw,st=0;m.ph=(m.ph||i*1.7);
      if(m.kind==='walk'){const o=m.o,per=8*o;m.t=(m.t+m.v*dt/per+1)%1;const q=m.t*4,s=q|0,x=(q-s)*2*o-o;p=at(s,x,yf[m.n],o);yaw=Math.atan2(RT[s][0]*m.v,RT[s][1]*m.v);st=.42;m.ph+=dt*Math.abs(m.v)*5.2}
      else if(m.kind==='stair'){const f=m.f,l=Math.hypot(f.run,f.rise);m.t+=m.v*dt/l;if(m.t>1||m.t<0){m.v=-m.v;m.t=bound(0,1,m.t)}const nn=Math.round(f.rise/.172);p=[f.A[0]+f.d[0]*m.t*f.run-f.d[2]*m.o,f.A[1]+Math.min(1,(Math.floor(m.t*nn)+bound(0,1,(m.t*nn%1)*2.2))/nn)*f.rise,f.A[2]+f.d[2]*m.t*f.run+f.d[0]*m.o];yaw=Math.atan2(f.d[0]*m.v,f.d[2]*m.v);st=.42;m.ph+=dt*Math.abs(m.v)*6}
      iP.array.set([p[0],p[1],p[2],yaw],i*4);iQ.array.set([i*.6180+.13,m.ph,st,m.kind==='sit'?1:0],i*4)});iP.needsUpdate=iQ.needsUpdate=true};
  moveMen(0);

  // ---- dust that only shows in the sunbeams
  {const c=260,p=new Float32Array(c*3),q=new Float32Array(c);for(let i=0;i<c;i++){const yy=rp()*H,o=a[Math.min(N-1,yy/G.fh|0)];p.set([(rp()*2-1)*o,yy,(rp()*2-1)*o],i*3);q[i]=rp()}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aS',new THREE.BufferAttribute(q,1));
    const m=new THREE.Points(g,mat(MOTE_V,MOTE_F,{},{transparent:true,depthWrite:false}));m.frustumCulled=false;m.renderOrder=6;scene.add(m)}

  // ---- the stairs' shadow, drawn once
  const sh=keep(new THREE.WebGLRenderTarget(2048,2048,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}));let shDone=false;
  const drawShadow=()=>{const R=Math.hypot(G.s,H/2)*1.02,c=new THREE.OrthographicCamera(-R,R,R,-R,.1,R*2+2);c.position.copy(sun).multiplyScalar(R+1).add(V(0,H/2,0));c.lookAt(0,H/2,0);c.updateMatrixWorld();
    const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),q=new THREE.Scene(),o=stairMesh.material;q.add(stairMesh);stairMesh.material=m;r.setRenderTarget(sh);r.setClearColor('#fff',1);r.clear();r.render(q,c);r.setRenderTarget(null);r.setClearColor('#eef0f1',1);stairMesh.material=o;scene.add(stairMesh);m.dispose();
    U.uShM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);U.uSh.value=sh.texture;U.uShOn.value=1;shDone=true};

  // ---- camera
  const me={x:0,y:2,z:0,yaw:0,pitch:0,fov:58,roll:0},vel=V(0,0,0),turn={yaw:0,pitch:0};let mode='tour',counted=0,shot=0,shotT=0,fly=null,idle=0,wideFov=60;
  const hallAt=y=>A0+G.step*bound(0,N-1,y/G.fh);
  const wallYaw=s=>-s*Math.PI/2;
  // hero: a book of the priciest session, high up and near the middle of the wall you will see
  // and with neighbours on both sides, so the first picture is books from edge to edge
  const heroOn=f=>{let best=-1,bs=1e9;const top=P.sessions[0].k;for(let i=floors[f].i0;i<=floors[f].i1;i++){const c=cells[B.cell[i]];if(c.s!==0||B.a[i])continue;const q=(i-3<c.i0||i+5>=c.i1||B.a[i-3]||B.a[i+4]?18:0)+Math.abs(B.u[i])*1.5+Math.abs(c.r-Math.min(4,G.R-2))+(B.row[i].s===top?0:30)+(B.t[i]<.034?2:0)+Math.abs(B.seed[i]*8-.5)*.8;if(q<bs){bs=q;best=i}}return {i:best,q:bs}};
  let hero=0;
  const bookAt=i=>{const c=cells[B.cell[i]];return {c,p:at(c.s,B.u[i],yf[c.f]+B.y[i]+(B.a[i]>1?0:B.h[i]/2),wd[c.f])}};
  const WIDE=big?.70:.62,WTILT=big?-.055:-.06;
  // It opens on one spine lying on its side, so the session's name can be read right across the screen, then rolls
  // upright while it pulls back. The count goes with it: every book within reach of the first one, out to all of them.
  let near0=.16,lay=1,reach=null;const ss=(x0,x1,x)=>{const t=bound(0,1,(x-x0)/(x1-x0));return t*t*(3-2*t)};
  let aimUp=0;const lookAtTitle=()=>{const h=B.h[hero],sd=B.seed[hero]*8,kd=Math.floor(sd),top=h*(kd<2?.885:kd===5?.865:kd===2?.76:.905),i=P.rank.get(B.row[hero].s),len=Math.min(Math.min(B.t[hero]*.62,.021)*(.8+.2*(sd%1))*cw/ch,top-h*.21);aimUp=top-len*wideOf(i)/2-h/2-.01+(lay?0:.022)};
  const intro=k=>{ // k 0 to 1. Distance grows by the same factor every second, like zooming out through scales
    const {c,p}=bookAt(hero),n=c.f,yW2=H*WIDE,far=wd[n]+hallAt(yW2)-.7,g=k*k*(3-2*k),d=near0*Math.pow(far/near0,g),e=ss(2.6,far,d),mid=aimUp*(1-ss(near0,1.2,d));
    me.x=T.mix(p[0],0,e);me.y=T.mix(p[1]+mid,yW2,e);me.z=-wd[n]+d;me.yaw=0;me.pitch=T.mix(0,WTILT,e);me.fov=T.mix(34,wideFov,bound(0,1,(d-.2)/6));me.roll=-Math.PI/2*lay*(1-ss(.06,.42,k));return g;
  };
  const within=g=>{if(!reach){const {p}=bookAt(hero);reach=new Float32Array(B.n);for(let i=0;i<B.n;i++){const c=cells[B.cell[i]],s=c.s,x=B.u[i],o=wd[c.f];reach[i]=Math.hypot(RT[s][0]*x+OUT[s][0]*o-p[0],yf[c.f]+B.y[i]+.12-p[1],RT[s][1]*x+OUT[s][1]*o-p[2])}reach.sort()}
    const r0=.03,R1=r0*Math.pow(reach[B.n-1]*1.01/r0,g);let lo2=0,hi2=B.n;while(lo2<hi2){const m=lo2+hi2>>1;reach[m]<R1?lo2=m+1:hi2=m}return Math.max(1,lo2)};
  const way={r:.66,up:.27,ph:.15,dir:1};
  const orbit=t=>{const th=t*.05*way.dir,y=H*(.52+way.up*Math.sin(t*.043+way.ph)),rr=hallAt(y)*way.r;me.x=Math.sin(th)*rr;me.z=Math.cos(th)*rr;me.y=y;me.yaw=th+Math.sin(t*.09)*.22;me.pitch=bound(-.75,.6,(H*.5-y)/H*1.7+Math.sin(t*.06)*.1);me.fov=wideFov;me.roll=0};
  // each shot: length in seconds and where the camera is
  const shots=[[11,k=>{counted=within(intro(Math.min(1,k*1.06)))}],[46,(k,t)=>orbitFrom(t)],[15,k=>{const n=Math.max(1,N-2),s=n%2?2:3,x=T.mix(-wd[n]*.62,wd[n]*.55,k),p=at(s,x,yf[n]+1.55,wd[n]-1.55);me.x=p[0];me.y=p[1];me.z=p[2];me.yaw=wallYaw(s)-.62;me.pitch=-.04;me.fov=wideFov*.85}],
    [13,k=>{me.x=0;me.z=.6;me.y=T.mix(1.1,3.4,k);me.yaw=.5+k*.5;me.pitch=1.36;me.fov=wideFov*1.12}],[40,(k,t)=>orbit(t+62)]];
  // the first orbit starts exactly where the pull-back ended
  let from=null;const orbitFrom=t=>{const k=bound(0,1,t/9),e=k*k*(3-2*k);const f=from;orbit(t);if(f)for(const q of ['x','y','z','yaw','pitch','fov'])me[q]=T.mix(f[q],me[q],e)};
  // Room between the camera and the nearest stair. The automatic route is chosen per building so it never clips one.
  const room=()=>{let d=9;for(const f of flights){const q=(me.x-f.A[0])*f.d[0]+(me.z-f.A[2])*f.d[2];const z=bound(0,f.run,q),o=Math.abs(-(me.x-f.A[0])*f.d[2]+(me.z-f.A[2])*f.d[0]),y=f.A[1]+z/f.run*f.rise,dy=me.y>y?Math.max(0,me.y-y-1.05):Math.max(0,y-.25-me.y);d=Math.min(d,Math.hypot(Math.max(0,o-f.width/2),dy,q-z))}
    for(const q of landings)d=Math.min(d,Math.hypot(Math.max(0,q[0]-me.x,me.x-q[1]),Math.max(0,q[2]-me.y,me.y-q[3]),Math.max(0,q[4]-me.z,me.z-q[5])));return d};
  // Walking onto a stair climbs it; meeting one from below slides you out beside it.
  const treads=(dt,go2)=>{for(const f of flights){const x=me.x-f.A[0],z=me.z-f.A[2],q=x*f.d[0]+z*f.d[2],o=-x*f.d[2]+z*f.d[0],hw=f.width/2;if(q<-.1||q>f.run+.1||Math.abs(o)>hw+.25)continue;
      const top=f.A[1]+bound(0,1,q/f.run)*f.rise,up=me.y-top;
      if(up>0&&up<2.2&&Math.abs(o)<hw){if(go2||up<1.1)me.y+=(top+1.6-me.y)*(1-Math.exp(-dt*(up<1.1?9:4)));return true}
      if(up<=0&&up>-.6){const k=((o<0?-1:1)*(hw+.3)-o)*(1-Math.exp(-dt*12));me.x-=f.d[2]*k;me.z+=f.d[0]*k;return false}}
    return false};
  const inSlab=()=>{const m=Math.max(Math.abs(me.x),Math.abs(me.z));for(let i=1;i<N;i++)if(m>a[i]-.15&&me.y<yf[i]+.12&&me.y>yf[i]-G.th-.12)return true;return me.y<.3||me.y>H-.8||m>wd[bound(0,N-1,Math.floor((me.y+G.th/2)/G.fh))]-.25};
  {const least=(n,fn)=>{let d=9;for(let i=0;i<=n;i++){fn(i/n);d=Math.min(d,room())}return d};let best=-1e9;
    for(const f of floors){const h2=heroOn(f.n);if(h2.i<0)continue;hero=h2.i;const v=Math.min(.6,least(160,intro))*40-Math.min(40,h2.q)-Math.abs(f.n-(N-1)*.8)*1.5;if(v>best){best=v;way.hero=hero}}hero=way.hero;lookAtTitle();
    best=-1;let win=null;for(const dir of [1,-1])for(const rr of [.66,.58,.5,.42])for(const ph of [.15,.6,1.1,1.7,2.4,-.4])for(const up of [.27,.2]){if(best>.7)break;Object.assign(way,{r:rr,ph,dir,up});intro(1);from={...me};const v=Math.min(least(140,k=>orbitFrom(k*46)),least(120,k=>orbit(62+k*40)))-(.66-rr)*.3;if(v>best){best=v;win={...way}}}
    Object.assign(way,win);way.room=best;from=null}
  const land=()=>{ // free roaming keeps you out of the walls and floors
    me.y=bound(.5,H-1.1,me.y);const n=bound(0,N-1,Math.floor((me.y+G.th/2)/G.fh)),m=Math.max(Math.abs(me.x),Math.abs(me.z)),lim=wd[n]-.34;let edge=0;
    const clampTo=v=>{me.x=bound(-v,v,me.x);me.z=bound(-v,v,me.z)};clampTo(lim);
    // a slab met from the open hall stops you at its edge; met from above or below it stops you there
    const slab=(q,up)=>{if(m>a[q]-.3){if(m-(a[q]-.3)<.4){clampTo(a[q]-.3);edge=1}else me.y=up?yf[q]+.45:yf[q]-G.th-.25}};
    if(n&&me.y<yf[n]+.45)slab(n,true);else if(n<N-1&&me.y>yf[n+1]-G.th-.25)slab(n+1,false);
    return {n,edge,gallery:m>(n?a[n]:pool+rim)}};
  // Flights look for a way round the stairs: the straight one first, then ones that swing through other parts of the hall.
  const along=(q,t)=>{const s=x=>{x=bound(0,1,x);return x*x*x*(x*(x*6-15)+10)},k=s(t),ky=q.lift?s((t-q.y0)/q.y1):k,{f,g}=q,c=q.pull*(q.pull?Math.max(0,Math.sin(Math.PI*bound(0,1,t)))**.7:0);
    me.x=T.mix(T.mix(f.x,g.x,k),q.cx,c);me.z=T.mix(T.mix(f.z,g.z,k),q.cz,c);me.y=T.mix(f.y,g.y,ky)+q.hop*Math.sin(Math.PI*bound(0,1,t))**2;
    if(q.side){const u=bound(0,1,t),b1=6.75*u*(1-u)**2,b2=6.75*u*u*(1-u);me.x+=q.side[0]*b1+q.side[2]*b2;me.z+=q.side[1]*b1+q.side[3]*b2}me.yaw=T.mix(f.yaw,g.yaw,s(t*1.05));me.pitch=T.mix(f.pitch,g.pitch,k);me.fov=T.mix(f.fov,g.fov,k);me.roll=T.mix(f.roll,0,s(t*1.3))};
  const WAYS=[];for(const lift of [0,1])for(const p of lift?[.8,.9,.65]:[0,.35,.6,.8])for(const rr of p?[0,.25,.45,.62]:[0])for(let j=0;j<(rr?8:1);j++)for(const hop of [0,1.3,-1.3])WAYS.push([lift,p,rr,j*Math.PI/4,hop]);
  const route=q=>{q.side=null;const keep={...me},rr0=hallAt((q.f.y+q.g.y)/2);let best=-1,win=null;
    const test=o=>{Object.assign(q,o);let d=.5;for(let i=1;i<120&&d>best;i++){along(q,i/120);d=Math.min(d,inSlab()?0:room())}if(d>best+.02){best=d;win=o}return best>=.5};
    let done=false;for(const [lift,p,rr,an,hop] of WAYS)if(lift===(q.lift?1:0)&&test({pull:p,cx:Math.sin(an)*rr*rr0,cz:Math.cos(an)*rr*rr0,hop,side:null,y0:.16,y1:.68})){done=true;break}
    // boxed in by stairs: feel around for a way out, stepping aside first and rising sooner or later
    if(!done){const z=rng(9),sp=m=>(z()*2-1)*m;for(let i=0;i<900&&best<.35;i++){const y0=z()*.5;test({pull:z()*.9,cx:sp(.6)*rr0,cz:sp(.6)*rr0,hop:sp(2),side:[sp(7),sp(7),sp(7),sp(7)],y0,y1:Math.min(1-y0,.4+z()*.4)})}}
    Object.assign(q,win);q.room=best;
    let far=0,p=null;for(let i=0;i<=40;i++){along(q,i/40);if(p)far+=Math.hypot(me.x-p[0],me.y-p[1],me.z-p[2]);p=[me.x,me.y,me.z]}q.dur=Math.max(q.dur,far/8.5);Object.assign(me,keep)};
  // and they never end inside one either
  const roomy=to=>{const keep={...me};let best=-1,win=to;for(const k of [0,.35,.7,1.05,1.5,2,-.4,-.8])for(const sd of [0,1.2,-1.2,2.4,-2.4,3.6,-3.6]){const c=Math.cos(to.yaw),s2=Math.sin(to.yaw);Object.assign(me,to);me.x+=-s2*k+c*sd;me.z+=-c*k-s2*sd;const d=inSlab()?0:Math.min(.45,room());if(d>best+.02){best=d;win={...to,x:me.x,z:me.z};if(d>=.45)break}if(best>=.45)break}
    Object.assign(me,keep);return win};
  const go=(to,dur=2.4,done)=>{to=roomy(to);mode='free';vel.set(0,0,0);turn.yaw=turn.pitch=0;let dy=((to.yaw-me.yaw)%(2*Math.PI)+3*Math.PI)%(2*Math.PI)-Math.PI;const f={...me},g={fov:wideFov*.92,roll:0,...to,yaw:me.yaw+dy};
    if(T.reduced){Object.assign(me,g);fly=null;done?.();return}
    const lift=Math.abs(g.y-f.y)>1.2;fly={f,g,t:0,dur:dur*(lift?1.35:1),lift,done};route(fly)};
  const flyStep=dt=>{const q=fly;q.t=Math.min(1,q.t+dt/q.dur);along(q,q.t);if(q.t>=1){fly=null;q.done?.()}};
  const facing=(s,x,y,d,n)=>{const p=at(s,x,y,wd[n]-d);return {x:p[0],y:p[1],z:p[2],yaw:wallYaw(s),pitch:0}};
  const toFloor=n=>{closeBook();const s=((Math.round(-me.yaw/(Math.PI/2))%4)+4)%4,o=(n?a[n]:pool+rim+.6)*.55,p=at((s+2)%4,0,yf[n]+1.75,o);go({x:p[0],y:p[1],z:p[2],yaw:wallYaw(s),pitch:.0},2.6)};
  const toDay=k=>{closeBook();const d=P.days.findIndex(x=>x.k>=k);let i=B.day.findIndex(x=>x>=d);if(i<0)i=B.n-1;   // a day too small for a book of its own leads to the next one
    const {c}=bookAt(i);go(facing(c.s,bound(-wd[c.f]+1,wd[c.f]-1,c.x0+c.bw*1.2),yf[c.f]+1.55,2.05,c.f),2.8)};
  // back to the slow tour: fly to where it starts, round any stairs, then let it carry on
  const glide=()=>{closeBook();const was={...me};orbit(0);const to={...me};Object.assign(me,was);idle=0;go(to,3.2,()=>{mode='tour';shot=1;shotT=0;from={...me}});tourB.hidden=true};
  const take=()=>{if(mode!=='free'){mode='free';shotT=0}tourB.hidden=T.reduced;idle=0;veil=0};
  let veil=0,veilNow=0;

  const ray=new THREE.Raycaster(),v2=new THREE.Vector2(),pick=e=>{const b=S.canvas.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);const {origin:o,direction:d}=ray.ray,q=L.trace(o.x,o.y,o.z,d.x,d.y,d.z);
    if(q.k!==W)return q.k===F&&q.t<30?{floor:q.n,dist:q.t,p:o.clone().addScaledVector(d,q.t)}:null;const s=q.side,n=q.n,yy=q.y-G.foot,row=Math.floor(yy/G.pitch),bay=Math.floor((q.x+wd[n]-G.edge)/((2*wd[n]-2*G.edge)/Math.floor((2*wd[n]-2*G.edge)/.94))),res={s,n,x:q.x,y:q.y,dist:q.t,i:-1};
    if(row<0||row>=G.R)return res;const c=cells[cellStart.get(((n*4+s)*64+bay)*8+row)];if(!c)return res;res.c=c;
    let bd=1e9;for(let i=c.i0;i<c.i1;i++){const flat=B.a[i]>1,dx=flat?(q.x>B.u[i]-B.h[i]&&q.x<B.u[i]?0:9):Math.max(0,Math.abs(q.x-B.u[i])-B.t[i]/2),dy=flat?Math.abs(q.y-B.y[i]):0,z=dx+dy;if(z<bd){bd=z;res.i=i}}if(bd>.06)res.i=-1;return res};

  // ---- the open book
  const PW=.18,PH=.253,front=new THREE.Scene(),vol=new THREE.Group();front.add(vol);
  const canvas=(cw,ch2)=>{const c=document.createElement('canvas');c.width=cw;c.height=ch2;const t=keep(new THREE.CanvasTexture(c));t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return {c,t,x:c.getContext('2d')}};
  const pages=[0,1,2,3].map(()=>canvas(1024,1440)),cover=canvas(512,720),spine=canvas(128,1024),blank=canvas(2,2);
  const pm=(side,kind,map,o={})=>keep(new THREE.ShaderMaterial({vertexShader:PAGE_V,fragmentShader:PAGE_F,uniforms:{uFlip:{value:0},uW:{value:PW},uSide:{value:side},uArch:{value:0},map:{value:map||blank.t},map2:{value:blank.t},uCol:{value:V(.9,.88,.83)},uKind:{value:kind},uShade:{value:1}},...o}));
  const pg=(w1,h1,x0,flip)=>{const g=new THREE.PlaneGeometry(w1,h1,28,1).translate(w1/2+x0,0,0);if(flip){const q=g.attributes.position,u=g.attributes.uv;for(let i=0;i<q.count;i++){q.setX(i,-q.getX(i))}const ix=g.index.array;for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]]}return g};
  const cloth=V(.5,.1,.1),halves=[1,-1].map(sd=>{const g=new THREE.Group();vol.add(g);
    const paper=new THREE.Mesh(pg(PW,PH,0,sd<0),pm(1,1,pages[sd>0?1:0].t));paper.material.uniforms.uArch.value=.012;paper.position.z=.0005;
    // left-hand pages read outwards from the fold, so their picture has to be mirrored back
    if(sd<0){paper.material.fragmentShader=PAGE_F.replace('vec2 u=vUv;','vec2 u=vec2(1.-vUv.x,vUv.y);')}
    const edge=new THREE.Mesh(new THREE.BoxGeometry(PW,PH,.011).translate(sd*PW/2,0,-.0055),pm(2,0)),board=new THREE.Mesh(new THREE.BoxGeometry(PW+.005,PH+.009,.0024).translate(sd*(PW+.005)/2,0,-.0125),pm(2,0));board.material.uniforms.uCol.value=cloth;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(PW+.005,PH+.009).rotateY(Math.PI).translate(sd*(PW+.005)/2,0,-.0139),pm(2,1,sd<0?cover.t:blank.t));if(sd>0){face.material.uniforms.uKind.value=0;face.material.uniforms.uCol.value=cloth}
    g.add(edge,board,face,paper);return {g,sd,paper}});
  const back=new THREE.Mesh(new THREE.PlaneGeometry(1,PH+.009).rotateY(Math.PI),pm(2,1,spine.t));vol.add(back);
  const leaf=new THREE.Mesh(pg(PW,PH,0,false),pm(0,1,pages[1].t,{side:THREE.DoubleSide}));leaf.material.uniforms.map2.value=pages[2].t;leaf.frustumCulled=false;vol.add(leaf);
  // what is printed in it
  const wrap=(x,t,mw,n)=>{const l=[];let q='';for(const wd2 of t.split(' ')){const c=q?q+' '+wd2:wd2;if(x.measureText(c).width>mw&&q){l.push(q);q=wd2}else q=c}l.push(q);if(l.length>n){l.length=n;l[n-1]=l[n-1].replace(/.{2}$/,'')+'…'}
    return l.map(v=>{if(x.measureText(v).width<=mw)return v;while(v.length>2&&x.measureText(v+'…').width>mw)v=v.slice(0,-1);return v+'…'})};
  const BIG=z=>`850 ${z}px Anybody,"Arial Black",Impact`,TXT=(z,k=500)=>`${k} ${z}px "Instrument Sans",Arial`,full=n=>n.toLocaleString('en-US');
  const print=i=>{
    const R=B.row[i],c=cells[B.cell[i]],s=P.sessions[P.rank.get(R.s)],col=ink(R.s),cnt=B.count.get(R.s),nm=T.name(R.s),x0=96,X1=928,day=P.days[B.day[i]];
    const clear=q=>{q.x.setTransform(1,0,0,1,0,0);q.x.fillStyle='#fbf9f4';q.x.fillRect(0,0,1024,1440);q.x.textBaseline='alphabetic';q.x.textAlign='left';q.x.fillStyle='#17191d'};
    const strong=srgb(col).reduce((p,v,j)=>p+v*[.3,.59,.11][j],0)>.62?'#17191d':col;
    pages.forEach(clear);
    // right page: this day of this session
    let x=pages[1].x,y=210;x.font=BIG(150);let z=150;const dt=T.date(R.d);while(x.measureText(dt).width>X1-x0)x.font=BIG(z-=4);x.fillText(dt,x0,y);
    x.font=TXT(46);x.fillStyle='#5b6066';x.fillText(T.date(R.d,{weekday:'long',month:'long',year:'numeric'}),x0,y+=74);
    x.fillStyle=strong;x.font=TXT(74,700);y+=120;for(const l of wrap(x,nm,X1-x0,3)){x.fillText(l,x0,y);y+=84}
    y+=34;for(const [v,l] of [[T.tok(R.t),'tokens in this session that day'],[T.usd(R.c),'at API prices']]){x.fillStyle='#17191d';x.font=BIG(104);x.fillText(v,x0,y+=100);x.font=TXT(46);x.fillStyle='#5b6066';x.fillText(l,x0,y+=60);y+=34}
    y=1216;x.fillStyle='#17191d';x.font=TXT(50,650);x.fillText(`Book ${full(B.num[i])} of ${full(cnt)} in this session`,x0,y,X1-x0);
    x.fillStyle='#dfdcd4';x.fillRect(x0,y+44,X1-x0,34);x.fillStyle=col;x.fillRect(x0,y+44,(X1-x0)*B.num[i]/cnt,34);x.fillStyle='#17191d';x.fillRect(x0+(X1-x0)*B.num[i]/cnt-4,y+30,8,62);
    // left page: a cut through the building, with this book marked
    x=pages[0].x;x.font=TXT(74,700);x.fillText('Where it stands',x0,196);x.font=TXT(46);x.fillStyle='#5b6066';x.fillText(`Floor ${c.f+1}, bay ${c.s*Math.round(cells.filter(q=>q.f===c.f&&q.s===c.s).length/G.R)+c.b+1}, shelf ${G.R-c.r} from the top`,x0,266);
    const sc=Math.min((X1-x0)/(2*wd[N-1]+1.4),720/(H+.6)),bx=512,by=390+H*sc,fx=v=>bx+v*sc,fy=v=>by-v*sc;
    x.strokeStyle='#17191d';x.lineWidth=5;x.lineJoin='round';
    // the wall this book is on, shelf by shelf, in its real colours
    for(const q of cells){if(q.s!==c.s||q.i1<=q.i0)continue;const pc=3,k=q.i1-q.i0;for(let u=0;u<pc;u++){x.fillStyle='#'+colorOf(q.i0+Math.floor(k*(u+.5)/pc)).getHexString();x.fillRect(fx(q.x0+q.bw*u/pc),fy(yf[q.f]+G.foot+(q.r+.88)*G.pitch),q.bw*sc/pc+.6,G.pitch*sc*.8)}}
    x.beginPath();for(const sg of [-1,1]){x.moveTo(fx(0),fy(0));for(let n=0;n<N;n++){x.lineTo(fx(sg*wd[n]),fy(yf[n]));x.lineTo(fx(sg*wd[n]),fy(n<N-1?yf[n+1]:H));if(n<N-1){x.lineTo(fx(sg*a[n+1]),fy(yf[n+1]));x.lineTo(fx(sg*wd[n]),fy(yf[n+1]))}}}x.moveTo(fx(-G.s),fy(H));x.lineTo(fx(G.s),fy(H));x.stroke();
    {const X=fx(B.u[i]),Y=fy(yf[c.f]+B.y[i]+.14);x.fillStyle='#fbf9f4';x.beginPath();x.arc(X,Y,30,0,7);x.fill();x.fillStyle=col;x.beginPath();x.arc(X,Y,22,0,7);x.fill();x.strokeStyle='#17191d';x.lineWidth=6;x.stroke()}
    x.fillStyle='#17191d';x.font=TXT(50,650);x.fillText(`Book ${full(i+1)} of ${full(B.n)} in the library`,x0,1246,X1-x0);x.font=TXT(46);x.fillStyle='#5b6066';
    {const v=R.c/R.t*UNIT;x.fillText(`${full(UNIT)} ${UNIT===1?'token':'tokens'}, ${v<.01?'less than a cent':'about $'+v.toFixed(2)} at API prices`,x0,1312,X1-x0)}
    // second spread: the whole session
    x=pages[2].x;y=196;x.fillStyle=strong;x.font=TXT(74,700);for(const l of wrap(x,nm,X1-x0,3)){x.fillText(l,x0,y);y+=84}
    const ds=s.rows.filter(q=>q.t).sort((p,q)=>p.d-q.d);y+=40;
    for(const [v,l] of [[full(cnt),cnt===1?'book in this session':'books in this session'],[T.tok(s.t),'tokens'],[T.usd(s.c),'at API prices'],[String(ds.length),ds.length===1?'day of work':'days of work']]){x.fillStyle='#17191d';x.font=BIG(116);x.fillText(v,x0,y+=108);x.font=TXT(46);x.fillStyle='#5b6066';x.fillText(l,x0,y+=60);y+=40}
    x=pages[3].x;x.fillStyle='#17191d';x.font=TXT(74,700);const many=ds.length>12;x.fillText(many?'Its 12 biggest days':'Day by day',x0,196);
    const lst=(many?ds.slice().sort((p,q)=>q.t-p.t).slice(0,12).sort((p,q)=>p.d-q.d):ds),mx=Math.max(...lst.map(q=>q.t));
    const gapY=bound(84,150,1010/lst.length),barH=Math.min(74,gapY*.54);lst.forEach((q,j)=>{const yy=330+j*gapY,on=q.d===R.d;x.fillStyle=on?'#17191d':'#5b6066';x.font=TXT(46,on?700:500);x.fillText(T.date(q.d),x0,yy);x.fillStyle=col;x.globalAlpha=on?1:.55;x.fillRect(x0+180,yy-16-barH/2,Math.max(4,460*q.t/mx),barH);x.globalAlpha=1;x.fillStyle='#17191d';x.fillText(T.tok(q.t),x0+180+Math.max(4,460*q.t/mx)+18,yy)});
    // cover and spine
    const cl=colorOf(i).clone(),css='#'+cl.getHexString(),li=.3*cl.r+.59*cl.g+.11*cl.b>.6?'#17191d':'#f3efe6';cloth.set(cl.r**2.2,cl.g**2.2,cl.b**2.2);
    x=cover.x;x.fillStyle=css;x.fillRect(0,0,512,720);x.strokeStyle=li;x.lineWidth=3;x.strokeRect(34,34,444,652);x.fillStyle=li;x.font=TXT(54,700);let yy=130;for(const l of wrap(x,nm,390,4)){x.fillText(l,62,yy);yy+=62}x.font=TXT(34);x.fillText('Volume '+full(B.num[i]),62,640);
    x=spine.x;x.setTransform(1,0,0,1,0,0);x.fillStyle=css;x.fillRect(0,0,128,1024);x.fillStyle=li;x.fillRect(0,60,128,6);x.fillRect(0,950,128,6);x.save();x.translate(64,100);x.rotate(Math.PI/2);x.textBaseline='middle';let sz=70;x.font=TXT(sz,700);while(x.measureText(nm).width>700&&sz>24)x.font=TXT(sz-=2,700);x.fillText(nm,0,4);x.restore();x.textBaseline='alphabetic';x.textAlign='center';x.font=TXT(34,700);x.fillText(String(B.num[i]),64,925,110);x.textAlign='left';
    for(const q of [...pages,cover,spine])q.t.needsUpdate=true;
  };
  let book=null;const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion(),e1=new THREE.Euler(),p1=V(0,0,0),p2=V(0,0,0),AX=V(0,1,0),AZ=V(0,0,1);
  const openBook=i=>{if(book){if(book.i===i)return}take();T.close();print(i);const b=bookAt(i);book={i,k:0,goal:1,flip:0,turn:0,s:b.c.s,p:V(...b.p),n:V(-OUT[b.c.s][0],0,-OUT[b.c.s][1])};book.p.addScaledVector(book.n,-B.set[i]);U.uHide.value=i;el.classList.add('lib-reading');text();
    const R=B.row[i];say.textContent=`${T.name(R.s)}, ${T.date(R.d)}. ${T.tok(R.t)} tokens that day, ${T.usd(R.c)}. Book ${full(B.num[i])} of ${full(B.count.get(R.s))} in this session.`};
  const closeBook=()=>{if(book&&book.goal){book.goal=0;book.turn=0;el.classList.remove('lib-reading');text()}};
  const turnPage=()=>{if(book&&book.goal){book.turn=book.turn?0:1;text()}};
  const bookStep=(dt,t)=>{const b=book;if(!b)return;
    b.k=T.reduced?b.goal:bound(0,1,b.k+(b.goal?dt/1.7:-dt/1.0));b.flip=T.reduced?b.turn:b.flip+bound(-dt/.8,dt/.8,b.turn-b.flip);
    if(!b.goal&&b.k<=0){book=null;U.uHide.value=-9;return}
    const sm=(x0,x1)=>{const x=bound(0,1,(b.k-x0)/(x1-x0));return x*x*(3-2*x)},out=sm(0,.30),mv=sm(.16,.80),tn=sm(.24,.84),op=sm(.46,1),nar=w<620;
    // slide out, travel to the reader while turning round, and open
    p1.copy(b.p).addScaledVector(b.n,out*.24);
    const half=Math.tan(cam.fov*Math.PI/360),d=nar?Math.max(PW*1.14/(2*half*cam.aspect),PH*1.5/(2*half)):Math.max(PH*1.48/(2*half),PW*2*1.16/(2*half*cam.aspect));
    p2.set((nar?-PW*.5:0)+Math.sin(t*.5)*.0012,(nar?.012:-.004)+Math.sin(t*.7)*.0012,-d).applyQuaternion(cam.quaternion).add(cam.position);
    vol.position.lerpVectors(p1,p2,mv);
    q1.setFromAxisAngle(AX,wallYaw(b.s));q3.setFromAxisAngle(AZ,B.a[b.i]*(1-out));q1.multiply(q3);
    q2.copy(cam.quaternion);e1.set(-.10+aim.y*.05,aim.x*.09,0);q3.setFromEuler(e1);q2.multiply(q3);q1.slerp(q2,mv);q3.setFromAxisAngle(AX,Math.PI*(1-tn));vol.quaternion.copy(q1).multiply(q3);
    const sc=T.mix(B.h[b.i]/(PH+.009),1,mv),th=.0278;vol.scale.set(sc,sc,sc);
    for(const {g,sd} of halves){g.rotation.y=-sd*(Math.PI/2)*(1-op)+sd*.02*op;g.position.x=sd*T.mix(th/2,.0002,op);g.position.z=0}
    back.scale.x=T.mix(th,.004,op);back.position.z=-.0002;
    leaf.visible=op>.98;leaf.material.uniforms.uFlip.value=T.ease?b.flip*b.flip*(3-2*b.flip):0;
    halves[0].paper.material.uniforms.map.value=op>.98?pages[3].t:pages[1].t;
    const near=T.mix(.92,1,mv);for(const m of vol.children)m.traverse(o=>{if(o.material)o.material.uniforms.uShade.value=near});
  };

  // ---- words and buttons
  T.el('div','lib-shade',null,el);
  const head=T.el('div','head lib-head',null,el),hb=T.el('h1','big','',head),hp=T.el('p','','',head),hint=T.el('p','lib-hint','',head);
  const lift=T.el('nav','lib-lift',null,el);lift.setAttribute('aria-label','Floors');
  const lb=floors.slice().reverse().map(f=>{const b=T.btn('',()=>{take();toFloor(f.n)},lift);T.el('b','',String(f.n+1),b);T.el('span','',range(f.from,f.to),b);b.setAttribute('aria-label',`Floor ${f.n+1}, ${range(f.from,f.to)}`);return [f.n,b]});
  const tools=T.el('div','tools lib-tools',null,el),read=T.el('div','tools lib-read',null,el);
  const tourB=T.btn('Glide by itself',glide,tools);tourB.hidden=true;
  const fillB=T.btn('Watch it fill up',()=>startFill(),tools);
  const choose=(label,opts,fn)=>{const q=T.el('select','lib-pick',null,tools);q.setAttribute('aria-label',label);for(const [v,t] of opts){const o=T.el('option','',t,q);o.value=v}q.addEventListener('change',()=>{const v=q.value;take();fn(v);q.blur()});return q};
  const few=P.days.length<=10,when=choose('Go to a date',[['',few?'Go to a day':'Go to a week'],...(few?P.days:P.weeks).slice().reverse().map(g=>[g.k,`${few?T.date(g.k,{weekday:'short'}):'Week of '+T.date(g.k,YR)}, ${T.tok(g.t)}`])],v=>{if(v!==''){toDay(+v);when.value=''}});
  const who=choose('Show one session',[['','All sessions'],...P.sessions.slice(0,24).filter(s=>B.count.get(s.k)).map(s=>[s.k,`${T.name(s.k)}, ${T.many(B.count.get(s.k),'book')}`])],v=>{only(v===''?null:+v);if(v!=='')go(viewOf(+v),2.6)});
  let onlyGoal=0;const only=s=>{who.value=s===null?'':String(s);onlyGoal=s===null?0:1;if(s!==null)U.uOnly.value=P.rank.get(s);text()};
  const closeB=T.btn('Put it back',()=>closeBook(),read),turnB=T.btn('Turn the page',turnPage,read);
  T.btn('Only this session',()=>{const s=B.row[book?book.i:0].s;closeBook();only(s);if(!P.sessions.slice(0,24).some(q=>q.k===s))who.value='';go(viewOf(s),3)},read);
  const say=T.el('p','lib-say',null,el);say.setAttribute('aria-live','polite');
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const total=P.sessions.length;let fillT=-1;
  const bare=P.sessions.filter(s=>!B.count.get(s.k)).length,note=bare>total*.1?` ${full(bare)} of ${full(total)} ${bare===1?'was':'were'} too small for a book of ${bare===1?'its':'their'} own.`:'';
  const ONE=c=>`${c===1?'book':'books'}. One book is ${full(UNIT)} ${UNIT===1?'token':'tokens'}, ${PAPER[UNIT]||'whole shelves of novels'}. ${total===1?'All of them are one session.':'Each colour is a session.'}${note}`;
  const text=()=>{const s=onlyGoal?P.sessions[U.uOnly.value]:null;
    if(fillT<0){hb.textContent=full(s?B.count.get(s.k)||0:B.n);hp.textContent=s?`${B.count.get(s.k)===1?'book':'books'} in ${T.name(s.k)}. That is ${T.tok(s.t)} tokens, ${T.usd(s.c)} at API prices.`:ONE(B.n);hint.textContent=matchMedia('(pointer:coarse)').matches?'Tap a shelf, then tap a book to open it.':'Click a shelf, then a book to open it. Arrow keys walk.'}
    hint.hidden=fillT>=0||!!s;
    turnB.textContent=book&&book.turn?'Turn back':'Turn the page';read.hidden=!(book&&book.goal);tools.hidden=!!(book&&book.goal)};
  // The shelves fill in order, every day taking the same time, so busy days pour in and quiet ones trickle.
  const dayEnd=P.days.map(()=>0);{let q=0;for(let i=0;i<B.n;i++)dayEnd[B.day[i]]=i+1;for(let d=0;d<dayEnd.length;d++)q=dayEnd[d]=Math.max(q,dayEnd[d])}
  const widePose=()=>{const y=H*WIDE;return {x:0,y,z:hallAt(y)-.7,yaw:0,pitch:WTILT,fov:wideFov}};
  // across the hall from the wall that holds most of a session
  const viewOf=s=>{const on=new Map();for(let i=0;i<B.n;i++)if(B.row[i].s===s){const c=cells[B.cell[i]],k=c.f*4+c.s;on.set(k,(on.get(k)||0)+1)}const top=[...on].sort((p,q)=>q[1]-p[1])[0];if(!top)return widePose();
    const n=top[0]>>2,sd=top[0]%4,y=yf[n]+(n?1.9:2.6),p=at((sd+2)%4,0,y,hallAt(y)*.7);return {x:p[0],y,z:p[2],yaw:wallYaw(sd),pitch:-.04,fov:wideFov}};
  const startFill=()=>{closeBook();only(null);take();idle=-30;fillT=0;hint.hidden=true;go(widePose(),1.6)};
  const FILL=big?26:16,fillStep=dt=>{if(fillT<0)return;fillT+=T.reduced?FILL:dt;const k=bound(0,1,(fillT-1.2)/FILL),nd=P.days.length,q=k*nd,d=Math.min(nd-1,q|0),f=d===nd-1&&k>=1?1:q-d,a0=d?dayEnd[d-1]:0,n=a0+(dayEnd[d]-a0)*f;
    U.uFill.value=n;U.uFillW.value=Math.max(8,(dayEnd[d]-a0)*Math.min(1.5,nd/FILL*.35));idle=-30;
    hb.textContent=full(Math.round(n));hp.textContent=`${Math.round(n)===1?'book':'books'} by ${T.date(P.days[d].k,{month:'long',...YR})}`;
    if(k>=1){U.uFill.value=1e9;U.uFillW.value=1;fillT=-1;text()}};

  // ---- hands
  const keys=new Set(),aim={x:0,y:0},pts=new Map();let drag=null,over=null,overAt=0,lastMove=null;S.canvas.style.touchAction='none';S.canvas.style.cursor='grab';S.canvas.tabIndex=-1;
  const name=i=>{const R=B.row[i];return `${T.date(R.d,YR)}: ${T.name(R.s)}`};
  const showTip=(e,t)=>{tip.hidden=!t;if(!t)return;tip.textContent=t;const W1=tip.offsetWidth,H1=tip.offsetHeight,b=head.getBoundingClientRect();let x=bound(8,Math.max(8,w-W1-8),e.clientX+16),y=Math.max(64,e.clientY-48);
    if(x<b.right+8&&x+W1>b.left-8&&y<b.bottom+8&&y+H1>b.top-8){if(b.right+16+W1<w-8)x=b.right+16;else y=b.bottom+12}   // never over the headline
    tip.style.transform=`translate(${x}px,${y}px)`};
  const onHead=e=>{const b=head.getBoundingClientRect();return !book&&e.clientX<b.right&&e.clientX>b.left&&e.clientY<b.bottom&&e.clientY>b.top};
  const hoverAt=e=>{if(book||fly||drag||mode==='tour'&&shot===0||onHead(e)){over=null;showTip(e,'');return}const q=pick(e);over=q&&q.i>=0?q:null;S.canvas.style.cursor=q?'pointer':'grab';showTip(e,over?name(over.i):'')};
  S.canvas.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);try{S.canvas.setPointerCapture(e.pointerId)}catch{}drag={x:e.clientX,y:e.clientY,yaw:me.yaw,pitch:me.pitch,moved:0,span:0};lastMove=null;if(document.activeElement?.tagName==='SELECT')document.activeElement.blur()});
  S.canvas.addEventListener('pointermove',e=>{const b=S.canvas.getBoundingClientRect();aim.x=(e.clientX-b.left)/b.width*2-1;aim.y=(e.clientY-b.top)/b.height*2-1;
    if(!(drag&&pts.has(e.pointerId))){lastMove=e;return}
    const old=pts.get(e.pointerId);pts.set(e.pointerId,e);drag.moved=Math.max(drag.moved,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));if(drag.moved<6||book)return;
    if(mode!=='free'||fly){take();fly=null}idle=0;
    if(pts.size>1){const [p,q]=[...pts.values()],s=Math.hypot(p.clientX-q.clientX,p.clientY-q.clientY);if(drag.span)push((s-drag.span)*.035);drag.span=s;return}
    const k=cam.fov/57.3/h;const dx=(e.clientX-old.clientX)*k,dy=(e.clientY-old.clientY)*k;me.yaw+=dx;me.pitch=bound(-1.45,1.45,me.pitch+dy);turn.yaw=dx*30;turn.pitch=dy*30});
  const up=e=>{pts.delete(e.pointerId);const d=drag;if(!pts.size)drag=null;else drag&&(drag.span=0);if(e.type==='pointerup'&&d&&d.moved<6)tap(e)};
  S.canvas.addEventListener('pointerup',up);S.canvas.addEventListener('pointercancel',up);S.canvas.addEventListener('pointerleave',()=>{tip.hidden=true;over=null;lastMove=null});
  const push=q=>{const c=Math.cos(me.pitch);vel.x+=-Math.sin(me.yaw)*c*q;vel.y+=Math.sin(me.pitch)*q;vel.z+=-Math.cos(me.yaw)*c*q};
  S.canvas.addEventListener('wheel',e=>{e.preventDefault();if(book)return;take();fly=null;push(-bound(-120,120,e.deltaY)*.035)},{passive:false});
  const tap=e=>{if(book){if(book.goal){const b=S.canvas.getBoundingClientRect(),fx=(e.clientX-b.left)/w,fy=(e.clientY-b.top)/h;if(fy>.14&&fy<.88&&fx>.12&&fx<.9){if(fx>.5||w<620)turnPage();else if(book.turn)turnPage();else closeBook()}else closeBook()}return}
    if(onHead(e))return;const q=pick(e);take();if(!q||q.i>U.uFill.value)return;tip.hidden=true;
    if(q.floor!==undefined){const p=q.p;go({x:p.x*.98,z:p.z*.98,y:yf[q.floor]+1.6,yaw:me.yaw,pitch:0},1.8);return}
    if(q.dist<3.4&&q.i>=0){openBook(q.i);return}
    const n=q.n,lim=wd[n]-1;go(facing(q.s,bound(-lim,lim,q.x),yf[n]+bound(.62,G.fh-G.th-.4,Math.min(q.y,shelfTop-.15)),1.25,n),q.dist>8?2.6:1.8)};
  const esc=e=>{if(e.key==='Escape')closeBook()};addEventListener('keydown',esc);const drop=()=>keys.clear();addEventListener('blur',drop);
  const MOVES={ArrowUp:'f',w:'f',ArrowDown:'b',s:'b',ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r',e:'u',r:'u',PageUp:'U',q:'n',f:'n',PageDown:'D'};

  // ---- first frame
  text();if(T.reduced)Object.assign(me,widePose());else intro(0);
  let head0=T.reduced?1:0,shown=0;
  return {size(nw,nh){w=nw;h=nh;S.size(w,h);const as=w/h;wideFov=as>1.5?60:as>1?66:as>.75?72:80;
      // on a tall screen the name reads down the spine instead
      lay=as>1.05?1:0;near0=lay?.17:.37;lookAtTitle();if(T.reduced&&mode==='tour')Object.assign(me,widePose());
      const q=Math.min(devicePixelRatio,2)*T.q;ref.setSize(Math.max(64,w*q*.6|0),Math.max(64,h*q*.6|0));U.uPx.value=h*q/2/Math.tan(.52);el.classList.toggle('lib-small',w<760)},
    key(e,down){if(down&&e.target?.tagName==='SELECT')return;const k=e.key.length===1?e.key.toLowerCase():e.key,m=MOVES[k];
      if(book&&book.goal){if(!down)return;if(k==='ArrowRight'&&!book.turn||k==='ArrowLeft'&&book.turn){e.preventDefault();turnPage()}else if(k==='ArrowDown'||k==='Backspace'){e.preventDefault();closeBook()}return}
      if(!down){keys.delete(m);return}
      if(e.metaKey||e.ctrlKey||e.altKey){keys.clear();return}
      if(m==='U'||m==='D'||/^[1-9]$/.test(k)){const cur=bound(0,N-1,Math.floor((me.y+.4)/G.fh)),n=m?cur+(m==='U'?1:-1):+k-1;if(n>=0&&n<N&&floors[n]){e.preventDefault();take();toFloor(n)}return}
      if(k==='Enter'&&e.target.tagName!=='BUTTON'&&e.target.tagName!=='A'){const q=pick({clientX:w/2,clientY:h/2});if(q&&q.i>=0){e.preventDefault();tap({clientX:w/2,clientY:h/2})}return}
      if(m){e.preventDefault();take();fly=null;keys.add(m)}},
    frame(dt,t){
      time+=dt;idle+=dt;U.uT.value=time;U.uSeed.value=T.reduced?0:(time*7)%10;
      U.uSunK.value=T.reduced?1:.93+.07*Math.sin(time*.23)*Math.sin(time*.11+1);
      if(mode==='tour'&&!T.reduced){const [len,fn]=shots[shot];shotT+=dt;fn(Math.min(1,shotT/len),shotT);
        // a soft white dip joins shots that do not meet
        veil=shot>0&&(shotT>len-.55||shotT<.55&&shot>1)?1:0;if(shotT>=len){shot=shot+1<shots.length?shot+1:1;shotT=0;from=shot===1&&veil===0?{...me}:null}}
      else if(fly)flyStep(dt);
      else if(mode==='free'){
        const sp=keys.size?1:0,f=(keys.has('f')?1:0)-(keys.has('b')?1:0),l=(keys.has('r')?1:0)-(keys.has('l')?1:0),u=(keys.has('u')?1:0)-(keys.has('n')?1:0);if(sp)idle=0;
        me.roll*=Math.exp(-dt*4);const near=land(),acc=near.gallery?15:30,sy=Math.sin(me.yaw),cy=Math.cos(me.yaw),fp=near.gallery?0:Math.sin(me.pitch);
        vel.x+=(-sy*f+cy*l)*acc*dt;vel.z+=(-cy*f-sy*l)*acc*dt;vel.y+=(u+fp*f)*acc*dt;
        const damp=Math.exp(-dt*3.4);vel.multiplyScalar(damp).clampLength(0,12);me.x+=vel.x*dt;me.y+=vel.y*dt;me.z+=vel.z*dt;
        // on a gallery you settle at eye height
        if(!treads(dt,(f||l)&&!u)&&near.gallery&&!u&&Math.abs(vel.y)<.4&&(f||l))me.y+=(yf[near.n]+1.6-me.y)*(1-Math.exp(-dt*3));
        if(!drag&&!T.reduced){me.yaw+=turn.yaw*dt;me.pitch=bound(-1.45,1.45,me.pitch+turn.pitch*dt);const q=Math.exp(-dt*5);turn.yaw*=q;turn.pitch*=q}
        if(land().edge&&f>0)me.y+=dt*2.4;   // pushing against a slab edge floats you up and over it
        if(idle>45&&!book&&!T.reduced&&T.q&&document.getElementById('card').hidden)glide()
      }
      {const e=T.mix(1.65,.98,Math.min(1,me.y/(H*.8))**.8);U.uExp.value+=(e-U.uExp.value)*(time<.1||T.reduced?1:1-Math.exp(-dt*1.5))}
      fillStep(dt);moveMen(T.reduced?0:dt);
      cam.position.set(me.x,me.y,me.z);cam.rotation.set(me.pitch,me.yaw,me.roll);if(Math.abs(cam.fov-me.fov)>.001){cam.fov=me.fov;cam.updateProjectionMatrix()}cam.updateMatrixWorld();
      if(lastMove&&!drag&&time-overAt>.05){overAt=time;hoverAt(lastMove)}
      if(over)U.uHover.value=over.i;U.uHoverK.value+=((over&&over.dist<3.4?1:0)-U.uHoverK.value)*(1-Math.exp(-dt*12));
      U.uOnlyK.value+=(onlyGoal-U.uOnlyK.value)*(T.reduced?1:1-Math.exp(-dt*3.2));
      bookStep(dt,time);const goal=book&&book.goal?.62:veil;veilNow+=(goal-veilNow)*(T.reduced?1:1-Math.exp(-dt*(goal===1||veilNow>.7?9:3.5)));U.uVeil.value=veilNow<.002?0:veilNow;
      // the count climbs with the pull back, and settles on the total as soon as anything else happens
      {const c=mode==='tour'&&shot===0&&fillT<0&&!T.reduced?counted:0;if(c!==shown){shown=c;if(c){hb.textContent=full(c);hp.textContent=ONE(c)}else text()}}
      const show=T.reduced||mode==='free'||shot>0||shotT>4.2;if(show!==head0||time<=dt*1.5){head0=show;el.classList.toggle('lib-early',!show)}
      const fl=bound(0,N-1,Math.floor((me.y+.4)/G.fh));if(fl!==lift.f){lift.f=fl;for(const [n,b] of lb)n===fl?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current')}
      if(T.still)return;
      if(!shDone)drawShadow();
      // mirror picture for the pool, only when it can be seen
      water.visible=me.y>yW;const seen=me.pitch-cam.fov*.0088<-.02&&me.y<H;
      if(seen){refCam.fov=cam.fov;refCam.aspect=cam.aspect;refCam.updateProjectionMatrix();refCam.position.set(me.x,2*yW-me.y,me.z);refCam.rotation.set(-me.pitch,me.yaw,0);refCam.updateMatrixWorld();
        water.material.uniforms.uRefM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(refCam.projectionMatrix).multiply(refCam.matrixWorldInverse);
        for(const q of walls){q.near.visible=false;q.far.visible=true}glass.visible=water.visible=false;r.setRenderTarget(ref);r.clear();r.render(scene,refCam);r.setRenderTarget(null);glass.visible=water.visible=true}
      // full books up close, a single face each further away
      for(const q of walls){const {n,s}=q,o=wd[n],lx=me.x*RT[s][0]+me.z*RT[s][1],lo2=o-(me.x*OUT[s][0]+me.z*OUT[s][1]),dy=Math.max(0,yf[n]-me.y,me.y-yf[n]-shelfTop),d=Math.hypot(lo2,dy,Math.max(0,Math.abs(lx)-o)),nr=d<4.5;q.near.visible=nr;q.far.visible=!nr}
      r.autoClear=true;r.render(scene,cam);
      if(book&&book.k>0){r.autoClear=false;r.clearDepth();r.render(front,cam);r.autoClear=true}
    },
    lib:{me,way,room,B,G,cells,walls,U,go,toFloor,toDay,openBook,closeBook,only,get hero(){return hero},startFill,L,flights,get fly(){return fly},set(q){mode='free';fly=null;me.roll=0;Object.assign(me,q)},shot(i,k){mode='tour';shot=i;shotT=k;from=null},get mode(){return mode},get book(){return book},info:r.info,widePose},
    destroy(){removeEventListener('keydown',esc);removeEventListener('blur',drop);for(const q of trash)q.dispose();front.traverse(o=>o.geometry?.dispose());S.destroy()}};
}});
}
