// Dominoes: one domino is a million tokens, or less in a small period and more in a huge one, and one push fells every one of them.
// After Domino Day, the televised record topples. The run is laid out from the numbers alone: there are no filler pieces.
// Nothing is simulated while you watch. Each domino knows what it knocks over, so a push is one pass through that graph and
// the graphics card works out every pose from the time each piece was hit. Towers are rigid bodies, worked out once at the start.
{
const H=1,W=.5,D=.16,PIT=.5,COL=.56,LANE=18.2;           // a domino is one unit tall, about 5 cm; PIT is the gap from one to the next
const G=204;                                             // gravity, in domino heights
const FPS=24,PI=Math.PI,TAU=PI*2;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};

// ------------------------------------------------------------------ how a domino leans
// While the wave passes, each domino rests its top edge on the back of the next one. That contact gives its angle from the next one's angle.
const lean=(next,p=PIT)=>next+Math.asin(clamp((p*Math.cos(next)-D)/H,-1,1));
const REST=Math.acos(D/PIT);
const PROFILE=(()=>{                                     // angle against time, in half steps of the wave
  const first=u=>lean(0)*(.86*u+.14*u*u),a=[];
  for(let i=0;i<24;i++){const u=i/2,k=Math.floor(u);let t=first(u-k);for(let j=0;j<k;j++)t=lean(t);a.push(Math.min(t,REST))}
  a[23]=REST;return a;
})();

// ------------------------------------------------------------------ the floor plan
// Every piece is written as: where it stands, which way it faces, and what knocks it over.
const plan=(P,aspect,pic)=>{
  let unit=T.unit(P.tokens,P.key==='week'?25e4:P.key==='month'?5e5:1e6,1000);
  {const u=unit;for(let i=0;P.tokens/unit>1e4;i++)unit=u*[2,4,10][i%3]*10**Math.floor(i/3)}unit=Math.round(unit);   // more than ten thousand would take minutes to fall
  const N=Math.max(1,Math.round(P.tokens/unit));
  // Domino i stands for tokens i*unit to (i+1)*unit of the running total, so counts can never drift from the data.
  const rows=[...P.rows].sort((a,b)=>a.d-b.d||b.t-a.t),day=new Int16Array(N),ses=new Int32Array(N),cnt=P.days.map(()=>0);
  {let r=0,cum=rows[0].t,di=new Map(P.days.map((d,i)=>[d.k,i]));
   for(let i=0;i<N;i++){while((i+.5)*unit>cum&&r<rows.length-1)cum+=rows[++r].t;day[i]=di.get(rows[r].d);ses[i]=rows[r].s;cnt[day[i]]++}}
  const X=new Float32Array(N),Y=new Float32Array(N),Z=new Float32Array(N),A=new Float32Array(N),kind=new Uint8Array(N),back=new Uint8Array(N),dens=new Float32Array(N),Q0=new Float32Array(N*4),grp=new Int16Array(N).fill(-1);
  const from=[],to=[],wait=[],secs=[];                   // links, always from a lower number to a higher one
  let n=0,prev=-1,budget=0;const groups=[],pieces=[],R=rng(7);
  const yawQ=(h,i)=>{Q0[i*4+1]=Math.sin(-h/2);Q0[i*4+3]=Math.cos(h/2)};
  const add=(x,z,h,y=0,k=0)=>{const i=n++;X[i]=x;Y[i]=y;Z[i]=z;A[i]=h;kind[i]=k;yawQ(h,i);budget--;return i};
  const link=(a,b,w=1,s=0)=>{if(a<0)return;from.push(a);to.push(b);wait.push(w);secs.push(s)};
  // The walker: a guide line that wanders along a lane, turns at the end, and comes back along the next lane.
  const xe=pickWidth(N,aspect,P.key);
  let cur={x:-xe,z:0,h:0},dir=1,lane=0,guide=[],mean=0,side=1;
  const zc=()=>-lane*LANE;
  const curve=(a,b,k=.42)=>{const L=Math.max(3.4,Math.hypot(b.x-a.x,b.z-a.z)*k),x1=a.x+Math.cos(a.h)*L,z1=a.z+Math.sin(a.h)*L,x2=b.x-Math.cos(b.h)*L,z2=b.z-Math.sin(b.h)*L,o=[],m=Math.ceil(L*40);
    for(let i=1;i<=m;i++){const t=i/m,s=1-t,c0=s*s*s,c1=3*s*s*t,c2=3*s*t*t,c3=t*t*t;o.push([c0*a.x+c1*x1+c2*x2+c3*b.x,c0*a.z+c1*z1+c2*z2+c3*b.z])}return o};
  // Take the next spot half a unit along the guide.
  const pull=()=>{let lx=cur.x,lz=cur.z;while(guide.length){const p=guide[0],d=Math.hypot(p[0]-cur.x,p[1]-cur.z);if(d>=PIT){const k=1;cur={x:cur.x+(p[0]-cur.x)/d*PIT*k,z:cur.z+(p[1]-cur.z)/d*PIT*k,h:Math.atan2(p[1]-cur.z,p[0]-cur.x)};return cur}guide.shift()}return null};
  const uturn=()=>{const z0=zc();lane++;const z1=zc(),r=(z0-z1)/2,ex=dir*Math.max(xe-r*.55,cur.x*dir+3);
    guide.push(...curve(guide.length?{x:guide.at(-1)[0],z:guide.at(-1)[1],h:cur.h}:cur,{x:ex,z:z0,h:dir>0?0:PI}));
    for(let i=1;i<=240;i++){const t=i/240*PI;guide.push([ex+dir*Math.sin(t)*r,z0-r+Math.cos(t)*r])}
    dir=-dir;mean=0;side=-side};
  const wander=()=>{                                      // a river's bend: the heading swings like a sine
    if(cur.x*dir>xe-13){uturn();return}
    let {x,z}=cur;const lam=26,a=1.75;
    for(let i=0;i<60;i++){mean+=.05;const off=zc()+side*3.6-z,rel=a*Math.sin(TAU*mean/lam)*-side+clamp(off*.05,-.3,.3),h=dir>0?rel:PI-rel;x+=Math.cos(h)*.05;z+=Math.sin(h)*.05;guide.push([x,z])}};
  const step=k=>{for(let i=0;i<k;i++){let p=pull();while(!p){wander();p=pull()}const j=add(p.x,p.z,p.h);link(prev,j);prev=j}};
  const drain=()=>{let p,c=0;while(budget>0&&(p=pull())){const j=add(p.x,p.z,p.h);link(prev,j);prev=j;c++}return c};
  let mark=0;                                            // where the current piece's own lead-in began
  const tilt=()=>Math.abs(Math.sin(cur.h))>.3?Math.sign(Math.sin(cur.h)):0;
  const piece=(type,o)=>{const p={type,a:mark,on:n,b:n,day:day[Math.min(mark,N-1)],dir,...o};pieces.push(p);return p};
  const lineUp=k=>{if(k<=0)return;const l=pieces.at(-1);if(l&&l.type==='line'&&l.lane===lane&&n-l.a<150){step(k);l.b=n-1;return}mark=n;const p=piece('line',{lane});step(k);p.b=n-1};
  // Bring the line to the start of a set piece: turn first if there is no room left in this lane.
  // shape(budget) says how long the piece is, where it is entered and how long the lead-in is; it is asked again after a turn.
  const arrive=shape=>{
    if(guide.length)drain();
    const ask=()=>{const x=5*Math.abs(Math.sin(cur.h)),o=shape(budget-x*2.4);o.lead+=x;return o};
    let o=ask();if(cur.x*dir+o.lead+o.L>xe-1){uturn();drain();o=ask()}
    const {v=0,lead}=o;if(budget<=lead*2+4)return null;
    const x0=cur.x+dir*lead;guide=curve(cur,{x:x0,z:zc()+v,h:dir>0?0:PI});drain();mean=0;
    cur={x:cur.x+dir*PIT,z:zc()+v,h:dir>0?0:PI};return {...o,x:cur.x,z:cur.z,h:cur.h}};
  const leave=(x,z,p)=>{cur={x,z,h:dir>0?0:PI};guide=[];mean=0;if(p){p.b=n-1}};
  const quatM=(i,fx,fy,fz,ux,uy,uz)=>{                   // orientation from where its thickness (f) and its length (u) point
    const lx=fy*uz-fz*uy,ly=fz*ux-fx*uz,lz=fx*uy-fy*ux,m=[fx,ux,lx,fy,uy,ly,fz,uz,lz],t=fx+uy+lz;let x,y,z,w;
    if(t>0){const s=.5/Math.sqrt(t+1);w=.25/s;x=(m[7]-m[5])*s;y=(m[2]-m[6])*s;z=(m[3]-m[1])*s}
    else if(fx>uy&&fx>lz){const s=2*Math.sqrt(1+fx-uy-lz);w=(m[7]-m[5])/s;x=.25*s;y=(m[1]+m[3])/s;z=(m[2]+m[6])/s}
    else if(uy>lz){const s=2*Math.sqrt(1+uy-fx-lz);w=(m[2]-m[6])/s;x=(m[1]+m[3])/s;y=.25*s;z=(m[5]+m[7])/s}
    else{const s=2*Math.sqrt(1+lz-fx-uy);w=(m[3]-m[1])/s;x=(m[2]+m[6])/s;y=(m[5]+m[7])/s;z=.25*s}
    Q0.set([x,y,z,w],i*4)};

  // ---------------------------------------------------------------- the set pieces
  const S={};
  // A field: a line runs along one edge and sets off every column in turn, so the fall sweeps across on a slant and turns up a picture.
  S.field=(nb,{text,big}={})=>{
    let s=1;const e=arrive(b=>{s=big?1:tilt()||(pieces.length%2?1:-1);const rm=big?Math.min(32,Math.round(Math.sqrt(b/3.1))):Math.min(26,Math.round(Math.sqrt(b/2.5)));return {rm,v:s*rm*PIT/2,L:b/(rm+1)*COL+2,lead:5+rm*PIT*.35}});if(!e)return;
    const rm=e.rm,hh=rm*PIT/2,c=Math.floor(budget/(rm+1)),r=rm,x0=e.x,z0=zc()+s*hh,p=piece(big?'total':'field',{x:x0+dir*c*COL/2,z:zc(),r:c*COL/2,rz:hh,s});
    const heads=[],f=pic(text,c,r);
    for(let j=0;j<c;j++){const i=add(x0+dir*j*COL,z0,dir>0?-s*PI/4:PI+s*PI/4);link(prev,i,1.1);prev=i;heads.push(i)}
    for(let j=0;j<c;j++){let q=heads[j];const x=x0+dir*j*COL;
      for(let k=0;k<r;k++){const z=z0-s*(k+1)*PIT,i=add(x,z,-s*PI/2);dens[i]=1;link(q,i);q=i;const col=dir>0?j:c-1-j,row=s>0?r-1-k:k;back[i]=f(col,row)?1:0}}
    prev=heads.at(-1);leave(x0+dir*(c-1)*COL,z0,p);
    if(budget>0){guide=curve(cur,{x:cur.x+dir*(6+hh*.5),z:zc(),h:cur.h});drain()}return p};
  // A disc: the line slips in through a gap, and rings burst outward from the middle.
  S.disc=nb=>{
    const size=K=>{let c=K+2;for(let k=1;k<=K;k++)c+=ring(k);return c},ring=k=>{const r=.45+k*PIT;return Math.max(3,Math.floor((TAU-2*Math.asin(Math.min(1,.62/r)))*r/COL))};
    const e=arrive(b=>{let K=2;while(K<15&&size(K+1)<=b-15)K++;return {K,L:2*K*PIT+2,lead:6}});if(!e||size(e.K)>budget)return;const K=e.K;
    const rad=.45+K*PIT,cx=e.x+dir*(rad+.2),cz=zc(),p=piece('disc',{x:cx,z:cz,r:rad,rz:rad});
    guide=[];for(let i=1;i<=400;i++)guide.push([e.x-dir*PIT+(cx-e.x+dir*PIT)*i/400,cz]);cur={...e,x:e.x-dir*PIT};let q;while((q=pull())){if(Math.abs(q.x-cx)<.5)break;const j=add(q.x,q.z,q.h);link(prev,j);prev=j}
    const c0=add(cx-dir*.12,cz,e.h);link(prev,c0);let last=[c0],lastA=[0],pat=pieces.length%3,out=c0;
    for(let k=1;k<=K;k++){const r=.45+k*PIT,m=ring(k),gap=Math.asin(Math.min(1,.62/r)),span=TAU-2*gap,now=[],nowA=[];
      for(let j=0;j<m;j++){const a=-PI+gap+span*(j+.5)/m,w=dir>0?a:PI-a,i=add(cx+Math.cos(w)*r,cz+Math.sin(w)*r,w);dens[i]=.8;
        const petal=Math.cos(a*12)>.0,ringy=Math.floor((K-k)/3)%2;back[i]=pat===0?petal&&k>3&&k<K-1:pat===1?ringy:(Math.cos(a*8+k*.45)>.25&&k>2);
        let b=0;if(last.length>1)for(let t=1;t<last.length;t++)if(Math.abs(lastA[t]-a)<Math.abs(lastA[b]-a))b=t;
        link(last[b],i);const b2=b+(lastA[b]<a?1:-1);if(last[b2]!==undefined&&last.length>1)link(last[b2],i,1.15);now.push(i);nowA.push(a);if(k===K&&Math.abs(a)<Math.abs(nowA[now.indexOf(out)]??9))out=i}
      last=now;lastA=nowA}
    prev=out;leave(cx+dir*rad,cz,p);step(Math.min(budget,2));return p};
  // A diamond opens one domino a row, then closes to a point again.
  S.diamond=nb=>{
    const e=arrive(b=>{const w=Math.min(27,Math.floor(Math.sqrt(Math.max(9,b-15))));return {w,L:2*w*PIT+1,lead:6}});if(!e||e.w*e.w>budget)return;const w=e.w;
    const p=piece('diamond',{x:e.x+dir*(w-1)*PIT,z:zc(),r:w*PIT,rz:w*COL/2});let last=[prev],pat=pieces.length%2;
    for(let k=0;k<2*w-1;k++){const m=k<w?k+1:2*w-1-k,now=[];
      for(let j=0;j<m;j++){const v=(j-(m-1)/2)*COL,i=add(e.x+dir*k*PIT,zc()+v,e.h);dens[i]=.9;const g=k<w?[j-1,j]:[j,j+1];for(const t of g)if(last[t]!==undefined)link(last[t],i);
        const edge=Math.min(j,m-1-j,k,2*w-2-k);back[i]=pat?Math.floor((Math.abs(k-w+1)*.5+Math.abs(j-(m-1)/2))/2.2)%2:edge>1&&edge%4<2;now.push(i)}
      last=now}
    prev=last[0];leave(e.x+dir*(2*w-2)*PIT,zc(),p);step(Math.min(budget,2));return p};
  // A double spiral winds in, turns in the middle and winds out between its own coils.
  S.spiral=nb=>{
    const gap=1.35,ri=1.9;let a=gap*2/TAU;const len=r=>(r*r-ri*ri)/a+PI*ri;let sv=1;const e=arrive(b=>{let r=8.2;while(r>2.5&&len(r)/PIT+(r+4.5)*3+1>b)r-=.05;sv=tilt()||1;return {r,v:r*sv,L:r+3,lead:r+5.2}});if(!e||budget*PIT<PI*ri+4)return;const r=e.r;a=Math.max(a,(r*r-ri*ri)/(budget*PIT-PI*ri-1));
    const cx=e.x,cz=zc(),p=piece('spiral',{x:cx,z:cz,r,rz:r});guide=[];const arm=[],th=(r-ri)/a;
    for(let i=0;i<=900;i++){const t=th*i/900,q=r-a*t,w=PI/2-t*-1;arm.push([Math.cos(w)*q*dir*-1,Math.sin(w)*q*sv])}
    const end=arm.at(-1),mid=[],an=Math.atan2(end[1],end[0]);
    for(let i=1;i<=80;i++){const t=i/80*PI,c=[end[0]/2,end[1]/2],w=an-t*dir*sv;mid.push([c[0]+Math.cos(w)*ri/2,c[1]+Math.sin(w)*ri/2])}
    const all=[...arm,...mid];for(let i=all.length-2;i>=0;i--)all.push([-all[i][0],-all[i][1]]);
    for(const q of all)guide.push([cx+q[0],cz+q[1]]);drain();const lz=cur.z;leave(cur.x,cur.z,p);
    if(budget>0){guide=curve(cur,{x:cx+dir*(r+4.5),z:zc(),h:cur.h});drain()}return p};
  // Five lines side by side through the same bends: the inside of a bend is shorter, so the lead keeps changing.
  S.race=nb=>{
    const k=nb>420?7:nb>230?5:3,lam=k>5?40:31,amp=len=>Math.min(k>5?.8:.9,(k>5?.13:.17)*len/Math.max(1,Math.round(len/lam))/TAU*1.0),e=arrive(b=>{const l=(b-18-k*(k+1))/k*PIT;return {v:-side*Math.min(l,lam)*.29*amp(l),lead:9,L:l*.88+k*PIT*2+2}});if(!e||budget<k*(k+4))return;
    const x0=e.x,z0=e.z,p=piece('race',{rz:8});let last=[prev];
    for(let r=0;r<k;r++){const now=[];for(let j=0;j<=r;j++){const i=add(x0+dir*r*PIT,z0+(j-r/2)*.6,e.h);for(const t of [j-1,j])if(last[t]!==undefined)link(last[t],i);now.push(i)}last=now}
    // lane lines: offsets of one centre line, long enough to use up what is left
    const each=Math.floor((budget-k*(k+1)/2+k)/k)-1,make=len=>{const c=[];let x=x0+dir*(k-1)*PIT,z=z0;const m=Math.ceil(len/.05),cyc=Math.max(1,Math.round(len/lam));for(let i=0;i<=m;i++){const s=i/m,rel=amp(len)*Math.sin(TAU*cyc*s)*side;c.push([x,z,rel,s]);const h=dir>0?rel:PI-rel;x+=Math.cos(h)*.05;z+=Math.sin(h)*.05}return c};
    const lanes=len=>{const c=make(len),o=[];for(let j=0;j<k;j++){const pts=c.map(([x,z,rel,s])=>{const sp=.6+.55*ss(0,.16,s)*ss(0,.16,1-s),v=(j-(k-1)/2)*sp,h=dir>0?rel:PI-rel;return [x-Math.sin(h)*v*(dir>0?1:-1),z+Math.cos(h)*v*(dir>0?1:-1)]});
      const l=[];let q=pts[0];for(const t of pts){const d=Math.hypot(t[0]-q[0],t[1]-q[1]);if(d>=PIT){l.push([t[0],t[1],Math.atan2(t[1]-q[1],t[0]-q[0])]);q=t}}o.push(l)}return {o,end:c.at(-1),sum:o.reduce((a,l)=>a+l.length,0)}};
    const room=budget-k*(k-1)/2;let len=each*PIT,g=lanes(len);while(g.sum>room&&len>4){len-=.25;g=lanes(len)}
    const ends=[];for(let j=0;j<k;j++){let q=last[j];for(const [x,z,h] of g.o[j]){const i=add(x,z,h);link(q,i);q=i}ends.push(q)}
    last=ends;const ex=g.end[0],ez=g.end[1];for(let r=k-2;r>=0;r--){const now=[];for(let j=0;j<=r;j++){const i=add(ex+dir*(k-1-r)*PIT,ez+(j-r/2)*.6,e.h);for(const t of [j,j+1])link(last[t],i);now.push(i)}last=now}
    prev=last[0];Object.assign(p,{x:(x0+ex)/2+dir,z:zc(),r:Math.abs(ex-x0)/2+2,ex,ez});leave(ex+dir*(k-1)*PIT,ez,p);if(budget>0){guide=curve(cur,{x:cur.x+dir*7,z:zc(),h:cur.h});drain()}return p};
  // A flight of steps up and down, each tread one domino higher than the last.
  S.stairs=nb=>{
    const e=arrive(b=>{const m=Math.floor(Math.sqrt(Math.max(4,b-13)))-1;return {m,L:2*m*PIT+1,lead:6}});if(!e)return;const m=e.m;
    const p=piece('stairs',{x:e.x+dir*m*PIT,z:zc(),r:m*PIT,rz:2,h:m*D});
    for(let k=0;k<2*m;k++){const h=k<m?k+1:2*m-k,x=e.x+dir*k*PIT;const st=[];
      for(let j=0;j<(k<m?h:h);j++){if(budget<=1)break;const i=add(x,zc(),e.h,j*D,1);quatM(i,0,1,0,0,0,1);st.push(i)}
      const i=add(x,zc(),e.h,st.length*D);link(prev,i);for(const s of st)link(prev,s,0);prev=i;if(budget<=0)break}
    leave(e.x+dir*(2*m-1)*PIT,zc(),p);return p};
  // ---- things that come down: a group shares one trigger and its fall is worked out below
  const body=(g,x,y,z,f,u)=>{const i=add(x,z,0,y,2);quatM(i,...f,...u);grp[i]=g.id;g.m.push(i);dens[i]=.35;if(g.m.length===1){link(prev,i);g.first=i}else link(g.first,i,0);return i};
  const group=o=>{const g={id:groups.length,m:[],dir,...o};groups.push(g);return g};
  const tower=(x,z,nt,wide)=>{                           // rings of standing dominoes, thinning to a spire, with ledges between storeys
    const g=group({x,z,type:'tower'});let y=0,storey=0,left=nt;const r0=wide;
    // work out storeys first, so that the spire always comes to a point
    const ringN=r=>Math.max(3,Math.floor(TAU*r/.535));let r=r0;
    while(left>0){
      const frac=1-left/nt,shr=frac>.86?.62:frac>.5?.9:.96;const m=ringN(r),up=frac>.86?1:4;
      for(let k=0;k<up&&left>0;k++){const holes=up===4&&(k===1||k===2)&&m>=9;
        for(let j=0;j<m&&left>0;j++){if(holes&&j%3===2)continue;const a=(j+(k===2&&holes?0:k%2*.5)+storey*.25)/m*TAU,i=body(g,x+Math.cos(a)*r,y+.5,z+Math.sin(a)*r,[Math.cos(a),0,Math.sin(a)],[0,1,0]);back[i]=(k===0||k===3)&&storey%2===0||k===1&&j%6===0?1:0;if(back[i])quatM(i,-Math.cos(a),0,-Math.sin(a),0,1,0);left--}
        y+=1}
      if(left>0&&r>.5){const mm=Math.max(4,Math.floor(TAU*(r+.1)/.52));for(let j=0;j<mm&&left>0;j++){const a=(j+.5)/mm*TAU;const i=body(g,x+Math.cos(a)*(r+.02),y+D/2,z+Math.sin(a)*(r+.02),[0,1,0],[Math.cos(a),0,Math.sin(a)]);left--}y+=D}
      r=Math.max(.34,r*shr-(frac>.86?.02:0));storey++}
    g.h=y;g.r=r0;return g};
  const wall=(x,z,nt,across)=>{                          // a screen of dominoes standing on each other
    const g=group({x,z,type:'wall'});let left=nt,y=0,k=0;const rowsN=Math.ceil(nt/across);
    while(left>0){const m=Math.min(left,across);for(let j=0;j<m;j++){const v=(j-(m-1)/2)*.505,i=body(g,x,y+.5,z+v,[dir,0,0],[0,1,0]);const u=Math.abs(v)*2,w=Math.abs(y-rowsN/2+.5)*1.6;back[i]=Math.floor((u+w)/3)%2;left--}y+=1;k++}
    g.h=y;g.r=across*.25;return g};
  S.wall=nb=>{const nn=nb-13,ac=clamp(Math.round(Math.sqrt(nn*2.1)),8,28),hh=nn/ac,e=arrive(()=>({L:hh+6,lead:6}));if(!e)return;const c=Math.max(0,budget-2),p=piece('wall',{x:e.x+dir*.2,z:zc(),r:ac*.26,rz:ac*.26});
    const g=wall(e.x,zc(),c,ac);p.h=g.h;p.g=[g.id];prev=g.first;leave(e.x+dir*(g.h*.8+1.5),zc(),p);if(budget>0){const j=add(cur.x,cur.z,cur.h);link(g.first,j,0,fallTime(g.h));prev=j}step(budget);return p};
  // Towers that grow by half again each time: each one brings down the next.
  S.towers=(nb,{k=0}={})=>{
    const nn=nb-14;k=k||(nn<200?1:nn<420?2:nn<900?3:nn<1700?4:5);const w=[...Array(k)].map((_,i)=>1.95**i),sum=w.reduce((a,b)=>a+b,0),wide=i=>clamp(Math.cbrt(nn*w[i]/sum)*.2,.8,3.6),
      hi=i=>nn*w[i]/sum/(TAU*wide(i)*.92/.535*1.02)*1.0;let L=2;for(let i=0;i<k;i++)L+=hi(i)*.52+wide(i)*1.2;const e=arrive(()=>({L,lead:6}));if(!e)return;
    const p=piece('towers',{z:zc(),rz:7,g:[]}),all=budget-3;let x=e.x+dir*(wide(0)-.3),used=0,first=x;
    for(let i=0;i<k;i++){const c=i<k-1?Math.round(all*w[i]/sum):all-used;used+=c;const old=p.g.length?groups[p.g.at(-1)]:null,g=tower(x,zc(),c,wide(i));if(old){from.push(old.first);to.push(g.first);wait.push(0);secs.push(fallTime(old.h)*.62);/* drop the link from the line */cut(prev,g.first)}
      p.g.push(g.id);prev=g.first;p.h=g.h;if(i<k-1)x+=dir*(g.h*.4+wide(i)+wide(i+1))}
    const g=groups[p.g.at(-1)];p.x=(first+x)/2+dir*g.h*.15;p.lx=x;p.r=Math.abs(x-first)/2+g.h*.4;prev=g.first;leave(x+dir*(g.h*.78+2),zc(),p);
    if(budget>0){const j=add(cur.x,cur.z,cur.h);link(g.first,j,0,fallTime(g.h));prev=j}step(budget);return p};
  const cut=(a,b)=>{for(let i=from.length-1;i>=0;i--)if(from[i]===a&&to[i]===b&&secs[i]===0){for(const l of [from,to,wait,secs])l.splice(i,1);return}};
  const fallTime=h=>.42+.245*Math.sqrt(h);

  // ---------------------------------------------------------------- which piece for which day
  const small=['spiral','diamond','stairs','spiral'],mid=['spiral','disc','race','towers','field','stairs','diamond','wall','field'],large=['field','disc','towers','field','diamond','race'];
  const use={small:0,mid:0,large:0},pickOf=(l,name)=>l[use[name]++%l.length];
  const lastDay=cnt.reduce((a,c,i)=>c?i:a,0),name=i=>T.date(P.days[i].k);
  const run=(type,nb,o)=>{budget=nb;mark=n;S[type](nb,o);if(budget>0)lineUp(budget)};
  const suites=[['race','field','towers','disc'],['spiral','towers','diamond','field'],['disc','wall','race','field'],['stairs','spiral','towers','total']];
  const share={race:.8,field:1.25,towers:1.6,disc:.75,spiral:.45,diamond:.75,wall:.5,stairs:.55,total:2.4};let suite=0;
  cnt.forEach((c,i)=>{if(!c)return;budget=c;const end=i===lastDay;
    if(c>950){const l=end?suites[3]:suites[suite++%3],sum=l.reduce((a,t)=>a+share[t],0);let left=c;l.forEach((t,j)=>{const k=j<l.length-1?Math.round(c*share[t]/sum):left;left-=k;run(t==='total'?'field':t,k,t==='total'?{text:T.tok(P.tokens),big:true}:{text:name(i)})})}
    else if(end&&c>330)run('field',c,{text:T.tok(P.tokens),big:true});
    else if(c<44)lineUp(c);
    else if(c<100)run(pickOf(small,'small'),c,{});
    else if(P.key!=='week'&&i===lastDay-2&&c>500)run('towers',c,{});
    else if(P.key!=='week'&&i===lastDay-1&&c>500)run('disc',c,{});
    else if(c<300)run(pickOf(mid,'mid'),c,{text:name(i)});
    else run(pickOf(large,'large'),c,{text:name(i)})});

  // ---------------------------------------------------------------- centre it, link it, time it
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<N;i++){x0=Math.min(x0,X[i]);x1=Math.max(x1,X[i]);z0=Math.min(z0,Z[i]);z1=Math.max(z1,Z[i])}
  const mx=(x0+x1)/2,mz=(z0+z1)/2;for(let i=0;i<N;i++){X[i]-=mx;Z[i]-=mz}for(const o of [...pieces,...groups]){o.x-=mx;o.z-=mz;if(o.lx!==undefined)o.lx-=mx;if(o.ex!==undefined){o.ex-=mx;o.ez-=mz}}
  const m=from.length,head=new Int32Array(N+1),order=new Int32Array(m);for(let i=0;i<m;i++)head[from[i]+1]++;for(let i=0;i<N;i++)head[i+1]+=head[i];
  {const at=head.slice();for(let i=0;i<m;i++)order[at[from[i]]++]=i}
  const reach=(s,dt,out=new Float32Array(N).fill(Infinity),par)=>{out[s]=0;for(let i=s;i<N;i++){const t=out[i];if(t===Infinity)continue;for(let e=head[i];e<head[i+1];e++){const l=order[e],b=to[l],q=t+wait[l]*dt+secs[l];if(q<out[b]){out[b]=q;if(par)par[b]=i}}}return out};
  // Real dominoes this size run at about a metre a second, some 40 a second. Trim that so the whole run lasts a bit over a minute.
  const s0=reach(0,0),steps=reach(0,1),endS=steps.reduce((a,b)=>Math.max(a,b),0),sec=s0.reduce((a,b)=>Math.max(a,b),0),dt=clamp((68-sec)/(endS-sec),1/66,1/30);
  const par=new Int32Array(N).fill(-1),key=reach(0,dt,undefined,par),total=key.reduce((a,b)=>Math.max(a,b),0);
  // Where the last one in a line has nothing to lean on it lies flat, and the ones behind it ease back up to the usual lean.
  const rest=new Float32Array(N).fill(REST),nxt=new Int32Array(N).fill(-1);for(let i=0;i<m;i++)if(kind[from[i]]===0&&kind[to[i]]!==1&&(nxt[from[i]]<0||wait[i]<=1&&nxt[from[i]]<to[i]&&dens[from[i]]>0))nxt[from[i]]=to[i];
  for(let i=N-1;i>=0;i--){if(kind[i])continue;const j=nxt[i];if(j<0)rest[i]=PI/2;else if(kind[j]===2)rest[i]=1.2;else{const up=Y[j]-Y[i];rest[i]=up>.01?REST-.16:up<-.01?REST+.12:Math.max(REST,lean(rest[j]))}}
  return {N,unit,lanes:lane,day,ses,cnt,X,Y,Z,A,kind,back,dens,Q0,grp,groups,pieces,key,rest,dt,total,par,reach,name,x0:x0-mx,x1:x1-mx,z0:z0-mz,z1:z1-mz,links:m,from,to};
};
// How long the lanes should be so that the whole floor plan has the shape of the window.
const pickWidth=(N,aspect,key)=>{const wide=key==='week'?84:key==='month'?86:92;return clamp(wide*Math.sqrt(clamp(aspect,.45,2)/1.6),50,110)};

