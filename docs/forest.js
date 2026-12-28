// Forest: one tree for every session. Height follows the cube root of its tokens, so eight times the tokens is twice the height.
// The date runs from the first day to the last; growth, leaves, snow and light are all worked out from that one number.
{
const TAU=Math.PI*2,{sin,cos,PI,sqrt,abs,min,max,floor,exp,pow,cbrt,hypot}=Math;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const seeded=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const V3=THREE.Vector3,TOP=60;                                  // the biggest tree of any period stands 60 m tall
// The seasons are written down for one plain year of 365 days. seasonOf turns any real day into its place in that year.
const YEAR=365,dayNo=(m,d)=>Date.UTC(2026,m-1,d)/864e5,utc=(y,m,d)=>Date.UTC(y,m-1,d)/864e5,yearOf=d=>new Date(floor(d)*864e5).getUTCFullYear();
const seasonOf=d=>{const y=yearOf(d),q=d-utc(y,1,1),leap=utc(y+1,1,1)-utc(y,1,1)>YEAR;return dayNo(1,1)+(!leap||q<58?q:q<60?58+(q-58)/2:q-1)};

/* ----------------------------------------------------------------- land */
// The valley runs away from the opening camera. Water is at height 0. The grid is finer in the middle, where people walk.
const GRID=257,REACH=430,WARP=1.75;
const LAKE={x:-22,z:14,a:46,b:25},HERO=[23,-40],CABIN={x:58,z:-14,ry:-.62},BRIDGE={x:47,z:55};
const STREAM=[[[-34,-6,0],[-42,-36,.5],[-68,-66,1.2],[-62,-108,2.4],[-94,-150,4.5],[-88,-210,9],[-128,-300,20],[-150,-420,34]],
  [[14,22,0],[36,34,-.15],[47,55,-.35],[36,84,-.6],[46,120,-1],[84,175,-2],[92,260,-4],[120,430,-9]]];
const PATH=[[30,128],[38,100],[60,72],[56,58],[47,55],[37,50],[40,18],[50,0],[50,-8],[40,-22],[30,-30],[4,-56],[-20,-92],[-10,-140],[10,-210]];
const spline=(pts,step)=>{const o=[],n=pts.length,at=i=>pts[clamp(i,0,n-1)];for(let i=0;i<n-1;i++){const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2),m=Math.ceil(hypot(c[0]-b[0],c[1]-b[1])/step);
  for(let k=0;k<m;k++){const t=k/m;o.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}o.push(pts[n-1]);return o};
const hash=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const noise=(x,y)=>{const i=floor(x),j=floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=hash(i,j),b=hash(i+1,j),c=hash(i,j+1),d=hash(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1)*.28+noise(x*4.3,y*4.3+3)*.17;
const lakeAt=(x,z)=>{const u=(x-LAKE.x)/LAKE.a,v=(z-LAKE.z)/LAKE.b;return sqrt(u*u+v*v)*(1+.22*(fbm(x*.045+3,z*.045)-.5))};
const half=new Float32Array(1),bits=new Uint32Array(half.buffer);
const toHalf=v=>{half[0]=v;const b=bits[0],s=b>>>16&0x8000,e=(b>>>23&255)-112;return e<=0?s:e>30?s|0x7bff:s|e<<10|b>>>13&1023};
let land=null;                                                   // the same valley for every period
const makeLand=()=>{
  if(land)return land;
  const N=GRID,h=new Float32Array(N*N),info=new Float32Array(N*N*3),axis=new Float32Array(N);
  for(let i=0;i<N;i++){const u=i/(N-1)*2-1;axis[i]=Math.sign(u)*pow(abs(u),WARP)*REACH}
  const water=STREAM.map(s=>spline(s,2.5)),path=spline(PATH,2);
  const near=(pts,x,z,o)=>{let b=1e9,k=0;for(let i=0;i<pts.length;i++){const dx=pts[i][0]-x,dz=pts[i][1]-z,d=dx*dx+dz*dz;if(d<b){b=d;k=i}}o[0]=sqrt(b);o[1]=pts[k][2]||0;return o};
  const a=[0,0],b=[0,0];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=axis[i],z=axis[j],q=j*N+i;
    const bend=x-26*sin(z*.011)-6,side=smooth(66,330,abs(bend)),end=smooth(-170,-420,z);
    let y=1.5+(fbm(x*.022,z*.022)-.45)*3.4+pow(side,1.25)*(74+34*fbm(x*.012+9,z*.012))+end*30*fbm(x*.01,z*.014)+smooth(20,90,abs(bend))*2.2;
    y+=5*exp(-((x-HERO[0])**2+(z-HERO[1])**2)/520)+1.6*exp(-((x+10)**2+(z-96)**2)/900);
    y=T.mix(y,1.9,smooth(13,7,hypot(x-CABIN.x,z-CABIN.z)));
    const e=lakeAt(x,z);y=T.mix(y,T.mix(.5,-3.4,smooth(1.02,.55,e)),smooth(1.42,1.0,e));
    near(water[0],x,z,a);near(water[1],x,z,b);const s=a[0]<b[0]?a:b,wide=2.1+noise(x*.1,z*.1)*1.1;
    if(e>1)y=T.mix(y,s[1]-.85+min(1.5,pow(s[0]/wide,2)*.62),smooth(13,wide,s[0]));
    near(path,x,z,b);const road=smooth(2.1,1.0,b[0]+noise(x*.6,z*.6)*.7)*(s[0]>3.2?1:0)*(e>1.1?1:0);
    h[q]=y;info[q*3]=road;info[q*3+1]=max(smooth(1.5,1.02,e),smooth(7,2.4,s[0]));info[q*3+2]=fbm(x*.03+40,z*.03)}
  const cell=v=>(Math.sign(v)*pow(min(1,abs(v)/REACH),1/WARP)+1)/2*(N-1);
  const read=(arr,st,of,x,z)=>{const fx=cell(x),fz=cell(z),i=min(N-2,floor(fx)),j=min(N-2,floor(fz)),u=(x-axis[i])/(axis[i+1]-axis[i]),v=(z-axis[j])/(axis[j+1]-axis[j]),g=(a,b)=>arr[(b*N+a)*st+of];
    return g(i,j)*(1-u)*(1-v)+g(i+1,j)*u*(1-v)+g(i,j+1)*(1-u)*v+g(i+1,j+1)*u*v};
  const px=new Uint16Array(N*N*4);for(let q=0;q<N*N;q++){px[q*4]=toHalf(h[q]);px[q*4+1]=toHalf(info[q*3]);px[q*4+2]=toHalf(info[q*3+1]);px[q*4+3]=toHalf(info[q*3+2])}
  return land={h,info,axis,px,water,path,at:(x,z)=>read(h,1,0,x,z),road:(x,z)=>read(info,3,0,x,z),wet:(x,z)=>read(info,3,1,x,z)};
};

/* -------------------------------------------------------------- painting */
// A tiling noise picture, the leaf brushes and the clouds are painted once and kept.
let paints=null;
const makePaints=()=>{
  if(paints)return paints;
  const N=256,data=new Uint8Array(N*N*4);
  for(let c=0;c<4;c++){const f=new Float32Array(N*N);let lo=9,hi=-9;
    for(let o=0,q=c===3?16:4,a=1;o<4;o++,q*=2,a*=.52){const g=new Float32Array(q*q);for(let i=0;i<q*q;i++)g[i]=hash(i+c*911,o*77+5);
      for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x*q/N,v=y*q/N,i=floor(u),j=floor(v);let s=u-i,t=v-j;s=s*s*(3-2*s);t=t*t*(3-2*t);const i1=(i+1)%q,j1=(j+1)%q;f[y*N+x]+=a*((g[j*q+i]*(1-s)+g[j*q+i1]*s)*(1-t)+(g[j1*q+i]*(1-s)+g[j1*q+i1]*s)*t)}}
    for(const v of f){lo=min(lo,v);hi=max(hi,v)}for(let i=0;i<N*N;i++)data[i*4+c]=(f[i]-lo)/(hi-lo)*255}
  // Leaf brushes: eight tiles. Red is how light each dab is, green a random value for its hue, alpha its shape.
  const S=256,cv=document.createElement('canvas');cv.width=S*4;cv.height=S*2;const x=cv.getContext('2d',{willReadFrequently:true}),r=seeded(5);x.lineCap='round';
  const ink=(l,a=1)=>`rgba(${l*255|0},${r()*255|0},128,${a})`;
  const dab=(px,py,len,wid,ang,l)=>{x.save();x.translate(px,py);x.rotate(ang);x.fillStyle=ink(l);x.beginPath();x.moveTo(0,-len*.55);x.quadraticCurveTo(wid,-len*.1,0,len*.5);x.quadraticCurveTo(-wid,-len*.1,0,-len*.55);x.fill();x.restore()};
  const tile=(n,f)=>{x.save();x.translate(n%4*S,floor(n/4)*S);x.beginPath();x.rect(2,2,S-4,S-4);x.clip();f();x.restore()};
  for(const [n,count,sz] of [[0,150,34],[1,105,40]])tile(n,()=>{for(let i=0;i<count;i++){const k=i/count,a=r()*TAU,d=sqrt(r())*(96-k*14),px=128+cos(a)*d,py=130+sin(a)*d*.92;dab(px,py,sz*(.8+r()*.6),sz*(.36+r()*.2),a+PI/2+(r()-.5)*1.7,.18+.5*k+.32*(1-py/256)*(.5+r()*.8))}});
  tile(2,()=>{for(let s=0;s<13;s++){const sx=30+r()*196,top=14+r()*70,len=110+r()*110;for(let i=0;i<17;i++){const k=i/17;dab(sx+sin(k*4+s)*9+(r()-.5)*20,top+k*len,17+r()*9,8+r()*3,(r()-.5)*1.6,.3+r()*.55-k*.12)}}});
  const twig=(px,py,a,len,w,d)=>{const ex=px+cos(a)*len,ey=py+sin(a)*len;x.strokeStyle=ink(.45+r()*.2);x.lineWidth=w;x.beginPath();x.moveTo(px,py);x.quadraticCurveTo((px+ex)/2+(r()-.5)*len*.2,(py+ey)/2+(r()-.5)*len*.2,ex,ey);x.stroke();
    if(d)for(let i=0,n=d>2?4:3;i<n;i++){const k=.35+.65*(i+1)/n;twig(px+(ex-px)*k,py+(ey-py)*k,a+(i%2?1:-1)*(.3+r()*.5),len*(.5+r()*.22),w*.66,d-1)}};
  tile(3,()=>{for(let i=0;i<3;i++)twig(128+(i-1)*10,250,-PI/2+(i-1)*.42,92,4.6,4)});
  tile(4,()=>{ // a spruce bough: root at the bottom, tip at the top, fingers hanging off both sides
    const need=(ax,ay,a,l,li)=>{x.strokeStyle=ink(li);x.lineWidth=2.6+r()*1.4;x.beginPath();x.moveTo(ax,ay);x.lineTo(ax+cos(a)*l,ay+sin(a)*l);x.stroke()};
    for(let side=-1;side<2;side+=2)for(let i=0;i<15;i++){const k=i/15,y0=246-k*214,l=(104-k*78)*(.8+r()*.3),a=-PI/2+side*(1.12-.3*k);for(let j=0;j<l/3.4;j++){const t=j/(l/3.4),px=128+cos(a)*l*t,py=y0+sin(a)*l*t+t*t*16;for(let q=0;q<2;q++)need(px,py,a+(q?1:-1)*(.55+r()*.35),13+r()*8,.2+.42*t+r()*.3)}}
    for(let j=0;j<70;j++)need(128+(r()-.5)*8,246-j*3.3,-PI/2+(r()-.5)*1.5,16,.4+r()*.4)});
  tile(5,()=>{for(let c=0;c<15;c++){const px=60+r()*136,py=66+r()*126;for(let i=0;i<34;i++){const a=-PI/2+(r()-.5)*4.2,l=26+r()*22;x.strokeStyle=ink(.2+c/15*.4+r()*.36);x.lineWidth=2.8;x.beginPath();x.moveTo(px,py);x.lineTo(px+cos(a)*l,py+sin(a)*l);x.stroke()}}});
  tile(6,()=>{x.fillStyle='rgba(200,128,128,1)';dab(128,128,190,120,0,.8);dab(128,150,150,60,.0,.95)});
  tile(7,()=>{for(let i=0;i<60;i++)dab(128+(r()-.5)*170,128+(r()-.5)*170,30,14,r()*6,.3+r()*.6)});
  const im=x.getImageData(0,0,S*4,S*2);for(let i=0;i<im.data.length;i+=4)if(im.data[i+3]<8){im.data[i]=120;im.data[i+1]=128;im.data[i+3]=0}
  // Clouds: heaps of balls, kept as a height map so one light can model the whole heap, with edges frayed by noise.
  const W=1536,H=576,Z=new Float32Array(W*H).fill(-1e3),E=new Float32Array(W*H),F=new Float32Array(W*H),nx=(x,y,c)=>data[(((y&255)<<8)+(x&255))*4+c]/255-.5;
  const heap=(cx,base,w,h,n)=>{
    for(let i=0;i<n;i++){const u=(r()+r()+r())/1.5-1,top=h*pow(max(0,1-u*u*1.05),.75)*(.55+.62*noise(u*2.6+cx*.13,2)),k=pow(r(),.62),rr=(h*(.24-.13*k)+3)*(.45+pow(r(),1.6)*1.15),px=cx+u*w/2,py=base-max(0,top*k-rr*.5),pz=(1-k)*h*.55*(.4+.6*r())-abs(u)*h*.3;
      for(let y=max(0,floor(py-rr-14));y<min(H,py+rr+14);y++)for(let x=floor(px-rr-14);x<px+rr+14;x++){const gx=(x%W+W)%W,q=y*W+gx,wx=nx(gx>>1,y>>1,0)*22+nx(gx*2,y*2,3)*7,wy=nx(gx>>1,y>>1,1)*20+nx(gx*2+90,y*2,3)*7,dx=(x+wx-px)/rr,dy=(y+wy-py)/rr,d=dx*dx+dy*dy;if(d>=1)continue;const foot=1-smooth(base-h*.16,base+h*.05,y+nx(gx>>1,y,1)*h*.16);if(foot<=0)continue;const z=pz+sqrt(1-d)*rr*.9;if(z>Z[q])Z[q]=z;const e=(1-sqrt(d))*foot;if(e>E[q])E[q]=e;F[q]=max(F[q],clamp((base-y)/h))}}};
  for(let i=0;i<17;i++)heap(i*W/17+r()*46,H-20-r()*22,110+r()*110,22+r()*30,46);
  for(const [px,b,w,h] of [[742,520,330,190],[1050,505,300,140],[500,492,260,110],[190,510,400,210],[1330,508,380,180]])heap(px,b,w,h,300);
  for(const [px,b,w,h] of [[880,330,230,52],[610,280,170,34],[330,320,220,48],[60,250,190,40],[1180,290,240,54],[1420,350,200,40]])heap(px,b,w,h,110);
  const cloud=new Uint8Array(W*H*4),zAt=(x,y)=>max(-60,Z[clamp(y,0,H-1)*W+(x+W)%W]);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const q=y*W+x,o=((H-1-y)*W+x)*4;let l=.5;if(E[q]>0){let gx=0,gy=0;for(const s of [2,6]){gx+=clamp(zAt(x+s,y)-zAt(x-s,y),-3*s,3*s)/(2*s);gy+=clamp(zAt(x,y+s)-zAt(x,y-s),-3*s,3*s)/(2*s)}gx/=2;gy/=2;const n=1/sqrt(gx*gx+gy*gy+1);l=clamp(.20+.40*(-gx*-.42*-1+gy*.74+.52)*n+.36*F[q]+nx(x,y,2)*.14)}cloud[o]=l*255;cloud[o+1]=cloud[o+2]=128;cloud[o+3]=smooth(.0,.16+.22*(nx(x,y,3)+.5),E[q])*255}
  return paints={noise:data,leaf:new Uint8Array(im.data.buffer),leafW:S*4,leafH:S*2,cloud,cloudW:W,cloudH:H};
};

/* --------------------------------------------------------------- shaders */
const COMMON=`
uniform vec3 uSun,uSunC,uAmb,uBounce,uTop,uMid,uHor,uGlow;uniform float uFogD,uMist,uSnow,uTime,uClip,uNight,uGust;
uniform sampler2D uNoise,uLand,uShadow,uSplat;uniform mat4 uShadowM;
const float REACH=${REACH}.;
vec4 nz(vec2 p){return texture2D(uNoise,p);}
vec2 landUv(vec2 p){vec2 q=sign(p)*pow(min(vec2(1.),abs(p)/REACH),vec2(${(1/WARP).toFixed(5)}));return (q*.5+.5)*${((GRID-1)/GRID).toFixed(6)}+${(.5/GRID).toFixed(6)};}
vec4 landAt(vec2 p){return texture2D(uLand,landUv(p));}
// One wind for everything: broad gusts that travel across the valley.
float gust(vec2 p){vec2 q=p*.0072-vec2(.052,.021)*uTime;return smoothstep(.36,.80,nz(q).r*.62+nz(q*2.7+.3).g*.38)*uGust;}
float shade1(vec3 w){vec3 s=(uShadowM*vec4(w,1.)).xyz;if(s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>.999)return 1.;return step(s.z-.0012,texture2D(uShadow,s.xy).r);}
float shadeN(vec3 w){vec3 s=(uShadowM*vec4(w,1.)).xyz;if(s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>.999)return 1.;float r=0.;vec2 e=vec2(1./2048.);
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)r+=step(s.z-.0014,texture2D(uShadow,s.xy+vec2(float(i),float(j))*e*1.25).r);
  float k=max(abs(s.x-.5),abs(s.y-.5));return mix(r/9.,1.,smoothstep(.42,.49,k));}
vec3 airGlow(vec3 d,float q){float s=max(dot(d,uSun),0.);vec3 c=mix(uHor,uMid,smoothstep(.0,.30,d.y));c=mix(c,uTop,smoothstep(.14,.85,d.y));float g=max(uGlow.r,uGlow.b)+1e-4;return mix(c,uGlow/g*(.86+.5*pow(s,40.)),min(.92,g*q*(pow(s,4.)*.42+pow(s,18.)*.62)));}
vec3 airCol(vec3 d){return airGlow(d,1.);}
// Aerial haze plus a layer of mist that lies on the valley floor.
vec4 hazeK(vec3 w){vec3 v=w-cameraPosition;float l=length(v);vec3 d=v/l;float f=1.-exp(-pow(l*uFogD*.78,1.35));
  float a=cameraPosition.y/11.,b=w.y/11.,k=abs(a-b)<.02?exp(-max(a,0.)):(exp(-max(b,0.))-exp(-max(a,0.)))/(a-b);
  float m=1.-exp(-max(k,0.)*l*uMist*.0052);vec3 c=airGlow(normalize(vec3(d.x,abs(d.y)*.25+.015,d.z)),.62);
  return vec4(c,1.-(1.-f)*(1.-m));}
vec3 haze(vec3 c,vec3 w){vec4 h=hazeK(w);return mix(c,h.rgb,h.a);}
vec4 store(vec3 c){return vec4(sqrt(clamp(c*.5,0.,1.)),1.);}
float snowOn(vec2 p){float n=nz(p*.021).r*.55+nz(p*.09).g*.45;return smoothstep(n-.10,n+.16,uSnow*1.32-.02);}
`;
// The ground's own colour, shared by the terrain and by every blade standing on it.
const GROUND=`
uniform vec3 uGrassA,uGrassB,uGrassC,uDirt;uniform float uLitter;
vec3 ground(vec2 p,vec4 L,out float lit){vec4 n=nz(p*.011),m=nz(p*.047+.37);
  vec3 c=mix(uGrassA,uGrassB,smoothstep(.30,.72,n.r*.6+m.g*.4));c=mix(c,uGrassC,smoothstep(.52,.80,n.b*.65+m.r*.35)*.75);
  c*=.86+.28*m.a;
  vec4 s=texture2D(uSplat,p/440.+.5);lit=s.a;
  c=mix(c,s.rgb*(.7+.6*m.b),clamp(s.a*uLitter*(.55+m.a),0.,.92));
  float far=smoothstep(120.,230.,length(p-vec2(0.,-20.)));vec3 wood=mix(uGrassA*.42,uGrassA*.42+vec3(.10,.035,.0)*uLitter,m.r);c=mix(c,wood,far*smoothstep(.46,.60,n.g*.6+m.b*.4)*.8);
  c=mix(c,uDirt*(.8+.5*m.a),L.g*.92);c=mix(c,uDirt*vec3(.62,.60,.55),L.b*smoothstep(.75,.15,L.r)*.85);
  return c;}
`;
const TREE=`
uniform sampler2D uTree;uniform vec2 uTreeN;
vec4 tree(float id,float row){float l=floor((id+.5)/uTreeN.x);return texture2D(uTree,vec2((id-l*uTreeN.x+.5)/uTreeN.x,(row*uTreeN.y+l+.5)/(4.*uTreeN.y)));}
vec3 bend(vec3 p,vec4 a,float sway){float g=.35+gust(a.xz+p.xz*a.w),y=max(p.y,0.);return vec3(.93,-.12*y,.36)*y*sqrt(y)*a.w*sway*(g+.25*sin(uTime*1.3+a.x+y*2.)*(.4+g));}
`;
// Leaves: every card belongs to a tree. Its numbers (height now, leaves left, autumn, glow) come from a small texture.
const LEAF_V=`${COMMON}${TREE}
attribute vec4 aP,aN,aX;attribute vec2 aT;
varying vec2 vUv;varying float vK,vSnow,vTwig,vHue;varying vec3 vLit,vDark,vWhite,vFogC;varying float vFog,vTile;
uniform vec3 uSummer[6];
void main(){
  vec4 a=tree(aT.x,0.),b=tree(aT.x,1.),c=tree(aT.x,2.),e=tree(aT.x,3.);
  float r1=aX.w*.5+.5,r2=fract(r1*17.31),r3=fract(r1*53.7),ever=step(1.5,c.w),kind=floor(aT.y+.5);
  float born=smoothstep(r3-.12,r3,.30+b.x*.95),on=max(ever,smoothstep(r2-.07,r2+.05,b.y*1.12-.06)),bare=1.-step(.03,on);
  float size=aP.w*a.w*born*(1.+.5*(1.-b.x))*(bare>.5?step(r1,.50)*1.4:on);
  vec3 p=aP.xyz;p.xz*=e.x;
  vec3 w=a.xyz+p*a.w+bend(p,a,e.y);
  #ifdef DEPTH
  vec3 V=uSun;
  #else
  vec3 V=normalize(cameraPosition-w);
  #endif
  vec3 ax=normalize(ever>.5&&kind<4.5||bare>.5?aX.xyz+vec3(0.,.001,0.):aX.xyz*.4+vec3(0.,1.,0.)),flat_=ax-V*dot(ax,V);float fl=length(flat_);flat_=fl>.05?flat_/fl:normalize(vec3(-V.z,.3,V.x));
  float needle=ever*step(kind,4.5);vec3 up=mix(flat_,ax,needle*.8),rt=normalize(cross(up,V)+vec3(1e-4));
  float roll=(sin(uTime*(1.7+r2)+r1*40.)*.10*(.4+gust(w.xz))+(r3-.5)*1.1*(1.-needle)*(1.-bare));vec2 q=vec2(position.x,position.y-(needle>.5||bare>.5?.08:.42));q=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*q;
  vec3 pos=w+(rt*q.x+up*q.y)*size;
  float tile=bare>.5?3.:kind==0.?(r2>.5?0.:1.):kind;
  vUv=(vec2((position.x+.5)*.93+.035,.965-position.y*.93)+vec2(mod(tile,4.),floor(tile/4.)))*vec2(.25,.5);
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);if(size<.004)gl_Position=vec4(2.,2.,2.,1.);
  vTwig=bare;vTile=tile;vHue=r2;
  #ifndef DEPTH
  vec3 N=normalize(aN.xyz);float ao=aN.w*.5+.5;
  float turn=smoothstep(r3*.55,r3*.55+.42,b.z);
  float k6=c.w+2.;vec3 sum=k6>4.5?uSummer[5]:k6>3.5?uSummer[4]:k6>2.5?uSummer[3]:k6>1.5?uSummer[2]:k6>.5?uSummer[1]:uSummer[0];sum*=.72+.30*r2+.8*fract(e.z);
  vec3 alb=mix(sum,mix(c.rgb,c.rgb*vec3(1.12,1.35,.9)+vec3(.05,.05,0.),r1*.55),turn*(1.-ever));alb=mix(alb,vec3(.15,.115,.11)*(.75+.5*r2),bare);
  float sh=mix(1.,shade1(w+uSun*max(1.6,aP.w*a.w*1.1)+N*.6),.82);
  float nl=dot(N,uSun),d=clamp(nl*.62+.38,0.,1.);d=d*d*sh;
  float thru=pow(max(dot(-V,uSun),0.),3.)*sh*(.35+.65*ao);
  vec3 sky=mix(uBounce,uAmb,N.y*.5+.5);
  vLit=alb*(sky*(.45+.75*ao)+uSunC*(d*1.15+.12*sh))+alb*alb*uSunC*thru*(1.6-1.0*ever)*(1.-bare)*2.2;
  vDark=alb*(sky*(.28+.42*ao)*vec3(.72,.92,1.12)+uSunC*d*.22);
  vK=d*1.05+ao*.30+thru*.35;
  vWhite=vec3(.86,.91,.98)*(sky*(.75+.45*ao)+uSunC*(clamp(nl*.7+.3,0.,1.)*sh)*.92);
  vSnow=e.w*(ever>.5?clamp(N.y*.42+.52+.22*ao,0.,1.):.62+.28*N.y);
  float gl=b.w;vLit=vLit*(1.+gl*.5)+vec3(1.,.60,.20)*gl*(.2+.8*ao)*.30;vDark=vDark*(1.+gl*.6)+vec3(.75,.34,.08)*gl*.12;
  vec4 hz=hazeK(w);vFogC=hz.rgb;vFog=hz.a;
  #endif
}`;
const LEAF_F=`${COMMON}
uniform sampler2D uLeaf;varying vec2 vUv;varying float vK,vSnow,vTwig,vHue;varying vec3 vLit,vDark,vWhite,vFogC;varying float vFog,vTile;
void main(){vec4 t=texture2D(uLeaf,vUv);vec2 dx=dFdx(vUv)*vec2(1024.,512.),dy=dFdy(vUv)*vec2(1024.,512.);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
  float al=t.a*(1.+mip*(vTwig>.5?.16:.28));
  #ifdef SOFT
  al=vTwig>.5?al*.95:clamp((al-.42)/max(fwidth(al),.02)+.5,0.,1.);if(al<.06)discard;
  #else
  if(al<.42)discard;
  #endif
  #ifdef DEPTH
  gl_FragColor=vec4(1.);
  #else
  float k=smoothstep(.10,1.05,vK+(t.r-.5)*1.05);vec3 c=mix(vDark,vLit,k);c*=vec3(1.)+(t.g-.5)*vec3(.34,.10,-.22);
  float s=smoothstep(.44,.74,vSnow*1.22-(1.-t.r)*.78+(t.g-.5)*.3);c=mix(c,vWhite*(.70+.36*t.r),s*(vTwig>.5?.85:1.));
  gl_FragColor=vec4(store(mix(c,vFogC,vFog)).rgb,al);
  #endif
}`;
const WOOD_V=`${COMMON}${TREE}
attribute vec4 aW;varying vec3 vN,vW;varying vec4 vI;varying vec3 vB;
void main(){vec4 a=tree(aW.x,0.),b=tree(aW.x,1.),e=tree(aW.x,3.);vec3 p=position;p.xz*=e.x;vec3 w=a.xyz+p*a.w+bend(p,a,e.y);
  vN=normal;vW=w;vI=vec4(aW.yzw,e.w);vB=vec3(e.z,b.w,a.w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(a.w<.02)gl_Position=vec4(2.,2.,2.,1.);}`;
