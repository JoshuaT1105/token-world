// Candy shop: every session is a glass jar full to the brim, and the space inside the jar is its tokens, exactly.
// The small sessions share one jar, one sweet each, and there the size of the sweet is its tokens.
// Jars, sweets, lids and labels are instances that never move by themselves: a jar is four numbers in a uniform, so a frame costs almost nothing.
{
const NJ=30,HALF=15;   // jar places: one half shows the picture, the other half is where the next one gets built
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(x,a=0,b=1)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const lucky=seed=>()=>(seed=seed*16807%2147483647)/2147483647;

// ---------- jars ----------
// line: the inside of the glass, from the middle of the floor to where the sweets end. n: 2 is round, more is square. foot: how high the glass stands under it.
const SHAPES=[
  {line:[[0,0],[.7,0],[.93,.05],[1,.2],[1.02,.6],[1.02,1.3],[1,1.62],[.9,1.88],[.74,2.03],[.7,2.12],[.7,2.2]],n:2,foot:.09,lid:0},          // the big old shop jar
  {line:[[0,0],[.3,.02],[.56,.14],[.82,.5],[.96,.95],[1,1.4],[.95,1.72],[.8,1.94],[.7,2.02],[.7,2.1]],n:2,foot:.5,lid:0},              // on a foot
  {line:[[0,0],[.8,0],[.96,.04],[1,.14],[1,.5],[1,1.45],[.97,1.6],[.84,1.74],[.74,1.79],[.74,1.86]],n:4.5,foot:.09,lid:1},          // square
  {line:[[0,0],[.5,.0],[.74,.12],[.94,.42],[1.02,.82],[.96,1.2],[.8,1.47],[.68,1.58],[.66,1.68]],n:2,foot:.1,lid:2},                 // a globe
  {line:[[0,0],[.52,0],[.64,.03],[.68,.14],[.68,.7],[.68,1.8],[.66,1.94],[.58,2.04],[.55,2.08],[.55,2.16]],n:2,foot:.08,lid:2},     // tall
];
let shapes=null,opened=null;
const lathe=(pts,seg,n)=>{   // a turned shape whose cross-section is round or a soft square
  const pos=[],idx=[],k=pts.length;for(let i=0;i<=seg;i++){const a=i/seg*Math.PI*2+Math.PI/4,c=Math.cos(a),s=Math.sin(a),f=(Math.abs(c)**n+Math.abs(s)**n)**(-1/n);for(const [r,y] of pts)pos.push(r*f*s,y,r*f*c)}
  for(let i=0;i<seg;i++)for(let j=0;j<k-1;j++){const a=i*k+j,b=a+k;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const N=g.attributes.normal;for(let j=0;j<k;j++){const x=N.getX(j)+N.getX(seg*k+j),y=N.getY(j)+N.getY(seg*k+j),z=N.getZ(j)+N.getZ(seg*k+j),l=Math.hypot(x,y,z)||1;for(const q of [j,seg*k+j])N.setXYZ(q,x/l,y/l,z/l)}
  return g};
const insides=[];
const soft=(l,n)=>new THREE.SplineCurve(l.map(p=>new THREE.Vector2(...p))).getSpacedPoints(n).map(p=>[Math.max(0,p.x),p.y]);
// Volume of the real mesh, closed at the brim, so "exactly proportional" is true of what is drawn.
const volume=g=>{const p=g.attributes.position,i=g.index.array;let v=0;for(let k=0;k<i.length;k+=3){const [a,b,c]=[i[k],i[k+1],i[k+2]];v+=p.getX(a)*(p.getY(b)*p.getZ(c)-p.getZ(b)*p.getY(c))-p.getY(a)*(p.getX(b)*p.getZ(c)-p.getZ(b)*p.getX(c))+p.getZ(a)*(p.getX(b)*p.getY(c)-p.getY(b)*p.getX(c))}
  let y=0;for(let k=0;k<p.count;k++)y=Math.max(y,p.getY(k));   // the lid of the volume: a flat fan at the brim
  const rim=[];for(let k=0;k<p.count;k++)if(p.getY(k)>y-1e-6)rim.push([p.getX(k),p.getZ(k)]);let a=0;for(let k=0;k<rim.length-1;k++)a+=rim[k][0]*rim[k+1][1]-rim[k+1][0]*rim[k][1];
  return Math.abs(v)/6+Math.abs(a)/2*y/3};
const makeShapes=()=>shapes=shapes||SHAPES.map(s=>{
  const raw=soft(s.line,26).map(([r,y],i,l)=>[i?r:0,i===l.length-1?s.line[s.line.length-1][1]:Math.max(0,y)]),g=lathe(raw,64,s.n),k=volume(g)**(-1/3);
  const inside=raw.map(([r,y])=>[r*k,(y+s.foot)*k]),y0=s.foot*k,y1=inside[inside.length-1][1],R=Math.max(...inside.map(p=>p[0]));
  g.scale(k,k,k);insides.push(g);
  const at=y=>{for(let i=1;i<inside.length;i++)if(inside[i][1]>=y){const [a,b]=[inside[i-1],inside[i]],q=(y-a[1])/Math.max(1e-6,b[1]-a[1]);return T.mix(a[0],b[0],clamp(q,0,1))}return inside[inside.length-1][0]};
  // How much of the jar lies below a height, and back: for layers of exact size.
  const below=[0];for(let i=1;i<=64;i++){const r=at(y0+(y1-y0)*(i-.5)/64);below.push(below[i-1]+r*r)}for(let i=0;i<=64;i++)below[i]/=below[64]||1;for(let i=0,e=below[64];i<=64;i++)below[i]/=e;
  const part=y=>{const q=clamp((y-y0)/(y1-y0),0,1)*64,i=Math.min(63,q|0);return T.mix(below[i],below[i+1],q-i)};
  const f=(c,z)=>(Math.abs(c)**s.n+Math.abs(z)**s.n)**(-1/s.n);
  return {...s,k,inside,y0,y1,R,at,part,f,neck:inside[inside.length-1][0]}});

// ---------- sweets ----------
// Every sweet is a ball pulled into form: f(direction) gives the point.
const out=new THREE.Vector3();
const form=(f,w,h)=>{const g=new THREE.SphereGeometry(1,w,h),p=g.attributes.position,n=g.attributes.normal,V=()=>new THREE.Vector3(),a=V(),b=V(),c=V(),u=V(),q=V(),x=V();
  for(let i=0;i<p.count;i++){a.fromBufferAttribute(p,i).normalize();u.set(-.31,.9,.2).cross(a).normalize();q.crossVectors(a,u);const e=.03;c.copy(f(a.x,a.y,a.z));b.copy(a).addScaledVector(u,e).normalize();b.copy(f(b.x,b.y,b.z)).sub(c);x.copy(a).addScaledVector(q,e).normalize();x.copy(f(x.x,x.y,x.z)).sub(c);b.cross(x).normalize();if(b.dot(a)<0)b.negate();p.setXYZ(i,c.x,c.y,c.z);n.setXYZ(i,b.x,b.y,b.z)}
  g.deleteAttribute('uv');return g};
const blob=(x,y,z,X,Y,Z,a,b,c)=>(Math.hypot((x-X)/a,(y-Y)/b,(z-Z)/c)-1)*Math.min(a,b,c),union=(l,k)=>{let s=0;for(const d of l)s+=Math.exp(-d/k);return -k*Math.log(s)};
const solid=(sdf,x,y,z)=>{let t=.95;for(let i=0;i<40;i++){const d=sdf(x*t,y*t,z*t);if(d<.003)break;t-=d*.7;if(t<.05)break}return out.set(x*t,y*t,z*t)};
// A bear is nine soft balls stuck together.
const bearShape=()=>{const pos=[],nor=[],ix=[];for(const [X,Y,Z,a,b,c,w,h] of [[0,-.13,0,.30,.34,.24,11,7],[0,.27,.03,.245,.225,.215,10,7],[-.185,.45,0,.095,.095,.07,6,4],[.185,.45,0,.095,.095,.07,6,4],[0,.22,.20,.115,.09,.09,7,4],[-.25,-.01,.15,.10,.10,.17,7,4],[.25,-.01,.15,.10,.10,.17,7,4],[-.19,-.40,.15,.125,.12,.20,7,4],[.19,-.40,.15,.125,.12,.20,7,4]]){
  const g=new THREE.SphereGeometry(1,w,h),p=g.attributes.position,o=pos.length/3;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.hypot(x/a,y/b,z/c);pos.push(X+x*a,Y+y*b,Z+z*c);nor.push(x/a/l,y/b/l,z/c/l)}for(const q of g.index.array)ix.push(q+o);g.dispose()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(ix);return g};
const heart=(x,y,z)=>{const s=Math.abs(x);return union([blob(s,y,z,.21,.16,0,.27,.27,.24),blob(s,y,z,.11,-.10,0,.24,.26,.24),blob(x,y,z,0,-.30,0,.12,.17,.18)],.05)};
const lemon=(x,y,z)=>union([blob(x,y,z,0,0,0,.45,.42,.42),blob(Math.abs(x),y,z,.46,0,0,.14,.10,.10)],.05);
const box=(e,a,b,c)=>(x,y,z)=>{const k=Math.pow(Math.abs(x)**e/a**e+Math.abs(y)**e/b**e+Math.abs(z)**e/c**e,-1/e);return out.set(x*k,y*k,z*k)};
const twist=()=>{const g=new THREE.CylinderGeometry(1,1,1,12,11,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=Math.atan2(p.getX(i),p.getZ(i)),x=p.getY(i)*1.34,s=Math.abs(x),k=smooth(s,.34,.45),fan=smooth(s,.42,.67);let q=T.mix(.36,.06,k)+fan*.27;q*=1+fan*.22*Math.cos(a*7+x*3);if(s<.36)q*=Math.sqrt(Math.max(0,1-(s/.52)**6));p.setXYZ(i,x,q*Math.cos(a)*(1-fan*.45),q*Math.sin(a))}g.computeVertexNormals();g.deleteAttribute('uv');return g};
// The kinds, in the order the shader knows them.
const BEAR=0,DROP=1,FOIL=2,CREAM=3,MINT=4,HEART=5,TOFFEE=6,BEAN=7,KINDS=[
  bearShape,()=>form((x,y,z)=>solid(lemon,x,y,z),12,8),twist,
  ()=>form((x,y,z)=>out.set(x*.53,y*.36,z*.53),13,7),()=>form((x,y,z)=>out.set(x*.49,y*.47,z*.49),12,8),
  ()=>form((x,y,z)=>solid(heart,x,y,z),14,8),()=>form(box(3.4,.46,.32,.42),12,8),
  ()=>form((x,y,z)=>{const X=x*.56;return out.set(X,y*.36+.28*X*X*1.4-.04,z*.36)},12,8)];
// Rounder than they need to be when tiny, so the smallest sweets are drawn with fewer faces.
const LITE={[MINT]:8,[TOFFEE]:9,[BEAN]:10},ROUND={[MINT]:11,[TOFFEE]:12,[BEAN]:13},SAME=[MINT,TOFFEE,BEAN];
let sweets=null,bulk=null;const makeSweets=()=>sweets=sweets||[...KINDS.map(f=>f()),form((x,y,z)=>out.set(x*.49,y*.47,z*.49),8,5),form(box(3.4,.46,.32,.42),8,5),form((x,y,z)=>out.set(x*.56,y*.38,z*.36),8,5),form((x,y,z)=>out.set(x*.49,y*.47,z*.49),20,13),form(box(3.4,.46,.32,.42),20,13),form((x,y,z)=>{const X=x*.56;return out.set(X,y*.36+.28*X*X*1.4-.04,z*.36)},20,13)];
const weigh=()=>bulk=bulk||sweets.map(volume);
// The six named colours each have one kind of sweet. The rest wear colours that belong in the shop but are none of the six.
const RANKED=[MINT,DROP,FOIL,CREAM,BEAR,HEART],TINT={'#f2503b':'#ee2f22','#ffc533':'#ffbe1c','#2f7de1':'#2a78e4','#f7f3e8':'#fbf1dc','#12a08a':'#10bd9f','#f58fb0':'#f77ba6'};
const QUIET=[[TOFFEE,'#5e3220'],[BEAN,'#a88bd6'],[TOFFEE,'#c4752e'],[BEAN,'#9fbf4a'],[MINT,'#7d3f78'],[BEAN,'#ff9a5c'],[TOFFEE,'#8a5232']];
const MIXED=[[MINT,'#a57be0'],[BEAN,'#ff8f4d'],[MINT,'#a8cc3f'],[TOFFEE,'#b96a2c'],[BEAN,'#c9a6ee'],[MINT,'#ff9558'],[BEAN,'#8f4a92'],[TOFFEE,'#6b3a24'],[BEAN,'#bcd95a'],[MINT,'#8fd3ee'],[BEAN,'#ffb27a']];

// Sweets lying against the glass of a jar, d wide (in jar units). Only the side that can be seen: a dark core fills the middle.
const packs=new Map();
const pack=(si,d,edge=.47)=>{const key=si+'|'+d.toFixed(3)+edge;if(packs.has(key))return packs.get(key);
  const s=shapes[si],rnd=lucky(7+si*31+Math.round(d*900)),l=[],line=[];
  for(let i=1,a=0;i<s.inside.length;i++){const [p,q]=[s.inside[i-1],s.inside[i]],e=Math.hypot(q[0]-p[0],q[1]-p[1]);line.push([a,p,q,e]);a+=e}
  const len=line.reduce((a,x)=>a+x[3],0),rows=Math.max(1,Math.round(len/(d*.84)));let floor=0;for(const [a,,q] of line)if(q[1]<s.y0+d*.25)floor=a;
  const spot=(x,y,z)=>{const t=Math.hypot(x,z)||1e-6,r=Math.max(.01,(s.at(clamp(y,s.y0,s.y1))-d*edge)*s.f(z/t,x/t));return r/t};
  for(let i=0;i<=rows;i++){const a=floor+(len-floor-d*.3)*i/rows,g=line.find(x=>a<=x[0]+x[3])||line[line.length-1],q=(a-g[0])/g[3],r=Math.max(.02,T.mix(g[1][0],g[2][0],q)-d*.45),y=Math.max(s.y0+d*.42,T.mix(g[1][1],g[2][1],q));
    const n=Math.max(1,Math.round(2*Math.PI*r/(d*.93)));for(let j=0;j<n;j++){const A=(j+(i%2)*.5+(rnd()-.5)*1.1)/n*Math.PI*2;if(Math.cos(A)<-.3)continue;l.push({x:Math.sin(A)*r,y:y+(rnd()-.5)*d*.8,z:Math.cos(A)*r,o:rnd()})}}
  // Push neighbors apart so the rows disappear.
  for(let k=0;k<11;k++){for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i],b=l[j],Y=a.y-b.y;if(Y>d||Y<-d)continue;const X=a.x-b.x,Z=a.z-b.z,q=X*X+Y*Y+Z*Z,m=d*.94;if(q<m*m&&q>1e-9){const e=Math.sqrt(q),w=(m-e)/e*.26;a.x+=X*w;a.y+=Y*w;a.z+=Z*w;b.x-=X*w;b.y-=Y*w;b.z-=Z*w}}
    for(const a of l){a.y=clamp(a.y,s.y0+d*edge*.9,s.y1-d*.12);const m=spot(a.x,a.y,a.z);a.x*=m;a.z*=m}}
  for(const a of l){const m=1-a.o*.13*d/Math.max(d,Math.hypot(a.x,a.z));a.x*=m;a.z*=m}
  // And a heap under the lid.
  const nr=s.neck-d*.4;for(let i=0;i<Math.min(16,Math.round((nr/d)**2*3.4));i++){const a=i*2.4,r=nr*Math.sqrt((i+.5)/Math.max(1,(nr/d)**2*3.4));l.push({x:Math.sin(a)*r,y:s.y1+d*(.10-.2*r/Math.max(.01,nr)),z:Math.cos(a)*r,o:.5})}
  for(const a of l){a.h=s.part(a.y);const q=new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd()-.5)*1.5,Math.atan2(a.x,a.z)+(rnd()-.5)*1.3,(rnd()-.5)*2.4));a.q=[q.x,q.y,q.z,q.w];a.d=d*(1.04+.1*rnd())}
  packs.set(key,l);return l};