// ------------------------------------------------------------------ falling towers
// Each tower tips as one body about its front edge, breaks into chunks, and every domino then falls as a real rigid box:
// eight corners against the floor and the heap that is already there, with bounce, friction and spin. Saved as 24 poses a second.
const bake=g=>{
  const L=g.groups,start=new Float32Array(g.N),count=new Float32Array(g.N);let size=0;
  for(const q of L){q.T=Math.min(4.6,.42+.245*Math.sqrt(q.h)+1.55);q.F=Math.ceil(q.T*FPS)+1;for(const i of q.m){start[i]=size;count[i]=q.F;size+=q.F*2}}
  const tw=1024,th=Math.max(1,Math.ceil(size/tw)),data=new Float32Array(tw*th*4),R=rng(11),fin=new Float32Array(g.N*3);
  const hx=D/2,hy=H/2,hz=W/2,Ii=[12/(H*H+W*W),12/(D*D+W*W),12/(D*D+H*H)],q=[0,0,0,1],c=[0,0,0],v=[0,0,0],w=[0,0,0],m=new Float64Array(9);
  const mat=()=>{const [x,y,z,s]=q;m[0]=1-2*(y*y+z*z);m[1]=2*(x*y-s*z);m[2]=2*(x*z+s*y);m[3]=2*(x*y+s*z);m[4]=1-2*(x*x+z*z);m[5]=2*(y*z-s*x);m[6]=2*(x*z-s*y);m[7]=2*(y*z+s*x);m[8]=1-2*(x*x+y*y)};
  const spin=dt=>{const [x,y,z,s]=q,h=dt/2;q[0]+=h*(w[0]*s+w[1]*z-w[2]*y);q[1]+=h*(w[1]*s+w[2]*x-w[0]*z);q[2]+=h*(w[2]*s+w[0]*y-w[1]*x);q[3]-=h*(w[0]*x+w[1]*y+w[2]*z);const l=1/Math.hypot(...q);for(let i=0;i<4;i++)q[i]*=l};
  const imp=(rx,ry,rz,jx,jy,jz)=>{v[0]+=jx;v[1]+=jy;v[2]+=jz;const ax=ry*jz-rz*jy,ay=rz*jx-rx*jz,az=rx*jy-ry*jx;   // turn the impulse into the box's own axes and back
    const a=(m[0]*ax+m[3]*ay+m[6]*az)*Ii[0],b=(m[1]*ax+m[4]*ay+m[7]*az)*Ii[1],d=(m[2]*ax+m[5]*ay+m[8]*az)*Ii[2];w[0]+=m[0]*a+m[1]*b+m[2]*d;w[1]+=m[3]*a+m[4]*b+m[5]*d;w[2]+=m[6]*a+m[7]*b+m[8]*d};
  const effY=(rx,rz)=>{const ax=-rz,az=rx,a=(m[0]*ax+m[6]*az),b=(m[1]*ax+m[7]*az),d=(m[2]*ax+m[8]*az);return 1/(1+a*a*Ii[0]+b*b*Ii[1]+d*d*Ii[2])};
  let gi=0;
  // One group at a time, so that opening the world never stalls.
  const next=()=>{
    if(gi>=L.length)return false;const gr=L[gi++],s=gr.dir,wall=gr.type==='wall',x0=gr.x+s*(wall?D/2:gr.r),nx=L[gi],nxt=nx&&Math.abs(nx.z-gr.z)<.01&&nx.type==='tower'&&!wall&&Math.abs(nx.x-gr.x)<gr.h?nx:null,far=nxt?Math.abs(nxt.x-gr.x)+nxt.r+1:gr.h*.78+1.2;
    // the tip as one body
    const th=[0];{let a=0,o=.55/Math.sqrt(gr.h);const k=1.5*G/gr.h;for(let i=0;i<gr.F*8;i++){o+=k*Math.sin(a+.012)*(1/(FPS*8));a+=o/(FPS*8);th.push(Math.min(a,1.5))}}
    const gw=Math.ceil((far+12)*2),gd=36,heap=new Float32Array(gw*gd),ox=s>0?gr.x-8:gr.x+8,cell=(x,z)=>{const a=Math.floor((x-ox)*s*2),b=Math.floor((z-gr.z+9)*2);return a<0||b<0||a>=gw||b>=gd?-1:a*gd+b};
    const cx={},rel=gr.m.map(i=>{const y=g.Y[i],a=Math.floor((Math.atan2(g.Z[i]-gr.z,g.X[i]-gr.x)+PI)/TAU*4),k=(wall?Math.floor((g.Z[i]-gr.z+20)/2.5):a)+'_'+Math.floor(y/(2+gr.h*.09)),h=cx[k]??=[R(),R(),R()];
      return {i,h,ta:wall?.35+.8*h[0]+.1*R():.05+.2*h[0]+.16*y/gr.h+.05*R()}});
    for(const r of rel){let f=0;while(f<th.length-1&&th[f]<r.ta)f++;r.f=f;r.land=f/(FPS*8)+Math.sqrt(Math.max(0,g.Y[r.i])*2/G)}
    rel.sort((a,b)=>a.land-b.land);
    for(const r of rel){
      const i=r.i,bx=(g.X[i]-x0)*s,by=g.Y[i],bz=g.Z[i],Q=[g.Q0[i*4],g.Q0[i*4+1],g.Q0[i*4+2],g.Q0[i*4+3]];let o=start[i]*4,pq=null,rest=0,free=false,touched=0;
      const put=()=>{let k=1;if(pq&&pq[0]*q[0]+pq[1]*q[1]+pq[2]*q[2]+pq[3]*q[3]<0)k=-1;pq=[q[0]*k,q[1]*k,q[2]*k,q[3]*k];data.set([c[0],c[1],c[2],0,...pq],o);o+=8};
      for(let f=0;f<gr.F;f++){
        if(!free){
          const a=th[Math.min(th.length-1,Math.min(f*8,r.f))],co=Math.cos(a),si=Math.sin(a);
          c[0]=x0+s*(bx*co+by*si);c[1]=Math.max(.08,by*co-bx*si);c[2]=bz;const hs=-Math.sin(a/2)*s,hc=Math.cos(a/2);   // tipping about the z axis
          q[0]=hc*Q[0]-hs*Q[1];q[1]=hc*Q[1]+hs*Q[0];q[2]=hc*Q[2]+hs*Q[3];q[3]=hc*Q[3]-hs*Q[2];
          if(f*8>=r.f){free=true;const om=(th[Math.min(th.length-1,r.f+1)]-th[Math.max(0,r.f-1)])*FPS*4,dx=(c[0]-x0)*s,dy=c[1],k=.35+gr.h*.02;
            v[0]=s*om*dy+(r.h[1]-.5)*3*k+(R()-.5)*3*k;v[1]=-om*dx+(R()-.5)*3;v[2]=(r.h[2]-.5)*5*k+(R()-.5)*4*k+(bz-gr.z)*k*1.2;
            w[0]=(r.h[0]-.5)*6+(R()-.5)*7;w[1]=(R()-.5)*7;w[2]=-s*om*1.2+(R()-.5)*7}
        }else if(rest<14){
          for(let u=0;u<5;u++){const dt=1/(FPS*5);
            v[1]-=G*dt;c[0]+=v[0]*dt;c[1]+=v[1]*dt;c[2]+=v[2]*dt;spin(dt);
            if(Math.abs(c[2]-gr.z)>7.4){c[2]=gr.z+Math.sign(c[2]-gr.z)*7.4;v[2]*=-.3}
            const ax=(c[0]-gr.x)*s;if(ax>far){c[0]=gr.x+s*far;v[0]*=-.3}
            const k=cell(c[0],c[2]),fl=k<0?0:heap[k];
            if(c[1]<fl+.62){mat();let low=0,hit=0;
              for(let n=0;n<8;n++){const lx=n&1?hx:-hx,ly=n&2?hy:-hy,lz=n&4?hz:-hz,rx=m[0]*lx+m[1]*ly+m[2]*lz,ry=m[3]*lx+m[4]*ly+m[5]*lz,rz=m[6]*lx+m[7]*ly+m[8]*lz,d=c[1]+ry-fl;
                if(d<0){low=Math.min(low,d);const vy=v[1]+w[2]*rx-w[0]*rz;if(vy<0){hit++;const j=-(1+(vy<-6?.28:0))*vy*effY(rx,rz),vx=v[0]+w[1]*rz-w[2]*ry,vz=v[2]+w[0]*ry-w[1]*rx,vt=Math.hypot(vx,vz)+1e-6,jt=Math.min(.45*j,vt*.4);imp(rx,ry,rz,-vx/vt*jt,j,-vz/vt*jt)}}}
              if(low<0){c[1]-=low*.6;touched++;for(let n=0;n<3;n++){v[n]*=.975;w[n]*=.95}}
            }}
          if(touched>6&&Math.hypot(...v)<2.4&&Math.hypot(...w)<3)rest++;
          if(rest||f>gr.F-10){                            // settle onto the nearest face
            mat();const e=[m[3],m[4],m[5]],k=Math.abs(e[0])>.6||Math.abs(e[0])>=Math.max(Math.abs(e[1]),Math.abs(e[2]))?0:Math.abs(e[2])>Math.abs(e[1])||1?(Math.abs(e[2])>.93?2:0):0,sg=Math.sign(e[k])||1,ux=m[k]*sg,uy=e[k]*sg,uz=m[6+k]*sg;
            const ax=[-uz,0,ux],s1=Math.hypot(ax[0],ax[2]),an=Math.atan2(s1,uy)*.3;if(s1>1e-4){const h=Math.sin(an/2)/s1,X=ax[0]*h,Z=ax[2]*h,S=Math.cos(an/2),[a,b,d,t]=q;q[0]=S*a+X*t-Z*b;q[1]=S*b+Z*a-X*d;q[2]=S*d+Z*t+X*b;q[3]=S*t-X*a-Z*d}
            const kk=cell(c[0],c[2]),fy=(kk<0?0:heap[kk])+[hx,hy,hz][k];c[1]+=(fy-c[1])*.35;v[0]*=.7;v[1]*=.3;v[2]*=.7;w[0]*=.5;w[1]*=.6;w[2]*=.5}
        }
        put()}
      mat();fin.set(c,i*3);const top=c[1]+.07;                // the heap grows
      for(let t=-1;t<=1;t++){const k=cell(c[0]+m[1]*t*.36,c[2]+m[7]*t*.36);if(k>=0)heap[k]=Math.max(heap[k],Math.min(top,heap[k]+.17))}
    }return true};
  return {tw,th,data,start,count,fin,size,next};
};

