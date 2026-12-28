// Ink: every day is a plume of ink let down into a glass tank of water, as deep as its tokens and coloured by session.
// After Pavel Dobryakov's fluid simulation, but as ink photography: white light behind, colour that only ever takes light away.
//
// How it works. A fluid solver (velocity, curl, pressure) runs on the graphics card on a coarse grid, and carries a much finer
// "dye" picture along with it. Dye is optical density for red, green and blue, so paper * exp(-dye) mixes like real ink.
// Plumes are laid down by "strands": thin threads whose tips fall from the surface to an exact depth, writing dye and dragging
// water as they go. While the chart is being read those plumes hang still, then they are let go from left to right.
// On the floor lie the settled layers, one per session, as thick as its tokens. Wisps rise from them, so the tank is never bare.
{
// ---------------------------------------------------------------- shaders
const VS=`#version 300 es
precision highp float;out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const LIB=`#version 300 es
precision highp float;precision highp sampler2D;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// A swirling field with no sources or sinks, taken from the slope of moving noise.
vec2 swirl(vec2 p,float t){const float e=.08;vec2 d=vec2(t*.31,-t*.23);
  float a=noise(p+d+vec2(0,e))-noise(p+d-vec2(0,e)),b=noise(p+d+vec2(e,0))-noise(p+d-vec2(e,0));return vec2(a,-b)/(2.*e);}
// Catmull-Rom lookup, clamped to its neighbours: keeps thin threads thin where plain sampling would blur them away.
vec4 crisp(sampler2D t,vec2 uv){vec2 px=1./vec2(textureSize(t,0)),s=uv/px,c=floor(s-.5)+.5,f=s-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
  vec2 a=(c-1.)*px,b=(c+w2/w)*px,d=(c+2.)*px;
  float k0=w.x*w0.y,k1=w0.x*w.y,k2=w.x*w.y,k3=w3.x*w.y,k4=w.x*w3.y;
  vec4 r=(texture(t,vec2(b.x,a.y))*k0+texture(t,vec2(a.x,b.y))*k1+texture(t,b)*k2+texture(t,vec2(d.x,b.y))*k3+texture(t,vec2(b.x,d.y))*k4)/(k0+k1+k2+k3+k4);
  vec2 q=c*px,o=(c+1.)*px;vec4 A=texture(t,q),B=texture(t,o),C=texture(t,vec2(q.x,o.y)),D=texture(t,vec2(o.x,q.y));
  return clamp(r,min(min(A,B),min(C,D)),max(max(A,B),max(C,D)));}
`;
// The settled ink: layers on the floor, one per session, as thick as its tokens. Shared by the solver (to stir it up) and the drawing.
// hill() and the swell are written again in layerAt() below, so the layer under the pointer is always named correctly.
const BED=`uniform vec4 uBed[8];
float hill(float x,float f,float t){return .44*sin(x*(5.+f*1.3)+f*17.+t*.10)+.27*sin(x*(13.+f*2.1)+f*7.-t*.13)+.12*sin(x*(31.+f*3.7)+f*3.+t*.21);}
vec4 bed(float x,float y,float slosh,float t){
  float all=0.;for(int i=1;i<8;i++)all+=max(0.,uBed[i].w);
  if(all<.001||y>all+.09)return vec4(0);
  float w=.014*sin(x*7.+t*.12)+.007*sin(x*17.-t*.17)+slosh,lo=uBed[1].w;vec3 c=uBed[1].rgb;
  float wisp=(noise(vec2(x*26.+noise(vec2(x*9.,y*30.))*2.5,y*38.-t*.03))-.5)*min(.026,all*.16),top=y/max(lo,.001);
  // Each layer melts into the next instead of adding to it, so thin layers never pile up into a dark line.
  // Their borders roll like hills. The hills average out to nothing, so the thicknesses stay true.
  for(int i=1;i<7;i++){if(uBed[i+1].w<0.)break;float f=float(i),next=uBed[i+1].w,thin=min(uBed[i].w,next);
    float s=.0025+thin*.36,e=y-w*min(1.,lo*14.)-hill(x,f,t)*thin-wisp-lo,q=smoothstep(-s,s,e);c=mix(c,uBed[i+1].rgb,q);top=mix(top,clamp(e/max(next,.001),0.,1.),q);lo+=next;}
  float d=y-w*min(1.,lo*14.)-lo-wisp,k=(1.-smoothstep(-.016,.012,d))*smoothstep(0.,.02,all);
  // Ink is thickest at the foot of each layer.
  return vec4(c*k*mix(1.02,.34,sqrt(clamp(top,0.,1.)))*(1.+.7*(noise(vec2(x*7.+wisp*60.,y*34.+t*.02))-.5)),k);}
// Which session a rising wisp belongs to. Bigger sessions send up more of them.
vec3 share(float r){float all=0.;for(int i=1;i<8;i++)all+=max(0.,uBed[i].w);r*=all;for(int i=1;i<8;i++){if(uBed[i].w<0.)break;if(r<uBed[i].w)return uBed[i].rgb;r-=uBed[i].w;}return uBed[1].rgb;}
`;
const F={
copy:`in vec2 uv;out vec4 o;uniform sampler2D uA;void main(){o=texture(uA,uv);}`,
// Move the velocity field along itself.
flow:`in vec2 uv;out vec4 o;uniform sampler2D uV;uniform float uDt,uAsp;
void main(){vec2 u=texture(uV,uv).xy;vec2 at=uv-uDt*u/vec2(uAsp,1);u=mix(crisp(uV,at),texture(uV,at),.2).xy;o=vec4(clamp(u,-4.,4.),0,1);if(!(u.x==u.x&&u.y==u.y))o=vec4(0,0,0,1);}`,
curl:`in vec2 uv;out vec4 o;uniform sampler2D uV;uniform vec2 uPx;
void main(){o=vec4((texture(uV,uv+vec2(uPx.x,0)).y-texture(uV,uv-vec2(uPx.x,0)).y-texture(uV,uv+vec2(0,uPx.y)).x+texture(uV,uv-vec2(0,uPx.y)).x)*.5/uPx.y,0,0,1);}`,
// Everything that pushes the water: small eddies kept alive, heavy ink sinking, a slow room current, and how thick the water is.
push:`in vec2 uv;out vec4 o;uniform sampler2D uV,uC,uA;uniform vec2 uPx,uFront;uniform float uDt,uAsp,uT,uEddy,uSyrup,uSink,uRoom,uFree,uThick,uBedTop,uLift;uniform sampler2D uW;uniform vec4 uHand;
void main(){vec2 u=texture(uV,uv).xy,av=.25*(texture(uV,uv-vec2(uPx.x,0)).xy+texture(uV,uv+vec2(uPx.x,0)).xy+texture(uV,uv-vec2(0,uPx.y)).xy+texture(uV,uv+vec2(0,uPx.y)).xy);
  u+=(av-u)*min(.5,uDt*uSyrup);
  float c=texture(uC,uv).x,l=abs(texture(uC,uv-vec2(uPx.x,0)).x),r=abs(texture(uC,uv+vec2(uPx.x,0)).x),d=abs(texture(uC,uv-vec2(0,uPx.y)).x),t=abs(texture(uC,uv+vec2(0,uPx.y)).x);
  vec2 g=vec2(r-l,t-d);g/=length(g)+1e-3;
  float deep=texture(uW,vec2(uv.x,.5)).z,under=smoothstep(deep+.12,deep+.30,1.-uv.y),wait=smoothstep(uFront.x,uFront.x+uFront.y,uv.x),held=wait*(1.-under);
  float near=uHand.w*exp(-dot((uv-uHand.xy)*vec2(uAsp,1),(uv-uHand.xy)*vec2(uAsp,1))/(uHand.z*uHand.z));held*=1.-near;
  u+=uDt*uEddy*uPx.y*vec2(g.y,-g.x)*clamp(c,-60.,60.);
  vec3 dye=texture(uA,uv).rgb;float m=dot(dye,vec3(.333));
  u.y-=uDt*uSink*(m/(1.+.35*m))*(1.-wait)*smoothstep(.03,.2,uv.y);
  vec2 q=uv*vec2(uAsp,1);
  float rise=noise(vec2(q.x*3.1+uT*.03,uT*.07));u.y+=uDt*uLift*(smoothstep(.42,.8,rise)-.4*smoothstep(.5,.2,rise))*smoothstep(uBedTop,uBedTop+.05,uv.y)*smoothstep(uBedTop+.5,uBedTop+.12,uv.y)*under;
  u+=uDt*uRoom*(swirl(q*1.7,uT*.35)+.6*swirl(q*3.9+7.,uT*.5))*mix(1.,.12,held);
  u*=exp(-uDt*mix(uFree,uThick,held));
  u*=exp(-uDt*9.*smoothstep(uBedTop+.02,uBedTop*.6,uv.y));
  o=vec4(clamp(u,-4.,4.),0,1);}`,
div:`in vec2 uv;out vec4 o;uniform sampler2D uV;uniform vec2 uPx;
void main(){vec2 c=texture(uV,uv).xy;float l=texture(uV,uv-vec2(uPx.x,0)).x,r=texture(uV,uv+vec2(uPx.x,0)).x,b=texture(uV,uv-vec2(0,uPx.y)).y,t=texture(uV,uv+vec2(0,uPx.y)).y;
  if(uv.x-uPx.x<0.)l=-c.x;if(uv.x+uPx.x>1.)r=-c.x;if(uv.y-uPx.y<0.)b=-c.y;if(uv.y+uPx.y>1.)t=-c.y;o=vec4(.5*(r-l+t-b),0,0,1);}`,
// uK is the size of a cell compared with the fine grid, so the coarse pass can solve the same equation.
press:`in vec2 uv;out vec4 o;uniform sampler2D uP,uD;uniform vec2 uPx;uniform float uK;
void main(){o=vec4((texture(uP,uv-vec2(uPx.x,0)).x+texture(uP,uv+vec2(uPx.x,0)).x+texture(uP,uv-vec2(0,uPx.y)).x+texture(uP,uv+vec2(0,uPx.y)).x-uK*texture(uD,uv).x)*.25,0,0,1);}`,
grad:`in vec2 uv;out vec4 o;uniform sampler2D uP,uV;uniform vec2 uPx;
void main(){vec2 u=texture(uV,uv).xy-.5*vec2(texture(uP,uv+vec2(uPx.x,0)).x-texture(uP,uv-vec2(uPx.x,0)).x,texture(uP,uv+vec2(0,uPx.y)).x-texture(uP,uv-vec2(0,uPx.y)).x);
  vec2 e=smoothstep(vec2(0),uPx*2.,uv)*smoothstep(vec2(0),uPx*2.,1.-uv);u*=vec2(e.x,e.y);o=vec4(u,0,1);}`,
// Move the dye. Eddies too small for the solver are added here from noise, only where the water is already turning.
dye:BED+`in vec2 uv;out vec4 o;uniform sampler2D uD,uV,uC;uniform sampler2D uW;uniform float uDt,uAsp,uT,uFade,uSettle,uThin,uBedTop,uSmoke,uStir,uCalm,uKeep;uniform vec2 uFront,uPx;
void main(){vec2 u=texture(uV,uv).xy,q=uv*vec2(uAsp,1);float c=abs(texture(uC,uv).x);
  u+=swirl(q*8.,uT*.4)*min(.006,c*.0004);
  vec4 wv=texture(uW,vec2(uv.x,.5));float under=smoothstep(wv.z+.12,wv.z+.30,1.-uv.y),freed=1.-smoothstep(uFront.x,uFront.x+uFront.y,uv.x)*(1.-under);
  u.x*=1.-uKeep*(1.-freed); // falling ink stays near its own day
  u*=1.-uCalm*(1.-freed); // plumes hang still, at their true depth, while they are being read
  vec2 at=uv-uDt*u/vec2(uAsp,1);vec4 d=mix(crisp(uD,at),texture(uD,at),.16); // a little softness stops threads breaking into steps
  d*=exp(-uDt*(uFade+freed*uSettle*(1.+5.*smoothstep(.22,0.,uv.y))));
  // Thin haze clears first, which keeps the white white and the threads sharp.
  float m=dot(d.rgb,vec3(.333));d*=max(0.,1.-uDt*freed*uThin/(m+.01));
  // Ink that reaches the floor joins the layers there. Stirring hard lifts some back up.
  vec4 b=bed(uv.x,uv.y,0.,uT);d*=exp(-uDt*2.2*b.a);if(uStir>0.)d.rgb+=b.rgb*uDt*uStir*5.*smoothstep(.09,.5,length(texture(uV,uv).xy));
  // Thin wisps of settled ink come loose and rise.
  if(uSmoke>0.&&uv.y<uBedTop+.09){float cell=q.x*4.+noise(vec2(q.x*2.,uT*.05))*1.5,line=pow(noise(vec2(q.x*30.+uT*.3,uT*.23)),4.)*pow(sin(fract(cell)*3.1416),.7),e=(uv.y-uBedTop-.01-line*.03)/.016;
    d.rgb+=share(hash(vec2(floor(cell),3.)))*uDt*uSmoke*2.2*line*exp(-e*e)*under*max(0.,1.-dot(d.rgb,vec3(.4)));}
  o=clamp(d,0.,14.);if(!(d.x==d.x&&d.y==d.y&&d.z==d.z))o=vec4(0);}`,
// The first picture starts with wisps already hanging in the water, so the tank is never bare. The solver carries them from there.
veil:BED+`in vec2 uv;out vec4 o;uniform sampler2D uA,uW;uniform float uAsp,uBedTop,uSeed,uAmt,uPale;
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+3.)*.28+noise(p*4.3+9.)*.17;}
void main(){vec2 q=uv*vec2(uAsp,1)+uSeed,k=vec2(fbm(q*2.6),fbm(q*2.6+31.))-.5;k+=.45*(vec2(fbm(q*5.+k*3.),fbm(q*5.+k*3.+17.))-.5);
  vec2 p=q+k*vec2(.75,.5);float h=uv.y-uBedTop;
  float r1=1.-abs(fbm(vec2(p.x*4.6,p.y*2.))*2.-1.),r2=1.-abs(fbm(vec2(p.x*9.+7.,p.y*3.6))*2.-1.),sheet=smoothstep(.45,.75,fbm(p*3.2+5.));
  float m=pow(r1,15.)*.9+pow(r2,13.)*.42+sheet*.2;
  m*=smoothstep(-.02,.03,h)*exp(-max(h,0.)*(4.2+3.*fbm(vec2(q.x*2.4,4.))))*smoothstep(texture(uW,vec2(uv.x,.5)).z+.03,texture(uW,vec2(uv.x,.5)).z+.2,1.-uv.y);
  o=texture(uA,uv)+uAmt*vec4(mix(share(hash(vec2(floor(p.x*4.2),3.))),vec3(.62,.42,.31),uPale)*m*smoothstep(0.,.22,.5-abs(fract(p.x*4.2)-.5)),m*.4);}`,
// Shrunk copy of the dye, in four soft taps.
small:`in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;
void main(){vec2 e=uPx;o=.25*(texture(uA,uv+e)+texture(uA,uv-e)+texture(uA,uv+vec2(e.x,-e.y))+texture(uA,uv+vec2(-e.x,e.y)));}`,
blur:`in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uPx;
void main(){o=.2270*texture(uA,uv)+.3162*(texture(uA,uv+uPx*1.3846)+texture(uA,uv-uPx*1.3846))+.0703*(texture(uA,uv+uPx*3.2308)+texture(uA,uv-uPx*3.2308));}`,
// How much ink stands between each point and the lamp, above and to the left.
lamp:`in vec2 uv;out vec4 o;uniform sampler2D uA;uniform float uAsp;
void main(){float s=0.,j=hash(gl_FragCoord.xy)*.5+.5;vec2 d=vec2(-.42/uAsp,.9)*.016;for(int i=0;i<10;i++){vec2 p=uv+d*(float(i)+j)*(1.+float(i)*.12);if(p.y>1.||p.x<0.)break;s+=dot(texture(uA,p).rgb,vec3(.333));}
  o=vec4(s*.1,0,0,1);}`
};
// Threads of ink. Each piece covers the stretch its tip fell through since the last frame.
const INKV=`#version 300 es
precision highp float;layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform float uAsp;out vec2 q;flat out vec4 A,B,C;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);A=a;B=b;C=c;vec2 p;
  if(c.w<.5){float w=a.y*3.2/uAsp;p=vec2(a.x-w+2.*w*k.x,mix(a.z-a.y*2.2,a.w,k.y));}else p=vec2(a.x,a.z)+(k*2.-1.)*a.y*2.6/vec2(uAsp,1);
  q=p;gl_Position=vec4(p.x*2.-1.,1.-2.*p.y,0,1);}`;
const INKF=`in vec2 q;flat in vec4 A,B,C;out vec4 o;uniform float uAsp,uTex,uFeed;
void main(){float m;
  if(C.w<.5){ // a: x, radius, from, to. c: seed, full depth, strength
    float y=q.y,k=clamp(y/C.y,0.,1.),r=A.y*(.62+.5*exp(-y*22.)+.75*smoothstep(.62,.97,k))*mix(1.,(.3+.7*exp(-y*8.))*mix(1.05,.3,smoothstep(0.,.8,k)),uFeed),thin=smoothstep(1.,4.,r/uTex);
    float xc=A.x+A.y*((noise(vec2(C.x,y*7.))-.5)*1.5+(noise(vec2(C.x+5.,y*23.))-.5)*.5)*smoothstep(0.,.1,y)/uAsp,s=(q.x-xc)*uAsp/max(r,uTex*.8);
    // A falling thread of ink is a hollow tube: dark at the rims, sheer in the middle, with fine streaks along it.
    // The front of a falling thread is round, so each slice is bent into the same curve and slices still meet exactly.
    float yy=y+min(r*1.35,C.y*.5)*(1.-sqrt(max(0.,1.-s*s*.96)));if(yy<A.z||yy>=A.w||y<0.)discard;
    float edge=smoothstep(1.,mix(.72,.0,uFeed),abs(s)),tube=edge*(.5+.75*pow(abs(s),3.));
    if(uFeed>.5)tube=edge*(.12+.9*pow(noise(vec2(s*5.+C.x*3.,y*3.)),2.)); // running-in ink is a sheer, streaky veil
    float streak=noise(vec2(s*3.2+C.x*3.,y*5.))*.9+noise(vec2(s*9.+C.x*7.,y*11.))*.7;tube*=mix(1.,.25+streak,thin);
    m=mix(exp(-s*s*1.6)*.8,tube,thin);m*=max(r,uTex*.8)>r?r/(uTex*.8):1.;
  }else{vec2 d=(q-vec2(A.x,A.z))*vec2(uAsp,1)/A.y;float r=length(d);m=exp(-r*r)*(.6+.8*noise(d*3.+C.x));}
  if(C.w<.5)m*=1.+.7*pow(clamp(q.y/C.y,0.,1.),5.);
  if(uFeed>.5)m*=exp(-q.y*9.)*smoothstep(1.,.3,q.y/C.y); // tapers away instead of ending in a flat edge
  m*=C.z;o=vec4(B.rgb*m,B.a*m);}`;
// Moving things (thread tips, the hand) set the speed of the water around them.
const DRAGV=`#version 300 es
precision highp float;layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform float uAsp;out vec2 q;flat out vec4 A,B;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1),s=vec2(uAsp,1),lo=min(a.xy,a.zw)*s-b.x*2.6,hi=max(a.xy,a.zw)*s+b.x*2.6;q=mix(lo,hi,k);A=a*s.xyxy;B=b;vec2 p=q/s;gl_Position=vec4(p.x*2.-1.,1.-2.*p.y,0,1);}`;
const DRAGF=`in vec2 q;flat in vec4 A,B;out vec4 o;
void main(){vec2 e=A.zw-A.xy,p=q-A.xy;p-=e*clamp(dot(p,e)/max(dot(e,e),1e-9),0.,1.);o=vec4(B.y,-B.z,0,B.w*exp(-dot(p,p)/(B.x*B.x)));}`;
// The photograph: a glass tank on a white table, lit from behind.
const VIEW=BED+`out vec4 o;uniform sampler2D uD,uS,uB,uL,uW;uniform vec2 uR;uniform vec4 uTank;uniform float uDpr,uT,uBack,uPrint;
vec3 wall(vec2 p){vec2 q=(p-uR*vec2(.5,.42))/uR;float r=dot(q*vec2(1.,1.15),q*vec2(1.,1.15));return mix(vec3(1.,1.,.998),vec3(.80,.845,.872),smoothstep(.02,.62,r));}
// Two inks that share a lot of grey turn to mud. Taking some of the shared part out keeps mixtures clean.
vec3 clean(vec3 d){float g=min(d.r,min(d.g,d.b));d-=g*.62;float m=dot(d,vec3(.333));return d*(1./(1.+m*.12));}
void main(){vec2 p=vec2(gl_FragCoord.x,0)/uDpr;p.y=uR.y-gl_FragCoord.y/uDpr;
  float L=uTank.x,ys=uTank.y,R=uTank.z,yf=uTank.w,H=yf-ys,W=R-L,asp=W/H;
  vec3 col=wall(p);
  float x=(p.x-L)/W;vec2 wv=texture(uW,vec2(clamp(x,0.,1.),.5)).xy;
  float wallrise=3.5*(exp(-(p.x-L)/5.)+exp(-(R-p.x)/5.)); // water climbs a little where it meets glass
  float surf=ys+wv.x-wallrise,inx=step(L,p.x)*step(p.x,R);
  float back=ys-uBack*.42+texture(uW,vec2(clamp(x*.96+.02,0.,1.),.5)).x*.45; // the far edge of the surface, seen from just above
  float d=p.y-ys;
  if(inx>.5&&p.y>surf&&p.y<yf){
    float v=1.-(d-wv.x*exp(-max(d,0.)/60.))/H;vec2 uv=vec2(x,clamp(v,.001,.999));
    vec4 dye=crisp(uD,uv),sm=texture(uS,uv),soft=texture(uB,uv);
    vec4 b=bed(x,uv.y,wv.y,uT);
    // The far wall, and the coloured shadow the ink throws on it.
    vec2 so=vec2(.035/asp,.045);vec3 sh=clean(texture(uB,uv+so).rgb)*.36+clean(texture(uB,uv+so*1.7).rgb)*.2;
    vec3 far=wall(p)*exp(-vec3(.05,.014,.008)*(1.+1.6*(1.-uv.y)));far*=exp(-mix(sh,vec3(dot(sh,vec3(.333))),.35)*.3);
    // Shape of the ink, from how its thickness changes, at two sizes.
    vec2 e=1./vec2(textureSize(uD,0)),es=1.5/vec2(textureSize(uS,0));vec3 k3=vec3(.333);
    vec2 g=vec2(dot(texture(uD,uv+vec2(e.x,0)).rgb-texture(uD,uv-vec2(e.x,0)).rgb,k3),dot(texture(uD,uv+vec2(0,e.y)).rgb-texture(uD,uv-vec2(0,e.y)).rgb,k3))*.55;
    vec2 g2=vec2(dot(texture(uS,uv+vec2(es.x,0)).rgb-texture(uS,uv-vec2(es.x,0)).rgb,k3),dot(texture(uS,uv+vec2(0,es.y)).rgb-texture(uS,uv-vec2(0,es.y)).rgb,k3))*.8;
    float mass=dot(dye.rgb,k3);vec2 gg=(g+g2)/(.35+.55*sqrt(mass+.02));
    vec3 n=normalize(vec3(-gg,.55));float dif=clamp(dot(n,normalize(vec3(-.42,.78,.62))),0.,1.);
    float shade=exp(-texture(uL,uv).x*1.15),lit=mix(.3,1.3,shade)*mix(.45,1.35,dif);
    vec3 ink=clean(dye.rgb)+b.rgb;float m2=dot(ink,k3);
    vec3 thru=exp(-ink*1.75),hue=exp(-ink/(m2+.02)*(1.15+.42*min(m2,2.4)));float solid=(1.-exp(-m2*1.1))*.46;
    lit=mix(lit,.8,clamp(b.a,0.,1.)*.8);
    col=far*thru*(1.-solid*.55)+hue*solid*lit;
    col=mix(col,far,.14*(1.-clamp(dye.a/(mass+.05),0.,1.))*smoothstep(.02,.4,mass)); // threads further back are paler
    // Just under the surface the water mirrors what hangs below it.
    float um=exp(-(p.y-surf)/7.);col=mix(col,wall(p)*exp(-clean(texture(uB,vec2(x,uv.y-.03)).rgb)*1.2)*.93,um*.45);
  }
  if(inx>.5){
    // The surface itself is a thin band between its near and far edge.
    float bnd=smoothstep(-.6,.6,p.y-back)*(1.-smoothstep(-.6,.6,p.y-surf)),k=clamp((p.y-back)/max(1.,surf-back),0.,1.);
    vec3 top=mix(vec3(.90,.945,.96),vec3(.985,.995,1.),k)*exp(-clean(texture(uB,vec2(x,.985-.05*k)).rgb)*mix(.15,.8,k));
    float sl=texture(uW,vec2(clamp(x,0.,1.)+2./W,.5)).x-texture(uW,vec2(clamp(x,0.,1.)-2./W,.5)).x;top*=1.-clamp(sl*.12,-.12,.2);
    col=mix(col,top,bnd);
    float a=p.y-surf;col*=1.-.42*exp(-a*a/1.1);col+=.35*exp(-(a-2.6)*(a-2.6)/2.2)*step(0.,a);
    a=p.y-back;col*=1.-.16*exp(-a*a/.6)*step(p.y,surf);
  }
  // Glass: the near corners, the far corners seen through the water, and the floor.
  float dl=min(abs(p.x-L),abs(p.x-R)),out1=step(p.y,yf+7.)*smoothstep(ys-90.,ys-20.,p.y);
  float gl=exp(-dl*dl/1.2)*.30+exp(-pow(min(abs(p.x-L+5.),abs(p.x-R-5.)),2.)/.7)*.15;
  float dg=step(L-5.,p.x)*step(p.x,R+5.);
  if(p.x<L&&p.x>L-5.||p.x>R&&p.x<R+5.)col*=mix(vec3(1),vec3(.93,.965,.965),out1);
  col*=1.-gl*out1;
  float bl=min(abs(p.x-L-uBack),abs(p.x-R+uBack));if(p.y>back&&p.y<yf-uBack*.6)col*=1.-.07*exp(-bl*bl/.8);
  // Table: a white shelf that catches the colour of the tank.
  if(p.y>yf){float t=p.y-yf;
    if(t<7.&&dg>.5){vec3 dn=texture(uB,vec2(clamp(x,0.,1.),.03)).rgb+bed(clamp(x,0.,1.),.02,0.,uT).rgb;col=mix(vec3(.86,.93,.94),vec3(.97,.99,.99),t/7.)*exp(-clean(dn)*.35);col*=1.-.25*exp(-t*t/1.)-.2*exp(-(t-7.)*(t-7.)/1.);}
    else{float k=max(0.,t-7.);vec3 tb=mix(vec3(.86,.875,.885),vec3(.965,.972,.978),smoothstep(0.,60.,k));float fx=clamp(x,0.,1.),side=smoothstep(-.03,.02,x)*smoothstep(1.03,.98,x);
      vec3 gd=vec3(0);for(int i=-1;i<=1;i++)gd+=texture(uB,vec2(clamp(fx+float(i)*.02*(1.+k*.02),0.,1.),min(.12,.04+k*.0015))).rgb*.5+bed(fx+float(i)*.02,.04+k*.0008,0.,uT).rgb;
      tb*=exp(-clean(gd*.333)*.30*side*exp(-k/34.));tb*=1.-.30*exp(-k/5.)*side;col=tb;}}
  // Held still, the tank becomes a print: plain paper around it, a pressed edge, a little tooth.
  if(uPrint>0.){vec3 paper=vec3(.955,.955,.948)*(1.+(noise(p*.9)-.5)*.02);float ed=max(max(L-p.x,p.x-R),max(ys-uBack*.42-p.y,p.y-yf)),line=exp(-pow(ed-4.5,2.)/1.2);
    vec3 pr=ed>0.?paper*(1.-.10*line-.05*exp(-abs(ed-4.5)/5.)*step(ed,4.5)):col*(1.+(noise(p*1.3)-.5)*.05);col=mix(col,pr,uPrint);}
  col=mix(col,col*col*(3.-2.*col),.12);
  col=pow(max(col,0.),vec3(1./2.2));
  col+=(hash(gl_FragCoord.xy+fract(uT)*61.)-.5)*.012;o=vec4(col,1);}`;
// Drops and splashes in the air: little glossy beads.
const BEADV=`#version 300 es
precision highp float;layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 uR;out vec2 q;flat out vec4 B;
void main(){q=(vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.)*1.25;B=b;vec2 p=a.xy+q*a.z*vec2(1./sqrt(b.w),b.w);gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}`;
const BEADF=`in vec2 q;flat in vec4 B;out vec4 o;
void main(){float r=length(q),w=fwidth(r),a=1.-smoothstep(1.-w,1.+w,r);if(a<=0.)discard;float z=sqrt(max(0.,1.-r*r));
  vec3 c=exp(-B.rgb*(.35+1.5*z));c=c*(.75+.35*smoothstep(-.6,.9,q.y))+.22*smoothstep(.75,1.,r)*vec3(1);
  c+=smoothstep(.32,.16,length(q-vec2(-.34,-.42)))*.85;c=pow(clamp(c,0.,1.),vec3(1./2.2));o=vec4(c*a,a);}`;

// ---------------------------------------------------------------- inks
// Each ink is how strongly it takes away red, green and blue light. Averages are kept near 1.
const INKS=[[2.3,.92,.08],[.10,1.92,.98],[.03,.36,2.2],[1.72,.36,1.0],[1.75,1.62,.62],[.04,1.02,2.05]],REST=[.62,.42,.31];
const inkOf=r=>r<INKS.length?INKS[r]:REST;
const css=a=>{const m=(a[0]+a[1]+a[2])/3;return 'rgb('+a.map(v=>Math.round(255*Math.pow(Math.exp(-v/m*1.75),1/2.2))).join(',')+')'};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

WORLDS.push({key:'ink',label:'Ink',bg:'#f4f7f8',fg:'#14181c',on:'#fbfcfd',make(el,P){
  el.classList.add('ink');
  const canvas=T.el('canvas','',null,el);canvas.style.touchAction='none';
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
  const fail=why=>{el.classList.remove('ink');canvas.remove();gl?.getExtension('WEBGL_lose_context')?.loseContext();throw new Error('Ink: '+why)}; // app.js then shows its own note
  if(!(gl&&(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))))fail('needs WebGL2 with half-float targets');

  // ---- the numbers, laid out left to right
  const dated=P.last-P.from>330?{year:'numeric'}:{};   // over a year of days, so dates carry their year
  const span=P.last-P.from+1,PAD=span<8?.02:.028,DEEP=span<8?.78:.76,BEDH=span<8?.13:.2;
  const xOf=k=>PAD+(1-2*PAD)*(k-P.from+.5)/span;
  const top=P.days.reduce((a,b)=>b.t>a.t?b:a);
  const days=P.days.map(g=>{const m=new Map();for(const r of g.rows)m.set(r.s,(m.get(r.s)||0)+r.t);
    let y=0;const parts=[...m].sort((a,b)=>b[1]-a[1]).map(([s,t])=>{const p={s,t,ink:inkOf(P.rank.get(s)),a:y/g.t,b:(y+t)/g.t};y+=t;return p});
    return {g,x:xOf(g.k),depth:g.t/top.t*DEEP,parts}});
  const named=P.sessions.slice(0,INKS.length),restT=P.sessions.slice(INKS.length).reduce((a,s)=>a+s.t,0);
  // Settled layers from the floor up, thickest share first.
  const layers=[...named.map((s,i)=>({s,t:s.t,ink:INKS[i]})),{s:null,t:restT,ink:REST}].filter(l=>l.t>0),layerOf=s=>{const i=layers.findIndex(l=>l.s&&l.s.k===s);return i<0?layers.length-1:i};
  const got=new Float64Array(layers.length),bedU=new Float32Array(32).fill(-1);let bedTop=0; // tokens settled so far, and the layers as drawn

  // ---- graphics helpers
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost())fail(gl.getShaderInfoLog(s));return s};
  const program=(vs,fs)=>{const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vs));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,LIB+fs));gl.linkProgram(p);
    const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i),k=a.name.replace('[0]','');u[k]={at:gl.getUniformLocation(p,a.name),type:a.type}}return {p,u}};
  const X={};for(const k in F)X[k]=program(VS,F[k]);
  X.view=program(VS,VIEW);X.ink=program(INKV,INKF);X.drag=program(DRAGV,DRAGF);X.bead=program(BEADV,BEADF);
  const full=gl.createVertexArray();
  // One small instanced buffer per kind of thing drawn over a field.
  const batch=(vec4s,max)=>{const vao=gl.createVertexArray(),buf=gl.createBuffer(),data=new Float32Array(max*vec4s*4);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data.byteLength,gl.DYNAMIC_DRAW);
    for(let i=0;i<vec4s;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,vec4s*16,i*16);gl.vertexAttribDivisor(i,1)}
    return {vao,buf,data,n:0,w:vec4s*4,max,add(...v){if(this.n<max){data.set(v,this.n*this.w);this.n++}},
      draw(){if(!this.n)return;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,this.n*this.w);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,this.n);this.n=0}}};
  const threads=batch(3,1600),feeds=batch(3,Math.max(1600,Math.min(12000,P.rows.length*3))),drags=batch(2,700),beads=batch(2,700);
  const target=(w,h,f=[gl.RGBA16F,gl.RGBA])=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,f[0],w,h,0,f[1],gl.HALF_FLOAT,null);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return {t,fb,w,h,f}};
  const pair=(w,h,f)=>{let a=target(w,h,f),b=target(w,h,f);return {w,h,get now(){return a},get next(){return b},swap(){const c=a;a=b;b=c}}};
  const free=o=>{if(!o)return;if(o.now){free(o.now);free(o.next);return}gl.deleteTexture(o.t);gl.deleteFramebuffer(o.fb)};
  // Run a full-field pass. Values are matched to uniforms by name; textures take the next free slot.
  const set=(prog,vals)=>{gl.useProgram(prog.p);let slot=0;for(const k in vals){const u=prog.u[k];if(!u)continue;const v=vals[k];
    if(u.type===gl.SAMPLER_2D){gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,v.t||v);gl.uniform1i(u.at,slot++)}
    else if(typeof v==='number')gl.uniform1f(u.at,v);else if(u.type===gl.FLOAT_VEC2)gl.uniform2fv(u.at,v);else gl.uniform4fv(u.at,v)}};
  const onto=t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,t?t.fb:null);gl.viewport(0,0,t?t.w:canvas.width,t?t.h:canvas.height)};
  const pass=(name,dst,vals)=>{const d=dst&&dst.now?dst.next:dst;onto(d);set(X[name],vals);gl.bindVertexArray(full);gl.drawArrays(gl.TRIANGLES,0,3);if(dst&&dst.now)dst.swap()};

  // ---- fields
  let vel,curl,div,prs,divC,prsC,dye,small,soft,tmp,lamp,w=0,h=0,asp=2,tank=[0,0,1,1];
  const WN=256,wave=new Float32Array(WN*4),waveT=gl.createTexture(),hs=new Float32Array(WN),vs=new Float32Array(WN),hb=new Float32Array(WN),vb=new Float32Array(WN);
  gl.bindTexture(gl.TEXTURE_2D,waveT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,WN,1,0,gl.RGBA,gl.FLOAT,wave);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  // Slim formats save memory, but some phones can only draw into the full four-channel one.
  const slim=f=>{const t=target(4,4,f),ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;free(t);return ok?f:[gl.RGBA16F,gl.RGBA]};
  const RG=slim([gl.RG16F,gl.RG]),R1=slim([gl.R16F,gl.RED]);
  const fields=()=>{
    const H=tank[3]-tank[1],W=tank[2]-tank[0],dpr=Math.min(devicePixelRatio,2),s=Math.min(dpr,1760/W,1100/H)*T.q;
    const dw=Math.max(64,Math.round(W*s)),dh=Math.max(64,Math.round(H*s)),sh=Math.round(clamp(210*Math.sqrt(T.q),110,Math.min(210,560/asp))),sw=Math.round(sh*asp);
    if(!dye||dye.w!==dw||dye.h!==dh){const old=dye;dye=pair(dw,dh);if(old){pass('copy',dye,{uA:old.now});free(old)}
      for(const o of [small,soft,tmp,lamp])free(o);const a=Math.ceil(dw/4),b=Math.ceil(dh/4);small=target(a,b);soft=target(a,b);tmp=target(a,b);lamp=target(a,b,R1);look()}
    if(!vel||vel.w!==sw||vel.h!==sh){const old=vel;vel=pair(sw,sh,RG);if(old){pass('copy',vel,{uA:old.now});free(old)}
      for(const o of [curl,div,prs,divC,prsC])free(o);const a=Math.ceil(sw/4),b=Math.ceil(sh/4);curl=target(sw,sh,R1);div=target(sw,sh,R1);prs=pair(sw,sh,R1);divC=target(a,b,R1);prsC=pair(a,b,R1)}
  };
  // Soft copies used for sinking, shadows and shape.
  const look=()=>{const p=[1/small.w,1/small.h];pass('small',small,{uA:dye.now,uPx:[1/dye.w,1/dye.h]});
    if(T.still)return;
    pass('blur',tmp,{uA:small,uPx:[p[0],0]});pass('blur',soft,{uA:tmp,uPx:[0,p[1]]});pass('blur',tmp,{uA:soft,uPx:[p[0]*2,0]});pass('blur',soft,{uA:tmp,uPx:[0,p[1]*2]});pass('lamp',lamp,{uA:small,uAsp:asp})};

  // ---- the show: pour, hold still to be read, let go, and round again
  const show={mode:'pour',t:0,end:0,front:-1,clear:0,intro:true};
  let strands=[],drops=[],bits=[],now=0,frozen=false,chosen=-1,sel=null,wake=99,landed=0,poured=0,idle=99;
  const rnd=()=>Math.random();
  const pour=(intro,quick)=>{ // quick: when it starts over by itself

    if(intro)got.set(layers.map(l=>l.t));else got.fill(0);
    show.mode='pour';seed=rnd()*50;show.t=0;show.intro=intro;show.front=-1;show.clear=intro?0:1.1;strands=[];drops=[];landed=poured=0;show.end=0;unpoint();
    const slot=(1-2*PAD)*asp/span,H=tank[3]-tank[1],start=intro?.05:1.1,fine=slot<.05,long=intro?.9:quick||span<8?10:span<40?16:20;
    for(const [i,d] of days.entries()){
      const big=d.depth/DEEP;let n=fine?big>.5?3:1:Math.round(clamp(slot*.86/.034,1,13)*clamp(.35+big,.35,1))||1;
      const small=d.depth<.12&&!fine;if(small)n=Math.max(1,Math.min(n,Math.round(d.depth/.035))); // a small day is one little drop, not a wide smear
      d.at=start+long*(d.x-PAD)*(intro?1:.97);
      show.long=long*.97*(1-2*PAD);
      for(let j=0;j<n;j++){
        const u=n>1?(j+.5)/n*2-1:0,wide=fine?Math.max(.013,slot*(.55+1.35*big)):slot*.40*(small?d.depth*4:.62+.38*big),mid=n>1&&j===Math.floor(n/2);
        const r=n>1?wide/n*(1.15+rnd()*.75):Math.max(.0036,Math.min(.034,.004+d.depth*.55,slot*(.6+1.05*big)));
        // The middle thread falls to the exact depth. The others hang a little short, so a wide plume has a ragged, hanging edge.
        const D=Math.max(.004,d.depth*(mid||n===1?1:1-.16*u*u-rnd()*.2)),x=d.x+(n>1?u*wide+(rnd()-.5)*wide/n:0)/asp;
        const t0=d.at+(n===1||mid?0:rnd()*(intro?.35:span<8?1.5:.5)+Math.abs(u)*.12),dur=.35+1.75*Math.sqrt(D);
        strands.push({d,x,r,D,t0,dur,y:0,seed:rnd()*900,z:rnd(),amp:n>1?1.35:1.2,solo:n===1,hit:false});
        if(D*H>2.5||n===1)drops.push({x,t:t0,r:clamp(1.3+r*H*.62*Math.sqrt(D/DEEP),1.3,13),ink:d.parts[0].ink});
        show.end=Math.max(show.end,t0+dur);
      }
    }
  };
  let seed=0;const veil=(amt,pale)=>pass('veil',dye,{uA:dye.now,uW:waveT,uAsp:asp,uBed:bedU,uBedTop:pale?0:BEDH,uSeed:seed,uAmt:amt,uPale:pale});
  const unpoint=()=>{if(sel===null){tip.hidden=true;pin(null)}};
  const letGo=()=>{if(show.mode==='hold'||show.mode==='pour'&&show.t>show.end*.5){show.mode='free';show.t=0;unpoint()}};
  const readable=x=>show.mode!=='free'||show.front<x-.02;

  const splash=(x,r,ink)=>{ // x in tank widths, r in css px
    const W=tank[2]-tank[0],c=x*WN,s=Math.max(1.2,r/W*WN*1.1);for(let i=Math.max(0,Math.floor(c-s*4));i<Math.min(WN,c+s*4);i++){const q=(i-c)/s;vs[i]+=(18+r*16)*(1-q*q)*Math.exp(-q*q/2)*1.4}
    const n=r<2?1:Math.min(9,2+Math.round(r*.8));for(let i=0;i<n&&bits.length<380;i++){const a=(rnd()-.5)*1.5,v=(70+rnd()*150)*Math.sqrt(.35+r/9);bits.push({x:tank[0]+x*W+(rnd()-.5)*r,y:tank[1]-2,vx:Math.sin(a)*v*.9,vy:-Math.cos(a)*v*1.25,r:Math.max(.7,r*(.10+rnd()*.22)),ink})}};
  // How deep the ink hangs at each place, so the solver knows which water to hold still.
  const hang=()=>{const rough=new Float32Array(WN);for(const d of days){const c=d.x*WN,k=Math.ceil(Math.max(10,1.1*WN*(1-2*PAD)/span));for(let i=Math.max(0,Math.floor(c-k));i<=Math.min(WN-1,c+k);i++)rough[i]=Math.max(rough[i],d.depth)}
    for(let i=0;i<WN;i++){let a=0;for(let j=-6;j<=6;j++)a+=rough[clamp(i+j,0,WN-1)];wave[i*4+2]=a/13}};
  const water=dt=>{ // ripples on the surface, and the slower slosh of the settled layers
    const dx=(tank[2]-tank[0])/WN,k=Math.min(8,Math.ceil(dt*230/dx/.8)),q=dt/k;
    for(let s=0;s<k;s++){
      for(let i=0;i<WN;i++){const l=hs[Math.max(0,i-1)],r=hs[Math.min(WN-1,i+1)],a=hb[Math.max(0,i-1)],b=hb[Math.min(WN-1,i+1)];
        vs[i]+=((l+r-2*hs[i])*(230*230)/(dx*dx)-hs[i]*30-vs[i]*2.6)*q;vb[i]+=((a+b-2*hb[i])*(60*60)/(dx*dx)-hb[i]*1.5-vb[i]*.9)*q}
      for(let i=0;i<WN;i++){hs[i]=clamp(hs[i]+vs[i]*q,-13,13);hb[i]=clamp(hb[i]+vb[i]*q,-.05,.05)}}
    for(let i=0;i<WN;i++){wave[i*4]=hs[i]+(T.reduced?0:Math.sin(i*.11+now*1.1)*.35+Math.sin(i*.043-now*.8)*.5);wave[i*4+1]=hb[i]}
  };

  // ---- one step of the world
  const step=dt=>{
    now+=dt;show.t+=dt;wake+=dt;idle+=dt;
    const H=tank[3]-tank[1];
    if(show.mode==='pour'&&show.t>show.end+.3){show.mode='hold';show.t=0;landed=P.tokens}
    if(show.mode==='hold'&&!T.reduced&&show.t>(span<8?6:7.5)&&sel===null)letGo();
    if(show.mode==='free'){show.front=-.35+show.t/4.5*1.4;if(show.t>32&&idle>20&&sel===null&&!T.reduced)pour(false,true)}
    bedTop=0;layers.forEach((l,i)=>{const at=(i+1)*4+3,goal=got[i]/P.tokens*BEDH;bedU[at]=show.intro&&show.mode==='pour'?goal:bedU[at]+(goal-bedU[at])*(1-Math.exp(-dt*2.4));bedTop+=bedU[at]});
    // Threads fall; each writes ink where its tip has been and drags the water with it.
    for(const s of strands){
      if(show.t<s.t0||s.y>=s.D)continue;const k=Math.min(1,(show.t-s.t0)/s.dur),y=k>=1?s.D:s.D*(1-Math.pow(1-k,2.1)),y0=s.y;s.y=y;
      for(const p of s.d.parts){const a=Math.max(y0,p.a*s.D),b=Math.min(y,p.b*s.D);if(b>a)threads.add(s.x,s.r,a,b,p.ink[0],p.ink[1],p.ink[2],s.z,s.seed,s.D,s.amp,0)}
      const v=(y-y0)/dt;if(v>.02)drags.add(s.x,y0,s.x,y,s.r*(.9+.75*clamp(y/s.D*3-2,0,1)),(rnd()-.5)*v*.25,v*.95,.55);
    }
    // While the chart is being read, ink keeps running in from the top so no stem breaks. Only gaps are filled (see MAX below).
    if(show.mode!=='free'&&!show.clear)for(const s of strands)if(s.y>.02&&show.t-s.t0<(s.solo?3:2)){const p=s.d.parts;for(const q of p){const a=q.a*s.D,b=Math.min(s.y,q.b*s.D);if(b>a&&b-a>.002)feeds.add(s.x,s.r*.8,a,b,q.ink[0],q.ink[1],q.ink[2],s.z,s.seed,s.D,s.amp*(s.solo?.6:.2),0)}}
    hand(dt);
    if(drags.n){onto(vel.now);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);set(X.drag,{uAsp:asp});drags.draw();gl.disable(gl.BLEND)}
    const px=[1/vel.w,1/vel.h],px4=[1/divC.w,1/divC.h],front=show.mode==='free'?[show.front,.3]:[-9,1];
    pass('curl',curl,{uV:vel.now,uPx:px});
    pass('push',vel,{uV:vel.now,uC:curl,uA:small,uPx:px,uFront:front,uDt:dt,uAsp:asp,uT:now,uEddy:1.2,uSyrup:4,uSink:.16,uRoom:.05,uFree:.32,uThick:show.mode==='pour'?2.6:3.4,uW:waveT,uBedTop:bedTop,uLift:show.mode==='free'?.05:show.mode==='pour'?.07:.13,uHand:[brush.x,1-brush.y,.16,wake<1.5?1:0]});
    // Pressure: solve roughly on a grid a quarter the size, then tidy up on the full one.
    const n=T.q<.7?10:16;
    pass('div',div,{uV:vel.now,uPx:px});pass('small',divC,{uA:div,uPx:px});
    set(X.press,{uK:4,uPx:px4,uD:divC});for(let i=0;i<22;i++)pass('press',prsC,{uP:prsC.now,uD:divC,uPx:px4,uK:16});
    pass('copy',prs,{uA:prsC.now});for(let i=0;i<n;i++)pass('press',prs,{uP:prs.now,uD:div,uPx:px,uK:1});
    pass('grad',vel,{uP:prs.now,uV:vel.now,uPx:px});
    pass('flow',vel,{uV:vel.now,uDt:dt,uAsp:asp});
    const clear=show.clear>0,fade=clear?4.8:0;show.clear=Math.max(0,show.clear-dt);
    pass('dye',dye,{uD:dye.now,uV:vel.now,uC:curl,uDt:dt,uAsp:asp,uT:now,uFade:fade,uSettle:span<8?.024:.007,uThin:clear?.35:span<8?.012:.008,uFront:clear?[9,1]:front,uPx:px,uBed:bedU,uBedTop:bedTop,uW:waveT,uStir:wake<1?1:0,uKeep:show.mode==='pour'&&wake>2?.6:0,uCalm:show.mode==='pour'||wake<2?0:Math.min(.95,show.mode==='free'?1:show.t*1.5),uSmoke:clear?0:(show.mode==='free'?2:3.2)*Math.min(1,bedTop/BEDH)});
    // A fresh pour starts in water that still holds a little pale ink of no session's colour.
    if(show.mode==='pour'&&!show.intro&&!clear)veil(dt*(show.t<2.8?2.4:.07),1);
    if(feeds.n){onto(dye.now);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);set(X.ink,{uAsp:asp,uTex:1/dye.h,uFeed:1});feeds.draw();gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND)}
    if(threads.n){onto(dye.now);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);set(X.ink,{uAsp:asp,uTex:1/dye.h,uFeed:0});threads.draw();gl.disable(gl.BLEND)}
    look();
    // The count and the layers go up as each day's first drop lands, in date order.
    if(show.mode==='pour'&&!show.intro)while(poured<days.length&&show.t>=days[poured].at){const d=days[poured++];landed+=d.g.t;for(const p of d.parts)got[layerOf(p.s)]+=p.t}
    // Drops in the air
    for(const d of drops)if(!d.done&&show.t>=d.t){d.done=true;splash(d.x,d.r,d.ink)}
    if(drops.length&&drops[drops.length-1].done&&drops.every(d=>d.done))drops=[];
    for(let i=bits.length-1;i>=0;i--){const b=bits[i];b.vy+=900*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.y>tank[1]&&b.vy>0||b.x<tank[0]||b.x>tank[2]){bits[i]=bits[bits.length-1];bits.pop()}}
    water(dt);
  };

  // ---- the pointer is a brush with weight: it lags, swings and carries water along
  const brush={x:.5,y:.5,vx:0,vy:0,tx:.5,ty:.5,on:false,down:false};
  const hand=dt=>{
    if(!brush.on)return;const k=Math.min(1,dt*90),ox=brush.x,oy=brush.y;
    brush.vx+=((brush.tx-brush.x)*asp*260-brush.vx*22)*dt;brush.vy+=((brush.ty-brush.y)*260-brush.vy*22)*dt;
    const sp=Math.hypot(brush.vx,brush.vy);if(sp>3.2){brush.vx*=3.2/sp;brush.vy*=3.2/sp}
    brush.x=clamp(brush.x+brush.vx*dt/asp,.002,.998);brush.y=clamp(brush.y+brush.vy*dt,.002,.998);
    const soft=brush.down?1:show.mode==='free'?.5:.16;
    if(sp>.02&&oy>.004){drags.add(ox,oy,brush.x,brush.y,brush.down?.05:.036,brush.vx,brush.vy,Math.min(.85,.75*soft*k*1.2));if(brush.down)wake=0;
      if(brush.y>1-bedTop-.08){const c=Math.round(brush.x*WN);for(let i=Math.max(0,c-9);i<Math.min(WN,c+9);i++)vb[i]+=(brush.vx*(i-c)*.012-brush.vy*.2)*dt*Math.exp(-((i-c)**2)/30)}
      if(brush.y<.05){const c=Math.round(brush.x*WN);for(let i=Math.max(0,c-6);i<Math.min(WN,c+6);i++)vs[i]+=(brush.vy*300+brush.vx*(i-c)*20)*dt*Math.exp(-((i-c)**2)/14)*3}}
    if(brush.down&&chosen>=0){const a=INKS[chosen],f=dt*26;threads.add(brush.x,.017+.005*rnd(),brush.y,0,a[0],a[1],a[2],.5,rnd()*90,1,f,1);
      drags.add(brush.x,brush.y,brush.x,brush.y+.01,.02,(rnd()-.5)*.3,.42,.25);wake=0}
  };

  // ---- words and buttons
  const head=T.el('div','head',null,el),num=T.el('h1','big',T.tok(P.tokens),head),sub=T.el('p','','',head);
  const story=sub.textContent=`tokens, ${T.usd(P.cost)} at API prices. ${days.length<2?'The plume is one day':'Each plume is one day, as deep as its tokens'}. ${layers.length<2?'Its colour is your one session, settled below.':`Each colour is a session, stacked below by total.${restT?` Pale blue is the other ${P.sessions.length-named.length<2?'one':(P.sessions.length-named.length).toLocaleString('en-US')}.`:''}`}`;
  const rail=T.el('div','rail',null,el),tip=T.el('div','tip',null,el),mark=T.el('div','mark',null,el);tip.hidden=mark.hidden=true;
  const tools=T.el('div','tools',null,el);tools.setAttribute('role','group');
  const again=()=>{T.close();frozen=false;hold();if(T.reduced){settle();return}pour(false)};
  T.btn('Pour again',again,tools);
  const hb1=T.btn('Hold still',()=>{frozen=!frozen;hold()},tools);
  const hold=()=>{hb1.setAttribute('aria-pressed',frozen);el.classList.toggle('held',frozen);ink()};
  const pots=T.el('div','pots',null,tools);pots.setAttribute('role','group');pots.setAttribute('aria-label','Pour a session’s ink');
  const potb=named.map((s,i)=>{const b=T.btn('',()=>{chosen=chosen===i?-1:i;if(chosen>=0&&frozen){frozen=false;hold()}ink()},pots,'pot');b.style.setProperty('--c',css(INKS[i]));b.setAttribute('aria-label',T.name(s.k)+' ink');T.el('i','',null,b).style.background=css(INKS[i]);b.title=T.name(s.k);return b});
  const cap=T.el('p','cap',T.range(P.from,P.last),el);
  const which=T.el('span','which','',tools);
  const ink=()=>{potb.forEach((b,i)=>b.setAttribute('aria-pressed',i===chosen));which.textContent=frozen?'Press Hold still again to let it move':chosen<0?`Drag to stir, or pick ${named.length<2?'the':'an'} ink to pour`:`Drag to pour ${T.name(named[chosen].k)}`;which.title=which.textContent;
    // The cursor becomes a drop of the chosen ink.
    pen=chosen<0?'default':`url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='26' height='32'><path d='M13 2C17 9 23 14 23 20a10 10 0 0 1-20 0C3 14 9 9 13 2Z' fill='${css(INKS[chosen])}' stroke='white' stroke-width='2'/></svg>`)}") 13 28, crosshair`;canvas.style.cursor=pen};let pen='default';ink();
  let said='';const say=()=>{const live=show.mode==='pour'&&!show.intro&&show.t>.9;let a=T.tok(P.tokens),b=story;
    if(live){a=T.tok(landed);const next=poured<days.length?days[poured].g.k-1:P.last,last=poured?days[poured-1].g.k:P.from,k=clamp(P.from+Math.floor((show.t-1.1)/show.long*span),last,next);b=!poured?'tokens poured so far':`tokens poured by ${T.date(k,{month:'long',...dated})}`}
    if(said!==a+b){said=a+b;num.textContent=a;sub.textContent=b}};

  // ---- date labels on the rail, and the depth scale on the glass
  const labels=()=>{
    rail.replaceChildren();const W=tank[2]-tank[0],slot=W*(1-2*PAD)/span,put=(x,a,b,cls)=>{const s=T.el('span',cls||'',a,rail);if(b)T.el('b','',b,s);s.style.left=tank[0]+x*W+'px'};
    if(span<8)for(const d of days)put(d.x,T.date(d.g.k,{weekday:slot>120?'long':undefined}),T.tok(d.g.t));
    else if(span<40){const each=Math.ceil(30/slot);for(let k=P.last;k>=P.from;k-=each)put(xOf(k),W>600&&k===P.last?T.date(k):T.date(k,{month:undefined}))}
    else{let m='';const wide=slot*30.4,every=wide>=36?1:[2,3,4,6,12].find(n=>n*wide>=42)||12; // name fewer months when they are too narrow for a word
      for(let k=P.from;k<=P.last;k++){const a=T.date(k,{day:undefined}),mo=new Date(k*864e5).getUTCMonth();if(a===m)continue;
        if((m||new Date(k*864e5).getUTCDate()<18)&&mo%every===0&&(dated.year&&!mo||xOf(k-.5)*W+30<W))put(xOf(k-.5),dated.year&&!mo?T.date(k,{year:'numeric',day:undefined,month:every>1||wide<64?undefined:'short'}):a,null,'l');m=a}}
    // A round step that gives two to four marks down the side.
    if(span<8&&W<800)return;
    const H=tank[3]-tank[1],p10=10**Math.floor(Math.log10(top.t)),stepv=[.1,.2,.25,.5,1,2,2.5].map(q=>q*p10).find(s=>top.t/s<=4)||p10;
    for(let v=stepv;v<=top.t;v+=stepv){const s=T.el('span','deep',T.tok(v).replace(/(\.\d*?)0+(?=\D*$)/,'$1').replace(/\.(?=\D)/,''),rail);s.style.left=tank[0]+'px';s.style.top=tank[1]+v/top.t*DEEP*H+'px'}
  };

  // ---- finding and opening a day
  const spot=e=>{const b=canvas.getBoundingClientRect();return {x:(e.clientX-b.left-tank[0])/(tank[2]-tank[0]),y:(e.clientY-b.top-tank[1])/(tank[3]-tank[1]),px:e.clientX-b.left,py:e.clientY-b.top}};
  const dayAt=q=>{const W=tank[2]-tank[0],H=tank[3]-tank[1],slot=(1-2*PAD)/span,strip=q.y*H<8&&q.y*H>-54;if(!strip&&(!readable(q.x)||q.y<0))return -1;
    let best=-1,bd=1;days.forEach((d,i)=>{const a=Math.abs(d.x-q.x);if(a<bd&&a<Math.max(slot*(span<40||strip?.5:.5+1.35*d.depth/DEEP),7/W)&&(strip||q.y<d.depth+12/H)){bd=a;best=i}});return best};
  // The same rolling borders as bed() in the shader, noise and all.
  const fr=v=>v-Math.floor(v),hash=(x,y)=>{let a=fr(x*.1031),b=fr(y*.1031),c=a;const k=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);return fr((a+k+b+k)*(c+k))},ez=f=>f*f*f*(f*(f*6-15)+10);
  const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=ez(x-i),g=ez(y-j);return T.mix(T.mix(hash(i,j),hash(i+1,j),f),T.mix(hash(i,j+1),hash(i+1,j+1),f),g)};
  const hill=(x,f)=>.44*Math.sin(x*(5+f*1.3)+f*17+now*.10)+.27*Math.sin(x*(13+f*2.1)+f*7-now*.13)+.12*Math.sin(x*(31+f*3.7)+f*3+now*.21);
  const layerAt=q=>{const y=1-q.y,x=q.x;if(y<0||x<0||x>1)return null;const sl=.014*Math.sin(x*7+now*.12)+.007*Math.sin(x*17-now*.17)+wave[Math.round(x*(WN-1))*4+1],wisp=(noise(x*26+noise(x*9,y*30)*2.5,y*38-now*.03)-.5)*Math.min(.026,bedTop*.16);let lo=0;
    for(let i=0;i<layers.length;i++){const a=bedU[i*4+7],b=i<layers.length-1?bedU[i*4+11]:0;lo+=a;if(a>1e-4&&y<lo+sl*Math.min(1,lo*14)+hill(x,i+1)*Math.min(a,b)+wisp)return layers[i]}return null};
  const place=(text,px,py)=>{tip.hidden=false;tip.textContent=text;tip.style.transform=`translate(${clamp(px+14,8,w-tip.offsetWidth-8)}px,${Math.max(100,py-46)}px)`};
  const pin=i=>{mark.hidden=i===null;if(i===null)return;const d=days[i],W=tank[2]-tank[0],H=tank[3]-tank[1];mark.style.left=tank[0]+d.x*W+'px';mark.style.top=tank[1]-12+'px';mark.style.height=12+d.depth*H+'px'};
  const pick=i=>{sel=i;const g=days[i].g;pin(i);T.card({title:T.date(g.k,{weekday:'long',...dated}),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:T.sessionItems(g),
    prev:i?()=>pick(i-1):null,next:i<days.length-1?()=>pick(i+1):null,close(){sel=null;pin(null)}})};
  let press=null;
  const move=e=>{if(press&&e.pointerId!==press.id)return;if(press&&e.type==='pointermove'&&e.pointerType==='mouse'&&!e.buttons)lift(e);const q=spot(e);brush.tx=clamp(q.x,0,1);brush.ty=clamp(q.y,-.02,1);
    if(!brush.on){brush.on=true;brush.x=brush.tx;brush.y=clamp(brush.ty,0,1);brush.vx=brush.vy=0}
    if(q.y>0){idle=0;wokeStill=0}
    if(press){press.moved=Math.max(press.moved,Math.hypot(q.px-press.px,q.py-press.py));if(press.moved>8&&!frozen&&q.y>0)letGo();unpoint();return}
    if(e.pointerType==='touch')return;
    const i=dayAt(q),l=i<0?layerAt(q):null;canvas.style.cursor=i>=0||l&&l.s&&chosen<0?'pointer':pen;
    if(i>=0){const g=days[i].g;place(`${T.date(g.k,{weekday:'long',...dated})}: ${T.tok(g.t)}, ${T.usd(g.c)}`,q.px,q.py);if(sel===null)pin(i)}
    else{if(sel===null)pin(null);if(l)place(`${l.s?T.name(l.s.k):T.many(P.sessions.length-named.length,'other session')}: ${T.tok(l.t)}`,q.px,q.py);else tip.hidden=true}};
  const lift=e=>{if(press&&e.pointerId!==press.id)return;if(press&&press.moved<7&&e.type==='pointerup'){const q=spot(e),i=dayAt(q),l=layerAt(q);if(chosen<0||q.y<0){if(i>=0)pick(i);else if(l&&l.s)T.sessionCard(l.s);else{T.close();if(q.y>0&&q.y<1&&!frozen)poke(q)}}}
    press=null;brush.down=false;if(e.pointerType!=='mouse')brush.on=false};
  // A tap in open water sends a small ring outwards.
  const poke=q=>{for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.3;drags.add(q.x+Math.cos(a)*.03/asp,q.y+Math.sin(a)*.03,q.x+Math.cos(a)*.07/asp,q.y+Math.sin(a)*.07,.03,Math.cos(a)*.9,Math.sin(a)*.9,.8)}wake=0};
  canvas.addEventListener('pointerdown',e=>{if(e.button||press)return;const q=spot(e);canvas.setPointerCapture(e.pointerId);brush.on=false;move(e);press={px:q.px,py:q.py,moved:0,id:e.pointerId};brush.down=q.y>0&&q.y<1.02;if(chosen>=0&&brush.down&&show.mode==='hold')letGo()});
  canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
  canvas.addEventListener('pointerleave',()=>{if(!press){brush.on=false;tip.hidden=true;if(sel===null)pin(null)}});

  // ---- drawing
  layers.forEach((l,i)=>bedU.set([...l.ink.map(v=>v*(l.s?1:.85)),0],(i+1)*4));
  const draw=()=>{
    if(T.still||gl.isContextLost())return;const dpr=canvas.width/w;
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,waveT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WN,1,gl.RGBA,gl.FLOAT,wave);
    pass('view',null,{uD:dye.now,uS:small,uB:soft,uL:lamp,uW:waveT,uR:[w,h],uTank:tank,uDpr:dpr,uT:now,uBack:w<760?16:26,uBed:bedU,uPrint:print});
    const W=tank[2]-tank[0];
    for(const d of T.reduced?[]:drops){if(d.done)continue;const u=d.t-show.t;if(u>1.2)continue;const y=tank[1]-(260*u+.5*1700*u*u);if(y>-30)beads.add(tank[0]+d.x*W,y,d.r,0,...d.ink,1+Math.min(.35,(260+1700*(.9-u))*.00012))}
    for(const b of bits)beads.add(b.x,b.y,b.r,0,...b.ink,1);
    if(beads.n){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);set(X.bead,{uR:[w,h]});beads.draw();gl.disable(gl.BLEND)}
  };
  // Without motion: work out the hanging plumes behind the scenes, then show them as a still that can be stirred.
  let print=0,quiet=0,wokeStill=99;
  const settle=()=>{for(const f of [dye,vel])for(let i=0;i<2;i++){onto(f.next);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);f.swap()}pour(true);veil(1,0);quiet=1};

  // If the browser drops the graphics context, rebuild the world once it is given back.
  let gone=false;canvas.addEventListener('webglcontextlost',e=>e.preventDefault());canvas.addEventListener('webglcontextrestored',()=>{if(!gone)dispatchEvent(new Event('hashchange'))});

  return {
    size(W,H){w=W;h=H;const phone=w<760,m=phone?14:Math.max(24,w*.026);
      num.textContent=T.tok(P.tokens);sub.textContent=story;said=''; // measure with the longest wording, which a pour in progress may have replaced
      const ys=Math.round(head.offsetTop+head.offsetHeight+(span<8?64:44)),yf=Math.round(h-tools.offsetHeight-18-(phone?20:26));tank=[m,ys,w-m,Math.max(ys+120,yf)];asp=(tank[2]-tank[0])/(tank[3]-tank[1]);
      const dpr=Math.min(devicePixelRatio,2)*T.q,cw=Math.round(w*dpr),ch=Math.round(h*dpr);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;canvas.style.width=w+'px';canvas.style.height=h+'px'}
      fields();hang();gl.bindTexture(gl.TEXTURE_2D,waveT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WN,1,gl.RGBA,gl.FLOAT,wave);rail.style.setProperty('--y',ys+'px');labels();if(sel!==null)pin(sel);
      if(!strands.length){layers.forEach((l,i)=>{bedU[i*4+7]=l.t/P.tokens*BEDH});bedTop=BEDH;if(T.reduced)settle();else{pour(true);veil(1,0);look()}}draw()},
    frame(dt){
      if(gl.isContextLost())return;
      if(quiet){for(let i=0;i<8&&quiet;i++){step(1/60);if(show.mode==='hold'&&show.t>.4)quiet=0}if(quiet)return}
      else if(T.reduced){wokeStill+=dt;if(!frozen&&wokeStill<4)step(dt)}
      else if(!frozen&&dt>0)step(dt);
      print+=((frozen?1:0)-print)*(T.reduced?1:Math.min(1,dt*5));if(print<.004)print=0;rail.classList.toggle('loose',show.mode==='free');say();draw()},
    key(e,down){if(!down||e.ctrlKey||e.metaKey)return;const s={ArrowLeft:-1,ArrowRight:1}[e.key];
      if(s){e.preventDefault();pick(sel===null?(s>0?0:days.length-1):clamp(sel+s,0,days.length-1))}
      else if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();frozen=!frozen;hold()}
      else if(e.key==='p'||e.key==='P')again();
      else if(potb[+e.key-1])potb[+e.key-1].click()},
    destroy(){gone=true;el.classList.remove('ink','held');gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.width=canvas.height=1}};
}});
}
