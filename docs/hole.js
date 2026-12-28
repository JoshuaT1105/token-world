// Black hole: every day is one ring of the glowing disc, oldest at the rim, newest at the inner edge.
// Light really bends here. Each pixel follows one photon back through the Schwarzschild metric (after Gargantua and
// Eric Bruneton's black hole shader). Lengths are in horizon radii, so the horizon is r = 1, the photon sphere is 1.5
// and the last stable orbit, where the disc ends, is 3.
//
// A photon stays in one plane through the hole, and there u = 1/r obeys u'' = 1.5u² - u, where ' is d/d(angle swept).
// So a path is a handful of steps of a one-number equation, and every ray meets the disc plane at a known angle and then
// again every half turn. That makes the picture exact and cheap, and lets the same few lines run on the CPU (`swing`)
// to find the day under the pointer and the bent image of anything in orbit.
{
const TAU=Math.PI*2,R_IN=3,R_OUT=10.6;
const PACE=5.8;                 // light crosses one horizon radius in 1/PACE seconds; sets every orbital speed
const spin=r=>PACE*Math.sqrt(.5/(r*r*r));   // Kepler, radians per far-away second
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sessionDays=s=>{const m=new Map();for(const r of s.rows){const d=m.get(r.d)||m.set(r.d,{k:r.d,t:0}).get(r.d);d.t+=r.t}return [...m.values()]};
const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],len=a=>Math.sqrt(dot(a,a)),unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]};

// ---- Light paths on the CPU -------------------------------------------------------------------------------------
// One Runge-Kutta-Nystrom step of u'' = 1.5u² - u. The shader has the same step.
const Q={u:0,v:0};
const step=h=>{const u=Q.u,v=Q.v,a=u*(1.5*u-1),p=u+.5*h*v+.125*h*h*a,b=p*(1.5*p-1),q=u+h*v+.5*h*h*b,c=q*(1.5*q-1);Q.u=u+h*v+h*h/6*(a+2*b);Q.v=v+h/6*(a+4*b+c)};
// Follow a photon that starts at u with slope v through `turn` radians. Returns u there, 9 if it fell in, -1 if it got away.
const swing=(u,v,turn)=>{
  Q.u=u;Q.v=v;let left=turn;
  for(let i=0;i<220&&left>1e-7;i++){let h=Math.min(.2,left);if(Q.v>0)h=Math.min(h,.3*(Q.u+.1)/Q.v);else if(Q.v<0)h=Math.min(h,1.2*Math.atan2(Q.u,-Q.v)+1e-4);
    step(h);left-=h;if(Q.u>1)return 9;if(Q.u<=0)return -1}
  return Q.u};

// ---- Shaders ----------------------------------------------------------------------------------------------------
const VERT=`#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;precision highp samplerCube;in vec2 uv;out vec4 o;
#define PI 3.14159265359
#define TAU 6.28318530718
// Our own smoothstep, because the built-in one is undefined when it runs downhill
float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
`;
// The far sky, painted once into a cube: a dusty galactic band and a dust of unresolved stars.
const SKY=HEAD+`uniform mat3 face;
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(face*vec3(uv*2.-1.,1.));
  vec3 pole=normalize(vec3(.42,.80,-.38)),core=normalize(cross(pole,vec3(.3,.1,1.)));
  float h=dot(d,pole),along=.5+.5*dot(d,core);
  vec3 w=vec3(fbm(d*3.+4.),fbm(d*3.+9.),fbm(d*3.+17.))-.5;
  float glow=exp(-h*h/(.012+.05*along*along))*(.18+along*along*.9);
  float clouds=fbm(d*5.+w*2.2),fine=fbm(d*17.+w*3.);
  float lane=ss(.42,.66,fbm(d*vec3(7.)+w*3.4+31.))*exp(-pow(h+.03*(clouds-.5),2.)/.006);
  float b=glow*(.25+1.5*clouds*clouds)*(.55+.9*fine)*(1.-.88*lane);
  vec3 c=b*mix(vec3(.55,.66,.95),vec3(1.,.80,.58),clamp(along*1.3-.25+.5*(clouds-.5),0.,1.));
  // Unresolved stars, thicker inside the band
  float s=0.;for(int k=0;k<2;k++){vec3 q=d*(k==0?170.:290.),i=floor(q);vec3 r=hash3(i+float(k)*57.);float m=length(q-i-(.25+.5*r));s+=pow(r.z,9.)*ss(.42,.0,m)*(k==0?1.:.7);}
  c*=ss(.02,.55,b);o=vec4(c*.10+s*(.035+.8*b)*vec3(1.,.95,.88),1.);}`;
const HOLE=HEAD+`
uniform vec2 res,jit,shift;uniform vec3 cam,beta;uniform mat3 look;
uniform float tanf,uc,sc,gam,time,pix,starpix,inner,outer,sky,discGain,ring,haze,wild,mine;   // wild: how much the silk may vary, more when rings are wide

uniform vec4 pick;      // ring under the pointer: outer radius, inner radius, strength, extra light
uniform vec4 fall;      // session being fed: start radius, start angle, progress 0..1, on
uniform vec4 fallCol;
uniform sampler2D prof,soft,noise,heat,flare;uniform samplerCube cube;
const float TURNS=2.35,REND=2.75;
vec3 bb(float k){return textureLod(heat,vec2(clamp(log2(k/1000.)/4.6,0.,1.),.5),0.).rgb;}   // black-body colour, kelvin
// Silk: thin ringlets that each turn at their own Kepler speed, so the shear never winds the pattern up.
float silk(float r,float az,float foot){
  float f=0.,amp=.62,w=.74;float m=1.;
  for(int k=0;k<5;k++){
    float keep=1.-ss(.4,1.3,foot/w);if(keep<=0.)break;
    float q=r/w+float(k)*.37,i=floor(q),t=q-i;t=t*t*(3.-2.*t);
    vec2 n;for(int j=0;j<2;j++){float a=i+float(j),rr=max(1.6,(a-float(k)*.37)*w);
      float turn=az/TAU+fract(time*${(PACE*Math.sqrt(.5)/TAU).toFixed(6)}/(rr*sqrt(rr)));
      float row=fract(sin(a*12.9898+float(k)*78.233)*43758.5453);
      n[j]=textureLod(noise,vec2(turn*m+row*7.3,(floor(row*256.)+.5)/256.),0.).r;}
    f+=amp*keep*(mix(n.x,n.y,t)*2.-1.);amp*=.8;w*=.40;m+=k<2?1.:3.;}
  return f;}
// Light and cover of the disc where a ray crosses it. g is how much the light is shifted, 1 for none.
vec4 disc(float r,float az,float g,float cosi,float foot){
  vec4 c=vec4(0);
  float lod=log2(max(foot,1e-5)/((outer-inner)/2048.));
  if(r<outer+foot&&r>inner-.9){
    float s=silk(r,az,foot);
    vec4 p=textureLod(prof,vec2((outer-r)/(outer-inner),.5),lod);
    if(r<inner)p=textureLod(prof,vec2(.998,.5),2.)*pow(max(0.,1.-(inner-r)/.9),3.)*.22;   // the last gas, tipping in
    p*=ss(outer+foot,outer-foot,r);
    float dens=exp(s*(1.4+1.5*wild)-.3-.55*wild);
    float lit=1.;
    if(pick.z>0.){float e=foot*.7+.004,in1=ss(pick.x+e*2.,pick.x,r)*ss(pick.y-e*2.,pick.y,r);lit=mix(1.,mix(.05,pick.w,in1),pick.z);p.r+=in1*pick.z*.12;p.b+=in1*pick.z*.6;}
    if(mine>0.){float own=textureLod(flare,vec2((outer-r)/(outer-inner),.5),max(0.,lod-1.)).r;lit*=mix(1.,.05+2.4*own,mine);p.r+=own*mine*.10;}
    float gi=g*g*sqrt(g);
    vec3 e=bb(p.g/max(p.b,1e-3)*pow(g,.8)*exp(s*(.45+.95*wild)-.04-.42*wild))*p.r*dens*lit*gi;
    float tau=p.b*dens/max(cosi,.09)*.55;
    c.a=1.-exp(-tau);c.rgb=e*(c.a*.75+.25*min(1.,tau));
  }
  // The session falling in: a log spiral with a bright head, plus a flare in every ring the session worked on.
  if(fall.w>0.&&r<fall.x+.5&&r>REND){
    float L=log(fall.x/REND),x=log(fall.x/min(r,fall.x))/L,xh=pow(fall.z,1.25),xt=pow(max(0.,fall.z-.30-.25*fall.z)/.9,1.25);
    float a=fall.y-TAU*TURNS*x,dd=mod(az-a+PI,TAU)-PI;
    float dist=dd*r/sqrt(1.+pow(TAU*TURNS/L,2.));
    float wid=.05+.13*(1.-x)*ss(0.,.25,fall.z)*(1.-.5*fall.z)+foot*.7;
    float along=ss(xh+.004,xh-.05,x)*ss(xt-.10,xt+.10,x);
    float strands=.15+1.5*pow(textureLod(noise,vec2(x*2.-time*.12,(dist/wid+3.)*2.2/256.+.013),0.).r,1.6);
    float hd=exp(-pow((x-xh)*L*r/.35,2.))*2.;
    float glow=exp(-dist*dist/(wid*wid))*(along*strands+hd)+.03*exp(-abs(dist)/(wid*2.5))*along;
    glow*=ss(1.,.93,fall.z)*ss(fall.x+.5,fall.x-1.6,r);
    c.rgb+=fallCol.rgb*glow*2.6*g*g;c.a=max(c.a,min(.6,glow*.6));
    float seen=(fall.z*1.35-pow(x,.8))*8.;
    float fl=textureLod(flare,vec2((outer-r)/(outer-inner),.5),max(0.,lod-1.)).r*ss(0.,.35,seen)*exp(-max(0.,seen)*.34);
    if(r<outer&&r>inner)c.rgb+=fallCol.rgb*fl*g*g*2.4*(.4+.6*strands);
  }
  return c;}
// Sharp stars. They are drawn in the direction the light came from, so lensing smears them into arcs by itself.
vec3 stars(vec3 d){vec3 c=vec3(0);
  for(int k=0;k<3;k++){float n=k==0?9.:k==1?21.:44.;vec3 q=d*n,i=floor(q),r=hash3(i+float(k)*91.7);
    vec3 s=normalize(i+.22+.56*r);float m=length(s-d)/starpix;if(m>3.)continue;
    float mag=fract(r.x*91.3+r.y*47.1);mag*=mag;float b=k==0?3.*mag*mag*step(.5,r.z):k==1?1.2*mag*mag*mag*step(.4,r.y):.5*mag*mag*mag*step(.62,r.y);
    float t=fract(r.z*57.7);
    c+=b*exp(-m*m*1.5)*mix(vec3(1.,.72,.48),vec3(.66,.80,1.),ss(.15,.8,t));}
  return c;}
void main(){
  vec2 p=((gl_FragCoord.xy+jit)/res*2.-1.-shift)*vec2(tanf*res.x/res.y,tanf);
  vec3 d=normalize(look*vec3(p,1.));
  // A moving camera sees a tilted, shifted sky: relativistic aberration and Doppler shift.
  float bd=dot(beta,d),dop=1./(gam*(1.-bd)),b2=dot(beta,beta);
  if(b2>1e-8)d=normalize(d+beta*((gam-1.)*bd/b2-gam));
  float rc=1./uc;vec3 er=cam/rc;float cr=dot(d,er);vec3 tv=d-cr*er;float st=max(length(tv),1e-6);vec3 e2=tv/st;
  float u=uc,v=-uc*cr/st*sc,b=st/(uc*sc),Lz=b*cross(er,e2).y;
  float phi=0.,next=atan(-er.y,e2.y);if(next<1e-4)next+=PI;
  vec3 col=vec3(0);float T=1.;bool away=false;
  int n=0;float yy=er.y;
  for(int i=0;i<80;i++){
    if(v>0.&&b<2.598&&u>1.02/(inner-.9))break;             // inside the last ring and too low to turn back: black
    float h=.24;                                            // off by under a thirtieth of a pixel, checked against tiny steps
    if(v>0.)h=min(h,.45*(u+.1)/v);else h=min(h,1.2*atan(u,-v)+1e-4);
    bool hit=phi+h>=next-1e-5;if(hit)h=next-phi;
    float a=u*(1.5*u-1.),q=u+.5*h*v+.125*h*h*a,k2=q*(1.5*q-1.),w=u+h*v+.5*h*h*k2,k3=w*(1.5*w-1.);
    float u1=u+h*v+h*h/6.*(a+2.*k2),v1=v+h/6.*(a+4.*k2+k3);
    if(u1>1.||(i>0&&u1>.9995))break;                       // through the horizon
    if(u1<=0.){                                             // escaped: find where u reaches zero inside this step
      float x=clamp(u/(u-u1),0.,1.);
      for(int j=0;j<3;j++){float y=1.-x,f=u*(1.+2.*x)*y*y+h*v*x*y*y+u1*x*x*(3.-2.*x)-h*v1*x*x*y;
        float df=(u1-u)*6.*x*y+h*v*(1.-4.*x+3.*x*x)+h*v1*(3.*x*x-2.*x);x=clamp(x-f/min(df,-1e-6),0.,1.);}
      phi+=x*h;away=true;break;}
    // Thin glowing gas hanging just above and below the disc: its light over one step, height taken as a straight line
    if(haze>0.){float y0=yy,y1=hit?0.:er.y*cos(phi+h)+e2.y*sin(phi+h),near=min(abs(y0),abs(y1));yy=y1;
      if(near<.2){const float H=.085;float k=abs(y0)/max(abs(y0)+abs(y1),1e-5),um=mix(u,u1,k),r=1./max(um,.02);
        if(r<outer+2.5&&r>inner-.7){float dy=y1-y0,thick=abs(dy)>1e-4?H*(tanh(1.2*y1/H)-tanh(1.2*y0/H))/dy:exp(-near*near/(H*H));
          float dr=mix(v,v1,k)/(um*um),ds=h*sqrt(dr*dr+r*r)/r;
          vec4 pr=textureLod(soft,vec2((outer-r)/(outer-inner),.5),0.);float g=min(6.,sqrt(max(.02,1.-1.5*um))/(1.+sqrt(.5*um*um*um)*Lz)*dop/sc);
          col+=T*bb(pr.g/max(pr.b,.05)*pow(g,.8))*pr.r*g*g*abs(thick)*ds*haze*discGain*ss(outer+2.5,outer-2.,r)*ss(inner-.7,inner+.8,r);}}}
    phi+=h;u=u1;v=v1;
    if(hit){
      next+=PI;float r=1./u;
      if(r<outer+8.){
        float cp=cos(phi),sp=sin(phi);vec3 rd=er*cp+e2*sp;
        float dr=-v/(u*u),up=(-er.y*sp+e2.y*cp)*r,run=sqrt(dr*dr/(1.-u)+r*r),cosi=abs(up)/run;
        float far=sqrt(max(0.,rc*rc+r*r-2.*rc*r*cp)),hz=sqrt(max(1e-6,1.-cosi*cosi)),rad=clamp(abs(dr)/sqrt(1.-u)/run/hz,0.,1.);
        // Images that went round the back are squeezed, so one pixel covers far more of the disc
        float foot=pix*far*(n==0?1.:n==1?3.:60.)*sqrt(rad*rad/max(cosi*cosi,.0009)+1.-rad*rad);
        float g=sqrt(max(.02,1.-1.5*u))/(1.+sqrt(.5*u*u*u)*Lz)*dop/sc;
        if(n<2||rc<1.6){vec4 s=disc(r,atan(rd.z,rd.x),min(g,6.),cosi,foot);
        col+=T*s.rgb*discGain;T*=1.-s.a;if(T<.012)break;}
      }
      n++;}
  }
  if(away){vec3 w=er*cos(phi)+e2*sin(phi);float g=dop/sc,gi=min(g*sqrt(g),9.);
    vec3 s=stars(w)*1.15+textureLod(cube,w,max(0.,log2(starpix*490.))).rgb;
    s*=mix(vec3(1),vec3(.72,.88,1.25),clamp(log2(g)*.45,-.8,1.));
    col+=T*s*gi*sky;}
  // The photon ring: every later image of the disc, piled up at the one impact parameter that circles the hole for ever.
  // It is far thinner than a pixel, so it is drawn as a line of the right place and light rather than sampled.
  if(rc>1.6&&cr<0.){float px=rc*pix/sc,wd=max(px*.75,.007),m=(b-2.6085)/wd,g=sqrt(.62)/(1.+.088*Lz)*dop/sc;
    col+=T*exp(-m*m)*bb(6200.*pow(g,.8))*g*g*ring*min(1.,.022/wd);}
  o=vec4(min(col,vec3(60.)),1.);}`;