const WOOD_F=`${COMMON}
varying vec3 vN,vW;varying vec4 vI;varying vec3 vB;uniform vec3 uBark[6];
void main(){
  #ifdef DEPTH
  gl_FragColor=vec4(1.);
  #else
  if(uClip>.5&&vW.y<0.)discard;
  float k=vB.x;vec2 q=vec2(vI.y,vI.z*vB.z);vec3 N=normalize(vN);
  vec3 base=k<.5?uBark[0]:k<1.5?uBark[1]:k<2.5?uBark[2]:k<3.5?uBark[3]:k<4.5?uBark[4]:uBark[5];
  float r=nz(vec2(q.x*2.,q.y*.10)).a*.6+nz(vec2(q.x*4.,q.y*.26)).b*.4;vec3 c=base*(.55+.9*r);
  if(k>1.5&&k<2.5){float m=smoothstep(.60,.70,nz(vec2(q.x*.7,q.y*.55)).a)*step(vI.x,.35);c=mix(base*(.85+.2*r),vec3(.05,.045,.04),m);c=mix(c,vec3(.12,.09,.08),smoothstep(.25,.6,vI.x));}
  if(k>3.5&&k<4.5)c=mix(c,vec3(.52,.20,.075)*(.6+.8*r),smoothstep(.22,.55,q.y/max(vB.z,.1)));
  c=mix(c,vec3(.10,.15,.035),smoothstep(.5,.75,nz(q*vec2(1.,.12)+.2).r)*smoothstep(.09,.0,q.y/max(vB.z,.1))*.55*step(k,1.5));
  float sh=shadeN(vW+N*.12),d=max(dot(N,uSun),0.)*sh;vec3 sky=mix(uBounce,uAmb,N.y*.5+.5);
  vec3 o=c*(sky*.85+uSunC*d*1.1)+c*uSunC*pow(max(0.,1.-abs(dot(N,normalize(cameraPosition-vW)))),3.)*max(0.,dot(normalize(vW-cameraPosition),uSun))*.5*sh;
  float s=smoothstep(.18,.52,N.y+dot(N.xz,vec2(-.5,.3))*.35+(r-.5)*.7)*smoothstep(.15,.6,vI.w);o=mix(o,vec3(.86,.91,.98)*(uAmb*1.05+uSunC*(.25*sh+d*.75)),s*.95);
  o+=vec3(1.,.55,.18)*vB.y*.42*(.5+r);
  gl_FragColor=store(haze(o,vW));
  #endif
}`;
const LAND_V=`${COMMON}varying vec3 vW,vN;varying vec4 vL;
void main(){vL=landAt(position.xz);vec3 p=position;p.y+=uSnow*.32*smoothstep(-.4,.5,p.y);vW=p;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const LAND_F=`${COMMON}${GROUND}varying vec3 vW,vN;varying vec4 vL;
uniform vec4 uRing;uniform sampler2D uRings;
void main(){if(uClip>.5&&vW.y<-.05)discard;vec3 N=normalize(vN);float can;vec4 L=vL;vec3 c=ground(vW.xz,L,can);
  vec4 b=nz(vW.xz*vec2(.23,.16)),b2=nz(vW.xz*.55);float dist=length(vW-cameraPosition);
  float close=smoothstep(170.,45.,dist);c*=mix(1.,.70+.6*b.a,.8*close)*(1.+(nz(vW.xz*.019+.2).a-.5)*.5*(1.-close));
  float g=gust(vW.xz);float stripe=smoothstep(.25,.95,g)*(1.-L.g)*(1.-uSnow);
  float sh=shadeN(vW+N*.10),sn=snowOn(vW.xz)*smoothstep(-.05,.18,vW.y);
  sn*=1.-.55*smoothstep(.55,.95,can)*(1.-uSnow*.8);sn=mix(sn,sn*.72,L.g*(1.-uSnow*.4));
  // Far hillsides carry painted woods, which snow never quite covers.
  {float far=smoothstep(135.,235.,length(vW.xz-vec2(0.,-20.)));vec4 w=nz(vW.xz*.0065+.13),x=nz(vW.xz*vec2(.019,.023)+.4);float m=far*smoothstep(.50,.58,w.g*.62+w.b*.38+(x.a-.5)*.16);float sp=smoothstep(.30,.75,x.a*.55+x.r*.45);c=mix(c,mix(vec3(.045,.085,.095),c*vec3(.45,.42,.35),1.-uSnow),m*.85*mix(1.,sp,uSnow));sn*=1.-m*sp*.50;}
  vec3 bump=normalize(N+vec3(b.r-.5,0.,b.g-.5)*.55*(1.-sn*.62)*(.25+.75*close));
  float d=max(dot(bump,uSun),0.)*sh,ao=1.-can*.46;vec3 sky=uAmb*(.72+.28*N.y);
  // Low sun rakes across grass, so give blades more light than a flat floor would get.
  vec3 o=c*(sky*ao+uSunC*(d+.20*sh)*1.02)+c*uSunC*stripe*.34*sh+c*uAmb*stripe*.18;
  float v=max(dot(normalize(vW-cameraPosition),uSun),0.);o+=c*uSunC*pow(v,4.)*.55*sh*(1.-sn);
  vec3 white=vec3(.84,.90,.985)*(uAmb*(.98*ao+.06)+uSunC*(d*1.0+.05*sh));float sp=step(.985,nz(vW.xz*1.7).a*.5+nz(vW.zx*2.3+.1).a*.5+.12)*smoothstep(26.,4.,dist);white+=uSunC*sp*sh*.8;
  o=mix(o,white,sn);
  if(uRing.w>0.){float r=length(vW.xz-uRing.xy)/uRing.z;if(r<1.){vec4 t=texture2D(uRings,vec2(r,.5));float w=smoothstep(uRing.w*1.15,uRing.w*1.15-.12,r);w*=smoothstep(1.,.96,r)*smoothstep(.02,.10,r);o=mix(o,vec3(1.55,.72,.14),t.r*.86*w)+vec3(1.,.55,.16)*.09*w;}}
  gl_FragColor=store(haze(o,vW));}`;
// Grass: blades wrap around the camera, so the same few thousand always stand where someone is looking.
const GRASS_V=`${COMMON}${GROUND}
attribute vec4 aG;attribute vec3 aB;uniform vec2 uMid2;uniform float uSpan,uTall,uWide,uHole;varying vec3 vC;
void main(){vec2 p=(fract(aG.xy-uMid2/uSpan)-.5)*uSpan+uMid2;vec4 L=landAt(p);float can;vec3 col=ground(p,L,can);
  float edge=length(p-uMid2)/uSpan*2.,tall=(.45+.95*L.a)*(.6+.8*aG.z);
  float ok=smoothstep(1.,.82,edge)*smoothstep(.02,.25,L.r+smoothstep(.35,.9,L.b)*.18)*(1.-smoothstep(.15,.5,L.g))*(1.-smoothstep(130.,190.,length(p)))*smoothstep(uHole*.5,uHole,length(vec3(p.x,L.r+1.7,p.y)-cameraPosition));
  float reed=smoothstep(.62,.9,L.b)*smoothstep(1.,.3,L.r)*step(.5,aG.w);tall*=1.+reed*1.9;
  float sn=snowOn(p),h=uTall*tall*ok*mix(1.,.34+.5*reed,uSnow)*(1.-.45*uLitter*smoothstep(.4,.9,can));
  float g=gust(p),a=aB.x*6.283+aG.w*20.;vec2 dir=vec2(cos(a),sin(a));
  vec2 off=dir*aB.y*uWide*(.7+.6*aG.z)*(1.+.8*reed*0.)+vec2(cos(a*3.+1.),sin(a*5.))*uWide*2.6;
  vec2 lean=vec2(cos(a*2.3),sin(a*1.7))*.34*(1.-reed*.6)+vec2(.93,.36)*(g*.95+.10+.10*sin(uTime*2.4+p.x*.7+p.y*.5));
  float t=aB.z;vec3 w=vec3(p.x+off.x+lean.x*h*t*t,L.r+uSnow*.30*smoothstep(-.4,.5,L.r)+h*t*(1.-.22*g*t)-.06,p.y+off.y+lean.y*h*t*t);
  float sh=mix(1.,shade1(vec3(p.x,L.r+.5,p.y)),.92);float ao=(1.-can*.46)*(.52+.62*t);
  col=mix(col,col*vec3(1.12,1.10,.80)+vec3(.010,.012,.002),t*(.35+.5*aG.z));col=mix(col,uDirt*vec3(1.6,1.45,1.0),reed*.5);
  vec3 V=normalize(w-cameraPosition);float thru=pow(max(dot(V,uSun),0.),4.);
  vC=col*(uAmb*(.80+.2*t)*ao+uSunC*(max(uSun.y,0.)*.62+.20+t*.20+g*t*.30)*sh*(.42+.58*t))+col*uSunC*thru*t*1.5*sh;
  vC=mix(vC,vec3(.84,.90,.985)*(uAmb*1.02+uSunC*(max(uSun.y,0.)*1.0+.08)*sh),sn*(1.-smoothstep(.25,.8,t)*.85));
  vC=haze(vC,w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(h<.03)gl_Position=vec4(2.,2.,2.,1.);}`;
const FLAT_F=`${COMMON}varying vec3 vC;void main(){gl_FragColor=store(vC);}`;
const FLOWER_V=`${COMMON}attribute vec4 aG;uniform vec2 uMid2;uniform float uSpan,uBloom;varying vec2 vUv;varying vec3 vC;varying float vT;
void main(){vec2 p=(fract(aG.xy-uMid2/uSpan)-.5)*uSpan+uMid2;vec4 L=landAt(p);float edge=length(p-uMid2)/uSpan*2.,patch_=smoothstep(.44,.62,nz(p*.013+aG.w*.0).b),f=nz(p*.006+.5).r;
  float s=.20*(.6+.8*aG.z)*smoothstep(1.,.8,edge)*step(.45,L.r)*(1.-step(.1,L.g))*uBloom*patch_;float h=(.42+.42*aG.z)*(.55+.9*L.a),g=gust(p);
  vec3 w=vec3(p.x+g*.42*h+.05*sin(uTime*2.+p.x),L.r+h*(1.-.2*g),p.y+g*.17*h);vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=normalize(mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),.6));
  w+=(rt*position.x+up*position.y)*s;vUv=position.xy*2.;float k=fract(f*3.1+aG.w*.55);vec3 c=k<.26?vec3(.86,.10,.045):k<.50?vec3(.90,.87,.78):k<.70?vec3(.96,.62,.05):k<.88?vec3(.17,.23,.78):vec3(.88,.30,.42);vT=k;
  float sh=mix(1.,shade1(w+vec3(0.,.4,0.)),.85);vC=c*(uAmb*.95+uSunC*(.55*sh+pow(max(dot(normalize(w-cameraPosition),uSun),0.),4.)*.6*sh));vec4 z=hazeK(w);vC=mix(vC,z.rgb,z.a);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(s<.02)gl_Position=vec4(2.,2.,2.,1.);}`;
const FLOWER_F=`${COMMON}varying vec2 vUv;varying vec3 vC;varying float vT;void main(){float r=length(vUv),a=atan(vUv.y,vUv.x);if(r>.62+.36*abs(cos(a*2.5)))discard;vec3 c=vC*(.65+.45*r);if(r<.26)c=vT>.26&&vT<.5?vC*vec3(1.1,.75,.12):vC*.35;gl_FragColor=store(c);}`;
const SKY_V=`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position.z=gl_Position.w*.99999;}`;
const SKY_F=`${COMMON}uniform sampler2D uCloudT;uniform vec3 uCLit,uCDark;uniform float uCloud,uOver,uStar,uDrift;varying vec3 vD;
void main(){vec3 d=normalize(vD);if(d.y<0.)d.y*=-.3;d=normalize(d);vec3 c=airCol(d);float s=max(dot(d,uSun),0.);
  float az=atan(d.x,-d.z)/6.2831853+.5,el=asin(clamp(d.y,0.,1.));
  if(uStar>.01){vec2 q=d.xz/(1.+d.y)*46.;vec2 i=floor(q),f=fract(q)-.5;vec4 h=nz((i+.5)*vec2(.0371,.0593));vec4 h2=nz((i+.5)*vec2(.0713,.0317)+.5);float st=smoothstep(.10,.0,length(f-(h.xy-.5)*.8))*smoothstep(.60,.80,h2.a);c+=vec3(.75,.86,1.)*st*uStar*(.6+.4*sin(uTime*2.+h.b*40.))*smoothstep(.05,.3,d.y)*1.5;
    float band=exp(-pow(dot(d,normalize(vec3(.75,.45,.5)))*3.4,2.));c+=vec3(.10,.15,.24)*band*uStar*(.4+nz(q*.004).r*.9)*smoothstep(.05,.4,d.y);}
  float disc=smoothstep(.99925,.99955,s);
  vec2 uv=vec2(az+uDrift,1.-clamp(1.-el/1.02,0.,1.));uv+=(nz(uv*vec2(5.,2.4)).rg-.5)*vec2(.006,.014);
  vec4 k=texture2D(uCloudT,uv);float a=k.a*smoothstep(.86,.50,el)*uCloud;
  vec3 cc=mix(uCDark,uCLit,smoothstep(.22,.92,k.r));cc=mix(cc,airCol(normalize(vec3(d.x,.02,d.z))),smoothstep(.24,.0,el)*.62);cc+=uGlow*pow(s,7.)*.75*(1.-k.a*.4);
  float wisp=smoothstep(.50,.86,nz(vec2(az*3.+uDrift*2.,el*3.2+az)).g*.7+nz(vec2(az*9.+uDrift*3.,el*13.)).b*.3)*smoothstep(.12,.45,el)*.42*uCloud;c=mix(c,mix(uCLit,c,.25),wisp);
  c+=(uNight>.5?vec3(.9,.97,1.1):vec3(2.2,1.9,1.4))*disc*(1.-uOver)*(1.-a);c=mix(c,cc,a);
  vec3 grey=mix(uHor,uMid,smoothstep(0.,.5,d.y))*(.80+.42*nz(vec2(az*4.+uDrift,el*2.6)).r);c=mix(c,grey,uOver*.86);
  gl_FragColor=store(c+(nz(gl_FragCoord.xy/256.).a-.5)*.006);}`;
const RIDGE_V=`${COMMON}attribute vec2 aR;varying vec3 vW;varying vec2 vR;varying vec3 vN;void main(){vW=position;vR=aR;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const RIDGE_F=`${COMMON}${GROUND}varying vec3 vW;varying vec2 vR;varying vec3 vN;
void main(){float a=atan(vW.x,-vW.z);vec4 n=nz(vec2(a*(6.+vR.y*2.),vW.y*.006)),m=nz(vec2(a*34.,vW.y*.02));float jag=nz(vec2(a*(9.+vR.y*5.),vR.y*.31)).a*.5+nz(vec2(a*(23.+vR.y*9.),.3+vR.y*.1)).a*.5;
  if(vR.x>.985-jag*.075/(1.+vR.y*.5))discard;
  vec3 c=mix(uGrassA*.36,uGrassB*.55,smoothstep(.35,.75,n.r*.7+m.g*.3));c=mix(c,vec3(.26,.105,.02)*(.6+.8*m.r),uLitter*smoothstep(.42,.62,n.b*.6+m.b*.4)*.75);
  float d=max(dot(normalize(vN),uSun),0.);vec3 o=c*(uAmb*.9+uSunC*(d*.9+.10)*(.55+.8*m.r));
  float s=smoothstep(.95-uSnow*1.15,1.25-uSnow*1.15,vR.x*.55+m.a*.4+n.g*.3);o=mix(o,vec3(.80,.87,.97)*(uAmb+uSunC*(d*.8+.10)),s*(.60+.4*m.r));
  vec4 h=hazeK(vW);float k=1.-(1.-h.a)*mix(1.,.80,vR.y/4.);k=mix(k,1.,smoothstep(.5,.0,vR.x)*.55);gl_FragColor=store(mix(o,h.rgb,min(k,.97)));}`;
const WATER_V=`${COMMON}varying vec3 vW;varying vec4 vP;attribute vec2 aF;varying vec2 vF;uniform mat4 uMirror;void main(){vW=position;vF=aF;vP=uMirror*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const WATER_F=`${COMMON}varying vec3 vW;varying vec4 vP;varying vec2 vF;uniform sampler2D uMirrorT;uniform float uIce,uMirrorOn;
void main(){vec4 L=landAt(vW.xz);bool run=vF.y>.5;float depth=vW.y-L.r;vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;
  vec2 p=vW.xz;float g=gust(p);vec4 a=nz(p*vec2(.030,.055)+vec2(.012,.018)*uTime),b=nz(p*vec2(.085,.14)-vec2(.02,.013)*uTime),r=run?nz(vec2(vF.x*.035-uTime*.055,abs(fract(vF.y)-.5)*.32)):b;
  float am=(run?.16:.045+.10*g)*(1.-uIce*.93);vec3 N=normalize(vec3((a.r-.5)*.8+(b.g-.5)+(r.r-.5)*(run?1.6:0.),1./am*.22,(a.g-.5)*.8+(b.r-.5)+(r.b-.5)*(run?1.2:0.)));
  float fr=.035+.965*pow(1.-max(dot(N,V),0.),5.);vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 rf=airCol(R);
  if(uMirrorOn>.5&&!run){vec2 uv=vP.xy/vP.w*.5+.5+N.xz*(.55/(1.+dist*.012));uv.y=min(uv.y,.995);vec3 m=texture2D(uMirrorT,uv).rgb;rf=m*m*2.;}
  float sh=shadeN(vW+vec3(0.,.1,0.));vec3 deep=mix(vec3(.012,.055,.060),vec3(.020,.115,.105),a.b)*(uAmb*1.6+uSunC*.35*sh),sand=vec3(.20,.17,.10)*(uAmb*.8+uSunC*.5*sh);
  vec3 c=mix(sand,deep,1.-exp(-max(depth,0.)*(run?1.5:1.1)));c=mix(c,rf,clamp(fr*1.15+.07,0.,1.));
  vec3 H=normalize(V+uSun);float sp=pow(max(dot(N,H),0.),420.);c+=uSunC*sp*2.4*sh*(1.-uIce*.8);
  float foam=run?smoothstep(.70,.86,r.g*.75+b.a*.3)*.45*smoothstep(150.,40.,dist):0.;foam=max(foam,smoothstep(.16,.02,depth+(b.r-.5)*.10)*.40);c=mix(c,vec3(.80,.88,.90)*(uAmb+uSunC*.5*sh),foam*(1.-uIce));
  if(uIce>.01){float cr=abs(nz(p*.028).r-.5),cr2=abs(nz(p*.055+.3).g-.5);float line=smoothstep(.010,.0,cr)+smoothstep(.006,.0,cr2)*.6;vec3 ice=mix(vec3(.30,.50,.58),vec3(.52,.68,.74),a.b)*(uAmb*.95+uSunC*.40*sh);ice=mix(ice,rf,clamp(.24+fr,0.,.85));ice+=line*.16*(uAmb+uSunC*.4*sh);
    float dust=smoothstep(.50,.64,nz(p*vec2(.014,.022)).b*.6+nz(p*.06).r*.4+uIce*.10+smoothstep(.9,.1,depth)*.35);ice=mix(ice,vec3(.84,.90,.985)*(uAmb*1.0+uSunC*(uSun.y*.95+.06)*sh),dust*.94);
    float k=smoothstep(0.,1.,uIce*1.6-(run?.55:0.)-clamp(depth*.16,0.,.6));c=mix(c,ice,k);}
  float al=smoothstep(-.02,run?.10:.05,depth);gl_FragColor=vec4(store(haze(c,vW)).rgb,run?al*smoothstep(0.,.12,.5-abs(vF.y-1.)):al);}`;
// Everything built: cabin, bridge, boat, fence, rocks, signs. aE is (light, window, snow takes hold).
const PROP_V=`${COMMON}attribute vec3 color,aE;varying vec3 vC,vN,vW,vE;void main(){vC=color;vN=normal;vE=aE;vW=position;vW.y+=uSnow*.24*aE.x;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const PROP_F=`${COMMON}varying vec3 vC,vN,vW,vE;
void main(){
  #ifdef DEPTH
  gl_FragColor=vec4(1.);
  #else
  if(uClip>.5&&vW.y<0.)discard;vec3 N=normalize(vN);float g=nz(vec2(vW.x*.13+vW.z*.11,vW.y*.55)).a*.6+nz(vW.xz*.3).b*.4;vec3 c=vC*(.72+.56*g);
  float sh=shadeN(vW+N*.08),d=max(dot(N,uSun),0.)*sh;vec3 sky=mix(uBounce,uAmb,N.y*.5+.5);vec3 o=c*(sky*.9+uSunC*d*1.05);
  float s=smoothstep(.25,.6,N.y+(g-.5)*.4)*vE.z*smoothstep(.12,.5,uSnow+(g-.5)*.15);o=mix(o,vec3(.85,.91,.985)*(uAmb*1.02+uSunC*(d*.95+.05*sh)),s);
  o=mix(o,vec3(1.55,.72,.20)*(.55+uNight*1.25)*(.8+.4*g),vE.y);gl_FragColor=store(haze(o,vW));
  #endif
}`;
// Things in the air. mode 0 leaves, 1 snow, 2 fireflies; all wrap around the camera.
const AIR_V=`${COMMON}attribute vec4 aG;uniform float uMode,uAmount;uniform vec3 uBox,uBoxC,uLeafA,uLeafB,uFell;varying vec2 vUv;varying vec4 vC;
void main(){vec3 v=uMode<.5?vec3(.55+aG.w*.5,-.75-aG.w*.55,.22):uMode<1.5?vec3(.42,-1.05-aG.w*.6,.18):vec3(0.);vec3 p=aG.xyz*uBox+v*uFell.x+vec3(sin(uTime*(.7+aG.w)+aG.x*50.),sin(uTime*.9+aG.y*40.)*.4,cos(uTime*(.6+aG.w)+aG.z*50.))*(uMode<.5?.9:uMode<1.5?.35:1.6);
  p=(fract((p-uBoxC)/uBox+.5)-.5)*uBox+uBoxC;vec3 q=abs(p-uBoxC)/uBox*2.;float s=(uMode<.5?.135:uMode<1.5?.055:.21)*(.6+.8*aG.w)*step(fract(aG.w*7.7+aG.x*3.3),uAmount);s*=smoothstep(1.,.8,max(q.x,max(q.y,q.z)));
  float gr=landAt(p.xz).r;if(p.y<max(gr,0.)+.05)s=0.;float l=length(p-cameraPosition);s*=smoothstep(3.,8.,l);if(uMode>.5)s=max(s,l*.0011*step(.001,s));if(uMode>1.5&&p.y>gr+5.)s=0.;
  vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec2 c=position.xy;
  if(uMode<.5){float a=uTime*(1.+aG.w*2.)+aG.x*30.;c=mat2(cos(a),-sin(a),sin(a),cos(a))*c;c.x*=.35+.65*abs(sin(a*1.3+aG.y*9.));}
  vUv=position.xy*2.;float sh=shade1(p);
  vC=uMode<.5?vec4(mix(uLeafA,uLeafB,aG.z)*(uAmb+uSunC*(.45+.9*pow(max(dot(normalize(p-cameraPosition),uSun),0.),3.))*sh),1.):uMode<1.5?vec4(vec3(.92,.95,1.)*(uAmb*1.05+uSunC*.55*sh),.92):vec4(vec3(2.,1.75,.55),pow(max(0.,sin(uTime*(.8+aG.w)+aG.x*60.)),3.));
  if(uMode<1.5){vec4 h=hazeK(p);vC.rgb=mix(vC.rgb,h.rgb,h.a);}
  gl_Position=projectionMatrix*viewMatrix*vec4(p+(rt*c.x+up*c.y)*s*2.,1.);if(s<=0.)gl_Position=vec4(2.,2.,2.,1.);}`;
const AIR_F=`${COMMON}uniform float uMode;varying vec2 vUv;varying vec4 vC;void main(){float r=length(vUv);
  if(uMode<.5){if(abs(vUv.x)>.62*(1.-vUv.y*vUv.y))discard;gl_FragColor=store(vC.rgb*(.8+.4*vUv.x));}
  else if(uMode<1.5){float a=smoothstep(1.,.35,r)*vC.a;gl_FragColor=vec4(store(vC.rgb).rgb,a);}
  else{float a=(smoothstep(.22,.05,r)+exp(-r*r*6.)*.35)*smoothstep(1.,.7,r)*vC.a;gl_FragColor=vec4(store(vC.rgb).rgb,a);}}`;
const SPLAT_V=`${COMMON}${TREE}attribute float aI;varying vec2 vU;varying vec4 vC;void main(){vec4 a=tree(aI,0.),b=tree(aI,1.),c=tree(aI,2.),e=tree(aI,3.);float r=a.w*(c.w>1.5?.26:.44)*e.x+.35;vU=position.xy*2.;vec2 p=(a.xz+vU*r)/220.;vC=vec4(c.w>1.5?vec3(.16,.085,.035):c.rgb*.62,smoothstep(.1,.8,a.w)*.95);gl_Position=vec4(p,0.,1.);}`;
const SPLAT_F=`varying vec2 vU;varying vec4 vC;void main(){float r=length(vU);gl_FragColor=vec4(vC.rgb,vC.a*(1.-smoothstep(.25,1.,r)));}`;
const BEAST_V=`${COMMON}attribute vec3 color;attribute float aL;attribute vec4 iA;attribute vec4 iB;varying vec3 vC,vN,vW;
void main(){vec3 p=position,n=normal;float ph=iB.x;if(aL>.5&&aL<4.5){float s=aL<1.5||aL>3.5?1.:-1.;float a=sin(ph)*s*.55*iB.y;float y=p.y-.92;float z0=aL<2.5?.46:-.46;vec2 q=vec2(p.z-z0,y);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;p.z=q.x+z0;p.y=q.y+.92;}
  if(aL>4.5){float a=iB.z*1.55;vec2 q=vec2(p.z-.56,p.y-1.22);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;p.z=q.x+.56;p.y=q.y+1.22;}
  p.y+=abs(sin(ph))*.05*iB.y;float c=cos(iA.w),s=sin(iA.w);p*=iB.w;p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vC=color;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BEAST_F=`${COMMON}varying vec3 vC,vN,vW;void main(){
  #ifdef DEPTH
  gl_FragColor=vec4(1.);
  #else
  vec3 N=normalize(vN);float sh=shadeN(vW+N*.06),d=max(dot(N,uSun),0.)*sh;vec3 o=vC*(mix(uBounce,uAmb,N.y*.5+.5)+uSunC*(d+.1*sh));gl_FragColor=store(haze(o,vW));
  #endif
}`;
const BIRD_V=`${COMMON}attribute vec4 iA,iB;varying vec3 vC;void main(){vec3 p=position;float f=sin(iB.x)*.75;p.y+=abs(p.x)*f*(1.+abs(p.x)*.4);p*=iB.y;float c=cos(iA.w),s=sin(iA.w);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;vec4 h=hazeK(p);vC=mix(vec3(.055,.06,.075)*(uAmb*2.+uSunC*.4),h.rgb,h.a*.8);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(iB.y<.01)gl_Position=vec4(2.,2.,2.,1.);}`;
const PRINT_V=`${COMMON}attribute vec4 iA;varying vec2 vUv;varying float vA;varying vec3 vW;void main(){vUv=position.xy*2.;float c=cos(iA.z),s=sin(iA.z);vec2 q=vec2(position.x*c+position.y*s,-position.x*s+position.y*c)*iA.w;vec2 p=iA.xy+q;vW=vec3(p.x,landAt(p).r+uSnow*.32+.035,p.y);vA=step(.01,iA.w)*smoothstep(.2,.5,uSnow);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
const PRINT_F=`${COMMON}varying vec2 vUv;varying float vA;varying vec3 vW;void main(){float r=length(vUv*vec2(1.7,1.));float a=smoothstep(1.,.55,r)*vA*.55;if(a<.01)discard;vec3 c=vec3(.42,.56,.76)*(uAmb*.8+uSunC*.12);gl_FragColor=vec4(store(haze(c,vW)).rgb,a);}`;
const SMOKE_V=`${COMMON}attribute vec4 aG;uniform vec3 uFrom;varying vec2 vUv;varying float vA;varying vec3 vC;void main(){float k=fract(aG.x+uTime*.045),s=.6+k*4.2;vec3 p=uFrom+vec3(k*k*9.+sin(uTime*.4+aG.x*20.)*k*.7,k*13.*(1.-.3*k),k*k*3.);vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  vUv=position.xy*2.;vA=smoothstep(0.,.1,k)*(1.-k)*.24;vC=vec3(.78,.80,.84)*(uAmb*1.1+uSunC*.5);vec4 h=hazeK(p);vC=mix(vC,h.rgb,h.a);gl_Position=projectionMatrix*viewMatrix*vec4(p+(rt*position.x+up*position.y)*s,1.);}`;
const SMOKE_F=`${COMMON}varying vec2 vUv;varying float vA;varying vec3 vC;void main(){float r=length(vUv);gl_FragColor=vec4(store(vC).rgb,vA*smoothstep(1.,.1,r));}`;
// A ring of snow, leaves or earth thrown up when a big tree breaks through.
const BURST_V=`${COMMON}attribute vec4 aG;uniform vec4 uFrom;uniform float uAge;uniform vec3 uTint;varying vec2 vUv;varying float vA;varying vec3 vC;void main(){float a=aG.x*6.2832,k=uAge*(.55+.6*aG.y),r=uFrom.w*(.25+(1.-exp(-k*2.6))*(.8+aG.z));vec3 p=uFrom.xyz+vec3(cos(a)*r,max(.1,uFrom.w*(k*(.9+aG.w*1.5)-k*k*1.15)*.8),sin(a)*r);float s=uFrom.w*(.10+.30*k)*(.5+aG.w);
  vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vUv=position.xy*2.;vA=smoothstep(1.45,.15,k)*.62;vC=uTint*(uAmb*1.05+uSunC*.6);vec4 h=hazeK(p);vC=mix(vC,h.rgb,h.a);gl_Position=projectionMatrix*viewMatrix*vec4(p+(rt*position.x+up*position.y)*s,1.);}`;
const QUAD_V='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const BRIGHT_F=`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int i=0;i<2;i++)for(int j=0;j<2;j++){vec3 t=texture2D(tA,vUv+(vec2(float(i),float(j))-.5)*uPx*2.).rgb;c+=t*t*2.;}c*=.25;float l=dot(c,vec3(.3,.6,.1));gl_FragColor=vec4(sqrt(c*smoothstep(.42,1.15,l)*.5),1.);}`;
const BLUR_F=`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uDir;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<7;i++){float k=exp(-float(i*i)/15.);vec3 t=texture2D(tA,vUv+uDir*float(i)).rgb;c+=t*t*k;w+=k;}gl_FragColor=vec4(sqrt(c/w),1.);}`;
const RAYS_F=`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uAt;uniform float uStep;void main(){vec2 d=(uAt-vUv)*uStep;vec2 p=vUv;vec3 c=vec3(0.);float w=0.,k=1.;for(int i=0;i<12;i++){vec3 t=texture2D(tA,clamp(p,.002,.998)).rgb;c+=t*t*k;w+=k;k*=.93;p+=d;}gl_FragColor=vec4(sqrt(c/w),1.);}`;
const FINAL_F=`varying vec2 vUv;uniform sampler2D tA,tB,tR,tP,uNoise;uniform float uRays,uFade,uAspect,uNight,uSnow;uniform vec2 uPx;
void main(){vec3 c=texture2D(tA,vUv).rgb;c=c*c*2.;vec3 b=texture2D(tB,vUv).rgb,r=texture2D(tR,vUv).rgb;b=b*b*2.;r=r*r*2.;
  c+=b*.30;c+=r*uRays;
  float l=dot(c,vec3(.25,.65,.10));c=mix(vec3(l),c,1.06);c=max(c,0.);
  c=c*(1.+c*.18)/(1.+c*.62)*1.13;                                   // soft film shoulder
  c=mix(c,c*vec3(.94,1.,1.08),smoothstep(.35,.0,l)*.6);
  vec2 q=(vUv-.5)*vec2(min(uAspect,1.6),1.);c*=1.-dot(q,q)*.26;
  c=mix(pow(max(c,0.),vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));
  c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.42);c+=(texture2D(uNoise,gl_FragCoord.xy/256.).a-.5)*.012;
  if(uFade>0.)c=mix(c,texture2D(tP,vUv).rgb,uFade);gl_FragColor=vec4(c,1.);}`;

/* --------------------------------------------------------------- growing */
// Shapes are made in fractions of the tree's height. Kinds: -2 bush, -1 birch, 0 oak, 1 maple, 2 spruce, 3 pine.
const BARK={'-2':3,'-1':2,0:0,1:1,2:5,3:4};
const growTrees=(trees,rich,plain)=>{
  const wp=[],wn=[],ww=[],wi=[],low=[],lp=[],ln=[],lx=[],lt=[];
  const t=new V3(),u=new V3(),v=new V3(),q=new V3();
  const tube=(id,pts,level,sides,flare)=>{const base=wp.length/3,n=pts.length;let run=0;
    for(let i=0;i<n;i++){const a=pts[max(0,i-1)],b=pts[min(n-1,i+1)],p=pts[i];t.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();u.set(abs(t.y)>.92?1:0,abs(t.y)>.92?0:1,0).cross(t).normalize();v.crossVectors(t,u);
      if(i)run+=hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]);
      for(let k=0;k<=sides;k++){const g=k/sides*TAU,c=cos(g),s=sin(g),r=p[3]*(flare?1+exp(-p[1]/.022)*(.75+.35*sin(g*5+id)):1);q.set(u.x*c+v.x*s,u.y*c+v.y*s,u.z*c+v.z*s);
        wp.push(p[0]+q.x*r,p[1]+q.y*r,p[2]+q.z*r);wn.push(q.x*127,q.y*127,q.z*127,0);ww.push(id,level,k/sides,run)}}
    for(let i=0;i<n-1;i++)for(let k=0;k<sides;k++){const a=base+i*(sides+1)+k,b=a+sides+1;wi.push(a,a+1,b,a+1,b+1,b);if(level<.6||level<.9&&trees[id].H>12)low.push(a,a+1,b,a+1,b+1,b)}};
  // A limb that leaves along one direction and bends to arrive at its end.
  const limb=(a,b,r0,r1,n,rnd,lift=.35,wig=.05)=>{const L=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),o=[],w1=(rnd()-.5)*wig*L,w2=(rnd()-.5)*wig*L;for(let i=0;i<=n;i++){const k=i/n,e=sin(k*PI);o.push([T.mix(a[0],b[0],k)+w1*e,T.mix(a[1],b[1],k)+(lift-.35)*L*e*.5-(.35-lift)*0+w2*e*.4,T.mix(a[2],b[2],k)+w2*e,T.mix(r0,r1,pow(k,.8))])}return o};
  const along=(pts,k)=>{const f=clamp(k)*(pts.length-1),i=min(pts.length-2,floor(f)),e=f-i;return pts[i].map((x,j)=>T.mix(x,pts[i+1][j],e))};
  const nrm=new V3();
  for(const tr of trees){
    const {id,kind,H}=tr,rnd=seeded(tr.seed*7919+13),W0=wp.length/3,L0=lt.length/2,n=Math.round((rich*21*pow(H,1.2)+26)*(kind===2?1.15:kind===-1?1.1:1)),cards=[];
    const card=(p,s,nx,ny,nz,ao,ax,ay,az,tile)=>cards.push([p,s,nx,ny,nz,ao,ax,ay,az,tile]);
    const fine=max(0,(H>16?2:H>6?1:0)-plain);
    if(kind===2){                                                 // spruce: a straight mast with rings of drooping boughs
      const R=.215+rnd()*.05,s=2.45*sqrt(.72/n)*(H>40?1.04:1),lean=[(rnd()-.5)*.02,(rnd()-.5)*.02],r0=H>30?.021:.024;
      tube(id,[0,.05,.15,.35,.6,.82,.985].map(y=>[lean[0]*y,y,lean[1]*y,r0*pow(1-y*.97,.8)]),0,fine>1?10:6,1);
      let y=.055+rnd()*.03,ring=0;while(y<.965){const len=R*pow(1-y,.93)*(1+.09*sin(ring*2.1+tr.seed)+(ring%2?.07:-.07))+.004,nb=max(4,Math.round(TAU*len*.82/(s*.66)));
        for(let b=0;b<nb;b++){const a=(b+rnd()*.55+ring*.5)/nb*TAU,l=len*(.80+rnd()*.32),dy=T.mix(-.36,.42,pow(y,1.4))+(rnd()-.5)*.12,cx=cos(a),cz=sin(a),m=max(1,Math.round(l/(s*.62)));
          for(let i=0;i<m;i++){const k=(i+.35+rnd()*.4)/m,sag=-.30*k*k*l,p=[cx*l*k,y+dy*l*k+sag,cz*l*k],tip=k*k;nrm.set(cx*.80,.52+.25*(y-.4),cz*.80).normalize();
            const jx=(rnd()-.5)*.7;card(p,s*(.80+rnd()*.42)*(1-.28*tip*(m>2?1:0)),nrm.x+jx*.2,nrm.y,nrm.z+(rnd()-.5)*.15,clamp(.22+.78*tip+.12*y)*2-1,cx-cz*jx,dy-.42*k+.05,cz+cx*jx,4)}
          if(fine&&(b+ring)%2===0){const e=[cx*l*.8,y+dy*l*.8-.19*l,cz*l*.8];tube(id,limb([0,y,0],e,.0042*(1-y)+.0008,.0006,2,rnd),.6,3)}}
        y+=s*(.50+.12*rnd());ring++}
      card([0,.975,0],s*.8,.2,.9,.2,1,0,1,0,4);card([0,.94,0],s*.9,-.3,.8,.1,1,.2,1,.1,4)
    }else{
      const sp={'-2':{fork:.05,cy:.54,rx:.50,ry:.46,pr:.24,pn:5,limbs:6,r:.016,low:-.75},'-1':{fork:.93,cy:.63,rx:.165,ry:.36,pr:.085,pn:9,limbs:1,r:.0135,low:-.95},0:{fork:.24,cy:.62,rx:.44,ry:.33,pr:.16,pn:9,limbs:6,r:.030,low:-.42},1:{fork:.27,cy:.62,rx:.32,ry:.365,pr:.135,pn:9,limbs:5,r:.021,low:-.7},3:{fork:.90,cy:.76,rx:.21,ry:.22,pr:.11,pn:5,limbs:1,r:.0165,low:-.8}}[kind];
      const pn=Math.round((sp.pn+pow(H,.92)*(kind===0?.95:kind===3?.36:.85))*(kind===3?1:1.45)),lean=[(rnd()-.5)*(kind===3?.13:.07),(rnd()-.5)*(kind===3?.13:.07)],puffs=[],top=sp.cy+sp.ry;
      // Puffs of leaves fill an egg shape; each puff will get its own branch.
      for(let i=0;i<pn;i++){const f=(i+.5)/pn,yy=T.mix(1,sp.low,pow(f,.92)),a=i*2.39996+rnd()*.7,rr=sqrt(max(0,1-yy*yy)),d=(i%4===3?.40:.72)+rnd()*.24;
        puffs.push([cos(a)*rr*sp.rx*d,sp.cy+yy*sp.ry*d,sin(a)*rr*sp.rx*d,sp.pr*pow(9/pn,.32)*(.62+rnd()*.82)*(kind===3?1.15:1)])}
      const trunk=[],tn=fine>1?9:6;for(let i=0;i<=tn;i++){const k=i/tn,y=k*sp.fork,w=sin(k*5+tr.seed)*.010*(kind===-1||kind===3?1.6:.6);trunk.push([lean[0]*y*y*1.6+w*k,y,lean[1]*y*y*1.6+w*.7*k,sp.r*(sp.limbs===1?pow(1-k*.93,.85):1-.25*k)])}
      const limbs=[];
      if(kind===-2)for(let i=0;i<sp.limbs;i++){const a=(i+rnd()*.6)/sp.limbs*TAU,pt=limb([cos(a)*.03,0,sin(a)*.03],[cos(a)*.26,.55+rnd()*.2,sin(a)*.26],.014,.005,3,rnd);limbs.push(pt);tube(id,pt,.4,3)}
      else{tube(id,trunk,0,fine>1?11:fine?7:5,1);if(sp.limbs>1){const e=trunk[tn];for(let i=0;i<sp.limbs;i++){const a=(i+rnd()*.5)/sp.limbs*TAU,out=i?1:.18,b=[e[0]+cos(a)*sp.rx*.55*out,sp.cy+sp.ry*(i?.02+rnd()*.32:.55),e[2]+sin(a)*sp.rx*.55*out],from=along(trunk,i?.72+.28*rnd():1),pt=limb(from,b,sp.r*(i?.50:.66),sp.r*.18,fine>1?6:4,rnd,.35,.22);limbs.push(pt);tube(id,pt,.3,fine>1?7:4)}}else limbs.push(trunk)}
      let area=0;for(const p of puffs)area+=p[3]*p[3];
      for(const p of puffs){
        // The branch leaves whichever limb passes nearest, a little below the puff.
        let best=1e9,from=null;for(const l of limbs)for(let k=.25;k<=1;k+=.15){const e=along(l,k),d=hypot(e[0]-p[0],(e[1]-p[1])*1.0+p[3]*.9,e[2]-p[2])+(e[1]>p[1]?.3:0);if(d<best){best=d;from=e}}
        const end=[p[0],p[1],p[2]],br=limb(from,end,min(from[3]*.62,sp.r*.30),sp.r*.07,fine>1?4:3,rnd,.35,.24);if(fine||rnd()<.75)tube(id,br,.6,fine>1?5:3);
        if(fine)for(let i=0,m=fine>1?7:4;i<m;i++){const a=rnd()*TAU,e=[p[0]+cos(a)*p[3]*.85,p[1]+(rnd()*1.3-.35)*p[3],p[2]+sin(a)*p[3]*.85];tube(id,limb(along(br,.45+rnd()*.5),e,sp.r*.062,sp.r*.018,2,rnd,.35,.2),.9,3)}
        const m=max(3,Math.round(n*p[3]*p[3]/area)),flatY=kind===3?.46:.92;
        for(let i=0;i<m;i++){const yy=1-1.62*pow((i+rnd())/m,1.05),a=i*2.39996+rnd(),rr=sqrt(max(0,1-yy*yy)),d=p[3]*(.60+.44*sqrt(rnd())+(rnd()<.10?.28:0)),dx=cos(a)*rr,dz=sin(a)*rr,pos=[p[0]+dx*d,p[1]+yy*d*flatY,p[2]+dz*d];
          const gx=pos[0]/sp.rx,gy=(pos[1]-sp.cy)/sp.ry,gz=pos[2]/sp.rx;nrm.set(dx*.72+gx*.42,yy*.78+gy*.36+.10,dz*.72+gz*.42).normalize();
          const ao=clamp(.34+.34*yy+.26*gy+.14*hypot(gx,gz)),s=p[3]*min(1.25,(kind===-1?3.0:2.55)/sqrt(m))*(.82+rnd()*.42)*(kind===3?1.2:1);
          card(pos,s,nrm.x,nrm.y,nrm.z,ao*2-1,dx+gx*.4,yy*.6+.55,dz+gz*.4,kind===-1?2:kind===3?5:kind===-2?1:0)}}
    }
    // Trim to an exact height: the highest leaf sits at 1.
    let hi=0;for(const c of cards)hi=max(hi,c[0][1]+c[1]*.42);const k=1/hi;
    for(let i=W0;i<wp.length/3;i++){wp[i*3]*=k;wp[i*3+1]*=k;wp[i*3+2]*=k}
    let rad=0;for(const [p,s,nx,ny,nz,ao,ax,ay,az,tile] of cards){lp.push(p[0]*k,p[1]*k,p[2]*k,s*k);const l=hypot(ax,ay,az)||1,nl=hypot(nx,ny,nz)||1;ln.push(nx/nl*127,ny/nl*127,nz/nl*127,clamp(ao,-1,1)*127);lx.push(ax/l*127,ay/l*127,az/l*127,(rnd()*2-1)*127);lt.push(id,tile);rad=max(rad,hypot(p[0],p[2])*k)}
    tr.R=rad*H;tr.cards=lt.length/2-L0;
  }
  const wood=new THREE.BufferGeometry();wood.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));wood.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(wn),4,true));wood.setAttribute('aW',new THREE.Float32BufferAttribute(ww,4));wood.setIndex(new THREE.BufferAttribute(new Uint32Array(wi),1));
  const lean_=new THREE.BufferGeometry();for(const k in wood.attributes)lean_.setAttribute(k,wood.attributes[k]);lean_.setIndex(new THREE.BufferAttribute(new Uint32Array(low),1));   // without twigs, for shadows and reflections
  const leaf=new THREE.InstancedBufferGeometry();leaf.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));leaf.setIndex([0,1,2,0,2,3]);
  leaf.setAttribute('aP',new THREE.InstancedBufferAttribute(new Float32Array(lp),4));leaf.setAttribute('aN',new THREE.InstancedBufferAttribute(new Int8Array(ln),4,true));leaf.setAttribute('aX',new THREE.InstancedBufferAttribute(new Int8Array(lx),4,true));leaf.setAttribute('aT',new THREE.InstancedBufferAttribute(new Float32Array(lt),2));leaf.instanceCount=lt.length/2;
  return {wood,lean:lean_,leaf,cards:lt.length/2,tris:wi.length/3};
};