// One sweet per small session, each as large as its tokens: the big ones find a place first, the small ones fill the gaps at the glass.
const FILL=.5,TINY=.02;   // sweets take up half of their jar, the rest is air; no sweet is narrower than a fiftieth of the jar
const mixPack=(si,sizes)=>{const s=shapes[si],rnd=lucky(41),l=[];
  // Past 300 sweets each new one looks at fewer places, so thousands of sessions still open quickly.
  for(const d of sizes){const r=d/2,tries=l.length<300?90:Math.max(8,Math.round(27000/l.length));let best=null;
    for(let k=0;k<tries;k++){const A=(rnd()-.5)*2.9*(k<70?1:1.4),y=s.y0+r*.9+(s.y1-s.y0-r*1.5)*Math.pow(rnd(),l.length<9?1.6:1),R=Math.max(0,(s.at(y)-r*1.02)*s.f(Math.cos(A),Math.sin(A))),q=1-(k%3===2?rnd()*.5*Math.min(1,d/.25):0),x=Math.sin(A)*R*q,z=Math.cos(A)*R*q;let c=.05;
      for(const o of l){const e=Math.hypot(x-o.x,y-o.y,z-o.z)-r*.96-o.d*.48;if(e<c)c=e}
      const score=c-(1-q)*.03-(y-s.y0)*.004;if(!best||score>best.score)best={x,y,z,score}}
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd()-.5)*2,rnd()*6,(rnd()-.5)*2));l.push({...best,d,h:s.part(best.y),q:[q.x,q.y,q.z,q.w]})}
  return l};

