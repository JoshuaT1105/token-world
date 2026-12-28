// Coaster: the daily token chart is the track. A foot of height is 3 million tokens for most people, less or more when the days are small or huge. After the Wall Street Journal's Nasdaq roller coaster.
{
const FT=.3048,DECK=2.4;                       // world units are metres; rails sit DECK above the grass when a day has no tokens
const SUN=new THREE.Vector3(-.80,.40,.30).normalize();
const TAU=Math.PI*2,{sin,cos,PI,sqrt,abs,min,max,floor}=Math;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const seeded=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const CANDY=['#19a7b8','#ffb400','#ff5d8f','#ff7a1a','#2f6fe4','#e5242f'];   // one per month (or weekday), oldest first

// Tokens in one foot of height: 1, 3, 10, 30 and so on, picked so the tallest hill stands between 90 and 300 feet,
// or higher on the long ring of a year and more, where a low one would be lost.
const perFoot=(best,low)=>{let k=13;const at=k=>(k%2?3:1)*10**floor(k/2);while(k>0&&best/at(k)<low)k--;while(best/at(k)>low*10/3)k++;return at(k)};
const short=n=>n>=1e9?n/1e9+'B':n>=1e6?n/1e6+'M':n>=1e3?n/1e3+'K':String(n);

/* ------------------------------------------------------------------ track */
// Turns the days into a closed circuit sampled every half metre, with a steady-state speed for every sample.
const buildTrack=P=>{
  const n=P.last-P.from+1,week=n<=7,byDay=new Map(P.days.map(g=>[g.k,g])),per=perFoot(P.days.reduce((a,g)=>max(a,g.t),0),n>200?200:90);
  const days=[];for(let k=P.from;k<=P.last;k++){const g=byDay.get(k);days.push({k,g,t:g?g.t:0,h:(g?g.t:0)/per*FT})}
  // Knots: distance along the plan and height. In the week view every day starts again from zero, so each day is its own hill.
  const K=week?60:n<40?62:32,step=week?20:n<40?17:5.2*min(1,200/n),pre=30,post=week?62:58;
  const kx=[0,pre],kh=[0,0],rise=(a,b)=>max(step,sqrt(K*abs(a-b)),abs(a-b)*.6);
  days.forEach((d,i)=>{
    if(week&&i){kx.push(kx[kx.length-1]+rise(kh[kh.length-1],0));kh.push(0)}
    kx.push(kx[kx.length-1]+rise(kh[kh.length-1],d.h));kh.push(d.h);d.knot=kx.length-1});
  kx.push(kx[kx.length-1]+rise(kh[kh.length-1],0)*1.12);kh.push(0);kx.push(kx[kx.length-1]+post);kh.push(0);
  const plan=kx[kx.length-1],m=kx.length;
  // Monotone tangents (no overshoot), then two parabolas per gap: tight over the crest, wide through the valley.
  const g=new Float64Array(m);
  for(let i=1;i<m-1;i++){const a=(kh[i]-kh[i-1])/(kx[i]-kx[i-1]),b=(kh[i+1]-kh[i])/(kx[i+1]-kx[i]);if(a*b>0)g[i]=2*a*b/(a+b)}
  let seg=0;
  const height=x=>{while(seg<m-2&&x>kx[seg+1])seg++;while(seg>0&&x<kx[seg])seg--;
    const L=kx[seg+1]-kx[seg],D=kh[seg+1]-kh[seg],u=clamp(x-kx[seg],0,L),a=L*(D>0?.64:.36),b=L-a,s=(2*D-a*g[seg]-b*g[seg+1])/L;
    return max(0,u<a?kh[seg]+g[seg]*u+(s-g[seg])*u*u/(2*a):kh[seg+1]-g[seg+1]*(L-u)-(s-g[seg+1])*(L-u)*(L-u)/(2*b))};
  // Plan view: a rounded ring that weaves. Time starts front right, runs left along the front, then left to right along the back.
  const M=5000,A0=(week?.36:n<40?.24:.06)*PI,waves=week?3:n<40?5:9,amp=week?.05:n<40?.07:.062,ring=new Float64Array((M+1)*3),aspect=week?.62:.52;
  const shape=a=>{const w=(a-A0)/TAU,env=smooth(.0,.1,w)*smooth(1,.93,w),c=cos(a),s=sin(a),e=2/2.5,r=1+amp*env*sin(waves*TAU*w+.6);
    return[Math.sign(c)*abs(c)**e*r,Math.sign(s)*abs(s)**e*aspect*(1+(r-1)*1.5)]};
  let len=0,q=shape(A0);for(let i=0;i<=M;i++){const p=shape(A0+i/M*TAU);len+=Math.hypot(p[0]-q[0],p[1]-q[1]);ring.set([p[0],p[1],len],i*3);q=p}
  const R=plan/len;let ri=0;
  const flat=x=>{const t=x/R;while(ri<M-1&&ring[ri*3+5]<t)ri++;while(ri>0&&ring[ri*3+2]>t)ri--;const a=ri*3,k=(t-ring[a+2])/(ring[a+5]-ring[a+2]||1);return[(ring[a]+(ring[a+3]-ring[a])*k)*R,(ring[a+1]+(ring[a+4]-ring[a+1])*k)*R]};
  // Resample by true length.
  const fine=.05,xs=[0];let L=0,hx=height(0),acc=0;const DS=.5;
  for(let x=fine;x<plan;x+=fine){const h=height(x),d=Math.hypot(fine,h-hx);hx=h;L+=d;acc+=d;if(acc>=DS){xs.push(x);acc-=DS}}
  const N=xs.length,F=()=>new Float32Array(N*3),p=F(),t=F(),u=F(),r=F(),v=new Float32Array(N),bank=new Float32Array(N),time=new Float32Array(N+1),px=Float32Array.from(xs),lift=new Uint8Array(N);
  seg=0;ri=0;for(let i=0;i<N;i++){const a=flat(xs[i]);p[i*3]=a[0];p[i*3+1]=DECK+height(xs[i]);p[i*3+2]=a[1]}
  const W=i=>(i%N+N)%N,ds=L/N;
  for(let i=0;i<N;i++){const a=W(i-1)*3,b=W(i+1)*3,x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],l=Math.hypot(x,y,z);t[i*3]=x/l;t[i*3+1]=y/l;t[i*3+2]=z/l}
  // Speed from energy: gravity along the slope, drag and rolling loss, a chain or drive tyres that never let it stall, brakes into the station.
  const slope=i=>{let s=0;for(let k=0;k<30;k+=6)s+=t[W(i-k)*3+1];return s/5};
  let vv=100;for(let lap=0;lap<3;lap++)for(let i=0;i<N;i++){const s=slope(i),x=px[i],toEnd=plan-x;
    vv+=2*ds*(-9.81*s-.0011*vv-.10);
    const flatv=week?18:n<40?18:21,floorv=T.mix(flatv,week?11.5:n<40?11.5:16,smooth(.03,.35,s))*(x<pre*.8?smooth(-14,pre*.8,x)*.8+.2:1);
    lift[i]=s>.06&&vv<floorv*floorv?1:0;vv=max(vv,floorv*floorv);
    const cap=min(41,6+toEnd*.62);vv=min(vv,cap*cap);v[i]=sqrt(vv)}
  const blur=(a,w,k)=>{for(let j=0;j<k;j++){const o=a.slice();let s=0;for(let i=-w;i<=w;i++)s+=o[W(i)];for(let i=0;i<N;i++){a[i]=s/(2*w+1);s+=o[W(i+w+1)]-o[W(i-w)]}}};
  blur(v,5,2);
  // Bank into turns by the speed the train really has there.
  for(let i=0;i<N;i++){const a=W(i-6)*3,b=W(i+6)*3,x1=t[a],z1=t[a+2],x2=t[b],z2=t[b+2],l1=Math.hypot(x1,z1),l2=Math.hypot(x2,z2),turn=Math.asin(clamp((x1*z2-z1*x2)/(l1*l2),-1,1))/(12*ds),hv=v[i];
    bank[i]=.82*Math.tanh(Math.atan(hv*hv*turn/9.81*1.1)/.82)*smooth(0,34,px[i])*smooth(0,40,plan-px[i])}
  blur(bank,14,3);
  for(let i=0;i<N;i++){const j=i*3,tx=t[j],ty=t[j+1],tz=t[j+2];let ux=-tx*ty,uy=1-ty*ty,uz=-tz*ty,l=Math.hypot(ux,uy,uz);ux/=l;uy/=l;uz/=l;
    const rx=ty*uz-tz*uy,ry=tz*ux-tx*uz,rz=tx*uy-ty*ux,c=cos(bank[i]),s=sin(bank[i]);
    u[j]=ux*c+rx*s;u[j+1]=uy*c+ry*s;u[j+2]=uz*c+rz*s;r[j]=rx*c-ux*s;r[j+1]=ry*c-uy*s;r[j+2]=rz*c-uz*s}
  for(let i=0;i<N;i++)time[i+1]=time[i]+ds/v[i];
  const idx=x=>{let a=0,b=N-1;while(a<b){const c=a+b>>1;if(px[c]<x)a=c+1;else b=c}return a};
  days.forEach((d,i)=>{const x=kx[d.knot],k=d.i=idx(x);d.s=(k-(px[k]-x)/(px[k]-px[W(k-1)]))*ds;d.n=i});
  let ext=[1e9,-1e9,1e9,-1e9],top=0;for(let i=0;i<N;i++){const j=i*3;ext=[min(ext[0],p[j]),max(ext[1],p[j]),min(ext[2],p[j+2]),max(ext[3],p[j+2])];top=max(top,p[j+1])}
  const years=n>330&&T.date(P.from,{year:'numeric'}).slice(-4)!==T.date(P.last,{year:'numeric'}).slice(-4);   // the same date can come round twice, so then every date carries its year
  const out={n,week,per,years,dated:(k,o)=>T.date(k,years?{year:'numeric',...o}:o),days,N,ds,L:N*ds,plan,p,t,u,r,v,bank,time,px,lift,lap:time[N],ext,top,R,W,idx,shape,A0,
    // Position and axes at any distance s, written into o so the frame loop allocates nothing.
    at(s,o){s=(s/ds%N+N)%N;const a=floor(s),k=s-a,i=a%N*3,j=(a+1)%N*3;
      const mixv=(q,e)=>e.set(q[i]+(q[j]-q[i])*k,q[i+1]+(q[j+1]-q[i+1])*k,q[i+2]+(q[j+2]-q[i+2])*k);
      mixv(p,o.p);mixv(t,o.t).normalize();mixv(u,o.u);mixv(r,o.r).normalize();o.u.crossVectors(o.r,o.t);o.v=v[a%N]+(v[(a+1)%N]-v[a%N])*k;o.i=a%N;return o},
    sAt(tt){tt=(tt%time[N]+time[N])%time[N];let a=0,b=N;while(a<b){const c=a+b>>1;if(time[c]<tt)a=c+1;else b=c}return a*ds}};
  return out;
};
const pose=()=>({p:new THREE.Vector3(),t:new THREE.Vector3(),u:new THREE.Vector3(),r:new THREE.Vector3(),v:0,i:0});

/* --------------------------------------------------------------- shaders */
// Every material ends in the same place: haze toward the sky's own colour, one soft shoulder for highlights, then sRGB.
const AIR=`
uniform vec3 uSun,uCam;uniform float uHaze;uniform sampler2D uCloud;
vec3 horizon(vec3 d){float s=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz)),0.);return mix(vec3(.36,.62,.90),vec3(1.0,.80,.52),pow(s,5.)*.8);}
vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 z=mix(vec3(.045,.255,.74),vec3(.016,.14,.52),smoothstep(.15,.9,y));
  vec3 c=mix(horizon(d),z,1.-exp(-y*5.2));float s=max(dot(d,uSun),0.);
  return c+vec3(1.,.72,.38)*(pow(s,14.)*.30+pow(s,120.)*.7);}
vec4 cloudAt(vec3 d){float e=asin(clamp(d.y,0.,1.))/1.45;return texture2D(uCloud,vec2(atan(d.z,d.x)*.15915494+.5,sqrt(e)));}
vec3 skyAll(vec3 d){vec3 c=skyBase(d);vec4 k=cloudAt(d);return c*(1.-k.a)+k.rgb;}
vec3 envAt(vec3 d){return d.y>0.?skyAll(d):mix(vec3(.10,.24,.05),horizon(d)*.7,exp(d.y*9.)*.6);}
vec3 toScreen(vec3 c){c=max(vec3(0.),mix(vec3(dot(c,vec3(.25,.65,.10))),c,1.08));c=c*c*(.42)/(c+.12)+c*.62;vec3 s=.68+.32*(1.-exp(-(c-.68)/.32));c=mix(c,s,step(.68,c));return mix(pow(max(c,0.),vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
vec3 air(vec3 c,vec3 w){vec3 v=w-uCam;float l=length(v);return mix(c,horizon(v/l),(1.-exp(-l*uHaze))*.92);}
`;
const NOISE=`
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Cumulus clouds: marched once through a slab of puffy noise into a panorama, then only looked up.
const CLOUDS=`precision highp float;varying vec2 vUv;uniform vec3 uSun;${NOISE}
const float B=850.,H=1050.;
// Cumulus grow from separate cells: wide flat feet, tall crowns where the cell is strong.
float cover(vec2 p){vec2 q=p*.00082+vec2(2.3,7.7);float c=n2(q)*.68+n2(q*2.3+9.1)*.32;return smoothstep(.61,.85,c)*smoothstep(2200.,5200.,length(p));}
float dens(vec3 p,float c,int lod){float h=(p.y-B)/H;if(h<0.||c<=0.)return 0.;
  float d=sqrt(c)*.92-h;if(d<-.34)return 0.;
  float b=abs(n3(p*.0029)*2.-1.)*.62+abs(n3(p*.0068+7.)*2.-1.)*.30;if(lod>0)b+=abs(n3(p*.015+3.)*2.-1.)*.12;
  d+=(b-.40)*.72*smoothstep(-.03,.16,h);return smoothstep(0.,.11,d)*smoothstep(0.,.045,h);}