/* ----------------------------------------------------------------- props */
const lin=new Map(),Lc=c=>lin.get(c)||lin.set(c,T.lin(c)).get(c);
class Kit{                                                       // gathers small shapes into one mesh; extra is (rises with snow, glows, holds snow)
  constructor(){this.p=[];this.n=[];this.c=[];this.e=[];this.m=new THREE.Matrix4();this.x=[0,0,1]}
  at(x,y,z,ry=0,s=1){this.m.makeRotationY(ry).scale(new V3(s,s,s)).setPosition(x,y,z);return this}
  add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,jig=0){g=g.index?g.toNonIndexed():g;const M=new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new V3(sx,sy,sz)).premultiply(this.m),P=g.attributes.position,c=Lc(color),a=[new V3(),new V3(),new V3()],n=new V3();
    for(let i=0;i<P.count;i+=3){for(let k=0;k<3;k++){a[k].fromBufferAttribute(P,i+k);if(jig){const f=1+jig*(noise(a[k].x*2.3+x*3+9,a[k].y*2.3+a[k].z*3.1+z)-.5);a[k].multiplyScalar(f)}a[k].applyMatrix4(M)}
      n.copy(a[2]).sub(a[1]).cross(a[0].clone().sub(a[1])).normalize();const flat_=n.clone(),mid=jig?new V3(x,y,z).applyMatrix4(this.m):null;for(const v of a){if(jig)n.copy(v).sub(mid).normalize().lerp(flat_,.35).normalize();this.p.push(v.x,v.y,v.z);this.n.push(n.x,n.y,n.z);this.c.push(c.r,c.g,c.b);this.e.push(...this.x)}}return this}
  box(w,h,d,c,x,y,z,rx,ry,rz){return this.add(BOX,c,x,y,z,rx,ry,rz,w,h,d)}
  log(r,l,c,x,y,z,rx,ry,rz){return this.add(LOG,c,x,y,z,rx,ry,rz,r,l,r)}
  geo(){const g=new THREE.BufferGeometry();for(const [k,a] of [['position',this.p],['normal',this.n],['color',this.c],['aE',this.e]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));return g}}