// ------------------------------------------------------------------ shaders
// The hall is worked out by formula: the far wall is a row of tall arched windows, and a point is in the sun if the line from
// it to the sun goes through glass. So the light on the floor, the beams in the air and the reflections in the varnish all agree.
const HALL={zw:-190,zn:250,x:250,y:235},SUN=new THREE.Vector3(-.40,.47,-.79).normalize();
const ROOM=`
uniform vec3 uSun,uSunC;uniform float uSky;
const float ZW=${HALL.zw.toFixed(1)},HX=${HALL.x.toFixed(1)},HY=${HALL.y.toFixed(1)},ZN=${HALL.zn.toFixed(1)};
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float bars(float x,float per,float hw,float w){float d=abs(mod(x+per*.5,per)-per*.5);return mix(smoothstep(hw-w,hw+w,d),1.-2.*hw/per,smoothstep(.12,.4,w/per));}
// How much glass there is at a spot on the window wall, blurred by w.
float glass(vec2 q,float w){
  float i=clamp(floor(q.x/66.+.5),-3.,3.),x=q.x-i*66.,hw=22.,top=158.+sqrt(max(0.,hw*hw-x*x));
  float a=smoothstep(-w,w,hw-abs(x))*smoothstep(-w,w,q.y-24.)*smoothstep(-w,w,top-q.y);
  return a<=0.?0.:a*bars(x+7.35,14.7,.5,w)*bars(q.y-24.,19.2,.42,w)*mix(1.,.0,(1.-smoothstep(1.4-w,1.4+w,abs(q.y-158.)))*(1.-smoothstep(1.,6.,w)));}
float sunAt(vec3 p){float t=(ZW-p.z)/uSun.z;vec2 q=p.xy+uSun.xy*t;return glass(q,.12+t*.0062);}
vec3 outside(vec3 d){float s=max(0.,dot(d,uSun));vec3 c=mix(vec3(1.9,1.75,1.45),vec3(1.5,1.85,2.3),smoothstep(-.05,.7,d.y));
  c+=vec3(3.6,2.5,1.4)*pow(s,8.)+vec3(9.,6.6,4.)*pow(s,60.);
  float tr=.1+.10*noise(vec2(d.x*9.,3.))+.05*noise(vec2(d.x*30.,1.));float lf=noise(d.xy*vec2(26.,22.))*.6+noise(d.xy*vec2(70.,60.))*.4;vec3 gr=c*mix(vec3(.16,.21,.10),vec3(.62,.66,.36),lf*lf*1.3);gr=mix(gr,c*vec3(.60,.64,.42),smoothstep(-.10,-.20,d.y));c=mix(gr,c,smoothstep(tr-.03,tr+.05,d.y+(lf-.5)*.05));return c;}
// What a shiny surface sees of the hall. rough is how blurred, as a slope.
vec3 room(vec3 p,vec3 r,float rough){
  vec3 t=(vec3(r.x>0.?HX:-HX,r.y>0.?HY:-.5,r.z>0.?ZN:ZW)-p)/(r+vec3(1e-5));
  float m=min(t.x,min(t.y,t.z));vec3 h=p+r*m;
  vec3 c=vec3(.30,.235,.165);
  if(m==t.y)c=r.y>0.?vec3(.17,.125,.085)*(.8+.4*bars(h.x,33.,1.6,1.+rough*m)):vec3(.42,.25,.11);
  else if(m==t.x)c=mix(vec3(.26,.17,.095),vec3(.40,.35,.27),smoothstep(38.,46.,h.y));
  if(r.z<0.){float tz=(ZW-p.z)/r.z;vec2 q=p.xy+r.xy*tz;float w=.4+rough*tz;float g=glass(q,w);float edge=smoothstep(HY+w,HY-w,q.y);c=mix(c,outside(r)*1.15,g*edge);}
  return c;}
// Soft light from the windows, the ceiling and the warm floor.
vec3 fill(vec3 n){return uSky*(vec3(.30,.33,.40)*(.62+.38*n.y)+vec3(.60,.62,.66)*max(0.,dot(n,vec3(-.12,.34,-.93)))*.8+vec3(.36,.20,.085)*max(0.,.35-n.y*.75));}
`;
const SHADOW=`
#include <packing>
uniform sampler2D uS0,uS1;uniform mat4 uM0,uM1;
float tap(sampler2D s,vec2 u,float z){return step(z,unpackRGBAToDepth(texture2D(s,u)));}
float pcf(sampler2D s,vec3 q,float px,float bias){vec2 u=q.xy/px-.5,f=fract(u);u=(floor(u)+.5)*px;q.z-=bias;float a=0.;
  for(int i=-1;i<=2;i++){vec4 v;float wy=i==-1?1.-f.y:i==2?f.y:1.;vec2 o=u+vec2(0.,float(i)*px);
    v=vec4(tap(s,o-vec2(px,0.),q.z),tap(s,o,q.z),tap(s,o+vec2(px,0.),q.z),tap(s,o+vec2(2.*px,0.),q.z));a+=wy*dot(v,vec4(1.-f.x,1.,1.,f.x));}
  return a/9.;}
float shade(vec3 p,vec3 n){
  vec3 a=(uM0*vec4(p+n*.035,1.)).xyz,b=(uM1*vec4(p+n*.12,1.)).xyz;
  vec2 e=max(abs(a.xy-.5),abs(b.xy-.5));float k=smoothstep(.40,.49,max(abs(a.x-.5),abs(a.y-.5)));
  float far=max(abs(b.x-.5),abs(b.y-.5))>.495?1.:k>0.?pcf(uS1,b,1./2048.,.0007):1.;
  return k<1.?mix(pcf(uS0,a,1./2048.,.0006),far,k):far;}
`;
// Every pose, worked out in the vertex shader from the moment each domino was hit.
const POSE=`
attribute vec4 iP,iQ,iS,iC,iB,iG,iH;attribute float iF;
uniform float uNow,uStep,uUp,uChart,uPrev,uTh[24];uniform vec2 uFly;uniform sampler2D uBake;uniform vec2 uBakeSz;
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 texel(float i){return texture2D(uBake,(vec2(mod(i,uBakeSz.x),floor(i/uBakeSz.x))+.5)/uBakeSz);}
void pose(out vec3 c,out vec4 q){
  float t=uNow-iF,up=clamp((uUp-iS.w*2.6)/.55,0.,1.),e=uUp<0.?0.:1.-pow(1.-up,3.)*cos(up*5.5),hop=uUp<0.?0.:sin(up*3.1416);
  if(iS.y<.5){
    float u=t/uStep,th=0.,yaw=iP.w;
    if(u>0.){float k=min(u*2.,22.9),i=floor(k);th=mix(uTh[int(i)],uTh[int(i)+1],k-i);
      th*=mix(1.,iS.x/uTh[23],smoothstep(2.,9.,u));
      th-=iS.x>1.5?.09*abs(sin((u-8.)*.7))*exp(-max(0.,u-8.)*.25)*step(8.,u):.022*exp(-u*.16)*sin(u*1.9+iS.z*6.)*smoothstep(1.,4.,u);
      yaw+=(iS.z-.5)*.13*smoothstep(1.,8.,u);}
    th*=1.-e;yaw=mix(yaw,iP.w,clamp(e,0.,1.));
    float sy=sin(-yaw*.5),cy=cos(yaw*.5),st=sin(-th*.5),ct=cos(th*.5);q=qm(vec4(0.,sy,0.,cy),vec4(0.,0.,st,ct));
    vec3 f=vec3(cos(yaw),0.,sin(yaw));float co=cos(th),si=sin(th);
    c=iP.xyz+f*(${(D/2).toFixed(3)}+(-${(D/2).toFixed(3)}*co+.5*si))+vec3(0.,${(D/2).toFixed(3)}*si+.5*co+hop*.12,0.);
  }else{
    c=iP.xyz;q=iQ;
    if(iS.y>1.5&&t>0.&&iB.y>1.){float f=min(t*${FPS}.,iB.y-1.001),i=floor(f),k=f-i;vec3 c1=mix(texel(iB.x+i*2.).xyz,texel(iB.x+i*2.+2.).xyz,k);vec4 q1=normalize(mix(texel(iB.x+i*2.+1.),texel(iB.x+i*2.+3.),k));
      if(e!=0.){float m=clamp(e,0.,1.);if(dot(q1,iQ)<0.)q1=-q1;c=mix(c1,c,m)+vec3(0.,hop*1.2,0.);q=normalize(mix(q1,iQ,m));}else{c=c1;q=q1;}}
  }
  if(uChart>0.){float k=clamp((uChart-iG.w)/uFly.x,0.,1.);k=k*k*(3.-2.*k);vec4 g=vec4(-.5,-.5,-.5,.5);if(uPrev>.5){c=iH.xyz;q=g;}if(dot(q,g)<0.)g=-g;c=mix(c,iG.xyz,k)+vec3(0.,sin(k*3.1416)*uFly.y*(.17+iS.z*.83),0.);q=normalize(mix(q,g,k));}
}`;
const DOM_V=`${POSE}
varying vec3 vP,vN,vL,vX;varying vec4 vC,vK;uniform float uMir;
void main(){vec3 c;vec4 q;pose(c,q);vec3 p=c+qr(q,position);vP=p;vN=qr(q,normal);vL=normal;vX=position;vC=iC;vK=vec4(iB.z,iS.z,iP.y,iS.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(p.x,p.y*uMir,p.z,1.);}`;
const DOM_F=`varying vec3 vP,vN,vL,vX;varying vec4 vC,vK;uniform float uMir,uBack;uniform vec3 uIv;${ROOM}${SHADOW}
void main(){
  vec3 n=normalize(vN),v=normalize((uMir<0.?vec3(cameraPosition.x,-cameraPosition.y,cameraPosition.z):cameraPosition)-vP);
  if(uMir<0.&&vP.y<0.)discard;
  vec3 alb=vC.rgb*vC.rgb;float iv=step(.5,vC.a)*step(.5,-vL.x)*(1.-uBack);alb=mix(alb,uIv,iv);
  alb*=.86+.26*vK.y;
  // light from the sky is cut off between close neighbours
  float h=clamp(vP.y,0.,1.),ao=mix(1.,mix(.26,1.,smoothstep(-.05,1.02,h)),vK.x);ao*=mix(.62,1.,smoothstep(0.,.3,vP.y));
  float nl=max(0.,dot(n,uSun)),s=nl>0.?sunAt(vP)*shade(vP,n):0.;
  vec3 c=alb*(fill(n)*ao+uSunC*nl*s);
  c+=alb*uSunC*.07*s*max(0.,dot(-v,uSun))*(1.-iv*.5);                 // a little sun comes through the plastic edge
  if(uMir>0.){
    vec3 r=reflect(-v,n);float f=.045+.955*pow(1.-max(0.,dot(n,v)),5.);
    float occ=mix(1.,smoothstep(-.1,.9,h+r.y*.9),vK.x*.85)*(r.y<0.?.75:1.);
    c+=room(vP,r,.03)*f*occ*.9;
    vec3 hv=normalize(v+uSun);float d=max(0.,dot(n,hv));c+=uSunC*s*nl*(pow(d,420.)*7.+pow(d,50.)*.28)*(.3+f*3.);
    gl_FragColor=vec4(c,length(vP-cameraPosition));
  }else gl_FragColor=vec4(c,.25+.75*exp(-vP.y*1.6));
}`;
const SHAD_V=`${POSE}
varying float vY;void main(){vec3 c;vec4 q;pose(c,q);gl_Position=projectionMatrix*viewMatrix*vec4(c+qr(q,position),1.);}`;
const SHAD_F=`#include <packing>
void main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`;
const FLOOR_V=`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const FLOOR_F=`varying vec3 vP;uniform sampler2D uRef;uniform vec2 uRes;${ROOM}${SHADOW}
float line(float d,float w,float a){return 1.-smoothstep(w-a,w+a,abs(d));}
void main(){
  vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;vec2 p=vP.xz;float px=max(fwidth(p.x),fwidth(p.y))+1e-4;
  // strips of maple, each board with its own tone and grain
  float row=floor(p.y/1.3),off=hash(vec2(row,3.))*40.,L=22.,bx=floor((p.x+off)/L);float id=hash(vec2(row,bx)),id2=hash(vec2(bx,row+7.));
  float near=1.-smoothstep(.02,.22,px),mid=1.-smoothstep(.3,1.6,px);
  vec3 alb=mix(vec3(.50,.275,.098),vec3(.68,.42,.185),mix(.5,id,.3+.7*mid));alb=mix(alb,vec3(.42,.205,.065),step(.93,id2)*mid*.8);
  vec2 g=vec2(p.x*.16+id*50.,p.y*2.4+id2*30.);float gr=noise(g)*.5+noise(g*vec2(2.,3.1))*.3+noise(g*vec2(5.,9.))*.2;alb*=1.+(gr-.5)*.42*mid;
  alb*=1.-.16*near*smoothstep(.62,.8,noise(vec2(p.x*1.3+id*9.,p.y*16.)));
  float sy=abs(fract(p.y/1.3)-.5)*1.3,sx=abs(fract((p.x+off)/L)-.5)*L;float seam=max(1.-smoothstep(.0,.028+px*.6,.65-sy),1.-smoothstep(.0,.028+px*.6,L*.5-sx));alb*=1.-seam*.55*(1.-smoothstep(.1,.9,px));
  alb*=.93+.14*noise(p*.035);
  // court markings
  float a=px*.7+.03,ln=0.;vec2 q=abs(p-vec2(0.,18.));ln=max(line(q.x-218.,.62,a)*step(q.y,150.6),line(q.y-150.,.62,a)*step(q.x,218.6));ln=max(ln,line(q.x,.62,a)*step(q.y,150.));
  ln=max(ln,line(length(q)-38.,.62,a));float ln2=line(length(vec2(q.x-196.,q.y))-140.,.62,a)*step(q.x,218.);ln2=max(ln2,line(q.y-129.,.62,a)*step(q.x,176.));
  alb=mix(alb,vec3(.80,.77,.70),ln*.8);alb=mix(alb,vec3(.045,.14,.30),ln2*.75);
  vec3 n=vec3(0.,1.,0.);
  float fl=mix(1.,.4,smoothstep(20.,160.,dist));n.xz+=(vec2(noise(p*.33),noise(p*.33+9.))-.5)*.010*fl+(vec2(hash(vec2(row,bx+2.)),id2)-.5)*.007*mid;
  n=normalize(n);
  float s=sunAt(vP)*shade(vP,vec3(0.,1.,0.)),nl=uSun.y;
  // the mirror picture of the dominoes, softened a little
  vec2 uv=gl_FragCoord.xy/uRes+n.xz*vec2(.9,.9);vec4 m=texture2D(uRef,uv)*.4;vec2 o=vec2(1.6,2.6)/uRes;m+=texture2D(uRef,uv+o)*.15+texture2D(uRef,uv-o)*.15+texture2D(uRef,uv+vec2(o.x,-o.y))*.15+texture2D(uRef,uv+vec2(-o.x,o.y))*.15;
  float cov=clamp(m.a*4.,0.,1.),touch=clamp((m.a-.25)/.75,0.,1.);
  vec3 c=alb*(fill(n)*.92*(1.-.55*touch*(1.-smoothstep(40.,120.,dist)))+uSunC*nl*s*.92);
  vec3 r=reflect(-V,n);float f=.04+.96*pow(1.-max(0.,dot(n,V)),5.);f=mix(f,.32,smoothstep(.35,1.,f)*.4);
  vec3 env=room(vP,r,.018+.02*noise(p*.8));
  c=c*(1.-f*.6)+mix(env,m.rgb/max(m.a>0.?cov:1.,.05),cov)*f*1.0;
  vec3 hv=normalize(V+uSun);c+=uSunC*s*pow(max(0.,dot(n,hv)),900.)*2.5;
  gl_FragColor=vec4(c,dist);
}`;
const HALL_V=`varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const HALL_F=`varying vec3 vP,vN;${ROOM}
void main(){vec3 n=-normalize(vN),d=vP-cameraPosition;float L=length(d);d/=L;vec3 c;float px=fwidth(vP.x)+fwidth(vP.y)+fwidth(vP.z);
  if(n.z>.5){
    float w=px*.5+.02,g=glass(vP.xy,w);float gi=glass(vP.xy+d.xy/max(.1,-d.z)*3.5,w);        // deep frames
    vec3 wall=mix(vec3(.36,.225,.12),vec3(.62,.56,.46),smoothstep(21.9,22.1,vP.y));
    wall*=.94+.1*noise(vP.xy*.15);if(vP.y<22.)wall*=.72+.28*bars(vP.x,5.5,.16,w);
    wall*=fill(vec3(0.,.1,1.))*.95+.05;wall*=.75+.25*smoothstep(0.,14.,vP.y);
    c=mix(wall,outside(d),min(g,gi));c=mix(c,vec3(.75,.62,.42),max(0.,g-gi)*.8);
    c+=vec3(80.,62.,40.)*smoothstep(.99985,.99993,dot(d,uSun))*gi;
  }else if(abs(n.x)>.5){
    vec3 a=mix(vec3(.40,.25,.13),vec3(.60,.55,.46),smoothstep(43.8,44.2,vP.y));
    if(vP.y<44.)a*=.55+.45*bars(vP.y,2.9,.55,px)*bars(vP.z,19.,.7,px);
    a*=fill(n)*1.25+vec3(.1);float s=sunAt(vP);c=a+a*uSunC*max(0.,dot(n,uSun))*s;c*=.8+.2*smoothstep(0.,30.,vP.y);
  }else if(n.y<-.5){
    vec3 a=vec3(.50,.34,.20)*(.8+.2*bars(vP.z,6.,.12,px));float b=1.-bars(vP.x,33.,2.2,px),b2=1.-bars(vP.z,44.,2.8,px);a=mix(a,vec3(.70,.50,.30),max(b,b2));c=a*(fill(n)*1.4+.02);
  }else c=vec3(.42,.37,.30)*(fill(n)+.1)*(.8+.2*noise(vP.xy*.1));
  gl_FragColor=vec4(c,L);}`;