void main(){float el=vUv.y*vUv.y*1.45,az=(vUv.x-.5)*6.2831853;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
  if(d.y<.03){gl_FragColor=vec4(0);return;}
  float t0=B/d.y,t1=min((B+H)/d.y,t0+17000.),t=t0+60.*h21(gl_FragCoord.xy),T=1.,first=-1.;vec3 L=vec3(0);
  float mu=max(dot(d,uSun),0.),ph=.80+.5*pow(mu,5.)+1.6*pow(mu,50.);
  for(int i=0;i<STEPS;i++){if(t>t1)break;vec3 p=d*t;float c=cover(p.xz),dt=c>0.?14.+t*.0022:60.+t*.006;if(c>0.){float k=dens(p,c,1);if(k>.002){if(first<0.)first=t;
      float tau=0.;for(int j=1;j<6;j++){vec3 q=p+uSun*float(j*j)*20.;tau+=dens(q,cover(q.xz),0)*float(2*j-1)*20.;}
      float h=(p.y-B)/H,sun=exp(-tau*.0200)*.95+exp(-tau*.0045)*.30;
      vec3 e=vec3(1.0,.90,.75)*sun*ph+mix(vec3(.34,.48,.72),vec3(.50,.66,.92),clamp(h*1.5,0.,1.))*.60;
      float a=1.-exp(-k*dt*.022);L+=T*a*e;T*=1.-a;if(T<.02)break;}}
    t+=dt;}
  float far=exp(-max(first,0.)*.000045)*smoothstep(.03,.09,d.y);gl_FragColor=vec4(L*far,(1.-T)*far);}`;
let cloudCache=null;   // the panorama is the same for every period, so march it once per visit
const cloudTexture=r=>{
  const W=4096,H=1024;
  if(!cloudCache){
    const gl2=r.capabilities.isWebGL2,rt=new THREE.WebGLRenderTarget(W,H,{depthBuffer:false}),cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const m=new THREE.ShaderMaterial({uniforms:{uSun:{value:SUN}},defines:{STEPS:gl2?300:120},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0,1);}',fragmentShader:CLOUDS,depthTest:false});
    const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m),s=new THREE.Scene();s.add(q);
    r.setRenderTarget(rt);rt.scissorTest=true;for(let i=0;i<16;i++){rt.scissor.set(i*W/16,0,W/16,H);r.setRenderTarget(rt);r.render(s,cam)}   // in strips, so no single draw is long
    cloudCache=new Uint8Array(W*H*4);r.readRenderTargetPixels(rt,0,0,W,H,cloudCache);r.setRenderTarget(null);rt.dispose();m.dispose();q.geometry.dispose()}
  const t=new THREE.DataTexture(cloudCache,W,H,THREE.RGBAFormat);t.wrapS=THREE.RepeatWrapping;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;
};

/* -------------------------------------------------------- geometry kit */
// Collects many small shapes into one vertex-coloured mesh. "part" lets instances swap in their own colours (see toyMaterial).
const lin=new Map(),L=c=>lin.get(c)||lin.set(c,T.lin(c)).get(c);
const tmpM=new THREE.Matrix4(),tmpA=new THREE.Vector3(),tmpB=new THREE.Vector3(),tmpC=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),ONE=new THREE.Vector3(1,1,1),UP=new THREE.Vector3(0,1,0);
class Kit{
  constructor(){this.v=[];this.n=[];this.c=[];this.p=[];this.ix=[];this.base=new THREE.Matrix4()}
  vert(x,y,z,nx,ny,nz,c,part=9){this.v.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(c.r,c.g,c.b);this.p.push(part);return this.v.length/3-1}
  add(geo,m,color,part=9,shade){
    const c=typeof color==='string'?L(color):color,P=geo.attributes.position,Q=geo.attributes.normal,b=this.v.length/3,M=tmpM.multiplyMatrices(this.base,m),N=new THREE.Matrix3().getNormalMatrix(M);
    for(let i=0;i<P.count;i++){tmpA.fromBufferAttribute(P,i);const k=shade?shade(tmpA):1;tmpA.applyMatrix4(M);tmpB.fromBufferAttribute(Q,i).applyMatrix3(N).normalize();
      this.v.push(tmpA.x,tmpA.y,tmpA.z);this.n.push(tmpB.x,tmpB.y,tmpB.z);this.c.push(c.r*k,c.g*k,c.b*k);this.p.push(part)}
    if(geo.index)for(const i of geo.index.array)this.ix.push(b+i);else for(let i=0;i<P.count;i++)this.ix.push(b+i);
    return this}
  at(x,y,z,ry=0){this.base.makeRotationY(ry).setPosition(x,y,z);return this}
  box(x,y,z,w,h,d,c,part,ry=0,rx=0,rz=0){return this.add(BOX,new THREE.Matrix4().compose(tmpA.set(x,y,z),tmpQ.setFromEuler(new THREE.Euler(rx,ry,rz)),tmpB.set(w,h,d)),c,part)}
  ball(x,y,z,r,c,part,sy=1,shade){return this.add(BALL,new THREE.Matrix4().compose(tmpA.set(x,y,z),tmpQ.identity(),tmpB.set(r,r*sy,r)),c,part,shade)}
  tube(ax,ay,az,bx,by,bz,r,c,part,seg=6,r2=r,open=false){tmpC.set(bx-ax,by-ay,bz-az);const l=tmpC.length(),g=new THREE.CylinderGeometry(r2,r,l,seg,1,open);
    this.add(g,new THREE.Matrix4().compose(new THREE.Vector3((ax+bx)/2,(ay+by)/2,(az+bz)/2),tmpQ.setFromUnitVectors(UP,tmpC.normalize()),ONE),c,part);g.dispose();return this}
  // A turned shape in flat candy gores: prof is [[radius,y],...] from bottom to top, cols cycles around.
  gore(x,y,z,prof,seg,cols,parts){for(let s=0;s<seg;s++){const a=s/seg*TAU,b=(s+1)/seg*TAU,c=L(cols[s%cols.length]),pt=parts?parts[s%parts.length]:9;
    for(let i=0;i<prof.length-1;i++){const [r0,y0]=prof[i],[r1,y1]=prof[i+1],ny=r0-r1,nl=Math.hypot(ny,y1-y0)||1,h=(y1-y0)/nl,am=(a+b)/2;
      const nn=q=>new THREE.Vector3(cos(q)*h,ny/nl,sin(q)*h).transformDirection(this.base),pp=(r,q,yy)=>new THREE.Vector3(x+cos(q)*r,y+yy,z+sin(q)*r).applyMatrix4(this.base);
      const na=nn(a*.7+am*.3),nb=nn(b*.7+am*.3),k=[[r0,a,y0,na],[r0,b,y0,nb],[r1,b,y1,nb],[r1,a,y1,na]].map(([r,q,yy,m])=>{const o=pp(r,q,yy);return this.vert(o.x,o.y,o.z,m.x,m.y,m.z,c,pt)});
      this.ix.push(k[0],k[2],k[1],k[0],k[3],k[2])}}return this}
  tri(a,b,c,col){tmpA.subVectors(b,a);tmpB.subVectors(c,a);tmpC.crossVectors(tmpA,tmpB).normalize();const n=tmpC,k=L(col);this.ix.push(this.vert(a.x,a.y,a.z,n.x,n.y,n.z,k),this.vert(b.x,b.y,b.z,n.x,n.y,n.z,k),this.vert(c.x,c.y,c.z,n.x,n.y,n.z,k));return this}
  // Skin over a row of rounded cross-sections: {z,w,h,y,e} (half width, half height, centre height, corner exponent).
  loft(secs,seg,color,part){const c=L(color),b=this.v.length/3,P=[];
    for(const s of secs)for(let k=0;k<=seg;k++){const a=k/seg*TAU,x=cos(a),y=sin(a),e=2/(s.e||4);P.push(new THREE.Vector3((s.x||0)+Math.sign(x)*abs(x)**e*s.w,s.y+Math.sign(y)*abs(y)**e*s.h,s.z))}
    const g=new THREE.BufferGeometry(),ix=[],w=seg+1;for(let i=0;i<secs.length-1;i++)for(let k=0;k<seg;k++){const a=i*w+k;ix.push(a,a+1,a+w,a+1,a+w+1,a+w)}
    g.setFromPoints(P);g.setIndex(ix);g.computeVertexNormals();this.add(g,new THREE.Matrix4(),color,part);g.dispose();return this}
  geo(){const g=new THREE.BufferGeometry(),f=(a,n)=>new THREE.BufferAttribute(new Float32Array(a),n);g.setAttribute('position',f(this.v,3));g.setAttribute('normal',f(this.n,3));g.setAttribute('color',f(this.c,3));g.setAttribute('part',f(this.p,1));
    g.setIndex(this.v.length/3>65535?new THREE.BufferAttribute(new Uint32Array(this.ix),1):new THREE.BufferAttribute(new Uint16Array(this.ix),1));return g}
}
const STICK=new THREE.BoxGeometry(1,1,1);STICK.setIndex([...STICK.index.array].slice(0,24));STICK.clearGroups();   // timber without its end grain, which is always buried in a joint
const BOX=new THREE.BoxGeometry(1,1,1),HEAD=new THREE.SphereGeometry(1,7,5),BALL=new THREE.SphereGeometry(1,10,7);

/* ------------------------------------------------------- shape library */
// Parts 0, 1 and 2 take an instance's own colours A, B and C; 3 is a dark version of C (hair); arms are part .25.
const personGeo=()=>{const k=new Kit(),w=L('#fff');
  const dot=(y,z,r,part,sy)=>k.add(HEAD,new THREE.Matrix4().compose(tmpA.set(0,y,z),tmpQ.identity(),tmpB.set(r,r*sy,r)),w,part);
  k.tube(0,0,0,0,.86,0,.15,w,1,7,.17,true).tube(0,.8,0,0,1.42,0,.2,w,0,7,.15);dot(1.62,0,.155,2,1.1);dot(1.68,.035,.165,3,.92);
  for(const s of [-1,1]){k.box(s*.235,1.1,0,.085,.52,.1,w,.25);k.box(s*.235,.82,0,.075,.1,.09,w,2.25)}return k.geo()};
const riderGeo=()=>{const k=new Kit(),w=L('#fff');
  k.tube(0,.02,0,0,.56,0,.2,w,0,8,.17).ball(0,.78,0,.165,w,2,1.12).ball(0,.85,.04,.175,w,3,.9);
  for(const s of [-1,1]){k.box(s*.25,.3,-.02,.09,.46,.1,w,.25);k.box(s*.25,.05,-.02,.08,.1,.09,w,2.25)}return k.geo()};
const carGeo=()=>{const k=new Kit();
  k.loft([{z:-1.22,w:.70,h:.10,y:.46},{z:-1.2,w:.80,h:.26,y:.52},{z:-.9,w:.84,h:.32,y:.55},{z:.9,w:.84,h:.32,y:.55},{z:1.2,w:.80,h:.26,y:.52},{z:1.22,w:.70,h:.1,y:.46}],22,'#fff',0);
  k.loft([{z:-1.21,w:.815,h:.045,y:.50,e:8},{z:-.9,w:.862,h:.05,y:.53,e:8},{z:.9,w:.862,h:.05,y:.53,e:8},{z:1.21,w:.815,h:.045,y:.50,e:8}],16,'#fffaf0');
  k.box(0,.84,0,1.4,.09,2.0,'#2a1a2c');
  for(const z of [-.05,1.02]){for(const x of [-.36,.36])k.loft([{z:z-.02,w:.29,h:.42,y:1.14,e:5},{z:z+.13,w:.27,h:.4,y:1.15,e:5}],12,'#7c1020');k.box(0,1.04,z-.62,1.36,.07,.07,'#e9edf2')}
  k.box(0,.2,0,.9,.14,2.1,'#3a4150');for(const z of [-.75,.75])for(const s of [-1,1]){k.tube(s*.52,.1,z,s*.72,.1,z,.13,'#252a33',9,10);k.box(s*.7,-.02,z,.08,.36,.3,'#4b5364')}
  return k.geo()};
const noseGeo=()=>{const k=new Kit();
  k.loft([{z:-1.1,w:.84,h:.34,y:.60,e:3.6},{z:-1.5,w:.80,h:.34,y:.60,e:3.1},{z:-1.9,w:.68,h:.29,y:.57,e:2.6},{z:-2.2,w:.48,h:.2,y:.52,e:2.2},{z:-2.38,w:.22,h:.09,y:.49,e:2},{z:-2.42,w:.02,h:.01,y:.48,e:2}],26,'#fff',0);
  k.loft([{z:-1.0,w:.60,h:.09,y:.95,e:3},{z:-1.25,w:.52,h:.09,y:.95,e:3},{z:-1.62,w:.3,h:.03,y:.93,e:2.4}],16,'#e5242f');           // painted cowl
  for(const x of [-.13,.13])k.loft([{z:-1.0,w:.055,h:.012,y:1.042,e:4},{z:-1.25,w:.055,h:.012,y:1.042,e:4},{z:-1.63,w:.04,h:.012,y:.958,e:4}].map(q=>({...q,x})),10,'#fffaf0');
  k.loft([{z:-1.12,w:.862,h:.05,y:.53,e:6},{z:-1.5,w:.825,h:.05,y:.53,e:5},{z:-1.9,w:.70,h:.05,y:.52,e:4},{z:-2.2,w:.495,h:.045,y:.51,e:3},{z:-2.4,w:.21,h:.04,y:.49,e:2.4}],20,'#fffaf0');
  k.tube(-.60,.975,-1.0,.60,.975,-1.0,.075,'#2b2f3b',9,10);for(const s of [-1,1])k.ball(s*.60,.975,-1.0,.075,'#2b2f3b');           // padded roll along the edge of the dash
  for(const s of [-1,1]){k.ball(s*.42,.62,-2.04,.13,'#fff6d6');k.tube(s*.42,.62,-1.9,s*.42,.62,-2.05,.155,'#f3c33c',9,12)}
  return k.geo()};
const blobs=(k,list,dark,light)=>{for(const [x,y,z,r,sy,fine=1] of list){const g=new THREE.IcosahedronGeometry(1,fine),p=g.attributes.position;
    for(let i=0;i<p.count;i++){tmpA.fromBufferAttribute(p,i);const w=1+.10*sin(tmpA.x*5+x*7)*sin(tmpA.y*5+z*3)*sin(tmpA.z*5+1)+.05*sin(tmpA.x*11+tmpA.z*9);p.setXYZ(i,tmpA.x*w,tmpA.y*w,tmpA.z*w)}
    g.deleteAttribute('uv');const n=g.attributes.normal;for(let i=0;i<p.count;i++){tmpA.fromBufferAttribute(p,i).normalize();n.setXYZ(i,tmpA.x,tmpA.y,tmpA.z)}
    k.add(g,new THREE.Matrix4().compose(tmpA.set(x,y,z).clone(),tmpQ.identity(),tmpB.set(r,r*(sy||1),r)),'#fff',0,q=>dark+(light-dark)*(q.y*.5+.5));g.dispose()}};
const treeGeos=()=>{const out=[],bark='#6b4a35';let k=new Kit();
  k.tube(0,0,0,0,3.2,0,.26,bark,9,6,.18);blobs(k,[[0,5.1,0,2.5,.9],[1.5,4.1,.5,1.7],[-1.4,4.2,-.6,1.75],[.2,3.9,1.6,1.5],[-.3,6.6,-.3,1.6]],.42,1.12);out.push(k.geo());
  k=new Kit();k.tube(0,0,0,0,2,0,.2,bark,9,6,.16);blobs(k,[[0,5.2,0,1.25,3],[.35,3.6,.3,1.1,1.6]],.45,1.1);out.push(k.geo());                                    // poplar
  k=new Kit();k.tube(0,0,0,0,1.6,0,.22,bark,9,6,.2);for(let i=0;i<4;i++)k.gore(0,0,0,[[2.5-i*.55,1.2+i*1.7],[2.1-i*.5,1.5+i*1.7],[.12,4+i*1.75]],9,['#fff','#d8d8d8'],[0]);out.push(k.geo()); // fir
  k=new Kit();blobs(k,[[0,.5,0,1.1,.8],[.9,.4,.3,.85,.8,0],[-.8,.42,-.2,.9,.8,0]],.5,1.1);out.push(k.geo());                                                               // bush
  k=new Kit();k.tube(0,0,0,0,3.2,0,.26,bark,9,4,.18);blobs(k,[[0,5.0,0,2.7,1],[1.1,4,.5,1.9]],.42,1.12);out.push(k.geo());                                                              // round tree for the far woods
  return out};
const airGeo=()=>{const k=new Kit(),pr=[];for(let i=0;i<=11;i++){const f=i/11;pr.push([f<.28?1.1+(5.9-1.1)*sin(f/.28*PI/2)**.9:7*cos((f-.42)/.58*PI/2*.995)**.62*(f<.42?.98:1)||5.9,f*16])}
  pr[0]=[1.1,0];pr[1]=[2.6,1.5];pr[2]=[4.2,3.1];pr[3]=[5.7,5.0];pr[4]=[6.7,6.9];pr[5]=[7.15,8.7];pr[6]=[7.15,10.3];pr[7]=[6.7,11.9];pr[8]=[5.8,13.3];pr[9]=[4.3,14.6];pr[10]=[2.3,15.5];pr[11]=[.05,15.8];
  k.gore(0,4,0,pr,16,['#fff'],[0,1]);k.gore(0,4,0,[[7.2,8.8],[7.24,9.5],[7.2,10.2]],16,['#fff'],[2]);
  k.box(0,.55,0,1.7,1.1,1.7,'#a4662f');k.box(0,1.12,0,1.9,.14,1.9,'#e0a45a');for(const x of [-.8,.8])for(const z of [-.8,.8])k.tube(x,1.1,z,x*.95,4.1,z*.95,.035,'#5b4636',9,4);
  k.ball(-.3,1.55,0,.3,'#e8a37c');k.ball(.4,1.5,.2,.3,'#8d5a3c');return k.geo()};
const swanGeo=()=>{const k=new Kit(),w='#ffffff';k.loft([{z:-1.5,w:.2,h:.2,y:.5,e:2},{z:-1,w:.75,h:.45,y:.45,e:2.4},{z:0,w:1,h:.55,y:.42,e:2.6},{z:1,w:.8,h:.5,y:.55,e:2.4},{z:1.7,w:.15,h:.2,y:1,e:2}],14,w);
  k.tube(0,.6,-1.2,0,1.5,-1.6,.2,w,9,8,.16);k.tube(0,1.5,-1.6,0,2.2,-1.3,.16,w,9,8,.14);k.ball(0,2.3,-1.4,.25,w);k.tube(0,2.28,-1.6,0,2.2,-1.95,.1,'#ff8a1f',9,6,.02);
  for(const s of [-1,1])k.ball(s*.85,.75,.35,.62,w,9,.6);k.box(0,1.0,.1,.9,.1,.9,w,0);return k.geo()};
const cabinGeo=()=>{const k=new Kit();k.gore(0,-2.5,0,[[.25,0],[1.15,.25],[1.25,.95]],10,['#fff'],[0]);k.gore(0,-.9,0,[[1.45,0],[.9,.55],[.05,.8]],10,['#fff'],[0,1]);
  for(let i=0;i<5;i++){const a=i/5*TAU;k.tube(cos(a)*1.15,-1.6,sin(a)*1.15,cos(a)*1.25,-.85,sin(a)*1.25,.04,'#fff',9,4)}k.tube(0,-.1,0,0,.1,0,.1,'#fff');
  k.ball(-.4,-1.25,0,.22,'#c98962');k.ball(.4,-1.25,.1,.22,'#7a4c33');return k.geo()};
const chairGeo=()=>{const k=new Kit();k.box(0,-.1,0,.7,.1,.6,'#fff',0);k.box(0,.3,.3,.7,.7,.08,'#fff',0);k.tube(0,0,0,0,.6,0,.18,'#fff',1,6);k.ball(0,.82,0,.16,'#fff',2);k.box(0,-.35,-.35,.36,.5,.14,'#33415c');
  for(const s of [-.33,.33])k.tube(s,.5,.1,s*.3,7,0,.025,'#dfe6ee',9,3);return k.geo()};

/* ----------------------------------------------------------------- park */
const SKIN=['#f4c9a3','#e2a77c','#c98a5b','#9a6240','#6d4229','#fbd9bd'],SHIRT=['#ff4f5e','#ffc21f','#23a6d5','#fff','#ff8a2b','#34b36a','#ff7fb0','#2f56c9','#f6f0e4','#8be0d2'],PANTS=['#2b3a67','#465062','#c9b18b','#27303f','#7d8fa8','#e9e4da'];
const buildPark=(track,P,add,mats,lite)=>{
  const rnd=seeded(20261225),pickOf=a=>a[floor(rnd()*a.length)],big=track.n>40;
  const half=h=>1.55+h*.105,S=max(track.ext[1],-track.ext[0],track.ext[3],-track.ext[2])+270;
  // What is already standing where, on a 4 metre grid, so nothing is ever planted on the track.
  const GN=Math.ceil(S/2),grid=new Uint8Array(GN*GN),gi=x=>clamp(floor((x+S)/4),0,GN-1);
  const mark=(x,z,r)=>{for(let a=gi(x-r);a<=gi(x+r);a++)for(let b=gi(z-r);b<=gi(z+r);b++)if(Math.hypot(a*4+2-S-x,b*4+2-S-z)<r+2.4)grid[b*GN+a]=1};
  const free=(x,z,r)=>{if(max(abs(x),abs(z))>S-r-4)return false;for(let a=gi(x-r);a<=gi(x+r);a++)for(let b=gi(z-r);b<=gi(z+r);b++)if(grid[b*GN+a])return false;return true};
  for(let i=0;i<track.N;i+=6){const j=i*3;mark(track.p[j],track.p[j+2],half(track.p[j+1])+3)}
  // Points around the ring, pushed outward (positive) or toward the lake (negative).
  const ringAt=(a,off)=>{const [x,z]=track.shape(a),l=Math.hypot(x,z);return[x*track.R+x/l*off,z*track.R+z/l*off]};
  const inM=track.week?25:30,outM=track.week?31:37,loop=(off,soft)=>{const pts=[];for(let i=0;i<220;i++)pts.push(ringAt(track.A0+i/220*TAU,off));
    for(let k=0;k<soft;k++){const o=pts.map(p=>p.slice());for(let i=0;i<220;i++)for(const c of [0,1])pts[i][c]=(o[(i+219)%220][c]+o[i][c]*2+o[(i+1)%220][c])/4}return pts};
  const lake=loop(-inM,5),walk=loop(outM,8);

  // Ground plan: red is paths, green is sand and stone, blue is flower beds. The shader sharpens and colours it.
  const mc=document.createElement('canvas'),MS=2048;mc.width=mc.height=MS;const mx=mc.getContext('2d'),q=x=>(x+S)/(2*S)*MS,ql=l=>l/(2*S)*MS;
  mx.fillStyle='#000';mx.fillRect(0,0,MS,MS);mx.globalCompositeOperation='lighter';mx.lineJoin=mx.lineCap='round';
  const line=(pts,w,c,close)=>{mx.strokeStyle=c;mx.lineWidth=ql(w);mx.beginPath();pts.forEach(([x,z],i)=>mx[i?'lineTo':'moveTo'](q(x),q(z)));if(close)mx.closePath();mx.stroke()};
  const disc=(x,z,r,c)=>{mx.fillStyle=c;mx.beginPath();mx.arc(q(x),q(z),ql(r),0,7);mx.fill()};
  line(walk,7,'#f00',true);line(loop(-inM+6.5,5),4,'#f00',true);line(lake,5,'#0f0',true);
  const markWalk=pts=>pts.forEach(p=>mark(p[0],p[1],4.5));markWalk(walk);markWalk(loop(-inM+6.5,5));for(let f=0;f<=1;f+=.025)lake.forEach(p=>mark(p[0]*f,p[1]*f,track.week?5:9));

  // Fields of tulips in the foreground, marked with a half-strength blue that the shader turns into rows.
  const field=(x,z,w,d,ry)=>{if(!free(x,z,min(w,d)*.45))return;mx.save();mx.translate(q(x),q(z));mx.rotate(ry);mx.fillStyle='#000078';mx.fillRect(-ql(w)/2,-ql(d)/2,ql(w),ql(d));mx.restore();for(let i=-1;i<=1;i+=.25)for(let j=-1;j<=1;j+=.25)mark(x+(i*w*cos(ry)-j*d*sin(ry))/2,z+(i*w*sin(ry)+j*d*cos(ry))/2,3)};
  const fz=track.ext[3]+outM;
  const kit=new Kit(),spots=[];                                    // everything that stands still goes into one mesh
  const site=(a,off,r)=>{for(let k=0;k<9;k++){const [x,z]=ringAt(a,off+r+k*8);if(free(x,z,r*.8)||k===8){mark(x,z,r+1);disc(x,z,r,'#f00');const n=ringAt(a,outM);line([n,[x,z]],6,'#f00');for(let i=0;i<8;i++)mark(T.mix(n[0],x,i/8),T.mix(n[1],z,i/8),3);spots.push([x,z,r]);return[x,z]}}};
  const tent=(x,z,r,h,a,b,seg=20)=>{kit.at(x,0,z);kit.gore(0,0,0,[[r*.97,0],[r*.97,h*.34]],seg,[a,b]);kit.gore(0,0,0,[[r*1.08,h*.31],[r*.98,h*.40],[r*.55,h*.62],[r*.24,h*.82],[r*.05,h]],seg,[a,b]);
    kit.gore(0,0,0,[[r*1.1,h*.27],[r*1.08,h*.32]],seg*2,['#fff',a]);kit.tube(0,h*.98,0,0,h*1.22,0,.09,'#fff');flag(x,h*1.22,z,a)};
  const flags=[],flag=(x,y,z,c)=>flags.push([x,y,z,c]);
  const WR=big?33:track.week?21:25,WY=WR+4.5,wheelAt=site(1.0*PI,big?22:16,WR),carAt=site(.60*PI,8,13),topAt=site(.79*PI,8,19),swingAt=site(.47*PI,12,14),gateAt=site(track.A0/PI*PI-.02,2,12);
  tent(...topAt,15,17,'#e5242f','#fff6e8',24);
  for(const s of [-1,1])tent(topAt[0]+s*21,topAt[1]+10,5.5,8,s<0?'#19a7b8':'#ffb400','#fff6e8',14);
  // Food stalls and small tents along the promenade.
  for(let i=0;i<(big?46:26);i++){const a=track.A0+.15+i/(big?46:26)*(TAU-.3),[x,z]=ringAt(a,outM+9.5+rnd()*2);if(!free(x,z,3))continue;mark(x,z,4);const c=CANDY[i%6],ang=Math.atan2(x,z);
    if(i%3){kit.at(x,0,z,ang);kit.box(0,1,0,4.2,2,3,'#fff3df');kit.box(0,1.55,-1.52,3.4,.95,.06,'#4a2f3a');kit.box(0,1.05,-1.75,3.9,.12,.6,c);
      for(let k=0;k<8;k++)kit.box(-1.93+k*.55,2.62,-.45,.55,.09,4.1,k%2?'#fff':c,9,0,-.2);kit.box(0,3.35,.3,2.4,.8,.12,c);kit.box(0,3.35,.23,2.1,.5,.03,'#fff')}
    else tent(x,z,3,5.2,c,'#fff6e8',12)}
  for(const [a,b,w,d,ry] of [[-.62,62,96,44,.10],[.20,66,110,46,-.04],[.80,52,84,50,-.16],[-.18,122,104,40,.05],[.52,122,96,42,-.1],[-.95,120,90,46,.2]])field(a*track.ext[1],fz+b,w*(big?1:.6),d*(big?1:.7),ry);
  // Carousel: a striped top over a ring of horses (the ring turns, so it is separate).
  kit.at(carAt[0],0,carAt[1]);kit.gore(0,0,0,[[8.6,0],[8.6,.6],[8,.6]],28,['#ffd9e6','#ff5d8f']);kit.gore(0,0,0,[[9,5],[9.1,6.2],[5,7.8],[1.6,9.6],[.1,10.8]],24,['#ff5d8f','#fff6e8']);kit.gore(0,0,0,[[8.95,4.7],[9.05,5.05]],48,['#ffc21f','#fff']);kit.gore(0,0,0,[[2.1,.6],[2.1,5.4]],12,['#ffe9b0','#f7b733']);flag(carAt[0],10.8,carAt[1],'#ff5d8f');
  const ck=new Kit();for(let i=0;i<16;i++){const a=i/16*TAU,r=i%2?7:5.2,y=1.5+.45*sin(i*2.4),c=['#fff','#ffd36b','#8be0d2','#ffb3cc'][i%4];ck.at(cos(a)*r,0,sin(a)*r,-a);
    ck.tube(0,.6,0,0,5.2,0,.06,'#f3c33c');ck.loft([{z:-.75,w:.1,h:.12,y,e:2},{z:-.45,w:.25,h:.3,y,e:2.4},{z:.45,w:.26,h:.31,y,e:2.4},{z:.75,w:.1,h:.12,y:y+.05,e:2}],8,c);ck.tube(0,y+.1,-.55,0,y+.85,-.85,.15,c,9,6,.11);ck.tube(0,y+.85,-.8,0,y+.68,-1.25,.12,c,9,6,.07);ck.box(0,y+.33,.05,.42,.1,.5,'#e5242f');for(const z of [-.45,.45])for(const s of [-.14,.14])ck.tube(s,y-.2,z,s,y-.85,z-.2,.06,c,9,4)}
  const carousel=add(new THREE.Mesh(ck.geo(),mats.toy()));carousel.position.set(carAt[0],0,carAt[1]);
  // Swing ride: a mushroom on a mast; chairs fly out as it turns.
  kit.at(swingAt[0],0,swingAt[1]);kit.gore(0,0,0,[[3,0],[2.4,1.2],[1.1,2],[.9,17]],14,['#2f6fe4','#fff']);
  const sk=new Kit();sk.gore(0,0,0,[[1.4,-1.6],[7.2,.4],[7.3,1.3],[4,2.5],[.1,4]],20,['#ffc21f','#2f6fe4']);sk.gore(0,0,0,[[7.35,.1],[7.4,1.35]],40,['#fff','#ff5d8f']);const swing=add(new THREE.Mesh(sk.geo(),mats.toy()));swing.position.set(swingAt[0],17,swingAt[1]);swing.castShadow=true;flag(swingAt[0],21,swingAt[1],'#ffc21f');
  // Observation wheel.
  const wk=new Kit();for(const z of [-1.5,1.5]){for(let i=0;i<48;i++){const a=i/48*TAU,b=(i+1)/48*TAU;wk.tube(cos(a)*WR,sin(a)*WR,z,cos(b)*WR,sin(b)*WR,z,.26,i%4<2?'#fff':'#ff5d8f',9,6);wk.tube(cos(a)*WR*.86,sin(a)*WR*.86,z,cos(b)*WR*.86,sin(b)*WR*.86,z,.13,'#fff',9,4);const c=(a+b)/2;wk.tube(cos(a)*WR,sin(a)*WR,z,cos(c)*WR*.86,sin(c)*WR*.86,z,.07,'#fff',9,3);wk.tube(cos(b)*WR,sin(b)*WR,z,cos(c)*WR*.86,sin(c)*WR*.86,z,.07,'#fff',9,3)}
    for(let i=0;i<18;i++){const a=i/18*TAU;wk.tube(cos(a)*1.4,sin(a)*1.4,z,cos(a)*WR,sin(a)*WR,z,.09,'#fff',9,4)}}
  for(let i=0;i<18;i++){const a=i/18*TAU;wk.tube(cos(a)*WR,sin(a)*WR,-1.5,cos(a)*WR,sin(a)*WR,1.5,.14,'#ffc21f',9,5)}
  wk.tube(0,0,-3,0,0,3,1.1,'#ffc21f',9,14);for(const z of [-1.7,1.7])for(let i=0;i<12;i++){const a=i/12*TAU,b=(i+1)/12*TAU;wk.tube(cos(a)*4,sin(a)*4,z,cos(b)*4,sin(b)*4,z,.2,'#ff5d8f',9,5)}
  const wheel=add(new THREE.Mesh(wk.geo(),mats.toy()));wheel.position.set(wheelAt[0],WY,wheelAt[1]);wheel.castShadow=true;
  kit.at(wheelAt[0],0,wheelAt[1]);for(const z of [-3,3])for(const s of [-1,1])kit.tube(s*12,0,z*2.2,0,WY,z,.6,'#fff',9,8,.42);kit.box(0,.5,0,30,1,16,'#ffe2ec');

  // Station: a long platform that follows the track, with a striped barrel roof.
  const st=pose(),SL=30;for(let k=-SL/2;k<SL/2;k+=2.5){track.at(k+1.25-8,st);const ry=Math.atan2(-st.t.x,-st.t.z);kit.at(st.p.x,0,st.p.z,ry);
    for(const s of [-1,1]){kit.box(s*3.6,1.35,0,4,2.7,2.52,'#ffe9cf');kit.box(s*3.6,2.74,0,4.1,.1,2.52,'#d7a878');kit.box(s*1.68,2.8,0,.16,.12,2.52,'#ffc21f')}
    const c=(k/2.5|0)%2?'#e5242f':'#fff6e8';for(let i=0;i<9;i++){const a=PI*(i+.5)/9,r=6.1;kit.box(cos(a)*r,6.6+sin(a)*r*.55,0,2.26-abs(cos(a))*.75,.14,2.52,c,9,0,0,a-PI/2>0?Math.atan(.55*Math.tan(a-PI/2)):Math.atan(.55*Math.tan(a-PI/2)))}
    if((k/2.5|0)%3===0)for(const s of [-1,1])kit.tube(s*5.4,2.7,0,s*5.9,6.9,0,.13,'#fff')}
  track.at(-8,st);mark(st.p.x,st.p.z,24);
  const signs=[];track.at(-8+SL/2,st);

  // Lamp posts with bunting between them.
  let prev=null;walk.forEach(([x,z],i)=>{const n=walk[(i+1)%220],dx=n[0]-x,dz=n[1]-z,l=Math.hypot(dx,dz);if(big&&i%2)return;if(!big&&track.week&&i%3)return;const p=new THREE.Vector3(x+dz/l*4.3,4.6,z-dx/l*4.3);
    kit.at(0,0,0);kit.tube(p.x,0,p.z,p.x,4.7,p.z,.09,'#fff',9,5);kit.ball(p.x,4.95,p.z,.32,'#fff3c4');
    if(prev&&prev.distanceTo(p)<34){const m=floor(prev.distanceTo(p)/1.15);for(let k=0;k<m;k++){const f=(k+.5)/m,g=.36/m,at=f=>new THREE.Vector3(T.mix(prev.x,p.x,f),4.6-sin(f*PI)*1.3,T.mix(prev.z,p.z,f)),a=at(f-g),b=at(f+g),c=at(f);c.y-=.85;const col=CANDY[k%6];kit.tri(a,b,c,col);kit.tri(b,a,c,col)}}prev=p});

  // Month (or weekday) names cut into the lawn, on whichever side of the track faces the overview and has room.
  const names=[];{let was='';const o=pose(),th=track.week?9:track.n<40?9:13;mx.font='850 60px Anybody,"Arial Black"';for(const d of track.days){const s=track.week?T.date(d.k,{weekday:'long',month:undefined,day:undefined}):track.n<40?(T.dow(d.k)===0||d.n===0?T.date(d.k):was):T.date(d.k,{day:undefined,month:'long',year:track.years&&new Date(d.k*864e5).getUTCMonth()===0?'numeric':undefined});if(s===was)continue;was=s;
      const w=(mx.measureText(s).width+16)*th/84;let hit=null;
      for(let k=0;k<30&&!hit;k++){track.at(d.s+(k/3|0)*5,o);const z=o.p.z+(o.p.z>0?1:.9)*(12+k%3*5+th/2)+half(o.p.y)*.6;let ok=true;for(let i=0;i<=8&&ok;i++)ok=free(o.p.x+(i/8-.5)*w,z,th*.45);if(ok)hit=[s,o.p.x,z,th]}
      if(hit){names.push(hit);for(let i=0;i<=12;i++)mark(hit[1]+(i/12-.5)*w,hit[2],th*.6)}}}

  // Trees: woods outside, avenues and clumps inside, never close enough to block the view of the track.
  const lists=[[],[],[],[],[]],G=[['#4f9e2f','#64b23a','#3f8d33','#7cc142','#4fa548'],['#4b9a3a','#5fac3f'],['#1f7a4a','#2a8a55','#1a6b45'],['#5fb43c','#ff8fb4','#ffd04a','#ffffff','#79c24a']];
  // The side camera rides beside the low track, so nothing may grow where it passes or right before it.
  const lens=[];{const o=pose();for(let s=-SL/2;s<SL/2;s+=2.5){track.at(s,o);if(o.p.y>10)continue;const l=Math.hypot(o.t.x,o.t.z)||1,fx=o.t.x/l,fz=o.t.z/l,ca=cos(-.62),sa=sin(-.62),dx=(fz*ca-fx*sa)*15.4,dz=(-fx*ca-fz*sa)*15.4;lens.push([o.p.x+dx,o.p.z+dz,4.5],[o.p.x+dx*.6,o.p.z+dz*.6,3])}}
  const inShot=(x,z,r)=>lens.some(([a,b,c])=>Math.hypot(x-a,z-b)<c+r);
  const plant=(x,z,kind,s)=>{const t=[x,z,s,rnd()*TAU,pickOf(G[kind])];if(!inShot(x,z,kind===3?-1.5:s))lists[kind===0&&Math.hypot(x/ringX,z/ringZ)>1.45?4:kind].push(t)},ringX=track.ext[1],ringZ=track.ext[3];
  const wood=(x,z)=>sin(x*.021+1.3)*sin(z*.024+.4)+.5*sin(x*.05-z*.043);
  for(let i=0,k=0;i<26000&&k<(big?1500:1100)*(lite?.55:1);i++){const x=(rnd()*2-1)*(S-8),z=(rnd()*2-1)*(S-8),d=Math.hypot(x/track.R/1.05,z/track.R/track.shape(PI*1.5)[1]*-1/1.05);const front=z>0&&d<1.75;
    if(wood(x,z)<(d<1.35?.62:front?.42:.02)||!free(x,z,front?5:3))continue;const kind=wood(z,x)>.35?2:rnd()<.2?1:0;plant(x,z,kind,kind===2?.9+rnd()*.9:.75+rnd()*.75);mark(x,z,1.2);k++}
  walk.forEach(([x,z],i)=>{if(i%4)return;const l=Math.hypot(x,z),a=[x+x/l*6.3,z+z/l*6.3];if(free(a[0],a[1],1.2)){plant(a[0],a[1],1,.62+rnd()*.15);mark(a[0],a[1],1)}});
  for(let i=0;i<(big?420:260);i++){const a=rnd()*TAU,[x,z]=ringAt(a,rnd()<.6?outM-5.8+rnd()*1.2:-inM+10.5+rnd()*1.5);plant(x,z,3,.6+rnd()*.7);disc(x,z,2.2,'#00f')}
  for(const [x,z,r] of spots)for(let i=0;i<14;i++){const a=i/14*TAU,X=x+cos(a)*(r+2),Z=z+sin(a)*(r+2);if(i%7<5){plant(X,Z,3,.7+rnd()*.4);disc(X,Z,1.8,'#00f')}}
  const leaf=mats.leaf();treeGeos().forEach((geo,k)=>{for(const m of sectors(geo,leaf,lists[k],k===2?5:7,([x,z,s,r],i,M)=>M.compose(tmpA.set(x,0,z),tmpQ.setFromAxisAngle(UP,r),tmpB.set(s,s*(.9+.2*((i*7)%5)/5),s)),t=>[t[4],t[4],t[4]],t=>t)){m.castShadow=m.receiveShadow=true;add(m,k<3||k===4)}geo.dispose()});

  // People: strollers on the promenade, crowds at the rides, a queue on the platform.
  const folk=[],stand=(x,y,z,ry)=>folk.push([x,y,z,ry,.92+rnd()*.22]);
  for(let i=0;i<(big?420:260)*(lite?.6:1);i++){const k=floor(rnd()*220),a=walk[k],b=walk[(k+1)%220],f=rnd(),o=(rnd()-.5)*5.4,l=Math.hypot(b[0]-a[0],b[1]-a[1]);stand(T.mix(a[0],b[0],f)+(b[1]-a[1])/l*o,0,T.mix(a[1],b[1],f)-(b[0]-a[0])/l*o,Math.atan2(-a[0],-a[1])+PI+(rnd()-.5)*2)}
  for(const [x,z,r] of spots)for(let i=0;i<22;i++){const a=rnd()*TAU,d=r*(.86+rnd()*.13);stand(x+cos(a)*d,0,z+sin(a)*d,rnd()*TAU)}
  for(let i=0;i<54;i++){const s=rnd()*SL-SL/2-8,side=rnd()<.5?-1:1;track.at(s,st);const o=side*(2.3+rnd()*2.6);stand(st.p.x+st.r.x*o,2.8,st.p.z+st.r.z*o,Math.atan2(-st.r.x*side,-st.r.z*side)+PI+(rnd()-.5))}
  for(const m of sectors(personGeo(),mats.toy({person:true}),folk,8,([x,y,z,r,s],i,M)=>M.compose(tmpA.set(x,y,z),tmpQ.setFromAxisAngle(UP,r),tmpB.set(s*1.12,s*1.12,s*1.12)),()=>[pickOf(SHIRT),pickOf(PANTS),pickOf(SKIN)],f=>[f[0],f[2]])){m.castShadow=true;add(m)}

  // Flags on every tent, waving in the shader.
  const fk=new Kit();for(const [x,y,z,c] of flags){fk.at(x,y,z);const a=tmpV(x,y-.05,z),b=tmpV(x,y-1.1,z);for(let i=0;i<4;i++){const f=i/4,g=(i+1)/4,w=2.4,p0=tmpV(x+f*w,y-.05-f*.45,z),p1=tmpV(x+f*w,y-1.1+f*.45,z),p2=tmpV(x+g*w,y-.05-g*.45,z),p3=tmpV(x+g*w,y-1.1+g*.45,z);fk.tri(p0,p1,p2,c);fk.tri(p1,p3,p2,c)}}
  const still=add(new THREE.Mesh(kit.geo(),mats.toy()),true);still.castShadow=still.receiveShadow=true;
  if(flags.length){const f=add(new THREE.Mesh(fk.geo(),mats.toy({wave:true})),true);f.material.side=THREE.DoubleSide}

  // Things that move and need their own matrices: cabins, chairs, swan boats, hot-air balloons.
  const inst=(geo,n,cols,layer)=>{const m=new THREE.InstancedMesh(geo,mats.toy({tinted:true}),n);tint(geo,Array.from({length:n},(_,i)=>cols(i)));m.frustumCulled=false;m.castShadow=false;return add(m,layer)};
  const cabins=inst(cabinGeo(),18,i=>[CANDY[i%6],'#fff','#fff'],true),chairs=inst(chairGeo(),16,i=>[CANDY[(i*5)%6],SHIRT[i%10],SKIN[i%6]]),swans=inst(swanGeo(),big?14:8,i=>[CANDY[i%6],'#fff','#fff'],true);
  const AIRC=[['#e5242f','#fff6e8','#ffc21f'],['#19a7b8','#fff6e8','#ff5d8f'],['#ffb400','#ff5d2a','#fff'],['#ff5d8f','#fff6e8','#2f6fe4'],['#2f6fe4','#ffd23f','#fff'],['#ff7a1a','#fff6e8','#19a7b8'],['#35b36b','#fff6e8','#ffc21f']];
  const airs=inst(airGeo(),7,i=>AIRC[i],true),W=track.R;
  const airAt=[[-.70,.10,-1.5,1.3],[.22,.30,-1.5,1.3],[.46,.50,-2.3,1.7],[1.30,.34,-.7,1.4],[-1.6,.04,-.7,1.2],[.90,.62,-2.6,1.7],[-.30,.14,-2.3,1.5]].map(a=>[a[0]*max(W,130),30+a[1]*170,a[2]*max(W,130)*.62,a[3]]);
  const swanAt=Array.from({length:swans.count},(_,i)=>[rnd()*TAU,.35+rnd()*.42,(rnd()<.5?-1:1)*(.7+rnd()*.6)]);
  const M=new THREE.Matrix4(),e=new THREE.Euler();
  const lakeAt=(a,f)=>{const k=((a/TAU*220)%220+220)%220,i=floor(k),p=lake[i],n=lake[(i+1)%220];return[(p[0]+(n[0]-p[0])*(k-i))*f,(p[1]+(n[1]-p[1])*(k-i))*f]};
  const move=(t,still)=>{
    const w=still?.2:t*.085;wheel.rotation.z=w;for(let i=0;i<18;i++){const a=w+i/18*TAU;M.makeRotationZ(sin(t*1.1+i)*.05).setPosition(wheelAt[0]+cos(a)*WR,WY+sin(a)*WR,wheelAt[1]);cabins.setMatrixAt(i,M)}cabins.instanceMatrix.needsUpdate=true;
    carousel.rotation.y=-t*.42;const sp=t*.95;swing.rotation.y=-sp;for(let i=0;i<16;i++){const a=sp+i/16*TAU,tilt=.62;const r=6.6+sin(tilt)*7;e.set(0,-a,0);tmpQ.setFromEuler(e);tmpC.set(sin(a),0,-cos(a));M.compose(tmpA.set(swingAt[0]+cos(a)*r,17.3-cos(tilt)*7,swingAt[1]+sin(a)*r),tmpQ2.setFromAxisAngle(tmpC.set(-sin(a),0,cos(a)),tilt).multiply(tmpQ),ONE);chairs.setMatrixAt(i,M)}chairs.instanceMatrix.needsUpdate=true;
    for(let i=0;i<swans.count;i++){const s=swanAt[i],a=s[0]+t*.008*s[2]/(s[1]+.2),p=lakeAt(a,s[1]),n=lakeAt(a+.02*Math.sign(s[2]),s[1]);tmpB.set(1.5,1.5,1.5);M.compose(tmpA.set(p[0],.02+sin(t*1.3+i)*.04,p[1]),tmpQ.setFromAxisAngle(UP,Math.atan2(p[0]-n[0],p[1]-n[1])),tmpB);swans.setMatrixAt(i,M)}swans.instanceMatrix.needsUpdate=true;
    for(let i=0;i<7;i++){const a=airAt[i];tmpB.set(a[3],a[3],a[3]);M.compose(tmpA.set(a[0]+sin(t*.03+i*2)*14,a[1]+sin(t*.16+i*1.7)*2.5,a[2]+cos(t*.025+i)*10),tmpQ.setFromAxisAngle(UP,i+t*.04),tmpB);airs.setMatrixAt(i,M)}airs.instanceMatrix.needsUpdate=true};
  return {S,lake,walk,names,mask:mc,half,ringAt,move,carAt,free,mark,inM,outM,wheelAt,WR,WY};
};
const tmpQ2=new THREE.Quaternion(),tmpV=(x,y,z)=>new THREE.Vector3(x,y,z);
// Three colours per instance for parts 0, 1 and 2.
// Splits a big crowd of instances into sectors around the ring, so whole sectors behind the camera are skipped.
const sectors=(geo,mat,items,n,place,cols,make)=>{const out=Array.from({length:n},()=>[]);for(const e of items){const [x,z]=make(e);out[floor((Math.atan2(z,x)/TAU+.5)*n*.9999)].push(e)}
  return out.filter(l=>l.length).map(l=>{const g=geo.clone(),m=new THREE.InstancedMesh(g,mat,l.length),bx=new THREE.Box3(),v=new THREE.Vector3();l.forEach((e,i)=>{place(e,i,tmpM);m.setMatrixAt(i,tmpM);bx.expandByPoint(v.setFromMatrixPosition(tmpM))});
    if(cols)tint(g,l.map(cols));g.boundingSphere=bx.getBoundingSphere(new THREE.Sphere());g.boundingSphere.radius+=16;return m})};
const tint=(geo,list)=>{['iA','iB','iC'].forEach((k,c)=>{const a=new Float32Array(list.length*3);list.forEach((l,i)=>{const q=L(l[c]);a[i*3]=q.r;a[i*3+1]=q.g;a[i*3+2]=q.b});geo.setAttribute(k,new THREE.InstancedBufferAttribute(a,3))})};

/* ------------------------------------------------------------- materials */
const materials=U=>{
  const all=[];let n=0;
  // Adds world position, haze and the shared colour curve to a stock three.js material.
  const patch=(m,{pars='',vert='',color='',frag='',light='',fpars='',uniforms={}}={})=>{
    const id='coaster'+n++;all.push(m);m.customProgramCacheKey=()=>id;
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,uniforms);
      s.vertexShader='varying vec3 vHz;uniform float uTime;\n'+pars+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+vert).replace('#include <color_vertex>','#include <color_vertex>\n'+color)
        .replace('#include <project_vertex>','#include <project_vertex>\nvec4 hz=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nhz=instanceMatrix*hz;\n#endif\nvHz=(modelMatrix*hz).xyz;');
      s.fragmentShader='varying vec3 vHz;uniform float uTime;\n'+AIR+fpars+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+frag)
        .replace('#include <encodings_fragment>',light+'\ngl_FragColor.rgb=toScreen(air(gl_FragColor.rgb,vHz));').replace('#include <fog_fragment>','')};
    return m};
  const INST='attribute float part;\nattribute vec3 iA,iB,iC;\n',PART='attribute float part;\n';
  const SWAP='vColor.xyz=part<.6?iA:part<1.6?iB:part<2.6?iC:part<3.6?iC*.22:color;';
  const V=THREE.FrontSide;
  // Reflections come from the same sky function the dome uses, so paint and steel sit in the scene.
  const GLOSS='vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vHz-uCam);float gF=.06+.9*pow(1.-max(dot(-gV,gN),0.),4.);gl_FragColor.rgb+=envAt(reflect(gV,gN))*gF*uGloss;';
  return {
    all,patch,
    timber:()=>patch(new THREE.MeshLambertMaterial({color:'#fff'}),{fpars:'\n'}),
    toy:({person,tinted,wave}={})=>patch(new THREE.MeshLambertMaterial({vertexColors:true}),
      person?{pars:INST+'uniform vec3 uTrain;\n',color:SWAP,vert:`
        vec3 at=vec3(instanceMatrix[3]);float near=1.-smoothstep(14.,46.,distance(at,uTrain)),se=fract(at.x*3.1+at.z*1.7)*6.28;
        if(part>.2&&part<.3||part>2.2&&part<2.3){float a=near*(2.7+.25*sin(uTime*9.+se));vec2 q=transformed.yz-vec2(1.34,0.);transformed.yz=vec2(1.34,0.)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));}
        transformed.y+=near*abs(sin(uTime*7.+se))*.22;`}
      :tinted?{pars:INST,color:SWAP}
      :wave?{vert:'transformed.z+=sin(uTime*6.+position.x*1.9+position.z)*.22;transformed.y+=sin(uTime*5.+position.x*1.3)*.06;'}:{}),
    leaf:()=>patch(new THREE.MeshLambertMaterial({vertexColors:true}),{pars:INST,color:'vColor.xyz=part<.6?color*iA:color;',fpars:NOISE,
      frag:'float lf=distance(vHz,uCam);float lk=n3(vHz*2.6)*.6+n3(vHz*6.5)*.4;diffuseColor.rgb*=mix(1.,.55+.9*lk,exp(-lf*.006));'}),
    gloss:(o,{rider,car,gloss=1,spec=.5}={})=>patch(new THREE.MeshPhongMaterial({shininess:120,specular:new THREE.Color(spec,spec,spec),...o}),{uniforms:{uGloss:{value:gloss}},fpars:'uniform float uGloss;\n',light:GLOSS,...(car?{pars:INST,color:SWAP}:{})}),
    rider:u=>patch(new THREE.MeshLambertMaterial({vertexColors:true}),{uniforms:u,pars:INST+'uniform float uArms;\n',color:SWAP,vert:`
        float se=float(gl_InstanceID%7);if(part>.2&&part<.3||part>2.2&&part<2.3){float a=-.95-uArms*(1.95+.12*sin(uTime*11.+se));vec2 q=transformed.yz-vec2(.5,0.);transformed.yz=vec2(.5,0.)+vec2(q.x*cos(a)+q.y*sin(a),-q.x*sin(a)+q.y*cos(a));}`.replace('float(gl_InstanceID%7)','iA.x*9.+iC.y*5.')}),
    ground:u=>patch(new THREE.MeshLambertMaterial({color:'#fff'}),{uniforms:u,fpars:NOISE+'uniform sampler2D uMask;uniform float uS;\n',frag:`
      vec2 w=vHz.xz;float gd=distance(vHz,uCam),far=smoothstep(uS*.86,uS*1.0,max(abs(w.x),abs(w.y)));
      vec3 m=texture2D(uMask,vec2(w.x,-w.y)/(2.*uS)+.5).rgb*(1.-far);
      float big=n2(w*.012)*.6+n2(w*.04)*.4,fineF=exp(-gd*.035),midF=exp(-gd*.008);
      vec3 grass=mix(vec3(.070,.265,.036),vec3(.205,.405,.066),smoothstep(.25,.75,big));
      float lawn=smoothstep(.62,.50,abs(n2(w*.0055+8.)*2.-1.))*(1.-far),mow=smoothstep(-.12,.12,sin(dot(w,vec2(.62,.78))*.42));grass*=mix(1.,.84+.28*mow,lawn*.9*exp(-gd*.0022));
      float drift=smoothstep(.60,.78,n2(w*.028+30.))*(1.-lawn)*(1.-far);grass=mix(grass,mix(vec3(.62,.50,.03),vec3(.75,.72,.55),n2(w*.05)),drift*(.22+.45*step(.66,h21(floor(w*2.4)))*midF));
      grass*=1.+(n2(w*1.1)-.5)*.35*midF+(n2(w*vec2(9.,7.))-.5)*.75*fineF;
      vec3 wood=mix(vec3(.022,.105,.022),vec3(.06,.20,.03),n2(w*.09));wood*=.75+.5*n2(w*.035);grass=mix(grass,wood,far*smoothstep(.40,.50,n2(w*.0042+4.)+(n2(w*.03)-.5)*.16));
      float e=(n2(w*1.7)-.5)*.10*midF,path=smoothstep(.40,.60,m.r+e),sand=smoothstep(.40,.60,m.g+e);
      vec3 pave=mix(vec3(.78,.55,.36),vec3(.86,.64,.44),n2(w*.3));vec2 br=w*vec2(1.6,3.2);br.x+=.5*mod(floor(br.y),2.);vec2 bf=abs(fract(br)-.5);pave*=1.-.20*smoothstep(.42,.49,max(bf.x,bf.y*.96))*fineF+(h21(floor(br))-.5)*.16*midF;
      pave=mix(pave,vec3(.95,.88,.78),smoothstep(.40,.5,m.r+e)*(1.-smoothstep(.5,.62,m.r+e)));
      vec3 col=mix(grass,vec3(.80,.66,.42)*(.92+.16*n2(w*2.)),sand);col=mix(col,pave,path);
      float tul=smoothstep(.22,.30,m.b)*(1.-smoothstep(.55,.62,m.b))*(1.-path);if(tul>0.){float rw=w.y*.29+w.x*.02,ri=floor(rw),k=mod(ri,6.),gap2=smoothstep(.02,.12,abs(fract(rw)-.5)-.36);vec3 fl=k<1.?vec3(.93,.03,.07):k<2.?vec3(1.,.66,.01):k<3.?vec3(.98,.16,.36):k<4.?vec3(1.,.93,.80):k<5.?vec3(1.,.27,.01):vec3(.62,.03,.30);
        float tuft=n2(w*5.)*.5+n2(w*11.)*.5;col=mix(col,mix(fl*mix(1.,.55+.9*tuft,midF),vec3(.07,.24,.04),max(gap2,smoothstep(.62,.8,tuft)*.5*midF)),tul);}
      float bed=smoothstep(.62,.8,m.b)*(1.-path);if(bed>0.){vec2 c=floor(w*2.6);float k=h21(c);vec3 fl=k<.3?vec3(.95,.08,.22):k<.55?vec3(1.,.62,.02):k<.75?vec3(1.,.95,.85):vec3(.95,.25,.45);float dotf=smoothstep(.5,.3,length(fract(w*2.6)-.5));
        col=mix(col,mix(vec3(.10,.28,.05),fl,mix(.55,dotf,midF)),bed);}
      diffuseColor.rgb=col;`})
  };
};

/* ----------------------------------------------------------------- world */
WORLDS.push({key:'coaster',label:'Coaster',bg:'linear-gradient(#1c5fc4,#8cc7f5 60%,#6fb24a 61%)',fg:'#fff',on:'#0c3470',make(el,P){
  el.classList.add('coaster');
  const S=T.stage(el,{fov:50}),{r,scene,cam,canvas}=S,track=buildTrack(P),dated=track.dated,lite=matchMedia('(pointer:coarse)').matches;
  cam.far=6000;r.shadowMap.autoUpdate=false;r.autoClear=true;
  const gl2=r.capabilities.isWebGL2;
  const U={uSun:{value:SUN},uCam:{value:new THREE.Vector3()},uHaze:{value:track.week?.00055:.00040*min(1,650/(track.ext[1]-track.ext[0]))},uCloud:{value:cloudTexture(r)},uTime:{value:0},uTrain:{value:new THREE.Vector3()}};
  const mats=materials(U);
  // Layer 1 marks what the lake reflects.
  const add=(m,reflect)=>{if(reflect)m.layers.enable(1);scene.add(m);return m};
  const sun=new THREE.DirectionalLight('#fff',2.05);sun.color=T.lin('#ffe2b6');sun.castShadow=true;scene.add(sun);sun.layers.enable(1);
  const hemi=new THREE.HemisphereLight(T.lin('#8fbcff'),T.lin('#a3b389'),.78);scene.add(hemi);hemi.layers.enable(1);

  const park=buildPark(track,P,add,mats,lite);
  /* Sky dome */
  const dome=new THREE.Mesh(new THREE.SphereGeometry(4500,32,16),new THREE.ShaderMaterial({uniforms:{...U,uClouds:{value:1}},side:THREE.BackSide,depthWrite:false,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader:'varying vec3 vD;uniform float uClouds;'+AIR+NOISE+`void main(){vec3 d=normalize(vD);vec2 wob=vec2(n2(d.xz/(d.y+.25)*42.)-.5,n2(d.zx/(d.y+.25)*42.+9.)-.5);
      vec3 c=skyBase(d);float s=max(dot(d,uSun),0.);vec3 q=normalize(d+vec3(wob.x,wob.y*.5,wob.y)*.0040),e1=vec3(-d.z,0.,d.x)*.0011,e2=vec3(0.,.0010,0.);vec4 k=(cloudAt(q)*2.+cloudAt(q+e1)+cloudAt(q-e1)+cloudAt(q+e2)+cloudAt(q-e2))/6.*uClouds;c+=vec3(1.,.93,.78)*(smoothstep(.9994,.9999,s)*3.+pow(s,900.)*1.2);c=c*(1.-k.a)+k.rgb;gl_FragColor=vec4(toScreen(c),1.);}`}));
  dome.renderOrder=10;   // last of the solid things, so the sky is only shaded where it shows
  dome.frustumCulled=false;add(dome,true);

  /* Ground: flat where the park is, rolling hills beyond */
  {const rings=54,segs=120,pos=[],ix=[],far=4300;for(let i=0;i<=rings;i++){const f=i/rings,rad=f*park.S*.6+f**5*far;for(let j=0;j<segs;j++){const a=j/segs*TAU,x=cos(a)*rad,z=sin(a)*rad,k=smooth(park.S*1.08,park.S*2.6,rad);
      pos.push(x,k*(30+58*sin(x*.0021+1)*sin(z*.0027+2)+36*sin(x*.0052-z*.0041)+k*rad*.012),z)}}
    for(let i=0;i<rings;i++)for(let j=0;j<segs;j++){const a=i*segs+j,b=i*segs+(j+1)%segs;ix.push(a,b,a+segs,b,b+segs,a+segs)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ix);g.computeVertexNormals();
    const mt=new THREE.CanvasTexture(park.mask);mt.generateMipmaps=true;mt.minFilter=THREE.LinearMipmapLinearFilter;mt.anisotropy=8;
    const m=new THREE.Mesh(g,mats.ground({uMask:{value:mt},uS:{value:park.S}}));m.material.userData.t=mt;m.receiveShadow=true;m.frustumCulled=false;add(m);m.renderOrder=5;m.name='ground'}

  /* Timber structure: bents every few metres, cross braced, tied to their neighbours */
  let members=0;
  {const list=[],X=new THREE.Vector3(),Y=new THREE.Vector3(),Z=new THREE.Vector3(),C=new THREE.Vector3(),rnd=seeded(7);
    const stick=(a,b,w,h=w)=>{Z.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=Z.length();if(l<.05)return;Z.divideScalar(l);X.set(0,1,0).cross(Z);if(X.lengthSq()<1e-4)X.set(1,0,0);X.normalize();Y.crossVectors(Z,X);const m=new Float32Array(16),t=.80+rnd()*.17;
      m.set([X.x*w,X.y*w,X.z*w,0,Y.x*h,Y.y*h,Y.z*h,0,Z.x*l,Z.y*l,Z.z*l,0,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1]);list.push([m,t,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2])};
    const mixp=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],{p,t,u,r:rt,N,px}=track,gap=track.week?4.2:4.6,LV=4.8;
    const bent=i=>{const j=i*3,h=p[j+1],l=Math.hypot(t[j],t[j+2])||1,nx=-t[j+2]/l,nz=t[j]/l,w=park.half(h);
      const top=s=>[p[j]-u[j]*1.0+rt[j]*s*1.55,h-u[j+1]*1.0+rt[j+1]*s*1.55,p[j+2]-u[j+2]*1.0+rt[j+2]*s*1.55],a=top(-1),b=top(1),A=[p[j]-nx*w,0,p[j+2]-nz*w],B=[p[j]+nx*w,0,p[j+2]+nz*w];
      const yt=min(a[1],b[1]),at=(q,Q,y)=>mixp(Q,q,clamp(y/q[1])),lv=[];for(let y=0;y<yt-1.6;y+=LV)lv.push([at(a,A,y),at(b,B,y),y]);lv.push([a,b,yt]);return{a,b,A,B,lv,h}};
    let last=null,next=0,flip=0;
    for(let i=0;i<N;i++){if(px[i]<next)continue;next=px[i]+gap;const q=bent(i),{lv}=q,k0=.30+min(.16,q.h*.002);flip^=1;
      stick(q.A,q.a,k0);stick(q.B,q.b,k0);stick(q.a,q.b,.34,.3);const wide=lv.length>5;
      const mid=lv.map(([a,b])=>mixp(a,b,.5));if(wide)stick(mid[0],mid[mid.length-1],.3);
      for(let k=0;k<lv.length-1;k++){const [a,b]=lv[k],[c,d]=lv[k+1];if(k)stick(a,b,.2);
        if(wide&&k<lv.length*.62){stick(a,mid[k+1],.15);stick(mid[k],c,.15);stick(b,mid[k+1],.15);stick(mid[k],d,.15)}else{stick(a,d,.16);stick(b,c,.16)}}
      if(last){stick(last.a,q.a,.3,.34);stick(last.b,q.b,.3,.34);const m=min(lv.length,last.lv.length);
        for(let k=1;k<m-1;k++)for(const s of [0,1]){stick(last.lv[k][s],lv[k][s],.18);const lo=flip?last.lv[k-1][s]:lv[k-1][s],hi=flip?lv[k][s]:last.lv[k][s];if((k+s)%2)stick(lo,hi,.14)}
        // Where one side is taller, carry the ledgers on to the slope.
        const tall=lv.length>last.lv.length?lv:last.lv,low=tall===lv?last:q;for(let k=m-1;k<tall.length-1&&k<m+3;k++)for(const s of [0,1])stick(tall[k][s],s?low.b:low.a,.15)}
      last=q}
    // Walkway handrails either side of the rails: they rush past the front seat.
    const o=pose(),pv=[null,null];for(let s=0;s<track.L;s+=2.4){track.at(s,o);for(const e of [0,1]){const k=e?1:-1,f=[o.p.x+o.r.x*k*2.05-o.u.x*.7,o.p.y+o.r.y*k*2.05-o.u.y*.7,o.p.z+o.r.z*k*2.05-o.u.z*.7],g=[f[0]+o.u.x*1.25,f[1]+o.u.y*1.25,f[2]+o.u.z*1.25];
        stick(f,g,.09);if(pv[e]){stick(pv[e][1],g,.08);stick(pv[e][0],f,.5,.07)}pv[e]=[f,g]}}
    members=list.length;
    // Sort into sectors around the ring so whole sectors can be skipped when they are out of view.
    const SE=14,sec=Array.from({length:SE},()=>[]);for(const e of list)sec[floor((Math.atan2(e[4],e[2])/TAU+.5)*SE*.9999)].push(e);const mt=mats.timber();
    for(const l of sec){if(!l.length)continue;const g=STICK.clone(),m=new THREE.InstancedMesh(g,mt,l.length),col=new Float32Array(l.length*3),bx=new THREE.Box3();
      l.forEach((e,i)=>{m.instanceMatrix.array.set(e[0],i*16);col[i*3]=e[1];col[i*3+1]=e[1]*.985;col[i*3+2]=e[1]*.95;bx.expandByPoint(C.set(e[2],e[3],e[4]))});
      m.instanceColor=new THREE.InstancedBufferAttribute(col,3);g.boundingSphere=bx.getBoundingSphere(new THREE.Sphere());g.boundingSphere.radius+=8;m.castShadow=m.receiveShadow=true;add(m,true)}}

  /* Steel: two running rails, a spine, and ties */
  {const mt=mats.gloss({color:T.lin('#e2061f'),emissive:T.lin('#5a000a')},{gloss:.3,spec:.35}),CH=12,step=2,{N,p,u,r:rt}=track;
    const lanes=[[-.62,0,.13,7],[.62,0,.13,7],[0,-.55,.23,8]];
    for(let c=0;c<CH;c++){const i0=floor(c*N/CH/step),i1=floor((c+1)*N/CH/step),V=[],Q=[],ix=[];
      for(const [ox,oy,rad,sg] of lanes){const b=V.length/3;for(let i=i0;i<=i1;i++){const j=(i*step>=N?0:i*step)*3;for(let k=0;k<sg;k++){const a=k/sg*TAU,cx=cos(a),cy=sin(a),nx=rt[j]*cx+u[j]*cy,ny=rt[j+1]*cx+u[j+1]*cy,nz=rt[j+2]*cx+u[j+2]*cy;
            V.push(p[j]+rt[j]*ox+u[j]*(oy-rad)+nx*rad,p[j+1]+rt[j+1]*ox+u[j+1]*(oy-rad)+ny*rad,p[j+2]+rt[j+2]*ox+u[j+2]*(oy-rad)+nz*rad);Q.push(nx,ny,nz)}
          if(i<i1)for(let k=0;k<sg;k++){const a=b+(i-i0)*sg+k,d=b+(i-i0)*sg+(k+1)%sg;ix.push(a,a+sg,d,d,a+sg,d+sg)}}}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(V,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3));g.setIndex(ix);
      const m=new THREE.Mesh(g,mt);m.castShadow=m.receiveShadow=true;add(m,true)}
    const k=new Kit();k.box(0,-.17,0,1.5,.09,.2,'#fff');for(const s of [-1,1])k.tube(s*.6,-.2,0,s*.1,-.68,0,.055,'#fff',9,5,.055,true);
    const n=floor(track.L/1.25),o=pose(),all=Array.from({length:n},(_,i)=>{track.at(i*track.L/n,o);return new THREE.Matrix4().makeBasis(o.r,o.u,tmpC.copy(o.t).negate()).setPosition(o.p)});
    for(const m of sectors(k.geo(),mats.gloss({color:T.lin('#c50a1d'),emissive:T.lin('#3c0006')},{gloss:.35,spec:.2}),all,10,(e,i,M)=>M.copy(e),null,e=>[e.elements[12],e.elements[14]])){m.receiveShadow=true;add(m)}}

  /* Arches: one over the track for each day that stands out, a small flag for the rest */
  const best=track.days.reduce((a,d)=>d.t>a.t?d:a),color=d=>CANDY[track.week?d.n%6:track.n<40?floor((d.k-T.monday(P.from))/7)%6:new Date(d.k*864e5).getUTCMonth()%6];
  const arches=[];
  {const D=track.days.filter(d=>d.g),order=[...D].sort((a,b)=>b.t-a.t),gap=track.week?0:track.n<40?20:30;
    for(const d of order){if(arches.length>=39||d.t<best.t*(track.n>40?.015:.004))break;const near=arches.find(a=>abs(a.s-d.s)<(d.t>best.t*.3?15:gap));if(!near)arches.push(d)}
    arches.sort((a,b)=>a.n-b.n);for(const a of arches)a.arch=true}
  {const ac=document.createElement('canvas');ac.width=2048;ac.height=2048;const x=ac.getContext('2d'),k=new Kit(),uv=[],pos=[],nor=[],ix=[],o=pose();x.textAlign='center';x.textBaseline='middle';
    const fk=new Kit();
    arches.forEach((d,i)=>{const cx=i%4*512,cy=floor(i/4)*204,rec=d===best,sc=rec?1.5:1,col=rec?'#ffb400':color(d);x.fillStyle=rec?'#d41522':col;x.fillRect(cx,cy,512,204);
      x.fillStyle=rec?'#ffe08a':'#fff';x.font='650 58px "Instrument Sans",Arial';x.fillText(track.week?T.date(d.k,{weekday:'long',month:undefined,day:undefined}):dated(d.k),cx+256,cy+44);
      x.font='850 124px Anybody,"Arial Black"';const tx=T.tok(d.t),tw=x.measureText(tx).width;x.save();x.translate(cx+256,cy+136);x.scale(min(1,470/tw),1);x.fillText(tx,0,0);x.restore();
      track.at(d.s,o);{const c=cos(track.bank[o.i]*.65),q=sin(track.bank[o.i]*.65);tmpA.copy(o.u);o.u.multiplyScalar(c).addScaledVector(o.r,-q);o.r.multiplyScalar(c).addScaledVector(tmpA,q)}   // signs lean only a third as far as the track, so they can be read
      k.base.makeBasis(o.r,o.u,tmpC.copy(o.t).negate()).setPosition(o.p);const W=2.75*sc,H=(rec?4.6:4.3)*sc,bh=2.7*sc,bw=3.4*sc;
      for(const s of [-1,1]){for(let q=-2;q<9;q++)k.tube(s*W,-.9+(H+.9)*q/9,0,s*W,-.9+(H+.9)*(q+1)/9,0,.17*sc,q%2?'#fff':col,9,8);k.ball(s*(bw+.02),H+bh+.45*sc,0,.36*sc,rec?'#ffe08a':'#fff');k.tube(s*W,H,0,s*W,H+bh,.0,.17*sc,col,9,8);
        k.box(s*bw,H+bh/2,0,.22*sc,bh+.5*sc,.5*sc,'#fff');const f=new THREE.Vector3(s*W,H+bh+.8*sc,0).applyMatrix4(k.base);fk.at(0,0,0);fk.tube(f.x,f.y-.9,f.z,f.x,f.y+3.2,f.z,.07,'#fff',9,5);
        for(let q=0;q<4;q++){const a=q/4,b=(q+1)/4,w=2.6*sc,y=f.y+3.1,p0=tmpV(f.x+a*w,y-a*.35,f.z),p1=tmpV(f.x+a*w,y-1.3+a*.35,f.z),p2=tmpV(f.x+b*w,y-b*.35,f.z),p3=tmpV(f.x+b*w,y-1.3+b*.35,f.z);fk.tri(p0,p1,p2,col);fk.tri(p1,p3,p2,col)}}
      k.box(0,H+bh/2,0,bw*2,bh,.3*sc,rec?'#ffb400':col);k.box(0,H-.05*sc,0,bw*2+.3*sc,.22*sc,.46*sc,'#fff');k.box(0,H+bh+.05*sc,0,bw*2+.3*sc,.22*sc,.46*sc,'#fff');
      if(rec){for(let q=0;q<5;q++){const a=q/5*TAU+PI/2,b=a+PI/5,c=a-PI/5,R1=1.9,R2=.82,cyy=H+bh+2.3;for(const z of [-1,1]){const pt=(r,an,zz)=>new THREE.Vector3(cos(an)*r,cyy+sin(an)*r,zz).applyMatrix4(k.base);const m=pt(0,0,z*.45),A=pt(R1,a,0),Bb=pt(R2,b,0),Cc=pt(R2,c,0);z>0?(k.tri(m,A,Bb,'#ffc21f'),k.tri(m,Cc,A,'#ffe08a')):(k.tri(m,Bb,A,'#ffc21f'),k.tri(m,A,Cc,'#ffe08a'))}}}
      // Two printed faces, readable from both directions.
      for(const s of [-1,1]){const b=pos.length/3,z=s*.17*sc,w=bw-.16*sc,n=new THREE.Vector3(0,0,s).transformDirection(k.base);for(const [X,Y] of [[-1,0],[1,0],[1,1],[-1,1]]){tmpA.set(X*w*s,H+.08*sc+Y*(bh-.16*sc),z).applyMatrix4(k.base);pos.push(tmpA.x,tmpA.y,tmpA.z);nor.push(n.x,n.y,n.z);uv.push((cx+4+(X*.5+.5)*504)/2048,1-(cy+4+(1-Y)*196)/2048)}ix.push(b,b+1,b+2,b,b+2,b+3)}
      d.top=new THREE.Vector3(0,(H+bh/2),0).applyMatrix4(k.base);d.size=bw});
    const gates=add(new THREE.Mesh(k.geo(),mats.toy()),true);gates.castShadow=gates.receiveShadow=true;const fl=add(new THREE.Mesh(fk.geo(),mats.toy({wave:true})),true);fl.material.side=THREE.DoubleSide;
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
    const tx=new THREE.CanvasTexture(ac);tx.encoding=THREE.sRGBEncoding;tx.anisotropy=8;add(new THREE.Mesh(g,mats.patch(new THREE.MeshLambertMaterial({map:tx,emissive:T.lin('#666'),emissiveMap:tx}))),true)}

  for(const [text,x,z,h] of park.names){const m=T.textMesh(text,h,'#fff',{font:'850 60px Anybody,"Arial Black"'});m.rotation.x=-PI/2;m.position.set(x,.14,z);mats.patch(m.material);m.material.polygonOffset=true;m.material.polygonOffsetFactor=-4;m.material.polygonOffsetUnits=-4;m.renderOrder=1;add(m)}

  /* Lake */
  const flatRef=new THREE.WebGLRenderTarget(4,4,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
  const LU={...U,uRef:{value:flatRef.texture},uMat:{value:new THREE.Matrix4()},uOn:{value:0}};
  const lake=(()=>{const pos=[],e=[],ix=[],n=park.lake.length,rings=[0,.4,.7,.86,.94,.98,1];rings.forEach(f=>park.lake.forEach(([x,z])=>{pos.push(x*f,.05,z*f);e.push(1-f)}));
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;ix.push(a,b,a+n,b,b+n,a+n)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('edge',new THREE.Float32BufferAttribute(e,1));g.setIndex(ix);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:LU,side:THREE.DoubleSide,vertexShader:'attribute float edge;varying float vE;varying vec3 vHz;varying vec4 vR;uniform mat4 uMat;void main(){vE=edge;vHz=position;vR=uMat*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:'varying float vE;varying vec3 vHz;varying vec4 vR;uniform sampler2D uRef;uniform float uOn,uTime;'+AIR+NOISE+`
      float wav(vec2 p){return n2(p*.55+vec2(uTime*.55,uTime*.2))*.55+n2(p*1.4-vec2(uTime*.6,-uTime*.5))*.28+n2(p*3.6+vec2(-uTime*.9,uTime*.8))*.13;}
      void main(){vec2 w=vHz.xz;vec3 v=vHz-uCam;float l=length(v);v/=l;float fade=1./(1.+l*.012),h=wav(w),e=.22;vec2 g=vec2(wav(w+vec2(e,0.))-h,wav(w+vec2(0.,e))-h)/e;
        vec3 n=normalize(vec3(-g.x*.34*fade,1.,-g.y*.34*fade));float f=.035+.965*pow(1.-max(dot(-v,n),0.),4.2);
        vec3 R=reflect(v,n);R.y=abs(R.y);vec3 sk=skyBase(normalize(vec3(R.x,max(R.y,.03),R.z)*vec3(1.,1.,1.)));if(uOn>.5){vec2 uv=vR.xy/vR.w+n.xz*vec2(.055,.20)*(.35+.65*fade);vec3 q=texture2D(uRef,clamp(uv,.002,.998)).rgb;q=mix(q/12.92,pow((q+.055)/1.055,vec3(2.4)),step(.04045,q));sk=q;}
        float deep=smoothstep(0.,.30,vE);vec3 body=mix(vec3(.16,.68,.60),vec3(.010,.27,.40),deep);body*=.86+.3*n2(w*.05+uTime*.03);
        float sp=pow(max(dot(reflect(v,normalize(vec3(-g.x*.8*fade,1.,-g.y*.8*fade))),uSun),0.),70.);
        vec3 c=mix(body,sk,clamp(f*1.05+.10,0.,1.))+vec3(1.,.86,.62)*sp*.55;
        float foam=smoothstep(.016,.0,vE+(h-.5)*.012);c=mix(c,vec3(.9,.96,.95),foam*.75);
        gl_FragColor=vec4(toScreen(air(c,vHz)),1.);}`}));return add(m)})();lake.name='lake';
  const mirror=new THREE.PerspectiveCamera();mirror.layers.set(1);

  /* Fountains in the lake, and the salute that fires when the train crosses the biggest day: both live entirely in the shader */
  const spray=(n,vs,color,blend)=>{const g=new THREE.InstancedBufferGeometry(),a=new Float32Array(n*4),rnd=seeded(n);for(let i=0;i<n*4;i++)a[i]=rnd();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('sd',new THREE.InstancedBufferAttribute(a,4));g.instanceCount=n;
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,uO:{value:new THREE.Vector3()},uT0:{value:99},uDir:{value:new THREE.Vector3(0,0,-1)},uTravel:{value:0},uSpeed:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'attribute vec4 sd;varying vec4 vC;varying vec2 vQ;varying vec3 vHz;uniform float uTime,uT0,uTravel,uSpeed;uniform vec3 uO,uDir;'+vs,fragmentShader:'varying vec4 vC;varying vec2 vQ;varying vec3 vHz;'+AIR+color}));m.frustumCulled=false;m.renderOrder=5;return add(m)};
  const jets=spray(620,`void main(){float j=floor(sd.x*9.),an=j*.785,mid=step(7.5,j),T=mix(2.5,4.1,mid),t=fract(uTime/T+sd.y)*T,v=T*4.9;vec2 b=vec2(cos(an),sin(an))*9.*(1.-mid);
    vec3 p=uO+vec3(b.x,0.,b.y);vec2 out2=(sd.zw-.5)*1.5-b*.045;p.xz+=out2*t;p.y+=max(0.,v*t-4.9*t*t)*(.90+.1*sd.w);vHz=p;float s=.09+.20*t/T;vec4 q=viewMatrix*vec4(p,1.);float d=-q.z;q.xy+=position.xy*vec2(s,s*1.6)*max(1.,d*.004);vQ=position.xy;vC=vec4(vec3(.88,.95,1.),.62*(1.-smoothstep(.7,1.,t/T)));gl_Position=projectionMatrix*q;}`,
    'void main(){float a=smoothstep(1.,.2,length(vQ))*vC.a;gl_FragColor=vec4(toScreen(air(vC.rgb,vHz)),a);}');
  {let cx=0,cz=0;for(const [x,z] of park.lake){cx+=x/220;cz+=z/220}jets.material.uniforms.uO.value.set(cx-(track.week?0:track.ext[1]*.18),.1,cz+(track.week?0:8))}
  const confetti=spray(900,`void main(){float t=uT0-sd.w*.9;vec3 a=vec3(sd.x-.5,sd.y*.7+.15,sd.z-.5);a=normalize(a)*(5.+12.*sd.y);float k=(1.-exp(-t*1.5))/1.5;vec3 p=uO+uDir*(sd.w*52.-6.)+a*k;p.y-=5.*sd.x;p.y-=2.3*t*t/(1.+t*.55);p.x+=sin(t*3.+sd.x*20.)*.5;p.z+=cos(t*2.6+sd.y*20.)*.5;
    float r=t*(6.+sd.x*8.)+sd.y*6.;vec3 e1=vec3(cos(r),sin(r),0.),e2=vec3(-sin(r)*cos(r*.7),cos(r)*cos(r*.7),sin(r*.7));p+=(e1*position.x*.20+e2*position.y*.13)*step(0.,t);vHz=p;vQ=position.xy;float h=fract(sd.x*17.);
    vec3 c=h<.2?vec3(.9,.02,.05):h<.4?vec3(1.,.55,.02):h<.6?vec3(1.,.15,.3):h<.8?vec3(.02,.4,.55):vec3(1.,.95,.85);vC=vec4(c*(.75+.4*abs(e2.y)),step(0.,t)*(1.-smoothstep(5.,7.,t)));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    'void main(){if(vC.a<.01)discard;gl_FragColor=vec4(toScreen(air(vC.rgb,vHz)),vC.a);}');confetti.visible=false;
  // Wind: thin streaks that rush past the front seat, stronger with speed.
  const wind=spray(110,`void main(){float len=1.+uSpeed*.10,z=-64.+mod(sd.z*64.+uTravel*(1.05+sd.w*.3),64.),an=sd.x*6.2832,rr=2.6+sd.y*9.;vec2 d=vec2(cos(an),sin(an));vec3 p=vec3(d*rr,z)+vec3(vec2(-d.y,d.x)*position.x*.011,position.y*len);vQ=position.xy;vHz=vec3(0.);vC=vec4(1.,1.,1.,smoothstep(14.,38.,uSpeed)*.42*smoothstep(-64.,-30.,z)*(1.-smoothstep(-6.,-1.,z)));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    'void main(){float a=vC.a*(1.-abs(vQ.y));gl_FragColor=vec4(1.,1.,1.,a);}');

  /* Train */
  const CARS=6,GAP=2.95,liveries=['#ffc21f','#ffc21f','#ffc21f','#ffc21f','#ffc21f','#ffc21f'];
  const paint={vertexColors:true},carG=carGeo(),cars=add(new THREE.InstancedMesh(carG,mats.gloss(paint,{car:true,gloss:.9,spec:.6}),CARS),true);tint(carG,liveries.map(c=>[c,c,c]));
  const noseG=noseGeo(),nose=add(new THREE.InstancedMesh(noseG,mats.gloss(paint,{car:true,gloss:.9,spec:.6}),1),true);tint(noseG,[['#ffc21f','#fff','#fff']]);
  const armsU={uArms:{value:0}},ridG=riderGeo(),SEATS=CARS*4,riders=add(new THREE.InstancedMesh(ridG,mats.rider(armsU),SEATS),true);tint(ridG,Array.from({length:SEATS},(_,i)=>[SHIRT[(i*7+3)%10],PANTS[i%6],SKIN[(i*5+1)%6]]));
  for(const m of [cars,nose,riders]){m.frustumCulled=false;m.receiveShadow=m!==riders}
  const o=pose(),head=pose(),mid=pose(),seatM=new THREE.Matrix4(),carM=new THREE.Matrix4();
  const setTrain=(s,front)=>{for(let c=0;c<CARS;c++){track.at(s-c*GAP,o);carM.makeBasis(o.r,o.u,tmpC.copy(o.t).negate()).setPosition(o.p);cars.setMatrixAt(c,carM);if(!c)nose.setMatrixAt(0,carM);
      for(let q=0;q<4;q++){const hide=front&&c===0&&q<2?0:1;seatM.makeScale(hide,hide,hide).setPosition((q%2?1:-1)*.36,.9,q<2?-.12:.95).premultiply(carM);riders.setMatrixAt(c*4+q,seatM)}}
    cars.instanceMatrix.needsUpdate=nose.instanceMatrix.needsUpdate=riders.instanceMatrix.needsUpdate=true};

  /* One static shadow map for the whole park: drawn once, so it can be large */
  {const c=new THREE.Object3D();c.position.copy(SUN).multiplyScalar(1500);const lc=new THREE.PerspectiveCamera();lc.position.copy(c.position);lc.lookAt(0,0,0);lc.updateMatrixWorld();const inv=lc.matrixWorld.clone().invert(),e=track.ext,b=new THREE.Box3(),m=track.week?70:85;
    for(const x of [e[0]-m,e[1]+m])for(const z of [e[2]-30,e[3]+m])b.expandByPoint(tmpA.set(x,0,z).applyMatrix4(inv));for(const x of [e[0],e[1]])for(const z of [e[2],e[3]])b.expandByPoint(tmpA.set(x,track.top+12,z).applyMatrix4(inv));
    sun.position.copy(c.position);const k=min(lite?2048:4096,r.capabilities.maxTextureSize);sun.shadow.mapSize.set(k,k);Object.assign(sun.shadow.camera,{left:b.min.x,right:b.max.x,bottom:b.min.y,top:b.max.y,near:-b.max.z-300,far:-b.min.z+100});sun.shadow.bias=-.0006;sun.shadow.normalBias=.12;sun.shadow.radius=1.1}

  /* ------------------------------------------------------------ interface */
  const fade=T.el('div','fade',null,el);T.el('div','shade',null,el);
  const hd=T.el('div','head',null,el),big=T.el('h1','big','',hd),l1=T.el('p','day','',hd),l2=T.el('p','','',hd),l3=T.el('p','unit','',hd);
  const whole=T.tok(P.tokens),unitLine=`${track.n===1?'The big hill is your day.':track.week?'Every day is its own hill.':'The track is your days in order.'} One foot up is ${short(track.per)} token${track.per===1?'':'s'}.`;
  const tags=T.el('div','tags',null,el);
  const peaks=[...arches].sort((a,b)=>b.t-a.t).slice(0,14).map(d=>{const b=T.btn('',()=>openDay(d),tags,'peak');T.el('b','',T.tok(d.t),b);T.el('span','',track.week?T.date(d.k,{weekday:'long',month:undefined,day:undefined}):dated(d.k),b);return{d,b,on:false}});
  const here=T.el('div','here','',tags);
  const strip=T.el('div','strip',null,el);strip.tabIndex=0;strip.setAttribute('role','slider');strip.setAttribute('aria-label','Day on the track');strip.setAttribute('aria-valuemin',0);strip.setAttribute('aria-valuemax',track.days.length-1);
  const sc=T.el('canvas','',null,strip),sx=sc.getContext('2d'),tip=T.el('div','tip',null,el);tip.hidden=true;
  const tools=T.el('div','tools',null,el);tools.setAttribute('role','group');tools.setAttribute('aria-label','Camera');
  let mode=T.reduced?'drone':'tour',shot='drone',shotT=0,shotN=0,muted=true;
  const btns=[['tour','Tour'],['front','Front seat'],['side','Side'],['drone','Drone']].map(([k,t])=>[k,T.btn(t,()=>setMode(k),tools)]);
  const snd=T.btn('Sound on',()=>sound(),tools,'snd');

  /* ---------------------------------------------------------------- ride */
  // Open shortly before the steepest fall from a day to the next one, so the first dive comes within seconds.
  let s=0,push=1,held={},travel=0,arms=0,cur=null,burst=99,lastStrip='',W=1,H=1,cardDay=null;
  {let bestFall=-1,at=track.days[0];track.days.forEach((d,i)=>{const n=track.days[i+1];if(!n)return;const f=track.week?(i===0?1:0):d.t-n.t;if(f>bestFall&&d.arch){bestFall=f;at=d}});s=track.sAt(track.time[at.i]-(T.reduced?0:9.6))}
  const dayAt=q=>{const D=track.days;let a=0,b=D.length-1;while(a<b){const c=a+b>>1;if(D[c].s<q)a=c+1;else b=c}return a&&q-D[a-1].s<D[a].s-q?D[a-1]:D[a]};
  // The headline names the next sign ahead (or the day someone picked), so the words and the sign in view always agree.
  let picked=null;
  const named=()=>{if(picked){if(s<=picked.s+1.5&&s>picked.s-160)return picked;picked=null}
    if(s<track.days[0].s-40)return null;const q=shot==='front'?s+2:s-13;for(const a of arches)if(a.s>q)return a;return null}   // from the seat a sign leaves the picture just before you reach it; from outside, once the train is through;
  const lookBy={yaw:0,pitch:0,ty:0,tp:0,zoom:1,idle:0};
  const flash=()=>{if(T.reduced)return;fade.classList.remove('go');void fade.offsetWidth;fade.classList.add('go')};
  const jump=d=>{let lead=shot==='drone'?0:1.7;
    // Land after the sign before it when that one is close, so the first sign ahead is the one that was asked for.
    for(const a of arches)if(a.s<d.s&&d.s-a.s<70)lead=min(lead,max(.45,track.time[d.i]-track.time[a.i]-.12));
    s=track.sAt(track.time[d.i]-lead);picked=d;travel=0;burst=99;flash();if(mode!=='tour')blend.k=1;if(shot==='fly')cutTo('front',true)};
  const openDay=d=>{if(!d.g)return;cardDay=d;const D=track.days.filter(x=>x.g),i=D.indexOf(d);el.classList.add('carded');lastStrip='';
    T.card({title:dated(d.k,{weekday:'long',month:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.g.c)} at API prices`,items:T.sessionItems(d.g),prev:i?()=>{jump(D[i-1]);openDay(D[i-1])}:null,next:i<D.length-1?()=>{jump(D[i+1]);openDay(D[i+1])}:null,close(){cardDay=null;el.classList.remove('carded');lastStrip=''}})};

  /* ------------------------------------------------------------- cameras */
  const camP=new THREE.Vector3(),camQ=new THREE.Quaternion(),fromP=new THREE.Vector3(),fromQ=new THREE.Quaternion(),wantP=new THREE.Vector3(),wantQ=new THREE.Quaternion(),frontQ=new THREE.Quaternion(),lm=new THREE.Matrix4(),aim=new THREE.Vector3(),flat=new THREE.Vector3(1,0,0),eul=new THREE.Euler(0,0,0,'YXZ'),flyP=new THREE.Vector3(),flyAim=new THREE.Vector3();
  const blend={k:1,d:1.8,fov:50};let fov=50,wantFov=50,fresh=true,hop=false,near=1,wantNear=1,sized=true;
  const cutTo=(k,hard)=>{hop=!hard&&shot==='drone'&&k!=='drone';if(!hard){fromP.copy(camP);fromQ.copy(camQ);blend.fov=fov;blend.k=0}else blend.k=1;shot=k;shotT=0;shotN++;fresh=true;lookBy.ty=lookBy.tp=lookBy.yaw=lookBy.pitch=0;
    if(k==='fly'){const a=track.sAt(track.time[0]+timeAt(s)+3.1);track.at(a,o);flyP.copy(o.p).addScaledVector(o.r,-6.5).addScaledVector(UP,1.6);flyP.y=max(flyP.y,2.6);track.at(s,o);flyAim.copy(o.p)}};
  const timeAt=q=>{const a=(q/track.ds%track.N+track.N)%track.N,i=floor(a);return track.time[i]+(track.time[i+1]-track.time[i])*(a-i)};
  const setMode=k=>{mode=k;for(const [n,b] of btns)b.setAttribute('aria-pressed',n===k);lookBy.zoom=1;const want=k==='tour'?(T.reduced||!shotN?'drone':'front'):k;if(want!==shot)cutTo(want,T.reduced)};
  // The tour: overview, then mostly the front seat, cut with trackside and chase shots while the track is lively.
  const direct=()=>{if(mode!=='tour'||T.reduced||cardDay)return;const hi=head.p.y>14;
    if(shot==='drone'&&shotT>(shotN?8:5.6))cutTo('front');
    else if(shot==='front'&&shotT>13.5&&head.p.y<track.top*.8)cutTo(shotN%4===1?'fly':shotN%4===2?'side':'drone',shotN%4<3&&shotN%4>0);
    else if(shot==='side'&&shotT>8)cutTo('front',true);else if(shot==='fly'&&shotT>5.4)cutTo('front',true)};
  // Where the first shot starts: angles, and distances in heights of the tallest hill, measured from its top.
  const HERO=(track.week?{wide:{yaw:-.8,pitch:.12,d:2.25,x:.25,y:.40,z:.03},tall:{yaw:-.8,pitch:.12,d:3.4,x:.2,y:.5,z:-.1}}:track.n<40?{wide:{yaw:-.25,pitch:.08,d:2.1,x:-.65,y:.50,z:.2},tall:{yaw:.75,pitch:.12,d:2.9,x:-.1,y:.52,z:0}}:{wide:{yaw:-.03,pitch:.055,d:1.8,x:-.75,y:.55,z:.2},tall:{yaw:-.1,pitch:.1,d:2.4,x:-.2,y:.55,z:0}});
  const big_=track.n>40,ringW=track.ext[1]-track.ext[0],ringZ=track.ext[3]-track.ext[2],cx=(track.ext[0]+track.ext[1])/2,cz=(track.ext[2]+track.ext[3])/2;
  const solve=(dt,t)=>{
    const tall=W/H<1;
    if(shot==='front'){
      track.at(s,o);wantP.copy(o.p).addScaledVector(o.u,tall?2.0:1.86).addScaledVector(o.t,tall?.85:.42);
      // Look a little ahead along the track.
      const la=6+o.v*.28;track.at(s+la,mid);aim.copy(mid.p).addScaledVector(mid.u,1.5);
      // Look up a hill and down a drop a little less than the track does, so the park stays in the picture.
      {const l=Math.hypot(aim.x-wantP.x,aim.z-wantP.z)||1,e=Math.atan2(aim.y-wantP.y,l);aim.y=wantP.y+l*Math.tan(e*(e>0?.78:.9))}
      lm.lookAt(wantP,aim,UP);frontQ.setFromRotationMatrix(lm);
      // The car banks up to 45 degrees; your head stays nearer level, so the horizon never tilts more than about 20.
      lean+=((T.reduced?0:.37*Math.tanh(track.bank[o.i]*.62/.37))-lean)*(fresh?1:1-Math.exp(-dt*7));frontQ.multiply(tmpQ.setFromAxisAngle(tmpC.set(0,0,1),-lean));
      if(fresh)wantQ.copy(frontQ);baseQ.copy(fresh?frontQ:baseQ).slerp(frontQ,fresh?1:1-Math.exp(-dt*9));
      const sh=T.reduced?0:smooth(16,40,o.v)*.0042;eul.set(-lookBy.pitch+sin(t*31)*sh+sin(t*47.3)*sh*.6,-lookBy.yaw,sin(t*23.7)*sh*.8);wantQ.copy(baseQ).multiply(tmpQ.setFromEuler(eul));
      wantFov=(tall?84:66)+smooth(10,40,o.v)*(T.reduced?4:17);wantNear=.2;
    }else if(shot==='side'){
      track.at(s-CARS*GAP*.42,mid);const l=Math.hypot(mid.t.x,mid.t.z)||1;tmpC.set(mid.t.x/l,0,mid.t.z/l);flat.lerp(tmpC,fresh?1:1-Math.exp(-dt*2.2)).normalize();
      const a=-.62+lookBy.yaw,e=.10+lookBy.pitch,d=(tall?21:15.5)*lookBy.zoom,ca=cos(a),sa=sin(a);
      // Outside of the ring, so the lake and the rest of the track fill the background.
      const lx=flat.z,lz=-flat.x;wantP.set(mid.p.x+(lx*ca-flat.x*sa)*d*cos(e),max(2.2,mid.p.y+1.6+d*sin(e)),mid.p.z+(lz*ca-flat.z*sa)*d*cos(e));
      aim.copy(mid.p).addScaledVector(UP,1.6).addScaledVector(flat,1.5);lm.lookAt(wantP,aim,UP);wantQ.setFromRotationMatrix(lm);wantFov=tall?62:52;wantNear=.4;
    }else if(shot==='fly'){
      track.at(s-4,mid);flyAim.lerp(mid.p,1-Math.exp(-dt*9));wantP.copy(flyP);lm.lookAt(wantP,flyAim,UP);wantQ.setFromRotationMatrix(lm);eul.set(-lookBy.pitch,-lookBy.yaw,0);wantQ.multiply(tmpQ.setFromEuler(eul));wantFov=58;wantNear=.3;
    }else{
      const sway=T.reduced?0:sin(t*.085+.35)*(tall?.08:big_?.11:track.week?.12:.20),base=tall?(big_?.70:track.week?.62:.72):track.week?-.84:big_?.50:.02,yaw=base+sway-lookBy.yaw,pitch=clamp((tall?(big_?.25:.34):track.week?.16:big_?.15:.185)+lookBy.pitch,.03,1.45);
      const aspect=W/H,span=ringW,ty=track.top*(track.week?.40:.22),intro=T.reduced?1:T.mix(1.10,.96,smooth(0,8,t));
      const d=lookBy.zoom*intro*(tall?(big_?ringW*.60:track.week?track.top*4.1:track.top*4.3):max(span*(big_?.565:.90)/min(aspect,2.1)/.93+ringZ*.36,track.top*(track.week?2.5:2.1)));
      aim.set(cx+(tall?ringW*(big_?.31:track.week?.04:.16):big_?ringW*.20:0),ty,cz-(tall?ringZ*(big_?.47:.1):0));
      if(track.week&&!tall)aim.set(best.top.x+track.top*.24,ty,best.top.z+track.top*.03);   // all four hills to the right of the headline
      let Y=yaw,E=pitch,Q=d;
      // The first shot starts close under the tallest hills and draws back until the whole chart is in view.
      const h=shotN?0:T.reduced?.4:1-smooth(0,15,t);if(h>0){const g=tall?HERO.tall:HERO.wide;Y+=(g.yaw+sway*.4-lookBy.yaw-Y)*h;E+=(g.pitch+lookBy.pitch-E)*h;Q+=(track.top*g.d*lookBy.zoom-Q)*h;
        aim.x+=(best.top.x+g.x*track.top-aim.x)*h;aim.y+=(track.top*g.y-aim.y)*h;aim.z+=(best.top.z+g.z*track.top-aim.z)*h}
      wantP.set(aim.x+sin(Y)*cos(E)*Q,aim.y+sin(E)*Q,aim.z+cos(Y)*cos(E)*Q);wantP.y=max(3,wantP.y);lm.lookAt(wantP,aim,UP);wantQ.setFromRotationMatrix(lm);wantFov=50;wantNear=2;
    }
    const fresh0=t<.05;fresh=false;
    if(blend.k<1){blend.k=min(1,blend.k+dt/blend.d);const k=blend.k*blend.k*blend.k*(blend.k*(blend.k*6-15)+10);camP.lerpVectors(fromP,wantP,k);camP.y+=sin(k*PI)*min(26,fromP.distanceTo(wantP)*.06);
      // On the way over, keep the train in view and only turn to the seat's own view at the end.
      if(!hop)camQ.copy(fromQ).slerp(wantQ,k);else{tmpA.copy(head.p).addScaledVector(UP,1.5);lm.lookAt(camP,tmpA,UP);tmpQ2.setFromRotationMatrix(lm);camQ.copy(fromQ).slerp(tmpQ2,smooth(0,.42,blend.k)).slerp(wantQ,smooth(.62,1,blend.k))}
      // Turning between two views can tip the picture over, so hold the horizon between the two ends' own tilt.
      camQ.multiply(tmpQ.setFromAxisAngle(tmpC.set(0,0,1),T.mix(tilt(fromQ),tilt(wantQ),k)-tilt(camQ)));
      fov=T.mix(blend.fov,wantFov,k)}
    else{camP.copy(wantP);camQ.copy(wantQ);fov+=(wantFov-fov)*(fov?1-Math.exp(-dt*5):1)}
    cam.position.copy(camP);cam.quaternion.copy(camQ);near=blend.k<1?.3:wantNear;const sh=shot==='drone'?.055:0,ns=fresh0?sh:abs(sh-shift)<.0005?sh:T.mix(shift,sh,1-Math.exp(-dt*3));if(abs(cam.fov-fov)>.01||cam.near!==near||ns!==shift||sized){sized=false;shift=ns;cam.fov=fov;cam.near=near;if(shift)cam.setViewOffset(W,H,-W*shift*(big_||W<900?0:1),-H*shift*(big_?1.1:1.6),W,H);else cam.clearViewOffset();cam.updateProjectionMatrix()}cam.updateMatrixWorld();
  };
  const baseQ=new THREE.Quaternion();let shift=0,lean=0;
  const tilt=q=>{tmpA.copy(UP).applyQuaternion(tmpQ2.copy(q).invert());return Math.atan2(tmpA.x,tmpA.y)};   // how far the horizon leans on screen

  /* --------------------------------------------------------------- input */
  canvas.style.touchAction='none';canvas.style.cursor='grab';
  const pts=new Map();let drag=null;const letGo=()=>{held={}};addEventListener('blur',letGo);   // a key released in another window never reports back
  // The nearest sign whose board is really under the pointer; if none is, the closest one within a fingertip.
  const hitDay=(x,y)=>{let bestD=null,bd=1e9,loose=null,ld=26;for(const d of arches){tmpA.copy(d.top).applyMatrix4(cam.matrixWorldInverse);const z=-tmpA.z;if(z<1||z>1400)continue;const px=H/2/Math.tan(cam.fov*PI/360)/z;tmpA.copy(d.top).project(cam);const dx=abs((tmpA.x*.5+.5)*W-x),dy=abs((.5-tmpA.y*.5)*H-y),w=d.size*px*1.05,h=d.size*px*.5,off=Math.hypot(max(0,dx-w),max(0,dy-h));if(!off&&z<bd){bd=z;bestD=d}if(off<ld){ld=off;loose=d}}return bestD||loose};
  canvas.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);try{canvas.setPointerCapture(e.pointerId)}catch{}drag={x:e.clientX,y:e.clientY,yaw:lookBy.ty,pitch:lookBy.tp,moved:0,zoom:lookBy.zoom,span:0};canvas.style.cursor='grabbing'});
  canvas.addEventListener('pointermove',e=>{
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],q=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||q;lookBy.zoom=clamp(drag.zoom*drag.span/q,.3,2);drag.moved=99;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=max(drag.moved,Math.hypot(dx,dy));const k=shot==='front'||shot==='fly'?-.0042:.0052;lookBy.ty=drag.yaw+dx*k;lookBy.tp=clamp(drag.pitch+dy*abs(k),shot==='front'?-1:-.5,1.2);lookBy.idle=0;return}
    if(e.pointerType==='mouse')canvas.style.cursor=hitDay(e.clientX,e.clientY)?'pointer':'grab'});
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<7&&e.type==='pointerup'){const b=canvas.getBoundingClientRect(),d=hitDay(e.clientX-b.left,e.clientY-b.top);if(d)openDay(d);else T.close()}if(!pts.size){drag=null;canvas.style.cursor='grab'}};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',e=>{e.preventDefault();lookBy.zoom=clamp(lookBy.zoom*Math.exp(e.deltaY*.001),.3,2)},{passive:false});

  // The strip is the same chart, flat: evenly spaced days, clicking one sends the train there.
  const colOf=e=>{const b=strip.getBoundingClientRect();return track.days[clamp(floor((e.clientX-b.left)/b.width*track.days.length),0,track.days.length-1)]};
  let scrub=false;
  strip.addEventListener('pointerdown',e=>{scrub=true;try{strip.setPointerCapture(e.pointerId)}catch{}jump(colOf(e))});
  strip.addEventListener('pointermove',e=>{const d=colOf(e),b=strip.getBoundingClientRect();if(scrub&&d!==cur)jump(d);tip.hidden=false;tip.textContent=`${dated(d.k,{weekday:'short'})}: ${d.t?T.tok(d.t):'a day off'}`;tip.style.transform=`translate(${clamp(e.clientX-tip.offsetWidth/2,8,W-tip.offsetWidth-8)}px,${b.top-44}px)`});
  const offStrip=()=>{scrub=false};strip.addEventListener('pointerup',offStrip);strip.addEventListener('pointercancel',offStrip);strip.addEventListener('pointerleave',()=>{tip.hidden=true});
  const drawStrip=()=>{const w=strip.clientWidth,h=strip.clientHeight,dpr=min(devicePixelRatio||1,2),D=track.days,f=D.length>1?(s-D[0].s)/(D[D.length-1].s-D[0].s):abs(s-D[0].s)<40?.5:-1;if(!w)return;
    // Where the train is between two days, on the even scale of the strip.
    let i=D.indexOf(cur),pos=i;{const a=s<D[i].s?i-1:i,A=D[a],B=D[a+1];pos=A&&B?a+clamp((s-A.s)/(B.s-A.s)):i}const x=(pos+.5)/D.length*w,key=`${w} ${x.toFixed(1)} ${f>=0&&f<=1.02}`;if(key===lastStrip)return;lastStrip=key;
    if(sc.width!==Math.round(w*dpr)||sc.height!==Math.round(h*dpr)){sc.width=Math.round(w*dpr);sc.height=Math.round(h*dpr)}sx.setTransform(dpr,0,0,dpr,0,0);sx.clearRect(0,0,w,h);
    const top=8,bh=h-26-top,cw=w/D.length,bw=max(1,cw-(cw>5?2:.8)),y0=top+bh;
    for(let k=0;k<D.length;k++){const d=D[k],q=max(d.t?1.5:0,d.t/best.t*bh),done=k<=pos+.01&&f>=0;sx.globalAlpha=done?1:.5;sx.fillStyle=color(d);sx.fillRect(k*cw+(cw-bw)/2,y0-q,bw,q)}
    sx.globalAlpha=.8;sx.fillStyle='#fff';sx.fillRect(0,y0+.5,w,1);sx.globalAlpha=1;sx.font='500 13px "Instrument Sans",Arial';sx.textBaseline='alphabetic';
    let lx=-99,end=-99;D.forEach((d,k)=>{const dt=new Date(d.k*864e5),show=track.week||(track.n<40?T.dow(d.k)===0||!k:dt.getUTCDate()===1||!k);if(!show)return;const xx=k*cw+(cw-bw)/2,t=track.week?T.date(d.k,{weekday:'long',month:undefined,day:undefined}):track.n<40?T.date(d.k):T.date(d.k,{day:undefined,year:track.years&&dt.getUTCMonth()===0?'numeric':undefined});if(xx-lx<46||xx<end+8||xx+sx.measureText(t).width>w)return;lx=xx;end=xx+sx.measureText(t).width;sx.fillText(t,xx,h-7)});
    const on=f>=-.01&&f<=1.01;if(on){sx.fillStyle='#fff';sx.fillRect(x-1.25,2,2.5,y0-1);sx.beginPath();sx.arc(x,y0+1,5.5,0,7);sx.fill();
      const t=dated(cur.k,track.week?{weekday:'short'}:{}),tw=(sx.font='650 13px "Instrument Sans",Arial',sx.measureText(t).width)+12,bx=x+5+tw>w?x-5-tw:x+5;sx.fillStyle='#0c3470';sx.fillRect(bx,1,tw,19);sx.fillStyle='#fff';sx.fillText(t,bx+6,15)}};

  /* --------------------------------------------------------------- sound */
  let A=null;
  const sound=()=>{muted=!muted;snd.textContent=muted?'Sound on':'Sound off';if(!A&&!muted)A=makeSound();if(A){A.ctx.resume();A.master.gain.setTargetAtTime(muted?0:.8,A.ctx.currentTime,.15)}};
  const makeSound=()=>{const ctx=new (window.AudioContext||window.webkitAudioContext)(),t=ctx.currentTime,master=ctx.createGain(),lim=ctx.createDynamicsCompressor();master.gain.value=0;lim.threshold.value=-10;lim.ratio.value=12;master.connect(lim).connect(ctx.destination);
    const nb=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),d=nb.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=b*.6+w*.4;d[i]=b*1.4}
    const chain=(type,f,q)=>{const src=ctx.createBufferSource(),fl=ctx.createBiquadFilter(),g=ctx.createGain();src.buffer=nb;src.loop=true;fl.type=type;fl.frequency.value=f;fl.Q.value=q;g.gain.value=0;src.connect(fl).connect(g).connect(master);src.start(t,Math.random()*2);return{src,fl,g}};
    return{ctx,master,nb,air:chain('bandpass',600,.7),hiss:chain('highpass',2600,.4),rumble:chain('lowpass',130,.8),next:0,clack:0,beat:0,noteAt:0}};
  // A short noise tick for the chain and the wheel joints; a small fairground waltz that carries from the carousel.
  const tick=(f,q,g,len,when=A.ctx.currentTime)=>{const c=A.ctx,s=c.createBufferSource(),fl=c.createBiquadFilter(),v=c.createGain();s.buffer=A.nb;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;v.gain.setValueAtTime(g,when);v.gain.exponentialRampToValueAtTime(.0008,when+len);s.connect(fl).connect(v).connect(A.master);s.start(when,Math.random()*2,len+.02)};
  const organ=(f,when,len,g)=>{const c=A.ctx,v=c.createGain();v.gain.setValueAtTime(0,when);v.gain.linearRampToValueAtTime(g,when+.02);v.gain.setValueAtTime(g*.8,when+len*.7);v.gain.linearRampToValueAtTime(0,when+len);v.connect(A.master);for(const [m,a] of [[1,1],[2,.5],[3,.22],[4,.16]]){const os=c.createOscillator(),q=c.createGain();os.frequency.value=f*m;os.detune.value=(m-2)*3;q.gain.value=a;os.connect(q).connect(v);os.start(when);os.stop(when+len+.03)}};
  const TUNE=[76,0,79,84,83,81,79,0,76,77,0,74,71,0,74,77,76,74,72,0,67,72,76,79,81,0,77,72,0,81,79,77,76,72,0,79,77,0,74,71,74,67,72,0,76,72,0,0],BASS=[48,48,43,43,48,48,53,53,48,48,43,43,48,48,48,48],hz=m=>440*2**((m-69)/12);
  const hear=()=>{if(!A||muted)return;const c=A.ctx,t=c.currentTime,v=head.v*push,k=clamp(v/40),out=shot==='drone'||shot==='fly'?.35:1,set=(p,x)=>p.setTargetAtTime(x,t,.09);
    set(A.air.g.gain,k*k*.55*out);set(A.air.fl.frequency,320+1500*k);set(A.hiss.g.gain,k**3*.16*out);set(A.rumble.g.gain,(.16+.5*k)*out);set(A.rumble.fl.frequency,90+150*k);
    if(track.lift[head.i]&&travel>A.next){A.next=travel+.95;tick(1900,5,.20*out,.05);tick(720,6,.18*out,.07)}
    if(travel>A.clack){A.clack=travel+6.2;tick(330,3,.20*k*out,.06);tick(300,3,.15*k*out,.06,t+.045)}
    const dist=Math.hypot(camP.x-park.carAt[0],camP.z-park.carAt[1],camP.y),g=.05*clamp(1-dist/210);if(A.noteAt<t)A.noteAt=t+.05;while(A.noteAt<t+.25){const i=A.beat%48;if(g>.001){if(TUNE[i])organ(hz(TUNE[i]),A.noteAt,.24,g);const b=BASS[i/3|0];if(i%3===0)organ(hz(b),A.noteAt,.22,g*.9);else{organ(hz(b+16-(b===43?0:0)),A.noteAt,.12,g*.35);organ(hz(b+19),A.noteAt,.12,g*.35)}}A.beat++;A.noteAt+=.27}};
  const cheer=()=>{if(!A||muted)return;const t=A.ctx.currentTime;for(let i=0;i<5;i++)tick(180+i*40,1,.6,.35,t+i*.11);[72,76,79,84].forEach((n,i)=>organ(hz(n),t+.1+i*.12,.5,.10))};

  /* --------------------------------------------------------------- words */
  let lastWords='';const feet=n=>n<.5?'under a foot':Math.round(n)===1?'1 foot':Math.round(n)+' feet';
  const words=dt=>{const over=shot==='drone',n=over?null:named(),all=!n,goal=all?P.tokens:n.t;
    el.classList.toggle('riding',!all);const a=T.tok(goal),day=all?`tokens, ${T.usd(P.cost)} at API prices`:dated(n.k,{weekday:'long',month:'long'}),mph=Math.round(head.v*push*2.23694),ft=Math.round((head.p.y-DECK)/FT),key=a+day+mph+'|'+ft+all;if(key===lastWords)return;lastWords=key;
    big.textContent=a;l1.textContent=day;l2.textContent=all?unitLine:n.t?`tokens, ${feet(n.t/track.per)} high${n===best&&P.days.length>1?', your biggest day':''}`:'A day off, down at ground level';l3.textContent=all?'':`${mph} mph, ${ft===1?'1 foot':ft+' feet'} up now`};
  const label=()=>{const show=shot==='drone'&&blend.k>.6;tags.hidden=!show;if(!show)return;const hr=hd.getBoundingClientRect(),used=[],box=el.classList.contains('carded')?W-420:W;
    const place=(v,b,w,dy)=>{tmpA.copy(v).project(cam);if(tmpA.z>1)return null;const x=(tmpA.x*.5+.5)*W,y=(.5-tmpA.y*.5)*H-dy;return x<w/2+6||x>box-w/2-6||y<(W<760?210:66)||y>H-150||hr&&x-w/2<hr.right&&y-46<hr.bottom+4?null:[x,y]};
    tmpB.copy(head.p);tmpB.y+=3;const h=place(tmpB,here,120,10);here.hidden=!h;if(h){here.textContent=s<track.days[track.days.length-1].s+40&&s>track.days[0].s-40?dated(cur.k):'Station';here.style.transform=`translate(-50%,-100%) translate(${h[0].toFixed(1)}px,${h[1].toFixed(1)}px)`}
    let n=0;if(h)used.push([h[0],h[1]+4]);tmpA.copy(best.top).project(cam);const bx=(tmpA.x*.5+.5)*W,by=(.5-tmpA.y*.5)*H;   // the record sign itself stays uncovered
    for(const p of peaks){tmpB.copy(p.d.top);tmpB.y+=5;const q=n<(W<760?5:track.week?7:8)?place(tmpB,p.b,84,8):null,ok=q&&!(p.d!==best&&abs(q[0]-bx)<74&&q[1]>by-20&&q[1]<by+64)&&!used.some(u=>abs(u[0]-q[0])<90&&abs(u[1]-q[1])<56);if(ok){used.push(q);n++;p.b.style.transform=`translate(-50%,-100%) translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`}if(p.on!==!!ok){p.on=!!ok;p.b.classList.toggle('on',p.on);p.b.tabIndex=p.on?0:-1}}};

  /* ---------------------------------------------------------------- draw */
  let shadowDue=true;const bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),lakeBox=new THREE.Box3().setFromBufferAttribute(lake.geometry.attributes.position),frus=new THREE.Frustum();
  const reflect=()=>{const want=T.q>.6&&(!lite||shot==='drone'),on=want&&frus.setFromProjectionMatrix(tmpM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)).intersectsBox(lakeBox);LU.uOn.value=want?1:0;if(!on)return;
    const wl=.05;mirror.position.set(camP.x,2*wl-camP.y,camP.z);tmpA.set(0,0,-1).applyQuaternion(camQ);tmpB.set(0,1,0).applyQuaternion(camQ);tmpA.y*=-1;tmpB.y*=-1;tmpC.copy(mirror.position).add(tmpA);mirror.up.copy(tmpB);mirror.lookAt(tmpC);mirror.near=cam.near;mirror.far=cam.far;mirror.fov=cam.fov;mirror.aspect=cam.aspect;mirror.projectionMatrix.copy(cam.projectionMatrix);mirror.updateMatrixWorld();
    LU.uMat.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);dome.position.copy(mirror.position);U.uCam.value.copy(mirror.position);dome.material.uniforms.uClouds.value=.45;r.setRenderTarget(flatRef);r.render(scene,mirror);r.setRenderTarget(null);dome.material.uniforms.uClouds.value=1};
  const paintFrame=()=>{
    const main=()=>{dome.position.copy(camP);U.uCam.value.copy(camP);r.render(scene,cam)};
    if(shadowDue&&!T.still){shadowDue=false;r.shadowMap.needsUpdate=true;main()}
    if(!T.still)reflect();main()};

  setMode(mode);
  return {track,park,go:i=>jump(track.days[i]),get state(){return{roll:tilt(camQ)*180/PI,named:named()?.k,s,shot,mode,v:head.v*push,h:head.p.y,cur:cur&&cur.k,members,cam:camP.toArray(),calls:r.info.render.calls,tris:r.info.render.triangles}},
    size(w,h){W=w;H=h;sized=true;S.size(w,h);const k=min(1,1100/(w*min(devicePixelRatio,2)*T.q))*min(devicePixelRatio,2)*T.q*.75;flatRef.setSize(Math.round(w*k),Math.round(h*k));lastStrip=''},
    key(e,down){const k=e.key;if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();held[k]=down;return}if(!down)return;
      if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();const f=k==='ArrowRight'?1:-1,list=arches,n=named();let i;if(!n)i=f>0?0:list.length-1;else if(f>0){i=list.findIndex(a=>a.s>n.s);if(!picked&&track.time[n.i]-timeAt(s)>2.2)i=list.indexOf(n);if(i<0)i=0}else{i=list.findIndex(a=>a.s>=n.s)-1;if(i<0)i=list.length-1}jump(list[i])}
      else if(k==='1'||k==='2'||k==='3'||k==='4')setMode(['tour','front','side','drone'][k-1]);
      else if(k==='Enter'&&e.target===strip&&cur)openDay(cur);
      else if(k===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();setMode({drone:'front',front:'side',side:'drone',fly:'front'}[shot])}},
    frame(dt,t){
      U.uTime.value=t;push+=((held.ArrowUp?1.6:held.ArrowDown?.35:1)-push)*(1-Math.exp(-dt*3));
      track.at(s,head);const ds=head.v*push*dt,was=s;s+=ds;travel+=ds;if(s>=track.L)s-=track.L;track.at(s,head);cur=dayAt(s);
      const lead=best.s-head.v*.55;if(was<lead&&s>=lead){burst=0;confetti.material.uniforms.uO.value.copy(best.top);track.at(best.s+20,o);confetti.material.uniforms.uDir.value.copy(o.p);track.at(best.s,o);confetti.material.uniforms.uDir.value.sub(o.p).normalize();cheer()}burst+=dt;confetti.visible=burst<7.5&&!T.reduced;confetti.material.uniforms.uT0.value=burst;
      shotT+=dt;direct();
      const drop=head.t.y<-.12?1:0;arms+=(drop-arms)*(1-Math.exp(-dt*5));armsU.uArms.value=arms;U.uTrain.value.copy(head.p);
      if(!drag){lookBy.idle+=dt;if(shot==='front'||shot==='fly'){if(lookBy.idle>.9){const k=Math.exp(-dt*2.2);lookBy.ty*=k;lookBy.tp*=k}}}
      {const k=1-Math.exp(-dt*12);lookBy.yaw+=(lookBy.ty-lookBy.yaw)*k;lookBy.pitch+=(lookBy.tp-lookBy.pitch)*k}
      setTrain(s,shot==='front'&&blend.k>.7);solve(dt,t);park.move(t,T.reduced);
      const w=wind.material.uniforms;wind.visible=shot==='front'&&blend.k===1&&!T.reduced;w.uTravel.value=travel;w.uSpeed.value=head.v*push;wind.position.copy(camP);wind.quaternion.copy(baseQ);
      words(dt);label();drawStrip();hear();paintFrame();
      if(strip.dataset.n!==String(cur.n)){strip.dataset.n=cur.n;strip.setAttribute('aria-valuenow',cur.n);strip.setAttribute('aria-valuetext',`${dated(cur.k)}, ${T.tok(cur.t)} tokens`)}
    },
    destroy(){removeEventListener('blur',letGo);el.classList.remove('coaster','carded','riding');A?.ctx.close();U.uCloud.value.dispose();flatRef.dispose();scene.traverse(q=>q.material?.userData?.t?.dispose());sun.shadow.map?.dispose();S.destroy()}};
}});
}