const BOX=new THREE.BoxGeometry(1,1,1),LOG=new THREE.CylinderGeometry(1,1,1,8),ROCK=new THREE.IcosahedronGeometry(1,2),CONE=new THREE.CylinderGeometry(.7,1,1,8);
const makeProps=(L,seen_)=>{
  const k=new Kit(),r=seeded(77);
  // Cabin of round logs, with a deep roof, a porch and a stone chimney. Local +z faces the lake.
  const cy=1.9;k.at(CABIN.x,cy,CABIN.z,CABIN.ry);k.x=[0,0,.4];
  k.box(8.4,.6,7,'#6c6a66',0,.05,-.3);
  for(let i=0;i<10;i++){const y=.5+i*.30,c=['#a06a3f','#ad7748','#935f37'][i%3];k.log(.17,8.3,c,0,y,2.6,0,0,PI/2).log(.17,8.3,c,0,y,-3.1,0,0,PI/2).log(.17,6.3,c,-3.85,y+.15,-.25,PI/2).log(.17,6.3,c,3.85,y+.15,-.25,PI/2)}
  for(let i=0;i<7;i++){const w=5.6*(1-i/7);for(const x of [-3.85,3.85])k.log(.17,w,'#a06a3f',x,3.6+i*.32,-.25,PI/2)}
  k.x=[0,0,1.6];for(const s of [-1,1]){k.box(9.8,.22,4.7,'#6e564a',0,4.55,-.25+s*1.78,s*.70);k.box(9.9,.16,.3,'#8a6246',0,3.10,-.25+s*3.56,s*.70)}
  k.x=[0,0,.7];k.box(9.8,.18,2.6,'#6e564a',0,3.0,4.0,.20);for(const x of [-4.3,-1.6,1.6,4.3])k.log(.12,2.6,'#6e4629',x,1.6,5.0);k.box(9.2,.2,2.6,'#8b6844',0,.38,4.0);k.box(2,.18,.6,'#8b6844',0,.14,5.5);
  for(const [a,b] of [[-4.3,-1.6],[1.6,4.3]]){k.log(.06,b-a,'#6e4629',(a+b)/2,1.35,5.0,0,0,PI/2).log(.05,b-a,'#6e4629',(a+b)/2,.95,5.0,0,0,PI/2)}
  k.x=[0,0,.2];k.box(1.15,2.2,.16,'#3f6b62',0,1.6,2.76);k.box(1.4,.14,.2,'#c8b48a',0,2.76,2.78);
  const pane=(x,z,ry)=>{const f=(w,h,dx,dy,dz,c)=>k.box(w,h,.12,c,x+dx*cos(ry)+dz*sin(ry),2.0+dy,z-dx*sin(ry)+dz*cos(ry),0,ry);k.x=[0,1,0];f(1.25,1.15,0,0,.10,'#ffcf7a');k.x=[0,0,.3];f(1.5,.14,0,.62,.14,'#c8b48a');f(1.5,.14,0,-.62,.14,'#c8b48a');f(.14,1.3,-.68,0,.14,'#c8b48a');f(.14,1.3,.68,0,.14,'#c8b48a');f(.07,1.2,0,0,.17,'#c8b48a');f(1.3,.07,0,0,.17,'#c8b48a')};
  pane(-2.3,2.72,0);pane(2.3,2.72,0);pane(-3.98,-.2,-PI/2);pane(3.98,-.2,PI/2);
  k.x=[0,0,1];for(let i=0;i<9;i++)k.add(ROCK,['#8b8a86','#77756f','#9a978f'][i%3],2.6+(r()-.5)*.1,3.6+i*.36,-1.7,0,r()*6,0,.62,.30,.62,.3);k.box(1.5,.2,1.5,'#6f6d68',2.6,6.95,-1.7);
  for(let i=0;i<5;i++)for(let j=0;j<7-i;j++)k.log(.17,1.1,['#a9794a','#96683d'][(i+j)%2],-5.1,.55+i*.30,-2.2+j*.36+i*.18,0,0,PI/2);
  // Bridge: an arched deck over the stream.
  const by=max(L.at(BRIDGE.x-7,BRIDGE.z-1),L.at(BRIDGE.x+7,BRIDGE.z+1))+.1;k.at(BRIDGE.x,by,BRIDGE.z,-.32);k.x=[0,0,1];
  const arc=x=>1.35*cos(x/6.4*PI/2);for(let i=0;i<31;i++){const x=-6.2+i*12.4/30;k.box(.36,.13,2.6,['#9a7049','#8c6440','#a77b50'][i%3],x,arc(x),0,0,0,-.33*sin(x/6.4*PI/2))}
  for(const s of [-1,1]){for(let i=0;i<8;i++){const x=-6+i*12/7;k.box(.17,1.25,.17,'#7d5535',x,arc(x)+.5,s*1.25)}for(let i=0;i<7;i++){const x=-6+(i+.5)*12/7,a=arc(-6+i*12/7),b=arc(-6+(i+1)*12/7),t=Math.atan2(b-a,12/7);k.box(1.85,.13,.15,'#94693f',x,(a+b)/2+1.08,s*1.25,0,0,t).box(1.85,.09,.09,'#94693f',x,(a+b)/2+.62,s*1.25,0,0,t).box(1.85,.34,.18,'#6d4a2e',x,(a+b)/2-.2,s*1.1,0,0,t)}}
  // A short dock and a rowing boat.
  k.at(17,.0,8,-.35);for(let i=0;i<13;i++)k.box(.52,.10,1.7,['#8f6a47','#a27a53'][i%2],-7+i*.58,.52,0);for(const x of [-6.8,-3.4,0])for(const z of [-.8,.8])k.log(.11,2.6,'#5f4530',x,-.4,z);
  k.at(3.5,.12,12.5,.5);k.x=[0,0,.8];for(let i=0;i<9;i++){const t=i/8*2-1,w=1.05*sqrt(1-.86*t*t);for(const s of [-1,1])k.box(.62,.46,.09,'#a83a2a',t*2.2,.16+.12*t*t,s*w*.62,s*.28,-s*t*.42);k.box(.6,.07,w*1.2,'#7a5638',t*2.2,-.04,0)}k.box(.3,.07,1.1,'#c79a66',-.7,.3,0).box(.3,.07,1.1,'#c79a66',.9,.3,0);k.log(.035,2.9,'#c79a66',.2,.46,.2,.2,.3,PI/2);
  // Stones along the water and in the meadow, then a fence by the path.
  k.x=[1,0,1];let made=0;for(let i=0;i<4000&&made<150;i++){const x=(r()-.5)*230,z=(r()-.5)*230-10,w=L.wet(x,z),y=L.at(x,z);if(seen_.some(([a,b])=>hypot(x-a,z-b)<11)||w<.35&&r()>.05||L.road(x,z)>.1||hypot(x-CABIN.x,z-CABIN.z)<9||y<-1)continue;made++;const s=.16+pow(r(),3)*.95;k.at(x,y,z,r()*6);k.add(ROCK,['#83827c','#726f69','#94908a','#6b6f6c'][i%4],0,s*.12,0,r()*.4,0,r()*.4,s*(1+r()*.6),s*(.55+r()*.35),s,.85)}
  const p=L.path;for(let i=6;i<p.length-1;i+=1){const [x,z]=p[i];if(z<62||z>126)continue;const a=p[i+1],d=Math.atan2(a[1]-z,a[0]-x),ox=x+sin(d)*3.1,oz=z-cos(d)*3.1,y=L.at(ox,oz);k.at(ox,y,oz,-d);k.x=[1,0,1];k.log(.08,1.35,'#7b6047',0,.55,0);k.box(2.05,.10,.07,'#8d7054',1,.92,0,0,0,(L.at(ox+cos(d)*2,oz+sin(d)*2)-y)/2).box(2.05,.10,.07,'#8d7054',1,.50,0,0,0,(L.at(ox+cos(d)*2,oz+sin(d)*2)-y)/2)}
  return {geo:k.geo(),smoke:new V3(2.6,7.2,-1.7).applyAxisAngle(new V3(0,1,0),CABIN.ry).add(new V3(CABIN.x,cy,CABIN.z))};
};
const makeDeer=()=>{const k=new Kit(),g=[],part=(id,f)=>{const a=k.p.length/3;f();for(let i=a;i<k.p.length/3;i++)g.push(id)},S=new THREE.SphereGeometry(1,9,7),c='#a9764a',d='#83563a',w='#d9c7a8';
  part(0,()=>{k.add(S,c,0,1.12,-.05,0,0,0,.24,.27,.62).add(S,c,0,1.14,.36,0,0,0,.21,.27,.30).add(S,w,0,1.13,-.62,0,0,0,.13,.17,.10).add(S,w,0,.98,-.02,0,0,0,.18,.17,.44)});
  let n=1;for(const z of [.44,-.46])for(const x of [-.12,.12])part(n++,()=>{k.add(CONE,c,x,.74,z,PI,0,0,.075,.46,.095).add(CONE,d,x,.27,z,0,0,0,.036,.56,.042)});
  part(5,()=>{k.add(CONE,c,0,1.50,.68,.42,0,0,.105,.72,.12).add(S,c,0,1.86,.92,.35,0,0,.10,.115,.21).add(S,d,0,1.80,1.09,0,0,0,.055,.055,.06);for(const s of [-1,1]){k.add(S,c,s*.16,1.96,.80,0,0,s*.5,.10,.045,.035);k.add(CONE,'#b79b74',s*.10,2.14,.80,-.2,0,-s*.35,.016,.40,.016).add(CONE,'#b79b74',s*.21,2.40,.74,-.5,0,-s*.5,.013,.32,.013).add(CONE,'#b79b74',s*.18,2.26,.90,.9,0,-s*.2,.011,.22,.011)}});
  const o=new THREE.InstancedBufferGeometry(),b=k.geo();for(const n of ['position','normal','color'])o.setAttribute(n,b.attributes[n]);o.setAttribute('aL',new THREE.Float32BufferAttribute(g,1));return o};

/* --------------------------------------------------------- colour script */
// The light of the year, painted date by date like the colour script of an animated film. Everything between two dates is blended.
// date, sun height, sun bearing (0 is straight ahead from the lake), sun, ambient, sky top, middle, horizon, glow, haze, mist, clouds, lit cloud, cloud shade, overcast, stars
const LIGHT=[
 [1,4,   10,-20,'#ffc07c',2.60,'#7fa4dc',.62,'#3370b0','#9ab8d0','#ffdcc0','#ffa868',.58,.0010,.5,1,'#ffeed8','#98a6bc',0,0],
 [1,10,  16,-36,'#ffeac8',1.60,'#82ace8',.60,'#2668b4','#76b0da','#dfeaee','#ffeac4',.22,.0008,.4,1,'#ffffff','#93afcc',0,0],
 [1,17,  12,-28,'#e8ecf2',.70, '#a4b4c6',.80,'#7488a0','#9dacbb','#c9d2d8','#ffffff',.12,.0026,1.5,.5,'#e4e9ee','#8f9cac',.92,0],
 [1,24,  15,-34,'#ffe4b8',1.80,'#82ace8',.61,'#2a69b4','#7ab2da','#e0eaee','#ffe2b4',.26,.0009,.5,1,'#ffffff','#94afcb',0,0],
 [2,1,   11,-22,'#ffc488',2.40,'#86a8dc',.62,'#3672b0','#9cbad0','#ffdcc2','#ffac70',.55,.0010,.7,1,'#fff0dc','#98a7bd',0,0],
 [2,6,    2,-20,'#ff9f68',.65, '#7f9ccb',.52,'#214a8a','#5f8dba','#f7bd94','#ff8d50',.50,.0012,1.0,1,'#f2b090','#5c749c',0,.1],
 [2,9,   20,-10,'#a4c2ff',.45, '#5a82c0',.46,'#091c48','#183c70','#3e6c92','#a8c8ff',.10,.0011,.8,.6,'#84a2cc','#28456e',0,1],
 [2,12,   3,-8,'#ffa878',.40, '#7e9cca',.52,'#2a5698','#7099c0','#ffc6a4','#ff9e68',.42,.0012,1.3,1,'#ffc8aa','#7387a9',0,.2],
 [2,18,  20,-38,'#ffeac6',1.90,'#8cb2e4',.62,'#2a6ab4','#78b2da','#e0ebee','#ffe8c0',.24,.0009,.5,1,'#ffffff','#94aeca',0,0],
 [3,1,   14,-24,'#fff0d8',1.00,'#b2c0c8',.78,'#88a0ae','#aebcc0','#d6d8d0','#fff2d8',.32,.0026,3.2,.6,'#eeece6','#a7b0b6',.65,0],
 [3,10,  18,-30,'#ffe6be',1.80,'#a2b8cc',.66,'#4a82b6','#92bace','#e6e4d8','#ffe0ac',.36,.0014,1.4,.9,'#fff8ec','#9aacbd',.15,0],
 [3,20,  22,-36,'#ffeecc',2.10,'#a4c0dc',.65,'#2c6cb4','#76b0d8','#dce6e4','#ffe4b0',.26,.0009,.7,1,'#ffffff','#94aec8',0,0],
 [3,29,  16,-26,'#f2eee4',.75, '#acb8c0',.82,'#8296a4','#a2b0b8','#c8d0d0','#f6f0e4',.18,.0022,2.0,.6,'#e6e8e8','#9ca6ae',.85,0],
 [4,6,   30,-44,'#fff0ce',2.25,'#a4c6e4',.65,'#2166b6','#6caedd','#d2e6ea','#ffe6b4',.20,.00070,.40,1,'#ffffff','#8fafcb',0,0],
 [4,16,  14,-24,'#ffcc80',2.40,'#acbcca',.61,'#3272ae','#94bac8','#ffe0b0','#ffb05c',.56,.00095,.60,1,'#fff0d2','#96a6b8',0,0],
 [4,26,  36,-34,'#fff2d2',2.35,'#a6c8e6',.65,'#1f62b4','#62a8de','#cce4ec','#ffeabc',.18,.00062,.15,1,'#ffffff','#8fafcd',0,0],
 [5,6,   12,-22,'#ffc678',2.40,'#aabac8',.61,'#3070ae','#92bac8','#ffdea4','#ffb054',.58,.00088,.50,1,'#ffebc6','#90a0b6',0,0],
 [5,10,   1,-22,'#ff8f50',.75, '#7090bd',.50,'#1c427f','#5080ae','#f3ac80','#ff8446',.50,.00095,.9,1,'#e8a086','#4c6892',0,.15],
 [5,14,  24,-10,'#a4c2ff',.55, '#4a74b4',.42,'#081a40','#143765','#33658a','#a4c6ff',.09,.0010,.9,.6,'#7a9aca','#223d63',0,1],
 [5,18,   4,-4,'#ffb67e',.45, '#7e9ec8',.52,'#2c5c9e','#82acca','#ffd0a4','#ffa262',.40,.0011,1.2,.9,'#ffd8ba','#8092b0',0,.12],
 [5,26,  34,-40,'#fff0cc',2.35,'#a0c6e6',.65,'#1d62b8','#5fa8e0','#cde5ec','#ffe4ae',.20,.00060,.15,1,'#ffffff','#8fb0cf',0,0],
 [6,8,   16,-22,'#ffca76',2.40,'#a9b9c8',.62,'#2f6fae','#8fb9c8','#ffe0a4','#ffb454',.58,.00080,.40,1,'#ffeac4','#8e9eb4',0,0],
 [6,20,  46,-28,'#fff4dc',2.45,'#a8cdea',.66,'#1759b0','#55a2de','#c4e2ee','#fff0c8',.16,.00055,.05,1,'#ffffff','#8db1d2',0,0],
 [7,2,   18,-26,'#ffd084',2.40,'#a6bcd0',.63,'#2a6bb0','#86b6d0','#ffe2ac','#ffba60',.50,.00075,.30,1,'#ffedcc','#8ea2ba',0,0],
 [7,15,  34,-52,'#fff0cc',2.35,'#9fc4e6',.66,'#1d62b8','#5fa8e0','#cfe6ec','#ffe2a8',.20,.00060,.10,1,'#ffffff','#8fb0cf',0,0],
 [8,2,   46,-24,'#fff4dc',2.45,'#a8cdea',.66,'#1759b0','#55a2de','#c4e2ee','#fff0c8',.16,.00055,.05,1,'#ffffff','#8db1d2',0,0],
 [8,11,  15,-22,'#ffc873',2.35,'#a9b8c8',.62,'#2f6fae','#8fb9c6','#ffdf9f','#ffb552',.60,.00085,.45,1,'#ffe9c2','#8d9db4',0,0],
 [8,15,   1,-22,'#ff8a4a',.75, '#6f8fbd',.50,'#1a3f7d','#4e80ad','#f3a878','#ff7f3e',.50,.00095,.9,1,'#e59a80','#4a6590',0,.15],
 [8,18,  12,-16,'#8fb4ff',.10, '#4a74b4',.40,'#0a1d47','#17396b','#3f6d8e','#7fb0ff',.05,.0010,1.0,.7,'#5b7ba6','#223d63',0,1],
 [8,23,  27,-8,'#a9c6ff',.62, '#4a74b4',.42,'#081a40','#143765','#33658a','#a8c8ff',.10,.0010,.9,.6,'#7f9fca','#223d63',0,1],
 [8,27,   3,-2,'#ffb27a',.35, '#7c9cc6',.50,'#2a5a9c','#7fa9c8','#ffcfa2','#ff9f5c',.40,.0011,1.3,.9,'#ffd6b4','#7d8fae',0,.15],
 [9,3,   27,-46,'#ffedc4',2.30,'#a3c4e2',.64,'#2366b6','#6caedd','#d6e8e8','#ffe0a4',.22,.00070,.40,1,'#ffffff','#8fafcb',0,0],
 [9,18,  36,-28,'#fff1d0',2.35,'#a6c6e4',.64,'#1f60b2','#62a6dc','#cfe3ea','#ffe6b0',.18,.00065,.15,1,'#ffffff','#8fafcb',0,0],
 [9,27,  17,-22,'#ffce82',2.45,'#aebfca',.60,'#2f70ad','#98bacb','#ffe0b8','#ffac58',.55,.00085,.45,1,'#fff0d0','#98a7b8',0,0],
 [10,7,  12,-19,'#ffbf6c',2.70,'#b3bcc4',.58,'#3272ab','#9fb9cb','#ffdcb0','#ff9e48',.70,.00100,.55,1,'#ffeac4','#9ba2ae',0,0],
 [10,16, 29,-40,'#ffeabf',2.35,'#a8c2dc',.62,'#2567b2','#72add6','#dde6de','#ffdc9a',.26,.00080,.35,1,'#ffffff','#93aec8',0,0],
 [10,26, 11,-24,'#ffba72',2.30,'#aab4c0',.58,'#3c73a4','#a0b9bb','#ffd9a4','#ff9f4c',.58,.00120,1.0,1,'#ffe2c0','#949cab',0,0],
 [11,4,  13,-26,'#ffe0b6',1.35,'#b0bbc2',.70,'#7b9cb2','#aebdbf','#e2dcca','#ffe0b0',.42,.0020,2.3,.8,'#f6ece0','#a3acb2',.35,0],
 [11,11, 14,-20,'#fff0d8',.95, '#b6c0c4',.78,'#8fa3ad','#b3bdbd','#d8d6ca','#fff0d2',.34,.0029,3.6,.5,'#eeeae2','#a9b0b4',.75,0],
 [11,19, 12,-26,'#eee9e2',.60, '#aab6c2',.82,'#8496a5','#a4b0b9','#c6ccce','#f4efe6',.18,.0025,2.4,.5,'#e2e4e6','#9aa4ae',.95,0],
 [11,25,  9,-20,'#ffc89a',1.70,'#a4b6d0',.66,'#4f83b8','#a3c0d0','#ffdcbe','#ffb27a',.50,.0014,1.4,.9,'#fff0e2','#97a5bc',.15,0],
 [12,1,  17,-38,'#ffe9c4',1.70,'#8ab0e4',.62,'#2c6cb4','#7db3d8','#e2ebec','#ffe6b8',.24,.0009,.5,1,'#ffffff','#94aec9',0,0],
 [12,6.4,13,-24,'#ffd49a',2.20,'#a4b9d2',.62,'#3c79b4','#97bdd0','#ffe6c0','#ffc070',.50,.0010,.8,1,'#fff4e2','#98a8bd',0,0],
 [12,10, 12,-30,'#e8ecf2',.70, '#a4b4c6',.80,'#7488a0','#9dacbb','#c9d2d8','#ffffff',.12,.0026,1.5,.5,'#e4e9ee','#8f9cac',.92,0],
 [12,14,  3,-24,'#ff9f68',.70, '#7f9ccb',.52,'#214a8a','#5f8dba','#f7bd94','#ff8d50',.50,.0012,1.1,1,'#f2b090','#5c749c',0,.1],
 [12,15.4, -1,-20,'#c9a898',.14,'#6f93c4',.48,'#163a72','#3f719f','#a9b4b8','#f0b48c',.24,.0011,1.0,.9,'#a7a5b4','#3f5f88',0,.55],
 [12,17, 10,-14,'#8fb4ff',.10, '#5a82c0',.44,'#0b2150','#1c4377','#4a7698','#8ab6ff',.06,.0011,.9,.6,'#6b8ab2','#28456e',0,1],
 [12,19.6,24,-8,'#b2ccff',.62,'#5a82c0',.46,'#091c48','#183c70','#3e6c92','#b0ccff',.12,.0011,.8,.6,'#8aa8d2','#28456e',0,1],
 [12,21,  2,-6,'#ffa878',.35, '#7e9cca',.52,'#24508f','#6d97bf','#ffc4a0','#ff9a62',.42,.0012,1.3,1,'#ffc6a6','#6f83a6',0,.2],
 [12,21.9,8,-15,'#ffb47c',1.95,'#7f9fd6',.62,'#3a72b2','#93b8d0','#ffd8b8','#ffa464',.58,.0012,1.2,1,'#ffe6d2','#8f9fba',0,0],
 [12,23, 17,-36,'#ffe6bc',1.62,'#82ace8',.60,'#2668b4','#76b0da','#dfeaee','#ffe8bc',.22,.0008,.4,1,'#ffffff','#93afcc',0,0],
 [12,24.2,13,-24,'#ffcf90',2.45,'#86aadf',.62,'#3472b2','#98bad4','#ffe0c4','#ffb070',.55,.0009,.7,1,'#fff4e0','#97a7bf',0,0],
 [12,25,  9.5,-19,'#ffb765',2.85,'#7da3dd',.64,'#3370b0','#9db8d0','#ffd9ba','#ffa25a',.62,.00095,.32,1,'#ffecd0','#98a5bb',0,0]];