// Small bright bodies, already bent on the CPU.
const BODYV=`#version 300 es
in vec2 p;in vec2 q;in vec4 c;out vec2 uv;out vec4 k;void main(){uv=q;k=c;gl_Position=vec4(p,0.,1.);}`;
const BODY=HEAD+`in vec4 k;void main(){float r=length(uv)*k.a;float edge=max(0.,1.-length(uv));
  o=vec4(k.rgb*(ss(1.15,.75,r)*3.2+.55*edge*edge/(.35+r*r)),1.);}`;
// Sessions falling beside you: one glass globe of plasma each, plus the sparks they feed on. Drawn flat, because they move with you.
const ORBV=`#version 300 es
in vec2 p;in vec4 a;in vec4 b;in vec4 c;in vec2 d;uniform vec2 win;out vec2 uv;flat out vec4 k;flat out vec4 col;
void main(){uv=p*(b.z>.5?1.:2.1);vec2 q=uv*a.zw;q=a.xy+vec2(q.x*b.x-q.y*b.y,q.x*b.y+q.y*b.x);k=vec4(b.z,b.w,d);col=c;gl_Position=vec4(q.x/win.x*2.-1.,1.-q.y/win.y*2.,0.,1.);}`;
const ORB=HEAD+`flat in vec4 k;flat in vec4 col;uniform float time,gain;
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
  return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+e.yyy),f.x),f.y),f.z);}
void main(){float r=length(uv),A=col.a;vec3 c=col.rgb;
  if(k.x>.5){float t=uv.x*.5+.5;o=vec4(c*gain*A*exp(-uv.y*uv.y*5.)*ss(0.,.85,t)*ss(1.,.9,t)*2.2,0.);return;}
  float px=k.w,body=ss(1.+1.2/px,1.-1.2/px,r);vec3 e=vec3(0);
  if(r<1.02){float z=sqrt(max(0.,1.-r*r)),w=time*.16+k.y*40.;vec3 n=vec3(uv.x,-uv.y,z),q=vec3(n.x*cos(w)+n.z*sin(w),n.y,n.z*cos(w)-n.x*sin(w));
    vec3 s=q*2.3+k.y*91.;float a=vn(s+time*.05),f=vn(s*2.1+a*2.4+time*.09),g=vn(s*4.6+f*2.6-time*.12);
    float vein=pow(1.-abs(2.*(f*.62+g*.38)-1.),7.),rim=pow(1.-z,2.4);
    e=c*(.055+.30*a*a+.55*vein*(.35+.65*rim))+mix(c,vec3(1),.30)*rim*(1.05+1.5*k.z);
    e+=mix(c,vec3(1),.45)*pow(max(0.,dot(n,normalize(vec3(-.5,.62,.62)))),26.)*.5;            // a soft highlight, from the light of the disc
    e*=1.+.55*k.z;e=mix(e,mix(c,vec3(1),.25)*1.25,ss(13.,3.,px));}
  float halo=exp(-max(0.,r-1.)*4.6)*ss(2.1,1.2,r)*(.26+.85*k.z);
  o=vec4((e*body+c*halo*(1.-body))*gain*A,body*A);}`;
// Blend a new jittered frame into the running average, clipped to what its neighbours allow so nothing ghosts.
const MIX=HEAD+`uniform sampler2D cur,old;uniform vec2 px;uniform float keep,clip;
vec3 sq(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){return c/max(1e-3,1.-max(c.r,max(c.g,c.b)));}
void main(){vec3 c=sq(texture(cur,uv).rgb),h=sq(texture(old,uv).rgb);
  if(clip>0.){vec3 m=vec3(0),s=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 t=sq(texture(cur,uv+vec2(x,y)*px).rgb);m+=t;s+=t*t;}
    m/=9.;s=sqrt(max(vec3(0),s/9.-m*m))*clip+.002;h=clamp(h,m-s,m+s);}
  o=vec4(un(mix(c,h,keep)),1.);}`;
const DOWN=HEAD+`uniform sampler2D a;uniform vec2 px;uniform float first;
vec3 t(float x,float y){vec3 c=texture(a,uv+vec2(x,y)*px).rgb;return first>0.?c/(1.+.12*max(c.r,max(c.g,c.b))):c;}
void main(){o=vec4((t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125+(t(-2.,-2.)+t(2.,-2.)+t(-2.,2.)+t(2.,2.))*.03125+(t(0.,-2.)+t(0.,2.)+t(-2.,0.)+t(2.,0.))*.0625+t(0.,0.)*.125,1.);}`;
const UP=HEAD+`uniform sampler2D a;uniform vec2 px;uniform float k;
vec3 t(float x,float y){return texture(a,uv+vec2(x,y)*px).rgb;}
void main(){o=vec4(((t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))+2.*(t(0.,-1.)+t(0.,1.)+t(-1.,0.)+t(1.,0.))+4.*t(0.,0.))/16.*k,1.);}`;
const FILM=HEAD+`uniform sampler2D a,b;uniform float seed,expo,fade,glow,aspect;uniform vec4 wave;uniform vec3 shades;   // headline, menu bar, clocks

vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 at=uv;
  // A ripple through space after a big meal
  if(wave.w>0.){vec2 e=(uv-wave.xy)*vec2(aspect,1.);float l=length(e),x=(l-wave.z)/.07;at+=e/max(l,1e-3)*sin(x*3.)*exp(-x*x)*wave.w/vec2(aspect,1.);}
  vec3 c=texture(a,at).rgb+texture(b,at).rgb*glow;
  vec2 q=(uv-.5)*vec2(aspect,1.);c*=expo*(1.-.22*ss(.35,1.25,length(q)));
  // Bright gas keeps its colour and its streaks: the shoulder squeezes brightness only, never one channel at a time
  float m=max(c.r,max(c.g,c.b));if(m>.55)c*=(.55+.36*log(1.+(m-.55)/.36))/m;
  // Soft shade behind the headline, so words stay readable wherever the disc goes
  c*=(1.-shades.x*ss(1.,.25,length((uv-vec2(0.,1.))/vec2(.62,.50))))*(1.-shades.y*ss(.80,1.,uv.y))*(1.-shades.z*ss(1.,.2,length(uv/vec2(.42,.42))));
  c=aces(c);c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float n=hash(vec3(gl_FragCoord.xy,seed))+hash(vec3(gl_FragCoord.yx+31.,seed+3.))-1.,l=dot(c,vec3(.3,.6,.1));
  c+=n*(.010+.030*sqrt(l)*(1.-l));o=vec4(c*fade,1.);}`;

