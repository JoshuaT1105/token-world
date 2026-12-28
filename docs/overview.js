// Overview: every number on one sheet. One filter (a session, a span of days, or both) drives everything on it.
{
// What the person chose stays when they switch period or hide names. Filters go when they leave and come back.
const keep={by:'tokens',unit:'day',sum:false,sort:'by',flip:false,s:null,a:null,b:null,key:'',hide:null};
const SVG='http://www.w3.org/2000/svg';
const cachedOn=new Map(Object.entries(window.DATA.cached).map(([d,n])=>{const [y,m,x]=d.split('-').map(Number);return [Date.UTC(y,m-1,x)/864e5,n]}));
const month1=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
const month2=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth()+1,1)/864e5};
const add=(l,k)=>l.reduce((a,r)=>a+r[k],0);
const gather=(l,f)=>{const m=new Map();for(const r of l){const k=f(r),g=m.get(k)||m.set(k,{k,t:0,c:0,rows:[]}).get(k);g.t+=r.t;g.c+=r.c;g.rows.push(r)}return [...m.values()]};
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const many=(n,w)=>`${n.toLocaleString('en-US')} ${w}${n===1?'':'s'}`;
// The calendar's shades mean the same amounts in every period and under every filter, so they can be compared.
// Somebody whose biggest day is small gets the same steps a power of ten or more lower.
const steps={tokens:[1e6,1e7,1e8,3e8],cost:[1,10,100,300]},shades=['#b0d2c8','#7fb5ab','#468b8b','#1f5c68','#0c2a34'];
{const days=T.get('total').days;for(const [by,k] of [['tokens','t'],['cost','c']]){const most=Math.max(...days.map(d=>d[k]));let f=1;while(most&&most<steps[by][1]*f&&f>1e-5)f/=10;steps[by]=steps[by].map(x=>+(x*f).toPrecision(3))}}
const plainly={tokens:x=>T.tok(x).replace(/\.0+(?=\D|$)/,''),cost:x=>x<1?T.usd(x):'$'+x};
const edge=Object.fromEntries(['tokens','cost'].map(by=>[by,['under '+plainly[by](steps[by][0]),...steps[by].map(x=>plainly[by](x)+'+')]]));
const paper='#cfe3dc',ink='#12343f',sea='#468b8b';