const PROP_V=`attribute vec3 color;varying vec3 vP,vN,vC;uniform float uMir;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(w.x,w.y*uMir,w.z,1.);}`;
const PROP_F=`varying vec3 vP,vN,vC;uniform float uMir;${ROOM}${SHADOW}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP);float nl=max(0.,dot(n,uSun)),s=nl>0.?sunAt(vP)*shade(vP,n):0.;
  vec3 c=vC*(fill(n)*mix(.5,1.,smoothstep(0.,5.,vP.y))+uSunC*nl*s);
  float rim=pow(1.-max(0.,dot(n,v)),3.);c+=(vC*.6+.1)*fill(n)*rim*.7;
  gl_FragColor=vec4(c,uMir>0.?length(vP-cameraPosition):.25+.75*exp(-vP.y*1.6));}`;
// Strips of white tape on the floor with the date, the way builders mark out a run.
const TAPE_V=`attribute vec2 aA;varying vec2 vU;varying vec3 vP;varying float vA;void main(){vU=uv;vP=position;vA=aA.x;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const TAPE_F=`varying vec2 vU;varying vec3 vP;varying float vA;uniform sampler2D map;uniform float uK,uKind;${ROOM}${SHADOW}
void main(){vec4 t=texture2D(map,vU);float a=t.a*uK;if(a<.01)discard;vec3 alb=uKind>.5?t.rgb/max(t.a,.01):t.rgb;alb*=alb;
  float s=sunAt(vP)*shade(vP,vec3(0.,1.,0.));vec3 c=alb*(fill(vec3(0.,1.,0.))*.95+uSunC*uSun.y*s*.9);
  vec3 r=reflect(normalize(vP-cameraPosition),vec3(0.,1.,0.));c+=room(vP,r,.12)*.05;gl_FragColor=vec4(c,a);}`;
const DUST_V=`attribute vec4 aD;uniform float uT,uPx;uniform vec3 uEye;varying float vI;varying float vB;${ROOM}
void main(){vec3 b=vec3(46.,22.,46.),p=aD.xyz*b+vec3(sin(uT*.13+aD.w*40.)*1.4+uT*.35,uT*.12+sin(uT*.21+aD.w*17.)*.9,cos(uT*.11+aD.w*23.)*1.4);
  p=mod(p-uEye+b*.5,b)-b*.5+uEye;if(p.y<.05)p.y=-p.y+.1;vec4 w=viewMatrix*vec4(p,1.);float z=-w.z;gl_Position=projectionMatrix*w;
  vec3 d=normalize(p-uEye);float ph=.12+pow(max(0.,dot(d,uSun)),3.)*1.6;vB=aD.w;float sz=(.028+.03*aD.w)*uPx/z,blur=uPx*.0042*abs(1.-z/9.)/max(.35,z*.12);float full=sz+blur;
  gl_PointSize=clamp(full,1.,40.);vI=sunAt(p)*ph*min(1.,(sz*sz)/(full*full))*smoothstep(1.2,3.,z)*(1.-smoothstep(18.,23.,z));if(vI<.002)gl_Position=vec4(2.,2.,2.,1.);}`;
const DUST_F=`varying float vI,vB;uniform vec3 uSunC;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(uSunC*vI*(1.4)*smoothstep(.5,.36,r),0.);}`;
// After the scene: beams in the air, lens blur, glow, colour.
const QUAD_V=`varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const BEAM_F=`varying vec2 vU;uniform sampler2D tA;uniform mat4 uInv;uniform vec3 uEye;uniform float uT,uSeed;${ROOM}
void main(){vec4 f=uInv*vec4(vU*2.-1.,1.,1.);vec3 d=normalize(f.xyz/f.w-uEye);float L=min(texture2D(tA,vU).a,420.),j=hash(gl_FragCoord.xy+uSeed),a=0.;
  for(int i=0;i<18;i++){float k=(float(i)+j)/18.,t=L*k*k,dt=L*2.*k/18.;vec3 p=uEye+d*t;if(p.y<0.||p.z<ZW||p.y>HY)continue;a+=sunAt(p)*dt*(.75+.5*noise(p.xz*.05+p.y*.03+uT*.05));}
  float mu=dot(d,uSun),ph=.20+1.5*pow(max(0.,mu),5.)+.35*pow(max(0.,mu),1.5);gl_FragColor=vec4(uSunC*a*ph*.00036,L);}`;
const BLUR_F=`varying vec2 vU;uniform sampler2D tA;uniform vec2 uD;void main(){vec4 c=texture2D(tA,vU)*.227;c+=(texture2D(tA,vU+uD*1.385)+texture2D(tA,vU-uD*1.385))*.316;c+=(texture2D(tA,vU+uD*3.231)+texture2D(tA,vU-uD*3.231))*.0703;gl_FragColor=c;}`;
const BRIGHT_F=`varying vec2 vU;uniform sampler2D tA;uniform vec2 uD;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 t=min(texture2D(tA,vU+uD*vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.)).rgb,vec3(14.));float l=max(t.r,max(t.g,t.b));c+=t*smoothstep(1.1,3.2,l);}gl_FragColor=vec4(c*.25,1.);}`;
// Lens blur: the size of the blur comes from the distance kept in the picture's alpha.
const COC=`uniform vec3 uLens;uniform vec2 uRes;float coc(float z){return clamp(uLens.y*(1./uLens.x-1./max(z,.2)),-uLens.z,uLens.z)*uRes.y;}`;
const HALF_F=`varying vec2 vU;uniform sampler2D tA;${COC}void main(){vec4 s=vec4(0.);float cm=0.;vec2 o=.5/uRes;for(int i=0;i<4;i++){vec4 t=texture2D(tA,vU+o*vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.));float c=coc(t.a);t.rgb=min(t.rgb,vec3(9.));s+=vec4(t.rgb,1.)*1.;cm=i==0?c:c<cm?c:cm;}gl_FragColor=vec4(s.rgb/s.a,cm);}`;
const DOF_F=`varying vec2 vU;uniform sampler2D tA;uniform vec2 uRes;uniform float uMax;
void main(){vec4 m=texture2D(tA,vU);vec3 c=m.rgb;float w=1.;float R=min(uMax,24.);
  if(R>.6)for(int i=1;i<34;i++){float r=sqrt(float(i)/34.)*R,a=float(i)*2.39996;vec4 t=texture2D(tA,vU+vec2(cos(a),sin(a))*r/uRes);
    float k=t.a>m.a?clamp(abs(t.a),0.,abs(m.a)*2.):abs(t.a);float q=smoothstep(r-1.,r+1.,k);c+=mix(c/w,t.rgb,q);w+=1.;}
  gl_FragColor=vec4(c/w,m.a);}`;
const LAST_F=`varying vec2 vU;uniform sampler2D tA,tB,tC,tD,tE;uniform vec2 uRes,uSunP;uniform float uFlare,uAsp,uSeed,uExp,uShade,uShadeX;${COC.replace('uniform vec2 uRes;','')}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec4 s=texture2D(tA,vU),b=texture2D(tB,vU);{vec2 q=min(abs(b.a),24.)*.17*2./uRes;b.rgb=b.rgb*.28+.18*(texture2D(tB,vU+q*vec2(1.,.35)).rgb+texture2D(tB,vU+q*vec2(-.35,1.)).rgb+texture2D(tB,vU+q*vec2(-1.,-.35)).rgb+texture2D(tB,vU+q*vec2(.35,-1.)).rgb);}float k=max(abs(coc(s.a)),abs(b.a)*2.);vec3 c=mix(s.rgb,b.rgb,smoothstep(1.,3.2,k));
  c+=texture2D(tC,vU).rgb;c+=texture2D(tD,vU).rgb*.10+texture2D(tE,vU).rgb*.16;
  // sun flare: a veil, a faint ring, and a few soft ghosts through the middle of the lens
  if(uFlare>.001){vec2 d=(vU-uSunP)*vec2(uAsp,1.);float r=length(d);c+=uFlare*vec3(1.,.70,.40)*(.42*exp(-r*2.4)+.10*exp(-pow((r-.36)*17.,2.)));vec2 x=(vU-.5),y=(.5-uSunP);
    for(int i=0;i<4;i++){float f=float(i),z=.045+.03*f*mod(f+1.,2.);float q=length((x-y*(.45+.42*f))*vec2(uAsp,1.));c+=uFlare*mix(vec3(1.,.5,.2),vec3(.35,.8,.7),mod(f,2.))*.05*smoothstep(z,z*.82,q);}}
  c*=uExp;float g=dot(c,vec3(.25,.65,.1));c=max(vec3(0.),mix(vec3(g),c,1.10));
  // soft shoulder that keeps bright lacquer coloured
  float m=max(c.r,max(c.g,c.b)),t=m>.55?1.-.45*exp((.55-m)/.45):m;vec3 e=mix(c,1.-.45*exp((.55-c)/.45),step(vec3(.55),c));c=mix(e,c*t/max(m,1e-4),.55);
  c=mix(c,c*c*(3.-2.*c),.22);c=mix(c,c*vec3(1.02,1.,.95),.8);
  vec2 v=(vU-.5)*vec2(1.,.9);c*=1.-dot(v,v)*.55;
  float tb=smoothstep(uShade,1.,vU.y);c*=1.-.58*tb*tb;c*=1.-.70*smoothstep(1.,.35,length(vec2(vU.x/uShadeX,(1.-vU.y)/.50)));
  c=pow(max(c,0.),vec3(1./2.2));c+=(hash(gl_FragCoord.xy+uSeed)-.5)/190.;gl_FragColor=vec4(c,1.);}`;

// ------------------------------------------------------------------ shapes
const PAL=['#1c46dc','#e2321d','#f8b400','#0a9358','#f284b6','#16171c','#14b2c8','#f57a14','#6f3cc4','#8a1a38','#9ccb2a','#7dc3f6','#b79bf0','#0d5a63','#c9581c','#5b6b1f'];
const boxGeo=b=>{                                        // a box with cut edges; b=0 gives a plain one
  const h=[D/2,H/2,W/2],p=[],n=[],tri=(a,c,d,m)=>{const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(x[0]*m[0]+x[1]*m[1]+x[2]*m[2]<0)[c,d]=[d,c];p.push(...a,...c,...d);for(let i=0;i<3;i++)n.push(...m)},
    quad=(a,c,d,e,m)=>{tri(a,c,d,m);tri(a,d,e,m)};
  for(let a=0;a<3;a++)for(const s of [1,-1]){const u=(a+1)%3,v=(a+2)%3,q=(i,j)=>{const o=[0,0,0];o[a]=s*h[a];o[u]=i*(h[u]-b);o[v]=j*(h[v]-b);return o},m=[0,0,0];m[a]=s;quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),m)}
  if(b){const r=Math.SQRT1_2;
    for(let a=0;a<3;a++){const u=(a+1)%3,v=(a+2)%3;for(const s of [1,-1])for(const t of [1,-1]){const q=(k,w)=>{const o=[0,0,0];o[a]=k*(h[a]-b);o[u]=s*(h[u]-(w?b:0));o[v]=t*(h[v]-(w?0:b));return o},m=[0,0,0];m[u]=s*r;m[v]=t*r;quad(q(-1,0),q(1,0),q(1,1),q(-1,1),m)}}
    for(const x of [1,-1])for(const y of [1,-1])for(const z of [1,-1])tri([x*h[0],y*(h[1]-b),z*(h[2]-b)],[x*(h[0]-b),y*h[1],z*(h[2]-b)],[x*(h[0]-b),y*(h[1]-b),z*h[2]],[x*.577,y*.577,z*.577])}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));return g};
// Everything that is not a domino is built from rounded limbs and boxes in one mesh.
const Kit=()=>{
  const p=[],n=[],c=[],ix=[];let F=[0,0,0,1];
  const put=(x,y,z,a,b,d,k)=>{const [ox,oy,oz,h,s=1]=F,co=Math.cos(h||0),si=Math.sin(h||0);p.push(ox+(x*co-z*si)*s,oy+y*s,oz+(x*si+z*co)*s);n.push(a*co-d*si,b,a*si+d*co);c.push(k.r,k.g,k.b);return p.length/3-1};
  const col=k=>typeof k==='string'?T.lin(k):k;
  const limb=(a,b,r0,r1,k,flat=1)=>{                       // two balls and the skin between them
    k=col(k);const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L=Math.hypot(...d)||1e-6,w=d.map(v=>v/L),t=Math.abs(w[1])<.9?[0,1,0]:[1,0,0],u=[w[1]*t[2]-w[2]*t[1],w[2]*t[0]-w[0]*t[2],w[0]*t[1]-w[1]*t[0]],ul=Math.hypot(...u);u.forEach((v,i)=>u[i]=v/ul);
    const v=[w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]],sl=clamp((r0-r1)/L,-.95,.95),a0=Math.asin(sl),N=14,rows=[];
    for(let i=0;i<=5;i++){const q=-PI/2+(a0+PI/2)*i/5;rows.push([0,q,r0])}for(let i=0;i<=5;i++){const q=a0+(PI/2-a0)*i/5;rows.push([L,q,r1])}
    const s0=p.length/3;for(const [at,q,r] of rows)for(let j=0;j<=N;j++){const f=j/N*TAU,cx=Math.cos(q)*Math.cos(f),cy=Math.cos(q)*Math.sin(f)*flat,cz=Math.sin(q);
      const m=[0,1,2].map(i=>u[i]*cx+v[i]*cy+w[i]*cz);put(a[0]+w[0]*at+m[0]*r,a[1]+w[1]*at+m[1]*r,a[2]+w[2]*at+m[2]*r,m[0],m[1],m[2],k)}
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<N;j++){const q=s0+i*(N+1)+j;ix.push(q,q+1,q+N+1,q+1,q+N+2,q+N+1)}};
  const box=(x,y,z,w,h,d,k,rot=0)=>{k=col(k);const co=Math.cos(rot),si=Math.sin(rot);
    for(let a=0;a<3;a++)for(const s of [1,-1]){const e=[w/2,h/2,d/2],u=(a+1)%3,v=(a+2)%3,m=[0,0,0];m[a]=s;const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const o=[0,0,0];o[a]=s*e[a];o[u]=i*e[u];o[v]=j*e[v];return put(x+o[0]*co-o[2]*si,y+o[1],z+o[0]*si+o[2]*co,m[0]*co-m[2]*si,m[1],m[0]*si+m[2]*co,k)});ix.push(q[0],q[1],q[2],q[0],q[2],q[3])}};
  return {limb,box,at(...f){F=f},geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);return g}}};
const SKIN=['#c98a62','#8a5637','#e6b089','#5e3a26','#d59a70'],HAIR=['#1d1512','#3a2417','#0f0d0d','#6b3f1f','#b98b4e'];
const person=(k,pose,i,top,legs)=>{
  const sk=SKIN[i%5],hr=HAIR[(i*3+1)%5],sole='#f1ece2',shoe=['#d8352a','#f3efe6','#1d4fd0','#22252b'][i%4];let j;
  if(pose==='cross')j={hip:[0,3,0],ch:[1.2,11.6,0],nk:[1.5,14.4,0],hd:[2.2,17.4,0],kn:[[6.4,3,7.4],[6.4,3,-7.4]],an:[[5.4,1.5,-1.6],[3.6,1.5,2.2]],el:[[2.8,7.4,6.2],[2.8,7.4,-6.2]],ha:[[7,5,5.4],[7,5,-5.4]]};
  else if(pose==='hug')j={hip:[0,3,0],ch:[-.5,12,0],nk:[0,14.8,0],hd:[.8,17.8,0],kn:[[7,10,2.4],[7,10,-2.4]],an:[[8.6,1.6,2.4],[8.6,1.6,-2.4]],el:[[4,7.6,5.4],[4,7.6,-5.4]],ha:[[8.6,7.6,1],[8.6,7.2,-1]]};
  else if(pose==='kneel')j={hip:[-4.4,4.6,0],ch:[1.8,11.6,0],nk:[3.6,13.8,0],hd:[5.4,16.2,0],kn:[[3.2,1.7,3.2],[3.2,1.7,-3.2]],an:[[-5.4,1.4,3],[-5.4,1.4,-3]],el:[[6.4,7.4,5],[5,6.6,-4.8]],ha:[[11,3.6,3.4],[5.4,.9,-4.6]]};
  else j={hip:[0,17.6,0],ch:[.2,26.4,0],nk:[.4,29.2,0],hd:[1,32.2,0],kn:[[.8,9.4,2.6],[.4,9.4,-2.6]],an:[[-.3,1.6,3],[.2,1.6,-3]],el:[[-1.4,22,7],[-1.4,22,-7]],ha:pose==='lift'?[[6,27,4],[6,27.6,-3.4]]:[[1.2,18.6,3.8],[1.2,18.6,-3.8]]};
  if(pose==='lift')j.el=[[3,23,6],[3,23,-6]];
  const up=(a,b,t)=>a.map((v,q)=>mix(v,b[q],t));
  k.limb([j.hip[0],j.hip[1]+.2,1],[j.hip[0],j.hip[1]+.2,-1],2.9,2.9,legs);k.limb(j.hip,up(j.hip,j.ch,.55),2.95,3,top);k.limb(up(j.hip,j.ch,.5),j.ch,3.1,3.2,top);k.limb([j.ch[0],j.ch[1]+.5,2.5],[j.ch[0],j.ch[1]+.5,-2.5],2.1,2.1,top);
  k.limb(j.ch,j.nk,1.5,1.25,sk);k.limb([j.hd[0]+.25,j.hd[1]-.55,0],[j.hd[0],j.hd[1]+.5,0],1.72,2.05,sk);k.limb([j.hd[0]+1.85,j.hd[1]-.25,0],[j.hd[0]+2.05,j.hd[1]-.5,0],.24,.3,sk);
  for(const s of [1,-1])k.limb([j.hd[0]-.1,j.hd[1],s*1.95],[j.hd[0]-.1,j.hd[1]-.4,s*1.9],.42,.35,sk);
  for(const s of [1,-1])k.limb([j.hd[0]+1.78,j.hd[1]+.28,s*.72],[j.hd[0]+1.8,j.hd[1]+.1,s*.72],.2,.2,'#1a1210');
  k.limb([j.hd[0]-.75,j.hd[1]+.75,0],[j.hd[0]-.15,j.hd[1]+1.15,0],2.0,1.95,hr);if(i%2)k.limb([j.hd[0]-1.1,j.hd[1]+.2,0],[j.hd[0]-1.6,j.hd[1]-3.2,0],1.75,1.2,hr);else k.limb([j.hd[0]-1,j.hd[1]+.2,0],[j.hd[0]-.9,j.hd[1]-.7,0],1.65,1.4,hr);
  for(const s of [0,1]){const z=s?-1:1,sh=[j.ch[0],j.ch[1]+.6,z*3.6];k.limb([j.hip[0],j.hip[1],z*1.9],j.kn[s],2.25,1.65,legs);k.limb(j.kn[s],j.an[s],1.65,1.0,legs);
    const a=j.an[s],f=pose==='kneel'?[a[0]-2.2,a[1]-.3,a[2]]:pose==='cross'?[a[0]+.6,a[1]-.4,a[2]+(s?2.2:-2.2)]:[a[0]+2.6,.95,a[2]+z*.4];k.limb([a[0]-.2,a[1]-.55,a[2]],f,1.0,.85,shoe);
    k.limb(sh,j.el[s],1.55,1.2,top);k.limb(j.el[s],up(j.el[s],j.ha[s],.35),1.2,1.1,top);k.limb(up(j.el[s],j.ha[s],.3),j.ha[s],.85,.62,sk);const h=j.ha[s];k.limb(h,[h[0]+1.1,h[1]-.35,h[2]-z*.2],.72,.4,sk)}};