// ---- Small WebGL2 kit -------------------------------------------------------------------------------------------
const kit=canvas=>{
  const g=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!g||!(g.getExtension('EXT_color_buffer_float')||g.getExtension('EXT_color_buffer_half_float')))throw new Error('Black hole needs WebGL2 with half-float targets');
  const quad=g.createBuffer(),vao=g.createVertexArray();g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,quad);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
  const prog=(vs,fs,names=['p'])=>{
    const p=g.createProgram();for(const [t,s] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){const h=g.createShader(t);g.shaderSource(h,s);g.compileShader(h);g.attachShader(p,h);g.deleteShader(h);p['s'+t]=h}
    names.forEach((n,i)=>g.bindAttribLocation(p,i,n));g.linkProgram(p);
    if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error('Black hole shader: '+[g.VERTEX_SHADER,g.FRAGMENT_SHADER].map(t=>g.getShaderInfoLog(p['s'+t])).join('')+g.getProgramInfoLog(p));
    const at={};for(let i=0,n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i<n;i++){const a=g.getActiveUniform(p,i);at[a.name]=[g.getUniformLocation(p,a.name),a.type]}
    let unit=0;
    const set=(n,v)=>{const a=at[n];if(!a)return;const [l,t]=a;
      if(t===g.SAMPLER_2D||t===g.SAMPLER_CUBE){g.activeTexture(g.TEXTURE0+unit);g.bindTexture(t===g.SAMPLER_2D?g.TEXTURE_2D:g.TEXTURE_CUBE_MAP,v);g.uniform1i(l,unit++)}
      else if(t===g.FLOAT)g.uniform1f(l,v);else if(t===g.FLOAT_VEC2)g.uniform2fv(l,v);else if(t===g.FLOAT_VEC3)g.uniform3fv(l,v);else if(t===g.FLOAT_VEC4)g.uniform4fv(l,v);else g.uniformMatrix3fv(l,false,v)};
    return {use(){g.useProgram(p);unit=0;return set}}};
  const tex=(w,h,{int=g.RGBA16F,fmt=g.RGBA,type=g.HALF_FLOAT,data=null,min=g.LINEAR,wrap=g.CLAMP_TO_EDGE}={})=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,int,w,h,0,fmt,type,data);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,min);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,wrap);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,wrap);return t};
  const target=(w,h)=>{const t=tex(w,h),f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);return {t,f,w,h,free(){g.deleteTexture(t);g.deleteFramebuffer(f)}}};
  const into=(to,w,h)=>{g.bindFramebuffer(g.FRAMEBUFFER,to);g.viewport(0,0,w,h)};
  const fill=()=>{g.bindVertexArray(vao);g.drawArrays(g.TRIANGLES,0,3)};
  return {g,prog,tex,target,into,fill,vao};
};
// Black-body colours (linear light, brightest channel 1) from 1000 K to about 24000 K, one texel per equal ratio.
const heatRamp=()=>{const a=new Float32Array(256*4);for(let i=0;i<256;i++){const k=10*2**(i/255*4.6);
    const c=[k<=66?1:1.292936*(k-60)**-.1332047592,k<=66?.39008157*Math.log(k)-.63184144:1.12989086*(k-60)**-.0755148492,k>=66?1:k<=19?0:.54320679*Math.log(k-10)-1.19625408].map(x=>clamp(x,0,1)**2.2);
    a.set([c[0],c[1]*T.mix(.81,.95,smooth(18,52,k)),c[2],1],i*4)}return a};   // embers pushed a little redder, so dim reads as glowing, not brown
// Rows of smooth repeating noise, one row per ringlet.
const noiseRows=()=>{const W=1024,H=256,a=new Uint8Array(W*H);let s=7;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647};
  for(let y=0;y<H;y++){const sum=new Float32Array(W);let amp=.5,tot=0;
    for(let n=9;n<=290;n*=2){const v=Array.from({length:n},rnd);tot+=amp;for(let x=0;x<W;x++){const q=x/W*n,i=q|0,f=q-i,k=f*f*(3-2*f);sum[x]+=amp*(v[i]*(1-k)+v[(i+1)%n]*k)}amp*=.55}
    for(let x=0;x<W;x++)a[y*W+x]=clamp((sum[x]/tot-.5)*1.7+.5,0,1)*255}
  return a};