WORLDS.push({key:'overview',label:'Overview',bg:paper,fg:ink,on:paper,make(el,P){
  const all=T.get('total'),S=keep;
  if(S.key===P.key&&S.hide===T.hide)S.s=S.a=S.b=null;          // came back from another world
  if(S.key!==P.key)S.a=S.b=null;
  if(S.s!==null&&!P.rank.has(S.s))S.s=null;
  S.key=P.key;S.hide=T.hide;
  const units=P.weeks.length<2?['day']:P.days.length&&month1(P.from)===month1(P.last)?['day','week']:['day','week','month'];
  let unit=units.includes(S.unit)?S.unit:'day',col=false,small=false,short=false,snug=false,hover=null,peek=null,find='',every=false;
  const dated=P.last-P.from>330?{year:'numeric'}:{},old=all.last-all.from>330?{year:'numeric'}:{};   // dates carry their year once there is more than about a year of them
  const v=()=>S.by==='cost'?'c':'t',fmt=x=>T.fmt(S.by,x);
  const range=(a,b)=>a===b?T.date(a,{weekday:'short',...dated}):T.range(a,b);
  const root=T.el('div','ov',null,el);

  // --- The sheet ---
  const head=T.el('div','head',null,root),h1=T.el('h1','big','',head),sub=T.el('p','','',head);
  const facts=T.el('dl','ovfacts',null,root);
  T.el('div','ovband',null,root);const line=T.el('div','ovline',null,root);line.setAttribute('role','status');
  const chart=T.el('div','ovchart',null,root),cv=T.el('canvas','',null,chart),cx=cv.getContext('2d'),marks=T.el('div','marks',null,chart);
  cv.setAttribute('role','img');
  const tools=T.el('div','tools',null,root),low=T.el('div','ovlow',null,root);
  const cal=T.el('section','ovcal',null,low),svg=document.createElementNS(SVG,'svg');cal.append(svg);svg.setAttribute('role','img');
  const list=T.el('section','ovlist',null,low),lh=T.el('div','lh',null,list),count=T.el('p','','',lh),box=T.el('input','',null,lh);
  box.type='search';box.placeholder='Find a session';box.setAttribute('aria-label','Find a session by name');
  const roll=T.el('div','roll',null,list),sorts=T.el('div','sorts',null,roll),ol=T.el('ol','',null,roll),none=T.el('p','none','',roll),more=T.btn('',()=>{every=!every;rows()},roll,'more');
  const tip=T.el('div','tip',null,el);tip.hidden=true;

  // --- Which rows count right now ---
  const inSpan=(l,a=S.a,b=S.b)=>a===null?l:l.filter(r=>r.d>=a&&r.d<=b);
  const part=l=>{const from=S.a??P.from,last=S.b??P.last;let cached=0;for(const [d,n] of cachedOn)if(d>=from&&d<=last)cached+=n;
    return {key:'part',from,last,rows:l,tokens:add(l,'t'),cost:add(l,'c'),cached,rank:P.rank,
      sessions:gather(l,r=>r.s).sort((x,y)=>y.c-x.c||y.t-x.t),days:gather(l,r=>r.d).sort((x,y)=>x.k-y.k)}};
  let base=P,Q=P;   // base: the span of days. Q: the span and the session.
  const work=()=>{base=S.a===null?P:part(inSpan(P.rows));Q=S.s===null?base:part(base.rows.filter(r=>r.s===S.s))};

  // --- Facts: the shared ones, with a few swapped where they would say nothing about one day or one session ---
  const lines=()=>{
    const k=v(),whole=S.by==='cost'?base.cost:base.tokens,mine=S.by==='cost'?Q.cost:Q.tokens;
    if(!Q.rows.length)return [['total',S.by==='cost'?'Tokens':'At API prices','none','nothing ran in these days']];
    const l=new Map(T.factLines(Q,S.by).map(x=>[x[0],x])),st=T.stats(Q);
    if(l.has('active')&&st.active<st.span&&st.streak.n===1)l.get('active')[3]=st.active===1?`on ${T.date(st.streak.from,dated)}`:'never two days in a row';
    // A span shorter than a week has weekdays that never came up; leave those out of the busiest one.
    if(l.has('weekday')){const w=st.weekdays.filter(x=>x.n).sort((x,y)=>y[k]/y.n-x[k]/x.n)[0];l.set('weekday',['weekday','Busiest weekday',T.weekday(w.i),`${fmt(w[k]/w.n)} on average`])}
    if(S.s!==null){
      const place=1+base.sessions.filter(x=>x[k]>mine).length,g=all.sessions.find(x=>x.k===S.s),to=Math.max(...g.rows.map(r=>r.d));
      const one=S.a!==null&&S.a===S.b,own=add(P.rows.filter(r=>r.s===S.s),k);
      if(one)for(const x of ['active','average','day','weekday'])l.delete(x);
      if(one)l.set('own',['own','Share of session',T.pct(mine/own),`of ${fmt(own)} ${P.key==='week'||P.key==='month'?'this '+P.key:'in total'}`]);
      l.set('sessions',['sessions',one?'Share of the day':'Share of it all',T.pct(mine/whole),`of ${fmt(whole)}`]);
      l.set('session',['place','Place',nth(place),`of ${many(base.sessions.length,'session')}, by ${S.by}`]);
      l.set('reread',['first','First used',T.date(T.start(S.s),old),to===T.start(S.s)?'and only that day':`last used ${T.date(to,old)}`]);
    }else if(S.a!==null&&S.a===S.b){
      const d=P.days.find(x=>x.k===S.a),n=P.days.length,avg=(S.by==='cost'?P.cost:P.tokens)/n,was=all.days.find(x=>x.k===S.a-1);
      return [l.get('total'),['place','Place',nth(1+P.days.filter(x=>x[k]>d[k]).length),`of ${many(n,'day')} used`],
        ['against','Against average',T.times(d[k]/avg-1),`an average day is ${fmt(avg)}`],['before','Day before',was?fmt(was[k]):'none',T.date(S.a-1,{weekday:'short'})],
        ['sessions','Sessions',String(Q.sessions.length),`${Q.sessions.filter(x=>T.start(x.k)===S.a).length||'none'} began that day`],l.get('session'),
        ['share','Share of it all',T.pct(d[k]/(S.by==='cost'?P.cost:P.tokens)),`of ${fmt(S.by==='cost'?P.cost:P.tokens)}`],l.get('reread')];
    }
    return [...l.values()];
  };
  const touch=matchMedia('(pointer:coarse)').matches;
  const drawFacts=()=>{
    const st=Q.rows.length?T.stats(Q):null;
    const go={day:()=>choose({a:S.by==='cost'?st.bigDayCost.k:st.bigDay.k,b:S.by==='cost'?st.bigDayCost.k:st.bigDay.k}),session:()=>choose({s:S.by==='cost'?Q.sessions[0].k:st.bigSession.k})};
    facts.replaceChildren();
    for(let [k,label,value,note] of lines()){if(k==='session'&&snug)note=note.replace(' of it all','');   // leaves room for the whole name
      const f=T.el('div','',null,facts);f.dataset.k=k;T.el('dt','',label,f);const dd=T.el('dd','',null,f);
      if(go[k]&&!(k==='day'&&S.a!==null&&S.a===S.b)){const b=T.btn(value,go[k],dd);b.setAttribute('aria-label',`${label}: ${value}, ${note}`)}else T.el('b','',value,dd);
      T.el('dd','note',note,f).title=note}
  };

  // --- Headline and the line that says which filter is on ---
  const chip=(text,off,color)=>{const b=T.btn('',off,line,'chip');if(color)T.el('i','',null,b).style.background=color;T.el('span','',text,b).title=text;T.el('em','','×',b);b.setAttribute('aria-label',`Remove filter: ${text}`)};
  const words=()=>{
    const c=S.by==='cost',n=c?Q.cost:Q.tokens,whole=c?P.cost:P.tokens,on=S.s!==null||S.a!==null;
    h1.textContent=fmt(n);
    sub.textContent=`${c?'at API prices':'tokens'}, ${S.a===null?range(P.from,P.last):range(S.a,S.b)}. `+(on?`${n?T.pct(n/whole).replace('under','Under'):'None'} of the ${fmt(whole)} ${P.key==='week'||P.key==='month'?'this '+P.key:'in total'}.`:S.sum?`Each ${unit} added to the ones before.`:(unit==='day'?P.from===P.last:P.weeks.length<2)?`One bar for the ${unit}, stacked by session.`:`A bar per ${unit}, stacked by session.`)+(c&&!P.cost?' These sessions were free.':'');
    line.replaceChildren();line.classList.toggle('on',on);
    if(!on){T.el('span','hint',touch?'Tap a bar or a session to look closer. Drag across bars to pick days.':short||el.clientWidth<960?'Click a bar or a session. Drag to pick days.':'Click a bar or a session to see only that. Drag across the bars to pick a span of days.',line);
      const n=P.sessions.length-6;if(n>0&&!small){const g=T.el('span','gray','',line);T.el('i','',null,g).style.background=T.other;g.append(`${many(n,'other session')} ${n===1?'is':'are'} gray`)}return}
    T.el('b','','Showing only',line);
    if(S.s!==null)chip(T.full(S.s),()=>choose({s:null}),T.color(P,S.s));
    if(S.a!==null)chip(range(S.a,S.b),()=>choose({a:null,b:null}));
    if(S.s!==null&&!small)T.el('span','hint','Bars are scaled to this session',line);
    T.btn('Show everything',()=>choose({s:null,a:null,b:null}),line,'back');
  };

  // --- Chart. Seven layers a bar: the six coloured sessions and the rest in gray. ---
  let slots=[],from=[],to=[],born=0,span=1,dirty=true,scale=1,W=0,H=0,gx=0,top=0,floor=0,sw=1,wide=false;
  const layer=s=>{const r=P.rank.get(s);return r<6?r:6};
  const nice=m=>{const e=10**Math.floor(Math.log10(m/3)),f=m/3/e;return (f<1.5?1:f<3.5?2:f<7.5?5:10)*e};
  const rung=()=>{let m=scale,s=nice(m);while(s/scale*(floor-top)<20&&s<scale/2)s=nice(m*=2);return s};   // amounts up the side never touch
  const makeSlots=()=>{slots=[];
    if(unit==='day')for(let d=P.from;d<=P.last;d++)slots.push({a:d,b:d});
    else for(let d=P.from;d<=P.last;){const e=unit==='week'?T.monday(d)+6:month2(d)-1;slots.push({a:d,b:Math.min(P.last,e)});d=e+1}};
  const fill=()=>{ // values under the session filter; the span only dims, so the days around it stay to compare with
    const k=v();let run=Array(7).fill(0);
    for(const o of slots){o.rows=P.rows.filter(r=>r.d>=o.a&&r.d<=o.b);o.t=add(o.rows,'t');o.c=add(o.rows,'c');o.seg=Array(7).fill(0);
      for(const r of o.rows)if(S.s===null||r.s===S.s)o.seg[layer(r.s)]+=r[k];
      o.v=o.seg.reduce((a,b)=>a+b,0);run=run.map((x,i)=>x+o.seg[i]);o.show=S.sum?run:o.seg;o.h=o.show.reduce((a,b)=>a+b,0)}
    scale=Math.max(...slots.map(o=>o.h))||1};
  const setBars=fresh=>{
    if(fresh)makeSlots();fill();
    const next=slots.map(o=>o.show.map(x=>x/scale));
    from=fresh||from.length!==next.length?next.map(r=>r.map(()=>0)):now();to=next;born=0;span=fresh?.9:.45;if(T.reduced)born=9;
    plot();dirty=true};
  const at=i=>{const lag=span>.5?i/Math.max(1,slots.length-1)*.4:0;return T.reduced?1:T.ease((born-lag)/span)};
  const now=()=>to.map((r,i)=>r.map((x,j)=>T.mix(from[i]?.[j]??0,x,at(i))));
  const say=(cls,text,x,y,p=marks,tag='div')=>{const e=T.el(tag,cls,text,p);e.style.left=x+'px';e.style.top=y+'px';return e};
  const plot=()=>{ // everything around the bars: scale, dates, amounts
    if(!W)return;marks.replaceChildren();
    const n=slots.length,segs=unit==='day'&&P.weeks.length>1&&W/n<170?gather(slots,o=>P.weeks.length<8?T.monday(o.a):month1(o.a)):[];
    wide=W/n>=170;gx=wide?0:46;sw=(W-gx)/n;
    const under=!wide&&sw>=(unit==='day'?20:12),labels=!wide&&sw>=(S.by==='cost'?48:40);
    const two=segs.some(g=>g.rows.length*sw<112&&g.rows.length>2);   // narrow months put their total on a second line
    top=wide?6:26;floor=H-(wide?2:(under?22:0)+(segs.length?two?42:24:0)+(under||segs.length?0:4));
    if(!wide){const step=rung();for(let y=step;y<=scale*1.001;y+=step)say('tick',fmt(y).replace(/\.0+(?=\D|$)/,''),0,floor-y/scale*(floor-top))}
    let big=slots.reduce((a,o)=>o.h>a.h?o:a),lastM='';
    slots.forEach((o,i)=>{const x=gx+i*sw,y=floor-o.h/scale*(floor-top);
      if(wide){
        const e=say('side','',x+Math.min(120,sw*.27)+14,top-4);e.style.width=sw-Math.min(120,sw*.27)-(sw<260?20:30)+'px';
        T.el('p','',unit==='day'?T.date(o.a,{weekday:'long'}):unit==='week'?range(o.a,o.b):T.date(o.a,{month:'long',day:undefined}),e);T.el('b','big',fmt(S.sum?o.h:o.v),e);
        const g=gather(o.rows.filter(r=>S.s===null||r.s===S.s),r=>r.s).sort((p,q)=>q[v()]-p[v()]),fit=Math.min(unit==='day'?9:6,Math.max(1,Math.floor((floor-top-66)/21))),m=g.length>fit?fit-1:g.length;
        if(S.sum)T.el('span','',`${fmt(o.v)} added`,e);
        else{for(const s of g.slice(0,m)){const w=T.el('span','',null,e);T.el('i','',null,w).style.background=T.color(P,s.k);T.el('u','',T.full(s.k),w).title=T.full(s.k);if(sw>=260)T.el('em','',fmt(s[v()]),w)}
          if(g.length>m&&fit>1){const w=T.el('span','',null,e);T.el('i','',null,w);T.el('u','',`${g.length-m} more`,w);if(sw>=260)T.el('em','',fmt(add(g.slice(m),v())),w)}}
      }else{
        if(labels&&o.h)say('val'+(o===big?' top':''),fmt(o.h),x+sw/2,y-4);
        if(under){const mth=T.date(o.a,{day:undefined}),t=unit==='day'?(sw>=54?T.date(o.a,{weekday:'short',month:undefined}).replace(/(\d+) (\w+)/,'$2 $1'):T.date(o.a,{month:undefined})):unit==='month'?mth:sw>=50?T.date(o.a):mth===lastM?'':mth;lastM=mth;
          if(t)say('date'+(unit!=='day'&&sw<50&&unit!=='month'?' l':''),t,unit!=='day'&&sw<50&&unit!=='month'?x:x+sw/2,floor+4)}
      }});
    const picked=S.a!==null&&slots.find(o=>o.a===S.a&&o.b===S.b&&o.h);if(picked)big=picked;   // name the chosen bar, else the tallest
    if(!wide&&!labels&&big.h){const i=slots.indexOf(big),x=gx+(i+.5)*sw,e=say('val top',S.sum?fmt(big.h):`${unit==='day'?T.date(big.a,dated):unit==='week'?range(big.a,big.b):T.date(big.a,{day:undefined,...dated})}, ${fmt(big.h)}`,x,picked?floor-big.h/scale*(floor-top)-4:top-4);
      const w=e.offsetWidth/2;e.style.left=Math.min(W-w,Math.max(gx+w,x))+'px'}
    const nth=Math.ceil(14/((W-gx)/segs.length));   // too narrow for a letter each: name every second or third month
    for(const g of segs){const a=g.rows[0].a,b=g.rows.at(-1).b,i=slots.indexOf(g.rows[0]),w=g.rows.length*sw,b1=T.btn('',()=>pickSpan(a,b),marks,two?'seg two':'seg'),sum=g.rows.reduce((q,o)=>q+o.v,0),mon=T.date(a,{day:undefined}),jan=dated.year&&(!i||mon==='Jan'),name=P.weeks.length<8?(w>=170?range(a,b):T.date(a)):w<36?(nth>1&&new Date(a*864e5).getUTCMonth()%nth?'':mon[0]):jan&&w>=66?`${mon} ${T.date(a,{year:'numeric',month:undefined,day:undefined})}`:mon;
      b1.style.cssText=`left:${gx+i*sw}px;width:${w}px;top:${floor+(under?24:0)}px`;T.el('b','',name,b1);if(w>=(two?44:112))T.el('span','',sum?fmt(sum):'none',b1);b1.setAttribute('aria-label',`${range(a,b)}: ${fmt(sum)}. Show only these days`)}
    cv.setAttribute('aria-label',`${S.sum?'Running total':'Bar chart'} of ${S.by} per ${unit}, ${range(P.from,P.last)}. ${picked?'Chosen':'Highest'}: ${range(big.a,big.b)}, ${fmt(big.h)}. Use the left and right arrow keys to step through.`);
  };
  const paint=()=>{
    if(!W)return;const dpr=Math.min(devicePixelRatio,2);cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,H);
    const hi=floor-top,X=i=>gx+i*sw,on=o=>S.a===null||(o.b>=S.a&&o.a<=S.b);
    if(!wide){cx.fillStyle='rgba(255,255,255,.17)';const step=rung();for(let y=step;y<=scale*1.001;y+=step)cx.fillRect(gx,Math.round(floor-y/scale*hi),W-gx,1)}
    const near=hover&&slots.findIndex(o=>hover[0]>=o.a&&hover[0]<=o.b),band=(a,b,c)=>{cx.fillStyle=c;cx.fillRect(X(a),0,(b-a+1)*sw,floor)};
    if(S.a!==null){const a=slots.findIndex(o=>o.b>=S.a),b=slots.findLastIndex(o=>o.a<=S.b);band(a,b,'rgba(255,255,255,.1)')}
    if(near>=0&&near!==null)band(near,near,'rgba(255,255,255,.16)');
    const bw=wide?Math.min(120,sw*.27):S.sum&&sw<40?sw:sw>12?sw-Math.max(3,sw*.18):Math.max(sw*.74,sw-1.6),off=wide?0:(sw-bw)/2,h=now();
    slots.forEach((o,i)=>{let y=floor,sum=0;const x=X(i)+off;
      for(let j=0;j<7;j++){const s=h[i][j];if(s<=0)continue;sum+=s;const y2=floor-sum*hi,t=y-y2;
        cx.globalAlpha=(on(o)?1:.26)*(S.s!==null||peek===null||layer(peek)===j&&j<6?1:.24);cx.fillStyle=T.palette[j]||T.other;
        // A hairline of ground between layers, only where the layer can spare it
        cx.fillRect(x,y2,bw,t-(t>4&&y<floor?1:0));y=y2}
      if(peek!==null&&layer(peek)===6&&S.s===null&&!S.sum){const m=add(o.rows.filter(r=>r.s===peek),v());if(m){cx.globalAlpha=1;cx.fillStyle=T.other;const t=Math.max(2,m/scale*hi);cx.fillRect(x,floor-t,bw,t)}}
      if(o.v&&sum*hi<1&&!S.sum){cx.globalAlpha=on(o)?.9:.3;cx.fillStyle=T.other;cx.fillRect(x,floor-1,bw,1)}});
    cx.globalAlpha=1;cx.fillStyle='rgba(255,255,255,.7)';cx.fillRect(gx,floor,W-gx,1);
  };

  // --- Calendar of every day on record, weekdays down the side, with the weekday averages on the same rows ---
  const cells=new Map(),w0=T.monday(all.from),weeks=(T.monday(all.last)-w0)/7+1,byDay=new Map(all.days.map(d=>[d.k,d]));
  let cw=14,ch=20,cxx=36,cyy=42,ring,idle,wd=[],title1,title2,marked;
  const make=(tag,at={},text,p=svg)=>{const e=document.createElementNS(SVG,tag);for(const k in at)e.setAttribute(k,at[k]);if(text!=null)e.textContent=text;p.append(e);return e};
  const outline=(a,b)=>{ // the edge around a run of days on the grid
    const c=d=>(d-w0)/7|0,x=n=>cxx+n*cw-1,y=n=>cyy+n*ch-1,[A,B,r,s]=[c(a),c(b),T.dow(a),T.dow(b)+1];
    if(A===B)return `M${x(A)} ${y(r)}H${x(A+1)}V${y(s)}H${x(A)}Z`;
    if(B===A+1&&s<=r)return `M${x(A)} ${y(r)}H${x(A+1)}V${y(7)}H${x(A)}ZM${x(B)} ${y(0)}H${x(B+1)}V${y(s)}H${x(B)}Z`;
    return `M${x(A)} ${y(r)}${r?`H${x(A+1)}V${y(0)}`:''}H${x(B+1)}V${y(s)}${s<7?`H${x(B)}V${y(7)}`:''}H${x(A)}Z`};
  const layCal=()=>{
    const w=cal.clientWidth,h=col?0:cal.clientHeight;if(!w)return;svg.replaceChildren();cells.clear();wd=[];
    const side=small?w:Math.max(150,Math.min(260,w*.3));cw=Math.min(30,(w-cxx-(small?0:side+18))/weeks);ch=col?Math.max(20,Math.min(28,cw)):Math.min(42,(h-cyy-34)/7);
    const barsY=small?cyy+7*ch+84:cyy,bx=small?cxx:cxx+weeks*cw+18,hh=small?barsY+7*24+4:cyy+7*ch+34;
    svg.setAttribute('width',w);svg.setAttribute('height',hh);
    // Narrow months: name only every second, third or fourth, always with January, which shows its year in a long history
    const every1=[1,2,3,4,6,12].find(n=>n*4.35*cw>=(old.year?46:25))||12;
    title1=make('text',{x:0,y:15,class:'t'},'');title2=make('text',{x:small?0:bx,y:small?barsY-14:15,class:'t'},'');
    for(let i=0;i<7;i++)make('text',{x:0,y:cyy+(i+.5)*ch+4.5},T.weekday(i,'short'));
    for(let d=all.from,l='';d<=all.last;d++){const c=(d-w0)/7|0,m=T.date(d,{day:undefined});
      if(m!==l){l=m;const mc=T.dow(d)?c+(d===all.from?0:1):c;const mo=new Date(d*864e5).getUTCMonth(),label=old.year&&!mo?T.date(d,{year:'numeric',month:undefined,day:undefined}):m;if(mo%every1===0&&mc*cw+26<Math.max(weeks*cw,40)+18)make('text',{x:cxx+mc*cw,y:cyy-7},label)}
      cells.set(d,make('rect',{x:cxx+c*cw,y:cyy+T.dow(d)*ch,width:Math.max(1,cw-2),height:ch-2}))}
    idle=[.6,.25].map(o=>make('path',{class:'idle',opacity:o}));marked=make('g');ring=make('path',{class:'ring'});
    const y=cyy+7*ch+10;let x=small?0:cxx;
    ['none',...edge[S.by]].forEach((n,i)=>{const d=i?12:3;make('rect',{x:i?x:x+5,y:i?y+1:y+6,width:d,height:d,fill:i?shades[i-1]:ink,opacity:i?1:.6});const t=make('text',{x:x+(i?16:12),y:y+12},n);x+=(i?16:12)+t.getComputedTextLength()+(small?5:13)});
    const rh=small?24:ch;for(let i=0;i<7;i++){const y=barsY+i*rh;if(small)make('text',{x:0,y:y+rh/2+4},T.weekday(i,'short'));
      wd.push({y,h:rh-2,x:bx,w:(small?w:w)-bx-(small?62:58),bar:make('rect',{x:bx,y:y+(rh-Math.min(14,rh-6))/2-1,height:Math.min(14,rh-6),width:0}),t:make('text',{x:bx,y:y+rh/2+4,class:'n'},'')})}
    shade();
  };
  const shade=()=>{
    if(!cells.size)return;const k=v(),own=S.s===null?null:new Map(gather(all.rows.filter(r=>r.s===S.s),r=>r.d).map(g=>[g.k,g]));
    const off=['',''];   // a day off is a dot, so it never reads as a very light day
    for(const [d,c] of cells){const g=(own||byDay).get(d),x=g?g[k]:0,out=d<P.from||(S.a!==null&&(d<S.a||d>S.b));
      c.setAttribute('fill',x?shades[steps[S.by].filter(q=>x>=q).length]:'none');c.setAttribute('opacity',out?.38:1);if(!x)off[+out]+=`M${+c.getAttribute('x')+cw/2-1} ${+c.getAttribute('y')+ch/2-1}h.01`}
    idle.forEach((e,i)=>e.setAttribute('d',off[i]));
    const a=S.a??P.from,b=S.b??P.last;ring.setAttribute('d',a===all.from&&b===all.last?'':outline(a,b));
    title1.textContent=S.s===null?'Every day':'Every day, this session only';title2.textContent='Average by weekday';
    // Every Monday in the span counts, used or not, the same way the strip of facts does it
    const avg=wd.map((_,i)=>{let n=0;for(let d=a;d<=b;d++)if(T.dow(d)===i)n++;return n?add(Q.rows.filter(r=>T.dow(r.d)===i),k)/n:null}),max=Math.max(...avg.map(x=>x||0))||1;
    wd.forEach((o,i)=>{const w=avg[i]?Math.max(1,avg[i]/max*o.w):0;o.v=avg[i];o.bar.setAttribute('width',w);o.bar.setAttribute('class',w&&S.s!==null?'wb':'');o.bar.setAttribute('fill',S.s===null?sea:T.color(P,S.s));o.t.setAttribute('x',o.x+(w?w+7:0));o.t.textContent=avg[i]===null?'none yet':fmt(avg[i]);if(avg[i]===null&&S.a!==null)o.t.textContent=''});
    svg.setAttribute('aria-label',`Calendar of every day since ${T.date(all.from,old)}, darker is more. Average by weekday: ${avg.map((x,i)=>x===null?'':`${T.weekday(i)} ${fmt(x)}`).filter(Boolean).join(', ')}`);
    light();
  };
  // Light up the day under the pointer, or the days of the session under it
  const light=()=>{if(!marked)return;marked.replaceChildren();const l=hover?[...cells.keys()].filter(d=>d>=hover[0]&&d<=hover[1]):peek!==null?[...new Set(all.sessions.find(s=>s.k===peek).rows.map(r=>r.d))]:[];
    for(const d of l){const c=cells.get(d);if(c)make('rect',{x:+c.getAttribute('x')-.5,y:+c.getAttribute('y')-.5,width:cw-1,height:ch-1,class:'lit'},null,marked)}};

  // --- Sessions ---
  const line1=new Map();   // one row per session, kept and reordered
  const cols=[['t','Tokens'],['c','Cost'],['n','Days'],['last','Last used'],['per','Per million']];
  T.el('span','','',sorts);T.el('span','nm','Session',sorts);T.el('span','tr','Day by day',sorts).title='Each session on its own scale';
  const sb=cols.map(([k,l])=>{const b=T.btn(l,()=>{if(sortKey()===k)S.flip=!S.flip;else{S.sort=k;S.flip=false}rows();roll.scrollTop=0},sorts);return [k,b]});
  const sortKey=()=>S.sort==='by'||S.sort==='t'||S.sort==='c'?(S.sort==='by'?v():S.sort):S.sort;
  const order={t:['most tokens first','fewest tokens first'],c:['highest cost first','lowest cost first'],n:['most days first','fewest days first'],last:['latest first','earliest first'],per:['highest price first','lowest price first']};
  const trace=(s,w,h)=>{const n=P.last-P.from+1,g=gather(s.rows,r=>r.d),k=v(),m=Math.max(...g.map(x=>x[k])),p=w/n;
    return [g.map(x=>`M${((x.k-P.from+.5)*p).toFixed(1)} ${h}V${(h-Math.max(1.5,x[k]/m*(h-1))).toFixed(1)}`).join(''),Math.max(1.6,Math.min(14,p*.8))]};
  const row=s=>{
    const li=T.el('li'),b=T.btn('',()=>choose({s:S.s===s.k?null:s.k},true),li),i=T.el('i','sw',null,b),nm=T.el('span','nm',T.full(s.k),b),sv=document.createElementNS(SVG,'svg'),p=make('path',{stroke:ink},null,sv);
    i.style.background=T.color(P,s.k);nm.title=T.full(s.k);sv.setAttribute('viewBox','0 0 80 18');sv.setAttribute('class','tr');sv.setAttribute('preserveAspectRatio','none');b.append(sv);
    const c=['t','c','n','l','p'].map(k=>T.el('span','v '+k,'',b)),bar=T.el('i','bar',null,b);bar.style.background=T.color(P,s.k);
    b.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){peek=s.k;dirty=true;light();told()}});b.addEventListener('pointerleave',()=>{if(peek===s.k){peek=null;dirty=true;light();told()}});
    return {s,li,b,p,c,bar,name:T.full(s.k).toLowerCase()}};
  for(const s of P.sessions)line1.set(s.k,row(s));
  // The line above the list: how many sessions there are, or when the one under the pointer started and stopped.
  let said=['',''];
  const told=()=>{const g=peek===null?null:all.sessions.find(x=>x.k===peek),a=g&&T.start(peek),b=g&&Math.max(...g.rows.map(r=>r.d));
    count.replaceChildren(T.el('b','',g?T.full(peek):said[0]),g?`, ${a===b?T.date(a,old)+' only':b-a>330?T.range(a,b):`${T.date(a)} to ${T.date(b,old)}`}`:said[1])};
  const yearOf=d=>new Date(d*864e5).getUTCFullYear(),lastOn=d=>T.date(d)+(yearOf(d)===yearOf(all.last)?'':` ’${String(yearOf(d)).slice(2)}`);   // an earlier year is named
  let kept=0,wasHover=false;
  const rows=()=>{
    const l=hover?P.rows.filter(r=>r.d>=hover[0]&&r.d<=hover[1]):base.rows,k=sortKey(),m=v(),f=find.trim().toLowerCase();
    if(hover&&!wasHover)kept=roll.scrollTop;
    let g=gather(l,r=>r.s).map(s=>({...s,n:new Set(s.rows.map(r=>r.d)).size,last:Math.max(...s.rows.map(r=>r.d)),per:s.c/s.t*1e6}));
    const total=g.length,max=Math.max(...g.map(s=>s[m]),0)||1;if(f)g=g.filter(s=>line1.get(s.k).name.includes(f));
    g.sort((a,b)=>(b[k]-a[k])*(S.flip?-1:1)||b[m]-a[m]);
    const hit=g.length,lots=col&&!f&&hit>10;if(lots&&!every)g=g.slice(0,10);
    const held=ol.contains(document.activeElement)?document.activeElement:null;   // moving a row drops its focus
    ol.replaceChildren(...g.map(s=>{const o=line1.get(s.k),t=[T.tok(s.t),T.usd(s.c),String(s.n),lastOn(s.last),T.usd(s.per)];
      t.forEach((x,i)=>{if(o.c[i].firstChild?.data!==x)o.c[i].textContent=x});o.bar.style.width=Math.max(.15,s[m]/max*100)+'%';o.b.setAttribute('aria-pressed',S.s===s.k);
      o.c[2].dataset.u=s.n===1?' day':' days';o.b.setAttribute('aria-label',`${T.full(s.k)}: ${t[0]} tokens, ${t[1]}, ${many(s.n,'day')}, last used ${t[3]}, ${t[4]} per million tokens`);return o.li}));
    if(held?.isConnected)held.focus({preventScroll:true});
    none.hidden=hit>0;none.textContent=f?`No session here has “${find.trim()}” in its name.`:'No session ran then.';
    more.hidden=!lots;more.textContent=every?'Show the first 10':`Show all ${hit.toLocaleString('en-US')} sessions`;
    list.classList.toggle('cost',S.by==='cost');said=[hover?`${range(...hover)}: ${many(total,'session')}`:f?`${hit.toLocaleString('en-US')} of ${many(total,'session')}`:many(total,'session'),total<2?'':`, ${order[k][+S.flip]}`];told();
    for(const [q,b] of sb)b.setAttribute('aria-pressed',q===k);
    if(!hover&&wasHover)roll.scrollTop=kept;else if(hover)roll.scrollTop=0;wasHover=!!hover;
  };
  const traces=()=>{const tw=small?80:sorts.children[2].offsetWidth||80;for(const o of line1.values()){const [d,w]=trace(o.s,tw,17);o.p.parentNode.setAttribute('viewBox',`0 0 ${tw} 18`);o.p.setAttribute('d',d);o.p.setAttribute('stroke-width',w)}};
  box.addEventListener('input',()=>{find=box.value;rows();roll.scrollTop=0});

  // --- Choosing ---
  const refresh=()=>{work();words();drawFacts();rows();shade()};
  const choose=(o,card)=>{const was=S.s;Object.assign(S,o);if(!o.quiet)hover=null;tip.hidden=true;T.close();refresh();if(was!==S.s)setBars(false);else plot();dirty=true;
    if(S.s!==null&&was!==S.s&&!col){const li=line1.get(S.s).li;if(li.isConnected){const y=li.offsetTop,h=li.offsetHeight;if(y<roll.scrollTop+40||y+h>roll.scrollTop+roll.clientHeight)roll.scrollTop=y-60}}
    if(card&&col&&S.s!==null)T.sessionCard({...Q,k:S.s,t:Q.tokens,c:Q.cost})};
  const pickSpan=(a,b)=>choose(S.a===a&&S.b===b?{a:null,b:null}:{a,b});
  const pickSlot=i=>{const o=slots[i];if(!o)return;const again=S.a===o.a&&S.b===o.b;pickSpan(o.a,o.b);if(!again&&col)dayCard(i)};
  // In one column the list is far below, so a tapped bar shows its sessions in the shared card.
  const dayCard=i=>{const o=slots[i],l=o.rows.filter(r=>S.s===null||r.s===S.s),near=d=>{let j=i+d;while(slots[j]&&!slots[j].v)j+=d;return slots[j]?()=>{choose({a:slots[j].a,b:slots[j].b});dayCard(j)}:null};
    T.card({title:o.a===o.b?T.date(o.a,{weekday:'long',...dated}):range(o.a,o.b),sub:l.length?`${T.tok(add(l,'t'))} tokens, ${T.usd(add(l,'c'))} at API prices`:'Nothing ran.',items:T.sessionItems({rows:l}),prev:near(-1),next:near(1)});
    const under=chart.getBoundingClientRect().bottom+8-document.getElementById('card').getBoundingClientRect().top;if(under>0)root.scrollTop+=under};  // keep the bars in sight above the card
  const setHover=(a,b)=>{const was=hover;hover=a===null?null:[a,b];if(String(was)===String(hover))return;rows();light();dirty=true};
  const showTip=(e,o)=>{
    const l=o.rows.filter(r=>S.s===null||r.s===S.s),g=gather(l,r=>r.s).sort((x,y)=>y[v()]-x[v()]),n=o.a===o.b?T.date(o.a,{weekday:'long',...old}):range(o.a,o.b);
    tip.replaceChildren();T.el('b','',l.length?`${n}: ${T.tok(add(l,'t'))}, ${T.usd(add(l,'c'))}`:`${n}: ${S.s===null?'nothing ran':'not used'}`,tip);
    if(l.length)tip.append(T.el('br'),S.s===null?(g.length>1?`Mostly ${T.full(g[0].k)}, ${g.length} sessions`:T.full(g[0].k)):T.full(S.s));
    if(S.sum&&o.h)tip.append(T.el('br'),`${fmt(o.h)} by then`);
    place(e)};
  // On the chart the note keeps to the top and to the emptier side, so it never hides the bar it is about.
  const place=e=>{tip.hidden=false;const q=el.getBoundingClientRect(),x=e.clientX-q.left,w=tip.offsetWidth,c=chart.getBoundingClientRect(),on=e.clientY<c.bottom,left=on?x>el.clientWidth/2:x+w+22>el.clientWidth;
    tip.style.transform=`translate(${Math.max(8,Math.min(left?x-w-18:x+18,el.clientWidth-w-8))}px,${on?c.top-q.top+2:e.clientY-q.top-tip.offsetHeight-12}px)`};
  const leave=()=>{setHover(null);tip.hidden=true};

  const slotAt=(e,touch)=>{const q=cv.getBoundingClientRect(),i=Math.floor((e.clientX-q.left-gx)/sw);if(!touch||sw>16)return Math.min(slots.length-1,Math.max(0,i));
    let best=Math.min(slots.length-1,Math.max(0,i));const r=Math.ceil(7/sw);for(let j=Math.max(0,i-r);j<=Math.min(slots.length-1,i+r);j++)if(slots[j].h>slots[best].h)best=j;return best}; // a finger is wider than a day: take the tallest bar under it
  let drag=null;
  chart.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('button'))return;drag={x:e.clientX,i:slotAt(e),a:S.a,b:S.b,moved:false};chart.setPointerCapture(e.pointerId)});
  chart.addEventListener('pointermove',e=>{
    if(drag){if(!drag.moved&&Math.abs(e.clientX-drag.x)<7)return;drag.moved=true;const j=slotAt(e),a=slots[Math.min(drag.i,j)].a,b=slots[Math.max(drag.i,j)].b;
      if(a!==S.a||b!==S.b){choose({a,b})}tip.replaceChildren(T.el('b','',`${range(a,b)}: ${fmt(S.by==='cost'?Q.cost:Q.tokens)}`));place(e);return}
    if(e.pointerType!=='mouse'||e.target.closest('button'))return leave();const o=slots[slotAt(e)];setHover(o.a,o.b);showTip(e,o)});
  chart.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d)return;if(d.moved)tip.hidden=true;else pickSlot(slotAt(e,e.pointerType!=='mouse'))});
  chart.addEventListener('pointercancel',()=>{if(drag?.moved)choose({a:drag.a,b:drag.b});drag=null;leave()});
  chart.addEventListener('pointerleave',()=>{if(!drag)leave()});
  const dayAt=e=>{const q=svg.getBoundingClientRect(),c=Math.floor((e.clientX-q.left-cxx)/cw),r=Math.floor((e.clientY-q.top-cyy)/ch),d=w0+c*7+r;return c>=0&&c<weeks&&r>=0&&r<7&&d>=all.from&&d<=all.last?d:null};
  const wdAt=e=>{const q=svg.getBoundingClientRect(),x=e.clientX-q.left,y=e.clientY-q.top;return wd.findIndex(o=>x>=o.x&&y>=o.y&&y<o.y+o.h+2)};
  svg.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const d=dayAt(e);svg.style.cursor=d!==null&&d>=P.from?'pointer':'';
    if(d===null){leave();const i=wdAt(e);if(i>=0&&wd[i].v!==null){let n=0;for(let x=S.a??P.from;x<=(S.b??P.last);x++)if(T.dow(x)===i)n++;tip.replaceChildren(T.el('b','',`${fmt(wd[i].v)} on an average ${T.weekday(i)}`),T.el('br'),n===1?`the one ${(S.a??P.from)===(S.b??P.last)?'on':'from'} ${T.range(S.a??P.from,S.b??P.last)}`:`all ${n} from ${T.range(S.a??P.from,S.b??P.last)}, used or not`);place(e)}return}
    if(d>=P.from)setHover(d,d);else setHover(null);const r=all.rows.filter(x=>x.d===d);showTip(e,{a:d,b:d,rows:r})});
  svg.addEventListener('pointerleave',leave);
  svg.addEventListener('click',e=>{const d=dayAt(e);if(d===null||d<P.from)return;pickSpan(d,d);if(col&&S.a===d&&unit==='day')dayCard(d-P.from)});
  // The app keeps Escape for its card, so listen here too.
  const esc=e=>{if(e.key!=='Escape'||document.getElementById('gallery').open)return;if(find){find=box.value='';rows()}else if(S.s!==null||S.a!==null)choose({s:null,a:null,b:null})};
  addEventListener('keydown',esc);

  // --- Switches ---
  const pair=name=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return w};
  const sw1=[];
  if(units.length>1){const w=pair('One bar per');for(const u of units)sw1.push([T.btn({day:'Days',week:'Weeks',month:'Months'}[u],()=>{if(unit===u)return;unit=S.unit=u;leave();words();setBars(true);press()},w),()=>unit===u])}
  {const w=pair('Bars show');sw1.push([T.btn('Running total',()=>{S.sum=!S.sum;words();setBars(false);press()},w),()=>S.sum])}
  {const w=pair('Measure');for(const [k,l] of [['tokens','Tokens'],['cost','Cost']])sw1.push([T.btn(l,()=>{if(S.by===k)return;S.by=k;if(S.sort==='t'||S.sort==='c')S.sort='by';T.close();traces();refresh();layCal();setBars(false);press()},w),()=>S.by===k])}
  const press=()=>{for(const [b,on] of sw1)b.setAttribute('aria-pressed',on())};

  let sized='';
  press();
  return {
    size(w,h){
      const id=w+'x'+h+'x'+devicePixelRatio;if(id===sized)return;sized=id;
      col=w<1260||h<600;short=!col&&h<700;snug=w<1500&&w>=1080;small=w<560;
      for(const [c,on] of [['col',col],['short',short],['small',small],['mid',w<1080]])root.classList.toggle(c,on);root.style.setProperty('--tools',tools.offsetWidth+'px');
      root.style.setProperty('--bar',document.getElementById('bar').offsetHeight+'px');
      refresh();traces();W=chart.clientWidth;H=chart.clientHeight;const d=Math.min(devicePixelRatio,2);cv.width=W*d;cv.height=H*d;
      if(!slots.length)setBars(true);else plot();layCal();dirty=true;
      roll.style.maxHeight='';if(!col)roll.style.maxHeight=Math.floor(roll.clientHeight/30)*30+'px'},
    frame(dt){if(born<2){born+=dt;dirty=true;marks.style.opacity=T.reduced?1:Math.min(1,Math.max(0,born-(span>.5?.35:.1))*4)}if(dirty){dirty=false;paint()}},
    key(e,down){if(!down||e.metaKey||e.ctrlKey||e.altKey)return;
      const x={ArrowLeft:-1,ArrowRight:1}[e.key],y={ArrowUp:-1,ArrowDown:1}[e.key];
      if(x){e.preventDefault();let i=S.a===null?(x>0?-1:slots.length):x>0?slots.findLastIndex(o=>o.a<=S.b):slots.findIndex(o=>o.b>=S.a);
        do i+=x;while(slots[i]&&!slots[i].v);if(slots[i]){choose({a:slots[i].a,b:slots[i].b});if(col)dayCard(i)}}
      if(y&&(!col||ol.contains(document.activeElement))){const of=new Map([...line1].map(([k,o])=>[o.li,k])),l=[...ol.children].map(li=>of.get(li));if(!l.length)return;e.preventDefault();const i=l.indexOf(S.s);const f=ol.contains(document.activeElement);choose({s:l[i<0?(y>0?0:l.length-1):Math.min(l.length-1,Math.max(0,i+y))]});if(f)line1.get(S.s).b.focus({preventScroll:!col})}},
    destroy(){removeEventListener('keydown',esc);cv.width=cv.height=0}};
}});
}