WORLDS.push({key:'candy',label:'Candy shop',bg:'#a82450',fg:'#fff3e4',on:'#7a1537',make(el,P){
  el.classList.add('candy');makeShapes();makeSweets();weigh();
  const S=T.stage(el,{fov:20,shadows:false}),{scene,cam}=S,trash=[],mix=T.mix,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  let by='tokens',mode='session';const val=o=>by==='cost'?o.c:o.t;

  // ---------- light: one sun behind the window, a soft pale room in front ----------
  const SUN=V(.42,.62,-.66).normalize(),ZW=-7.2;
  const J=Array.from({length:NJ},()=>new THREE.Vector4()),K=Array.from({length:NJ},()=>new THREE.Vector4()),L=Array.from({length:NJ},()=>new THREE.Vector4());
  // J: place on the counter and size. K: lean x, squash, lean z, how much the sweets hop. L: lid lift, lid lean, glow, label size.
  const bands=new THREE.DataTexture(new Uint8Array(NJ*32*4),32,NJ,THREE.RGBAFormat);bands.magFilter=bands.minFilter=THREE.LinearFilter;trash.push(bands);
  const U={time:{value:0},J:{value:J},K:{value:K},L:{value:L},bands:{value:bands},AR:{value:new THREE.Vector4(0,7,5,6.4)},uT:{value:99},uFly:{value:0},high:{value:14},hopId:{value:[-1,-1,-1]},hop:{value:[0,1,2].map(()=>new THREE.Vector4())},hopQ:{value:[0,1,2].map(()=>new THREE.Vector4(0,0,0,1))},dim:{value:0}};
  const SHOP={wall:'#a82450',wall2:'#b42c59',sky:'#5cc3e6',low:'#ffe6b0',tree:'#8cc873',frame:'#fff3e2',top:'#fff0dc'};
  const v3=c=>{const q=T.lin(c);return `vec3(${q.r.toFixed(4)},${q.g.toFixed(4)},${q.b.toFixed(4)})`};
  const BASE=`precision highp float;
    #define sq(x) ((x)*(x))
    #define sat(x) clamp(x,0.,1.)
    const vec3 SUN=vec3(${SUN.toArray().map(v=>v.toFixed(4)).join()});const float ZW=${ZW.toFixed(2)};
    uniform float time;uniform vec4 AR;
    vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
    float arch(vec2 q){q.x-=AR.x;if(q.y<AR.z)return abs(q.x)-AR.y;q.y-=AR.z;vec2 r=AR.yw,e=q/r;float k=length(e);return k*(k-1.)/max(length(e/r),1e-4);}
    // The street outside, out of focus: warm air low down, clear sky above, soft trees.
    vec3 street(vec2 q){float y=q.y/(AR.z+AR.w);vec3 c=mix(${v3(SHOP.low)}*1.25,${v3(SHOP.sky)}*1.12,smoothstep(.12,.72,y));
      float cl=n2(q*vec2(.20,.55)+vec2(3.4,1.))*.62+n2(q*vec2(.62,1.3)-5.)*.38;c=mix(c,vec3(1.08,1.04,.98),smoothstep(.56,.80,cl)*smoothstep(.25,.55,y)*.8);
      float a=.33+.13*sin(q.x*.42+1.)+.07*sin(q.x*1.1+2.6),b=.20+.10*sin(q.x*.55+4.)+.05*sin(q.x*1.7);
      c=mix(c,${v3(SHOP.tree)}*1.12,smoothstep(.16,-.10,y-a)*.75);c=mix(c,${v3(SHOP.tree)}*vec3(.80,.86,.74),smoothstep(.12,-.10,y-b)*.7);
      vec2 s=q-vec2(AR.x+AR.y*.45,(AR.z+AR.w)*.74);float d=dot(s,s);c+=vec3(1.,.74,.34)*(1.5*exp(-d*.34)+.30*exp(-d*.045));return c;}
    // What a glossy thing sees: the bright window behind, a wide soft lamp-like shop front on the left, pale room, warm counter.
    vec3 room(vec3 d,float s){vec3 c=mix(vec3(.62,.45,.38),vec3(.52,.36,.36),smoothstep(-.4,.2,d.y));c=mix(c,vec3(.95,.80,.76),smoothstep(.2,1.,d.y));
      if(d.z<0.){float w=smoothstep(.1+s,-.15-s,abs(d.x)-.70)*smoothstep(-.12-s,.10+s,d.y)*smoothstep(1.0,.75,d.y);c=mix(c,vec3(2.1,1.85,1.4),w*smoothstep(0.,-.25,d.z));}
      else{vec2 q=vec2(d.x*.80+d.z*.60,d.y)-vec2(-.16,.40);float k=dot(d,vec3(-.60,.36,.71));vec2 b=smoothstep(vec2(.17,.26)+s+.02,vec2(.17,.26)-s-.02,abs(q));float bar=smoothstep(.008+s*.3,.02+s*1.5,abs(q.x))*smoothstep(.008+s*.3,.02+s*1.5,abs(q.y-.04));c=mix(c,vec3(3.1,3.0,2.9),b.x*b.y*step(0.,k)*mix(bar,1.,min(1.,s*5.)));
        vec2 e=smoothstep(vec2(.07,.34)+s,vec2(.07,.34)-s,abs(vec2(d.x-.80,d.y-.25)));c+=vec3(1.,.92,.85)*e.x*e.y*.8;}
      return c;}
    vec3 film(vec3 c){c=mix(c,.6+.4*(1.-exp(-(c-.6)*2.3)),step(.6,c));return pow(clamp(c,0.,1.),vec3(1./2.2));}
    float dith(){return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`;
  const JAR=`uniform vec4 J[${NJ}],K[${NJ}],L[${NJ}];
    vec3 stand(vec3 p,vec4 a,vec4 k){p*=a.w;p.y*=1.+k.y;p.xz*=1.-k.y*.5;p.x+=p.y*k.x;p.z+=p.y*k.z;return p+a.xyz;}
    vec3 rot(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
  const shader=o=>{const m=new THREE.ShaderMaterial({extensions:{derivatives:true},side:o.side||THREE.FrontSide,...o,uniforms:U});trash.push(m);return m};
  const instanced=(geo,n,attrs,mat,order=0)=>{const g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.instanceCount=0;const a={};for(const [k,s] of Object.entries(attrs)){a[k]=new THREE.InstancedBufferAttribute(new Float32Array(n*s),s);g.setAttribute(k,a[k])}
    const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=order;scene.add(m);trash.push(g);return {m,a,g,n,done(c){g.instanceCount=c;m.visible=c>0;for(const k in a)a[k].needsUpdate=true}}};

  // ---------- wall and window, counter ----------
  const back=new THREE.Mesh(new THREE.PlaneGeometry(1,1),shader({depthWrite:false,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}varying vec3 vW;void main(){vec2 q=vW.xy;float d=arch(q),w=fwidth(d)*.75,st=smoothstep(-.03,.03,sin(q.x*2.05));
      vec3 c=mix(${v3(SHOP.wall)},${v3(SHOP.wall2)},st);                                     // tone on tone candy stripes
      c*=.80+.42*exp(-max(d,0.)*.17)*(.6+.4*sat(q.y*.12))+.03*n2(q*.6);c+=vec3(.30,.16,.05)*exp(-max(d,0.)*.42)*.6;
      vec2 e=vec2(arch(q+vec2(.05,0.))-d,arch(q+vec2(0.,.05))-d)/.05;
      vec3 fr=${v3(SHOP.frame)};float t=d/.62,bev=t<.28?-1.:t>.80?1.:0.;float lit=.86+.22*dot(e*bev,vec2(-.5,.8));
      c*=1.-.28*smoothstep(1.1,0.,d-.62)*step(.62,d);
      c=mix(c,fr*lit,smoothstep(.62+w,.62-w,d));
      if(d<.02){vec2 g=(q-(cameraPosition.xy-vec2(0.,8.))*.35*vec2(1.,.4));vec3 o=street(g);
        float px=AR.y*2./4.,x=q.x-AR.x+AR.y,m=min(abs(mod(x+px*.5,px)-px*.5),abs(q.y-AR.z));if(q.y>AR.z+.0)m=min(abs(q.y-AR.z),min(abs(q.x-AR.x),q.y>AR.z?abs(abs(q.x-AR.x)/AR.y*.8-(q.y-AR.z)/AR.w*.8*1.1)*3.:9.));
        float b=smoothstep(.13+w,.13-w,m);vec3 bar=fr*(.74+.18*smoothstep(-.1,.1,m));o=mix(o,bar,b*.96);c=mix(c,o,smoothstep(w,-w,d));}
      c*=mix(.72,1.,smoothstep(-.4,2.2,q.y));
      gl_FragColor=vec4(film(c)+dith(),1.);}`}));
  trash.push(back.geometry);back.renderOrder=-3;back.position.set(0,20,ZW);back.scale.set(160,60,1);scene.add(back);
  const tableMat=shader({depthWrite:false,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}varying vec3 vW;void main(){vec3 E=normalize(cameraPosition-vW),R=reflect(-E,vec3(0.,1.,0.));vec2 p=vW.xz;
      float v=n2(p*.35+n2(p*.8)*1.6),vein=smoothstep(.07,.0,abs(v-.5))*.5*n2(p*1.3+9.);vec3 c=${v3(SHOP.top)}*(.97+.06*n2(p*1.7)-vein*.16);
      float t=(vW.z-ZW)/-SUN.z;vec2 q=vW.xy+SUN.xy*t;float d=arch(q),s=.10+.06*t,px=AR.y*2./4.,x=q.x-AR.x+AR.y,bars=q.y<AR.z?smoothstep(.02,.16+s,abs(mod(x+px*.5,px)-px*.5)):1.;
      float sun=smoothstep(s,-s,d)*mix(.45,1.,bars)*step(0.,vW.z-ZW)*(.93+.07*sin(p.x*.5+time*.31)*sin(p.y*.4-time*.23));
      vec3 o=c*(vec3(1.04,.88,.86)+vec3(.42,.42,.36)*sun);
      float k=(ZW-vW.z)/R.z;vec2 h=vW.xy+R.xy*k;float F=.05+.95*pow(1.-max(E.y,0.),5.),b=.25+k*.02,dd=arch(h);
      vec3 ref=mix(${v3(SHOP.wall)}*.9,street(h)*1.05,smoothstep(b,-b,dd));o=mix(o,ref,sat(F*.9+.10));
      gl_FragColor=vec4(film(o)+dith(),1.);}`});
  const table=new THREE.Mesh(back.geometry,tableMat);table.rotation.x=-Math.PI/2;table.scale.set(160,70,1);table.position.set(0,0,ZW+35);table.renderOrder=-2;scene.add(table);

  // A step at the back, when the row in front would hide too much of the big jars.
  const riserMat=shader({vertexShader:`varying vec3 vW;varying float vV;void main(){vV=uv.y;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}varying vec3 vW;varying float vV;void main(){float x=vW.x/3.1,f=abs(fract(x)-.5)*3.1;vec3 c=${v3('#ff9c9a')};c*=mix(.80,1.06,smoothstep(0.,.9,vV));float p=min(1.55-f,min(vV,1.-vV)*2.6);c*=1.-.16*smoothstep(.10,.07,abs(p-.26))+.10*smoothstep(.05,.02,abs(p-.36));c=mix(c,${v3(SHOP.top)}*1.12,smoothstep(.955,.97,vV));gl_FragColor=vec4(film(c)+dith(),1.);}`});
  const stairs=[0,1].map(k=>{const top=new THREE.Mesh(back.geometry,tableMat),front=new THREE.Mesh(back.geometry,riserMat);top.rotation.x=-Math.PI/2;top.renderOrder=-1.6+k*.02;front.renderOrder=-1.5;scene.add(top,front);return {y:0,z:0,was:0,wz:0,now:0,top,front}});
  const climb=(s,y,z)=>{s.now=y;s.top.visible=s.front.visible=y>.01;s.top.position.set(0,y,(ZW+z)/2);s.top.scale.set(160,Math.max(.1,z-ZW),1);s.front.position.set(0,y/2,z);s.front.scale.set(160,Math.max(.01,y),1)};
  // ---------- sunbeams and dust ----------
  const beams=new THREE.Mesh(back.geometry,shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}varying vec3 vW;void main(){vec2 s=vec2(AR.x+AR.y*.45,(AR.z+AR.w)*.86),q=vW.xy-s;float a=atan(q.x,-q.y),d=length(q),k=n2(vec2(a*7.+time*.03,1.))*.6+n2(vec2(a*17.-time*.05,5.))*.4;float v=smoothstep(.35,.85,k)*exp(-d*.085)*smoothstep(1.5,.7,abs(a+.35))*smoothstep(.0,2.5,d);gl_FragColor=vec4(vec3(1.,.80,.52)*(v*.20+.05*exp(-d*d*.02)),1.);}`}));beams.position.set(0,15,ZW+1.2);beams.scale.set(90,34,1);beams.renderOrder=-.8;scene.add(beams);
  const DUST=90,dg=new THREE.BufferGeometry(),dp=new Float32Array(DUST*3),dr=lucky(77);for(let i=0;i<DUST*3;i++)dp[i]=dr();dg.setAttribute('position',new THREE.BufferAttribute(dp,3));trash.push(dg);
  const dust=new THREE.Points(dg,shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`uniform float time;uniform vec4 AR;varying float vA;void main(){vec3 p=position;p.y=fract(p.y+time*(.004+.006*p.x));p.x=fract(p.x+.02*sin(time*.21+p.z*40.));vec3 w=vec3(AR.x+(p.x-.5)*AR.y*3.4,p.y*(AR.z+AR.w)*1.1,-5.+p.z*16.);vA=smoothstep(0.,.12,p.y)*smoothstep(1.,.8,p.y)*(.35+.65*sq_(sin(time*.5+p.z*90.)));vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;gl_PointSize=(1.+1.6*fract(p.z*17.))*110./-v.z;}`.replace('void main','float sq_(float x){return x*x;}void main'),
    fragmentShader:'precision mediump float;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.86,.62)*smoothstep(1.,.1,d)*vA*.42,1.);}'}));dust.frustumCulled=false;dust.renderOrder=6;scene.add(dust);

  // ---------- light through the jars onto the counter ----------
  const poolGeo=new THREE.PlaneGeometry(1,1);
  const pools=instanced(poolGeo,NJ*2,{j:1,dim:2,drop:1,clip:2},shader({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`${JAR}attribute float j,drop;attribute vec2 dim,clip;varying vec2 vC;varying vec2 vP;varying vec2 vD;varying float vJ,vS,vE,vR;varying vec3 vW;void main(){vec4 a=J[int(j+.5)];vR=drop;vC=clip;if(drop>0.){a.xyz-=vec3(${(SUN.x/SUN.y).toFixed(4)},1.,${(SUN.z/SUN.y).toFixed(4)})*drop;}vS=a.w;vD=dim*a.w;vJ=j;
      float len=vD.y*2.3+vD.x*2.4;vE=position.y+.5;vP=vec2(position.x*vD.x*6.4,(position.y+.5)*len-vD.x*1.2);vW=vec3(a.x+vP.x,a.y,a.z+vP.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}uniform sampler2D bands;varying vec2 vC,vP,vD;varying float vJ,vS,vE,vR;varying vec3 vW;
      vec3 band(float h){return texture2D(bands,vec2(clamp(h/vS/1.7,0.,1.)*.96+.02,(vJ+.5)/${NJ}.)).rgb;}
      void main(){if(vS<.01||vW.z<vC.x||vW.z>vC.y)discard;float R=vD.x,H=vD.y;vec2 dr=-SUN.xz/SUN.y;                      // where the shadow of a point one unit up falls
        float h=clamp(dot(vP,dr)/dot(dr,dr),0.,H*1.12);vec2 q=vP-dr*h;float blur=.10+h*.16,sd=length(q)-R*(h>H?.75:1.);
        float body=smoothstep(blur,-blur,sd);vec3 c=band(h);c*=c*.6+.4;
        float spots=n2(vP*1.9+vec2(time*.05,0.))*n2(vP*3.4-vec2(0.,time*.06)+7.);vec3 light=c*(.34+1.7*spots*spots+.45*smoothstep(R,.0,abs(sd+R*.45)))*(1.-.45*h/H)*(1.-smoothstep(H*.96,H*1.05,h));
        float a=body*.62*(1.-.25*h/H)*mix(1.,.40,smoothstep(H*.90,H*1.04,h));vec3 o=light*body*.80;
        float foot=length(vP)/R;float ao=smoothstep(1.32,.92,foot)*.55*step(vR,0.);a=1.-(1.-a)*(1.-ao);o*=1.-ao*.7;
        // The jar mirrored in the polished top
        vec3 E=normalize(cameraPosition-vW),D=reflect(-E,vec3(0.,1.,0.));float t=-vP.y/D.z;if(t>0.&&vR<=0.){float mh=D.y*t,mx=vP.x+D.x*t,bl=.10+mh*.22;float m=smoothstep(R+bl,R-bl,abs(mx))*sq(smoothstep(H*.62,0.,mh))*.34;a=1.-(1.-a)*(1.-m);o=mix(o,band(mh)*.62,m);}
        float fade=smoothstep(3.2*R,2.6*R,abs(vP.x))*smoothstep(1.,.8,vE);gl_FragColor=vec4(pow(max(o,0.),vec3(1./2.2))*fade,a*fade);}`}),-1);trash.push(poolGeo);

  // ---------- sweets ----------
  const MAX=1600,candyMat=shader({vertexShader:`${JAR}attribute vec4 iA,iQ,iC,iF,iG;attribute vec2 iS;uniform float time,uT,uFly,high;uniform vec3 hopId;uniform vec4 hop[3],hopQ[3];
      varying vec3 vN,vW,vO,vC,vP;varying vec2 vS;varying float vHop;
      void main(){int i=int(iC.w+.5);vec4 a=J[i],k=K[i];vO=position;vC=iC.rgb;vS=iS;vHop=0.;vec4 q=iQ;vec3 to=stand(iA.xyz,a,k),p=rot(position,q)*iA.w*a.w;vN=rot(normal,q);vP=iA.xyz+rot(position,q)*iA.w;
        float r=fract(iG.y*.6180339);to.y+=k.w*abs(sin(time*19.+r*40.))*(.25+iG.z)*a.w*iA.w;
        vec3 hd=step(abs(vec3(iG.y)-hopId),vec3(.5));if(hd.x+hd.y+hd.z>0.){vHop=1.;vec4 hq=hd.x>0.?hopQ[0]:hd.y>0.?hopQ[2]:hopQ[1];to=hd.x>0.?hop[0].xyz:hd.y>0.?hop[2].xyz:hop[1].xyz;p=rot(position,hq)*iA.w*a.w;vN=rot(normal,hq);}
        else if(uT<9.){float s=uT-iG.x;
          if(uFly<.5){if(s<0.)p*=0.;float g=84.,h=high-to.y+2.*r,tf=sqrt(2.*h/g);if(s<tf){float up=h-.5*g*s*s;to.y+=up;to.xz=mix(a.xz,to.xz,1.-.45*sat_((to.y-a.y-iS.y*a.w*.8)/(iS.y*a.w*.3)));}else{float b=s-tf,v=2.6*(.4+r);to.y+=max(0.,v*b-.5*g*b*b);}}
          else{float u=sat_(s/1.05);u=u*u*(3.-2.*u);vec3 f=iF.xyz,c1=vec3(f.x,high+2.5*r,f.z),c2=vec3(to.x,high+3.*r,to.z);float m=1.-u;to=m*m*m*f+3.*m*m*u*c1+3.*m*u*u*c2+u*u*u*to;p=rot(position,q)*mix(iF.w,iG.w,u);
            float w=(1.-u)*u*(9.+9.*r);vec4 t=vec4(normalize(vec3(r-.5,.7,.3-r))*sin(w),cos(w));p=rot(p,t);vN=rot(vN,t);vP*=1.;}}
        vW=to+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`.replace('void main','float sat_(float x){return clamp(x,0.,1.);}\n      void main'),
    fragmentShader:`${BASE}uniform float dim;varying vec3 vN,vW,vO,vC,vP;varying vec2 vS;varying float vHop;
      void main(){vec3 n=normalize(vN),E=normalize(cameraPosition-vW),c=vC,o=vO,white=mix(c,vec3(1.,.97,.93),.86);float gloss=1.,sh=.0,thru=.6,grain=0.,metal=0.;
        #if KIND==0
          thru=1.;float f=smoothstep(.045,.02,length(vec2(abs(o.x)-.095,o.y-.33)))*step(.1,o.z);c=mix(c,c*.25,f);
        #elif KIND==1
          thru=.95;grain=.55;
        #elif KIND==2
          float body=1.-smoothstep(.36,.42,abs(o.x)),st=smoothstep(.03,.0,abs(abs(o.x)-.20)-.04);c=mix(c,vec3(.95,.93,.88),st*body);n=normalize(n+(h33(floor(o*vec3(13.,17.,17.)))-.5)*mix(.75,.28,body));metal=1.;thru=.12;
        #elif KIND==3
          float a=atan(o.z,o.x)+length(o.xz)*5.,s=sin(a*3.),w=min(.7,fwidth(a*3.)+.03);float t=smoothstep(-w,w,s+.25)*smoothstep(.03,.12,length(o.xz));c=mix(c*vec3(.93,.74,.52),c,t);thru=.45;
        #elif KIND==4
          float a=atan(o.z,o.x)+o.y*2.8,s=sin(a*3.),w=min(.8,fwidth(a*3.)+.03);float t=smoothstep(-w,w,s+.45);t=mix(t,.6,smoothstep(.12,.03,length(o.xz)));c=mix(white,c,t);thru=.6;
        #elif KIND==5
          thru=.9;grain=1.;
        #elif KIND==6
          float s=sin(o.y*15.+o.x*2.),w=min(.8,fwidth(o.y*15.)+.1);c=mix(c,mix(c,white,.35),smoothstep(-w,w,s-.72));thru=.32;gloss=.8;sh=.05;
        #else
          thru=.7;
        #endif
        if(grain>0.){vec3 g=h33(floor(o*30.)+5.)-.5;float far=clamp(1.-fwidth(o.x)*14.,0.,1.);n=normalize(n+g*.8*grain*far);c=mix(c,vec3(1.,.98,.93),grain*(.13+.24*far*step(.14,g.x)));gloss=.45+2.*step(.45,g.y)*far*grain;sh=.12;}
        float nv=sat(dot(n,E)),R=vS.x,H=vS.y,nd=dot(n,SUN);
        // How much candy the sun has crossed to get here: the jar glows at its edges and deepens toward the middle.
        vec3 p=vP;p.xz*=min(1.,R*.98/max(length(p.xz),1e-4));float A=dot(SUN.xz,SUN.xz),B=dot(p.xz,SUN.xz),C=dot(p.xz,p.xz)-R*R,d=min((-B+sqrt(max(B*B-A*C,0.)))/A,max(H-p.y,0.)/SUN.y)/R;d=mix(d,.15,vHop);
        vec3 tr=pow(max(c,.02),vec3(d*.42))*exp(-d*.30);
        vec3 od=normalize(vec3(p.x,R*.25,p.z+1e-4)/R);float open=mix(smoothstep(-.7,.75,dot(n,od)),1.,vHop),up=smoothstep(H-.25,H,p.y);open=mix(open,1.,up*.6);
        vec3 amb=mix(vec3(.24,.15,.15),vec3(.46,.38,.37),n.y*.5+.5)*mix(.25,1.,open)+vec3(.46,.42,.40)*sat(dot(n,vec3(-.52,.52,.68)))*mix(.3,1.,open);
        vec3 deep=mix(c,c*c*1.15,thru*.55*nv),lit=vec3(1.45,1.16,.80);
        vec3 e=deep*(amb+lit*tr*sat((nd+.45)/1.45)*.75);
        float far=sat(dot(n,normalize(vec3(-.35,-.55,.62))));                                       // light gathers on the side away from the sun
        e+=mix(c,c*c,.45)*lit*tr*thru*(.10+1.05*far*far*far+.45*sq(1.-nv))*mix(.45,1.,open);
        vec3 rf=reflect(-E,n);float F=.04+.96*pow(1.-nv,5.);
        if(metal>0.){vec3 m=mix(c,vec3(1.),.12);e=e*.45+m*room(rf,.10)*.78*mix(.35,1.,open)+m*tr*lit*.18;gloss=.5;}
        e+=(room(rf,sh)-.35)*F*gloss*mix(.2,1.,open)*(.8+.4*tr);
        e*=1.-dim*(1.-vHop)*.72;
        gl_FragColor=vec4(film(max(e,0.))+dith(),1.);}`});
  const meshes=sweets.map((geo,k)=>{const m=candyMat.clone();m.uniforms=U;m.defines={KIND:k<8?k:SAME[(k-8)%3]};m.extensions={derivatives:true};trash.push(m);return {...instanced(geo,MAX,{iA:4,iQ:4,iC:4,iF:4,iG:4,iS:2},m,0),c:0}});

  // ---------- the jars themselves ----------
  const glassVS=`${JAR}attribute float j;varying vec3 vN,vW,vL;varying float vJ,vS;void main(){int i=int(j+.5);vJ=j;vS=J[i].w;vN=normal;vL=position;vW=stand(position,J[i],K[i]);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
  const coreMat=shader({vertexShader:glassVS.replace('void main(){','attribute float fat;varying float vF;void main(){').replace('vL=position;vW=stand(position,','vL=position;vF=L[int(j+.5)].z*1.7;vec3 p=position;float R=max(length(p.xz),1e-4);p.xz*=max(0.,R-fat)/R;p.y=mix(p.y,.6,fat*.9);vW=stand(p,'),fragmentShader:`${BASE}uniform float dim;uniform sampler2D bands;varying vec3 vN,vW,vL;varying float vJ,vS,vF;void main(){if(vS<.01||vL.y>vF)discard;vec3 c=texture2D(bands,vec2(clamp(vL.y/1.7,0.,1.)*.96+.02,(vJ+.5)/${NJ}.)).rgb;c*=c;gl_FragColor=vec4(film(c*.42*(1.-dim*.6)),1.);}`});
  const glassMat=shader({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,vertexShader:glassVS,
    fragmentShader:`${BASE}uniform vec4 L[${NJ}];varying vec3 vN,vW,vL;varying float vJ,vS;void main(){if(vS<.01)discard;vec3 E=normalize(cameraPosition-vW),n=normalize(vN);if(dot(n,E)<0.)n=-n;float nv=sat(dot(n,E)),F=.035+.965*pow(1.-nv,4.);vec3 R=reflect(-E,n),e=room(R,.01);
      float rim=pow(1.-nv,2.2);vec3 c=e*F*.55+max(e-1.6,0.)*.13;float a=rim*.30+F*.25;
      c+=vec3(1.,.95,.88)*.12*exp(-sq((nv-.24)*20.));a+=.20*exp(-sq((nv-.13)*16.));                    // the thickness of the glass, seen through its edge
      c*=1.+0.*vJ;gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2))*smoothstep(0.,.05,max(c.r,c.g)),sat(a));}`});
  const lidMat=shader({side:THREE.DoubleSide,vertexShader:`${JAR}attribute float j;attribute float part;varying vec3 vN,vW,vL;varying float vK,vS;void main(){int i=int(j+.5);vec4 l=L[i];vK=part;vS=J[i].w;vec3 p=position;float c=cos(l.y),s=sin(l.y);p.xy=mat2(c,s,-s,c)*p.xy;p.y+=l.x;vN=normal;vN.xy=mat2(c,s,-s,c)*vN.xy;vL=position;vW=stand(p,J[i],K[i]);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}varying vec3 vN,vW,vL;varying float vK,vS;void main(){if(vS<.01)discard;vec3 n=normalize(vN),E=normalize(cameraPosition-vW);if(dot(n,E)<0.)n=-n;float nv=sat(dot(n,E)),F=.05+.95*pow(1.-nv,5.);vec3 R=reflect(-E,n),c,o;
      vec3 amb=mix(vec3(.50,.36,.33),vec3(.72,.60,.58),n.y*.5+.5)+vec3(.30,.27,.25)*sat(dot(n,vec3(-.52,.42,.74)));float d=sat(dot(n,SUN));
      if(vK<.5){c=vec3(.95,.60,.26);o=c*room(R,.07)*.85+c*(amb*.18+vec3(1.4,1.1,.75)*d*.25);}                                                // brass
      else if(vK<1.5){c=vec3(.93,.84,.72);o=c*(amb*.62+vec3(1.4,1.1,.75)*d*.75)+(room(R,.02)-.25)*F*1.5;}                                        // cream enamel
      else{float g=n2(vL.xy*60.)*n2(vL.zy*90.);c=vec3(.62,.38,.20)*(.75+.5*g);o=c*(amb+vec3(1.4,1.1,.75)*d*.6);}                               // cork
      gl_FragColor=vec4(film(max(o,0.))+dith(),1.);}`});
  const LIDS=[   // [radius in necks, height in necks, part]
    [[1.0,-.2,1],[1.02,0,1],[1.2,.01,1],[1.26,.05,1],[1.25,.11,1],[1.18,.15,1],[1.06,.20,1],[.98,.29,1],[.78,.40,1],[.45,.47,1],[.22,.50,0],[.14,.55,0],[.15,.60,0],[.25,.66,0],[.31,.76,0],[.27,.88,0],[.15,.95,0],[0,.97,0]],
    [[1.10,-.20,0],[1.17,-.19,0],[1.18,.16,0],[1.13,.22,0],[1.02,.24,0],[1.0,.21,0],[0,.21,0]],
    [[.90,-.25,2],[.95,-.05,2],[1.02,.24,2],[1.0,.30,2],[0,.31,2]]];
  const parts=shapes.map(s=>{
    const g=.028,ins=s.inside,last=ins[ins.length-1],nk=s.neck,gl=[];                             // the outside of the glass follows the inside at one thickness, then turns over in a lip
    const foot=s.foot*s.k;if(s.foot>.3)gl.push([0,.0],[.36,.0],[.44,.02],[.43,.045],[.30,.075],[.12,.12],[.09,foot*.62],[.13,foot*.86]);else gl.push([0,.0],[ins[3][0]*.98,.0],[ins[5][0]+g*.7,.012]);
    ins.forEach(([r,y],i)=>{if(r<.18||y<foot+.004&&s.foot<.3)return;const a=ins[Math.max(0,i-1)],b=ins[Math.min(ins.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;gl.push([r+(b[1]-a[1])/l*g,y-(b[0]-a[0])/l*g])});
    gl.push([last[0]+g,last[1]+.02],[last[0]+g*1.9,last[1]+.035],[last[0]+g*2.2,last[1]+.055],[last[0]+g*1.8,last[1]+.075],[last[0]+g*.7,last[1]+.08]);
    const glass=instanced(lathe(gl,s.n>2?56:40,s.n),NJ,{j:1},glassMat,4),core=instanced(lathe(ins.map(([r,y])=>[r,y]).concat([[0,s.y1]]),28,s.n),NJ,{j:1,fat:1},coreMat,-.5);
    const ll=s.lid?LIDS[s.lid]:soft(LIDS[0],28).map(([r,y])=>[r,y,y<.115&&y>.045?0:y>.485?0:1]),lg=lathe(ll.map(([r,y])=>[r*nk,y*nk+last[1]+.075]),30,2);{const k=ll.length,a=new Float32Array(lg.attributes.position.count);for(let i=0;i<a.length;i++)a[i]=ll[i%k][2];lg.setAttribute('part',new THREE.BufferAttribute(a,1))}
    const lid=instanced(lg,NJ,{j:1},lidMat,1);return {glass,core,lid,top:last[1]+.075+ll[ll.length-1][1]*nk,wide:Math.max(s.R+g,...gl.map(p=>p[0]),nk*1.26),c:0}});
  // ---------- paper labels: real paper bent round the glass ----------
  const CW=512,CH=300,ROWS=5,atlas=document.createElement('canvas');atlas.width=CW*2;atlas.height=CH*ROWS;const ctx=atlas.getContext('2d'),paper=new THREE.CanvasTexture(atlas);paper.encoding=THREE.sRGBEncoding;paper.anisotropy=8;paper.generateMipmaps=true;paper.minFilter=THREE.LinearMipmapLinearFilter;trash.push(paper);U.paper={value:paper};
  const GX=14,GY=4,LV=ROWS*2*(GX+1)*(GY+1),labGeo=new THREE.BufferGeometry();for(const [k,n] of [['position',3],['normal',3],['uv',2],['j',1]])labGeo.setAttribute(k,new THREE.BufferAttribute(new Float32Array(LV*n),n));
  {const ix=[];for(let l=0;l<ROWS*2;l++)for(let y=0;y<GY;y++)for(let x=0;x<GX;x++){const a=l*(GX+1)*(GY+1)+y*(GX+1)+x,b=a+GX+1;ix.push(a,a+1,b,a+1,b+1,b)}labGeo.setIndex(ix)}
  const labels=new THREE.Mesh(labGeo,shader({side:THREE.DoubleSide,transparent:true,vertexShader:`${JAR}attribute float j;varying vec3 vN,vW;varying vec2 vU;varying float vA;void main(){int i=int(j+.5);vU=uv;vA=L[i].w;vN=normal;vW=stand(position,J[i],K[i]);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`${BASE}uniform sampler2D paper;varying vec3 vN,vW;varying vec2 vU;varying float vA;void main(){vec4 t=texture2D(paper,vU);t.rgb=pow(t.rgb/max(t.a,.01),vec3(2.2));float a=t.a*smoothstep(0.,.6,vA);if(a<.02)discard;vec3 n=normalize(vN),E=normalize(cameraPosition-vW);vec3 o=t.rgb*(vec3(.92,.86,.80)+vec3(.24,.23,.22)*sat(dot(n,vec3(-.52,.42,.74)))+vec3(.12,.09,.04)*sat(n.x+.4));o+=.03*room(reflect(-E,n),.2)*pow(1.-sat(dot(n,E)),3.);gl_FragColor=vec4(film(o)*1.0,a);}`}));labels.frustumCulled=false;labels.renderOrder=5;scene.add(labels);trash.push(labGeo);
  // Fits a name into at most three lines, as large as it goes.
  const words=(name,w,h,max)=>{const ws=name.split(/\s+/);for(let f=max;f>=20;f-=2){ctx.font=`700 ${f}px "Instrument Sans",Arial`;const l=[''];for(const q of ws){const t=l[l.length-1]?l[l.length-1]+' '+q:q;if(ctx.measureText(t).width<=w||!l[l.length-1])l[l.length-1]=t;else l.push(q)}if(l.length*f*1.08<=h&&l.every(t=>ctx.measureText(t).width<=w))return [f,l]}return [20,[name]]};
  const dress=(jars,amounts=true)=>{   // draw the labels of the largest jars and lay them on the glass
    ctx.clearRect(0,0,atlas.width,atlas.height);labGeo.setDrawRange(0,0);let n=0;const {position:pp,normal:nn,uv,j}=labGeo.attributes;
    for(const a of jars.filter(a=>a.label).slice(0,ROWS*2)){const s=shapes[a.si],[cx,cy]=[(n%2)*CW,(n/2|0)*CH],m=10,w=a.label.w,h=a.label.h,k=CH/h*1,Wpx=Math.min(CW,w*k),X=cx+(CW-Wpx)/2,wide=Wpx-m*2,high=CH-m*2,x0=X+m,y0=cy+m,c=a.kind==='own'?a.tint:'#8a2c48';
      const notch=(x,y,w,h,q)=>{ctx.beginPath();ctx.moveTo(x+q,y);ctx.lineTo(x+w-q,y);ctx.arc(x+w,y,q,Math.PI,Math.PI/2,true);ctx.lineTo(x+w,y+h-q);ctx.arc(x+w,y+h,q,-Math.PI/2,Math.PI,true);ctx.lineTo(x+q,y+h);ctx.arc(x,y+h,q,0,-Math.PI/2,true);ctx.lineTo(x,y+q);ctx.arc(x,y,q,Math.PI/2,0,true);ctx.closePath()};
      ctx.fillStyle='#fff7e8';notch(x0,y0,wide,high,24);ctx.fill();const ink=T.lin(c),dark=ink.r*.3+ink.g*.6+ink.b*.1>.42?'#b98a3a':c;ctx.strokeStyle=dark;ctx.lineWidth=7;notch(x0+13,y0+13,wide-26,high-26,22);ctx.stroke();
      const dot=Wpx/a.label.px,[f,l]=words(a.name,wide-52,high*(amounts?.60:.8),clamp(12.5*dot,amounts?66:80,84)),am=clamp(14*dot,Math.min(92,Math.max(46,wide*.22)),wide*.25),tot=l.length*f*1.08+(amounts?am*1.05:0);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#4a0f24';let y=y0+high/2-tot/2+f*.56;for(const t of l){ctx.font=`700 ${f}px "Instrument Sans",Arial`;ctx.fillText(t,X+Wpx/2,y);y+=f*1.08}
      if(amounts){ctx.font=`850 ${am}px Anybody,"Arial Black"`;ctx.fillText(T.fmt(by,val(a)),X+Wpx/2,y-f*.54+am*.56)}
      const V0=n*(GX+1)*(GY+1);for(let q=0;q<=GY;q++)for(let i=0;i<=GX;i++){const v=V0+q*(GX+1)+i,Y=a.label.y+h*(.5-q/GY),r0=s.at(Y)+.052,A=(i/GX-.5)*w/s.at(a.label.y),fr=s.f(Math.cos(A),Math.sin(A)),x=Math.sin(A)*r0*fr,z=Math.cos(A)*r0*fr;
        pp.setXYZ(v,x,Y,z);nn.setXYZ(v,Math.sin(A)*(s.n>2?.4:1),0,Math.cos(A));uv.setXY(v,(X+i/GX*Wpx)/atlas.width,1-(cy+q/GY*CH)/atlas.height);j.setX(v,a.slot)}
      n++}
    for(const k in labGeo.attributes)labGeo.attributes[k].needsUpdate=true;labGeo.setDrawRange(0,n*GX*GY*6);paper.needsUpdate=true};

  // ---------- what stands on the counter ----------
  const BIG=6.0,SWEET=.65,LARGE={0:1.8,2:1.12,4:1.08,6:.95},EDGE={0:.56,1:.40,2:.68,3:.42,4:.42,5:.40,6:.42};   // size of the largest jar, and of an ordinary sweet
  const month=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
  const COL=P.key==='week'?{k:d=>d,l:'Days',n:d=>T.date(d,{weekday:'long',month:undefined,day:undefined}),t:d=>T.date(d,{weekday:'long'})}:P.key==='month'?{k:T.monday,l:'Weeks',n:d=>`${T.date(Math.max(d,P.from))} to ${T.date(Math.min(d+6,P.last),{month:month(Math.max(d,P.from))===month(Math.min(d+6,P.last))?undefined:'short'})}`,t:d=>`${T.date(Math.max(d,P.from))} to ${T.date(Math.min(d+6,P.last))}`}:{k:month,l:'Months',n:d=>T.date(d,{month:'long',day:undefined}),t:d=>T.date(d,{month:'long',day:undefined})};
  const style=(s,small,i=99)=>{const c=T.color(P,s),r=P.rank.get(s);return c!==T.other?[RANKED[r],TINT[c]]:small?i<14?[i%4===3?TOFFEE:MINT,MIXED[r%MIXED.length][1]]:MIXED[r%MIXED.length]:QUIET[(r-6)%QUIET.length]};
  const sizeRank=()=>[...P.sessions].sort((a,b)=>val(b)-val(a));
  const shape=()=>{const w=el.clientWidth||1280,h=el.clientHeight||760;return w/h<.72?'tall':w/h<1.15?'mid':'wide'};
  let jars=[],old=[],half=0,since=99,items=[],form_=shape(),now=P,order=sizeRank();
  const pickShape=[0,2,1,0,3,2,1,4,4,3,0,1,2];
  const contents=()=>{
    const list=[],top=order[0]?val(order[0]):1;
    if(mode==='session'){const cap=form_==='wide'?9:8,own=P.sessions.length<=9?order:order.filter((s,i)=>i<cap&&val(s)>P[by==='cost'?'cost':'tokens']*.0125),rest=order.slice(own.length);
      own.forEach((s,i)=>{const [k,c]=style(s.k,false);list.push({kind:'own',s:s.k,k:s.k,t:s.t,c:s.c,sweet:k,tint:c,name:T.name(s.k),si:pickShape[i%13]})});
      if(rest.length)list.push({kind:'mix',k:'mix',t:rest.reduce((a,s)=>a+s.t,0),c:rest.reduce((a,s)=>a+s.c,0),rest,name:`${rest.length} small sessions`,si:3});
    }else{const m=new Map();for(const r of P.rows){const k=COL.k(r.d),g=m.get(k)||m.set(k,{kind:'time',k,t:0,c:0,rows:[]}).get(k);g.t+=r.t;g.c+=r.c;g.rows.push(r)}
      for(const g of [...m.values()].sort((a,b)=>a.k-b.k))list.push({...g,name:COL.n(g.k),si:0})}
    const max=Math.max(...list.map(val));for(const a of list){a.v=val(a);a.size=BIG*Math.cbrt(a.v/max);a.R=parts[a.si].wide*a.size;a.H=parts[a.si].top*a.size;a.part=a.grow=1;a.shake=a.lid=a.open=0}
    return list};
  // Largest at the back, smaller ones in front, in one, two or three rows. When the row in front would hide too much, the row behind stands on a step.
  const arrange=list=>{const gap=.28,rnd=lucky(11),tan=form_==='wide'?.16:.22,sum=l=>l.reduce((a,j)=>a+j.R*2+gap,0),n=list.length,time=mode==='time';
    const l=time?list:[...list].sort((a,b)=>b.v-a.v);let rows=[l];
    if(time){if(form_!=='wide'&&n>3)rows=[l.slice(0,n>>1),l.slice(n>>1)]}
    else if(n>2){const widest=r=>Math.max(...r.map(sum));let k=1;while(k<n-1&&l[k].size>BIG*.36&&widest([l.slice(0,k+1),l.slice(k+1)])<widest([l.slice(0,k),l.slice(k)]))k++;rows=[l.slice(0,k),l.slice(k)];
      if(form_==='tall'&&sum(l)>sum([l[0]])*4)for(let a=1;a<n-1;a++)for(let b=a+1;b<n;b++){const r=[l.slice(0,a),l.slice(a,b),l.slice(b)];if(widest(r)<widest(rows)*.93)rows=r}}
    const last=rows.length-1,Y=rows.map(()=>0),E=[];let e=0;
    for(let i=last-1;i>=0;i--){const f=rows[i+1],tall=Math.max(...f.map(a=>a.H));Y[i]=Y[i+1]+(time?tall*.72:sum(f)>BIG*2.15&&rows[i].length>1||last>1?tall*(form_==='wide'?.42:.56):0)}
    rows.forEach((r,i)=>{const m=Math.max(...r.map(a=>a.R));e+=(i?m*2+.2:m)+.3;E.push(e)});
    rows.forEach((r,i)=>{for(const a of r){a.row=i;a.y=Y[i];a.z=i?E[i-1]+a.R+.2:0;a.lo=i?E[i-1]:-99;a.edge=i<last&&Y[i]>Y[i+1]?E[i]:99;a.drop=i<last?Y[i]-Y[i+1]:0;a.next=i+1<last&&Y[i+1]>Y[i+2]?E[i+1]:99}});
    stairs.forEach((s,k)=>{const i=last-1-k;s.y=i>=0&&Y[i]>Y[i+1]?Y[i]:0;s.z=s.y?E[i]:0});
    const line=(r,air)=>{let x=-(sum(r)+air*r.length)/2;for(const a of r){a.x=x+(gap+air)/2+a.R;x+=a.R*2+gap+air}};
    if(time||n<3){for(const r of rows)line(r,0);return}
    // Try many orders and spacings and keep the one that hides the least of the jars behind.
    const need=Math.max(...rows.map(sum),rows[0].length===1?l[0].H*{wide:1.75,mid:1.3,tall:0}[form_]:0);let best=null;
    for(let q=0;q<700;q++){const W_=need*(1+.16*rnd());let cost=(W_/need-1)*.8;
      const R=rows.map((r,i)=>{const o=[];if(!i)r.forEach((a,j)=>rnd()<.5?o.push(a):o.unshift(a));else{o.push(...r);for(let i=o.length-1;i>0;i--){const q=rnd()*(i+1)|0;[o[i],o[q]]=[o[q],o[i]]}}line(o,(W_-sum(o))/o.length*(i?.6+.4*rnd():rnd()));return o});
      for(let i=1;i<=last;i++){if(!a_step(Y,i))for(const a of R[i]){a.z=0;for(const o of R[i-1]){const d=a.x-o.x,m=a.R+o.R+.2;if(Math.abs(d)<m)a.z=Math.max(a.z,o.z+Math.sqrt(m*m-d*d))}}
        for(const o of R[i-1]){let hid=0;for(const a of R[i]){const w=Math.min(o.x+o.R,a.x+a.R)-Math.max(o.x-o.R,a.x-a.R),h=a.H-o.drop-(a.z-o.z)*tan;if(w>0&&h>0)hid+=w*h/(o.R*2*o.H)}cost+=hid*hid*(o===l[0]?1.6:1)*3;if(l.indexOf(o)<4&&!room(o,R[i]))cost+=o===l[0]?3:.6}}
      cost+=Math.abs(l[0].x)*.02+(l[0].x<0?.12:0);if(!best||cost<best.cost)best={cost,at:l.map(a=>[a.x,a.z])}}
    l.forEach((a,i)=>{[a.x,a.z]=best.at[i]});
  };
  // Where the label of a jar can sit without being hidden: null when there is no room.
  const room=(a,front)=>{const s=shapes[a.si],w=Math.min(s.R*1.5,1.05)*(a.kind==='mix'?.74:1),h=Math.min(w*.60,(s.y1-s.y0)*.42);let low=s.y0+.06;
    for(const o of front)if(o!==a&&o.z>a.z+.5&&Math.abs(o.x-a.x)<o.R+w*a.size*.40)low=Math.max(low,(o.H*1.04-a.y+o.y-(o.z-a.z)*(form_==='wide'?.13:.19))/a.size+.05);
    const y=Math.max(mix(s.y0,s.y1,.44),low+h/2);return y+h/2<s.y1-.04?{w,h,y,low}:null};
  const a_step=(Y,i)=>Y[i-1]>Y[i];
  const cut=(k,d)=>(d<.42?LITE:d>1.1?ROUND:{})[k]||k;   // which mesh draws a sweet of this size
  const fill=(from,day=P.last)=>{   // put every sweet where it belongs; from: where sweets of the same session were a moment ago
    for(const m of meshes){m.c=0;m.guests=0}items=[];let id=0;const used=new Map();
    for(const a of jars){const s=shapes[a.si],sc=a.size;a.items=[];
      const put=(q,k,c,ses,d)=>{const m=meshes[q.m??cut(k,d*sc)];if(m.c>=m.n)return;const i=m.c++,col=T.lin(c),A=m.a;id++;A.iA.setXYZW(i,q.x,q.y,q.z,d);A.iQ.setXYZW(i,...q.q);A.iC.setXYZW(i,col.r,col.g,col.b,a.slot);
        let dl=a.t0+.22+q.h*.62+((id*.618)%1)*.12,fx=0,fy=30,fz=0,fd=d*sc;
        if(from){const src=from.get(ses)||from.get('any');if(src){const u=used.get(ses)||0;used.set(ses,u+1);const o=src[(u*7)%src.length];fx=o[0];fy=o[1];fz=o[2];fd=o[3];dl=.12+q.h*.55+((id*.618)%1)*.18}}
        A.iF.setXYZW(i,fx,fy,fz,fd);A.iG.setXYZW(i,dl,id,q.h,d*sc);A.iS.setXY(i,s.R,s.y1);const it={id,m,i,v:q.v,now:d,nx:q.x,ny:q.y,nz:q.z,s:ses,x:q.x,y:q.y,z:q.z,d,c,k,h:q.h,jar:a};a.items.push(it);items.push(it)};
      const row=a.slot*32*4,D=bands.image.data,paint=(i,c,f=1)=>{const q=T.lin(c);D[row+i*4]=q.r*255*f;D[row+i*4+1]=q.g*255*f;D[row+i*4+2]=q.b*255*f;D[row+i*4+3]=255};
      const d=Math.min(SWEET*(jars.length>9?1.16:1)*(a.kind==='own'?LARGE[a.sweet]||1:1)/sc,s.R*.44);
      if(a.kind==='own'){for(const q of pack(a.si,d,EDGE[a.sweet]))put(q,a.sweet,a.tint,a.s,q.d);for(let i=0;i<32;i++)paint(i,a.tint)}
      else if(a.kind==='mix'){const l=a.rest.filter(x=>val(x)>0),like=l.map((x,i)=>{const [k,c]=style(x.k,true,i),v=val(x)/a.v*FILL,m=cut(k,Math.cbrt(v/bulk[k])*sc);return {k,c,m,d:Math.max(TINY,Math.cbrt(v/bulk[m]))}}),p=mixPack(a.si,like.map(x=>x.d));p.forEach((q,i)=>{const {k,c,m}=like[i];q.v=val(l[i]);q.m=m;put(q,k,c,l[i].k,q.d)});
        for(let i=0;i<32;i++){const y=i/32*1.7,b=[0,0,0,0];p.forEach((q,n)=>{const w=Math.max(0,q.d*.7-Math.abs(q.y-y));if(w){const c=T.lin(style(l[n].k,true)[1]);b[0]+=c.r*w;b[1]+=c.g*w;b[2]+=c.b*w;b[3]+=w}});const c=b[3]?new THREE.Color(b[0]/b[3],b[1]/b[3],b[2]/b[3]):T.lin('#c98a5a');D[row+i*4]=c.r*255;D[row+i*4+1]=c.g*255;D[row+i*4+2]=c.b*255;D[row+i*4+3]=255}}
      else{const lay=layers(a,day),at=h=>lay.find(x=>h<=x.to)||lay[lay.length-1];let n=0;for(const q of pack(a.si,d,.54)){const g=at(q.h);if(g.s===null){const [k,c]=MIXED[n++%MIXED.length];put(q,k,c,'mix',q.d)}else{const [k,c]=style(g.s,false);put(q,k,c,g.s,q.d)}}
        for(let i=0;i<32;i++){const g=at(s.part(i/32*1.7));paint(i,g.s===null?'#c98a5a':style(g.s,false)[1])}}}
    for(const h of hops)h.it=null;for(const m of meshes)m.done(m.c);bands.needsUpdate=true;
    for(const p of parts)p.c=0;let n=0;for(const a of [...old,...jars]){const p=parts[a.si];for(const q of [p.glass,p.core,p.lid])q.a.j.setX(p.c,a.slot);p.core.a.fat.setX(p.c-0,Math.min(SWEET/a.size,shapes[a.si].R*.42)*.78);p.c++;for(const y of a.drop>0?[0,a.drop]:[0]){pools.a.j.setX(n,a.slot);pools.a.drop.setX(n,y);pools.a.clip.setXY(n,y?a.edge:-99,y?a.next:a.edge);pools.a.dim.setXY(n++,shapes[a.si].R,shapes[a.si].y1)}}
    for(const p of parts)for(const q of [p.glass,p.core,p.lid])q.done(p.c);pools.done(n)};
  // What a month is made of, from the floor up, by share of the jar.
  const layers=(a,day)=>{const m=new Map();let all=0;for(const r of a.rows)if(r.d<=day){m.set(r.s,(m.get(r.s)||0)+val(r));all+=val(r)}if(!all)return [{s:null,to:1}];const big=new Set(order.slice(0,P.sessions.length<=9?9:12).map(s=>s.k)),l=[...m].filter(([s])=>big.has(s)).sort((x,y)=>y[1]-x[1]);let t=0;const o=l.map(([s,v])=>({s,to:t+=v/all}));if(t<.9999)o.push({s:null,to:1});return o};

  const build=(how)=>{for(const q of stairs){q.was=q.now;q.wz=q.front.position.z}   // how: 'arrive', 'pour' or 'still'
    const pour=how==='pour',from=pour?new Map():null;if(pour)for(const it of items){const a=it.jar,k=it.s,w=[a.x+it.x*a.size,a.y+it.y*a.size,a.z+it.z*a.size,it.d*a.size];(from.get(k)||from.set(k,[]).get(k)).push(w);if(!order.slice(0,12).some(s=>s.k===k))(from.get('mix')||from.set('mix',[]).get('mix')).push(w);(from.get('any')||from.set('any',[]).get('any')).push(w)}
    if(pour&&mode==='session'&&from.get('mix'))for(const s of P.sessions)if(!from.has(s.k))from.set(s.k,from.get('mix'));
    order=sizeRank();form_=shape();old=pour?jars:[];if(pour)half=1-half;
    const list=contents();arrange(list);const by_=[...list].sort((a,b)=>b.v-a.v);by_.forEach((a,i)=>{a.t0=how==='arrive'?i*.055:0;a.slot=0});list.forEach((a,i)=>a.slot=half*HALF+i);jars=list;
    const nl=Math.min(form_==='wide'?7:form_==='mid'?5:4,by_.length);by_.forEach((a,i)=>{a.label=i<nl?room(a,jars):null});
    solve();const px=Hh/(2*Math.tan(.17453)*rest.d);
    for(const a of jars)if(a.label){const w=a.label.w*a.size*px;a.label.px=w;if(w<(W<=760?62:70))a.label=null;else if(w<125){const s=shapes[a.si],h=Math.max(a.label.h,Math.min(a.label.w*.86,(s.y1-s.y0)*.6,s.y1-.05-a.label.low));a.label.y=clamp(a.label.y,a.label.low+h/2,s.y1-h/2-.05);a.label.h=h}}
    amounts=true;dress(jars);if(pour)go(rest);if(!pour||T.reduced)U.AR.value.copy(frameTo);
    for(let i=0;i<NJ;i++){J[i].set(0,-50,0,0);K[i].set(0,0,0,0);L[i].set(0,0,0,0)}
    U.high.value=Math.max(...jars.map(a=>a.H+a.y))+2.4;fill(from);U.uFly.value=pour?1:0;since=how==='still'||T.reduced?99:0};

  // ---------- interface ----------
  const toEnd=()=>{if(ui.playing)ui.run(false);if(ui.until!==P.last)ui.to(P.last)};
  const ui=T.calm(el,P,{say:b=>b==='cost'?`Bigger jars cost more. ${T.press} one.`:`Bigger jars hold more tokens. ${T.press} one.`,pairs:[['Jars',[['session','Sessions'],['time',COL.l]],'session',k=>{T.close();toEnd();mode=k;build('pour')}]],
    change(k){T.close();toEnd();by=k;build('pour')},show:(d,Q)=>showDay(d,Q),day(){const d=(by==='cost'?T.stats(P).bigDayCost:T.stats(P).bigDay),i=()=>jars.findIndex(a=>a.k===COL.k(d.k));T.close();turn('time');pick(i());if(P.key!=='week'){T.card({title:T.date(d.k,{weekday:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`,items:T.sessionItems(d),close:leave});el.classList.add('picked')}},session(){T.close();turn('session');pick(0)}});
  const turn=m=>{if(mode===m)return;mode=m;ui.set[0](m);build('still')};;
  // ---------- camera ----------
  const frameTo=new THREE.Vector4();
  const rest={x:0,y:4,z:0,d:46,ox:0,oy:0,yaw:0,pitch:.17},eye={...rest};const view={...rest};let W=el.clientWidth||1280,Hh=el.clientHeight||760,amounts=true;
  const aim=c=>{const k=Math.cos(c.pitch);cam.position.set(c.x+Math.sin(c.yaw)*k*c.d,c.y+Math.sin(c.pitch)*c.d,c.z+Math.cos(c.yaw)*k*c.d);cam.lookAt(c.x,c.y,c.z);cam.setViewOffset(W,Hh,c.ox,c.oy,W,Hh);cam.updateMatrixWorld()};
  const pv=V();
  const solve=()=>{const q=el.getBoundingClientRect(),hd=ui.head.getBoundingClientRect(),tl=ui.tools.getBoundingClientRect();if(!q.width)return;W=q.width;Hh=q.height;const phone=W<=760;
    const words={r:hd.right-q.left+14,b:hd.bottom-q.top+12},bot=tl.top-q.top-(phone?8:14),topY=phone?words.b:64,mx=phone?6:26;
    Object.assign(rest,{x:0,y:3.4,z:0,yaw:0,pitch:form_==='tall'?.24:form_==='mid'?.2:.165});cam.fov=20;cam.aspect=W/Hh;cam.updateProjectionMatrix();
    const boxes=d=>{Object.assign(rest,{d,ox:0,oy:0});aim(rest);return jars.map(a=>{let l=1e9,r=-1e9,t=1e9,b=-1e9;for(const [x,y,z] of [[-a.R,.3,0],[a.R,.3,0],[-a.R,a.H*.86,0],[a.R,a.H*.86,0],[0,0,a.R],[0,a.H,0]]){pv.set(a.x+x,a.y+y,a.z+z).project(cam);const X=(pv.x*.5+.5)*W,Y=(.5-pv.y*.5)*Hh;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);b=Math.max(b,Y)}return {l,r,t,b}})};
    const place=d=>{const B=boxes(d),lo=Math.max(...B.map(b=>b.b)),dy=bot-lo,l=Math.min(...B.map(b=>b.l)),r=Math.max(...B.map(b=>b.r)),t=Math.min(...B.map(b=>b.t))+dy;if(t<topY||r-l>W-mx*2)return null;
      const a=mx-l,b=W-mx-r;for(let i=0;i<=30;i++){const dx=mix(mix(a,b,.5)+(phone?0:W*.03),b,i/30);if(dx>b)continue;if(phone||B.every(x=>x.l+dx>words.r||x.t+dy>words.b))return [dx,dy]}return null};
    let a=16,b=160;for(let i=0;i<14;i++){const m=(a+b)/2;place(m)?b=m:a=m}const p=place(b)||[0,0];rest.d=b;rest.ox=-p[0];rest.oy=-p[1];
    // The window stands behind the giant and is as wide as the row needs.
    aim(rest);const h=jars.reduce((x,y)=>y.v>x.v?y:x),l=Math.min(...jars.map(a=>a.x-a.R)),r=Math.max(...jars.map(a=>a.x+a.R));let aw=clamp((r-l)*.40,6.6,11.5),ax=clamp(h.x,l+aw*.8,r-aw*.8)||h.x;
    const wall=(X,Y)=>{pv.set(X/W*2-1,1-Y/Hh*2,.5).unproject(cam).sub(cam.position);const k=(ZW-cam.position.z)/pv.z;return [cam.position.x+pv.x*k,cam.position.y+pv.y*k]},top=wall(W/2,phone?words.b+18:62)[1]-.7;
    if(phone){const m=wall(W/2,Hh*.6)[0],w=(wall(W,Hh*.6)[0]-m)*.86;ax=m;aw=Math.min(w,11.5)}else{const left=wall(words.r+10,words.b)[0]+.75;if(ax-aw<left){const over=left-ax+aw;ax+=over*.5;aw-=over*.5}}
    const rise=Math.min(aw,Math.max(5.2,top*.5));frameTo.set(ax,aw,Math.min(top-rise,Math.max(3.4,h.H*.8)),rise);
    };
  // Moves between views in .9 s, on a slight arc.
  const goal={...rest},was={...rest},spin={yaw:0,pitch:0,vy:0,vp:0,zoom:1,z:1};let tw=1,sway=0;
  const go=c=>{Object.assign(was,eye);Object.assign(goal,c);tw=T.reduced?1:0};
  const free=()=>{const q=el.getBoundingClientRect(),phone=W<=760;return phone?{l:10,r:W-10,t:104,b:Hh*(1-.46)-26}:{l:30,r:W-Math.max(16,W*.02)-410,t:74,b:Hh-84}};
  // Looks at a ball of a given size from close by, in the space the card leaves free.
  const focus=(x,y,z,high,wide)=>{const f=free(),px=Math.min((f.b-f.t)/high,(f.r-f.l)/wide),d=Math.max(5,Hh/(2*Math.tan(.17453)*px));go({x,y,z,d,yaw:clamp((x-frameTo.x)*.012,-.14,.14),pitch:.12,ox:W/2-(f.l+f.r)/2,oy:Hh/2-(f.t+f.b)/2});spin.zoom=1};

  // ---------- touching things ----------
  const tip=T.el('div','tip',null,el);tip.hidden=true;let sel=null,hover=null,jump=null;const hops=[{it:null,k:0,out:false},{it:null,k:0,out:false}];
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2(),q3=V();
  const at=(cx,cy)=>{const b=S.canvas.getBoundingClientRect();v2.set((cx-b.left)/b.width*2-1,1-(cy-b.top)/b.height*2);ray.setFromCamera(v2,cam);const o=ray.ray.origin,D=ray.ray.direction;let best=null;
    for(const a of jars){const z=J[a.slot].w;if(z<.01)continue;const s=shapes[a.si],nx=o.x-a.x,nz=o.z-a.z,l=Math.hypot(nx,nz),k=-(nx*nx+nz*nz)/(D.x*nx+D.z*nz);if(!(k>0)||best&&k>best.k)continue;
      const side=((o.x+D.x*k-a.x)*nz-(o.z+D.z*k-a.z)*nx)/l/z,h=(o.y+D.y*k-a.y)/z,wide=h<0?-1:h>s.y1?h<parts[a.si].top?s.neck*1.15:-1:h<s.y0?s.R*.6:s.at(h);
      if(Math.abs(side)<wide+.05+3*l/Hh/z*.35)best={k,a,side,h}}
    if(!best)return null;const a=best.a;if(a.kind!=='mix')return {a};
    if(a.label&&Math.abs(best.side)<a.label.w/2&&Math.abs(best.h-a.label.y)<a.label.h/2)return {a};
    const z=J[a.slot].w;let hit=null,near=null;for(const it of a.items){if(!it.now)continue;q3.set(a.x+it.nx*z,a.y+it.ny*z,a.z+it.nz*z);const t=q3.sub(o).dot(D),d2=q3.lengthSq()-t*t,rr=it.now*z/2;if(d2<rr*rr&&(!hit||t<hit.t))hit={it,t};const gap=Math.sqrt(Math.max(0,d2))-rr;if(!near||gap<near.gap)near={it,gap}}
    return {a,it:(hit||near)?.it}};
  const sessionOf=k=>P.sessions.find(s=>s.k===k),list=()=>mode==='session'?order:jars;
  const say=h=>{if(!h)return;const now=ui.now;tip.replaceChildren();const b=T.el('b','','',tip),both=(t,c)=>`${T.tok(t)}, ${T.usd(c)}`,sums=f=>now.rows.reduce((a,r)=>f(r)?[a[0]+r.t,a[1]+r.c]:a,[0,0]);
    if(h.it||h.a.kind==='own'){const k=h.it?h.it.s:h.a.s;const full=T.full(k),v=both(...sums(r=>r.s===k));if(!h.it&&h.a.label&&h.a.name===full&&now===P)b.textContent=v;else{b.textContent=full;tip.append(T.el('br'),v)}}
    else if(h.a.kind==='mix'){const m=new Set(h.a.rest.map(s=>s.k));b.textContent=`${h.a.rest.length} small sessions`;tip.append(T.el('br'),both(...sums(r=>m.has(r.s))))}
    else{const f=r=>COL.k(r.d)===h.a.k,n=new Set(now.rows.filter(f).map(r=>r.s)).size;b.textContent=COL.t(h.a.k);tip.append(T.el('br'),`${both(...sums(f))}, ${n} session${n===1?'':'s'}`)}};
  const shake=a=>{if(!T.reduced)a.shake=1};
  const letGo=()=>{for(const h of hops)if(h.out)h.out=false};
  // The sweet that comes out is drawn by its roundest shape; its place in the jar stays empty meanwhile.
  const guest=(it,on)=>{if(!!it.out===on)return;it.out=on;const m=it.m,g=meshes[ROUND[it.k]];if(!g||g===m)return;if(on){const n=g.c+(g.guests=(g.guests||0)+1)-1;for(const k in g.a)for(let q=0;q<4;q++)if(q<g.a[k].itemSize)g.a[k].array[n*g.a[k].itemSize+q]=m.a[k].array[it.i*g.a[k].itemSize+q];g.done(n+1)}else if(!hops.some(h=>h.it&&h.it!==it&&h.it.out&&ROUND[h.it.k]===ROUND[it.k])){g.guests=0;g.done(g.c)}
    m.a.iA.setW(it.i,on?0:it.d);m.a.iA.needsUpdate=true};
  const hold=it=>{letGo();let h=hops.find(h=>h.it===it)||hops.find(h=>!h.it)||hops[0];if(h.it!==it){if(h.it)guest(h.it,false);h.it=it;h.k=0;guest(it,true)}h.out=true;return h};
  const spot=(it)=>{const a=it.jar,r=it.d*a.size/2;return [a.x+a.R*.12,a.y+a.H*.60,a.z+a.R+1.1+r*1.4]};
  const leave=()=>{sel=null;el.classList.remove('picked');letGo();for(const a of jars)a.open=0;spin.zoom=1;go(rest)};
  const steps=i=>({prev:i>0?()=>pick(i-1):null,next:i<list().length-1?()=>pick(i+1):null,close:leave});
  const look=a=>focus(a.x,a.y+a.H*.60,a.z,a.H*1.3,a.R*2.25);
  const settle=()=>{since=99;if(ui.playing)ui.run(false);if(ui.until!==P.last)ui.to(P.last);tip.hidden=true};
  const place=()=>{const g=list()[sel],a=mode==='time'?g:jars.find(a=>a.s===g.k);if(a){look(a);return}const m=jars.find(a=>a.kind==='mix'),it=m.items.find(x=>x.s===g.k);if(!it){look(m);return}const p=spot(it),d=it.d*m.size;focus(p[0],p[1],p[2],Math.max(1.9,d*3.6),Math.max(2.2,d*3.2))};
  const pick=i=>{settle();const g=list()[i];if(!g)return;sel=i;el.classList.add('picked');for(const a of jars)a.open=0;place();
    if(mode==='time'){g.open=1;shake(g);letGo();hopUp(g);T.card({title:COL.t(g.k),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:T.sessionItems(g),...steps(i)});return}
    const own=jars.find(a=>a.s===g.k),mixed=jars.find(a=>a.kind==='mix');
    if(own){own.open=1;shake(own);letGo();hopUp(own)}
    else{const it=mixed.items.find(x=>x.s===g.k);mixed.open=1;if(it)hold(it)}
    T.card({title:T.full(g.k),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:g.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),...steps(i)})};
  // One sweet from the top jumps out and falls back in.
  const hopUp=a=>{if(T.reduced)return;const it=a.items.reduce((b,x)=>x.h+x.z*.2>b.h+b.z*.2?x:b,a.items[0]);if(it)jump={it,k:0}};
  const pickMix=a=>{settle();sel=null;el.classList.add('picked');letGo();for(const b of jars)b.open=0;a.open=1;shake(a);look(a);T.card({title:`${a.rest.length} small sessions`,sub:`${T.tok(a.t)} tokens, ${T.usd(a.c)} at API prices`,items:T.sessionItems({rows:a.rest.flatMap(s=>s.rows)}),close:leave})};
  const press=h=>{if(!h){if(el.classList.contains('picked'))T.close();return}if(mode==='session'&&h.a.kind==='mix'&&!h.it){pickMix(h.a);return}const k=h.it?h.it.s:h.a.s;pick(mode==='time'?jars.indexOf(h.a):order.findIndex(s=>s.k===k))};
  let drag=null;const pts=new Map(),cv=S.canvas;cv.style.touchAction='none';
  cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);try{cv.setPointerCapture(e.pointerId)}catch(_){}since=99;drag={x:e.clientX,y:e.clientY,yaw:spin.yaw,pitch:spin.pitch,moved:0,zoom:spin.zoom,span:0};spin.vy=spin.vp=0});
  cv.addEventListener('pointermove',e=>{if(drag&&pts.has(e.pointerId)){const last=pts.get(e.pointerId);pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||s;spin.zoom=clamp(drag.zoom*drag.span/Math.max(1,s),.4,1.15);drag.moved=99;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));if(drag.moved<5)return;const soft_=(x,l)=>Math.abs(x)<l?x:Math.sign(x)*(l+(1-Math.exp(-(Math.abs(x)-l)*3))*.14);spin.yaw=soft_(drag.yaw-dx*.0032,.42);spin.pitch=clamp(drag.pitch+dy*.0026,-.10,.34);spin.vy=mix(spin.vy,-(e.clientX-last.clientX)*.0032*60,.4);spin.vp=0;tip.hidden=true;hover=null;cv.style.cursor='grabbing';return}
    if(e.pointerType==='touch')return;const h=at(e.clientX,e.clientY),same=h&&hover&&h.a===hover.a&&h.it===hover.it;if(h&&(!hover||hover.a!==h.a))shake(h.a);if(!h)tip.hidden=true;else if(!same)say(h);hover=h;cv.style.cursor=h?'pointer':'grab';
    if(h){tip.hidden=false;tip.style.transform=`translate(${clamp(e.clientX+14,8,el.clientWidth-tip.offsetWidth-8)}px,${Math.max(66,e.clientY-tip.offsetHeight-10)}px)`}});
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<6&&e.type==='pointerup')press(at(e.clientX,e.clientY));if(!pts.size){drag=null;cv.style.cursor=''}};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{tip.hidden=true;hover=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();spin.zoom=clamp(spin.zoom*Math.exp(e.deltaY*.0009),.4,1.15)},{passive:false});

  // ---------- the picture up to a day ----------
  const showDay=(d,Q)=>{since=99;for(const h of hops)if(h.it){const it=h.it;h.it=null;h.out=false;guest(it,false)}const by_=new Map(),v=r=>by==='cost'?r.c:r.t,key=mode==='time'?r=>COL.k(r.d):r=>r.s;for(const r of Q.rows)by_.set(key(r),(by_.get(key(r))||0)+v(r));
    for(const a of jars){const n=a.kind==='mix'?a.rest.reduce((t,s)=>t+(by_.get(s.k)||0),0):by_.get(a.k)||0,g=Math.cbrt(n/a.v);a.part=n>=a.v*(1-1e-9)?1:g;
      if(a.kind==='mix')for(const it of a.items){const s=shapes[a.si],m=it.m.a.iA,t=by_.get(it.s)||0,w=a.part?it.d*Math.cbrt(t/it.v)/a.part:0,r=w/2;let y=it.y,R=1;if(a.part<1&&w){y=clamp(it.y,s.y0+r*.9,Math.max(s.y0+r*.9,s.y1-r*.8));R=Math.min(1,Math.max(0,s.at(y)-r)/Math.max(1e-4,Math.hypot(it.x,it.z)))}
        it.nx=it.x*R;it.ny=y;it.nz=it.z*R;it.now=w;m.setXYZW(it.i,it.nx,y,it.nz,w);m.needsUpdate=true}}
    if(mode==='time')fill(null,d);const whole=d>=P.last;if(whole!==amounts){amounts=whole;dress(jars,whole)}};
  build(opened&&opened.key===P.key&&opened.hide!==T.hide?'still':'arrive');opened={key:P.key,hide:T.hide};
  Object.assign(eye,rest);Object.assign(goal,rest);
  const pop=x=>x<=0?0:x>=.6?1:1+Math.exp(-x*8)*Math.sin(x*16-1.5707);
  const e3=u=>u<.5?4*u*u*u:1-(2-2*u)**3/2,qa=new THREE.Quaternion(),qb=new THREE.Euler();
  // Where a sweet is on its way out of the jar: up through the neck, over the rim and down to its place.
  const fly=(o,a,it,u,p2)=>{const z=a.size,m=1-u,x0=a.x+it.nx*z,y0=a.y+it.ny*z,z0=a.z+it.nz*z,top=a.y+a.H*1.25;o.set(m*m*m*x0+3*m*m*u*a.x+3*m*u*u*mix(a.x,p2[0],.8)+u*u*u*p2[0],m*m*m*y0+3*m*m*u*top*1.05+3*m*u*u*top+u*u*u*p2[1],m*m*m*z0+3*m*m*u*a.z+3*m*u*u*p2[2]+u*u*u*p2[2])};
  return {probe:()=>({by,labels:jars.filter(a=>a.label).map(a=>{const c=[[-.5,-.5],[.5,.5]].map(([i,j])=>{q3.set(a.x+i*a.label.w*a.size*.95,a.y+(a.label.y+j*a.label.h)*a.size,a.z+a.R*.9).project(cam);return [(q3.x*.5+.5)*W,(.5-q3.y*.5)*Hh]});return {n:a.name,l:c[0][0],b:c[0][1],r:c[1][0],t:c[1][1]}}),mode,sel,eye:{...eye},spin:{...spin},steps:stairs.map(q=>[q.now,q.z]),jars:jars.map(a=>({k:a.k,kind:a.kind,v:a.v,size:J[a.slot].w,full:a.size,x:a.x,y:a.y,z:a.z,R:a.R,H:a.H,si:a.si,label:!!a.label,items:a.items.length,part:a.part})),sweets:jars.filter(a=>a.kind==='mix').flatMap(a=>a.items.map(it=>{const z=J[a.slot].w,s=shapes[a.si];return {s:it.s,v:it.v,d:it.d,volume:(it.now*z)**3*bulk[meshes.indexOf(it.m)],out:Math.hypot(it.nx,it.nz)+it.now*.4-s.at(it.ny)*1.0}}))}),at,volumes:shapes.map((s,i)=>volume(insides[i])),
    size(w,h){S.size(w,h);W=w;Hh=h;if(shape()!==form_){T.close();build('still')}else solve();if(sel!==null)place();else if(!el.classList.contains('picked'))go(rest);tw=1},
    key(e,down){if(!down)return;if(since<4&&!['Shift','Meta','Control','Alt','Tab'].includes(e.key))since=99;if(ui.key(e))return;const s={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(s){e.preventDefault();pick(sel===null?0:clamp(sel+s,0,list().length-1))}},
    frame(dt){ui.frame(dt);since+=dt;U.uT.value=since>4?99:since;if(!T.reduced)U.time.value+=dt;
      const pour=U.uFly.value>.5,s=since,k9=T.reduced?1:1-Math.exp(-dt*9),tm=U.time.value;
      U.AR.value.lerp(frameTo,k9*.7);for(const q of stairs){const k=pour?q.y>q.was?smooth(s,0,.42):smooth(s,.62,1.05):1;climb(q,mix(q.was,q.y,k),q.y>0?q.was>0?mix(q.wz,q.z,k):q.z:q.wz)}
      if(old.length){if(s>.85){for(const a of old)J[a.slot].set(0,-50,0,0);old=[]}else for(const a of old){const q=1-smooth(s,.38,.72);J[a.slot].set(a.x,a.y,a.z,a.size*q);L[a.slot].set(smooth(s,0,.22)*.9,smooth(s,0,.22)*.4,1-smooth(s,.05,.4),1-smooth(s,0,.12))}}
      for(const a of jars){const i=a.slot,b=pour?.42:a.t0,busy=s<4,lt=pour?1.66:a.t0+1.46;a.grow=T.reduced||!ui.playing&&a.part===1&&a.grow>.999?a.part:mix(a.grow,a.part,1-Math.exp(-dt*12));
        J[i].set(a.x,a.y,a.z,a.size*a.grow*(busy?pop(s-b):1));
        a.shake*=Math.exp(-dt*(hover&&hover.a===a?1.6:4.5));if(a.shake<.002)a.shake=0;const w=a.shake,fr=1/Math.sqrt(Math.max(.25,a.size/3));
        const land=busy?s-b-.28:9,sq=land>0&&land<1?Math.sin(land*26)*Math.exp(-land*7)*.05:0;K[i].set(Math.sin(tm*34*fr)*.022*w,sq+Math.abs(Math.sin(tm*17*fr))*.014*w,Math.cos(tm*27*fr)*.012*w,w);
        a.lid=mix(a.lid,a.open,T.reduced?1:1-Math.exp(-dt*(a.open?13:7)));a.away=mix(a.away||0,a.kind==='mix'&&hops.some(h=>h.out)?1:0,k9);let lift=a.lid*(.34+a.away*.9)+w*Math.abs(Math.sin(tm*23*fr))*.035,lean=a.lid*.42+w*Math.sin(tm*31*fr)*.02,show=1;
        if(busy){const f=clamp((s-lt)/.26,0,1),q=s-lt-.26;lift+=(1-f*f)*1.6+(q>0?Math.abs(Math.sin(q*13))*Math.exp(-q*9)*.07:0);lean+=(1-f)*.35;show=smooth(s,lt+.05,lt+.3);if(s<lt)lift=60}
        L[i].set(lift,lean,busy?clamp(pour?(s-1.0)/.8:(s-a.t0-.72)/.75,0,1):1,a.grow>.02?show*(1-a.away):0)}
      // Sweets outside their jar
      for(let n=0;n<2;n++){const h=hops[n],o=U.hop.value[n];if(!h.it){U.hopId.value[n*2]=-1;continue}h.k=clamp(h.k+(h.out?dt/.85:-dt/.45)*(T.reduced?99:1),0,1);if(h.k<=0&&!h.out){const it=h.it;h.it=null;guest(it,false);U.hopId.value[n*2]=-1;continue}
        const u=e3(h.k),a=h.it.jar,p=spot(h.it);p[1]+=T.reduced?0:Math.sin(tm*1.6)*.03*h.it.d*a.size;fly(q3,a,h.it,u,p);o.set(q3.x,q3.y,q3.z,1);qa.setFromEuler(qb.set(.25+(1-u)*5,tm*.7+(1-u)*7,.2));U.hopQ.value[n].set(qa.x,qa.y,qa.z,qa.w);U.hopId.value[n*2]=h.it.id}
      U.dim.value=mix(U.dim.value,hops.some(h=>h.out)?1:0,T.reduced?1:1-Math.exp(-dt*6));
      if(jump){jump.k+=dt/1.05;const it=jump.it,a=it.jar,u=jump.k;if(u>=1){jump=null;a.open=0;shake(a);a.shake=.5;U.hopId.value[1]=-1}else{const z=a.size,h=4*u*(1-u);U.hop.value[2].set(a.x+mix(it.nx,-it.nx*.4,u)*z*(1-h*.5),a.y+it.ny*z+h*a.H*.42,a.z+it.nz*z*(1-h*.5),1);qa.setFromEuler(qb.set(u*9,u*7,u*3));U.hopQ.value[2].set(qa.x,qa.y,qa.z,qa.w);U.hopId.value[1]=it.id}}
      // Camera
      if(tw<1)tw=Math.min(1,tw+dt/.9);const u=e3(tw),arc=Math.sin(Math.PI*u);for(const k in goal)eye[k]=k==='d'?Math.exp(mix(Math.log(was.d),Math.log(goal.d),u))*(1+.05*arc):mix(was[k],goal[k],u);
      if(!drag){spin.yaw+=spin.vy*dt;spin.vy*=Math.exp(-dt*3.2);const lim=.42;if(Math.abs(spin.yaw)>lim){spin.yaw=mix(spin.yaw,Math.sign(spin.yaw)*lim,k9);spin.vy*=.8}if(tw<1){spin.yaw*=1-k9;spin.pitch*=1-k9}}
      if(!T.reduced)sway+=dt;spin.z=mix(spin.z,spin.zoom,k9);const c=view;Object.assign(c,eye);c.d*=spin.z;c.yaw+=spin.yaw+Math.sin(sway*.23)*.022*(sel===null?1:.6);c.pitch=clamp(c.pitch+spin.pitch+Math.sin(sway*.17)*.006,.03,.7);
      aim(c);S.r.render(scene,cam)},
    destroy(){ui.destroy();el.classList.remove('candy','picked');for(const x of trash)x.dispose();S.destroy()}};
}});
}