// date, grass dark, light and dry, autumn litter, snow on the ground, ice, falling leaves, falling snow, flowers, wind
const SEASON=[
 [1,8,'#55573a','#786f4b','#887a58',.7,1,1,0,.45,0,.7],[1,17,'#55573a','#786f4b','#887a58',.7,1,1,0,1,0,1],[1,25,'#55573a','#786f4b','#887a58',.7,1,1,0,.1,0,.6],[2,20,'#55573a','#786f4b','#887a58',.7,.96,1,0,.35,0,.7],
 [3,6,'#55573a','#786f4b','#887a58',.75,.72,.8,0,.12,0,.8],[3,17,'#575b38','#7c7649','#8d7f57',.75,.38,.35,0,0,0,.9],[3,27,'#566236','#7d8348','#948a56',.65,.06,.05,0,0,0,.9],[4,8,'#4f6c34','#7c9447','#9e9a55',.45,0,0,0,0,.35,.85],
 [4,24,'#43702f','#789f42','#a5a852',.2,0,0,0,0,.9,.8],[5,20,'#396b30','#70993f','#a5aa54',.03,0,0,0,0,1.1,.75],[6,15,'#366632','#6c9340','#a6a656',0,0,0,0,0,1.1,.75],
 [7,15,'#376334','#6f9142','#aaa45a',0,0,0,0,0,1,.75],[8,28,'#3d6332','#7b9443','#b3a254',0,0,0,0,0,.85,.7],[9,20,'#56752a','#a2a53c','#cda94a',.10,0,0,.08,0,.35,.85],
 [10,5,'#6b752c','#b3a03c','#d09c42',.45,0,0,.5,0,.1,1],[10,20,'#73702e','#b1933c','#c98f42',.9,0,0,1,0,0,1.1],[11,5,'#6b6836','#9d8846','#ac8f52',1,0,0,.7,0,0,.8],[11,17,'#5f5f38','#86794a','#97845a',.95,.0,.0,.10,.15,0,.6],
 [11,22,'#5a5a38','#7d7249','#8d7d58',.9,.30,.1,0,.8,0,.8],[11,27,'#5a5a38','#7d7249','#8d7d58',.85,.52,.4,0,.35,0,.6],[12,4,'#55573a','#786f4b','#887a58',.8,.62,.6,0,.55,0,.8],[12,10,'#55573a','#786f4b','#887a58',.75,.82,.85,0,1,0,1.1],
 [12,15,'#55573a','#786f4b','#887a58',.7,.90,.95,0,.25,0,.5],[12,20,'#55573a','#786f4b','#887a58',.7,.94,1,0,.6,0,.7],[12,22,'#55573a','#786f4b','#887a58',.7,.98,1,0,.3,0,.6],[12,25,'#55573a','#786f4b','#887a58',.7,1,1,0,.28,0,.6]];
// Flattens a table into numbers once: colours become linear and carry their strength.
const flatten=(t,shape)=>t.map(k=>{const o=[dayNo(k[0],1)+k[1]-1];let i=2;for(const s of shape){if(s==='n')o.push(k[i++]);else{const c=T.lin(k[i++]),f=s==='c'?1:k[i++];o.push(c.r*f,c.g*f,c.b*f)}}return o});
// After the last date of the year comes the first one again.
const mixKeys=(keys,d,out)=>{const n=keys.length;let i=n-1;while(i>=0&&d<keys[i][0])i--;const a=keys[(i+n)%n],b=keys[(i+1)%n],k=smooth(i<0?a[0]-YEAR:a[0],i===n-1?b[0]+YEAR:b[0],d);for(let j=1;j<a.length;j++)out[j]=a[j]+(b[j]-a[j])*k;return out};