WORLDS.push({key:'dominoes',label:'Dominoes',bg:'#4a2a12',fg:'#fff8ea',on:'#4a2a12',plan,make(el,P){
  const box=T.el('div','dominoes',null,el),st=T.stage(box,{fov:40,shadows:false}),{r,cam}=st,W0=el.clientWidth||innerWidth,H0=el.clientHeight||innerHeight;
  r.autoClear=false;r.outputEncoding=THREE.LinearEncoding;r.setClearColor(0,0);
  const canvas=st.canvas;canvas.style.touchAction='none';
  // Pictures that a falling field turns up: words drawn small, one dot a domino.
  const pc=document.createElement('canvas'),px=pc.getContext('2d',{willReadFrequently:true});
  const pic=(text,c,rw)=>{if(!text||c<14||rw<7)return (j,k)=>Math.min(j,k,c-1-j,rw-1-k)===1||(c>8&&rw>4&&(j+k)%4===0&&Math.min(j,k,c-1-j,rw-1-k)>2);
    const S=10,big=rw>=12,m=big?Math.max(1,Math.round(rw*.09)):1,iw=(c-2*m)*S*COL/PIT,ih=(rw-2*m)*S;pc.width=c*S*COL/PIT;pc.height=rw*S;px.fillStyle='#000';px.fillRect(0,0,pc.width,pc.height);px.fillStyle='#fff';px.textAlign='center';px.textBaseline='alphabetic';
    px.font='850 100px Anybody,"Arial Black",Arial';let q=px.measureText(text);const cap=q.actualBoundingBoxAscent||72,sx=iw/q.width,sy=ih/cap,s=Math.min(sx,sy);const kx=Math.min(sx,s*1.25),ky=Math.min(sy,s*1.9);
    px.save();px.translate(pc.width/2,pc.height/2+cap*ky/2);px.scale(kx,ky);px.fillText(text,0,0);px.restore();const d=px.getImageData(0,0,pc.width,pc.height).data,w=pc.width,cw=S*COL/PIT;
    return (j,k)=>{let a=0;for(let y=1;y<S;y+=2)for(let x=1;x<S;x+=2)a+=d[(Math.floor((k*S+y))*w+Math.floor(j*cw+x*COL/PIT))*4];return a>25*255*.5}};
  const g=plan(P,W0/H0,pic),N=g.N,bk=bake(g);
  let stepT=g.dt;const reduced=T.reduced;

  // ---------------------------------------------------------------- the daily chart, laid from the same dominoes
  // Past two hundred days a bar for each would not fit in the hall, so a bar is a week.
  const days=P.last-P.from+1,bin=days>200?7:1,wk0=P.from-T.dow(P.from),piles=bin>1?P.weeks:P.days,barAt=new Map(piles.map((b,i)=>[b.k,i])),barOf=P.days.map(d=>barAt.get(bin>1?wk0+Math.floor((d.k-wk0)/7)*7:d.k)),barN=piles.map(()=>0);g.cnt.forEach((c,i)=>barN[barOf[i]]+=c);
  const span=bin>1?Math.floor((P.last-wk0)/7)+1:days,slotOf=k=>bin>1?Math.floor((k-wk0)/7):k-P.from,maxC=Math.max(...barN);let ck=1,best=9;const asp=clamp(W0/H0,.5,1.7);
  for(let k=1;k<=24;k++){const w=span*(k*1.03+Math.max(.07,k*.12)),h=Math.ceil(maxC/k)*.168,e=Math.abs(Math.log(w/h/(asp*.95)));if(e<best){best=e;ck=k}}
  const chH=Math.ceil(maxC/ck)*.168,cw0=ck*1.03+Math.max(.07,ck*.12),cw=clamp(chH*asp*1.2/span,cw0,cw0*1.4),chW=span*cw,chx=d=>(slotOf(d)+.5)*cw-chW/2,chz=chH/2;
  const cpos=new Float32Array(N*4);{const seen=new Int32Array(piles.length);for(let i=0;i<N;i++){const d=g.day[i],j=seen[barOf[d]]++;cpos.set([chx(P.days[d].k)+(j%ck-(ck-1)/2)*1.03,.25,chz-.1-Math.floor(j/ck)*.168,((P.days[d].k-P.from)/days)*1.5+Math.random()*.25+j/maxC*.7],i*4)}}

  const clear=(w,h)=>w>=1000?{l:w*.235,r:w-30,t:78,b:h-164}:{l:14,r:w-14,t:w<500?248:236,b:h-(w<500?206:158)};

  // ---------------------------------------------------------------- the sessions chart: a bar for each big session, built day by day
  // Half the time goes by the calendar and half by the count, so a quiet month does not drag and a wild day is not over in a blink.
  const bySize=[...P.sessions].sort((a,b)=>b.t-a.t),sCount=new Map();for(let i=0;i<N;i++)sCount.set(g.ses[i],(sCount.get(g.ses[i])||0)+1);
  // What each piece stands for in real tokens, so that a session's running total agrees with the data and not with rounded pieces.
  const worth=new Float64Array(N);{const at=new Map(),owed=new Map(),lastOf=new Map(),key=(d,s)=>d*1e5+s;for(let i=0;i<N;i++){const k=key(P.days[g.day[i]].k,g.ses[i]);(at.get(k)||at.set(k,[]).get(k)).push(i);lastOf.set(g.ses[i],i)}
    for(const q of [...P.rows].sort((a,b)=>a.d-b.d)){const l=at.get(key(q.d,q.s)),t=q.t+(owed.get(q.s)||0);if(l){for(const i of l)worth[i]=t/l.length;owed.set(q.s,0)}else owed.set(q.s,t)}
    for(const [k,t] of owed)if(lastOf.has(k))worth[lastOf.get(k)]+=t}
  const bz=Math.max(g.z1,chz),boardW=300,growT=days>40?11:days>8?9:7,FLYS=1.5,startAt=i=>.5+growT*(.5*(P.days[g.day[i]].k-P.from+(i-first0[g.day[i]])/g.cnt[g.day[i]])/days+.5*i/N),first0=[];{let q=0;for(const c of g.cnt){first0.push(q);q+=c}}
  const sessClear=()=>vw>=1000?{l:Math.max(470,vw*.33),r:vw-36,t:84,b:tools.offsetTop-10}:{l:16,r:vw-16,t:vw<500?282:262,b:tools.offsetTop-10};
  const spos=new Float32Array(N*4),sl={w:60,h:60,x:0,z:100,rows:[]};
  const laySessions=()=>{const A=sessClear(),K=Math.min(bySize.length,Math.max(3,Math.min(9,Math.floor((A.b-A.t)/44)-1))),rest=bySize.slice(K),lab=vw<500?21:vw<1500?25:31,n=K+(rest.length?1:0),ids=new Map(bySize.map((q,i)=>[q.k,Math.min(i,K)]));
    const count=new Int32Array(n);for(const [k,c] of sCount)count[ids.get(k)]+=c;const mx=Math.max(...count);let hh=1,best=0;
    for(let k=1;k<90;k++){const u=Math.min((A.r-A.l)/(Math.ceil(mx/k)*1.03),(A.b-A.t-n*lab)/(n*k*.168));if(u>best){best=u;hh=k}}
    const pitch=hh*.168+lab/best;Object.assign(sl,{w:Math.ceil(mx/hh)*1.03,h:n*pitch,hh,ppu:best});sl.z=Math.min(HALL.zn-4-(vh-A.b)/best-sl.h/2,bz+22+sl.h/2);
    const x0=-sl.w/2,z0=sl.z-sl.h/2,seen=new Int32Array(n);sl.rows=[...count].map((c,i)=>({s:i<K?bySize[i]:null,rest:rest.length,x:x0,z:z0+i*pitch}));sl.row=ids;
    for(let i=0;i<N;i++){const q=ids.get(g.ses[i]),j=seen[q]++;spos.set([x0+(Math.floor(j/hh)+.5)*1.03,.25,z0+(q+1)*pitch-.1-(j%hh)*.168,startAt(i)+(i*.618%1)*.16],i*4)}};

  // ---------------------------------------------------------------- uniforms and the picture's stages
  const u={uSun:{value:SUN},uSunC:{value:new THREE.Color(4.3,3.15,1.95)},uSky:{value:1},uNow:{value:0},uStep:{value:stepT},uUp:{value:-1},uChart:{value:0},uPrev:{value:0},uBack:{value:0},uFly:{value:new THREE.Vector2(1.1,3)},uTh:{value:PROFILE},uBake:{value:null},uBakeSz:{value:new THREE.Vector2(bk.tw,bk.th)},
    uS0:{value:null},uS1:{value:null},uM0:{value:new THREE.Matrix4()},uM1:{value:new THREE.Matrix4()},uRef:{value:null},uRes:{value:new THREE.Vector2()},uIv:{value:T.lin('#fff1d8')},uT:{value:0},uPx:{value:900},uEye:{value:cam.position},uSeed:{value:0}};
  const tex=new THREE.DataTexture(bk.data,bk.tw,bk.th,THREE.RGBAFormat,THREE.FloatType);tex.minFilter=tex.magFilter=THREE.NearestFilter;u.uBake.value=tex;
  const mat=(v,f,o={},x={})=>new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...u,...x},extensions:{derivatives:true},...o}),up1={uMir:{value:1}},dn={uMir:{value:-1}};
  const attr=(a,n)=>new THREE.InstancedBufferAttribute(a,n);
  const iP=new Float32Array(N*4),iS=new Float32Array(N*4),iB=new Float32Array(N*4),iC=new Uint8Array(N*4),fall=new Float32Array(N).fill(1e9),R=rng(3);
  const cols=new Map(P.sessions.map((s,i)=>[s.k,new THREE.Color(PAL[i%PAL.length]).offsetHSL(i>=PAL.length?(i%3-1)*.02:0,0,i>=PAL.length?((i>>4)%3-1)*.06:0)]));
  for(let i=0;i<N;i++){const k=g.kind[i],c=cols.get(g.ses[i]);iP.set([g.X[i],k===2?g.Y[i]:k===1?g.Y[i]+D/2:g.Y[i],g.Z[i],g.A[i]],i*4);iS.set([g.rest[i],k,R(),g.key[i]/g.total*.92+(k===2?g.Y[i]*.0016:0)],i*4);iB.set([bk.start[i],0,g.dens[i],0],i*4);iC.set([c.r*255,c.g*255,c.b*255,g.back[i]*255],i*4)}
  const inst={iP:attr(iP,4),iQ:attr(g.Q0,4),iS:attr(iS,4),iB:attr(iB,4),iC:new THREE.InstancedBufferAttribute(iC,4,true),iG:attr(cpos.slice(),4),iH:attr(cpos.slice(),4),iF:attr(fall,1)};inst.iF.setUsage(THREE.DynamicDrawUsage);
  const many=geo=>{const q=new THREE.InstancedBufferGeometry();q.setAttribute('position',geo.attributes.position);q.setAttribute('normal',geo.attributes.normal);for(const k in inst)q.setAttribute(k,inst[k]);q.instanceCount=N;return q};
  const fancy=many(boxGeo(.024)),plain=many(boxGeo(0)),mesh=(geo,m,s)=>{const o=new THREE.Mesh(geo,m);o.frustumCulled=false;s.add(o);return o};
  const main=st.scene,mirror=new THREE.Scene(),shadow=new THREE.Scene();
  const floorG=new THREE.PlaneGeometry(HALL.x*2,HALL.zn-HALL.zw);floorG.rotateX(-PI/2);floorG.translate(0,0,(HALL.zn+HALL.zw)/2);
  const hallG=new THREE.BoxGeometry(HALL.x*2,HALL.y+4,HALL.zn-HALL.zw);hallG.translate(0,HALL.y/2-2,(HALL.zn+HALL.zw)/2);
  const hall=mesh(hallG,mat(HALL_V,HALL_F,{side:THREE.BackSide}),main);mesh(floorG,mat(FLOOR_V,FLOOR_F),main);
  mesh(fancy,mat(DOM_V,DOM_F,{side:THREE.DoubleSide},up1),main);mesh(plain,mat(DOM_V,DOM_F,{side:THREE.DoubleSide},dn),mirror);
  const sm=mat(SHAD_V,SHAD_F,{side:THREE.DoubleSide});mesh(plain,sm,shadow);

  // ---------------------------------------------------------------- builders, ladder, boxes
  const kit=Kit(),bx=Math.max(g.x1,chW/2)+0,bz0=Math.min(g.z0,-chH/2),face=(x,z)=>Math.atan2((g.z0+g.z1)/2*.3-z,0-x);
  const seat=(pose,x,z,i,top,legs,h=face(x,z))=>{kit.at(x,0,z,h);person(kit,pose,i,top,legs)};
  const first={x:g.X[0],z:g.Z[0]},phone=W0/H0<.8;
  seat('cross',bx+15,bz-22,0,'#e9e2d2','#2b3b57');seat('hug',bx+17,bz-40,1,'#d9482b','#4a5568');
  seat('cross',-bx-17,bz0+30,2,'#2f6f63','#c9b48c');seat('kneel',-bx-13,(g.z0+g.z1)/2+8,3,'#e8b23a','#27303f');
  seat('hug',bx*.25,bz0-20,4,'#f0ece4','#35507a');seat('cross',bx*.25-15,bz0-21,5,'#7d3fa8','#2c2f36');
  {const x=bx+24,z=(bz0+bz)/2-14,h=PI;kit.at(x,0,z,h);const w='#d9dde0',y='#f2b51d';                               // step ladder with someone on it
    for(const s of [1,-1]){kit.limb([6.5,0,s*5],[0,44,s*3.4],.5,.45,y);kit.limb([-8,0,s*5],[0,44,s*3.2],.45,.4,w)}
    for(let i=1;i<7;i++)kit.box(6.5-6.5*i*6.2/44,i*6.2,0,2.6,.5,9.6-i*.5,i%2?w:w);kit.box(0,44.2,0,4,.8,7.6,y);
    kit.at(x-3.4,18.8,z,h);person(kit,'lift',6,'#c93a4e','#2f3a4a')}
  const crate=(x,z,h,k,n)=>{kit.at(x,0,z,h);kit.box(0,.3,0,11,.6,8,k);for(const s of [1,-1]){kit.box(s*5.3,2.9,0,.5,5.8,8,k);kit.box(0,2.9,s*3.8,11,5.8,.5,k);kit.box(0,5.7,s*3.95,11.7,.55,.75,'#f3eee2');kit.box(s*5.5,5.7,0,.75,.55,8.6,'#f3eee2');kit.box(0,3,s*4.08,4.6,2,.12,'#f3eee2');for(let i=0;i<5;i++)kit.box(-1.5+i*.75,3,s*4.16,.22,1.2,.1,PAL[i]);kit.box(s*5.6,4.2,0,.14,.7,2.6,'#2a1c12')}const q=rng(n);for(let i=0;i<46;i++)kit.box((q()-.5)*9,3.4+q()*2.1,(q()-.5)*6.4,.95,.17,.5,new THREE.Color(PAL[Math.floor(q()*9)]).convertSRGBToLinear(),q()*6)};
  crate(bx+13,bz-2,.4,'#d8d4c8',5);crate(-bx-15,bz0+8,-.3,'#3a78b8',9);crate(bx*.25+18,bz0-20,.2,'#c9553a',12);
  const strewn=rng(21);for(const [x,z] of [[bx+10,bz+6],[-bx-10,bz0+14]])for(let i=0;i<0;i++)strewn();
  const propG=kit.geo();mesh(propG,mat(PROP_V,PROP_F,{side:THREE.DoubleSide},up1),main);mesh(propG,mat(PROP_V,PROP_F,{side:THREE.DoubleSide},dn),mirror);
  mesh(propG,mat(`varying float vY;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,SHAD_F,{side:THREE.DoubleSide}),shadow);

  // The fingertip that starts it
  const hk=Kit(),fs=SKIN[0];hk.limb([-.17,0,0],[-1.0,.10,0],.155,.18,fs);hk.limb([-1.0,.10,0],[-1.75,.30,.02],.18,.21,fs);hk.limb([-.13,.10,0],[-.2,.115,0],.10,.10,'#eac3aa',.6);
  for(let i=1;i<4;i++){const z=i*.36;hk.limb([-1.85,.25,z],[-1.28,-.08,z],.2,.18,fs);hk.limb([-1.28,-.08,z],[-1.5,-.36,z],.18,.16,fs)}
  hk.limb([-1.95,.24,.1],[-3.1,.34,.3],.33,.42,fs);hk.limb([-1.95,.2,.95],[-3.1,.3,.75],.3,.4,fs);hk.limb([-2.3,0,-.1],[-1.55,-.42,-.12],.24,.17,fs);hk.limb([-3.1,.32,.5],[-4.6,.75,.6],.44,.46,fs);hk.limb([-4.3,.68,.6],[-9.5,2.4,1.2],.66,1.0,'#e2321d');hk.limb([-4.25,.66,.58],[-4.6,.77,.62],.72,.72,'#c02814');
  const handG=hk.geo(),hands=[];for(const [s,o] of [[main,up1],[mirror,dn],[shadow,null]]){const m=mesh(handG,mat(o?PROP_V:`void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,o?PROP_F:SHAD_F,{side:THREE.DoubleSide},o||{}),s);m.rotation.y=-g.A[0];hands.push(m)}

  // ---------------------------------------------------------------- tape labels and chart lettering
  const cell=new Map(),ck2=(x,z)=>Math.floor(x)+','+Math.floor(z);for(let i=0;i<N;i++){const k=ck2(g.X[i],g.Z[i]);cell.set(k,1)}
  for(const q of g.groups)for(let a=0;a<q.h*.6+q.r;a++)for(let b=-3;b<=3;b++)cell.set(ck2(q.x+q.dir*a,q.z+b),1);
  const free=(x,z,w,h)=>{for(let a=-w/2-.6;a<=w/2+.6;a+=.5)for(let b=-h/2-1.1;b<=h/2+.5;b+=.4)if(cell.has(ck2(x+a,z+b)))return false;return true};
  const decals=(list,cwPx,chPx,draw)=>{const cn=Math.max(1,Math.floor(2048/cwPx)),rn=Math.ceil(list.length/cn),c=document.createElement('canvas');c.width=2048;c.height=Math.max(1,rn*chPx);const x=c.getContext('2d'),pos=[],uv=[],aa=[],ix=[];
    list.forEach((o,i)=>{const X=i%cn*cwPx,Y=Math.floor(i/cn)*chPx;x.save();x.translate(X,Y);draw(x,o);x.restore();const w=o.w/2,h=o.h/2,s=pos.length/3,co=Math.cos(o.rot||0),si=Math.sin(o.rot||0);
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(o.x+a*w*co-b*h*si,.02,o.z+a*w*si+b*h*co);uv.push((X+(a+1)/2*(o.pw||cwPx))/2048,1-(Y+(b+1)/2*chPx)/c.height);aa.push(o.a||0,0)}ix.push(s,s+2,s+1,s,s+3,s+2)});
    const t=new THREE.CanvasTexture(c);t.anisotropy=8;const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));q.setAttribute('aA',new THREE.Float32BufferAttribute(aa,2));q.setIndex(ix);return {q,t}};
  const keepA={transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,side:THREE.DoubleSide};
  const tapeK={value:1},labs=[],byDay=P.days.map(()=>[]);for(const p of g.pieces)byDay[p.day].push(p);
  {const begin=new Int32Array(P.days.length).fill(-1);for(let i=0;i<N;i++)if(begin[g.day[i]]<0)begin[g.day[i]]=i;
   const least=[...g.cnt].sort((a,b)=>b-a)[800]||0;       // a texture holds some eight hundred labels, so a longer history labels its bigger days
   P.days.forEach((d,j)=>{const c=g.cnt[j];if(!c||least&&c<=least)return;const big=c>99,w=big?11:7.4,h=big?1.7:1.15,main=byDay[j].find(p=>p.type!=='line'),spots=[];
     if(main&&main.x!==undefined)for(const s of [1,-1])for(const a of [0,-.5,.5])for(const e of [1.6,2.6])spots.push([main.x+a*(main.r||4),main.z+s*((main.rz||5)+h/2+e)]);
     for(const f of [.5,.3,.7,.15,.85]){const i=begin[j]+Math.floor(c*f);for(const s of [1,-1])for(const e of [1.5,2.4,3.6])spots.push([g.X[i],g.Z[i]+s*(e+h/2)])}
     const q=spots.find(([x,z])=>free(x,z,w,h));if(!q)return;for(let a=-w/2;a<=w/2;a+=.5)for(let b=-h/2;b<=h/2;b+=.5)cell.set(ck2(q[0]+a,q[1]+b),1);labs.push({x:q[0],z:q[1],w,h,d:j,rot:(R()-.5)*.05,big})})}
  const tape=decals(labs,512,79,(x,o)=>{const d=P.days[o.d],w=512,h=79;x.fillStyle='#f6f1e4';x.beginPath();x.moveTo(5,3);for(let i=0;i<8;i++)x.lineTo(i%2?3:8,3+i*10.4);x.lineTo(w-4,h-3);for(let i=0;i<8;i++)x.lineTo(i%2?w-3:w-9,h-3-i*10.4);x.fill();
    x.fillStyle='#1f1a16';x.textBaseline='middle';x.font='700 50px "Instrument Sans",Arial';x.fillText(T.date(d.k),24,h/2+3);x.textAlign='right';x.font='500 50px "Instrument Sans",Arial';x.fillText(T.tok(d.t),w-24,h/2+3)});
  mesh(tape.q,mat(TAPE_V,TAPE_F,keepA,{map:{value:tape.t},uK:tapeK,uKind:{value:0}}),main).renderOrder=2;
  const inkK={value:0},ch=[];{const A=clear(W0,H0),ppu=Math.min((A.r-A.l)/chW,(A.b-A.t)/(chH*1.15)),fs=clamp(17/ppu,chW*.012,chW*.075),lw=fs*7;let lx=-1e9;
    if(days>31){let m='';for(let d=P.from;d<=P.last;d++){const n=T.date(d,{day:undefined});if(n!==m&&chx(d)-lx>fs*2.6){m=n;lx=chx(d);ch.push({x:chx(d)+lw/2-fs*.2,z:chz+fs*1.1,w:lw,h:fs*1.25,s:n,left:1})}}}
    else for(const d of P.days)if(days<8||(d.k-P.from)%7===0)ch.push({x:chx(d.k),z:chz+fs*1.1,w:lw,h:fs*1.25,s:T.date(d.k,days<8&&cw>fs*5.4?{weekday:'short'}:{})});
    const peaks=[...piles].sort((a,b)=>b.t-a.t),done=[];for(const d of peaks){if(done.length>=(days>31?7:6))break;const X=chx(d.k);if(days>31&&X-lw*.97<chx(P.from)-fs*1.2)continue;const h=Math.ceil(barN[piles.indexOf(d)]/ck)*.168;if(done.some(q=>Math.abs(q[0]-X)<lw*(days>31?.95:.42)&&Math.abs(q[1]-h)<fs*1.7)||days>31&&piles.some(e=>{const x=chx(e.k),t=Math.ceil(barN[piles.indexOf(e)]/ck)*.168;return x<X-.6&&x>X-lw*.97&&t>h-fs*1.1}))continue;done.push([X,h]);ch.push({x:X-(days>31?lw*.5:0),z:chz-h-fs*(days>31?.1:.95),w:lw,h:fs*1.25,s:days>31?(bin>1?'Week of ':'')+T.date(d.k)+'  '+T.tok(d.t):T.tok(d.t),right:days>31})}}
  const chart=decals(ch,512,91,(x,o)=>{x.fillStyle='#2b1406';x.textBaseline='middle';x.textAlign=o.left?'left':o.right?'right':'center';x.font='700 66px "Instrument Sans",Arial';x.fillText(o.s,o.left?6:o.right?500:256,48,500)});
  const inkM=mesh(chart.q,mat(TAPE_V,TAPE_F,keepA,{map:{value:chart.t},uK:inkK,uKind:{value:1}}),main);inkM.renderOrder=3;
  const dn1=W0<700?260:520,dust=new Float32Array(dn1*4).map(()=>R()),dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(dn1*3),3));dg.setAttribute('aD',new THREE.BufferAttribute(dust,4));
  const dm=new THREE.Points(dg,mat(DUST_V,DUST_F,{transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));dm.frustumCulled=false;dm.renderOrder=5;main.add(dm);

  // ---------------------------------------------------------------- drawing: shadows, mirror, scene, then the lens
  const HF=THREE.HalfFloatType,opt={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:HF,stencilBuffer:false},rt=(a=1,b=1,o={})=>{const t=new THREE.WebGLRenderTarget(a,b,{...opt,...o});t.texture.generateMipmaps=false;return t};
  const ds={type:THREE.UnsignedByteType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter},s0=rt(2048,2048,ds),s1=rt(2048,2048,ds),ref=rt();
  const ms=r.capabilities.isWebGL2,scene=ms?new THREE.WebGLMultisampleRenderTarget(1,1,opt):rt();if(ms)scene.samples=4;scene.texture.generateMipmaps=false;
  const half=rt(1,1,{depthBuffer:false}),dof=rt(1,1,{depthBuffer:false}),bm=rt(1,1,{depthBuffer:false}),bm2=rt(1,1,{depthBuffer:false}),b1=rt(1,1,{depthBuffer:false}),b2=rt(1,1,{depthBuffer:false}),b3=rt(1,1,{depthBuffer:false}),b4=rt(1,1,{depthBuffer:false});
  u.uS0.value=s0.texture;u.uS1.value=s1.texture;u.uRef.value=ref.texture;
  const ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),null),qs=new THREE.Scene();quad.frustumCulled=false;qs.add(quad);
  const lens={value:new THREE.Vector3(10,0,0)},full={value:new THREE.Vector2()},halfR={value:new THREE.Vector2()},post=(f,x)=>new THREE.ShaderMaterial({vertexShader:QUAD_V,fragmentShader:f,uniforms:x,depthTest:false,depthWrite:false}),v1=t=>({value:t});
  const mBeam=post(BEAM_F,{tA:v1(half.texture),uInv:v1(new THREE.Matrix4()),uEye:u.uEye,uT:u.uT,uSun:u.uSun,uSunC:u.uSunC,uSky:u.uSky,uSeed:u.uSeed}),mBlur=post(BLUR_F,{tA:v1(null),uD:v1(new THREE.Vector2())}),mBright=post(BRIGHT_F,{tA:v1(half.texture),uD:v1(new THREE.Vector2())}),
    mHalf=post(HALF_F,{tA:v1(scene.texture),uLens:lens,uRes:full}),mDof=post(DOF_F,{tA:v1(half.texture),uRes:halfR,uMax:v1(0)}),
    mLast=post(LAST_F,{tA:v1(scene.texture),tB:v1(dof.texture),tC:v1(bm.texture),tD:v1(b1.texture),tE:v1(b3.texture),uLens:lens,uRes:full,uSunP:v1(new THREE.Vector2()),uFlare:v1(0),uAsp:v1(1),uSeed:u.uSeed,uExp:v1(1),uShade:v1(1),uShadeX:v1(.4)});
  const sun0=u.uSunC.value.clone();let calmK=0;
  // the beam pass needs plain distance, which the half-size copy swaps for blur, so it reads the full picture
  mBeam.uniforms.tA.value=scene.texture;
  const pass=(m,t)=>{quad.material=m;r.setRenderTarget(t);r.render(qs,ortho)},blur=(a,b,w,h)=>{mBlur.uniforms.tA.value=a.texture;mBlur.uniforms.uD.value.set(1/w,0);pass(mBlur,b);mBlur.uniforms.tA.value=b.texture;mBlur.uniforms.uD.value.set(0,1/h);pass(mBlur,a)};
  const sc0=new THREE.OrthographicCamera(-1,1,1,-1,1,600),sc1=new THREE.OrthographicCamera(-1,1,1,-1,1,900),biasM=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
  const aimSun=(c,t,x,z,rad,mtx)=>{const q=rad*2/2048;c.left=c.bottom=-rad;c.right=c.top=rad;c.updateProjectionMatrix();const a=new THREE.Vector3(x,0,z).addScaledVector(SUN,300);c.position.copy(a);c.up.set(0,1,0);c.lookAt(x,0,z);c.updateMatrixWorld();
    // move in whole dots, or the edges of the shadows crawl
    const v=new THREE.Vector3(0,0,0).applyMatrix4(c.matrixWorldInverse),fx=v.x-Math.round(v.x/q)*q,fy=v.y-Math.round(v.y/q)*q;c.translateX(fx);c.translateY(fy);c.updateMatrixWorld();mtx.multiplyMatrices(biasM,c.projectionMatrix).multiply(c.matrixWorldInverse);
    r.setRenderTarget(t);r.setClearColor(0xffffff,1);r.clear();r.render(shadow,c);r.setClearColor(0,0)};
  let vw=1,vh=1,wideAt=-9;
  const size=(w,h)=>{vw=w;vh=h;st.size(w,h);const p=Math.min(Math.min(devicePixelRatio,2)*T.q,Math.sqrt(3.7e6/Math.max(1,w*h))),a=Math.max(2,Math.round(w*p)),b=Math.max(2,Math.round(h*p)),d=n=>[Math.max(1,Math.round(a/n)),Math.max(1,Math.round(b/n))];
    scene.setSize(a,b);ref.setSize(...d(1.5));half.setSize(...d(2));dof.setSize(...d(2));bm.setSize(...d(4));bm2.setSize(...d(4));b1.setSize(...d(4));b2.setSize(...d(4));b3.setSize(...d(14));b4.setSize(...d(14));
    full.value.set(a,b);halfR.value.set(half.width,half.height);u.uRes.value.set(a,b);u.uPx.value=b/(2*Math.tan(cam.fov*PI/360));mLast.uniforms.uAsp.value=w/h;mLast.uniforms.uShadeX.value=w<760?1.2:Math.max(.36,560/w);mLast.uniforms.uShade.value=1-(w<760?230:150)/h;drawStrip();if(chartT>=0&&kind==='s'){laySessions();inst.iG.array.set(spos);inst.iG.needsUpdate=true}};
  const sp=new THREE.Vector3(),sunGlass=e=>{const t=(HALL.zw-e.z)/SUN.z,x=e.x+SUN.x*t,y=e.y+SUN.y*t,i=clamp(Math.round(x/66),-3,3),X=Math.abs(x-i*66);return clamp((22-X)/3)*clamp((y-24)/4)*clamp((176-y)/6)};
  let flare=0,focus=1;
  const draw=(dt,time)=>{
    u.uSeed.value=reduced?0:time%7;const f=shot.look,rad=clamp(shot.dist*1.05,13,46);
    aimSun(sc0,s0,f.x,f.z,rad,u.uM0.value);
    const R1=Math.max(bx+34,(bz-bz0)/2+40);if(time-wideAt>.03||time<wideAt){wideAt=time;aimSun(sc1,s1,0,(g.z0+g.z1)/2,R1,u.uM1.value)}
    r.setRenderTarget(ref);r.clear();r.render(mirror,cam);r.setRenderTarget(scene);r.clear();r.render(main,cam);
    pass(mHalf,half);mDof.uniforms.uMax.value=lens.value.z*half.height;pass(mDof,dof);
    mBeam.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);pass(mBeam,bm);blur(bm,bm2,bm.width,bm.height);
    mBright.uniforms.uD.value.set(.5/half.width,.5/half.height);pass(mBright,b1);blur(b1,b2,b1.width,b1.height);mBlur.uniforms.tA.value=b1.texture;mBlur.uniforms.uD.value.set(1.5/b1.width,0);pass(mBlur,b3);blur(b3,b4,b3.width,b3.height);blur(b3,b4,b3.width*.55,b3.height*.55);
    sp.copy(cam.position).addScaledVector(SUN,200).project(cam);const vis=sp.z<1&&Math.abs(sp.x)<1.25&&Math.abs(sp.y)<1.3?sunGlass(cam.position)*clamp((1.3-Math.max(Math.abs(sp.x),Math.abs(sp.y)))*3):0;flare+=(vis-flare)*(1-Math.exp(-dt*7));mLast.uniforms.uFlare.value=flare;mLast.uniforms.uSunP.value.set(sp.x*.5+.5,sp.y*.5+.5);
    pass(mLast,null)};

  // ---------------------------------------------------------------- the camera
  // Where the front of the wave is at every moment, and a calmer copy of it for the camera to ride on.
  let endI=0;const HZ=40,tn=Math.ceil(g.total*HZ)+1,trk=new Float32Array(tn*3),trkI=new Int32Array(tn);{let e=0;for(let i=0;i<N;i++)if(g.key[i]>=g.key[e])e=i;endI=e;const path=[];for(let i=e;i>=0;i=g.par[i])path.push(i);path.reverse();let j=0;
    for(let k=0;k<tn;k++){const t=k/HZ;while(j<path.length-1&&g.key[path[j+1]]<=t)j++;const a=path[j],b=path[Math.min(j+1,path.length-1)],w=b===a?0:clamp((t-g.key[a])/Math.max(1e-6,g.key[b]-g.key[a]));trkI[k]=a;trk[k*3]=mix(g.X[a],g.X[b],w);trk[k*3+1]=mix(g.Z[a],g.Z[b],w);trk[k*3+2]=g.kind[a]===2?0:g.Y[a]}}
  const calm=(src,rad)=>{let a=src;for(let q=0;q<3;q++){const o=new Float32Array(a.length);for(let c=0;c<3;c++){let s=0;const at=i=>a[clamp(i,0,tn-1)*3+c];for(let i=-rad;i<=rad;i++)s+=at(i);for(let i=0;i<tn;i++){o[i*3+c]=s/(2*rad+1);s+=at(i+rad+1)-at(i-rad)}}a=o}return a};
  const near=calm(trk,3),wide=calm(trk,Math.round(HZ*.42)),read=(a,t,o)=>{const f=clamp(t*HZ,0,tn-1.001),i=Math.floor(f),k=f-i;o.x=mix(a[i*3],a[i*3+3],k);o.z=mix(a[i*3+1],a[i*3+4],k);o.y=mix(a[i*3+2],a[i*3+5],k);return o};
  const ps=g.pieces.map((p,i)=>{let a=Infinity,b=0;for(let j=Math.min(p.on,p.b);j<=p.b;j++){a=Math.min(a,g.key[j]);b=Math.max(b,g.key[j])}const o={...p,ka:a,kb:b,v:i};if(p.g){o.tr=p.g.map(q=>g.key[g.groups[q].m[0]]);o.kb=Math.max(b,o.tr.at(-1)+.42+.245*Math.sqrt(p.h)+.3);o.ka=Math.max(a,o.tr[0]-1.1)}else if(p.r&&p.type!=='race'&&p.type!=='stairs'){o.ka=a-.15}return o});
  // Which pieces deserve their own shot: long enough to see, and not just a line.
  const shots=ps.filter(p=>p.type!=='line'&&p.x!==undefined&&(p.kb-p.ka>.8||p.g));
  const A0=new THREE.Vector3(),B0=new THREE.Vector3(),va=new THREE.Vector3(),vb=new THREE.Vector3(),pose1={eye:new THREE.Vector3(),look:new THREE.Vector3(),fov:40,blur:1};
  const fitK=()=>clamp(1.35/(vw/vh),1,2.6);               // stand further back when the window is narrow
  const shoot=(p,K,o)=>{const e=o.eye,l=o.look,t=clamp((K-p.ka)/(p.kb-p.ka)),d=p.dir,F=fitK();o.fov=40;o.blur=1;
    if(p.g){const h=p.h,x=p.lx??p.x,big=p.type==='wall';const w=ss(p.tr.at(-1)-.5,p.tr.at(-1)+.55+.18*Math.sqrt(h),K);
      if(big){e.set(p.x-d*(8+h*.35),2.2+h*.12,p.z+h*.9+3);l.set(p.x+d*(1+w*h*.45),h*.42*(1-w*.75),p.z)}
      else{const s=ss(p.tr[0]-.6,p.tr.at(-1),K);e.set(mix(p.x-d*p.r*.9,x-d*h*.55,s),1.7+h*.05+w*h*.10,p.z+(6+h*.86)*Math.min(F,1.7));l.set(mix(g.groups[p.g[0]].x+d*2,x+d*(h*.06+w*h*.33),s),mix(3.5,h*.46,s)*(1-w*.72),p.z-1)}
      o.fov=50;o.blur=.8}
    else if(p.type==='race'){read(near,K+.12,A0);e.set(A0.x+d*7.5,2.6,p.z+7.5*F**.5);l.set(A0.x-d*2.5,.4,p.z);o.fov=46;o.blur=1.2}
    else if(p.type==='stairs'){read(near,K+.05,A0);e.set(A0.x-d*1.2,1.3+A0.y*.9,p.z+7.5*F**.6);l.set(A0.x+d*1,.7+A0.y*.8,p.z);o.fov=38}
    else{const R=Math.max(p.r,(p.rz||4)*1.45)+1.2,tot=p.type==='total',h=R*F*(tot?1.72:1.5),q=mix(-.32,.30,t)*(p.v%2?1:-1);read(near,K,A0);
      e.set(p.x+Math.sin(q)*h*.55,h*(tot?mix(.75,1.22,ss(0,.6,t)):mix(.62,1.0,ss(0,.7,t))),p.z+Math.cos(q)*h*.82);l.set(mix(p.x,A0.x,.22*(1-t)),0,mix(p.z,A0.z,.22*(1-t))+R*.06);o.fov=40;o.blur=.35}};
  const chase=(K,o)=>{const F=fitK()**.5;read(wide,K-.34,A0);read(near,K+.10,B0);read(wide,K+.28,va);let dx=va.x-A0.x,dz=va.z-A0.z;const L=Math.hypot(dx,dz)||1,tall=clamp((1.25-vw/vh)*1.6);dx/=L;dz/=L;const q=.35*(1-tall);
    o.eye.set(A0.x-dx*(2.4*F+tall*1.6),2.35+B0.y+tall*2.6,A0.z-dz*(2.4*F+tall*1.6)+3.1*F+tall*2.4);o.look.set(mix(B0.x,va.x,q),.35+B0.y*.8,mix(B0.z,va.z,q));o.fov=46+tall*8;o.blur=1.25};
  const o1={eye:new THREE.Vector3(),look:new THREE.Vector3(),fov:40,blur:1},ride=(K,o)=>{                    // a weighted mix of the shots around this moment
    let sum=0;va.set(0,0,0);const E=pE.set(0,0,0),L=pL.set(0,0,0);let fv=0,bl=0,tw=0;
    for(const p of shots){if(K<p.ka-.6||K>p.kb+.75)continue;const w=ss(p.ka-.6,p.ka+.35,K)*(1-ss(p.kb-.2,p.kb+(p.g?.45:.6),K));if(w<=0)continue;if(p.g)tw+=w;shoot(p,K,o1);sum+=w;E.addScaledVector(o1.eye,w);L.addScaledVector(o1.look,w);fv+=o1.fov*w;bl+=o1.blur*w}
    const c=Math.max(0,1-sum);if(c>0){chase(Math.max(K,0),o1);E.addScaledVector(o1.eye,c);L.addScaledVector(o1.look,c);fv+=o1.fov*c;bl+=o1.blur*c;sum+=c}
    o.eye.copy(E).multiplyScalar(1/sum);o.look.copy(L).multiplyScalar(1/sum);o.fov=fv/sum;o.blur=bl/sum;
    // between shots, turn just far enough to keep the front of the wave in the picture; a falling tower may hold the eye instead
    read(near,Math.max(0,K),A0);A0.y=.4+A0.y*.8;A0.sub(o.eye);B0.copy(o.look).sub(o.eye);const D0=B0.length();A0.normalize();B0.divideScalar(D0);
    const an=Math.acos(clamp(A0.dot(B0),-1,1)),lim=Math.atan(Math.tan(o.fov*PI/360)*Math.min(1,vw/vh))*.78;if(an>lim&&an<2.6){const t=(an-lim)*(1-clamp(tw/sum)),sn=Math.sin(an);B0.multiplyScalar(Math.sin(an-t)/sn).addScaledVector(A0,Math.sin(t)/sn);o.look.copy(o.eye).addScaledVector(B0,D0)}};
  const pE=new THREE.Vector3(),pL=new THREE.Vector3();
  // Look straight down and fit a w by h patch of floor into the part of the window that the words and buttons leave free.
  const above=(o,w,h,x,z,tilt,A=clear(vw,vh))=>{const f=Math.tan(40*PI/360),dist=Math.max(h*vh/(A.b-A.t),w*vh/(A.r-A.l))/(2*f)*1.03,un=2*f*dist/vh;
    x-=((A.l+A.r)/2-vw/2)*un;z-=((A.t+A.b)/2-vh/2)*un/Math.cos(tilt);o.fov=40;o.blur=0;o.look.set(x,0,z);o.eye.set(x,dist*Math.cos(tilt),z+dist*Math.sin(tilt))};
  const views={
    top:o=>{const A=clear(vw,vh);if(vw>=1000)A.r-=boardW;above(o,g.x1-g.x0+6,g.z1-g.z0+6,0,0,.16,A)},
    sess:o=>{above(o,sl.w,sl.h,sl.x,sl.z,.03,sessClear())},
    chart:o=>{above(o,chW*1.03,chH*1.12+4,0,1,.035)},
    stand:(o,t)=>{const F=fitK();o.look.set(6,3,(g.z0+g.z1)/2-6);const a=-.42+Math.sin(t*.05)*.18;o.eye.set(Math.sin(a)*118*F**.6,34*F**.7,(g.z0+g.z1)/2+Math.cos(a)*112*F**.6);o.fov=40;o.blur=.12}};
  const tall0=g.groups.reduce((a,q)=>q.h>(a.h||0)?q:a,{x:60,z:-40});
  // Opens on the whole floor, then swoops down to the first domino as the finger arrives.
  const LEAD=3.5,opening=(o,t)=>{const F=fitK()**.35;const a=clamp(Math.atan2(first.z-tall0.z,tall0.x-first.x),.35,.85);o.eye.set(first.x-3.6*F+t*.5,1.5+t*.08,first.z+5.4*F);o.look.set(o.eye.x+Math.cos(a)*9,2.15,o.eye.z-Math.sin(a)*9);o.fov=46;o.blur=.62;o.focus=7.2;
    const w=1-ss(.35,2.7,t0k);if(w>0){const F2=fitK(),q=-.50+t0k*.02,cz=(g.z0+g.z1)/2;oE.set(Math.sin(q)*104*F2**.6,25*F2**.75,cz+Math.cos(q)*98*F2**.6);oL.set(4,4,cz-8);const m=w*w*(3-2*w);o.eye.lerp(oE,m);o.look.lerp(oL,m);o.fov=mix(o.fov,42,m);o.blur=mix(o.blur,.1,m);o.focus=mix(7.2,oE.distanceTo(oL),m)}};
  let t0k=0;const oE=new THREE.Vector3(),oL=new THREE.Vector3();
  let swoop=true,mode='open',modeT=0,clock=0,lead={c:3.5,k:0},rate=1,slowOn=false,chartT=-1,upT=-1,pushAt=0,time=0,K=-3.5,ended=false,autoChart=true;
  const shot={eye:new THREE.Vector3(),look:new THREE.Vector3(),fov:46,dist:10,blur:1},goal={eye:new THREE.Vector3(),look:new THREE.Vector3(),fov:40,blur:1},from={eye:new THREE.Vector3(),look:new THREE.Vector3(),fov:40,blur:1};let blendT=9,blendN=1;
  const drag={yaw:0,pitch:0,zoom:1,idle:9,on:false};
  const go=(m,secs=2)=>{if(m===mode)return;tip.hidden=true;mode=m;modeT=0;from.eye.copy(shot.eye);from.look.copy(shot.look);from.fov=shot.fov;from.blur=shot.blur;blendT=reduced?9:0;blendN=reduced?.01:secs};
  const aimAt=o=>{o.focus=0;if(mode==='open'){t0k=swoop?clamp(K+LEAD,0,9):9;opening(o,clamp(K+1.4,0,1.4))}else if(mode==='run')ride(K,o);else if(mode==='stand')views.stand(o,reduced?0:time);else views[mode](o)};

  // ---------------------------------------------------------------- pushing
  let sorted=[],down=0,downAt=0;
  const sortFalls=()=>{sorted=[];for(let i=0;i<N;i++)if(fall[i]<1e8)sorted.push(fall[i]);sorted.sort((a,b)=>a-b);let n=0;while(n<sorted.length&&sorted[n]<=clock)n++;down=n;inst.iF.needsUpdate=true};
  const seek=k0=>{swoop=false;clock=0;for(let i=0;i<N;i++)fall[i]=g.key[i]-k0;lead={c:0,k:k0};K=k0;ended=false;sortFalls()};
  const baked=()=>{while(bk.next());for(let i=0;i<N;i++)iB[i*4+1]=bk.count[i];inst.iB.needsUpdate=true;tex.needsUpdate=true;isBaked=true};let isBaked=false;
  const reset=()=>{fall.fill(1e9);lead=null;K=-9;ended=false;sortFalls()};
  const push=()=>{T.close();const was=down>0||chartT>=0;if(was){rise(true);return}const w=reduced?.1:1.9;lead={c:clock+w,k:0};K=-w;swoop=false;for(let i=0;i<N;i++)fall[i]=clock+w+g.key[i];ended=false;sortFalls();if(!reduced)go('open',1.8)};
  let thenPush=false;
  const rise=next=>{thenPush=!!next;if(chartT>=0)leaveChart();if(down===0&&upT<0){if(next){thenPush=false;push()}else{swoop=false;reset();go('stand',2.4)}return}
    // whatever is still upright stays, everything else comes up in order
    for(let i=0;i<N;i++)if(fall[i]>clock)fall[i]=1e9;lead=null;sortFalls();if(upT<0)upT=0;go('stand',1.8)};
  const topple=i=>{if(chartT>=0||upT>=0)return;let t=g.kind[i]===2?g.groups[g.grp[i]].m[0]:i;if(fall[t]<=clock)return;let add=g.reach(t,stepT);
    // a domino inside a field would only drop the few behind it, so step back until the wave would reach the very end
    while(add[endI]===Infinity&&g.par[t]>=0&&fall[g.par[t]]>clock){t=g.par[t];add=g.reach(t,stepT)}let any=0;for(let j=0;j<N;j++){const q=clock+add[j];if(q<fall[j]){fall[j]=q;any++}}if(!any)return;
    lead={c:clock,k:g.key[t]};K=lead.k;ended=false;sortFalls();if(!reduced)go('run',1.3);blip(.6)};
  let aimDay=0,aimK=-1;const here=()=>lead&&K<aimK?aimDay:g.day[clamp(front()-1,0,N-1)];
  const jump=j=>{let k=1e9;for(let i=0;i<N;i++)if(g.day[i]===j)k=Math.min(k,g.key[i]);if(k===1e9){let q=j;while(q<P.days.length&&!g.cnt[q])q++;if(q>=P.days.length)return;return jump(q)}
    if(!isBaked)baked();if(chartT>=0)leaveChart(true);aimDay=j;aimK=k;upT=-1;thenPush=false;seek(Math.max(0,k-.55));mode='x';go('run',.01);blendT=9;drag.yaw=drag.pitch=0;drag.zoom=1;autoChart=true};
  // kind is 'd' for the daily chart and 's' for the sessions. From one chart to the other the pieces fly straight across.
  let kind='d',auto2=false,skyK=1.1;
  const enterChart=(k='d')=>{if(chartT>=0&&k===kind)return;T.close();if(chartT>=0){inst.iH.array.set(inst.iG.array);inst.iH.needsUpdate=true;u.uPrev.value=1}
      else{if(upT>=0){upT=-1;fall.fill(1e9);sortFalls()}u.uPrev.value=0;ended=false;lead=null;for(let i=0;i<N;i++)if(fall[i]>clock)fall[i]=1e9;sortFalls();ended=down>=N}
      kind=k;if(k==='s')laySessions();inst.iG.array.set(k==='s'?spos:cpos);inst.iG.needsUpdate=true;u.uFly.value.set(k==='s'?FLYS:1.1,k==='s'?16:3);chartOut=-1;chartT=reduced?99:0;go(k==='s'?'sess':'chart',3)},
    chartLen=()=>kind==='s'?growT+FLYS+.7:4,leaveChart=now=>{chartOut=now?0:Math.min(chartT,chartLen());chartT=-1;u.uPrev.value=0;if(now){u.uChart.value=0;chartOut=-1}};let chartOut=-1;

  // ---------------------------------------------------------------- interface
  const head=T.el('div','head',null,box),big=T.el('p','big','',head),l1=T.el('p','dday','',head),l2=T.el('p','dunit','',head);
  const price=P.cost?`${P.cost<.005?'under $0.01':T.usd(P.cost)} at API prices`:'no known API price';l2.textContent=`One domino is ${g.unit>=1e6?g.unit/1e6+' million tokens':T.many(g.unit,'token')}, colored by session.`;
  const toggle=k=>{auto2=autoChart=false;if(chartT>=0&&kind===k){leaveChart();go(down===0?'stand':'top',2.6)}else enterChart(k)};
  const tools=T.el('div','tools',null,box),bPush=T.btn('Push again',push,tools),bUp=T.btn('Stand them up',()=>{autoChart=false;rise(false)},tools),bSlow=T.btn('Slow motion',()=>{slowOn=!slowOn;bSlow.setAttribute('aria-pressed',slowOn)},tools),bChart=T.btn(bin>1?'Weekly chart':'Daily chart',()=>{toggle('d')},tools),bSess=T.btn('Sessions',()=>{toggle('s')},tools),bSound=T.btn('Sound on',()=>sound(!snd.on),tools);
  bSlow.setAttribute('aria-pressed',false);
  const strip=T.el('div','dstrip',null,box),sc=T.el('canvas','',null,strip),sx=sc.getContext('2d');strip.tabIndex=0;strip.setAttribute('role','slider');strip.setAttribute('aria-label','Day');strip.setAttribute('aria-valuemin',0);strip.setAttribute('aria-valuemax',P.days.length-1);
  const tip=T.el('div','tip',null,box);tip.hidden=true;
  let sw=1,sh=1;const maxT=Math.max(...P.days.map(d=>d.t)),dx=d=>(d-P.from)/days*sw;
  const bars=document.createElement('canvas'),bc=bars.getContext('2d');
  const drawStrip=()=>{sw=strip.clientWidth||1;sh=strip.clientHeight||1;const p=Math.min(devicePixelRatio,2);for(const c of [sc,bars]){c.width=sw*p;c.height=sh*p}bc.setTransform(p,0,0,p,0,0);bc.clearRect(0,0,sw,sh);const w=Math.max(1.5,sw/days-(days>31?1:3)),bh=sh-22;
    for(const d of P.days){let y=bh;for(const s of [...d.rows].sort((a,b)=>b.t-a.t)){const h=s.t/maxT*(bh-6);bc.fillStyle='#'+cols.get(s.s).getHexString();bc.fillRect(dx(d.k),y-h,w,h);y-=h}const h=d.t/maxT*(bh-6);if(h<1.5){bc.fillStyle='#fff8ea';bc.fillRect(dx(d.k),bh-1.5,w,1.5)}}
    bc.fillStyle='#fff8ea';bc.font='500 13px "Instrument Sans",Arial';let m='',lx=-99;for(let d=P.from;d<=P.last;d++){const n=days>31?T.date(d,{day:undefined}):days<8?T.date(d,{weekday:'short'}):T.date(d);if(days>31?n!==m:days<8||(d-P.from)%7===0){m=n;const x=dx(d);if(x-lx>46&&x<sw-34){bc.fillText(n,x,sh-5);lx=x}}}
    stripAt=-1};
  let stripAt=-1,curDay=0;
  const paintStrip=()=>{const f=dayAt();if(Math.abs(f-stripAt)<.002)return;stripAt=f;const p=Math.min(devicePixelRatio,2),x=f*sw;sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,sc.width,sc.height);sx.globalAlpha=.38;sx.drawImage(bars,0,0);sx.globalAlpha=1;sx.save();sx.beginPath();sx.rect(0,0,x*p,sc.height);sx.clip();sx.drawImage(bars,0,0);sx.restore();sx.setTransform(p,0,0,p,0,0);
    if(f>0&&f<1){sx.fillStyle='#fff8ea';sx.fillRect(x-1,0,2,sh-20);sx.beginPath();sx.arc(x,4,4,0,7);sx.fill()}
    sx.globalCompositeOperation='destination-over';sx.globalAlpha=1};
  // how far along the calendar the run is, moving smoothly inside a day
  const dayStart=new Int32Array(P.days.length);{let s=0;g.cnt.forEach((c,i)=>{dayStart[i]=s;s+=c})}
  const inBars=()=>{if(chartT<0||kind!=='s')return N;const t=chartT-FLYS*.8;let a=0,b=N;while(a<b){const m=a+b>>1;startAt(m)<=t?a=m+1:b=m}return a};
  const front=()=>{if(chartT>=0)return inBars();if(ended)return N;if(lead)return Math.max(0,idxAt(K));return down};
  const byKey=Float32Array.from(g.key).sort(),idxAt=k=>{let a=0,b=N;while(a<b){const m=a+b>>1;byKey[m]<=k?a=m+1:b=m}return a};
  const dayAt=()=>{const n=front();if(n<=0)return 0;if(n>=N)return 1;const j=g.day[Math.min(N-1,n-1)];return (P.days[j].k-P.from+clamp((n-dayStart[j])/Math.max(1,g.cnt[j])))/days};
  const dayFromX=x=>{const d=P.from+clamp(x/sw,0,.9999)*days;let b=0;P.days.forEach((q,i)=>{if(Math.abs(q.k+.5-d)<Math.abs(P.days[b].k+.5-d))b=i});return b};
  const dayCard=j=>{const d=P.days[j];T.card({title:T.date(d.k,{weekday:'long',month:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`,items:T.sessionItems(d),prev:j>0?()=>{jump(j-1);dayCard(j-1)}:null,next:j<P.days.length-1?()=>{jump(j+1);dayCard(j+1)}:null})};
  const stripTip=e=>{const b=strip.getBoundingClientRect(),j=dayFromX(e.clientX-b.left),d=P.days[j];tip.hidden=false;tip.textContent=`${T.date(d.k)}, ${T.tok(d.t)} tokens`;const w=tip.offsetWidth;tip.style.transform=`translate(${clamp(e.clientX-w/2,8,vw-w-8)}px,${b.top-el.getBoundingClientRect().top-40}px)`};
  strip.addEventListener('pointermove',stripTip);strip.addEventListener('pointerleave',()=>tip.hidden=true);strip.addEventListener('click',e=>{const j=dayFromX(e.clientX-strip.getBoundingClientRect().left);T.close();jump(j)});
  let said='';
  const say=()=>{const n=chartT>=0?inBars():ended&&mode!=='stand'?N:down,j=lead?here():ended||chartT>=0?g.day[clamp(front()-1,0,N-1)]:-1;let a,b;
    if(n>=N){a=T.tok(P.tokens);b=`tokens, ${T.many(N,'domino','dominoes')}, ${price}`}
    else if(n>0){a=T.tok(n*g.unit);b=j>=0?`${T.date(P.days[j].k,{weekday:'short'})}, ${T.tok(P.days[j].t)} tokens`:`of ${T.tok(P.tokens)} tokens are down`}
    else{a=T.tok(P.tokens);b=`tokens, ${T.many(N,'domino','dominoes')} in one line`}
    const s=a+b;if(s!==said){said=s;big.textContent=a;l1.textContent=b;const q=Math.max(0,j);if(+strip.getAttribute('aria-valuenow')!==q||!strip.hasAttribute('aria-valuenow')){strip.setAttribute('aria-valuenow',q);strip.setAttribute('aria-valuetext',`${T.date(P.days[q].k)}, ${T.tok(P.days[q].t)} tokens`)}}
    bChart.setAttribute('aria-pressed',chartT>=0&&kind==='d');bSess.setAttribute('aria-pressed',chartT>=0&&kind==='s');const pt=down>0||chartT>=0?'Push again':'Push';if(bPush.textContent!==pt)bPush.textContent=pt};

  // ---------------------------------------------------------------- sessions by name: who has the most tokens down so far
  // Wide windows get a small table that reorders itself; narrow ones get one line under the date.
  const board=T.el('div','dboard',null,box),rowsB=new Map(),sesN=new Map(),l3=T.el('p','dlead','',head),names=[];T.el('p','',"Biggest sessions so far",board);let boardT=0,boardOn=null,namesOn=false;
  const boardRow=s=>{const e=T.el('div','',null,board),i=T.el('i','',null,e),a=T.el('span','',T.name(s),e),b=T.el('b','','',e);i.style.background='#'+cols.get(s).getHexString();a.title=T.name(s);const o={e,i,b};rowsB.set(s,o);return o};
  const showBoard=dt=>{boardT-=dt;const open=!document.getElementById('card').hidden,on=chartT<0&&down>0&&upT<0;
    if(chartT>=0&&kind==='s')nameBars();else if(namesOn){namesOn=false;for(const e of names)e.style.visibility='hidden'}
    if(on&&!open!==boardOn){boardOn=on&&!open;board.classList.toggle('on',boardOn)}else if(!on&&boardOn!==false){boardOn=false;board.classList.remove('on')}
    if(boardT>0)return;boardT=.12;if(!on){if(l3.textContent)l3.textContent='';return}
    sesN.clear();for(let i=0;i<N;i++)if(fall[i]<=clock)sesN.set(g.ses[i],(sesN.get(g.ses[i])||0)+worth[i]);
    const top=[...sesN].sort((a,b)=>b[1]-a[1]).slice(0,5);
    if(vw<900){const s=top[0];l3.textContent=s?`Biggest so far: ${T.name(s[0])}, ${T.tok(s[1])}`:'';return}l3.textContent='';
    for(const [k,o] of rowsB)if(!top.some(q=>q[0]===k))o.e.style.opacity=0;
    top.forEach(([k,n],i)=>{const o=rowsB.get(k)||boardRow(k);o.e.style.opacity=1;o.e.style.transform=`translateY(${i*37}px)`;o.i.style.transform=`scaleX(${(n/top[0][1]).toFixed(4)})`;const t=T.tok(n);if(o.b.textContent!==t)o.b.textContent=t})};
  const np=new THREE.Vector3();
  const nameBars=()=>{namesOn=true;while(names.length<sl.rows.length)names.push(T.el('div','dname',null,box));const got=new Float64Array(sl.rows.length),n=inBars(),all=n>=N;for(let i=0;i<n;i++)got[sl.row.get(g.ses[i])]+=worth[i];
    names.forEach((e,i)=>{const q=sl.rows[i];if(!q||!got[i]&&!all){e.style.visibility='hidden';return}np.set(q.x,0,q.z).project(cam);const t=!all?got[i]:q.s?q.s.t:bySize.slice(-q.rest).reduce((a,x)=>a+x.t,0);
      const s=`${q.s?T.name(q.s.k):T.many(q.rest,'smaller session')}`,k=T.tok(t);if(e.dataset.s!==s||e.dataset.t!==k){e.dataset.s=s;e.dataset.t=k;e.replaceChildren();T.el('b','',s,e);T.el('span','',k,e)}
      e.style.visibility='visible';e.style.transform=`translate(${((np.x+1)*vw/2).toFixed(1)}px,${((1-np.y)*vh/2).toFixed(1)}px)`})};

  // ---------------------------------------------------------------- pointing: drag to look, click a domino
  const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),pts=new Map();let moved=0,pinch=0;
  const pick=(cx,cy)=>{const b=canvas.getBoundingClientRect();ndc.set((cx-b.left)/b.width*2-1,1-(cy-b.top)/b.height*2);ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction,slop=(shot.dist*.012)*(b.width<600?1.8:1);let bi=-1,bt=1e9;
    for(let i=0;i<N;i++){let x=g.X[i],y=g.Y[i]+(g.kind[i]===2?0:.5),z=g.Z[i];const f=fall[i]<=clock;if(chartT>=0){const q=inst.iG.array;x=q[i*4];y=.3;z=q[i*4+2]}else if(f){if(g.kind[i]===2){x=bk.fin[i*3];y=bk.fin[i*3+1];z=bk.fin[i*3+2]}else if(!g.kind[i]){x+=Math.cos(g.A[i])*.45;z+=Math.sin(g.A[i])*.45;y=g.Y[i]+.2}}
      const ax=x-o.x,ay=y-o.y,az=z-o.z,t=ax*d.x+ay*d.y+az*d.z;if(t<=0||t>bt+1.2)continue;const q=ax*ax+ay*ay+az*az-t*t,rr=.42+slop;if(q<rr*rr&&t+q*2<bt){bt=t+q*2;bi=i}}
    let lab=-1;if(chartT<0&&d.y<0){const t=-o.y/d.y,x=o.x+d.x*t,z=o.z+d.z*t;if(t<bt+1)for(const l of labs)if(Math.abs(x-l.x)<l.w/2+slop&&Math.abs(z-l.z)<l.h/2+slop)lab=l.d}
    return {i:bi,lab}};
  const click=(x,y)=>{const {i,lab}=pick(x,y);if(lab>=0&&i<0)return dayCard(lab);if(i<0)return T.close();if(chartT<0&&upT<0&&fall[i]>clock&&!(lead&&fall[i]<clock+.25)){T.close();topple(i)}else if(chartT>=0&&kind==='s')T.sessionCard(P.sessions[P.rank.get(g.ses[i])]);else dayCard(g.day[i])};
  const zoomBy=f=>{drag.zoom=clamp(drag.zoom*f,.35,1.9);drag.idle=0};
  const pd=e=>{canvas.setPointerCapture?.(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1)moved=0;drag.on=true;drag.idle=0;tip.hidden=true},
    pm=e=>{const p=pts.get(e.pointerId);if(!p){if(e.pointerType==='mouse')hover={x:e.clientX,y:e.clientY,t:0};return}const x=e.clientX-p[0],y=e.clientY-p[1];
      if(pts.size===2){const [a,b]=[...pts.values()],d0=Math.hypot(a[0]-b[0],a[1]-b[1]);p[0]=e.clientX;p[1]=e.clientY;const d1=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0>8&&d1>8)zoomBy(d0/d1);moved=99;return}
      moved+=Math.abs(x)+Math.abs(y);if(moved>6){drag.yaw-=x*.006;drag.pitch=clamp(drag.pitch+y*.005,-1.4,1.4);drag.idle=0}p[0]=e.clientX;p[1]=e.clientY},
    pu=e=>{if(!pts.delete(e.pointerId))return;drag.on=pts.size>0;if(e.type==='pointerup'&&moved<=6)click(e.clientX,e.clientY)},wh=e=>{e.preventDefault();zoomBy(Math.exp(clamp(e.deltaY,-120,120)*.0014))};
  canvas.addEventListener('pointerdown',pd);canvas.addEventListener('pointermove',pm);canvas.addEventListener('pointerup',pu);canvas.addEventListener('pointercancel',pu);canvas.addEventListener('wheel',wh,{passive:false});canvas.addEventListener('pointerleave',()=>{hover=null;tip.hidden=true});
  let hover=null;
  const hoverTip=dt=>{if(!hover||drag.on)return;hover.t+=dt;if(hover.t<.12||hover.done)return;hover.done=true;const {i,lab}=pick(hover.x,hover.y);canvas.style.cursor=i>=0||lab>=0?'pointer':'grab';if(i<0||(lead&&!slowOn&&mode==='run')){tip.hidden=true;return}
    tip.hidden=false;tip.textContent=`${T.date(P.days[g.day[i]].k)}, ${T.name(g.ses[i])}`;const b=el.getBoundingClientRect(),w=tip.offsetWidth;tip.style.transform=`translate(${clamp(hover.x-b.left+14,8,vw-w-8)}px,${clamp(hover.y-b.top+18,64,vh-40)}px)`};

  // ---------------------------------------------------------------- sound: every click is made here, no recordings
  const snd={on:false,ctx:null};
  const sound=on=>{snd.on=on;bSound.textContent=on?'Sound off':'Sound on';bSound.setAttribute('aria-pressed',on);if(on&&!snd.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=snd.ctx=new C();snd.out=c.createDynamicsCompressor();snd.out.threshold.value=-14;const m=snd.gain=c.createGain();m.gain.value=.8;snd.out.connect(m).connect(c.destination);
      // the size of the hall
      const len=c.sampleRate*1.8,ir=c.createBuffer(2,len,c.sampleRate);for(let q=0;q<2;q++){const d=ir.getChannelData(q);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len)**4}const cv=c.createConvolver();cv.buffer=ir;const wet=c.createGain();wet.gain.value=.16;snd.out.connect(cv).connect(wet).connect(m);
      const mk=(sec,f)=>{const b=c.createBuffer(1,c.sampleRate*sec,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=f(i/c.sampleRate);return b};
      snd.click=[0,1,2,3].map(k=>mk(.05,t=>(Math.sin(t*TAU*(2300+k*310))*.5+Math.sin(t*TAU*(3900+k*470))*.3+(Math.random()*2-1)*.5*Math.exp(-t*900))*Math.exp(-t*(170+k*20))));
      snd.noise=mk(1.2,()=>Math.random()*2-1)}
    snd.ctx?.[on?'resume':'suspend']?.()};
  const blip=(v=.3,rate1=1,pan=0,at=0)=>{if(!snd.on||!snd.ctx||T.still)return;const c=snd.ctx,s=c.createBufferSource(),a=c.createGain(),p=c.createStereoPanner?.();s.buffer=snd.click[Math.random()*4|0];s.playbackRate.value=rate1;a.gain.value=v;s.connect(a);if(p){p.pan.value=pan;a.connect(p).connect(snd.out)}else a.connect(snd.out);s.start(c.currentTime+at)};
  const crash=(h,sl)=>{if(!snd.on||!snd.ctx||T.still)return;const c=snd.ctx,dur=(.5+h*.035)/sl,s=c.createBufferSource(),f=c.createBiquadFilter(),a=c.createGain();s.buffer=snd.noise;s.loop=true;f.type='bandpass';f.frequency.setValueAtTime(1500*sl**.5,c.currentTime);f.frequency.exponentialRampToValueAtTime(340,c.currentTime+dur);f.Q.value=.5;a.gain.setValueAtTime(0,c.currentTime);a.gain.linearRampToValueAtTime(Math.min(.5,.10+h*.012),c.currentTime+.35/sl);a.gain.exponentialRampToValueAtTime(.001,c.currentTime+dur+.5);s.connect(f).connect(a).connect(snd.out);s.start();s.stop(c.currentTime+dur+.6);
    for(let i=0;i<Math.min(60,h*3);i++)blip(.05+Math.random()*.16,(.45+Math.random()*.6)*sl**.35,(Math.random()-.5),(.25+Math.random()**.7*(.6+h*.04))/sl)};
  let budgetC=0,heard=new Set();

  // ---------------------------------------------------------------- time
  // The run slows down when a tower goes and when the last field turns over.
  const tempo=k=>{let s=1;for(const p of shots){if(p.g)for(let i=0;i<p.tr.length;i++){const h=g.groups[p.g[i]].h,a=p.tr[i],lastOne=i===p.tr.length-1;if(h>6.5)s=Math.min(s,mix(1,lastOne?(h>15?.30:.42):.62,ss(a-.25,a+.12,k)*(1-ss(a+.35*Math.sqrt(h)*.6,a+.5+.245*Math.sqrt(h),k))))}else if(p.type==='total')s=Math.min(s,mix(1,.5,ss(p.ka-.1,p.ka+.5,k)));else if(p.type==='field'||p.type==='disc'||p.type==='diamond')s=Math.min(s,mix(1,.72,ss(p.ka,p.ka+.3,k)*(1-ss(p.kb-.2,p.kb+.2,k))))}return s};
  const m4=new THREE.Vector3(),sph=new THREE.Spherical();
  const frame=(dt,t)=>{
    time=t;u.uT.value=reduced?0:t;modeT+=dt;
    if(!isBaked){if(!bk.next())baked();else if(lead&&K>g.key[g.groups[0]?.m[0]??0]-.3)baked()}
    const want=(slowOn?.22:1)*(lead?tempo(K):1);rate+=(want-rate)*(1-Math.exp(-dt*(want<rate?9:4)));
    clock+=dt*rate;if(lead){K=clock-lead.c+lead.k}
    // count what has fallen, and let it be heard
    let n=down;while(n<sorted.length&&sorted[n]<=clock)n++;
    if(n!==down){const c=n-down;down=n;if(snd.on){budgetC=Math.min(6,budgetC+dt*70);const k=Math.min(Math.floor(budgetC),Math.ceil(Math.sqrt(c)));budgetC-=k;const f=.78+.5*((K*3.1)%1)*.25+.2*Math.sin(K*.9);for(let i=0;i<k;i++)blip(Math.min(.5,.10+.05*Math.sqrt(c)),f*(.93+Math.random()*.14)*mix(.6,1,rate),(Math.random()-.5)*.5,Math.random()*dt)}}
    if(lead)for(const p of shots)if(p.g)p.g.forEach((q,i)=>{const id=q;if(K>p.tr[i]&&K<p.tr[i]+.2&&!heard.has(id)){heard.add(id);crash(g.groups[q].h,Math.max(.3,rate))}else if(K<p.tr[i])heard.delete(id)});
    if(mode==='open'&&lead&&K>.25){swoop=false;go('run',1.5)}
    // the wave being followed has run into dominoes that are already down: go and find one that is still moving
    if(lead&&down<sorted.length&&K>0){const i=trkI[clamp(Math.floor(K*HZ),0,tn-1)];if(K>g.total+.8||fall[i]<clock-1.2){let b=-1;for(let j=0;j<N;j++)if(fall[j]>clock&&(b<0||fall[j]<fall[b]))b=j;if(b>=0&&Math.abs(clock-fall[b]+g.key[b]-K)>.3){lead={c:fall[b],k:g.key[b]};if(!reduced){mode='x';go('run',1.6)}}}}
    if(lead&&!ended&&(down>=sorted.length&&(K>g.total+1.6||clock>(sorted.at(-1)??0)+2.2))){if(down>=N){ended=true;lead=null;if(!reduced)go('top',4.2);else mode==='top'||go('top',1)}else{lead=null;if(!reduced)go('stand',2.6)}}
    if(ended&&mode==='top'&&modeT>9&&autoChart&&chartT<0&&!drag.on&&drag.idle>4&&!reduced&&document.getElementById('card').hidden){autoChart=false;enterChart('d');auto2=true}
    if(auto2&&kind==='d'&&chartT>11&&!drag.on&&drag.idle>4&&document.getElementById('card').hidden){auto2=false;enterChart('s')}
    if(upT>=0){upT+=dt;if(upT>3.4){upT=-1;const q=thenPush;thenPush=false;reset();if(q)push()}}
    if(chartT>=0){chartT+=dt;u.uChart.value=chartT+1e-4}else if(chartOut>=0){chartOut-=dt*.33*chartLen();u.uChart.value=Math.max(0,chartOut);if(chartOut<=0)chartOut=-1}else u.uChart.value=0;
    u.uBack.value=chartT>=0?(u.uPrev.value?1:ss(1,2.6,chartT)):chartOut>=0?ss(1,2.6,chartOut):0;inkK.value=chartT>=0&&kind==='d'?ss(2.2,3.2,chartT):0;inkM.visible=inkK.value>0;
    u.uNow.value=clock;u.uUp.value=upT;
    // a thin cloud passes while the chart is up, so that the stripes of sun don't fight the columns
    calmK+=((chartT>=0?1:0)-calmK)*(1-Math.exp(-dt*1.6));u.uSunC.value.copy(sun0).multiplyScalar(1-calmK*.62);skyK+=((kind==='s'&&chartT>=0?2.0:1.1)-skyK)*(1-Math.exp(-dt*1.6));u.uSky.value=1+calmK*skyK;tapeK.value=1-ss(0,.8,calmK*1.1);
    const near0=lead&&lead.k===0&&K<1.3;for(const m of hands){m.visible=!!near0;if(near0){const a=K<0?-.02-2.6*(1-ss(-1.35,.0,K)):K<.16?.42*ss(0,.16,K):.42-7*ss(.16,1.3,K),y=.80+(K>.16?ss(.16,1.2,K)*1.6:0)+(K<0?.25*(1-ss(-1.3,-.1,K)):-.1*ss(0,.16,K));m.position.set(first.x+Math.cos(g.A[0])*a,y,first.z+Math.sin(g.A[0])*a)}}
    // camera
    aimAt(goal);blendT+=dt;const k=blendT>=blendN?1:ss(0,1,blendT/blendN);
    if(k<1){shot.eye.lerpVectors(from.eye,goal.eye,k);shot.look.lerpVectors(from.look,goal.look,k);const far=Math.min(26,from.eye.distanceTo(goal.eye)*.10);shot.eye.y+=Math.sin(k*PI)*far;shot.fov=mix(from.fov,goal.fov,k);shot.blur=mix(from.blur,goal.blur,k)}
    else{shot.eye.copy(goal.eye);shot.look.copy(goal.look);shot.fov=goal.fov;shot.blur=goal.blur}
    if(!drag.on){drag.idle+=dt;if(drag.idle>3&&lead){const q=Math.exp(-dt*1.6);drag.yaw*=q;drag.pitch*=q;drag.zoom=1+(drag.zoom-1)*q}}
    m4.copy(shot.eye).sub(shot.look);
    if(drag.yaw||drag.pitch||drag.zoom!==1){sph.setFromVector3(m4);sph.theta+=drag.yaw;sph.phi=clamp(sph.phi-drag.pitch,.08,1.54);sph.radius*=drag.zoom;m4.setFromSpherical(sph)}
    cam.position.copy(shot.look).add(m4);cam.position.y=Math.max(.45,cam.position.y);cam.position.x=clamp(cam.position.x,-HALL.x+6,HALL.x-6);cam.position.z=clamp(cam.position.z,HALL.zw+6,HALL.zn-6);
    shot.dist=cam.position.distanceTo(shot.look);focus+=((goal.focus||shot.dist)/shot.dist-focus)*(1-Math.exp(-dt*3));cam.lookAt(shot.look);if(Math.abs(cam.fov-shot.fov)>.01){cam.fov=shot.fov;cam.updateProjectionMatrix();u.uPx.value=full.value.y/(2*Math.tan(cam.fov*PI/360))}cam.near=clamp(shot.dist*.02,.12,2);cam.far=1200;cam.updateProjectionMatrix();cam.updateMatrixWorld();
    hall.visible=true;const macro=shot.blur*clamp(1.4-shot.dist/70,0,1);lens.value.set(shot.dist*focus,.10*macro*Math.min(1,shot.dist/7),.016*Math.min(1,macro*1.6));
    if(ended||chartT>=0||lead||upT>=0||mode)say();paintStrip();hoverTip(dt);showBoard(dt);
    if(!T.still)draw(dt,t)};
  sortFalls();if(reduced){lead=null;K=-9;mode='stand'}else{for(let i=0;i<N;i++)fall[i]=lead.c+g.key[i];sortFalls()}
  aimAt(shot);focus=(shot.focus||0)?shot.focus/shot.eye.distanceTo(shot.look):1;say();
  const key=(e,dn)=>{if(!dn)return;const k=e.key;if(e.target===strip&&(k==='Home'||k==='End')){e.preventDefault();jump(k==='Home'?0:P.days.length-1);return}
    if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();const j=here();let q=clamp(j+(k==='ArrowLeft'?-1:1),0,P.days.length-1);while(q>0&&q<P.days.length-1&&!g.cnt[q])q+=k==='ArrowLeft'?-1:1;jump(q)}
    else if(k==='ArrowUp'){e.preventDefault();zoomBy(.9)}else if(k==='ArrowDown'){e.preventDefault();zoomBy(1.1)}
    else if(k===' '){if(e.target.tagName==='BUTTON')return;e.preventDefault();if(!e.repeat)lead&&!ended?bSlow.click():push()}
    else if(k==='Enter'&&e.target===strip){e.preventDefault();dayCard(here())}};
  return {size,frame,key,destroy(){snd.ctx?.close?.();for(const t of [s0,s1,ref,scene,half,dof,bm,bm2,b1,b2,b3,b4])t.dispose();for(const m of [mBeam,mBlur,mBright,mHalf,mDof,mLast])m.dispose();quad.geometry.dispose();for(const s of [mirror,shadow])s.traverse(o=>{o.geometry?.dispose();o.material?.dispose?.()});tex.dispose();tape.t.dispose();chart.t.dispose();st.destroy()}};
}});
}
