// Metro map: every session is a line, every day it ran is a stop, bigger stops used more. After Beck and Vignelli.
WORLDS.push({key:'metro',label:'Metro map',bg:'#c3dde8',fg:'#10263a',on:'#fff',make(el,P){
  const INK='#10263a',WATER='#c3dde8',LAND=['#fbfcfa','#edf2f0'],FONT='"Instrument Sans","Helvetica Neue",Arial,sans-serif';
  // Clear transit colours for the lines after the six that have a colour in every view.
  const MORE=['#7a4fb8','#8a5a34','#8fc31f','#ef7d1a','#5bb8e8','#a3224a','#1f4e8c','#c13fa0','#5f7a2b','#d9a28a'];
  el.classList.add('metro');el.style.setProperty('--ink',INK);
  const cv=T.el('canvas','map',null,el),g=cv.getContext('2d');cv.tabIndex=-1;
  let by='tokens',show='all',W=0,H=0,dpr=1,M=null,dirty=true,born=0,lit=null,sel=null,hover=null;
  const val=r=>by==='cost'?r.c:r.t;

  // ---- What gets a line ----
  const few=P.sessions.length<=12,LONG=P.last-P.from>=300,lines=[],load=new Map();let extra=0;   // LONG: a year or so, where days are too narrow for a stop each
  P.sessions.forEach((s,i)=>{
    const days=new Set(s.rows.map(r=>r.d)).size;
    if(!few){
      // More lines than this, in all or side by side, and none can be followed: the rest join the gray line.
      if(i>=6&&(days<2||lines.length>=48))return;
      const d=s.rows.map(r=>r.d),a=Math.min(...d),b=Math.max(...d);if(i>=6)for(let x=a;x<=b;x++)if(load.get(x)>=10)return;
      for(let x=a;x<=b;x++)load.set(x,(load.get(x)||0)+1)}
    const color=i<6?T.color(P,s.k):extra<MORE.length?MORE[extra++]:T.other;
    lines.push({s,color,main:color!==T.other,stops:[...s.rows].sort((a,b)=>a.d-b.d).map(r=>({d:r.d,r})),a:0,b:0});
  });
  const own=new Set(lines.map(l=>l.s.k)),singles=P.sessions.filter(s=>!own.has(s.k));
  const hub={hub:true,color:T.other,main:false,stops:P.days.map(d=>({d:d.k,a:d.k,b:d.k,list:d.rows.filter(r=>!own.has(r.s))})).filter(s=>s.list.length)};
  // Over a long time the gray line stops once a week, on the middle one of the days used.
  if(LONG){const m=new Map();for(const s of hub.stops){const k=T.monday(s.d);(m.get(k)||m.set(k,[]).get(k)).push(s)}
    hub.stops=[...m.values()].map(l=>({d:l[l.length>>1].d,a:l[0].d,b:l[l.length-1].d,list:l.flatMap(s=>s.list)}))}
  for(const s of hub.stops)s.n=new Set(s.list.map(r=>r.s)).size;
  for(const s of hub.stops)s.r={d:s.d,t:s.list.reduce((a,r)=>a+r.t,0),c:s.list.reduce((a,r)=>a+r.c,0)};
  for(const l of lines){l.a=l.stops[0].d;l.b=l.stops[l.stops.length-1].d}
  if(hub.stops.length){hub.a=hub.stops[0].d;hub.b=hub.stops[hub.stops.length-1].d;hub.s={k:-1,t:singles.reduce((a,s)=>a+s.t,0),c:singles.reduce((a,s)=>a+s.c,0)}}
  const kind=singles.some(s=>s.rows.length>1)?'other session':'one-day session',hubName=T.many(singles.length,kind);
  // Two sessions can share a name and a first day: then the days they ran here tell them apart.
  const span=(a,b)=>b-a>330?T.range(a,b):a===b?T.date(a):`${T.date(a)} to ${T.date(a).split(' ')[0]===T.date(b).split(' ')[0]?T.date(b).split(' ')[1]:T.date(b)}`;
  const heard=new Map();for(const s of P.sessions){const n=T.full(s.k);heard.set(n,(heard.get(n)||0)+1)}
  const full=k=>{const n=T.full(k);if(heard.get(n)<2)return n;const d=P.sessions[P.rank.get(k)].rows.map(r=>r.d);return `${T.name(k)} (${span(Math.min(...d),Math.max(...d))})`};
  const nameOf=l=>l.hub?hubName:full(l.s.k),DATED=/ \([A-Z][a-z]+ \d+(?: to [\w ]+)?\)$/,press=matchMedia('(pointer:coarse)').matches?'Tap':'Click';

  // ---- Lanes: which side of the middle each line runs on ----
  // A new line joins on the outside and the rest close up when one ends, so lines never cross.
  const arrange=(list,hh,mid,X,known)=>{
    const order=[...list].sort((a,b)=>a.a-b.a||b.b-a.b),days=[];for(let d=P.from;d<=P.last;d++)days.push(d);
    const run=side=>{
      const up=[],dn=[],off=new Map(order.map(l=>[l,[]]));let cost=0,hi=0,lo=0,n=0;const U=[],D=[];
      for(const d of days){
        for(const st of [up,dn])for(let i=st.length-1;i>=0;i--)if(st[i].b<d)st.splice(i,1);
        while(n<order.length&&order[n].a===d){(side.get(order[n])>0?dn:up).push(order[n]);n++}
        let min=1e9,max=-1e9,cnt=0,sum=0;
        for(const [st,sg] of [[up,-1],[dn,1]]){let y=mid;for(const l of st){y+=hh(l);const o=off.get(l),was=o.length?Math.abs(o[o.length-1][1]):0;
            // A line stays where it is when it is about to end, or when a new one is about to join outside it.
            if(was>y&&(X(l.b)-X(d-1)<(was-y)*1.3+34||order.some(m=>m.a>=d&&m!==l&&side.get(m)===sg&&X(m.a)-X(d-1)<was-y+24)))y=was;const v=sg*y;if(o.length&&o[o.length-1][1]!==v)cost+=Math.abs(o[o.length-1][1]-v)*.6;if(!o.length||o[o.length-1][1]!==v)o.push([d,v]);
          if(l.main&&l.days.has(d)){min=Math.min(min,v);max=Math.max(max,v);cnt++;sum+=2*hh(l)}y+=hh(l)}
          if(sg<0){U.push(y);hi=Math.max(hi,y)}else{D.push(y);lo=Math.max(lo,y)}}
        if(cnt>1)cost+=Math.max(0,max-min-sum)*.8+(max-min)*.15;
      }
      return {cost:cost+(hi+lo)*4+Math.abs(hi-lo)*1.5,off,U,D};
    };
    if(known)return run(known);
    const side=new Map(order.map((l,i)=>[l,i%2?1:-1]));let best=run(side);
    for(let pass=0;pass<5;pass++){let moved=false;for(const l of order){side.set(l,-side.get(l));const r=run(side);if(r.cost<best.cost-1e-6){best=r;moved=true}else side.set(l,-side.get(l))}
      for(let i=1;i<order.length;i++){const a=order[i-1],b=order[i];if(side.get(a)===side.get(b))continue;side.set(a,-side.get(a));side.set(b,-side.get(b));const r=run(side);if(r.cost<best.cost-1e-6){best=r;moved=true}else{side.set(a,-side.get(a));side.set(b,-side.get(b))}}
      if(!moved)break}
    best.side=side;return best;
  };
  for(const l of lines)l.days=new Set(l.stops.map(s=>s.d));

  // A path that only ever runs level or at 45 degrees toward where it should be.
  const follow=(x,y,ev,end)=>{
    const p=[[x,y]];let to=y;
    const go=X=>{if(y!==to){const d=Math.abs(to-y),n=Math.min(d,X-x);if(n>0){if(p[p.length-1][0]!==x||p[p.length-1][1]!==y)p.push([x,y]);x+=n;y+=Math.sign(to-y)*n;p.push([x,y])}}x=X};
    for(const [X,Y] of ev){if(X>x)go(X);to=Y}
    go(Math.max(end,x+Math.abs(to-y)));p.push([x,y]);
    return p.filter((q,i)=>!i||i===p.length-1||!same(p[i-1],q,p[i+1]));
  };
  const same=(a,b,c)=>Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))<1e-6;
  const yAt=(p,x)=>{if(x<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(x<=p[i][0]){const a=p[i-1],b=p[i];return b[0]===a[0]?b[1]:a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return p[p.length-1][1]};
  const cut=(p,a,b)=>[[a,yAt(p,a)],...p.filter(q=>q[0]>a+.01&&q[0]<b-.01),[b,yAt(p,b)]];

  // ---- Fit the map into the space the words leave ----
  const layout=()=>{
    const small=W<=760,roomy=few&&W>560,q=el.getBoundingClientRect(),rects=[h1,sub,key].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>[r.right-q.left+16,r.bottom-q.top+8]);
    const axis=facts.getBoundingClientRect().top-q.top-14-44,top=small?100:70;
    const rects0=rects.length?Math.max(...rects.map(r=>r[0])):0;
    const wall=x=>rects.reduce((a,r)=>x<r[0]?Math.max(a,r[1]):a,top);
    const list=lines.filter(l=>show==='all'||l.main),mid=show==='all'&&hub.stops.length?hub:null,all=mid?[mid,...list]:list;
    const peak=Math.max(...all.flatMap(l=>l.stops.map(s=>val(s.r))))||1,n=P.last-P.from+1;
    const firsts=list.filter(l=>l.a===P.from).length,tiny=few?4:small?1.7:2.2,tall=Math.max(1,Math.min(1.7,(axis-top)/440));
    let sides=null;const wides=new Map();
    const attempt=(f,gap,force)=>{
      const R=(few?50:26)*f,rad=v=>Math.max(tiny,R*Math.sqrt(v/peak)),pitch=(few?12:7)*gap,ml=roomy?Math.min(400,W*.32):small?Math.max(18,R*(few?.9:.5)+5):44,mr=small?Math.max(18,R+6):few?90:46;
      const big=new Map(all.map(l=>[l,Math.max(...l.stops.map(s=>rad(val(s.r))))])),hh=l=>Math.max(l.main?pitch:pitch*.8,big.get(l)+2);
      // Across: every day gets some room, days with stops get as much as their stops need.
      let over=-1e9,done=-1e9;const x=[0],prev=new Map(),used=new Set(P.days.map(d=>d.k)),w=(W-ml-mr),slim=LONG?Math.min(1,w/n*.17):1;
      for(let d=P.from;d<=P.last;d++){const i=d-P.from;let v=i?x[i-1]+(used.has(d)?small?1.2:P.key==='month'?Math.min(37,w/n*.78):2.4:1)*slim:0;
        for(const l of all){const s=l.stops.find(s=>s.d===d);if(!s)continue;const r=rad(val(s.r)),p=prev.get(l);if(p)v=Math.max(v,p[0]+p[1]+r+(l.hub?small?-1:-.6:2));else if(l.main&&(!small||n<40))v=Math.max(v,over+r+3);prev.set(l,[v,r])}
        x[i]=v;for(const l of all){const p=prev.get(l);if(p&&p[2]===undefined&&l.stops.some(s=>s.d===d)){p[0]=v;p[2]=1}if(p&&l.main&&l.b===d)done=Math.max(done,v+p[1])}over=done}
      const spare=w-x[n-1];if(spare<w*(small?.05:.1)&&!force)return 0;
      const sq=spare<0?w/x[n-1]:1,X=d=>n===1?ml+w*.55:ml+x[d-P.from]*sq+Math.max(0,spare)*(d-P.from)/(n-1);
      sides=sides||arrange(list,hh,mid?hh(mid):0,X).side;// Before the bend only the stops there need room.
      const lead=l=>Math.max(l.main?pitch:pitch*.8,2+Math.max(0,...l.stops.filter(s=>X(s.d)<rects0+60).map(s=>rad(val(s.r)))));
      const st=arrange(list,lead,mid?lead(mid):0,X,sides),pad=few?16:small?14:20,foot=few?14:small?12:20;
      // Up and down: the middle runs low past the key, then climbs at 45 degrees to the centre.
      const up=st.U,dn=st.D,cols=up.map((u,i)=>[X(P.from+i),u,dn[i]]);
      // After the bend there is more height, so the lines stand further apart there and names fit between.
      const place=(l,offs,c)=>{
        const late=X(l.a)>c.xr,big1=big.get(l);let past=late;const o0=offs[0][late?2:1];
        const bend=c.xr+(c.yr<c.yl?.414:-.414)*o0,marks=[...offs.slice(1).map(q=>[X(q[0]-1)+big1*.2+4,q]),[bend]].sort((a,b)=>a[0]-b[0]),ev=[];let cur=offs[0],risen=false;
        for(const [x,q] of marks){if(q)cur=q;else{past=true;risen=true}ev.push([x,(risen?c.yr:c.yl)+cur[past?2:1]])}
        return follow(-400,c.yl+o0,ev,W+400)};
      const draft=c=>all.map(l=>{const full=place(l,l===mid?[[P.from,0,0]]:both(st.off.get(l),c.w.off.get(l)),c),p=P.days.length===1?cut(full,Math.max(X(l.a)-W*.2,14),Math.min(X(l.b)+W*.2,W-14)):cut(full,X(l.a),X(l.b));   // a single day still gets a line to stand on
        return {l,p,stops:l.stops.map(s=>({x:X(s.d),y:yAt(full,X(s.d)),r:rad(val(s.r)),s,l})),main:l.main}});
      const clear=out=>out.every(o=>o.stops.every(s=>s.y-s.r-8>=wall(s.x-s.r-4)&&s.y+s.r<axis-5)&&o.p.every((q,i)=>q[1]-10>=wall(q[0]-10)&&q[1]<axis-7&&(!i||open(o.p[i-1],q))));
      const open=(a,b)=>{for(let x=a[0];x<b[0];x+=12)if(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])<wall(x+14)-6)return false;return true};
      // The same steps with the narrow and the wide spacing
      const both=(a,b)=>{const ds=[...new Set([...a,...b].map(q=>q[0]))].sort((x,y)=>x-y),at=(l,d)=>{let v=l[0][1];for(const q of l)if(q[0]<=d)v=q[1];return v};return ds.map(d=>[d,at(a,d),at(b,d)])};
      let out=null;const starts=n===1?[-300]:few?[X(P.from)+big.get(all.reduce((a,l)=>big.get(l)>big.get(a)?l:a))*.8+up[0]*.414]:Array.from({length:70},(_,i)=>ml-60+i*(W*.8-ml+60)/70);if(few&&!small)for(let i=0;i<40;i++)starts.push(i*W/50);
      for(let pr=Math.max(pitch,few?22*tall:small?11:17*tall);!out;pr=pr-1.5<pitch&&pr>pitch?pitch:pr-1.5){
        const w=wides.get(f+' '+pr)||wides.set(f+' '+pr,(()=>{const h=l=>Math.max(l.main?pr:pr*.8,big.get(l)+2);return arrange(list,h,mid?h(mid):0,X,sides)})()).get(f+' '+pr);
        for(const xr of starts){if(out)break;
          const L=cols.filter(c=>c[0]<=xr),B=cols.map((c,i)=>[c[0],w.U[i],w.D[i]]).slice(L.length);if(!B.length)break;
          const [l1,h1]=L.length?L.reduce((a,[x,u,v])=>[Math.max(a[0],wall(x-14)+pad+u),Math.min(a[1],axis-foot-v)],[0,1e9]):[0,0];
          const b=B.reduce((a,[,u,v])=>[Math.max(a[0],top+pad+u),Math.min(a[1],axis-foot-v)],[0,1e9]);
          if(b[0]>b[1]||l1>h1)continue;
          const yr=(b[0]+b[1])/2,yl=L.length?Math.max(l1,Math.min(h1,(l1+h1)/2)):yr,base=follow(-400,yl,[[xr,yr]],W+400),q=yr<yl?.414:-.414;
          // The bend starts earlier for the lines on its inside, so neighbours stay apart.
          if(![...L,...B].every(([x,u,v])=>yAt(base,x+u*q)-u-pad*.7>=wall(x-14)&&yAt(base,x-v*q)+v<=axis-foot+6))continue;
          const o=draft({xr,yr,yl,w});if(clear(o))out=o}
        if(pr<=pitch)break}
      if(!out){if(!force)return null;const y=(top+axis)/2;out=draft({xr:-300,yr:y,yl:y,w:st})}
      return {f,R,tiny,peak,X,out,axis,cols,rad,small,roomy,ml,top,pitch,wall};
    };
    let m=null;for(let f=1.15;f>=.3&&!m;f*=.93)for(let gap=few?1.7:2.2;gap>=(few?.82:.6)&&!m;gap-=.2){m=attempt(f,gap);if(m===0)break}
    m=m||attempt(.3,.6,{});
    // The shore: level and 45 degree edges that keep clear of the lines.
    const step=small?46:74,need=[];for(let a=-step;a<W+step;a+=step){let y=1e9;for(const o of m.out){for(const s of o.stops)if(s.x>a-22&&s.x<a+step+22)y=Math.min(y,s.y-s.r);for(let x=a;x<=a+step;x+=8)if(x>=o.p[0][0]-10&&x<=o.p[o.p.length-1][0]+10)y=Math.min(y,yAt(o.p,x)-3)}need.push([a,y])}
    for(const n of need)if(n[1]>1e8){n[1]=null;n[2]=few}for(let i=1;i<need.length;i++)if(need[i][1]===null)need[i][1]=need[i-1][1];for(let i=need.length-2;i>=0;i--)if(need[i][1]===null)need[i][1]=need[i+1][1];
    for(const [a,b] of [[1,1],[need.length-2,-1]])for(let i=a;i>=0&&i<need.length;i+=b)need[i][1]=Math.min(need[i][1],need[i-b][1]+step*.9);
    // No bays: the coast climbs once and falls once. Where words stand above it, it stays below them.
    const L1=need.map(n=>n[1]),R1=L1.slice();for(let i=1;i<need.length;i++)L1[i]=Math.min(L1[i],L1[i-1]);for(let i=need.length-2;i>=0;i--)R1[i]=Math.min(R1[i],R1[i+1]);need.forEach((n,i)=>{n[1]=Math.max(L1[i],R1[i])});
    m.shore=need.map(([a,y,empty])=>[a,Math.min(empty?1e9:y-12,Math.max(y-(small?20:34),wall(a)+4))]);m.step=step;
    m.days=P.days.map(d=>d.k);m.near=new Map();for(const o of m.out)for(const s of o.stops){const k=s.s.d;if(!m.near.has(k))m.near.set(k,[]);m.near.get(k).push(s)}
    m.box=m.out.reduce((a,o)=>{for(const s of o.stops){a[0]=Math.min(a[0],s.x-s.r);a[1]=Math.min(a[1],s.y-s.r);a[2]=Math.max(a[2],s.x+s.r);a[3]=Math.max(a[3],s.y+s.r)}return a},[1e9,1e9,-1e9,-1e9]);
    M=m;scale();
  };

  // ---- View ----
  const now={x:0,y:0,z:1},to={x:0,y:0,z:1},ZMAX=14;
  const near=()=>to.z>1.01;
  const home=()=>{to.x=to.y=0;to.z=1;mark()};
  const mark=()=>{const n=near();el.classList.toggle('near',n);whole.disabled=!n;zout.disabled=!n;zin.disabled=to.z>=ZMAX;dirty=true;if(n)scale()};
  // Never let the map slide out of sight.
  const hold=()=>{if(!M)return;if(to.z<=1.01){home();return}const b=M.box,z=to.z,mx=W*.35,my=H*.3;
    to.x=Math.min(W-mx-b[0]*z,Math.max(mx-b[2]*z,to.x));to.y=Math.min(H-my-b[1]*z,Math.max(my-b[3]*z,to.y));mark()};
  const zoom=(k,x=W/2,y=H/2)=>{const z=Math.min(ZMAX,Math.max(1,to.z*k)),q=z/to.z;to.x=x-(x-to.x)*q;to.y=y-(y-to.y)*q;to.z=z;hold()};
  // The buttons zoom toward the nearest stop, so they never end on empty ground.
  const step=k=>{if(k<1){zoom(k);return}const cx=W/2,cy=(M.small?96:60)/2+M.axis/2;let b=null,bd=1e9;for(const o of M.out)for(const s of o.stops){const x=s.x*to.z+to.x,y=s.y*to.z+to.y,d=Math.hypot(x-cx,y-cy)-s.r*8;if(d<bd){bd=d;b=[x,y]}}
    zoom(k,b[0],b[1]);to.x+=(cx-b[0])*.6;to.y+=(cy-b[1])*.6;hold()};
  // Bring part of the map into the space beside the open card.
  const focus=(a,b,c,d,max)=>{
    const k=card.hidden?null:card.getBoundingClientRect(),wide=k&&k.width>W*.55,t=M.small?200:180;
    const l=20,r=k&&!wide?k.left-24:W-20,tp=k&&wide?190:t,bt=k&&wide?k.top-54:H-130;
    const z=Math.min(max,Math.max(1.02,Math.min((r-l)/(c-a),(bt-tp)/(d-b))));
    to.z=z;to.x=(l+r)/2-(a+c)/2*z;to.y=(tp+bt)/2-(b+d)/2*z;mark();
  };
  const card=document.getElementById('card');

  // ---- Drawing ----
  const hex=c=>{const n=parseInt(c.slice(1),16);return [n>>16,n>>8&255,n&255]};
  const light=c=>{const [r,g,b]=hex(c);return (r*.3+g*.59+b*.11)/255};
  const dark=new Map();const edge=c=>{if(!dark.has(c)){const [r,g,b]=hex(c);dark.set(c,light(c)>.9?INK:`rgb(${r*.72|0},${g*.72|0},${b*.72|0})`)}return dark.get(c)};
  const trace=(p,v,R)=>{
    g.beginPath();const q=i=>[p[i][0]*v.z+v.x,p[i][1]*v.z+v.y];let a=q(0);g.moveTo(a[0],a[1]);
    for(let i=1;i<p.length-1;i++){const b=q(i),c=q(i+1),r=Math.min(R,Math.hypot(b[0]-a[0],b[1]-a[1])*1.2,Math.hypot(c[0]-b[0],c[1]-b[1])*1.2);g.arcTo(b[0],b[1],c[0],c[1],r);a=b}
    const e=q(p.length-1);g.lineTo(e[0],e[1]);
  };
  // Long names lose their middle, not the date that tells two of the same name apart.
  const short=(t,max)=>{if(g.measureText(t).width<=max)return t;const e=DATED.exec(t);if(e){const d=max<200?e[0].replace(/ to .*/,')'):e[0];return short(t.slice(0,e.index),max-g.measureText(d).width)+d}let a=0,b=t.length;while(a<b){const m=(a+b+1)>>1;if(g.measureText(t.slice(0,m).trimEnd()+'…').width<=max)a=m;else b=m-1}return t.slice(0,a).trimEnd()+'…'};
  const CELL=4;let grid=new Uint8Array(0),gw=0,gh=0;let tags=[];
  const fill=(x0,y0,x1,y1,v)=>{for(let y=Math.max(0,y0/CELL|0);y<=Math.min(gh-1,y1/CELL|0);y++)for(let x=Math.max(0,x0/CELL|0);x<=Math.min(gw-1,x1/CELL|0);x++){const i=y*gw+x;if(grid[i]<v)grid[i]=v}};
  const busy=(x0,y0,x1,y1)=>{if(x0<4||y0<(M.small?98:62)||x1>W-4)return 9e9;let n=0;for(let y=y0/CELL|0;y<=(y1/CELL|0)&&y<gh;y++)for(let x=x0/CELL|0;x<=(x1/CELL|0);x++){const v=grid[y*gw+x];n+=v===3?1e6:v===4?200:v===2?60:v}return n};
  const weight=(o,k)=>(o.l.hub?M.small?4:6:o.main?few?9:M.small?4:6:M.small?2:3)*k;

  const draw=()=>{
    const v=now,k=Math.sqrt(v.z),sx=x=>x*v.z+v.x,sy=y=>y*v.z+v.y;
    g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=WATER;g.fillRect(0,0,W,H);
    const axis=T.mix(M.axis,H-(M.small?168:132),Math.min(1,(v.z-1)*4)),foot=axis+44;
    // Land, with the months as zones
    g.save();g.beginPath();const sh=M.shore,l=Math.min(-60,sx(sh[0][0])),e=Math.max(W+60,sx(sh[sh.length-1][0]+M.step));
    g.moveTo(l,foot);g.lineTo(l,sy(sh[0][1]));
    for(let i=1;i<sh.length;i++){const d=sh[i][1]-sh[i-1][1],c=Math.min(Math.abs(d),M.step*.9)/2,x=sh[i][0];if(!d)continue;const s=Math.sign(d);
      const m=(sh[i][1]+sh[i-1][1])/2;g.lineTo(sx(x-c),sy(sh[i-1][1]));if(Math.abs(d)>c*2){g.lineTo(sx(x),sy(sh[i-1][1]+s*c));g.lineTo(sx(x),sy(sh[i][1]-s*c))}g.lineTo(sx(x+c),sy(sh[i][1]))}
    g.lineTo(e,sy(sh[sh.length-1][1]));g.lineTo(e,foot);g.closePath();g.clip();
    const X=d=>sx(M.X(d)),half=d=>d<=P.from?-20:d>P.last?W+20+Math.max(0,sx(M.X(P.last))):(X(d-1)+X(d))/2;
    const brief=P.last-P.from<10,zones=few&&brief?Array.from({length:P.last-P.from+1},(_,i)=>[P.from+i,P.from+i+1]):P.key==='month'?weeksOf():monthsOf();
    zones.forEach(([a,b],i)=>{g.fillStyle=LAND[i%2];g.fillRect(half(a),0,half(b)-half(a)+1,foot)});
    if(hover?.stop||sel?.day){const d=hover?.stop?hover.stop.s.d:sel.day;g.fillStyle='#10263a14';const c=X(d),w=Math.max(10,Math.min(60,(half(d+1)-half(d))*.8));g.fillRect(c-w/2,0,w,foot)}
    g.restore();
    // Dates along the foot
    g.textBaseline='alphabetic';g.fillStyle=INK;
    const small=M.small;
    const gap=(M.X(P.last)-M.X(P.from))*v.z/(P.last-P.from)||W,top1=P.days.reduce((a,b)=>val(b)>val(a)?b:a),amounts=gap>=(small?46:41);placed.length=0;
    const spot=(x,w,pad=5)=>{if(x-w<3||x+w>W-(few?-20:3)||placed.some(p=>Math.abs(p[0]-x)<w+p[1]+pad))return false;placed.push([x,w]);return true};
    g.textAlign='center';
    if(!amounts){
      // The biggest day is named on the foot of the map.
      g.font=`700 13px ${FONT}`;const t=`${T.date(top1.k)}: ${T.fmt(by,val(top1))}`,w=g.measureText(t).width/2+8,x0=X(top1.k),x=Math.max(w+4,Math.min(W-w-4,x0));
      if(x0>0&&x0<W){placed.push([x,w]);g.fillRect(x0-1,axis-1,2,6);g.beginPath();const y=axis+3;g.moveTo(x-w+9,y);g.arcTo(x+w,y,x+w,y+19,9);g.arcTo(x+w,y+19,x-w,y+19,9);g.arcTo(x-w,y+19,x-w,y,9);g.arcTo(x-w,y,x+w,y,9);g.fill();g.fillStyle='#fff';g.fillText(t,x,axis+17)}
    }
    g.font=`${few?600:amounts?600:500} ${few&&!small?15:13}px ${FONT}`;
    const first=d=>amounts?M.near.has(d):T.dow(d)===0;
    for(const rest of amounts||gap>(P.key==='month'?9:17)?[false,true]:[false])for(let d=P.from;d<=P.last;d++){const x=X(d);if(x<-20||x>W+20||first(d)===rest)continue;
      const [n,name,week]=dayWords(d),t=few&&small?`${T.weekday(T.dow(d),'short')} ${n}`:few?brief?week:name:String(n),long=!few&&(gap>54||(amounts&&(d===P.from||n===1)))?name:t;
      const t1=[long,t].find(t=>spot(x,g.measureText(t).width/2,few?brief?0:8:5));if(!t1)continue;g.fillStyle=amounts?INK:'#38506a';g.fillText(t1,x,axis+17);if(!few)g.fillRect(x-.75,axis,1.5,4)}
    if(amounts){placed.length=0;g.font=`500 ${few&&!small?15:13}px ${FONT}`;g.fillStyle='#38506a';for(const q of [...P.days].sort((a,b)=>val(b)-val(a))){const x=X(q.k),t=T.fmt(by,val(q));if(x>0&&x<W&&spot(x,g.measureText(t).width/2,2))g.fillText(t,x,axis+36)}}
    else if(!few||!brief){g.textAlign='left';g.fillStyle=INK;g.font=`700 15px ${FONT}`;zones.forEach(([a,b],i)=>{const x0=half(a),x1=Math.min(W,half(b)),when=new Date(a*864e5),t0=P.key==='month'?x1-x0>130?`Week of ${T.date(T.monday(a))}`:T.date(T.monday(a)):T.date(a,{day:undefined,month:x1-x0>90?'long':'short'}),year=String(when.getUTCFullYear()),jan=!when.getUTCMonth(),t=(P.last-P.from>330&&P.key!=='month'?[...(!i||jan?[`${T.date(a,{day:undefined})} ${year}`]:[]),...(jan?[year]:[])]:[]).find(t=>g.measureText(t).width+8<=x1-x0)||t0,w=g.measureText(t).width;if(x1-w-6<8||x0>W-w||x1-x0<w+8)return;g.fillText(t,Math.min(x1-w-6,Math.max(x0+8,12)),axis+37)})}
    // Room taken, for the names
    if(gw!==Math.ceil(W/CELL)||gh!==Math.ceil(H/CELL)){gw=Math.ceil(W/CELL);gh=Math.ceil(H/CELL);grid=new Uint8Array(gw*gh)}else grid.fill(0);
    if(!near())for(const e of [h1,sub,key]){const r=e.getBoundingClientRect();if(r.width)fill(r.left,r.top,r.right+8,r.bottom,3)}else{const r=where.getBoundingClientRect();fill(r.left,r.top,r.right,r.bottom,3)}
    if(!card.hidden){const r=card.getBoundingClientRect();fill(r.left-6,r.top-6,W,H,3)}legend.style.visibility=card.hidden||W<=560?'':'hidden';
    fill(0,axis-2,W,H,3);
    // Close up, the map stays in its own window between the bar and the buttons.
    g.save();g.beginPath();g.rect(0,0,W,v.z>1.01?axis-4:foot);g.clip();
    // Lines
    const grow=T.reduced?1:T.ease(born/1.25);if(grow<1){g.save();g.beginPath();g.rect(0,0,T.mix(M.box[0]-20,W,grow),H);g.clip()}
    const focusOn=lit||hover?.line||null,order=M.out,pale=o=>focusOn&&o.l!==focusOn;
    g.lineCap='round';g.lineJoin='round';
    for(const pass of [0,1])for(let i=order.length-1;i>=0;i--){const o=order[i];if(!!pale(o)!==!pass)continue;
      const w=weight(o,k);trace(o.p,v,(few?26:16)*k);g.globalAlpha=1;
      g.strokeStyle=pale(o)?LAND[1]:'#fff';g.lineWidth=w+(o.main||o.l.hub?4:2.5);g.stroke();
      const c=pale(o)?'#d5dfe0':o.l.color;
      if(!pale(o)&&light(o.l.color)>.9){g.strokeStyle=INK;g.lineWidth=w+1;g.stroke();g.strokeStyle=c;g.lineWidth=w-2}else{g.strokeStyle=c;g.lineWidth=w}g.stroke();
      const hw=w/2+1;for(let j=1;j<o.p.length;j++){const a=o.p[j-1],b=o.p[j],L=Math.hypot(b[0]-a[0],b[1]-a[1])*v.z,n=Math.max(1,Math.ceil(L/6));for(let q=0;q<=n;q++){const x=sx(T.mix(a[0],b[0],q/n)),y=sy(T.mix(a[1],b[1],q/n));if(x>-9&&x<W+9)fill(x-hw,y-hw,x+hw,y+hw,1)}}}
    // Days when several named sessions ran: their stops are joined
    for(const [d,list] of M.near){const m=list.filter(s=>s.l.main);if(m.length<2)continue;let a=1e9,b=-1e9;for(const s of m){a=Math.min(a,s.y);b=Math.max(b,s.y)}const x=X(d);if(x<-30||x>W+30)continue;
      const w=post(k);g.strokeStyle=focusOn?'#9fb0b8':INK;g.lineWidth=w+(M.small?1.6:2.6);g.beginPath();g.moveTo(x,sy(a));g.lineTo(x,sy(b));g.stroke();g.strokeStyle='#fff';g.lineWidth=w;g.stroke();for(const s of m)s.joined=true;fill(x-w/2-2,sy(a),x+w/2+2,sy(b),2)}
    for(const pass of [0,1])for(const o of order){if(!!pale(o)!==!pass)continue;for(const s of o.stops){const x=sx(s.x),y=sy(s.y),r=s.r*k;if(x<-r-9||x>W+r+9||y<-r-9||y>H+r+9)continue;disc(x,y,r,o,pale(o),s);fill(x-r,y-r,x+r,y+r,4)}}
    if(grow<1)g.restore();
    names(v,k,sx,sy,focusOn,grow);
    g.restore();if(v.z>1.01){g.fillStyle=WATER;g.fillRect(0,0,W,M.small?96:60)}
    if(near())locate(v);
  };
  const placed=[];let lastTry=0,tried='';
  // Writing out a date is slow, so each is written once: [15, Dec 15, Tuesday, Dec 15]
  const written=new Map(),dayWords=d=>written.get(d)||written.set(d,[new Date(d*864e5).getUTCDate(),T.date(d),T.date(d,{weekday:'long'})]).get(d);
  const disc=(x,y,r,o,pale,s)=>{
    const c=pale?'#d5dfe0':o.l.color,big=r>5.5;
    if(!s.joined&&r<3&&r<weight(o,1)/2){g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#fff';g.fill();return}
    g.beginPath();g.arc(x,y,r+(big?1.8:1.4),0,7);g.fillStyle=pale?LAND[1]:'#fff';g.fill();
    g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=c;g.fill();
    if(!pale){g.lineWidth=big?1.8:1.2;g.strokeStyle=o.l.hub||!o.main?'#5d747d':edge(o.l.color);g.beginPath();g.arc(x,y,Math.max(.5,r-g.lineWidth/2),0,7);g.stroke()}
    // A stop with room for it carries its amount in the middle.
    s.told=false;if(r>24&&!pale){const t=T.fmt(by,val(s.s.r));g.font=`700 14px ${FONT}`;if(g.measureText(t).width/2+2<r*.74){s.told=true;g.beginPath();g.arc(x,y,r*.74,0,7);g.fillStyle='#fff';g.fill();g.fillStyle=INK;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y+1);return}}
    if(big){g.beginPath();g.arc(x,y,Math.min(r*.34,few?9:5),0,7);g.fillStyle='#fff';g.fill()}
  };
  const post=k=>(few?13:M.small?5:7.5)*k;
  const wide=(s,k)=>s.joined?Math.max(s.r*k,post(k)/2+4):s.r*k;
  const names=(v,k,sx,sy,focusOn,grow)=>{
    tags=[];if(grow<1&&grow<.6)return;
    g.textBaseline='middle';g.lineJoin='round';
    const mains=M.out.filter(o=>o.l!==focusOn&&o.main).sort((a,b)=>val(b.l.s)-val(a.l.s)),lead=M.out.filter(o=>o.l===focusOn),hubs=M.out.filter(o=>o.l.hub&&o.l!==focusOn),small=M.out.filter(o=>!o.main&&!o.l.hub&&o.l!==focusOn).sort((a,b)=>val(b.l.s)-val(a.l.s));
    let todo=[];
    const say=(t,font,c,o,cands,h,force)=>{
      g.font=font;const w=g.measureText(t).width;let best=null,bc=1e9;
      cands.forEach(([x,y,al,far],i)=>{const x0=al==='right'?x-w:al==='center'?x-w/2:x,q=busy(x0-3,y-h/2,x0+w+3,y+h/2)*10+i+(far&&busy(far[0]-3,Math.min(far[1]+4,y),far[0]+3,Math.max(far[1]-4,y))>=(mains.indexOf(o)<3&&!few?o.l.hub&&o.l!==focusOn?2500:1e6:200)?1e9:0);if(q<bc){bc=q;best=[x0,y,far]}});
      if(!best||bc>=(force===2?5e5:force?160:10))return false;const [x,y,far]=best;const e=far&&y+(far[1]>y?h/2-1:-h/2+1);
      if(far)fill(far[0]-2,Math.min(far[1],y),far[0]+2,Math.max(far[1],y),3);fill(x-4,y-h/2,x+w+4,y+h/2,3);
      todo.push({t,font,c,o,x,y,far,e,lx:far&&Math.max(x+6,Math.min(x+w-6,far[0])),x0:x-4,x1:x+w+4,y0:y-h/2-2,y1:y+h/2+2});return true};
    // Names go down in a few different orders and the one that fits the most is kept.
    const pin=list=>{for(const o of list){
      const a=o.stops[0],z=o.stops[o.stops.length-1],big=o.main||o.l.hub,fs=few?(M.small?14:15):big?14:13,f=`${big?650:500} ${fs}px ${FONT}`;g.font=f;
      const held=M.roomy&&a.r*k<=24?62:7,room=M.roomy?M.ml-26-Math.max(held,a.r*k+7):few?150:v.z>1.6?320:M.small?W<500?120:160:W<1200?190:222,t=short(nameOf(o.l),room),pl=focusOn&&o.l!==focusOn;
      let ax=sx(a.x),ay=sy(a.y),ar=wide(a,k),zx=sx(z.x),zy=sy(z.y),zr=wide(z,k);const h=fs+3,c=[];
      // When the start is off screen the name waits at the edge of the view.
      if(ax<0&&zx>60){const q=weight(o,k)/2+h/2+3,w=g.measureText(t).width;for(const x of [14,80,160,260,380]){if(x>zx-20)break;const y=sy(yAt(o.p,(x-v.x)/v.z)),y2=sy(yAt(o.p,Math.min(o.p[o.p.length-1][0],(x+w-v.x)/v.z)));c.push([x,Math.min(y,y2)-q,'left'],[x,Math.max(y,y2)+q,'left'])}}
      else if(ax<W){
        if(P.days.length===1)c.push([sx(o.p[0][0])-10,ay,'right'],[sx(o.p[o.p.length-1][0])+10,ay,'left']);
        c.push([ax-ar-held,ay,'right']);
        for(const up of [-1,1]){const y=ay+up*(ar+h/2+3);c.push([ax-ar,y,'left'],[ax+4,y,'right'],[ax,y,'center'])}
        const lw=weight(o,k)/2+h/2+3;c.push([ax+ar+4,ay-lw,'left'],[ax+ar+4,ay+lw,'left'],[zx+zr+7,zy,'left'],[zx+zr,zy-zr-h/2-3,'right'],[zx+zr,zy+zr+h/2+3,'right'],[ax-ar-7,ay-10,'right'],[ax-ar-7,ay+10,'right'])}
      if(big)for(const up of [-1,1])for(let x=Math.max(ax,8);x<Math.min(zx,W)-30;x+=36){const wx=(x-v.x)/v.z,tw=g.measureText(t).width/v.z,y0=yAt(o.p,wx);if(Math.abs(y0-yAt(o.p,wx+tw))<1)c.push([x,sy(y0)+up*(weight(o,k)/2+h/2+3),'left'])}
      if(big&&!o.l.hub)for(const s of mains.indexOf(o)<6?o.stops:[a]){const x=sx(s.x),y0=sy(s.y),r=wide(s,k);if(x>=0&&x<W)for(let q=2;q<8;q++)for(const up of [1,-1]){const e=y0+up*r,y=e+up*q*14;if(y>70)for(const [al,dx] of [['center',0],['left',-8],['right',8]])c.push([x+dx,y,al,[x,e]])}}
      if(o.l.hub)for(let i=2;i<o.stops.length;i+=3){const s=o.stops[i],x=sx(s.x),y0=sy(s.y);if(x>0&&x<W)for(let q=2;q<7;q++)for(const up of [1,-1])for(const [al,dx] of [['left',-8],['right',8]])c.push([x+dx,y0+up*(s.r*k+q*14),al,[x,y0+up*s.r*k]])}
      if(c.length)say(t,f,pl?'#8a9aa3':big?INK:'#41576a',o,c,h,o.l===focusOn?2:big);
    }};
    pin(lead);const clean=grid.slice(),base=todo,byX=[...mains].sort((a,b)=>a.p[0][0]-b.p[0][0]);let best=null,score=-1;
    const tries=[[...mains.slice(0,3),...hubs,...mains.slice(3)],[...hubs,...mains],[...hubs,...byX],[...hubs,...byX].reverse(),...mains.slice(1,6).map(m=>[m,...hubs,...mains.filter(q=>q!==m)]),...mains.slice(2,6).map(m=>[m,mains[0],mains[1],...hubs,...mains.slice(2).filter(q=>q!==m)])];
    // While the map moves, keep the order found last, so names do not jump about.
    // The same view again, as when the pointer passes over a line, keeps it too.
    const seen=[M.f,W,H,by,show,now.x,now.y,now.z].join();
    if(now.z!==to.z||now.x!==to.x||born<1.3||seen===tried)tries.splice(0,99,tries[lastTry]||tries[0]);
    for(const [ti,order] of tries.entries()){
      grid.set(clean);todo=[...base];pin(order);const n=todo.reduce((a,q)=>a+(q.o.l.hub?3:[9,5,4,3,3,3][mains.indexOf(q.o)]||1)-(q.far?.2:0),0);if(n>score+.01){score=n;best=[todo,grid.slice()];if(tries.length>1)lastTry=ti}}
    if(tries.length>1)tried=seen;todo=best[0];grid.set(best[1]);pin(small);
    // Amounts beside the stops that have room for them
    const all=[];for(const o of M.out)if(!focusOn||o.l===focusOn)for(const s of o.stops)if(few||s.r*k>(M.small?11:9)||o.l===focusOn||v.z>3)all.push(s);
    all.sort((a,b)=>b.r-a.r);let n=0;for(const s of all){if(n>70)break;if(s.told)continue;const x=sx(s.x),y=sy(s.y),r=wide(s,k);if(x<0||x>W)continue;n++;
      const o=M.out.find(o=>o.l===s.l),q=weight(o,k)/2+11,ends=[];if(s===o.stops[0])ends.push([x-r-8,y,'right']);if(s===o.stops[o.stops.length-1])ends.push([x+r+8,y,'left']);const t=(s.s.list&&v.z>2.2&&s.s.n>1?`${T.many(s.s.n,'session')}, `:'')+T.fmt(by,val(s.s.r));say(t,`${few?500:600} ${few?15:13}px ${FONT}`,few?'#2c445c':INK,o,[...(few?ends:[]),[x,y+r+12,'center'],[x,y-r-12,'center'],[x+r+5,y-q,'left'],[x+r+5,y+q,'left'],[x-r-5,y-q,'right'],[x-r-5,y+q,'right']],14)}
    for(const q of todo)if(q.far){g.lineCap='butt';g.beginPath();g.moveTo(q.far[0],q.far[1]);g.lineTo(q.lx,q.e);g.strokeStyle='#fff';g.lineWidth=4;g.stroke();g.strokeStyle=INK;g.lineWidth=1.4;g.stroke()}
    g.textAlign='left';g.strokeStyle='#ffffffe6';g.lineWidth=4;for(const q of todo){g.font=q.font;g.strokeText(q.t,q.x,q.y+1);g.fillStyle=q.c;g.fillText(q.t,q.x,q.y+1)}
    tags=todo;
  };
  // The small picture of where you are
  const locate=v=>{
    const c=mini,w=c.clientWidth,h=c.clientHeight,x=c.getContext('2d');if(!w)return;if(c.width!==w*dpr|0){c.width=w*dpr;c.height=h*dpr}
    const b=M.box,s=Math.min((w-16)/(b[2]-b[0]),(h-16)/(b[3]-b[1])),ox=(w-(b[2]-b[0])*s)/2-b[0]*s,oy=(h-(b[3]-b[1])*s)/2-b[1]*s;mini.map={s,ox,oy};
    x.setTransform(dpr,0,0,dpr,0,0);x.fillStyle='#fbfcfa';x.fillRect(0,0,w,h);
    for(let i=M.out.length-1;i>=0;i--){const o=M.out[i];x.strokeStyle=light(o.l.color)>.9?'#8d9aa0':o.l.color;x.lineWidth=o.main?1.6:1;x.beginPath();o.p.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a*s+ox,b*s+oy));x.stroke()}
    x.strokeStyle=INK;x.fillStyle='#10263a1c';x.lineWidth=2;const a=Math.max(1,-v.x/v.z*s+ox),t=Math.max(1,-v.y/v.z*s+oy),r=Math.min(w-1,(W-v.x)/v.z*s+ox),d=Math.min(h-1,(H-v.y)/v.z*s+oy);x.fillRect(a,t,r-a,d-t);x.strokeRect(a,t,r-a,d-t);
    const inv=px=>{const wx=(px-v.x)/v.z;let d=P.from;while(d<P.last&&M.X(d)<wx)d++;return d},f=inv(0),u=inv(W);const l=`${T.range(f,u)} in view`;if(whereText.textContent!==l)whereText.textContent=l;
  };
  const monthsOf=()=>{const l=[];let a=P.from;while(a<=P.last){const x=new Date(a*864e5),b=Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,1)/864e5;l.push([a,b]);a=b}return l};
  const weeksOf=()=>{const l=[];let a=P.from;while(a<=P.last){const b=T.monday(a)+7;l.push([a,b]);a=b}return l};

  // ---- Words and buttons ----
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head),key=T.el('ul','key',null,head),rowsK=[];
  if(!few)for(const l of [...lines,...(hub.stops.length?[hub]:[])]){const li=T.el('li','',null,key),b=T.btn('',()=>lit===l?T.close():openLine(l),li),i=T.el('i',light(l.color)>.9?'cased':'',null,b);i.style.background=l.color;const sp=T.el('span','',null,b),name=nameOf(l),cutAt=DATED.exec(name);sp.title=name;T.el('em','',cutAt?name.slice(0,cutAt.index):name,sp);if(cutAt)T.el('em','day',cutAt[0],sp);rowsK.push([T.el('b','','',b),l,b,li]);
    b.addEventListener('pointerenter',()=>{hover={line:l};dirty=true});b.addEventListener('pointerleave',()=>{hover=null;dirty=true})}
  else key.hidden=true;
  const facts=T.factbar(el,P,{day(){const q=T.stats(P);openDay((by==='cost'?q.bigDayCost:q.bigDay).k)},session(){const k=(by==='cost'?P.sessions[0]:T.stats(P).bigSession).k;const l=lines.find(l=>l.s.k===k);if(l)openLine(l);else{T.close();T.sessionCard(P.sessions[P.rank.get(k)])}}});
  const tools=T.el('div','tools',null,el);
  const group=(name,list,get,set)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return list.map(([k,l])=>[k,T.btn(l,()=>{if(get()===k)return;set(k);T.close();redo()},w),get])};
  const sw=group('Stop size shows',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k});
  if(!few)sw.push(...group('Lines',[['all','All'],['main','Named']],()=>show,k=>{show=k}));
  const zw=T.el('div','pair zoom',null,tools),zout=T.btn('−',()=>step(1/1.6),zw),zin=T.btn('+',()=>step(1.6),zw),whole=T.btn('Whole map',()=>{T.close();home()},zw);zout.setAttribute('aria-label','Zoom out');zin.setAttribute('aria-label','Zoom in');
  const legend=T.el('p','scale',null,el);
  const where=T.el('div','where',null,el),mini=T.el('canvas','',null,where),whereText=T.el('p','','',where);
  // What the sizes mean, always for the zoom on screen. Below the first amount every stop is the same small dot.
  const scale=()=>{if(!M)return;if(!P[by]){legend.replaceChildren(T.el('span','','Nothing here had a price'));return}const k=Math.sqrt(to.z),low=M.peak*(M.tiny/M.R)**2,e=10**Math.floor(Math.log10(low)),least=Math.floor(low/e)*e,nice=(by==='cost'?[.01,.1,1,10,100,500]:[1,10,100,1e3,1e4,1e5,1e6,1e7,1e8,5e8]).filter(n=>n>least*2&&n<=M.peak*1.05&&M.R*Math.sqrt(n/M.peak)*k<=(W<=560?14:22)).slice(W<=900?-1:-2);
    legend.replaceChildren();if(!few)T.el('span','wider','Busy days are drawn wider',legend);T.el('span','of','Stop size',legend);
    for(const n of by==='cost'&&least<.01?nice:[least,...nice]){const s=T.el('span','',null,legend),r=(n===least?M.tiny:M.R*Math.sqrt(n/M.peak))*k;s.innerHTML=`<svg width="${2*r}" height="${2*r}" aria-hidden="true"><circle cx="${r}" cy="${r}" r="${Math.max(.5,r-.8)}" fill="#fff" stroke="${INK}" stroke-width="1.6"/></svg>`;s.append((n===least?'under ':'')+T.fmt(by,n).replace(/\.0+(?=\D|$)/,''))}};
  const redo=()=>{
    for(const [k,b,get] of sw)b.setAttribute('aria-pressed',k===get());
    const c=by==='cost';facts.set(by);h1.textContent=c?T.usd(P.cost):T.tok(P.tokens);
    sub.textContent=`${c?'at API prices':'tokens'}, ${T.range(P.from,P.last)}. Each line is a session, each stop a day it ran, ${P[by]?`bigger when it ${c?'cost':'used'} more`:'all one size because nothing had a price'}. ${LONG&&hub.stops.length&&!few?'Gray stops hold a week. ':''}${press} one.`;
    rowsK.sort((a,b)=>(a[1].hub?1:0)-(b[1].hub?1:0)||val(b[1].s)-val(a[1].s));rowsK.forEach(([e,l,,li],i)=>{e.textContent=T.fmt(by,val(l.s));if(key.children[i]!==li)key.insertBefore(li,key.children[i])});
    cv.setAttribute('role','img');cv.setAttribute('aria-label',`Map of ${T.many(lines.length,'session line')}${singles.length?` and ${hubName}`:''}, ${T.range(P.from,P.last)}. Use the left and right arrow keys to step through days, up and down for lines.`);
    if(W)sizeKey(),layout();born=0;home();Object.assign(now,to)};
  const sizeKey=()=>{if(few)return;const row=H<=820?26:28,f=facts.getBoundingClientRect().top,k=key.getBoundingClientRect().top;key.style.maxHeight=Math.max(84,(Math.floor((Math.min(f-160,k+(H>900?336:H>820?198:145))-k)/row-.5)+.55)*row)+'px'};

  // ---- Cards ----
  const openDay=d=>{
    const i=P.days.findIndex(x=>x.k===d),day=P.days[i];if(!day)return;const go=j=>j>=0&&j<P.days.length?()=>openDay(P.days[j].k):null;
    T.close();lit=null;sel={day:d};
    T.card({title:T.date(d,{weekday:'long'}),sub:`${T.tok(day.t)} tokens, ${T.usd(day.c)} at API prices`,items:T.sessionItems(day),prev:go(i-1),next:go(i+1),close(){sel=null;dirty=true;home()}});
    const st=M.near.get(d)||[];if(st.length){const y0=Math.min(...st.map(s=>s.y-s.r)),y1=Math.max(...st.map(s=>s.y+s.r)),x=M.X(d),w=few?Math.min(330,W*.4):W*.16,x1=Math.min(x+w,Math.max(x+30,M.box[2]+(few?70:20)));focus(x1-w*2,y0-24,x1,y1+24,few?1.15:3)}
    dirty=true};
  const openHub=s=>{
    const i=hub.stops.indexOf(s),go=j=>hub.stops[j]?()=>openHub(hub.stops[j]):null,m=new Map();for(const r of s.list){const e=m.get(r.s)||m.set(r.s,{s:r.s,t:0,c:0}).get(r.s);e.t+=r.t;e.c+=r.c}T.close();sel={day:s.d};lit=hub;
    T.card({title:`${T.many(s.n,kind)}, ${span(s.a,s.b)}`,sub:`${T.tok(s.r.t)} tokens, ${T.usd(s.r.c)} at API prices`,items:[...m.values()].sort((a,b)=>val(b)-val(a)).map(r=>[full(r.s),r.t,r.c]),prev:go(i-1),next:go(i+1),close(){sel=null;lit=null;dirty=true;home()}});
    const q=M.near.get(s.d).find(q=>q.l===hub),w=W*.16;focus(q.x-w,q.y-60,q.x+w,q.y+60,3);dirty=true};
  const openLine=l=>{
    if(!l)return;T.close();
    if(show==='main'&&!l.main){show='all';redo()}
    lit=l;const close=()=>{lit=null;for(const [,,b] of rowsK)b.setAttribute('aria-pressed',false);dirty=true;home()};
    if(l.hub)T.card({title:hubName,sub:`${T.tok(l.s.t)} tokens, ${T.usd(l.s.c)} at API prices`,items:singles.slice().sort((a,b)=>val(b)-val(a)).map(s=>[full(s.k),s.t,s.c]),close});
    else{const n=l.stops.length,was=T.start(l.s.k);T.card({title:nameOf(l).replace(DATED,''),sub:`${was<P.from?`Began ${T.date(was)}. `:''}${l.a===l.b?`Ran on ${T.date(l.a)} only`:`Ran ${span(l.a,l.b)}, on ${n} days`}. ${T.tok(l.s.t)} tokens, ${T.usd(l.s.c)} at API prices.`,
      items:[...l.s.rows].sort((a,b)=>a.d-b.d).map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),close})}
    for(const [,o,b] of rowsK)b.setAttribute('aria-pressed',o===l);
    if(l.hub){dirty=true;return}
    const o=M.out.find(o=>o.l===l);let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const s of o.stops){a=Math.min(a,s.x-s.r);c=Math.max(c,s.x+s.r);b=Math.min(b,s.y-s.r);d=Math.max(d,s.y+s.r)}
    focus(a-(few?210:M.small?40:90),b-50,c+(M.small?24:60),d+50,few?1.1:M.small?5:3);dirty=true};

  // ---- Pointer ----
  for(const [k,b] of sw)if(k==='main')b.title='Only the sessions with a color of their own';
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const find=(x,y,touch)=>{
    const v=now,k=Math.sqrt(v.z);let best=null,bd=touch?20:9;
    for(const o of M.out)for(const s of o.stops){const d=Math.hypot(s.x*v.z+v.x-x,s.y*v.z+v.y-y)-s.r*k;const q=d<0?d/(s.r*k)*2:d;if(d<bd&&(best===null||q<best.q))best={q,stop:s,line:o.l}}
    if(best&&best.q<4)return best;
    for(const t of tags)if(x>t.x0&&x<t.x1&&y>t.y0&&y<t.y1)return {line:t.o.l};
    let lb=null,ld=touch?16:8;for(const o of M.out)for(let i=1;i<o.p.length;i++){const ax=o.p[i-1][0]*v.z+v.x,ay=o.p[i-1][1]*v.z+v.y,bx=o.p[i][0]*v.z+v.x,by=o.p[i][1]*v.z+v.y,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(ax+dx*t-x,ay+dy*t-y);if(d<ld){ld=d;lb={line:o.l}}}
    return lb&&(!best||ld<best.q)?lb:best};
  const say=(h,x,y)=>{
    tip.hidden=!h;if(!h)return;tip.replaceChildren();const l=h.line;
    if(h.stop){const s=h.stop.s,day=P.days.find(d=>d.k===s.d);T.el('b','',l.hub?T.many(s.n,kind):nameOf(l),tip);tip.append(T.el('br'),`${l.hub&&s.a<s.b?span(s.a,s.b):T.date(s.d,{weekday:'short'})}: ${T.tok(s.r.t)}, ${T.usd(s.r.c)}`);
      const n=day.rows.length;if(n>1&&!(l.hub&&s.a<s.b))tip.append(T.el('br'),`${n} sessions that day, ${T.tok(day.t)} in all`)}
    else{T.el('b','',nameOf(l),tip);const n=l.stops.length;tip.append(T.el('br'),l.a===l.b?`Only ${T.date(l.a)}`:`${span(l.a,l.b)}, on ${n} days`,T.el('br'),`${T.tok(l.s.t)} tokens, ${T.usd(l.s.c)}`)}
    const w=tip.offsetWidth,ht=tip.offsetHeight;tip.style.transform=`translate(${Math.max(8,Math.min(x+16,W-w-8))}px,${y-ht-14<64?y+20:y-ht-14}px)`};
  const pts=new Map();let drag=null;
  cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);try{cv.setPointerCapture(e.pointerId)}catch{}drag={x:e.clientX,y:e.clientY,vx:to.x,vy:to.y,z:to.z,moved:drag?.moved||0,span:0,mx:0,my:0}});
  cv.addEventListener('pointermove',e=>{
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),mx=(a.clientX+b.clientX)/2,my=(a.clientY+b.clientY)/2;drag.moved=99;
        if(!drag.span){drag.span=s;drag.mx=mx;drag.my=my;drag.vx=to.x;drag.vy=to.y;drag.z=to.z;return}
        const z=Math.min(ZMAX,Math.max(1,drag.z*s/drag.span)),q=z/drag.z;to.x=mx-(drag.mx-drag.vx)*q;to.y=my-(drag.my-drag.vy)*q;to.z=z;hold();Object.assign(now,to);return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));if(drag.moved<6)return;
      tip.hidden=true;hover=null;if(near()){cv.classList.add('grab');to.x=drag.vx+dx;to.y=drag.vy+dy;hold();now.x=to.x;now.y=to.y}return}
    if(e.pointerType==='touch')return;const h=M&&find(e.clientX,e.clientY);if(h?.line!==hover?.line||h?.stop!==hover?.stop)dirty=true;hover=h;cv.classList.toggle('hit',!!h);say(h,e.clientX,e.clientY)});
  const up=e=>{pts.delete(e.pointerId);cv.classList.remove('grab');
    if(drag&&drag.moved<6&&e.type==='pointerup'){const h=find(e.clientX,e.clientY,e.pointerType==='touch');tip.hidden=true;hover=null;if(!h)T.close();else if(h.stop)h.stop.l.hub?openHub(h.stop.s):openDay(h.stop.s.d);else openLine(h.line)}
    if(!pts.size)drag=null;else{const p=[...pts.values()][0];drag={x:p.clientX,y:p.clientY,vx:to.x,vy:to.y,z:to.z,moved:99,span:0}}dirty=true};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('pointerleave',()=>{tip.hidden=true;if(hover){hover=null;dirty=true}});
  cv.addEventListener('dblclick',e=>e.preventDefault());
  cv.addEventListener('wheel',e=>{e.preventDefault();tip.hidden=true;if(near()&&!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){to.x-=e.deltaX;hold();return}zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)),e.clientX,e.clientY)},{passive:false});
  const jump=e=>{const m=mini.map,b=mini.getBoundingClientRect();if(!m)return;to.x=W/2-(e.clientX-b.left-m.ox)/m.s*to.z;to.y=H/2-(e.clientY-b.top-m.oy)/m.s*to.z;hold()};
  mini.addEventListener('pointerdown',e=>{try{mini.setPointerCapture(e.pointerId)}catch{}jump(e)});mini.addEventListener('pointermove',e=>{if(e.buttons)jump(e)});
  redo();
  return {size(w,h){if(M&&w===W&&h===H)return;if(M)T.close();W=w;H=h;dpr=Math.min(devicePixelRatio||1,2);cv.width=w*dpr;cv.height=h*dpr;cv.style.width=w+'px';cv.style.height=h+'px';sizeKey();layout();if(sel||lit){}else{home();Object.assign(now,to)}dirty=true},
    key(e,down){if(!down||e.metaKey||e.ctrlKey||e.altKey)return;
      const s={ArrowLeft:-1,ArrowRight:1}[e.key],u={ArrowUp:-1,ArrowDown:1}[e.key],n=P.days.length;
      if(s){e.preventDefault();const i=P.days.findIndex(d=>d.k===sel?.day);openDay(P.days[i<0?(s>0?0:n-1):Math.min(n-1,Math.max(0,i+s))].k)}
      else if(u){if(e.target.closest?.('.key'))return;e.preventDefault();const l=[...lines].sort((a,b)=>val(b.s)-val(a.s)),i=l.indexOf(lit);openLine(l[i<0?(u>0?0:l.length-1):Math.min(l.length-1,Math.max(0,i+u))])}
      else if(e.key==='+'||e.key==='='){e.preventDefault();step(1.6)}else if(e.key==='-'){e.preventDefault();step(1/1.6)}else if(e.key==='0'){e.preventDefault();T.close();home()}
      else if(e.key==='Escape'&&near())home()},
    frame(dt){
      if(!M)return;if(born<1.4){born+=dt;dirty=true}
      const k=T.reduced?1:1-Math.exp(-dt*7),far=Math.abs(now.x-to.x)+Math.abs(now.y-to.y)+Math.abs(now.z-to.z)*200;
      if(far>.4){now.z=T.mix(now.z,to.z,k);now.x=T.mix(now.x,to.x,k);now.y=T.mix(now.y,to.y,k);dirty=true}else if(far){Object.assign(now,to);dirty=true}
      if(dirty&&!T.still){dirty=false;draw()}},
    get view(){return {M,now,to,lines,hub,tags,redraw(){dirty=true}}},
    destroy(){el.classList.remove('metro','near');el.style.removeProperty('--ink')}};
}});