// Hiding the names rebuilds the world, so the date and the camera are carried over.
let carry=null;
WORLDS.push({key:'forest',label:'Forest',bg:'#6fa3bf',fg:'#fff',on:'#173a34',
make(el,P){
  const hid=T.hide,back=carry&&carry.key===P.key&&carry.hide!==T.hide&&performance.now()-carry.at<100?carry:null;carry=null;
  el.classList.add('forest');
  const L=makeLand(),paint=makePaints(),S=T.stage(el,{fov:46,shadows:false}),{r,scene,cam,canvas}=S;
  r.autoClear=true;cam.near=.35;cam.far=4200;canvas.style.touchAction='none';
  const gl2=r.capabilities.isWebGL2,phone=min(innerWidth,innerHeight)<500,first=P.from,end=P.last+1,long=end-first>40,YR=end-first>330&&yearOf(first)!==yearOf(P.last)?{year:'numeric'}:{};   // dates that can come round twice carry their year

  /* The sessions as trees. A day's tokens arrive evenly through that day. */
  const big=P.sessions.reduce((a,s)=>max(a,s.t),0),list=[...P.sessions].sort((a,b)=>b.t-a.t),height=t=>TOP*cbrt(t/big);
  const trees=list.map((s,i)=>{const days=[...s.rows].sort((a,b)=>a.d-b.d),H=height(s.t),d0=days[0].d,rnd=seeded(s.k*131+7),u=rnd(),q0=seasonOf(d0),cold=q0>=dayNo(11,8)||q0<dayNo(3,16);let sum=0;
    const o={id:i,s,H,days,d0,seed:s.k+1,sums:days.map(r=>sum+=r.t),g:0,v:0,glow:0,u,u2:rnd(),u3:rnd()};
    o.kind=cold?(i===0||H>30?2:u<.60?2:u<.76?3:H>7||u>.90?-1:2):H>30?(i%2?0:1):H>19?(u<.45?1:u<.85?0:3):H>7?(u<.40?1:u<.72?-1:u<.86?0:3):H>3.4?(u<.42?1:u<.68?-1:u<.76?2:-2):(u<.62?-2:u<.86?1:2);
    return o});
  const tokensAt=(o,d)=>{let a=0;for(let i=0;i<o.days.length;i++){const k=clamp(d-o.days[i].d);if(!k)break;a+=o.days[i].t*k}return a};
  const totalAt=d=>{let a=0;for(const g of P.days)a+=g.t*clamp(d-g.k);return a};
  // Where they stand: the ten biggest have chosen places, the rest gather into groves that keep the water, paths and views clear.
  const SPOT=[HERO,[92,-84],[-66,-84],[52,-118],[-18,-124],[118,-30],[-104,-40],[-88,34],[98,44],[16,-168],[-44,74],[-126,-96]];
  const rnd=seeded(9),eye=[2,86],seen=[[2,86],[24,92],[10,82],[37,-31],[45,-36],[-10,48],[6,50],[30,84],[36,78],[-20,92],[-6,88],[-20,-22],[-12,-16],[38,6],[34,2],[4,-14],[-52,46],[-40,50],[-34,62]];
  const VIEWS=[[37,-31,92,-84],[-24,-18,-66,-84],[0,-14,23,-40],[34,11,58,-14],[2,86,23,-40]];   // lines of sight kept open
  // A fuller valley, or one that starts before summer, shows more of the camera's places, so more of them are kept clear.
  const LOW=[[27,93,-8,-30],[12,84,14,-50],[37,-31,84,-82],[45,-36,86,-84],[-14,47,6,-34],[4,51,14,-40],[-52,45,26,-60],[-39,51,30,-60],[27,82,50,44],[33,76,56,20],[-24,-18,-76,-72],[-15,-14,-76,-74],[36,14,60,-18],[31,8,56,-20]],AIR=[[-72,74,15],[-52,81,18],[-32,88,22],[-26,96,12],[-8,90,8],[-6,100,15],[0,86,9],[-38,64,15],[-19,72,10],[0,80,6]];
  const open_=trees.length>400||seasonOf(first)<dayNo(7,1)||end-first>200,inAir=(o,x,z)=>open_&&AIR.some(([a,b,h])=>o.H>h-7&&hypot(x-a,z-b)<o.R+6),blocks=o=>open_&&((x,z)=>LOW.some(([a,b,tx,tz])=>{const l=hypot(tx-a,tz-b),ux=(tx-a)/l,uz=(tz-b)/l,k=(x-a)*ux+(z-b)*uz;return k>-2&&k<16+o.H*2&&abs((x-a)*uz-(z-b)*ux)<o.R+2+k*.45})||inAir(o,x,z));
  // In a crowded valley a tree only looks at the big ones and at its own neighbourhood, or finding places would take half a minute.
  const crowded=trees.length>400,TRIES=crowded?max(90,420*400/trees.length|0):420,CELL=10,near_=new Map(),wides=[],spot=(x,z)=>floor(x/CELL)*4096+floor(z/CELL);
  const settle=o=>{if(!crowded)return;if(o.R>4){wides.push(o);return}const k=spot(o.x,o.z);if(near_.has(k))near_.get(k).push(o);else near_.set(k,[o])};
  const gapTo=(o,x,z,f)=>{let near=CELL-4;const look=l=>{for(const t of l){const g=hypot(x-t.x,z-t.z)-(t.R+o.R)*f;if(g<near)near=g}};look(wides);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=near_.get(spot(x+i*CELL,z+j*CELL));if(l)look(l)}return near};
  const wide=o=>o.H*({'-2':.45,'-1':.17,0:.40,1:.32,2:.21,3:.24}[o.kind]);
  for(const o of trees){o.R=wide(o);if(o.id<SPOT.length&&o.H>7&&!inAir(o,...SPOT[o.id])){[o.x,o.z]=SPOT[o.id];settle(o);continue}
    const shut=blocks(o);let best=-1e9,bx=0,bz=0;for(let k=0;k<TRIES;k++){const small=o.H<5.5,a=rnd()*TAU,q=pow(rnd(),small?.55:.62)*(small?128:192),x=cos(a)*q*1.02+4,z=sin(a)*q-(small?4:34);if(z>118)continue;
      if(L.wet(x,z)>.02||L.road(x,z)>.02||lakeAt(x,z)<1.24||L.at(x,z)>58)continue;if(hypot(x-CABIN.x,z-CABIN.z)<9+o.R||hypot(x-BRIDGE.x,z-BRIDGE.z)<9+o.R)continue;
      const dx=x-eye[0],dz=eye[1]-z,dist=hypot(dx,dz),ang=abs(Math.atan2(dx,dz));if(ang<.66&&dist<30+o.H*3.2||ang<.60&&dist<112&&o.H>9)continue;if(o.H>2.4&&VIEWS.some(([ax,az,tx,tz])=>{const vx=tx-ax,vz=tz-az,m=vx*vx+vz*vz,k=((x-ax)*vx+(z-az)*vz)/m;return k>-.05&&k<.9&&hypot(x-ax-vx*k,z-az-vz*k)<o.R+5+k*9}))continue;
      let sc=noise(x*.05+5,z*.05)*(small?5:4)+rnd()*2.5,ok=true;for(const [a,b] of seen)if(hypot(x-a,z-b)<o.R+4.5){ok=false;break}if(!ok||shut&&shut(x,z))continue;
      let near=1e9;if(crowded)near=gapTo(o,x,z,small?.72:.80);else for(const t of trees){if(t===o)break;const g=hypot(x-t.x,z-t.z)-(t.R+o.R)*(small?.72:.80);if(g<near)near=g;if(near<0)break}
      if(near<0)sc+=near*4-20;else sc-=abs(near-(small?3:4))*.10;sc-=q*(small?.014:.002);if(L.road(x+3,z)+L.road(x-3,z)+L.road(x,z+3)>0)sc+=small?2.5:-2;if(sc>best){best=sc;bx=x;bz=z}}
    o.x=bx;o.z=bz;settle(o)}
  for(const o of trees)o.y=L.at(o.x,o.z)-.12;
  const N=trees.length,TW_=min(N,1024),TL=Math.ceil(N/TW_),cell=(row,i)=>((row*TL+floor(i/TW_))*TW_+i%TW_)*4,tdata=new Float32Array(TW_*TL*16),treeT=new THREE.DataTexture(tdata,TW_,TL*4,THREE.RGBAFormat,THREE.FloatType);treeT.magFilter=treeT.minFilter=THREE.NearestFilter;
  const AUT={'-2':['#d08a24','#c0551f'],'-1':['#f3b81f','#f7cf3a'],0:['#b8641f','#d08a2c'],1:['#cf2f16','#ee7a1a'],2:['#000','#000'],3:['#000','#000']},SWAY={'-2':.012,'-1':.020,0:.007,1:.010,2:.010,3:.012};
  for(const o of trees){const c=T.lin(AUT[o.kind][0]).lerp(T.lin(AUT[o.kind][1]),o.u2),i=o.id;tdata.set([o.x,o.y,o.z,0],cell(0,i));tdata.set([c.r,c.g,c.b,o.kind],cell(2,i));tdata.set([1,SWAY[o.kind],BARK[o.kind]+o.u3*.42,0],cell(3,i))}
  const rich=(phone?.62:1)*(N<15?2.6:N<60?1.7:1),grown=growTrees(trees,rich,phone?1:0);

  /* Pictures shared by the shaders */
  const dtex=(d,w,h,type,o={})=>{const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat,type);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;Object.assign(t,o);t.needsUpdate=true;return t};
  const mips={generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter};
  const noiseT=dtex(paint.noise,256,256,THREE.UnsignedByteType,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,...mips}),leafT=dtex(paint.leaf,paint.leafW,paint.leafH,THREE.UnsignedByteType,{...mips,anisotropy:2}),landT=dtex(L.px,GRID,GRID,THREE.HalfFloatType),cloudT=dtex(paint.cloud,paint.cloudW,paint.cloudH,THREE.UnsignedByteType,{wrapS:THREE.RepeatWrapping});
  const RT=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,...o});
  const shadowRT=RT(2048,2048,{depthBuffer:true,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});shadowRT.depthTexture=new THREE.DepthTexture(2048,2048,THREE.UnsignedIntType);
  const splatRT=RT(512,512),mirrorRT=RT(8,8,{depthBuffer:true}),oldRT=RT(8,8),q1=RT(4,4),q2=RT(4,4),q3=RT(4,4);
  let mainRT=null;
  const u=v=>({value:v}),v3=()=>u(new V3());
  const U={uSun:u(new V3(0,1,0)),uSunC:v3(),uAmb:v3(),uBounce:v3(),uTop:v3(),uMid:v3(),uHor:v3(),uGlow:v3(),uFogD:u(.001),uMist:u(0),uSnow:u(0),uTime:u(0),uClip:u(0),uNight:u(0),uGust:u(1),uNoise:u(noiseT),uLand:u(landT),uShadow:u(shadowRT.depthTexture),uSplat:u(splatRT.texture),uShadowM:u(new THREE.Matrix4()),
    uGrassA:v3(),uGrassB:v3(),uGrassC:v3(),uDirt:u(new V3().copy(T.lin('#8a6a44'))),uLitter:u(0),uTree:u(treeT),uTreeN:u(new THREE.Vector2(TW_,TL)),uLeaf:u(leafT)};
  for(const c of ['uDirt'])U[c].value.set(...T.lin('#94734a').toArray());
  const pal=a=>u(a.map(c=>new V3(...T.lin(c).toArray())));
  const mats=[],mat=(vs,fs,uniforms={},o={})=>{const m=new THREE.ShaderMaterial({uniforms:{...U,...uniforms},vertexShader:vs,fragmentShader:fs,extensions:{derivatives:true},...o});mats.push(m);return m};
  const D2=THREE.DoubleSide,DEPTH={defines:{DEPTH:1},side:D2};
  const shade=new THREE.Scene(),flat=new THREE.Scene(),mesh=(g,m,to=scene)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;to.add(o);return o};
  const summer=pal(['#6c9a38','#94b247','#4f7f2e','#5f8f34','#24553f','#437452']),bark=pal(['#5a4636','#6b5848','#d8d3c8','#6a5344','#6a5140','#5a4a42']);
  const woodM=mat(WOOD_V,WOOD_F,{uBark:bark}),woodA=mesh(grown.wood,woodM),woodB=mesh(grown.lean,woodM);woodB.visible=false;mesh(grown.lean,mat(WOOD_V,WOOD_F,{uBark:bark},DEPTH),shade);
  mesh(grown.leaf,mat(LEAF_V,LEAF_F,{uSummer:summer},{side:D2,alphaToCoverage:gl2,defines:gl2?{SOFT:1}:{}}));mesh(grown.leaf,mat(LEAF_V,LEAF_F,{uSummer:summer},DEPTH),shade);

  /* Land, far ridges, sky */
  const lg=new THREE.BufferGeometry(),lp=new Float32Array(GRID*GRID*3),ix=[];for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++){const q=j*GRID+i;lp.set([L.axis[i],L.h[q],L.axis[j]],q*3);if(i<GRID-1&&j<GRID-1)ix.push(q,q+GRID,q+1,q+1,q+GRID,q+GRID+1)}
  lg.setAttribute('position',new THREE.BufferAttribute(lp,3));lg.setIndex(ix);lg.computeVertexNormals();
  const ringT=dtex(new Uint8Array(1024),256,1,THREE.UnsignedByteType),ring=new THREE.Vector4(0,0,1,0);
  mesh(lg,mat(LAND_V,LAND_F,{uRing:u(ring),uRings:u(ringT)}));
  {const p=[],a=[],id=[],M=220,rows=5;[[470,70,60],[720,120,95],[1080,190,150],[1550,300,240],[2100,470,330]].forEach(([R,h,amp],l)=>{const b=p.length/3;for(let i=0;i<=M;i++){const t=i/M*TAU,c=cos(t),s=sin(t),q=(k,o)=>noise(c*k+20+l*9,s*k+20+o),y=h*(.35+.65*q(2.2,l))+amp*(q(5,l*3)*.8+q(13,l)*.24+q(31,l)*.07)-(l<2?20:0);const gap=1-.42*exp(-pow((((t+PI/2+PI)%TAU)-PI)/.42,2))*(l<3?1:.2);
    for(let k=0;k<rows;k++){const f=k/(rows-1);p.push(c*R*(1+.10*(f-1)*-0+ .16*f),T.mix(-26,y*gap,f),s*R*(1+.16*f));a.push(f,l)}}
    for(let i=0;i<M;i++)for(let k=0;k<rows-1;k++){const q=b+i*rows+k,w=q+rows;id.push(q,w,q+1,q+1,w,w+1)}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aR',new THREE.Float32BufferAttribute(a,2));g.setIndex(id);g.computeVertexNormals();const n=g.attributes.normal;for(let i=0;i<n.count;i++)if(n.getX(i)*p[i*3]+n.getZ(i)*p[i*3+2]>0)n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i));mesh(g,mat(RIDGE_V,RIDGE_F,{},{side:D2}))}
  const skyU={uCloudT:u(cloudT),uCLit:v3(),uCDark:v3(),uCloud:u(1),uOver:u(0),uStar:u(0),uDrift:u(0)};
  const sky=mesh(new THREE.SphereGeometry(10,40,24),mat(SKY_V,SKY_F,skyU,{side:THREE.BackSide,depthWrite:false}));sky.renderOrder=5;

  /* Water */
  const mirrorM=new THREE.Matrix4(),waterU={uMirror:u(mirrorM),uMirrorT:u(mirrorRT.texture),uIce:u(0),uMirrorOn:u(1)},wet=new THREE.Group();scene.add(wet);
  {const g=new THREE.CircleGeometry(1,64);g.rotateX(-PI/2);g.scale(LAKE.a*1.35,1,LAKE.b*1.4);g.translate(LAKE.x,0,LAKE.z);g.setAttribute('aF',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));const m=mat(WATER_V,WATER_F,waterU,{transparent:true});mesh(g,m,wet).renderOrder=6;
   for(const w of L.water){const p=[],f=[],id=[];w.forEach(([x,z,y],i)=>{const a=w[max(0,i-1)],b=w[min(w.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/l,nz=(b[0]-a[0])/l;for(let k=0;k<5;k++){const e=(k/4-.5)*9;p.push(x+nx*e,min(y,i<3?0:y)-(lakeAt(x,z)<1?.02:0),z+nz*e);f.push(i*2.5,.51+k/4*.98)}if(i)for(let k=0;k<4;k++){const q=i*5+k;id.push(q-5,q,q-4,q-4,q,q+1)}});
    const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.Float32BufferAttribute(p,3));s.setAttribute('aF',new THREE.Float32BufferAttribute(f,2));s.setIndex(id);mesh(s,mat(WATER_V,WATER_F,waterU,{transparent:true,side:D2}),wet).renderOrder=7}}

  /* Built things, animals, small life */
  const props=makeProps(L,seen);mesh(props.geo,mat(PROP_V,PROP_F));mesh(props.geo,mat(PROP_V,PROP_F,{},DEPTH),shade);
  const inst=(base,n,attrs)=>{const g=new THREE.InstancedBufferGeometry();for(const [k,s,a] of base)g.setAttribute(k,new THREE.Float32BufferAttribute(a,s));for(const [k,s,a,dyn] of attrs){const b=new THREE.InstancedBufferAttribute(a,s);if(dyn)b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b)}g.instanceCount=n;return g};
  const quad=['position',3,[-.5,-.5,0,.5,-.5,0,.5,.5,0,-.5,-.5,0,.5,.5,0,-.5,.5,0]],randoms=(n,s)=>{const a=new Float32Array(n*4),q=seeded(s);for(let i=0;i<a.length;i++)a[i]=q();return a};
  const near=new THREE.Group();scene.add(near);
  const blades=(n,tuft,segs)=>{const b=[],ix=[];for(let k=0;k<tuft;k++){const a=(k+.37*(k%2))/tuft;if(segs===1)b.push(a,-1,0,a,1,0,a,0,1);else{const q=b.length/3;b.push(a,-1,0,a,1,0,a,-.72,.45,a,.72,.45,a,0,1);ix.push(q,q+1,q+2,q+1,q+3,q+2,q+2,q+3,q+4)}}const g=inst([['aB',3,b],['position',3,b]],n,[['aG',4,randoms(n,n)]]);if(ix.length)g.setIndex(ix);g.full=n;return g};
  const grass=[[phone?7000:16000,5,2,38,.50,.027,0],[phone?11000:26000,6,1,200,.74,.080,18]].map(([n,k,s,span,tall,w,hole])=>{const m=mat(GRASS_V,FLAT_F,{uMid2:u(new THREE.Vector2()),uSpan:u(span),uTall:u(tall),uWide:u(w),uHole:u(hole)},{side:D2});m.geo=mesh(blades(n,k,s),m,near).geometry;return m});
  const flowerM=mat(FLOWER_V,FLOWER_F,{uMid2:u(new THREE.Vector2()),uSpan:u(70),uBloom:u(1)},{side:D2}),flowers=mesh(inst([quad],phone?2200:5200,[['aG',4,randoms(5200,3)]]),flowerM,near);
  const airs=[[phone?500:1100,[60,26,60]],[phone?1600:3800,[56,30,56]],[phone?260:520,[70,10,56]]].map(([n,box],i)=>{const m=mat(AIR_V,AIR_F,{uMode:u(i),uAmount:u(0),uBox:u(new V3(...box)),uBoxC:v3(),uLeafA:u(new V3(...T.lin('#d4481c').toArray())),uLeafB:u(new V3(...T.lin('#f2b02c').toArray())),uFell:v3()},{side:D2,transparent:i>0,depthWrite:i===0});const o=mesh(inst([quad],n,[['aG',4,randoms(n,i+11)]]),m,near);o.renderOrder=9;return o});
  const smoke=mesh(inst([quad],34,[['aG',4,Float32Array.from({length:136},(_,i)=>i%4?.5:i/136)]]),mat(SMOKE_V,SMOKE_F,{uFrom:u(props.smoke)},{transparent:true,depthWrite:false}),near);smoke.renderOrder=8;
  const burst={uFrom:u(new THREE.Vector4(0,0,0,1)),uAge:u(9),uTint:v3()},burstO=mesh(inst([quad],110,[['aG',4,randoms(110,41)]]),mat(BURST_V,SMOKE_F,burst,{transparent:true,depthWrite:false}),near);burstO.renderOrder=8;
  const DEER=4,dA=new Float32Array(DEER*4),dB=new Float32Array(DEER*4),dg=makeDeer();dg.setAttribute('iA',new THREE.InstancedBufferAttribute(dA,4));dg.setAttribute('iB',new THREE.InstancedBufferAttribute(dB,4));dg.instanceCount=DEER;mesh(dg,mat(BEAST_V,BEAST_F));mesh(dg,mat(BEAST_V,BEAST_F,{},DEPTH),shade);
  const deer=[[-34,-30],[-29,-34],[-39,-37],[8,58]].map(([x,z],i)=>({x,z,a:i*2.1,ph:0,sp:0,eat:0,eatTo:1,wait:1+i*1.7,home:[x,z],go:null,step:0,big:[1.12,.95,.72,1][i],r:seeded(i+50)}));
  const BIRDS=26,bA=new Float32Array(BIRDS*4),bB=new Float32Array(BIRDS*4),bg=inst([['position',3,[0,0,.42,-.09,0,-.1,.09,0,-.1, 0,0,-.1,-.1,0,-.46,.1,0,-.46, 0,.02,.30,0,.02,-.20,.95,.05,-.16, 0,.02,.30,-.95,.05,-.16,0,.02,-.20]]],BIRDS,[['iA',4,bA,1],['iB',4,bB,1]]);mesh(bg,mat(BIRD_V,FLAT_F,{},{side:D2}));
  const PRINTS=260,pA=new Float32Array(PRINTS*4),pg=inst([quad],PRINTS,[['iA',4,pA,1]]),prints=mesh(pg,mat(PRINT_V,PRINT_F,{},{transparent:true,depthWrite:false,side:D2}),near);prints.renderOrder=4;let pn=0;
  const print=(x,z,a,s)=>{pA.set([x,z,a,s],pn*4);pn=(pn+1)%PRINTS;pg.attributes.iA.needsUpdate=true};
  const splat=new THREE.Scene();mesh(inst([quad],N,[['aI',1,Float32Array.from({length:N},(_,i)=>N-1-i)]]),mat(SPLAT_V,SPLAT_F,{},{transparent:true,depthTest:false,depthWrite:false}),splat);

  /* Wooden signs by the biggest trees */
  const signs=[],signTex=t=>{const w=1024,h=400,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),q=seeded(t.length+3);
    for(let i=0;i<3;i++){x.fillStyle=['#a87c50','#9c7147','#b08558'][i];x.fillRect(0,i*h/3,w,h/3-3)}x.globalAlpha=.16;for(let i=0;i<170;i++){x.strokeStyle=q()<.5?'#4a2d15':'#e0b988';x.lineWidth=1+q()*3;const y=q()*h;x.beginPath();x.moveTo(q()*w,y);x.bezierCurveTo(q()*w,y+8,q()*w,y-8,q()*w,y+q()*6);x.stroke()}x.globalAlpha=1;
    x.fillStyle='#2a190c';x.textAlign='center';x.textBaseline='middle';const words=t.split(' ');let f=112,lines;for(;;){x.font=`700 ${f}px "Instrument Sans",Arial`;lines=[''];for(const w0 of words){const n=lines[lines.length-1],m=n?n+' '+w0:w0;if(x.measureText(m).width>w-90&&n)lines.push(w0);else lines[lines.length-1]=m}if(lines.length<3&&lines.every(l=>x.measureText(l).width<w-80)||f<44)break;f-=6}
    lines.slice(0,3).forEach((l,i)=>{x.fillText(l,w/2,h/2+(i-(lines.length-1)/2)*f*1.12+4)});const o=new THREE.CanvasTexture(c);o.anisotropy=8;return o};
  const SIGN_F=`${COMMON}uniform sampler2D uText;varying vec3 vN,vW;varying vec2 vU;void main(){vec3 c=texture2D(uText,vU).rgb;c=c*c;float sh=shadeN(vW+vN*.1),d=max(dot(vN,uSun),0.)*sh;vec3 o=c*(uAmb*1.05+uSunC*(d*.9+.20))+c*vec3(1.,.7,.35)*uNight*.5;gl_FragColor=store(haze(o,vW));}`;
  for(const o of trees.slice(0,10)){if(o.H<6)break;const s=clamp(o.H/20,.62,1.9),dx=eye[0]-o.x,dz=eye[1]-o.z,l=hypot(dx,dz),d=o.H*.045+s*2.4+.6,side=o.id===0?.55:.35,a=Math.atan2(dx,dz)+side,x=o.x+sin(a)*d,z=o.z+cos(a)*d,y=L.at(x,z);
    const k=new Kit();k.x=[0,0,1];k.at(x,y,z,a-side*.6,s);for(const e of [-1,1])k.box(.13,2.1,.13,'#6b4a30',e*1.0,.8,-.09,0,0,e*.02);k.box(2.55,.98,.09,'#8b6440',0,1.38,0);k.box(2.75,.10,.34,'#5e4029',0,1.93,0);
    const g=k.geo(),pl=new THREE.PlaneGeometry(2.5,.95);pl.applyMatrix4(new THREE.Matrix4().makeTranslation(0,1.38,.052).premultiply(k.m));
    const grp=new THREE.Group();scene.add(grp);mesh(g,mat(PROP_V,PROP_F),grp);mesh(pl,mat('varying vec3 vN,vW;varying vec2 vU;void main(){vN=normalize(normal);vW=position;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',SIGN_F,{uText:u(signTex(T.name(o.s.k)))}),grp);const sh=mesh(g,mat(PROP_V,PROP_F,{},DEPTH),shade);signs.push({o,grp,sh,x,z,r:1.6*s})}

  /* Camera work: a list of slow moves, each tied to a stretch of dates */
  const shot=(a,b,p0,p1,t0,t1,fov)=>({a,b,p0,p1,t0,t1,fov});
  // One move for every stretch of the year, and the year's own places for a few that are used again.
  const FAR=[[-6,15,100],[0,9.5,86],[10,10,-40],[14,14,-46],48],PLAIN=[[27,1.7,93],[12,1.9,84],[-8,9,-30],[14,13,-50],50],SECOND=[[37,2.0,-31],[45,3.6,-36],[84,16,-82],[86,20,-84],52],SHORE=[[-14,1.7,47],[4,2.3,51],[6,10,-34],[14,10,-40],50],
    SIDE=[[-72,15,74],[-32,22,88],[14,4,-34],[24,6,-44],44],HIGH=[[96,40,44],[40,47,66],[14,8,-56],[-6,8,-74],46],REEDS=[[-52,2.6,45],[-39,2.8,51],[26,13,-60],[30,13,-60],52],BANK=[[27,2.4,82],[33,2.2,76],[50,5,44],[56,8,20],46],
    WEST=[[-26,12,96],[-8,8,90],[6,12,-60],[12,16,-60],46],THIRD=[[-24,2.4,-18],[-15,3.4,-14],[-76,18,-72],[-76,22,-74],58],PORCH=[[36,1.8,14],[31,2.3,8],[60,6,-18],[56,8,-20],50],UNDER=[[2,2.0,-14],[-3,2.6,-15],[23,17,-40],[23,31,-41],62],LAST=[[-38,15,64],[0,6.2,80],[14,24,-40],[13,25,-40],52];
  const YEARLY=[[1,3,1,20,WEST],[1,20,2,8,long?THIRD:SECOND],[2,8,2,28,HIGH],[2,28,3,18,BANK],[3,18,4,5,REEDS],[4,5,4,22,FAR],[4,22,5,8,SECOND],[5,8,5,24,SHORE],[5,24,6,12,SIDE],[6,12,7,1,FAR],
    [7,1,8,1,PLAIN],[8,1,8,12,SECOND],[8,12,8,28,SHORE],[8,28,9,20,SIDE],[9,20,10,6,HIGH],[10,6,10,19,FAR],[10,19,11,2,REEDS],[11,2,11,20,BANK],[11,20,12,1,WEST],[12,1,12,9,long?THIRD:SECOND],[12,9,12,20,PORCH],[12,20,12,22,UNDER],[12,22,1,3,LAST]];
  // The last days always belong to the closing view. A stretch cut to almost nothing by either end joins its neighbour.
  const all=[],xmas=utc(yearOf(end-1),12,22),HOME=shot(end-1>=xmas?max(first,xmas):max(first,end-3),end+9,...LAST);
  for(let y=yearOf(first)-1;y<=yearOf(end);y++)for(const [m0,d0,m1,d1,v] of YEARLY){const a=utc(y,m0,d0),b=utc(m1<m0?y+1:y,m1,d1),a1=max(a,first),b1=min(b,HOME.a);if(b1<=a1)continue;
    if(long&&(a1>a||b1<b)&&b1-a1<4){if(all.length){all[all.length-1].b=b1;continue}}all.push(shot(all.length?a1:first,b1,...v))}
  if(long&&all.length>1&&all[0].b-first<4){all.shift();all[0].a=first}
  all.push(HOME);
  // A long history opens on its latest golden October, if enough has grown by then; anything else opens on its last day.
  let gold=null;for(let y=yearOf(first);long&&y<=yearOf(end);y++){const d=utc(y,10,13);if(d>first+(end-first)*.25&&d<HOME.a)gold=d}
  const OPEN=gold?all.find(s=>gold>=s.a&&gold<s.b):HOME,ABOVE=shot(0,1,[12,158,120],[12,158,120],[6,0,-40],[6,0,-40],50);
  const REST=[HOME,shot(0,1,...PORCH),shot(0,1,...UNDER)];   // where the camera wanders once the last day is over
  // Time spent on each day grows with the cube root of its tokens, so big days unroll slowly.
  const span=end-first,table=new Float64Array(span+1),byDay=new Map(P.days.map(g=>[g.k,g.t])),top=max(...P.days.map(g=>g.t));for(let i=0;i<span;i++)table[i+1]=table[i]+.20+cbrt((byDay.get(first+i)||0)/top)*(i>=span-5?1.5:.75);
  const RUN=long?96*sqrt(max(1,span/163)):span>10?52:26,rate=d=>{const i=clamp(floor(d-first),0,span-1);return table[span]/RUN/(table[i+1]-table[i])};

  /* Interface */
  T.el('div','fo-shade',null,el);
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),p1=T.el('p','fo-when','',head),p2=T.el('p','fo-unit',trees.length===1?'The tree is your one session. Every new session grows a tree of its own.':'Every tree in the valley is a session. Twice as tall means eight times the tokens.',head);
  const tools=T.el('div','tools fo-tools',null,el);
  const playB=T.btn('Pause',()=>{setTime(mode==='play'||mode==='back'||mode==='hold'?'stop':now>=end-.01?'back':'play')},tools,'fo-play'),tourB=T.btn('Tour',()=>{T.close();if(user){user=null;cutTo(pick(now))}sync()},tools),aboveB=T.btn('From above',()=>flyTo(poseOf(ABOVE,0)),tools),bigB=T.btn(innerWidth<760?'Biggest':'Biggest tree',()=>{if(now<trees[0].d0+1)seek(end);choose(trees[0])},tools),soundB=T.btn('Sound on',()=>sound(),tools);bigB.setAttribute('aria-label','Biggest tree');
  const strip=T.el('div','fo-strip',null,el),chart=T.el('canvas','',null,strip),lit=T.el('canvas','',null,strip),knob=T.el('i','',null,strip),range=T.el('input','',null,strip);range.type='range';range.min=1;range.max=span;range.step=1;range.setAttribute('aria-label','Date');
  const tip=T.el('div','tip',null,el);tip.hidden=true;const labs=[0,1,2,3,4].map(()=>{const l=T.el('div','fo-lab',null,el);l.hidden=true;l.o=null;l.name=T.el('b','',null,l);l.num=T.el('span','',null,l);return l});
  const seasonCol=day=>{const d=seasonOf(day),k=[[dayNo(1,1),[255,255,255]],[dayNo(3,1),[232,238,242]],[dayNo(3,24),[172,170,128]],[dayNo(4,20),[146,196,92]],[dayNo(7,15),[126,176,70]],[dayNo(9,12),[152,182,72]],[dayNo(10,1),[232,172,48]],[dayNo(10,20),[226,104,36]],[dayNo(11,10),[170,140,112]],[dayNo(11,24),[206,220,232]],[dayNo(12,25),[255,255,255]],[dayNo(12,31)+1,[255,255,255]]];let i=0;while(i<k.length-2&&d>k[i+1][0])i++;const e=clamp((d-k[i][0])/(k[i+1][0]-k[i][0]));return`rgb(${k[i][1].map((v,j)=>T.mix(v,k[i+1][1][j],e)|0).join()})`};
  let W=1,H=1;
  // The chart is drawn twice: faint for days still to come, full for days already grown.
  const drawChart=()=>{const w=strip.clientWidth,h=strip.clientHeight,d=min(devicePixelRatio,2);if(!w)return;const base=h-22,bw=w/span,gap=max(1,bw-(bw>5?2:.5));
    for(const c of [chart,lit]){c.width=w*d;c.height=h*d;const x=c.getContext('2d');x.scale(d,d);x.globalAlpha=c===lit?1:.5;for(let i=0;i<span;i++){const t=byDay.get(first+i)||0,y=max(2,t/top*(base-6));x.fillStyle=seasonCol(first+i);x.fillRect(i*bw,base-(t?y:0),gap,3+(t?y:0))}}
    const x=chart.getContext('2d');x.globalAlpha=1;x.fillStyle='#fff';x.font='600 13px "Instrument Sans",Arial';x.textBaseline='bottom';let lastX=-99,lastR=-99;
    for(let i=0;i<span;i++){const m=new Date((first+i)*864e5).getUTCDate()===1,text=long?(m?T.date(first+i,{day:undefined,year:YR.year&&(yearOf(first+i)!==yearOf(first+i-1))?'numeric':undefined}):null):span>10?(i%7===0?T.date(first+i):null):T.date(first+i,{weekday:'short'}),px=i*bw;if(!text||px-lastX<44||px<lastR+8||px+x.measureText(text).width>w)continue;lastX=px;lastR=px+x.measureText(text).width;x.fillText(text,px,h-1)}};
  let now=T.reduced?end:gold||end,mode=T.reduced?'stop':'hold',holdT=gold?4.2:4.6,user=null,dirty=2,sel=null,hover=null,ringW=0,scrub=0,after=0;
  if(back)({now,mode,holdT,after,user}=back);
  const setTime=m=>{mode=m;after=0;sync()},seek=d=>{now=clamp(d,first,end);mode='stop';after=0;sync()};
  const letGo=()=>keys.clear();addEventListener('blur',letGo);
  const sync=()=>{const going=mode==='play'||mode==='back'||mode==='hold';playB.textContent=going?'Pause':'Play';tourB.setAttribute('aria-pressed',!user)};
  let live=null;
  for(const e of ['input','change'])range.addEventListener(e,()=>{scrub=1.2;seek(first+(+range.value));if(!user&&live!==HOME&&live!==WIDE&&!T.reduced)cutTo(WIDE)});

  /* Moving about */
  const pos=new V3(),look=new V3(),eu=new THREE.Euler(0,0,0,'YXZ'),tmp=new V3(),tmp2=new V3(),keys=new Set();
  let fov=48,shotT=0,fade=0,fly=null,snap=false;const vel=[0,0,0];
  const WIDE=shot(0,1,[-6,9,98],[8,7.5,94],[12,18,-44],[14,18,-44],52);
  const pick=d=>{if(T.reduced)return d>=end-5||!gold?HOME:OPEN;return all.find(s=>d>=s.a&&d<s.b)||HOME};
  const floorY=(x,z)=>max(L.at(x,z),0)+U.uSnow.value*.3;
  // Tall, narrow windows need a wider lens, or a phone would only see a trunk.
  const lens=f=>{const a=W/H,t=Math.tan(f*PI/360);return a>=1.25?f:min(74,2*Math.atan(t*min(1.9,pow(1.25/a,.62)))*180/PI)};
  const poseOf=(s,k)=>{const e=k,p=[0,1,2].map(i=>T.mix(s.p0[i],s.p1[i],e)),t=[0,1,2].map(i=>T.mix(s.t0[i],s.t1[i],e));if(p[1]<30)p[1]+=floorY(p[0],p[2]);const dx=t[0]-p[0],dy=t[1]-p[1],dz=t[2]-p[2];return{p,yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,hypot(dx,dz)),fov:s.fov}};
  const cutTo=s=>{if(live===s)return;live=s;shotT=0;snap=!T.reduced&&fadeOK;if(snap)fade=1};let fadeOK=false;
  const takeOver=()=>{if(user)return user;eu.setFromQuaternion(cam.quaternion);user={x:cam.position.x,y:cam.position.y,z:cam.position.z,yaw:eu.y,pitch:eu.x,fov};live=null;fly=null;if(mode==='hold')mode='back';sync();return user};
  const turn=a=>Math.atan2(sin(a),cos(a));
  const flyTo=o=>{const c=takeOver();if(T.reduced){Object.assign(c,{x:o.p[0],y:o.p[1],z:o.p[2],yaw:o.yaw,pitch:o.pitch,fov:o.fov});return}const d=hypot(o.p[0]-c.x,o.p[1]-c.y,o.p[2]-c.z);fly={k:0,T:clamp(1+d/70,1.1,2.8),a:{...c},b:{x:o.p[0],y:o.p[1],z:o.p[2],yaw:c.yaw+turn(o.yaw-c.yaw),pitch:o.pitch,fov:o.fov},hump:min(26,d*.16)}};
  const riseTilt=h=>-smooth(5,130,h)*.92;
  const rise=f=>{const c=takeOver();fly=null;const g=floorY(c.x,c.z),h0=max(1.6,c.y-g),h1=clamp(h0*f,1.6,175);c.y=g+h1;c.pitch=clamp(c.pitch+riseTilt(h1)-riseTilt(h0),-1.35,1.2)};
  // Picks a view of one tree that few others stand in front of, leaving room for its card.
  const viewTree=o=>{const h=max(1.6,o.H*(o.g||1)),f=48,vt=Math.tan(lens(f)*PI/360),narrow=W<760,room=W>860?.24:0,want=clamp(max(h*.5/(vt*(narrow?.42:.70)),o.R*1.1/(vt*W/H*(narrow?.8:.5)))+o.R*.4,5,260),a0=Math.atan2(cam.position.x-o.x,cam.position.z-o.z);let best=null,bs=1e9;
    for(let i=0;i<13;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*.42,x=o.x+sin(a)*want,z=o.z+cos(a)*want,gy=floorY(x,z);let sc=abs(a-a0)*1.2+max(0,gy-o.y-h*.6)*.6;for(const t of trees){if(t===o||t.g<.05)continue;const th=t.H*t.g,dx=t.x-x,dz=t.z-z,al=(dx*(o.x-x)+dz*(o.z-z))/(want*want),k=clamp(al),e=hypot(dx-(o.x-x)*k,dz-(o.z-z)*k);if(al<1&&e<t.R*t.g+1&&th>h*.22*(1-k)*0+1.4)sc+=k<.12?6:3}if(sc<bs){bs=sc;best={x,z,gy}}}
    const y=best.gy+clamp(h*.20,1.5,14),ty=o.y+h*(narrow?.12:.46),dx=o.x-best.x,dz=o.z-best.z;return{p:[best.x,y,best.z],yaw:Math.atan2(-dx,-dz)-Math.atan(room*vt*W/H),pitch:Math.atan2(ty-y,hypot(dx,dz)),fov:f}};
  const carded=on=>{el.classList.toggle('carded',on);strip.clientWidth_=strip.clientWidth;drawChart()};
  const choose=o=>{if(!o)return;if(mode==='hold'||mode==='back')mode='stop';const was=sel;sel=o;ringW=was===o?ringW:0;paintRings(o);flyTo(viewTree(o));const n=o.days.length;T.card({title:T.name(o.s.k),sub:`${T.tok(o.s.t)} tokens, ${T.usd(o.s.c)} at API prices`,items:o.s.rows.map(r=>[T.date(r.d,{weekday:'short',...YR}),r.t,r.c]),close:()=>{if(sel===o){sel=null;carded(false)}}});sel=o;carded(true);slice(o,n)};
  const paintRings=o=>{const d=ringT.image.data;d.fill(0);const cuts=o.sums.map(s=>.10+.86*s/o.s.t);for(let i=0;i<256;i++){let v=0;for(const c of cuts)v=max(v,1-abs(i/255-c)*255/2.6);d[i*4]=max(0,v)*255;d[i*4+3]=255}ringT.needsUpdate=true;ring.set(o.x,o.z,max(2.4,o.R*1.45),0)};
  // The tree cut across: one ring for each day it was used, as thick as that day's tokens.
  const slice=(o,n)=>{const card=document.getElementById('card'),box=document.createElement('div'),c=T.el('canvas','',null,box),t=T.el('p','',n===1?'One ring: it was used on one day.':`${n} rings, one for each day it was used, oldest in the middle. Thicker means more tokens.`,box);box.className='fo-rings';card.querySelector('ol').before(box);const S0=132,d=min(devicePixelRatio,2);c.width=c.height=S0*d;c.setAttribute('aria-hidden','true');const x=c.getContext('2d');x.scale(d,d);x.translate(S0/2,S0/2);const q=seeded(o.seed),ph=q()*6,wob=(a,r)=>r*(1+.030*sin(a*2+ph)+.018*sin(a*5+ph*2)+.008*sin(a*11)),R=58;
    const loop=r=>{x.beginPath();for(let i=0;i<=90;i++){const a=i/90*TAU,e=wob(a,r);x[i?'lineTo':'moveTo'](cos(a)*e,sin(a)*e)}x.closePath()};x.fillStyle=o.kind===-1?'#d9d2c4':'#4b3323';loop(R+5);x.fill();const pale=['#e9c48e','#dcb074'];for(let i=n-1;i>=0;i--){const rr=max(2,R*o.sums[i]/o.s.t);x.fillStyle=pale[i%2];loop(rr);x.fill();x.strokeStyle='#8a5a2e';x.lineWidth=n>14?.8:1.5;x.stroke()}
    x.globalAlpha=.10;x.strokeStyle='#5a3515';x.lineWidth=.7;for(let r=2.5;r<R;r+=2.2){loop(r);x.stroke()}x.globalAlpha=.22;for(let i=0;i<9;i++){const a=q()*TAU,r0=R*(.1+q()*.4),r1=R*(.6+q()*.4);x.beginPath();x.moveTo(cos(a)*r0,sin(a)*r0);x.lineTo(cos(a+.03)*r1,sin(a+.03)*r1);x.stroke()}x.globalAlpha=1};

  /* Pointer: drag to look, click a tree for its card, click the ground to go there, wheel or pinch to rise */
  const ptr=new Map();let moved=0,pinch=0,downAt=0;const ray=new THREE.Raycaster(),nd=new THREE.Vector2();
  const aim=e=>{const b=canvas.getBoundingClientRect();nd.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(nd,cam);return ray.ray};
  const hit=(e,loose)=>{const {origin:o,direction:d}=aim(e);let bt=1e9,best=null;
    let gt=1e9;for(let t=1;t<700;t*=1.035){const x=o.x+d.x*t,z=o.z+d.z*t;if(abs(x)>420||abs(z)>420)break;if(o.y+d.y*t<max(0,L.at(x,z))){gt=t;break}}
    for(const t of trees){if(t.g<.03)continue;const h=t.H*t.g,sp=T.mix(.62,1,t.g),test=(cy,rx,ry)=>{const ox=(o.x-t.x)/rx,oy=(o.y-t.y-cy)/ry,oz=(o.z-t.z)/rx,dx=d.x/rx,dy=d.y/ry,dz=d.z/rx,a=dx*dx+dy*dy+dz*dz,b=ox*dx+oy*dy+oz*dz,c=ox*ox+oy*oy+oz*oz-1,q=b*b-a*c;if(q<0||c<0)return;const k=(-b-sqrt(q))/a;if(k>0&&k<bt){bt=k;best=t}},far=hypot(t.x-o.x,t.z-o.z)*(loose?.018:.006),R=max(t.R*t.g*sp*.86,.3)+far;
      if(t.kind===2){test(h*.26,R,h*.27);test(h*.62,R*.55,h*.40)}else{test(h*(t.kind===3?.75:t.kind===-2?.5:.62),R,h*(t.kind===3?.25:t.kind===-2?.5:.38)+far*.5);test(h*.3,h*.035+far,h*.34)}}
    if(best&&bt<gt+best.R)return{tree:best};return gt<1e9?{x:o.x+d.x*gt,z:o.z+d.z*gt}:{}};
  const down=e=>{if(e.button)return;canvas.setPointerCapture?.(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;downAt=performance.now();pinch=0};
  const move=e=>{const p=ptr.get(e.pointerId);if(!p){if(e.pointerType==='mouse'){hoverE=e}return}const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;moved+=abs(dx)+abs(dy);if(moved<6)return;
    if(ptr.size>1){const [a,b]=[...ptr.values()],d=hypot(a[0]-b[0],a[1]-b[1]);if(pinch)rise(clamp(pinch/d,.8,1.25));pinch=d;return}
    const c=takeOver();fly=null;const k=2*Math.tan(cam.fov*PI/360)/H;c.yaw+=dx*k*1.15;c.pitch=clamp(c.pitch+dy*k*1.15,-1.35,1.2)};
  const up=e=>{if(!ptr.delete(e.pointerId))return;if(ptr.size)return;if(e.type==='pointerup'&&moved<6&&performance.now()-downAt<700){const h=hit(e,e.pointerType==='touch');if(h.tree)choose(h.tree);else{T.close();if(h.x!==undefined){const c=takeOver();let k=.88;while(k>0&&lakeAt(T.mix(c.x,h.x,k),T.mix(c.z,h.z,k))<1.14)k-=.06;k=max(k,0);const x=T.mix(c.x,h.x,k),z=T.mix(c.z,h.z,k),y=c.y-floorY(c.x,c.z);const p=[x,floorY(x,z)+(y>25?y*.55:max(1.8,min(y,4))),z];flyTo({p,yaw:Math.atan2(-(h.x-c.x),-(h.z-c.z)),pitch:y>25?c.pitch*.8:.04,fov:52})}}}};
  let hoverE=null;const leave=()=>{hoverE=null;hover=null;tip.hidden=true};
  const wheel=e=>{e.preventDefault();rise(exp(clamp(e.deltaY,-120,120)*.0022))};
  for(const [n,f] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['pointerleave',leave]])canvas.addEventListener(n,f);canvas.addEventListener('wheel',wheel,{passive:false});

  /* Sound: wind, water, birds by day, crickets on warm nights, and a soft plucked note when a tree comes up. All made here. */
  let A=null;const sound=()=>{if(A){const on=A.on=!A.on;A.out.gain.setTargetAtTime(on?.8:0,A.c.currentTime,.25);soundB.textContent=on?'Sound off':'Sound on';return}
    const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=new C(),out=c.createGain(),lp=c.createBiquadFilter(),lim=c.createDynamicsCompressor();out.gain.value=0;lp.type='lowpass';lp.frequency.value=15000;lp.connect(out).connect(lim).connect(c.destination);out.gain.setTargetAtTime(.8,c.currentTime,.6);
    const len=c.sampleRate*4,buf=c.createBuffer(1,len,c.sampleRate),d=buf.getChannelData(0);let b=0;for(let i=0;i<len;i++){b=b*.97+(Math.random()*2-1)*.25;d[i]=b*.6+(Math.random()*2-1)*.10}for(let i=0;i<4000;i++)d[len-4000+i]=T.mix(d[len-4000+i],d[i],i/4000);
    const bed=(type,f,q)=>{const n=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();n.buffer=buf;n.loop=true;fl.type=type;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;n.connect(fl).connect(g).connect(lp);n.start(0,Math.random()*3);return{f:fl.frequency,g:g.gain}};
    const conv=c.createConvolver(),ir=c.createBuffer(2,c.sampleRate*2.4,c.sampleRate);for(let k=0;k<2;k++){const e=ir.getChannelData(k);for(let i=0;i<e.length;i++)e[i]=(Math.random()*2-1)*pow(1-i/e.length,3.2)}conv.buffer=ir;const wetG=c.createGain();wetG.gain.value=.35;conv.connect(wetG).connect(lp);
    A={c,out,lp,conv,on:true,low:bed('lowpass',320,.6),leaves:bed('bandpass',2600,.5),brook:bed('bandpass',900,.9),bird:2,cricket:0,last:0};soundB.textContent='Sound off'};
  const tone=(f0,f1,at,len,vol,type='sine',pan=0)=>{const c=A.c,o=c.createOscillator(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;o.type=type;o.frequency.setValueAtTime(f0,at);o.frequency.exponentialRampToValueAtTime(f1,at+len*.8);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol,at+min(.012,len*.3));g.gain.exponentialRampToValueAtTime(.0001,at+len);o.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(A.lp);p.connect(A.conv)}else{g.connect(A.lp);g.connect(A.conv)}o.start(at);o.stop(at+len+.02)};
  const NOTES=[0,2,4,7,9,12,14,16,19,21];
  const pluck=o=>{if(!A||!A.on||A.c.currentTime-A.last<.07)return;A.last=A.c.currentTime;const deep=clamp(o.H/TOP),f=196*pow(2,NOTES[floor((1-sqrt(deep))*9.9)]/12)*(deep>.5?.5:1),t=A.last,v=.035+deep*.10,pan=clamp((o.x-cam.position.x)/90,-.8,.8);tone(f,f*.999,t,1.4+deep*2.2,v,'triangle',pan);tone(f*2.01,f*2,t,.5,v*.35,'sine',pan)};
  const hear=dt=>{if(!A||!A.on)return;const t=A.c.currentTime,set=(p,v)=>p.setTargetAtTime(v,t,.4),snow=U.uSnow.value,cp=cam.position,g=U.uGust.value*(.55+.45*sin(clock*.31)*sin(clock*.17+1)),lk=hypot(cp.x-LAKE.x,cp.z-LAKE.z),wetness=clamp(1.3-lk/70)*(1-waterU.uIce.value*.9);
    set(A.low.g,.20+.26*g);set(A.low.f,210+260*g);set(A.leaves.g,(.02+.09*g)*(1-snow*.8)*(1+seasonNow[14]));set(A.brook.g,.05+.10*wetness*(1-waterU.uIce.value));set(A.lp.frequency,T.mix(15000,3200,snow*.8));
    A.bird-=dt;const night=skyU.uStar.value;if(A.bird<0&&night<.3&&snow<.5&&U.uMist.value<2){A.bird=.6+Math.random()*3;const f=2300+Math.random()*2200,p=Math.random()*1.6-.8;for(let i=0,n=1+floor(Math.random()*5);i<n;i++)tone(f*(1+(i%2)*.16),f*(.84+Math.random()*.4),t+i*.11,.09,.022,'sine',p)}
    A.cricket-=dt;if(A.cricket<0&&night>.4&&snow<.1){A.cricket=.55+Math.random()*.5;const p=Math.random()*1.6-.8;for(let i=0;i<4;i++)tone(4300,4280,t+i*.045,.035,.012,'triangle',p)}};

  /* Drawing */
  const eyeCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),screen=new THREE.Scene(),sheet=new THREE.Mesh(new THREE.PlaneGeometry(2,2));sheet.frustumCulled=false;screen.add(sheet);
  const fx=(fs,uniforms)=>{const m=new THREE.ShaderMaterial({vertexShader:QUAD_V,fragmentShader:fs,uniforms,depthTest:false,depthWrite:false});mats.push(m);return m};
  const q4=RT(4,4),px=new THREE.Vector2(),sunAt=new THREE.Vector2(),brightM=fx(BRIGHT_F,{tA:u(null),uPx:u(px)}),blurM=fx(BLUR_F,{tA:u(null),uDir:u(new THREE.Vector2())}),raysM=fx(RAYS_F,{tA:u(null),uAt:u(sunAt),uStep:u(.05)}),finalM=fx(FINAL_F,{tA:u(null),tB:u(q3.texture),tR:u(q4.texture),tP:u(oldRT.texture),uNoise:u(noiseT),uRays:u(0),uFade:u(0),uAspect:u(1),uNight:U.uNight,uSnow:U.uSnow,uPx:u(px)});
  // Reflections cost a second look at the whole valley, so skip them when no water is in the picture.
  const POOLS=[[LAKE.x,LAKE.z,0,64],...L.water.flatMap(w=>w.filter((p,i)=>i%5===0&&abs(p[0])<150&&abs(p[1])<150).map(p=>[p[0],p[1],p[2],9]))].map(([x,z,y,r])=>new THREE.Sphere(new V3(x,y,z),r)),frus=new THREE.Frustum(),frusM=new THREE.Matrix4();
  const waterSeen=()=>{frus.setFromProjectionMatrix(frusM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));return POOLS.some(p=>frus.intersectsSphere(p))};
  const pass=(m,to,set)=>{if(set)set(m.uniforms);sheet.material=m;r.setRenderTarget(to);r.render(screen,eyeCam)};
  const sunCam=new THREE.OrthographicCamera(-1,1,1,-1,1,760),twin=new THREE.PerspectiveCamera(),bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),fwd=new V3(),sunDir=new V3(),basis=new THREE.Matrix4(),SHADE=new THREE.Color(1,1,1);
  let tick=0,drawn=false;
  const setShadow=()=>{cam.getWorldDirection(fwd);const h=cam.position.y-floorY(cam.position.x,cam.position.z),e=clamp(100+h*.8,100,205),l=hypot(fwd.x,fwd.z)||1,ahead=e*.80*clamp(l*1.3)*(1-smooth(60,150,h)*.5);tmp.set(cam.position.x+fwd.x/l*ahead,0,cam.position.z+fwd.z/l*ahead);if(hypot(tmp.x,tmp.z+30)>150){const k=150/hypot(tmp.x,tmp.z+30);tmp.x*=k;tmp.z=(tmp.z+30)*k-30}
    sunDir.copy(U.uSun.value);sunDir.y=max(sunDir.y,.13);sunDir.normalize();sunCam.left=-e;sunCam.right=e;sunCam.top=e;sunCam.bottom=-e;sunCam.up.set(0,1,0);sunCam.position.set(0,0,0);basis.lookAt(sunDir,sunCam.position,sunCam.up);sunCam.quaternion.setFromRotationMatrix(basis);
    // Snap to whole shadow pixels so edges do not crawl as the camera moves.
    const s=2*e/2048;tmp2.copy(tmp).applyQuaternion(tmpQ.copy(sunCam.quaternion).invert());tmp2.x=Math.round(tmp2.x/s)*s;tmp2.y=Math.round(tmp2.y/s)*s;tmp2.applyQuaternion(sunCam.quaternion);sunCam.position.copy(tmp2).addScaledVector(sunDir,380);sunCam.updateProjectionMatrix();sunCam.updateMatrixWorld();
    U.uShadowM.value.copy(bias).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse.copy(sunCam.matrixWorld).invert())};
  const tmpQ=new THREE.Quaternion();
  const draw=()=>{
    if(T.still||!mainRT)return;
    if(snap&&drawn){pass(finalM,oldRT,m=>{m.tA.value=mainRT.texture;m.tP.value=noiseT;m.uFade.value=0});finalM.uniforms.tP.value=oldRT.texture}snap=false;
    if(dirty>0){r.setClearColor(0,0);pass0(splat,eyeCam,splatRT);dirty--}
    if(tick++%2===0||!drawn){setShadow();r.setClearColor(0xffffff,1);pass0(shade,sunCam,shadowRT)}
    for(const m of grass)m.geo.instanceCount=floor(m.geo.full*min(1,T.q*T.q+.12));   // fewer blades on slow machines
    U.uTime.value=clock;const mirror=T.q>.6&&cam.position.y<170&&waterSeen();waterU.uMirrorOn.value=mirror?1:0;
    if(mirror){cam.updateMatrixWorld();cam.getWorldDirection(fwd);twin.position.copy(cam.position);twin.position.y*=-1;tmp.copy(cam.position).add(fwd);tmp.y*=-1;twin.up.set(0,1,0).applyQuaternion(cam.quaternion);twin.up.y*=-1;twin.lookAt(tmp);twin.projectionMatrix.copy(cam.projectionMatrix);twin.projectionMatrixInverse.copy(cam.projectionMatrixInverse);twin.updateMatrixWorld();mirrorM.copy(twin.projectionMatrix).multiply(tmpM.copy(twin.matrixWorld).invert());
      wet.visible=near.visible=woodA.visible=false;woodB.visible=true;U.uClip.value=1;pass0(scene,twin,mirrorRT);U.uClip.value=0;wet.visible=near.visible=woodA.visible=true;woodB.visible=false}
    pass0(scene,cam,mainRT);
    pass(brightM,q1,m=>{m.tA.value=mainRT.texture});
    const day=1-U.uNight.value*.4;tmp.copy(cam.position).addScaledVector(U.uSun.value,1000).project(cam);const front=fwd.copy(U.uSun.value).dot(cam.getWorldDirection(tmp2))>.05;sunAt.set(tmp.x*.5+.5,tmp.y*.5+.5);const off=max(abs(tmp.x),abs(tmp.y));finalM.uniforms.uRays.value=front?smooth(2.1,.8,off)*(.30+.24*smooth(26,8,seasonSun))*(1-skyU.uOver.value*.8)*day:0;
    pass(raysM,q2,m=>{m.tA.value=q1.texture;m.uStep.value=.062});pass(raysM,q4,m=>{m.tA.value=q2.texture;m.uStep.value=.0058});
    pass(blurM,q2,m=>{m.tA.value=q1.texture;m.uDir.value.set(1.5/q1.width,0)});pass(blurM,q3,m=>{m.tA.value=q2.texture;m.uDir.value.set(0,1.5/q1.height)});
    pass(finalM,null,m=>{m.tA.value=mainRT.texture;m.uFade.value=fade>0?smooth(0,1,fade):0});drawn=fadeOK=true};
  const pass0=(s,c,to)=>{r.setRenderTarget(to);r.clear();r.render(s,c)},tmpM=new THREE.Matrix4();

  /* One step */
  const LK=flatten(LIGHT,['n','n','v','v','c','c','c','v','n','n','n','c','c','n','n']),SK=flatten(SEASON,['c','c','c','n','n','n','n','n','n','n']),lightNow=new Float64Array(40),seasonNow=new Float64Array(24);let seasonSun=30,clock=0,fell=0;
  const setLight=()=>{const at=seasonOf(now),a=mixKeys(LK,at,lightNow),b=mixKeys(SK,at,seasonNow),el_=a[1]*PI/180,az=a[2]*PI/180,set=(v,i,s=a)=>v.value.set(s[i],s[i+1],s[i+2]);seasonSun=a[1];
    U.uSun.value.set(sin(az)*cos(el_),sin(el_),-cos(az)*cos(el_));set(U.uSunC,3);set(U.uAmb,6);set(U.uTop,9);set(U.uMid,12);set(U.uHor,15);set(U.uGlow,18);U.uFogD.value=a[21];U.uMist.value=a[22];skyU.uCloud.value=a[23];set(skyU.uCLit,24);set(skyU.uCDark,27);skyU.uOver.value=a[30];skyU.uStar.value=a[31];
    const dusk=clamp(smooth(9,1,a[1])*.75+a[31]);U.uNight.value=dusk;const c=U.uSunC.value,m=U.uAmb.value;
    set(U.uGrassA,1,b);set(U.uGrassB,4,b);set(U.uGrassC,7,b);U.uLitter.value=b[10];U.uSnow.value=b[11];waterU.uIce.value=b[12];U.uGust.value=b[16];airs[0].material.uniforms.uAmount.value=b[13];airs[1].material.uniforms.uAmount.value=b[14];airs[2].material.uniforms.uAmount.value=b[11]<.05?a[31]*smooth(dayNo(9,10),dayNo(9,1),at)*smooth(dayNo(4,25),dayNo(5,8),at):0;flowerM.uniforms.uBloom.value=b[15];
    // Light bounced up from the ground: green in summer, blue white over snow.
    const s=b[11],g=U.uGrassB.value;U.uBounce.value.set(m.x*.42+(c.x*g.x*.28)*(1-s)+c.x*.14*s,m.y*.42+(c.y*g.y*.28)*(1-s)+c.y*.15*s,m.z*.42+(c.z*g.z*.28)*(1-s)+c.z*.18*s).multiplyScalar(1+.5*s);
    for(const o of airs){const on=o.material.uniforms.uAmount.value>.01;o.visible=on}flowers.visible=b[15]>.02;prints.visible=b[11]>.2};
  const setTrees=dt=>{let moving=false;const d=now,at=seasonOf(now),spring=at<dayNo(7,1);
    for(const o of trees){const i=o.id,want=cbrt(tokensAt(o,d)/o.s.t),jump=T.reduced||dt===0;
      if(jump){o.g=want;o.v=0}else{const h=min(dt,.034);o.v+=((want-o.g)*70-o.v*11.5)*h;o.g+=o.v*h;if(abs(want-o.g)<2e-4&&abs(o.v)<2e-3){o.g=want;o.v=0}else moving=true}
      if(want>0&&!o.up){o.up=true;if(mode==='play'){pluck(o);if(o.H>14){burst.uFrom.value.set(o.x,o.y+.2,o.z,clamp(o.H*.13,2.4,7.5));burst.uAge.value=0;const w=U.uSnow.value;burst.uTint.value.set(T.mix(.34,.92,w),T.mix(.26,.95,w),T.mix(.15,1,w))}}}else if(want===0)o.up=false;
      const g=max(0,o.g),k=o.kind,late=k===0?7:k===-1?-3:k===-2?-4:0,aut=k>1||spring?0:clamp((at-dayNo(9,14)-o.u*15-late)/17),leaf=k>1?1:spring?clamp((at-dayNo(4,2)-o.u*13-late)/17):1-clamp((at-dayNo(10,15)-o.u*13-late)/15),wantGlow=o===sel?.62+.10*sin(clock*2):o===hover?.30:0;o.glow+=(wantGlow-o.glow)*(1-exp(-(dt||1)*6));
      tdata[cell(0,i)+3]=g*o.H;let q=cell(1,i);tdata[q]=min(1,g);tdata[q+1]=leaf;tdata[q+2]=aut*1.05;tdata[q+3]=o.glow;q=cell(3,i);tdata[q]=T.mix(.62,1,clamp(g));tdata[q+3]=pow(U.uSnow.value,.6)*(k===2?.80:.92)}
    treeT.needsUpdate=true;if(moving)dirty=2;
    for(const s of signs){const k=smooth(.02,.12,s.o.g);s.grp.visible=s.sh.visible=k>.5}};
  let flock={t:99,x:0,y:0,z:0,a:0};const scare=(x,y,z,a)=>{flock={t:0,x,y,z,a}};
  const setLife=dt=>{const snow=U.uSnow.value>.35;
    for(let i=0;i<DEER;i++){const o=deer[i];o.wait-=dt;const near_=hypot(cam.position.x-o.x,cam.position.z-o.z)<13&&cam.position.y-floorY(o.x,o.z)<14;
      if(near_&&!o.flee){o.flee=1;const a=Math.atan2(o.x-cam.position.x,o.z-cam.position.z)+(o.r()-.5);o.go=[o.x+sin(a)*34,o.z+cos(a)*34];scare(o.x,o.y0||2,o.z,a)}
      if(!o.go&&o.wait<0){if(o.r()<.55){o.eatTo=o.r()<.72?1:0;o.wait=2.5+o.r()*6}else{const a=o.r()*TAU,d=4+o.r()*13;o.go=[o.home[0]+sin(a)*d,o.home[1]+cos(a)*d]}}
      let want=0;if(o.go){o.eatTo=0;const dx=o.go[0]-o.x,dz=o.go[1]-o.z,d=hypot(dx,dz);if(d<.7){o.go=null;o.flee=0;o.wait=2+o.r()*4}else{want=o.flee?7.5:1.15;let w=Math.atan2(dx,dz);
          // Steer round trunks, water and the cabin.
          const fx_=o.x+sin(o.a)*2.6,fz=o.z+cos(o.a)*2.6;let bad=L.wet(fx_,fz)>.45||hypot(fx_-CABIN.x,fz-CABIN.z)<7;for(const t of trees)if(t.g>.1&&hypot(fx_-t.x,fz-t.z)<.5+t.H*t.g*.05){bad=true;break}
          if(bad){o.stuck=(o.stuck||0)+dt;w=o.a+1.6;if(o.stuck>4){o.stuck=0;o.go=null;o.flee=0;o.home=o.home}}else o.stuck=max(0,(o.stuck||0)-dt);o.a+=clamp(turn(w-o.a),-1,1)*min(1,dt*(o.flee?5:2.2))}}
      o.sp+=(want-o.sp)*(1-exp(-dt*4));if(o.eat<.35||o.sp<.2){const nx=o.x+sin(o.a)*o.sp*dt,nz=o.z+cos(o.a)*o.sp*dt;if(L.wet(nx,nz)<.6){o.x=nx;o.z=nz}else{o.go=null;o.flee=0;o.wait=0}}o.ph+=o.sp*dt*(o.sp>3?2.1:4.2);o.eat+=((o.sp>.3?0:o.eatTo)-o.eat)*(1-exp(-dt*2.2));o.y0=L.at(o.x,o.z)+U.uSnow.value*.18;
      o.step+=o.sp*dt;if(snow&&o.step>.55){o.step=0;const s=(o.side=-(o.side||1))*.13;print(o.x+cos(o.a)*s,o.z-sin(o.a)*s,-o.a,.26)}
      dA.set([o.x,o.y0,o.z,o.a],i*4);dB.set([o.ph,clamp(o.sp/1.1),o.eat,o.big],i*4)}
    dg.attributes.iA.needsUpdate=dg.attributes.iB.needsUpdate=true;
    // Birds: they burst out of a tree, climb away in a loose spiral, and later cross the valley as a flock.
    flock.t+=dt;if(flock.t>19&&skyU.uStar.value<.4){const a=[.6,-2.2,2.5][floor(clock)%3];if(sin(clock*.7)>-.2)scare(-sin(a)*170,34,-40-cos(a)*170,a);flock.cross=true}
    for(let i=0;i<BIRDS;i++){const t=flock.t-(flock.cross?0:(i*.618%1)*1.1),a=flock.a,j=i*2.39996,rr=flock.cross?3+(i*.37%1)*16:2+min(t,6)*(1.2+(i*.71%1)),v=flock.cross?12.5:9.5,on=t>0&&t<(flock.cross?30:15)?1:0,side=sin(j)*rr,back=cos(j)*rr-(flock.cross?0:0),curl=flock.cross?0:sin(t*.55+i*.1)*7,x=flock.x+sin(a)*(v*t+back)+cos(a)*(side+curl),z=flock.z+cos(a)*(v*t+back)-sin(a)*(side+curl),y=flock.y+(flock.cross?sin(t*.3+i)*2:min(t,5)*4.4+sin(t*2+i)*.8)+(i%5)*.7;
      const flap=sin(t*.8+i)>.35&&t>4?.25:clock*(15+i%4)+i;bA.set([x,y,z,a+(flock.cross?0:cos(t*.55+i*.1)*.38)],i*4);bB.set([flap,on*(.62+.2*(i%3)*.5),0,0],i*4)}
    bg.attributes.iA.needsUpdate=bg.attributes.iB.needsUpdate=true};
  const tau=d=>{const x=clamp(d-first,0,span),i=min(span-1,floor(x));return table[i]+(table[i+1]-table[i])*(x-i)};
  const setCam=dt=>{
    if(user){const c=user;
      if(fly){fly.k=min(1,fly.k+dt/fly.T);const k=fly.k,e=k*k*k*(k*(6*k-15)+10);for(const n of ['x','y','z','yaw','pitch','fov'])c[n]=T.mix(fly.a[n],fly.b[n],e);c.y=max(c.y+sin(e*PI)*fly.hump,floorY(c.x,c.z)+1.5);if(k>=1){fly=null}}
      const on=(...n)=>n.some(k=>keys.has(k))?1:0,f=on('arrowup','w')-on('arrowdown','s'),s=on('d')-on('a'),y=on('arrowright')-on('arrowleft'),q=on('e')-on('q'),h=c.y-floorY(c.x,c.z),sp=(4.4+h*.85)*(keys.has('shift')?2.2:1),e=1-exp(-dt*7);
      if(f||s||y||q)fly=null;vel[0]+=(f*sp-vel[0])*e;vel[1]+=(s*sp-vel[1])*e;vel[2]+=(y*1.35-vel[2])*e;if(!fly){c.yaw-=vel[2]*dt;if(q)rise(1+q*dt*1.4);
        const x0=c.x,z0=c.z;c.x+=(-sin(c.yaw)*vel[0]+cos(c.yaw)*vel[1])*dt;c.z+=(-cos(c.yaw)*vel[0]-sin(c.yaw)*vel[1])*dt;const R=hypot(c.x,c.z+20);if(R>215){c.x*=215/R;c.z=(c.z+20)*215/R-20}
        if(h<9)for(const t of trees){if(t.g<.05)continue;const m=.45+t.H*t.g*.045,dx=c.x-t.x,dz=c.z-t.z,d=hypot(dx,dz);if(d<m&&d>1e-4){c.x=t.x+dx/d*m;c.z=t.z+dz/d*m}}
        const dx=c.x-CABIN.x,dz=c.z-CABIN.z,d=hypot(dx,dz);if(d<7.4&&h<7){c.x=CABIN.x+dx/d*7.4;c.z=CABIN.z+dz/d*7.4}
        // Water stops a walker until it freezes over.
        if(h<5&&waterU.uIce.value<.7&&L.at(c.x,c.z)<-.35&&L.at(c.x,c.z)<=L.at(x0,z0)){c.x=x0;c.z=z0}
        // Keep the same height above the ground while walking over rises.
        const g=floorY(c.x,c.z);if(hypot(c.x-x0,c.z-z0)>1e-4)c.y+=(g+max(1.6,h)-c.y)*(1-exp(-dt*(h<4?9:3)));c.y=max(c.y,g+1.5);
        walked+=hypot(c.x-x0,c.z-z0);if(U.uSnow.value>.35&&h<3.2&&walked>.72){walked=0;foot=-foot;print(c.x+cos(c.yaw)*foot*.16,c.z-sin(c.yaw)*foot*.16,c.yaw,.36)}}
      const bob=h<3&&!T.reduced?sin(clock*8.6)*.028*min(1,hypot(vel[0],vel[1])/4):0;cam.position.set(c.x,c.y+bob,c.z);cam.quaternion.setFromEuler(eu.set(c.pitch,c.yaw,0));fov=c.fov
    }else{
      const s=mode==='hold'||mode==='back'?OPEN:scrub>0&&!T.reduced?live||WIDE:mode==='stop'&&live===WIDE?WIDE:mode==='rest'&&!T.reduced?REST[after<14?0:after<23.5?1:2]:pick(now);if(s!==live)cutTo(s);shotT+=dt;
      let k;if(T.reduced)k=s===HOME?1:.5;else if(s===WIDE)k=.5+.5*sin(shotT*.12);else if(mode==='hold'||mode==='back')k=clamp(shotT/9)*.55;else{const a=tau(s.a),b=tau(min(end,s.b)),part=clamp((tau(now)-a)/max(.001,b-a));k=mode==='rest'&&s!==HOME?clamp((after-(s===REST[1]?14:23.5))/11):part;if(s===HOME)k=T.ease(part*.92)*.985+.015*sin(shotT*.2)}
      const o=poseOf(s,k);cam.position.set(...o.p);if(!T.reduced){o.yaw+=sin(clock*.23)*.0045;o.pitch+=sin(clock*.31+2)*.003}
      if(W/H<.8){o.pitch+=.075;if(s===HOME)o.yaw-=.055}cam.quaternion.setFromEuler(eu.set(o.pitch,o.yaw,0));fov=o.fov}
    const f=lens(fov);if(abs(cam.fov-f)>.001||cam.aspect!==W/H){cam.fov=f;cam.aspect=W/H;cam.updateProjectionMatrix()}cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()};
  let walked=0,foot=1,shownBig='',shownWhen='',box={r:0,b:0};
  const setText=()=>{const t=T.tok(totalAt(now)),done=now>=end-.001,day=min(P.last,max(first,Math.ceil(now-1e-6)-1)),n=trees.reduce((a,o)=>a+(o.d0<now-1e-6?1:0),0);if(t!==shownBig)h1.textContent=shownBig=t;
    const w=done?`tokens in ${T.many(n,'tree')}, ${T.usd(P.cost)} at API prices`:`tokens by ${T.date(day,{month:'long',...YR})}, in ${T.many(n,'tree')}`;if(w!==shownWhen){p1.textContent=shownWhen=w;const e=el.getBoundingClientRect(),q=document.createRange();box={r:0,b:0};for(const n of head.children){q.selectNodeContents(n);for(const a of q.getClientRects()){box.r=max(box.r,a.right-e.left);box.b=max(box.b,a.bottom-e.top)}}range.value=Math.ceil(now-first-1e-6);range.setAttribute('aria-valuetext',`${T.date(day,{month:'long',...YR})}, ${t} tokens`)}
    lit.style.clipPath=`inset(0 ${((1-(now-first)/span)*100).toFixed(2)}% 18px 0)`;knob.style.transform=`translateX(${((now-first)/span*strip.clientWidth_).toFixed(1)}px)`};
  // Names float over the trees that matter most in the picture: whatever is growing now, then whatever stands tallest on screen.
  // Who gets one is worked out five times a second and favours names already up, so they do not flicker.
  const top_=new V3(),foot_=new V3();let labT=0;
  const hidden=o=>{const c=cam.position,ty=o.y+o.H*o.g*.9,dx=o.x-c.x,dz=o.z-c.z,dy=ty-c.y,d2=dx*dx+dz*dz;
    for(let i=2;i<15;i++){const k=i/16;if(L.at(c.x+dx*k,c.z+dz*k)>c.y+dy*k+.5)return true}
    for(const t of trees){const h=t.H*t.g;if(t===o||h<5)continue;const k=((t.x-c.x)*dx+(t.z-c.z)*dz)/d2;if(k<.03||k>.97)continue;const off=hypot(t.x-c.x-dx*k,t.z-c.z-dz*k),y=c.y+dy*k-t.y;if(off<t.R*t.g*.7&&y<h*.9&&y>h*.25)return true}
    return false};
  const place=(l,o)=>{const w=l.w||190;top_.set(o.x,o.y+o.H*o.g*1.02,o.z).project(cam);const x=(top_.x*.5+.5)*W,y0=max((.5-top_.y*.5)*H-14,W<760?150:108),under=x-w/2<box.r+16&&y0-46<box.b+14,aside=box.r+16+w/2;
    // Beside the headline if a small step to the right will do, otherwise below it.
    const step=under&&aside-x<w*.55&&aside<W-w/2-10;l.x=step?aside:x;l.y=under&&!step?box.b+60:y0;return top_.z<1&&x>w/2+10&&x<W-w/2-10&&l.y<H-(W<760?210:180)&&l.y-(.5-top_.y*.5)*H<104};
  const words_=(l,o)=>{const v=T.tok(tokensAt(o,now))+' tokens';if(l.v!==v)l.num.textContent=l.v=v};
  const setLabels=dt=>{labT-=dt;if(sel){for(const l of labs){l.o=null;if(!l.hidden)l.hidden=true}return}
    if(labT<0){labT=.2;const most=W<760?3:5,list=[],mass=[];
      // A name must never seem to belong to a bigger tree that it happens to float across.
      const strays=(o,l)=>mass.some(m=>{if(m.o===o||m.h<=o.H*o.g)return false;const f=(m.foot-l.y+22)/m.tall;return f>0&&f<1&&abs(l.x-m.x)<m.half*(m.o.kind===2?1.05-f:1)+l.w*.3});
      for(const o of trees){if(o.id>15)break;if(o.g*o.H<5)continue;top_.set(o.x,o.y+o.H*o.g,o.z).project(cam);foot_.set(o.x,o.y,o.z).project(cam);if(top_.z>1||foot_.z>1||abs(top_.x)>1)continue;const tall=(top_.y-foot_.y)*H/2;mass.push({o,h:o.H*o.g,x:(foot_.x*.5+.5)*W,foot:(.5-foot_.y*.5)*H,tall:max(1,abs(tall)),half:abs(tall)*o.R/o.H});if(abs(tall)<(W<760?44:52)&&cam.position.y<60||hidden(o))continue;
        list.push([o,(o.days.some(r=>now>r.d&&now<r.d+1.3)?900:0)+max(abs(tall),o.H*3)+(labs.some(l=>l.o===o)?70:0)])}
      list.sort((a,b)=>b[1]-a[1]);const kept=[],probe={};
      for(const [o] of list){if(kept.length>=most)break;const l=labs.find(l=>l.o===o)||probe;l.w=l.o===o?l.w:T.name(o.s.k).length*8.6+6;if(!place(l,o)||strays(o,l)||kept.some(k=>abs(k.x-l.x)<(k.w+l.w)/2+12&&abs(k.y-l.y)<52))continue;kept.push({o,x:l.x,y:l.y,w:l.w})}
      for(const l of labs)if(l.o&&!kept.some(k=>k.o===l.o))l.o=null;
      for(const k of kept)if(!labs.some(l=>l.o===k.o)){const l=labs.find(l=>!l.o);l.o=k.o;l.name.textContent=T.name(k.o.s.k);words_(l,k.o);l.hidden=false;l.w=l.offsetWidth}}
    for(const l of labs){if(!l.o){if(!l.hidden)l.hidden=true;continue}words_(l,l.o);place(l,l.o);l.style.transform=`translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-100%)`}};
  const setHover=()=>{if(!hoverE||ptr.size){tip.hidden=true;return}if(tick%4)return;const h=hit(hoverE);hover=h.tree||null;canvas.style.cursor=hover?'pointer':'grab';tip.hidden=!hover;if(hover){const b=canvas.getBoundingClientRect(),t=`${T.name(hover.s.k)}, ${T.tok(hover.s.t)}`;if(tip.textContent!==t)tip.textContent=t;const w=tip.offsetWidth;tip.style.transform=`translate(${clamp(hoverE.clientX-b.left+16,8,W-w-8)}px,${clamp(hoverE.clientY-b.top-42,64,H-50)}px)`}};
  strip.clientWidth_=1;sync();
  const frame=(dt)=>{clock+=dt;scrub=max(0,scrub-dt);fade=max(0,fade-dt/.9);
    if(mode==='hold'){holdT-=dt;if(holdT<0){mode='back';sync()}}
    else if(mode==='back'){now-=dt*max(6*span/163,(now-first)*1.35);if(now<=first+.02){now=first;mode='play';sync()}}
    else if(mode==='play'){now=min(end,now+dt*rate(now));if(now>=end){mode='rest';after=0;sync()}}
    else if(mode==='rest'){after+=dt;if(after>34&&!user&&!sel){mode='back';sync()}}
    else{const w=min(end,max(first+1,Math.ceil(now-1e-4)));if(now<w)now=min(w,now+dt*1.6)}
    burst.uAge.value+=dt*.8;burstO.visible=burst.uAge.value<2.6&&!T.reduced;
    fell+=dt*(mode==='back'?-7:mode==='play'&&!user?1.25:1);
    setLight();setTrees(dt);setLife(dt);setCam(dt);skyU.uDrift.value=clock*.00045+(now-first)*.0012;
    if(sel){ringW=min(1,ringW+dt*.75);ring.w=ringW}else ring.w=max(0,ring.w-dt*1.5);
    cam.getWorldDirection(fwd);const g=[grass[0].uniforms,grass[1].uniforms,flowerM.uniforms];for(let i=0;i<3;i++){const s=g[i].uSpan.value*.40,l=hypot(fwd.x,fwd.z)||1;g[i].uMid2.value.set(cam.position.x+fwd.x/l*s,cam.position.z+fwd.z/l*s)}
    for(let i=0;i<3;i++){const o=airs[i].material.uniforms,b=o.uBox.value;o.uBoxC.value.set(cam.position.x+fwd.x*b.x*.42,cam.position.y+(i===2?0:fwd.y*b.y*.4+3),cam.position.z+fwd.z*b.z*.42);if(i===2)o.uBoxC.value.y=floorY(o.uBoxC.value.x,o.uBoxC.value.z)+4;o.uFell.value.x=fell*(i===1?1.6:1.25)}
    // A big tree shooting up sends the birds out of it.
    if(mode==='play'&&flock.t>11)for(let i=0;i<min(6,N);i++){const o=trees[i];if(o.v*o.H>9&&o.g*o.H>7){flock.cross=false;scare(o.x,o.y+o.g*o.H*.6,o.z,Math.atan2(cam.position.x-o.x,cam.position.z-o.z)+.9);break}}
    setText();setLabels(dt);setHover();hear(dt);draw()};
  const size=(w,h)=>{W=w;H=h;S.size(w,h);
    // Four samples a pixel already smooth the edges, so a very dense screen gets by with a little less than its full count.
    const pr=r.getPixelRatio(),most=3.4e6;if(w*h*pr*pr>most){r.setPixelRatio(sqrt(most/(w*h)));r.setSize(w,h)}
    const b=r.getDrawingBufferSize(new THREE.Vector2()),bw=max(2,b.x),bh=max(2,b.y);px.set(1/bw,1/bh);mainRT?.dispose();mainRT=gl2?new THREE.WebGLMultisampleRenderTarget(bw,bh,{stencilBuffer:true}):RT(bw,bh,{depthBuffer:true});mainRT.samples=4;
    mirrorRT.setSize(max(2,bw>>1),max(2,bh>>1));oldRT.setSize(bw,bh);for(const q of [q1,q2,q3,q4])q.setSize(max(2,bw>>2),max(2,bh>>2));finalM.uniforms.uAspect.value=w/h;drawn=fadeOK=false;fade=0;strip.clientWidth_=strip.clientWidth;shownWhen='';drawChart()};
  setLight();setTrees(0);for(let i=0;i<120;i++)setLife(.05);
  return{size,frame,go:d=>{seek(d);setTrees(0)},cam,hit:(x,y)=>hit({clientX:x,clientY:y}),get state(){return{now,mode,user,live:all.indexOf(live),calls:r.info.render.calls,cards:grown.cards,tris:grown.tris,trees,sel,deer,flock,L}},pose:o=>{user=o;fly=null},choose:i=>choose(trees[i]),
    key(e,isDown){const k=e.key.toLowerCase();if(k===' '){if(e.target.tagName==='BUTTON'||!isDown)return;e.preventDefault();if(!e.repeat)playB.click();return}if(!/^(arrow(up|down|left|right)|[wasdqe]|shift)$/.test(k)||e.metaKey||e.ctrlKey)return;if(!isDown){keys.delete(k);return}if(k!=='shift'){e.preventDefault();takeOver()}keys.add(k)},
    destroy(){const kept={key:P.key,hide:hid,now,mode,holdT,after,user:user&&{...user}};removeEventListener('blur',letGo);el.classList.remove('forest','carded');for(const [n,f] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['pointerleave',leave]])canvas.removeEventListener(n,f);canvas.removeEventListener('wheel',wheel);A?.c.close();shade.traverse(o=>o.geometry?.dispose());splat.traverse(o=>o.geometry?.dispose());sheet.geometry.dispose();for(const s of signs)s.grp.children[1].material.uniforms.uText.value.dispose();for(const m of mats)m.dispose();for(const t of [noiseT,leafT,landT,cloudT,treeT,ringT])t.dispose();for(const t of [shadowRT,splatRT,mirrorRT,oldRT,q1,q2,q3,q4,mainRT])t?.dispose();S.destroy();carry={...kept,at:performance.now()}}};
}});
}