WORLDS.push({key:'hole',label:'Black hole',bg:'#000',fg:'#f6efe4',on:'#0b0908',make(el,P){
  const canvas=T.el('canvas','',null,el);el.classList.add('hole');
  const K=kit(canvas),{g}=K;
  const pHole=K.prog(VERT,HOLE),pBody=K.prog(BODYV,BODY,['p','q','c']),pOrb=K.prog(ORBV,ORB,['p','a','b','c','d']),pMix=K.prog(VERT,MIX),pDown=K.prog(VERT,DOWN),pUp=K.prog(VERT,UP),pFilm=K.prog(VERT,FILM);

  // ---- The data as a disc ----
  const span=P.last-P.from+1,W=(R_OUT-R_IN)/span,byDay=new Map(P.days.map(d=>[d.k,d])),top=Math.max(...P.days.map(d=>d.t));
  const rim=k=>R_OUT-(k-P.from)*W,mid=k=>rim(k)-W/2;                        // outer edge and middle of a day's ring
  const dayAt=r=>r<=R_OUT&&r>=R_IN?byDay.get(P.from+Math.min(span-1,Math.floor((R_OUT-r)/W))):null;
  const wild=smooth(.1,1.6,W),dated=span>330?{year:'numeric'}:{};          // over a year of rings, so dates carry their year
  const kelvin=t=>1850*T.mix(5,2.15,wild)**((t/top)**.42),shine=t=>.075+1.1*(t/top)**.75,cover=t=>.35+3.6*(t/top)**.45;
  const N=2048,prof=new Float32Array(N*4);
  {const fine=smooth(.12,.5,W);                                             // wide rings also show their sessions as ringlets
    const gap=clamp(.10*W,.006,.17);
    for(const d of P.days){
      const parts=T.sessionItems(d).map(x=>x[1]).filter(t=>t>d.t*.004).sort((a,b)=>a-b),sum=parts.reduce((a,b)=>a+b,0);
      // Small sessions sit at the two sides of the ring, the biggest in the middle
      const order=[];parts.forEach((t,i)=>i%2?order.push(t):order.unshift(t));order.reverse();const lo=order.filter((_,i)=>i%2),hi=order.filter((_,i)=>!(i%2)).reverse(),row=[...lo,...hi];
      let x=0;for(const t of row){const w=t/sum,x0=x,x1=x+w;x=x1;
        const a=(P.from===P.last?0:(d.k-P.from)+x0)/span*N,b=((d.k-P.from)+x1)/span*N;
        for(let i=Math.floor(a);i<Math.min(N,b);i++){const r=R_OUT-(i+.5)/N*(R_OUT-R_IN),re=Math.min(rim(d.k)-r,r-rim(d.k)+W),se=Math.min((i+.5-a),(b-i-.5))/N*(R_OUT-R_IN);
          const e=smooth(0,gap,re)*(1-fine*.55*(1-smooth(0,Math.min(.035,w*W*.3),se))),m=T.mix(d.t,t,fine*.7),c=cover(m)*e;
          prof[i*4]=shine(m)*e;prof[i*4+1]=kelvin(m)*c;prof[i*4+2]=c;prof[i*4+3]=1}}
    }}
  // The same rings blurred wide, for the haze over the disc, and how bright the whole disc is, to set the exposure
  const HN=128,soft=new Float32Array(HN*4);let mean=0;
  for(let i=0;i<N;i++)mean+=prof[i*4]*prof[i*4+3]/N;
  for(let i=0;i<HN;i++){let W0=0;for(let j=4;j<N;j+=8){const x=(j/N-(i+.5)/HN)*(R_OUT-R_IN)/.62,k=Math.exp(-x*x);W0+=k;for(let c=0;c<3;c++)soft[i*4+c]+=prof[j*4+c]*k}for(let c=0;c<3;c++)soft[i*4+c]/=W0}
  const gain=clamp((.27/mean)**1.15,.12,1.15);
  const F={int:g.RGBA16F,type:g.FLOAT};
  const tProf=K.tex(N,1,{...F,data:prof,min:g.LINEAR_MIPMAP_LINEAR});g.generateMipmap(g.TEXTURE_2D);
  const ramp=heatRamp(),tHeat=K.tex(256,1,{...F,data:ramp}),tFlare=K.tex(N,1,{...F,data:new Float32Array(N*4),min:g.LINEAR_MIPMAP_LINEAR});
  const tSoft=K.tex(HN,1,{...F,data:soft});
  const tNoise=K.tex(1024,256,{int:g.R8,fmt:g.RED,type:g.UNSIGNED_BYTE,data:noiseRows(),wrap:g.REPEAT});
  const cube=g.createTexture(),CS=768;
  {const p=K.prog(VERT,SKY),f=g.createFramebuffer();g.bindTexture(g.TEXTURE_CUBE_MAP,cube);g.texStorage2D(g.TEXTURE_CUBE_MAP,Math.log2(CS)+1|0,g.RGBA16F,CS,CS);
    g.texParameteri(g.TEXTURE_CUBE_MAP,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_CUBE_MAP,g.TEXTURE_MAG_FILTER,g.LINEAR);
    // Columns are the directions of the face's s axis, t axis and outward normal
    const faces=[[0,0,-1,0,-1,0,1,0,0],[0,0,1,0,-1,0,-1,0,0],[1,0,0,0,0,1,0,1,0],[1,0,0,0,0,-1,0,-1,0],[1,0,0,0,-1,0,0,0,1],[-1,0,0,0,-1,0,0,0,-1]];
    K.into(f,CS,CS);faces.forEach((m,i)=>{g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_CUBE_MAP_POSITIVE_X+i,cube,0);const u=p.use();u('face',m);K.fill()});
    g.bindTexture(g.TEXTURE_CUBE_MAP,cube);g.generateMipmap(g.TEXTURE_CUBE_MAP);g.deleteFramebuffer(f)}

  // ---- Camera ----
  // Orbit angles are unbounded, so you can go over the pole and out the other side.
  const eye={az:.62,el:.17,dist:19.5,roll:-.16,taz:.55,tel:.085,tdist:22};
  const V={pos:[0,0,22],right:[1,0,0],up:[0,1,0],fwd:[0,0,-1],tan:.34,shift:[0,0],beta:[0,0,0],gam:1,uc:1/22,sc:1,expo:1,dim:1,haze:1,veil:0,gas:1,halo:0,stars:1};
  let w=1,h=1,clock=40,alive=0;                                             // clock: seconds far from the hole, which drive every orbit
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const turn=(a,b,q)=>[add(mul(a,Math.cos(q)),b,Math.sin(q)),add(mul(b,Math.cos(q)),a,-Math.sin(q))];   // turn a towards b, and b away
  // Unit vectors at an orbit position: outwards, north and east
  const frameAt=(az,el)=>{const ce=Math.cos(el),se=Math.sin(el),ca=Math.cos(az),sa=Math.sin(az);return {out:[ce*sa,se,ce*ca],north:[-se*sa,ce,-se*ca],east:[ca,0,-sa]}};
  const aim=(fwd,up,roll)=>{V.fwd=fwd;[V.right,V.up]=turn(cross(fwd,up),up,roll)};
  const orbit=()=>{const f=frameAt(eye.az,eye.el);V.pos=mul(f.out,eye.dist);aim(mul(f.out,-1),f.north,eye.roll);V.beta=[0,0,0];V.gam=1;V.uc=1/eye.dist;V.sc=Math.sqrt(1-V.uc)};
  // Pixel to direction of sight, and back
  const sight=(x,y)=>{const a=(x/w*2-1-V.shift[0])*V.tan*w/h,b=(1-y/h*2-V.shift[1])*V.tan;return unit(add(add(V.fwd,V.right,a),V.up,b))};
  const clip=d=>{const z=dot(d,V.fwd);return z<.05?null:[dot(d,V.right)/z/(V.tan*w/h)+V.shift[0],dot(d,V.up)/z/V.tan+V.shift[1]]};
  const screen=d=>{const c=clip(d);return c&&[(c[0]+1)/2*w,(1-c[1])/2*h]};
  // Every place the bent ray through a pixel meets the disc plane, nearest first
  const crossings=(d,most=3)=>{
    const er=unit(V.pos),cr=dot(d,er),tv=add(d,er,-cr),st=Math.max(len(tv),1e-6),e2=unit(tv),out=[];
    let u=V.uc,v=-u*cr/st*V.sc,phi=0,next=Math.atan2(-er[1],e2[1]);if(next<1e-4)next+=Math.PI;
    for(let i=0;i<most;i++){u=swing(u,v,next-phi);if(u===9||u<=0)break;v=Q.v;phi=next;next+=Math.PI;out.push(1/u)}
    return out};
  const pickDay=(x,y)=>{for(const r of crossings(sight(x,y))){const d=dayAt(r);if(d)return d}return null};
  // Where a point in space appears: solve for the ray that swings round to it. side 1 is the direct image, -1 goes round the back.
  const image=(p,side=1)=>{
    const er=unit(V.pos),rb=len(p),cs=clamp(dot(er,p)/rb,-1,1),psi=Math.acos(cs),sweep=side>0?psi:TAU-psi;
    let e2=unit(add(p,er,-cs*rb));if(side<0)e2=mul(e2,-1);const ub=1/rb;
    const at=(th,to)=>swing(V.uc,V.uc/Math.tan(th)*V.sc,to);
    let lo=1e-4,hi=Math.PI-1e-4;for(let i=0;i<24;i++){const m=(lo+hi)/2;at(m,sweep)>ub?lo=m:hi=m}
    const th=(lo+hi)/2,e=1e-3,u0=at(th+e,sweep);if(u0<=0||u0>1)return null;
    // How far a ray e radians off misses by tells how tall the image is
    const slope=-Q.v/(ub*ub),miss=Math.abs(1/u0-rb)/e*rb/Math.hypot(slope,rb);
    let through=1,x=Math.atan2(-er[1],e2[1]);if(x<1e-4)x+=Math.PI;
    if(x<sweep){const u=at(th,x);if(u>0&&u<1){const d=dayAt(1/u);if(d)through=Math.exp(-cover(d.t)*2.2)}}
    return {th,er,e2,e3:cross(er,e2),wide:Math.sin(th)/(rb*Math.max(.02,Math.sin(psi))),tall:1/Math.max(miss,.4),through}};
  const towards=(m,a,th)=>add(mul(m.er,-Math.cos(th)),add(mul(m.e2,Math.cos(a)),m.e3,Math.sin(a)),Math.sin(th));

  // ---- Sessions in orbit: the 12 that cost most, each a small hot body outside the disc ----
  const bodies=P.sessions.slice(0,12).map((s,i,all)=>({s,i,r:R_OUT+1.9+((i*5)%all.length)*.42,a:i*2.39996+1,tilt:(.05+.03*(i%4))*(i%2?1:-1),node:i*1.7,
    size:.03+.10*Math.cbrt(s.t/P.sessions.reduce((a,x)=>Math.max(a,x.t),0)),k:kelvin(top*(.03+.97*s.t/all[0].t)),fed:false,lit:1,hot:0,stretch:0,at:null}));
  const heatOf=k=>{const i=clamp(Math.log2(k/1000)/4.6,0,1)*255|0;return [ramp[i*4],ramp[i*4+1],ramp[i*4+2]]};
  for(const b of bodies)b.col=heatOf(b.k);
  const SEG=14,VERTS=bodies.length*2*(SEG+1)*2,mesh=new Float32Array(VERTS*8);let meshN=0;
  const bVao=g.createVertexArray(),bBuf=g.createBuffer(),bIdx=g.createBuffer();
  {g.bindVertexArray(bVao);g.bindBuffer(g.ARRAY_BUFFER,bBuf);g.bufferData(g.ARRAY_BUFFER,mesh.byteLength,g.DYNAMIC_DRAW);
    [[2,0],[2,8],[4,16]].forEach(([n,o],i)=>{g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,32,o)});
    const ix=[];for(let k=0;k<bodies.length*2;k++)for(let i=0;i<SEG;i++){const a=k*(SEG+1)*2+i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,bIdx);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),g.STATIC_DRAW);g.bindVertexArray(null)}
  const spot=b=>{const c=Math.cos(b.a),s=Math.sin(b.a);return unit([c,Math.sin(b.tilt)*Math.sin(b.a-b.node),s]).map(x=>x*b.r)};
  // Lay each body down as a strip bent round the hole, so it smears into an arc when it passes behind
  const placeBodies=()=>{
    meshN=0;const px=2*V.tan/h;
    for(const b of bodies){b.at=null;if(b.lit<=.01)continue;const p=spot(b);
      for(const side of [1,-1]){const m=image(p,side);if(!m)continue;
        const glow=9*(1+b.hot*.5),R=b.size;
        let ha=R*m.wide*glow,ht=R*m.tall*glow;const min=px*(side>0?11:4);const gain=Math.min(1,ht/min);const big=Math.max(1,ht/(px*46));ha=Math.max(ha/big,min);ht=Math.max(ht/big,min);
        const da=Math.min(3.1,ha/Math.max(.004,Math.sin(m.th))*(1+b.stretch*7)),light=b.lit*m.through*(side>0?1:.8)*(.35+.65*gain)*(1+b.hot);
        if(light<.01)continue;
        if(side>0){const c=screen(towards(m,0,m.th));if(c&&m.through>.3)b.at=[c[0],c[1],Math.max(14,ht/px*.4)]}
        let ok=true;const base=meshN*(SEG+1)*2*8;
        for(let i=0;i<=SEG&&ok;i++){const f=i/SEG*2-1;for(let j=0;j<2;j++){const e=j*2-1,c=clip(towards(m,f*da,clamp(m.th+e*ht,1e-3,3.1)));if(!c){ok=false;break}
          mesh.set([c[0],c[1],f,e,b.col[0]*light,b.col[1]*light,b.col[2]*light,glow],base+(i*2+j)*8)}}
        if(ok)meshN++}}
    if(meshN){g.bindBuffer(g.ARRAY_BUFFER,bBuf);g.bufferSubData(g.ARRAY_BUFFER,0,mesh.subarray(0,meshN*(SEG+1)*16))}};

  // ---- Words ----
  const head=T.el('div','head',null,el),big=T.el('h1','big','',head),sub=T.el('p','','',head);
  const plain=()=>`tokens, ${T.usd(P.cost)} at API prices. ${span<2?`The whole disc is one day, ${T.date(P.last)}.${P.sessions.length>1?' Each ringlet is a session.':''}`:`One ring is one day, ${T.date(P.from,dated)} at the rim, ${T.date(P.last,dated)} on the inside. Hotter means more tokens.`}`;
  const say=(a,b)=>{if(big.textContent!==a)big.textContent=a;if(sub.textContent!==b)sub.textContent=b};
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const count=T.el('div','count',null,el);count.hidden=true;                // tokens swallowed so far, riding on the stream
  const clocks=T.el('div','clocks',null,el);clocks.hidden=true;
  const [mine,far]=['On your clock','Far away'].map(t=>{const d=T.el('div','',null,clocks);T.el('span','',t,d);return T.el('b','','',d)});
  const tools=T.el('div','tools',null,el);tools.setAttribute('role','group');
  const bFeed=T.btn('',()=>feed(),tools),bFall=T.btn('Fall in',()=>dive.on?rise():plunge(),tools);
  const time=s=>s<3600?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:`${(s/3600).toFixed(1)} hours`;

  // Labels: thin lines from a ring's bent image down to its date. Biggest days first, kept apart, plus the first day.
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('aria-hidden','true');el.append(svg);
  let marks=[];
  const setMarks=()=>{for(const m of marks){m.line.remove();m.dot.remove();m.b.remove()}
    const most=w<1000?4:5,far=w<560?1.1:.62,got=[];
    for(const d of [...P.days].sort((a,b)=>b.t-a.t)){if(got.length>=most-(span>40?1:0))break;if(got.every(x=>Math.abs(x.k-d.k)*W>far))got.push(d)}
    if(span>40&&got.every(x=>(x.k-P.from)*W>.6))got.push(P.days[0]);
    got.sort((a,b)=>b.k-a.k);
    marks=got.map((d,i)=>{const line=document.createElementNS(NS,'line'),dot=document.createElementNS(NS,'circle');dot.setAttribute('r',3);svg.append(line,dot);
      const b=T.btn('',()=>openDay(d),el,'mark');T.el('b','',T.date(d.k,dated),b);T.el('span','',T.tok(d.t),b);return {d,b,line,dot,see:0,q:null,n:got.length}})};
  const placeMarks=dt=>{
    const quiet=dive.on||!card.hidden||feeding,flip=Math.sin(eye.el)<0?-1:1,phone=w<560;
    const pts=marks.map((m,i)=>{const q=eye.az+T.mix(phone?.35:.42,phone?1.0:1.28,marks.length>1?i/(marks.length-1):0),r=mid(m.d.k),find=q=>{const im=image([Math.sin(q)*r,0,Math.cos(q)*r]);return im&&im.th<2.2?screen(towards(im,0,im.th)):null};
      // On a narrow window the rim runs off the side, so slide the label round its ring to a part that shows
      let p=find(q-(m.q||0));const room=w-(phone?(dated.year?92:74):40);if(p&&phone){m.q=clamp((m.q||0)+(p[0]>room-(marks.length-1-i)*24?1:p[0]<room-70-(marks.length-1-i)*24?-1:0)*dt*.7,0,1.1)}return p});
    marks.forEach((m,i)=>{const p=pts[i];let on=!quiet&&!!p;
      if(p){const q=(flip>0?h-(phone?176:128):h*.3)-i*(phone?52:46)*flip,y=flip>0?Math.max(q,p[1]+34):Math.min(q,p[1]-34),x=clamp(p[0],8,w-(phone?88:96));m.p=p;m.x=x;m.y=y;
        if(p[0]<4||p[0]>w-20||y>h-84||y<70||(y<270&&x<560))on=false;
        else if(on&&pickDay(x+30,y))on=false}
      m.see=T.reduced?+on:clamp(m.see+(on?dt*1.6:-dt*4),0,1);
      const a=smooth(0,1,m.see);m.b.style.opacity=a;m.b.style.visibility=a<.05?'hidden':'visible';m.line.style.opacity=m.dot.style.opacity=a;
      if(p&&a>0){const end=T.mix(p[1],m.y,a);m.b.style.transform=`translate(${m.x}px,${m.y-(flip>0?6:38)}px)`;
        m.line.setAttribute('x1',p[0]);m.line.setAttribute('y1',p[1]);m.line.setAttribute('x2',m.x);m.line.setAttribute('y2',end);m.dot.setAttribute('cx',p[0]);m.dot.setAttribute('cy',p[1])}})};

  // ---- Day under the pointer, and cards ----
  const card=document.getElementById('card'),pick={d:null,k:0,sel:null,hover:null,mine:0};
  const openDay=d=>{const i=P.days.indexOf(d);pick.sel=d;tip.hidden=true;
    T.card({title:T.date(d.k,{weekday:'long',...dated}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`,items:T.sessionItems(d),prev:i>0?()=>openDay(P.days[i-1]):null,next:i<P.days.length-1?()=>openDay(P.days[i+1]):null,close(){if(pick.sel===d)pick.sel=null}})};
  let chosen=null;
  const openBody=b=>{chosen=b;T.sessionCard(b.s,()=>{if(chosen===b)chosen=null});card.querySelector('p').after(T.btn('Drop it in',feed,null,'drop'))};
  const label=()=>{bFeed.textContent=bodies.every(b=>b.fed)?bodies.length<2?'Put the session back':'Put the sessions back':'Feed it a session'};
  const bodyAt=(x,y)=>{let best=null,bd=1e9;for(const b of bodies)if(b.at&&!b.fed){const d=Math.hypot(b.at[0]-x,b.at[1]-y);if(d<Math.max(b.at[2],coarse?26:16)&&d<bd){bd=d;best=b}}return best};
  let coarse=matchMedia('(pointer:coarse)').matches;

  // ---- Feeding ----
  // The body is pulled into a spiral stream in the disc plane. Each ring it worked on flares as the head goes by.
  let ringsOf=null;
  const showRings=b=>{if(ringsOf===b)return;ringsOf=b;const days=sessionDays(b.s),most=Math.max(...days.map(d=>d.t)),a=new Float32Array(N*4);
    for(const d of days){const v=.12+.88*Math.sqrt(d.t/most);for(let i=Math.floor((d.k-P.from)/span*N);i<(d.k-P.from+1)/span*N;i++){const x=((i+.5)/N*span)%1;a[i*4]=v*smooth(0,.16,x)*smooth(1,.84,x)}}
    g.bindTexture(g.TEXTURE_2D,tFlare);g.texSubImage2D(g.TEXTURE_2D,0,0,0,N,1,g.RGBA,g.FLOAT,a);g.generateMipmap(g.TEXTURE_2D)};
  const FEED=9.5;let feeding=null,news=0,flash=0,wave=null;
  const feed=()=>{
    if(feeding||dive.on)return;
    if(bodies.every(b=>b.fed)){for(const b of bodies)b.fed=false;label();return}
    const b=chosen||bodies.find(b=>!b.fed);b.fed=true;T.close();
    showRings(b);
    feeding={b,days:sessionDays(b.s),t:0,r:b.r,a:Math.atan2(Math.sin(b.a),Math.cos(b.a)),done:false,el:eye.tel};if(!T.reduced){eye.tel+=clamp(.34*Math.sign(Math.sin(eye.tel)||1)-Math.asin(Math.sin(eye.tel)),-.4,.4)*north();idle=5}bFeed.disabled=true;tip.hidden=true};
  const feedStep=dt=>{const f=feeding,b=f.b;f.t+=dt;const z=f.t/FEED;
    b.stretch=smooth(0,1.6,f.t);b.lit=1-smooth(.5,1.7,f.t);b.tilt*=Math.exp(-dt*4);b.r=T.mix(f.r,f.r-.6,smooth(0,2,f.t));
    // Head of the stream in the same terms as the shader: which days has it already passed
    const L=Math.log(f.r/2.75),rh=f.r*Math.exp(-L*Math.pow(Math.min(1,z),1.25));let got=0;for(const d of f.days)if(mid(d.k)>rh)got+=d.t;
    f.got=T.mix(f.got||0,got,1-Math.exp(-dt*5));if(rh<R_IN||f.got>b.s.t*.999)f.got=T.mix(f.got,b.s.t,1-Math.exp(-dt*5));
    if(z>.98&&!f.done){f.done=true;flash=T.reduced?0:1;wave=T.reduced?null:{t:0,k:.4+.6*Math.cbrt(b.s.t/bodies[0].s.t)}}
    // The headline stays on the true total; the count that climbs rides on the head of the stream
    const part=b.s.t/P.tokens*100;say(T.tok(P.tokens),`tokens. Falling in: ${T.name(b.s.k)}, ${T.tok(b.s.t)} of them, ${part<.1?'under 0.1':part.toFixed(part<10?1:0)}% of the mass.`);
    const x=Math.pow(Math.min(1,z),1.25),q=f.a-TAU*2.35*x,rr=Math.max(3,rh),im=image([Math.cos(q)*rr,0,Math.sin(q)*rr]),at=im&&screen(towards(im,0,im.th));
    if(at)f.at=f.at?[T.mix(f.at[0],at[0],1-Math.exp(-dt*9)),T.mix(f.at[1],at[1],1-Math.exp(-dt*9))]:at;
    const seen=smooth(.8,1.6,f.t)*(1-smooth(1.16,1.3,z));count.hidden=seen<.02||!f.at||rh>R_OUT;
    if(!count.hidden){const day=T.date(clamp(P.from+Math.floor((R_OUT-rh)/W),P.from,P.last),dated),text=f.got<1e3?day:`${day}: ${T.tok(f.got)} in`;if(count.textContent!==text)count.textContent=text;count.style.opacity=seen;count.style.transform=`translate(${clamp(f.at[0]+18,8,w-count.offsetWidth-8)}px,${clamp(f.at[1]-58,250,h-120)}px)`}
    if(z>1.32){feeding=null;count.hidden=true;if(!T.reduced&&idle>5)eye.tel=f.el;bFeed.disabled=false;b.stretch=0;label();news=7;const n=bodies.filter(b=>b.fed),t=n.reduce((a,b)=>a+b.s.t,0);
      f.note=n.length>1?`tokens. You have dropped ${n.length} sessions in, ${T.tok(t)} tokens together.`:P.sessions.length<2?'tokens. That session was all of them.':`tokens. That session was ${T.tok(t)} of them.`;lastNote=f.note}};
  let lastNote='';

  // ---- Falling in ----
  // The way down as height above the horizon at each second of your own time, held in logs so the last stretch can go on for ever.
  const EVEN=6.5,BUSY=9.5;                                                 // extra seconds shared out by day, and by tokens
  const PATH=[[0,3.04,.085],[3.6,2.36,.12],[6.8,2.0,.065],[10.2,1.55,.10],[12.9,.9,.075],[15.2,.1,.16],[17.3,-.7,.30],[20,-3,.40],[22.8,-8,.42],[27,-14.2,.42]],LAST=27;
  const dive={on:false,t:0,far:0,az:0,side:1,black:0,rate:1,peek:[0,0]};
  const along=(t,c)=>{let i=1;while(i<PATH.length-1&&PATH[i][0]<t)i++;const P0=PATH[i-1],P1=PATH[i],hh=P1[0]-P0[0],x=clamp((t-P0[0])/hh,0,1);
    const s=(a,b)=>(b[c]-a[c])/(b[0]-a[0]),m=j=>{if(j<=0)return s(PATH[0],PATH[1])*.4;if(j>=PATH.length-1)return s(PATH[j-1],PATH[j]);const a=s(PATH[j-1],PATH[j]),b=s(PATH[j],PATH[j+1]);return a*b<=0?0:2*a*b/(a+b)};
    const x2=x*x,x3=x2*x;return (2*x3-3*x2+1)*P0[c]+(x3-2*x2+x)*hh*m(i-1)+(3*x2-2*x3)*P1[c]+(x3-x2)*hh*m(i)};
  // Crossing the rings is slowed down, partly evenly and partly by tokens, so the busy days get long enough to watch.
  const WARP=.01,own=new Float32Array(LAST/WARP+2);
  {const M=240,dens=new Float32Array(M),rOf=i=>R_IN-1+(i+.5)/M*(R_OUT-R_IN+2),step=(R_OUT-R_IN+2)/M;
    for(const d of P.days){let sum=0;const k=new Float32Array(M);for(let i=0;i<M;i++){const x=(rOf(i)-mid(d.k))/(.16+W*.5);sum+=k[i]=Math.exp(-x*x)}for(let i=0;i<M;i++)dens[i]+=k[i]/sum/step*d.t/P.tokens}
    const slow=r=>{const i=Math.round((r-R_IN+1)/step-.5);return i<0||i>=M?0:EVEN/(R_OUT-R_IN)*smooth(R_IN-.8,R_IN+.4,r)*smooth(R_OUT+.9,R_OUT-.4,r)+BUSY*dens[i]};
    for(let i=1;i<own.length;i++){const p=i*WARP,r0=1+Math.exp(along(p-WARP,1)),r1=1+Math.exp(along(p,1));own[i]=own[i-1]+WARP+Math.max(0,r0-r1)*slow((r0+r1)/2)}}
  const END=own[Math.round(LAST/WARP)],ownAt=p=>own[Math.round(p/WARP)];
  let near=0;const depth=t=>{if(t<=0)return t;while(near>0&&own[near]>t)near--;while(near<own.length-2&&own[near+1]<=t)near++;return (near+clamp((t-own[near])/(own[near+1]-own[near]),0,1))*WARP};   // your own seconds to a place on PATH
  const placeAt=t=>{t=depth(t);return {e:Math.exp(along(t,1)),el:dive.side*along(t,2),az:dive.az-.95*(1-Math.exp(-Math.max(0,t-1)*.13))/.72*smooth(0,6,t)}};
  const STOPS=[3.4,6,7.6,9.2,10.8,12.2,14.6,19.7,22].map(ownAt);                 // stills for people who prefer no movement
  const plunge=()=>{shown=true;T.close();dive.on=true;dive.t=dive.far=0;dive.side=Math.sin(eye.el)<0?-1:1;dive.az=eye.az+(Math.cos(eye.el)<0?Math.PI:0);dive.peek=[0,0];dive.black=0;dive.stop=0;dive.wait=T.reduced?3:0;seed0();PATH[0][1]=Math.log(eye.dist-1);PATH[0][2]=Math.asin(Math.abs(Math.sin(eye.el)));dive.from={up:V.up};bFall.textContent='Come back';bFeed.hidden=true;tip.hidden=true;clocks.hidden=false;fresh=true};
  const rise=()=>{dive.on=false;T.close();clearOrbs();clocks.hidden=true;bFeed.hidden=false;bFall.textContent='Fall in';eye.dist=30;eye.el=.3;eye.tdist=22;eye.tel=.085;eye.az=dive.az;eye.taz=dive.az-.15;veil=0;fresh=true;if(T.reduced){eye.dist=22;eye.el=.085}};
  let veil=1;                                                              // 0 black, 1 clear
  const diveStep=dt=>{
    if(!drag)dive.peek=dive.peek.map(x=>x*Math.exp(-dt*2));
    const held=!card.hidden;                                                // reading a session's card: hang here until it closes
    if(held);else if(T.reduced){dive.wait+=dt;if(dive.wait>3.2){dive.wait=0;dive.stop++;fresh=true}
      if(dive.stop>=STOPS.length){finish();return}const to=STOPS[dive.stop];while(dive.t<to-1e-6)advance(Math.min(.02,to-dive.t));
      if(fresh)for(let i=0;i<150;i++)crowdStep(1/30)}
    else advance(dt);
    const t=dive.t;
    if(t>=END&&!held){dive.black+=dt;if(dive.black>1.7){finish();return}}
    view(t);if(!T.reduced)crowdStep(dt);
    mine.textContent=time(t);far.textContent=time(dive.far);
    const r=1+placeAt(t).e,p=depth(t),many=T.many(P.sessions.length,'session');
    if(p<3.6||r>R_OUT)say(T.tok(P.tokens),`tokens ahead, in ${many}. ${P.sessions.length<2?'It':'Each one'} lights up on its first day and grows on every day you used it.`);
    else if(r>=R_IN){const day=Math.min(P.last,P.from+Math.floor((R_OUT-r)/W));say(T.date(day),(dated.year?T.date(day,{year:'numeric',month:undefined,day:undefined})+'. ':'')+(crowd.n?`${T.many(crowd.n,'session')} so far, ${T.tok(crowd.sum)} tokens`:'No sessions yet'))}
    else if(p<18.9)say(T.tok(P.tokens),`tokens in ${many}. ${p<14.5?'That is all of them.':P.sessions.length<2?'Now it goes in.':'Now they go in, smallest first.'}`);
    else say(dive.rate<9.95?dive.rate.toFixed(1)+' s':dive.rate<99.5?Math.round(dive.rate)+' s':(dive.rate/60).toFixed(dive.rate<597?1:0)+' min',
      `go by far away in each second of yours. That shrinking window is the whole sky.`)};
  const finish=()=>{news=9;lastNote=`tokens. Your fall took ${Math.round(dive.t)} seconds. Far away, ${dive.far<90?Math.round(dive.far)+' seconds':dive.far<5400?Math.round(dive.far/60)+' minutes':(dive.far/3600).toFixed(1)+' hours'} went by.`;rise()};
  // Your speed and depth give the exact rate of far-away time: gamma / sqrt(1 - 1/r)
  const move=t=>{const d=.004,a=placeAt(Math.max(0,t-d)),b=placeAt(t+d),c=placeAt(t),r=1+c.e,sc=Math.sqrt(c.e/r),k=1/(Math.min(t,d)+d)/PACE,f=frameAt(c.az,c.el);
    const vr=(b.e-a.e)*k/sc,ve=(b.az-a.az)*k*r*Math.cos(c.el),vn=(b.el-a.el)*k*r,gam=Math.sqrt(1+vr*vr+ve*ve+vn*vn);
    return {c,r,sc,f,gam,beta:mul(add(add(mul(f.out,vr),f.east,ve),f.north,vn),1/gam)}};
  const advance=dt=>{const m=move(Math.min(END,dive.t+dt/2));dive.rate=m.gam/m.sc;const own=Math.min(dt,END-dive.t);dive.t+=own;dive.far+=own*dive.rate;clock+=dt*dive.rate};
  const view=t=>{const m=move(t),{f,r}=m;t=depth(t);V.pos=mul(f.out,r);V.uc=1/r;V.sc=m.sc;V.beta=m.beta;V.gam=m.gam;
    // Look half along the flight path while skimming the rings, then swing round past it to watch the sky close behind
    const swing=-.62*smooth(1.8,5,t)-(Math.PI-.62)*smooth(12.4,17.5,t),down=.10*smooth(2.4,5,t)*(1-smooth(12,15.5,t));
    let fwd=mul(f.out,-1),up=f.north;
    // Moving sideways this fast shifts where the hole seems to be. Start aimed at where it is seen, so it does not slide off as the fall begins
    const b2=dot(m.beta,m.beta),seen=unit(add(fwd,m.beta,(b2>1e-9?(m.gam-1)*dot(m.beta,fwd)/b2:0)+m.gam)),lead=1-smooth(1.8,5.5,t);if(lead>0){fwd=unit(add(mul(fwd,1-lead),seen,lead));up=unit(add(up,fwd,-dot(up,fwd)))}
    [fwd]=turn(fwd,f.east,swing+dive.peek[0]);[fwd,up]=turn(fwd,up,-down*dive.side+dive.peek[1]);
    const k=smooth(0,2.2,t);if(k<1){up=unit(add(mul(up,k),dive.from.up,1-k));up=unit(add(up,fwd,-dot(up,fwd)))}
    aim(fwd,up,T.mix(0,.20,smooth(2,6,t)*(1-smooth(12,16,t))));
    V.tan=T.mix(lens,Math.max(lens,.62),smooth(1,5,t));
    // The sky closes to a point far quicker than the eye can enjoy, so a long lens follows it down, then lets go
    if(t>18.4){const wide=V.tan,open=Math.tan(Math.asin(Math.min(.999,2.598*m.sc/r))),fill=T.mix(1.1,.24,smooth(18.4,LAST,t))*(w>900?1:Math.min(1,w/h)*.82);
      V.tan=Math.exp(T.mix(Math.log(Math.min(wide,open/fill)),Math.log(wide),smooth(0,1,dive.black)))}
    const u=smooth(0,2,t);V.shift[0]=T.mix(rest[0],w>900?.2:0,u);V.shift[1]=T.mix(rest[1],w>900?0:-.12,u);   // clear of the words
    // Rushing in at most of light speed squeezes the view ahead and makes it blaze. Lens and exposure lean against it, so the hole only ever grows
    const vin=clamp(-dot(m.beta,f.out),0,.95),squash=Math.sqrt((1-vin)/(1+vin));V.tan*=squash**.9;
    V.expo=T.mix(1,.66,smooth(1,5,t))*squash**2;V.dim=Math.max(.13,Math.min(1,Math.pow(m.sc/.62,1.35)));V.haze=1-smooth(.3,3,t);V.veil=smooth(1,5,t);
    // Light falling in after you turns blue and piles up. Hold the disc back enough to see its streaks, and let the shrinking sky glow
    const late=smooth(16,21,t);V.gas=T.mix(1,.07,late)*(1-.88*smooth(7.5,12,t)*(1-smooth(14,17,t)));V.halo=late;V.stars=T.mix(1,2.6,smooth(11.5,15.5,t))};
  let lens=.34,rest=[0,0];

  // ---- Sessions falling with you ----
  // They share your fall, so to you they hang there unbent. Area is tokens so far; the whole crowd is slowly zoomed out as it
  // grows, so the first small ones can be seen too. Places are in units of the full crowd's radius, y down.
  const HUES=['#ffb347','#ff5d47','#6fb1ff','#ffe07a','#b98aff','#4fdcc0','#ff7fae','#a4dc62','#ffc9a0','#4a7dff','#ff8a3d','#8fe3ff'].map(c=>{const q=T.lin(c);return [q.r,q.g,q.b]});
  const byTime=[...P.sessions].sort((a,b)=>Math.min(...a.rows.map(r=>r.d))-Math.min(...b.rows.map(r=>r.d))||b.t-a.t);
  const crowd=byTime.map((s,i)=>({s,i,rows:s.rows.map(r=>[r.d-P.from,r.t]),t:0,r:0,x:0,y:0,sx:0,sy:0,heat:0,go:0,see:0,seed:(i*.61803)%1,col:HUES[(i*5)%HUES.length],tag:null}));
  [...crowd].sort((a,b)=>a.s.t-b.s.t).forEach((b,i,all)=>{const big=Math.min(10,all.length-1),k=i-(all.length-big);b.leave=k<0?14.5+1.7*i/Math.max(1,all.length-big):16.3+.24*k});
  // Neighbouring big ones must not share a colour
  {const bigs=[...crowd].sort((a,b)=>b.s.t-a.s.t).slice(0,12);bigs.forEach((b,i)=>{b.col=HUES[i]})}
  crowd.n=crowd.sum=0;crowd.day=0;crowd.now=null;crowd.held=0;crowd.cx=w>900?.635:.5;crowd.cy=.53;
  const SPARKS=T.reduced?0:260,sparks=Array.from({length:SPARKS},()=>({b:null,age:0,life:1,a:0,far:0,turn:0}));let sparkAt=0,owed=0;
  const INST=14,orbData=new Float32Array((crowd.length+SPARKS)*INST);let orbN=0;
  const oVao=g.createVertexArray(),oBuf=g.createBuffer(),oQuad=g.createBuffer();
  {g.bindVertexArray(oVao);g.bindBuffer(g.ARRAY_BUFFER,oQuad);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,2,g.FLOAT,false,0,0);
    g.bindBuffer(g.ARRAY_BUFFER,oBuf);g.bufferData(g.ARRAY_BUFFER,orbData.byteLength,g.DYNAMIC_DRAW);
    [[4,0],[4,16],[4,32],[2,48]].forEach(([n,o],i)=>{g.enableVertexAttribArray(i+1);g.vertexAttribPointer(i+1,n,g.FLOAT,false,INST*4,o);g.vertexAttribDivisor(i+1,1)});g.bindVertexArray(null)}
  const tags=T.el('div','orbs',null,el);
  const room=()=>w>900?Math.min(.395*h,.28*w):Math.min(.44*w,.29*h);        // radius of the full crowd, in pixels
  const clearOrbs=()=>{orbN=0;count.hidden=true;for(const b of crowd)if(b.tag)b.tag.style.visibility='hidden'};
  const seed0=()=>{for(const b of crowd){b.t=b.r=b.heat=b.go=b.see=0}for(const s of sparks)s.b=null;crowd.n=crowd.sum=crowd.day=0;crowd.now=null;owed=0;clearOrbs()};
  const crowdStep=dt=>{
    const p=depth(dive.t),r=1+placeAt(dive.t).e;
    if(p>=3.6)crowd.day=Math.max(crowd.day,clamp((R_OUT-r)/W,0,span));
    let sum=0,n=0,grown=0,lead=null;
    for(const b of crowd){let t=0;for(const [k,v] of b.rows)t+=v*clamp(crowd.day-k,0,1);b.up=t-b.t;
      if(t>0&&!b.t){const a=b.i*2.39996+.6,d=crowd.wide+.22;b.x=b.sx=Math.cos(a)*d;b.y=b.sy=Math.sin(a)*d}
      b.t=t;sum+=t;if(t>0)n++;grown+=b.up;if(b.up>0&&(!lead||b.up>lead.up))lead=b}
    crowd.sum=sum;crowd.n=n;const zoom=(Math.max(sum,1)/P.tokens)**-.28;crowd.wide=(sum/P.tokens)**.22;
    const live=crowd.filter(b=>b.t>0),q=1-Math.exp(-dt*9),turn=.07*dt,c=Math.cos(turn),s=Math.sin(turn),pull=Math.exp(-dt*1.1);
    for(const b of live){b.r=T.mix(b.r,Math.max(.0065,Math.sqrt(.70*b.t/P.tokens)*zoom),q);
      b.heat=T.mix(b.heat,b.up>0?clamp(.35+1.2*Math.sqrt(b.up/Math.max(1,grown)),0,1):0,1-Math.exp(-dt*(b.up>0?9:2.2)));
      b.go=T.reduced?+(p>b.leave+.6):clamp((p-b.leave)/1.25,0,1);
      if(!b.go){const x=b.x*c-b.y*s,y=b.x*s+b.y*c;b.x=x*pull;b.y=y*pull}}
    const apart=(a,b,near)=>{const m=a.r+b.r+near,x=a.x-b.x;if(x>m||x<-m)return;const y=a.y-b.y,d2=x*x+y*y;
      if(b.go||d2>=m*m)return;const d=Math.sqrt(d2)||1e-4,f=(m-d)/d*.8,wa=b.r*b.r/(a.r*a.r+b.r*b.r);a.x+=x*f*wa;a.y+=y*f*wa;b.x-=x*f*(1-wa);b.y-=y*f*(1-wa)};
    if(live.length<=400){for(let k=0;k<4;k++)for(let i=1;i<live.length;i++){const a=live[i];if(!a.go)for(let j=0;j<i;j++)apart(a,live[j],.007)}}
    else{ // thousands: the few large ones meet everybody, the small ones only those in the squares around them
      const large=live.filter(b=>b.r>.014),small=live.filter(b=>b.r<=.014),size=.03,key=(x,y)=>(x+2048)*4096+y+2048;
      for(let k=small.length>1500?1:2;k--;){for(let i=0;i<large.length;i++){const a=large[i];if(a.go)continue;for(let j=0;j<i;j++)apart(a,large[j],.007)}
        const grid=new Map();for(const a of small){if(a.go)continue;for(const b of large)apart(a,b,.002);
          const X=Math.floor(a.x/size),Y=Math.floor(a.y/size);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=grid.get(key(X+i,Y+j));if(l)for(const b of l)apart(a,b,.002)}
          const q=key(X,Y),l=grid.get(q);l?l.push(a):grid.set(q,[a])}}}
    const soft=1-Math.exp(-dt*12);for(const b of live){b.sx=T.mix(b.sx,b.x,soft);b.sy=T.mix(b.sy,b.y,soft)}
    // Tokens arrive as sparks from the disc, most to whichever session is growing most
    if(SPARKS&&grown>0&&dt>0){owed=Math.min(9,owed+dt*110);while(owed>=1){owed--;let x=Math.random()*grown,b=null;for(const o of live){if(o.up<=0)continue;b=o;x-=o.up;if(x<=0)break}
      if(b)Object.assign(sparks[sparkAt=(sparkAt+1)%SPARKS],{b,age:0,life:.7+Math.random()*.6,a:Math.random()*TAU,far:.25+Math.random()*.5,turn:1.1+Math.random()*1.2})}}
    for(const k of sparks)if(k.b&&(k.age+=dt)>k.life)k.b=null;
    crowd.held-=dt;if(lead&&lead!==crowd.now&&crowd.held<=0){crowd.now=lead;crowd.held=.9}else if(!lead&&crowd.held<-.5)crowd.now=null;
    const open=!card.hidden&&w>900,k=T.reduced?1:1-Math.exp(-dt*4);
    crowd.cx=T.mix(crowd.cx,open?.42:w>900?.635:.5,k);crowd.cy=w>900?.53:.60;
    placeOrbs()};
  const placeOrbs=()=>{
    const R=room(),X=crowd.cx*w,Y=crowd.cy*h,o=orbData;let n=0;
    const put=(x,y,rx,ry,c,s,kind,seed,col,a,heat,px)=>{const i=n++*INST;o[i]=x;o[i+1]=y;o[i+2]=rx;o[i+3]=ry;o[i+4]=c;o[i+5]=s;o[i+6]=kind;o[i+7]=seed;o[i+8]=col[0];o[i+9]=col[1];o[i+10]=col[2];o[i+11]=a;o[i+12]=heat;o[i+13]=px};
    const at=(k,q)=>{const b=k.b,d=b.r+k.far*(1-q)**1.6,a=k.a+k.turn*(1-q);return [X+(b.sx+Math.cos(a)*d)*R,Y+(b.sy+Math.sin(a)*d)*R]};
    for(const k of sparks){if(!k.b||k.b.go)continue;const q=k.age/k.life,[x,y]=at(k,q),[x0,y0]=at(k,Math.max(0,q-.10)),dx=x-x0,dy=y-y0,l=Math.hypot(dx,dy)||1;put((x+x0)/2,(y+y0)/2,l/2+1.2,1.5,dx/l,dy/l,1,0,k.b.col,smooth(0,.25,q)*smooth(1,.9,q),0,2)}
    for(const b of crowd){if(!b.t||b.go>=1){b.px=0;continue}
      // The hole pulls harder on the near side than the far side, so each one is drawn out into a thread as it goes past you
      const z=b.go,l=Math.hypot(b.sx,b.sy),dx=l>.02?b.sx/l:0,dy=l>.02?b.sy/l:1,far=z*z*2.3,rp=b.r*R;
      b.px=rp;b.X=X+(b.sx+dx*far)*R;b.Y=Y+(b.sy+dy*far)*R;
      put(b.X,b.Y,rp*(1+z*4.5),rp*(1-.6*z),dx,dy,0,b.seed,b.col,smooth(1,.55,z),Math.min(1.5,b.heat+z*1.5),Math.max(.6,rp))}
    orbN=n;
    // Names inside the big ones, and one label that follows whichever is growing now
    const show=crowd.filter(b=>b.px>(w<560?34:40)&&!b.go).sort((a,b)=>b.px-a.px).slice(0,w<560?5:8);
    for(const b of crowd){const on=show.includes(b);if(!on&&!b.tag)continue;
      if(!b.tag){b.tag=T.el('div','orb',null,tags);T.el('span','',T.name(b.s.k),b.tag);T.el('b','','',b.tag)}
      b.see=T.reduced?+on:clamp(b.see+(on?.06:-.12),0,1);const st=b.tag.style;st.visibility=b.see>.02?'visible':'hidden';if(b.see<=.02)continue;
      const txt=T.tok(b.t);if(b.tag.lastChild.textContent!==txt)b.tag.lastChild.textContent=txt;
      st.opacity=b.see;st.width=Math.round(b.px*1.72)+'px';st.fontSize=clamp(b.px*.24,15,30).toFixed(1)+'px';b.tag.classList.toggle('two',b.px>46);st.transform=`translate(${b.X.toFixed(1)}px,${b.Y.toFixed(1)}px) translate(-50%,-50%)`}
    const b=crowd.now,on=b&&!b.go&&b.px>0&&!show.includes(b)&&!b.see;count.hidden=!on;
    if(on){const t=`${T.name(b.s.k)}: ${T.tok(b.t)}`;if(count.textContent!==t)count.textContent=t;count.style.opacity=1;const cw=count.offsetWidth;
      // Out past the edge of the crowd, on the side where this one sits, so it never covers a neighbour
      const l=Math.hypot(b.sx,b.sy)||1,dx=b.sx/l,dy=b.sy/l,d=Math.max(l+b.r,crowd.wide*1.02)*R+16,tx=X+dx*d-(dx<0?cw:0)*Math.min(1,Math.abs(dx)*2)-(Math.abs(dx)<.5?cw*(.5-Math.abs(dx)):0),ty=Y+dy*d-19;
      const to=w<560?[(w-cw)/2,Math.min(Y+crowd.wide*R+16,h-190)]:[clamp(tx,8,w-cw-8),clamp(ty,w>900?70:215,h-(w>900?60:170))];crowd.at=crowd.at&&crowd.of===b?crowd.at.map((v,i)=>T.mix(v,to[i],.2)):to;crowd.of=b;
      count.style.transform=`translate(${crowd.at[0].toFixed(1)}px,${crowd.at[1].toFixed(1)}px)`}};
  const orbAt=(x,y)=>{let best=null,bd=1e9;for(const b of crowd){if(!b.t||b.go||!b.px)continue;const d=Math.hypot(b.X-x,b.Y-y)-b.px;if(d<(coarse?16:7)&&d<bd){bd=d;best=b}}return best};


  // ---- Drawing ----
  const LOOK={sky:.8,disc:4.2,ring:5,haze:.24,glow:.055,expo:1.1,orb:1.15};
  let scene,past,next,blur=[],fresh=true,seed=0,was=null;
  if(/debug/.test(location.search))window.BH={towards,openBody,bodyAt,audio:()=>au,gain,mean,V,eye,image,screen,sight,crossings,pickDay,P,feed,plunge,dive,bodies,pick,openDay,diveStep,feeding:()=>feeding,move,placeAt,crowd,depth,ownAt,orbAt,END,LOOK,redraw(){fresh=true}};   // for tests
  const free=()=>{for(const t of [scene,past,next,...blur])t?.free()};
  const JIT=Array.from({length:16},(_,i)=>{const hal=(n,b)=>{let f=1,r=0;while(n){f/=b;r+=f*(n%b);n=n/b|0}return r};return [hal(i+1,2)-.5,hal(i+1,3)-.5]});
  const draw=()=>{
    const passes=fresh?(T.reduced?8:5):1,look=[...V.right,...V.up,...V.fwd],pix=2*V.tan/scene.h,squeeze=Math.max(1,.577/V.sc);
    // The faster the view moves, the less of the old picture is kept
    const moved=was?(Math.hypot(...V.fwd.map((x,i)=>x-was.fwd[i]))+Math.hypot(...V.pos.map((x,i)=>x-was.pos[i]))/Math.max(1,len(V.pos)-1))/pix:0;was={fwd:V.fwd,pos:V.pos};
    const keep=clamp(.9-moved*.022,.45,.9),pd=pick.d;
    if(!dive.on)placeBodies();else{meshN=0;if(orbN){g.bindBuffer(g.ARRAY_BUFFER,oBuf);g.bufferSubData(g.ARRAY_BUFFER,0,orbData.subarray(0,orbN*INST))}}
    for(let n=0;n<passes;n++){
      K.into(scene.f,scene.w,scene.h);let s=pHole.use();
      s('res',[scene.w,scene.h]);s('jit',JIT[seed%16]);s('shift',V.shift);s('cam',V.pos);s('beta',V.beta);s('look',look);s('tanf',V.tan);s('uc',V.uc);s('sc',V.sc);s('gam',V.gam);
      s('time',clock);s('pix',pix*squeeze);s('starpix',Math.max(pix*squeeze,.0008)*1.05);s('inner',R_IN);s('outer',R_OUT);s('sky',LOOK.sky*V.dim*V.stars);s('discGain',LOOK.disc*gain*V.dim*V.gas);s('ring',LOOK.ring);s('haze',LOOK.haze*V.haze);s('mine',feeding?0:smooth(0,1,pick.mine));s('wild',Math.max(wild,.5*V.veil));
      s('pick',pd?[rim(pd.k),rim(pd.k)-W,smooth(0,1,pick.k),T.mix(3.6,1.7,wild)]:[0,0,0,0]);
      const f=feeding;s('fall',f?[f.r,f.a,f.t/FEED,1]:[0,0,0,0]);s('fallCol',f?[...f.b.col.map(x=>x*1.1*gain**.8),1]:[0,0,0,0]);
      s('prof',tProf);s('soft',tSoft);s('noise',tNoise);s('heat',tHeat);s('flare',tFlare);s('cube',cube);K.fill();
      if(meshN){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);pBody.use();g.bindVertexArray(bVao);g.drawElements(g.TRIANGLES,meshN*SEG*6,g.UNSIGNED_SHORT,0);g.disable(g.BLEND)}
      if(dive.on&&orbN){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);s=pOrb.use();s('win',[w,h]);s('time',T.reduced?0:alive);s('gain',LOOK.orb/(LOOK.expo*V.expo));g.bindVertexArray(oVao);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,orbN);g.disable(g.BLEND)}
      K.into(next.f,next.w,next.h);s=pMix.use();s('cur',scene.t);s('old',past.t);s('px',[1/scene.w,1/scene.h]);s('keep',fresh?n/(n+1):keep);s('clip',fresh?0:1.1);K.fill();
      [past,next]=[next,past];seed++}
    fresh=false;
    let from=past;for(const [i,b] of blur.entries()){K.into(b.f,b.w,b.h);const s=pDown.use();s('a',from.t);s('px',[1/from.w,1/from.h]);s('first',i?0:1);K.fill();from=b}
    g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);for(let i=blur.length-1;i>0;i--){const a=blur[i],b=blur[i-1];K.into(b.f,b.w,b.h);const s=pUp.use();s('a',a.t);s('px',[1/a.w,1/a.h]);s('k',.86);K.fill()}g.disable(g.BLEND);
    K.into(null,canvas.width,canvas.height);const s=pFilm.use(),q=1-flash;s('a',past.t);s('b',blur[0].t);s('glow',LOOK.glow*(1-.35*V.veil)*clamp(len(V.pos)/14,.4,1)*(1+7*V.halo)*T.mix(1,.6,wild));s('seed',T.reduced?1:seed%97);s('expo',LOOK.expo*V.expo*(1+.5*flash*flash));s('fade',smooth(0,1,veil));s('aspect',w/h);s('shades',[.62+.24*V.veil,.45+.3*V.veil,.75*V.veil]);
    s('wave',wave?[(V.shift[0]+1)/2,(V.shift[1]+1)/2,wave.t*.75,.010*wave.k*Math.exp(-wave.t*1.7)]:[0,0,0,0]);K.fill();
  };

  // ---- Sound ----
  // A slow organ on four chords, a room to play it in, and a clock that ticks once for every second that passes far away.
  const CHORDS=[[38,45,53,57,64],[34,41,50,57,65],[41,48,53,60,67],[36,43,52,59,62]],HOLD=9;
  let au=null;
  const listen=()=>{
    const c=new (window.AudioContext||window.webkitAudioContext)(),out=c.createDynamicsCompressor(),vol=c.createGain(),room=c.createConvolver(),wet=c.createGain(),dry=c.createGain(),low=c.createBiquadFilter();
    const L=c.sampleRate*4.2|0,ir=c.createBuffer(2,L,c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);let lp=0;for(let i=0;i<L;i++){const t=i/L,a=.75-.65*t;lp+=((Math.random()*2-1)-lp)*a;d[i]=lp*(1-t)**3.2*Math.min(1,i/900)}}
    room.buffer=ir;low.type='lowpass';low.frequency.value=700;low.Q.value=.3;vol.gain.value=0;vol.gain.linearRampToValueAtTime(.8,c.currentTime+2.5);wet.gain.value=.9;dry.gain.value=.35;
    low.connect(dry).connect(vol);low.connect(room).connect(wet).connect(vol);vol.connect(out).connect(c.destination);
    // Organ pipe: a few whole-number overtones
    const pipe=c.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.62,.18,.34,.05,.12,.02,.09]));
    const n=c.createBuffer(1,c.sampleRate*.04|0,c.sampleRate),nd=n.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=(Math.random()*2-1)*Math.exp(-i/nd.length*9);
    return {c,vol,low,room,pipe,tick:n,next:c.currentTime+.1,bar:0,ticks:Math.ceil(clock),tock:0}};
  const chord=(a,when)=>{for(const [i,m] of CHORDS[a.bar%4].entries())for(const cents of i?[-4,5]:[0]){
      const o=a.c.createOscillator(),v=a.c.createGain(),end=when+HOLD+3.5;o.setPeriodicWave(a.pipe);o.frequency.value=440*2**((m-69)/12);o.detune.value=cents;
      v.gain.setValueAtTime(0,when);v.gain.linearRampToValueAtTime(i?.05:.13,when+3);v.gain.setValueAtTime(i?.05:.13,when+HOLD);v.gain.linearRampToValueAtTime(0,end);o.connect(v).connect(a.low);o.start(when);o.stop(end+.05);o.onended=()=>{o.disconnect();v.disconnect()}}
    a.bar++};
  const ticks=(a,dt)=>{                                                    // whole far-away seconds crossed since the last frame
    const n=Math.floor(clock);if(n<a.ticks){a.ticks=n;return}const k=Math.min(6,n-a.ticks);a.ticks=n;
    for(let i=0;i<k;i++){const b=a.c.createBufferSource(),f=a.c.createBiquadFilter(),v=a.c.createGain(),at=a.c.currentTime+.01+i/k*dt;b.buffer=a.tick;f.type='bandpass';f.Q.value=5;f.frequency.value=(a.tock++%2?2100:2700);v.gain.value=(dive.on?.5:.16)/Math.sqrt(k)*(dive.on?1-smooth(END-1.5,END,dive.t):1);b.connect(f).connect(v);v.connect(a.vol);v.connect(a.room);b.start(at);b.onended=()=>{b.disconnect();f.disconnect();v.disconnect()}}};
  const hear=dt=>{const a=au;if(!a||a.c.state!=='running')return;const now=a.c.currentTime;
    if(a.next<now-1)a.next=now+.05;                                        // the page was asleep
    if(a.next<now+.25){chord(a,a.next);a.next+=HOLD}
    ticks(a,dt);const open=dive.on?T.mix(700,5200,smooth(7,21,depth(dive.t)))*(1-.93*smooth(END-2,END,dive.t)):620+900*smooth(24,6,eye.dist)+1500*(feeding?smooth(0,.9,feeding.t/FEED)*smooth(1.3,1,feeding.t/FEED):0);a.low.frequency.setTargetAtTime(open,now,.25)};
  const bSound=T.btn('Sound on',()=>{if(au){au.c.close();au=null}else au=listen();bSound.textContent=au?'Sound off':'Sound on'},tools);

  // ---- Hands ----
  let drag=null,idle=9,spinv=[0,0],mouse=null,shown=T.reduced;const took=()=>{shown=true};const leave=new AbortController(),{signal}=leave;   // the stage outlives this world, so these must be taken off it
  el.addEventListener('pointerdown',took,{signal});el.addEventListener('wheel',took,{passive:true,signal});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&dive.on&&card.hidden&&!document.getElementById('gallery')?.open)rise()},{signal,capture:true});   // capture: before the page closes an open card
  const pts=new Map();canvas.style.touchAction='none';
  const north=()=>Math.cos(eye.el)<0?-1:1;
  canvas.addEventListener('pointerdown',e=>{coarse=e.pointerType==='touch';pts.set(e.pointerId,e);canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:0,dist:eye.tdist,span:0};spinv=[0,0];tip.hidden=true});
  canvas.addEventListener('pointermove',e=>{
    mouse=[e.clientX,e.clientY];
    if(!drag||!pts.has(e.pointerId))return;const old=pts.get(e.pointerId);pts.set(e.pointerId,e);
    if(dive.on){drag.moved=Math.max(drag.moved,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));dive.peek=[clamp(dive.peek[0]-(e.clientX-old.clientX)*.004,-1.4,1.4),clamp(dive.peek[1]+(e.clientY-old.clientY)*.004,-.9,.9)];return}
    if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||s;eye.tdist=clamp(drag.dist*drag.span/s,4.6,48);drag.moved=99;idle=0;return}
    drag.moved=Math.max(drag.moved,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));if(drag.moved<5)return;idle=0;
    const dx=-(e.clientX-old.clientX)*.0055*north(),dy=(e.clientY-old.clientY)*.0055;eye.taz+=dx;eye.tel+=dy;spinv=[dx*45,dy*45]});
  const up=e=>{const tap=drag&&drag.moved<6&&e.type==='pointerup';pts.delete(e.pointerId);if(!pts.size)drag=null;
    if(tap&&dive.on){const b=orbAt(e.clientX,e.clientY);if(b)T.sessionCard(b.s,()=>{});else T.close()}
    else if(tap){const b=bodyAt(e.clientX,e.clientY),d=!b&&pickDay(e.clientX,e.clientY);if(b)openBody(b);else if(d)openDay(d);else T.close()}
    if(e.pointerType==='touch')mouse=null};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('pointerleave',()=>{mouse=null});
  canvas.addEventListener('wheel',e=>{e.preventDefault();if(dive.on)return;idle=0;eye.tdist=clamp(eye.tdist*Math.exp(clamp(e.deltaY,-120,120)*.0014),4.6,48)},{passive:false});
  const hover=()=>{
    if(dive.on){const b=mouse&&!drag?orbAt(...mouse):null;canvas.style.cursor=drag?'grabbing':b?'pointer':'grab';tip.hidden=!b||coarse;
      if(!tip.hidden){const t=`${T.name(b.s.k)}: ${T.tok(b.t)}${b.t<b.s.t*.9995?' so far':''}`;if(tip.textContent!==t)tip.textContent=t;tip.style.transform=`translate(${clamp(mouse[0]+16,8,w-tip.offsetWidth-8)}px,${Math.max(66,mouse[1]-48)}px)`}return}
    const free=mouse&&!drag&&!dive.on&&!feeding,b=free?bodyAt(...mouse):null,d=free&&!b?pickDay(...mouse):null;pick.hover=d;
    for(const x of bodies)x.hot=T.mix(x.hot,x===b||x===chosen?1:0,.2);
    const own=b||(free||!mouse||drag?chosen:null);if(own&&!feeding&&!dive.on)showRings(own);pick.mine=T.reduced?+!!own:T.mix(pick.mine,own&&!feeding&&!dive.on?1:0,.14);
    canvas.style.cursor=drag?'grabbing':b||d?'pointer':'grab';tip.hidden=!(b||d);
    if(b||d){const t=b?`${T.name(b.s.k)}: ${T.tok(b.s.t)}, ${T.usd(b.s.c)}`:`${T.date(d.k,{weekday:'short',...dated})}: ${T.tok(d.t)}, ${T.usd(d.c)}`;if(tip.textContent!==t)tip.textContent=t;
      tip.style.transform=`translate(${clamp(mouse[0]+16,8,w-tip.offsetWidth-8)}px,${Math.max(66,mouse[1]-48)}px)`}};

  if(T.reduced)Object.assign(eye,{az:eye.taz,el:eye.tel,dist:eye.tdist});
  label();
  return {size(a,b){
      w=Math.max(1,a);h=Math.max(1,b);const dpr=Math.min(devicePixelRatio,2)*T.q;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';
      const cap=(w<760?1.1e6:2.1e6)*T.q,k=Math.min(1,Math.sqrt(cap/(canvas.width*canvas.height))),sw=Math.round(canvas.width*k),sh=Math.round(canvas.height*k);
      free();scene=K.target(sw,sh);past=K.target(sw,sh);next=K.target(sw,sh);blur=[];for(let i=0,x=sw>>1,y=sh>>1;i<7&&x>3&&y>3;i++,x>>=1,y>>=1)blur.push(K.target(x,y));fresh=true;
      // Keep the disc about as wide as the window; on a tall phone let it run off the edges and lean more
      const asp=w/h,half=asp>1.5?0:T.mix(.40,.565,smooth(.45,1.5,asp));lens=half?half/asp:.34;eye.roll=-T.mix(.62,.16,smooth(.45,1.3,asp));
      setMarks()},
    frame(dt){
      alive+=dt;const calm=T.reduced?.35:1;
      if(dive.on)diveStep(dt);
      if(!dive.on){
        idle+=dt;clock+=dt*calm;V.expo=clamp(Math.pow(eye.dist/20,.5),.5,1.12);V.dim=Math.min(1,Math.pow(V.sc/.62,1.35));V.haze=V.gas=V.stars=1;V.veil=V.halo=0;V.tan=lens;
        const open=!card.hidden,k=T.reduced?1:1-Math.exp(-dt*2.6),near=w>900;
        const sx=open&&near?-.24:near?.05:0,sy=near?-.05:open?.06:w>560?-.07:.04,q=T.reduced?1:1-Math.exp(-dt*3.2);
        rest[0]=T.mix(rest[0],sx,q);rest[1]=T.mix(rest[1],sy,q);V.shift=[rest[0],rest[1]];
        if(!drag){eye.taz+=spinv[0]*dt;eye.tel+=spinv[1]*dt;spinv[0]*=Math.exp(-dt*3.4);spinv[1]*=Math.exp(-dt*3.4)}
        if(!T.reduced&&!drag&&idle>3){eye.taz+=dt*.014;if(idle>9)eye.tel+=Math.sin(alive*.16)*.0045*dt*north()}
        const fast=drag?1-Math.exp(-dt*14):1-Math.exp(-dt*(alive<6&&idle>8?.95:3.4)),m=T.reduced?1:fast;
        eye.az=T.mix(eye.az,eye.taz,m);eye.el=T.mix(eye.el,eye.tel,m);eye.dist=T.mix(eye.dist,eye.tdist,T.reduced?1:Math.min(m,1-Math.exp(-dt*5)));
        orbit();
      }
      if(!shown&&alive>13&&card.hidden&&!dive.on){shown=true;feed()}       // nobody has touched anything: show what feeding looks like
      if(feeding)feedStep(dt);
      for(const b of bodies){if(!b.fed){b.lit=Math.min(1,b.lit+dt*.8);if(b.r<R_OUT+1.5)b.r=R_OUT+1.9+((b.i*5)%bodies.length)*.42;b.tilt=(.05+.03*(b.i%4))*(b.i%2?1:-1)}
        b.a-=spin(b.r)*dt*calm*(feeding&&feeding.b===b?.6:1)}
      flash=Math.max(0,flash-dt*.9);veil=Math.min(1,veil+dt*(T.reduced?9:.8));if(wave){wave.t+=dt;if(wave.t>2.6)wave=null}
      if(!dive.on&&!feeding){news=Math.max(0,news-dt);say(T.tok(P.tokens),news>0?lastNote:plain())}
      const want=pick.sel||pick.hover;if(want&&want!==pick.d){pick.d=want;pick.k=Math.min(pick.k,.55)}pick.k=clamp(pick.k+(want?dt*5:-dt*4),0,1);if(!pick.k)pick.d=null;
      hover();placeMarks(dt);hear(dt);
      if(T.still)fresh=true;else draw()},
    key(e,down){if(!down||dive.on)return;shown=true;const k=e.key,s={ArrowLeft:-1,ArrowRight:1}[k],z={ArrowUp:.86,ArrowDown:1.16}[k];
      if(s){e.preventDefault();const i=pick.sel?P.days.indexOf(pick.sel)+s:s>0?0:P.days.length-1;openDay(P.days[clamp(i,0,P.days.length-1)])}
      else if(z){e.preventDefault();idle=0;eye.tdist=clamp(eye.tdist*z,4.6,48)}},
    destroy(){leave.abort();au?.c.close();au=null;free();g.getExtension('WEBGL_lose_context')?.loseContext();el.classList.remove('hole')}};
}});
}
