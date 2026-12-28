// Shared numbers and small helpers. Each world file registers itself in WORLDS.
window.WORLDS=[];
{
const D=window.DATA;
// Dates are whole day numbers, so time zones cannot shift them.
const num=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
const rows=D.rows.map(r=>({d:num(r[0]),s:r[1],t:r[2],c:r[3]}));
const last=rows[rows.length-1].d;
const cached=Object.entries(D.cached).map(([d,n])=>[num(d),n]);
const T=window.T={hide:false,last,q:1,still:false,  // q: drawing sharpness, lowered by app.js on slow machines
  reduced:matchMedia('(prefers-reduced-motion:reduce)').matches};
T.date=(n,o)=>new Date(n*864e5).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...o});
// A span of days in words. Years are named only when it crosses one by more than a few months, where 'Oct 2 to Dec 23' would mislead.
T.range=(a,b)=>{const o=b-a>330?{year:'numeric'}:{};return a===b?T.date(a):`${T.date(a,o)} to ${T.date(b,o)}`};
T.many=(n,one,more)=>`${n.toLocaleString('en-US')} ${n===1?one:more||one+'s'}`;
// How much one block, dot or book stands for: `base` for most people, smaller for a small total, larger for a huge one, always a power of ten away.
T.unit=(total,base,least=30,most=Infinity)=>{let u=base;while(total/u<least&&u>1)u/=10;while(total/u>most)u*=10;return Math.max(1,u)};
T.dow=n=>(n+3)%7;               // Monday is 0
T.monday=n=>n-T.dow(n);
T.tok=n=>{for(const [u,l] of [[1e9,'B'],[1e6,'M'],[1e3,'K']])if(n>=u*.9995){const v=n/u;return v.toFixed(v<9.995?2:v<99.95?1:0)+l}return String(Math.round(n))};
T.usd=n=>'$'+n.toLocaleString('en-US',n<100?{minimumFractionDigits:2,maximumFractionDigits:2}:{maximumFractionDigits:0});
T.name=s=>T.hide?'Session '+(s+1):D.names[s];
T.periods=D.periods.map(p=>({key:p[0],label:p[1],from:num(p[2])}));
const group=(list,key)=>{const m=new Map();for(const r of list){const k=key(r),g=m.get(k)||m.set(k,{k,t:0,c:0,rows:[]}).get(k);g.t+=r.t;g.c+=r.c;g.rows.push(r)}return [...m.values()]};
T.get=key=>{
  const p=T.periods.find(x=>x.key===key),l=rows.filter(r=>r.d>=p.from),sum=k=>l.reduce((a,r)=>a+r[k],0);
  const sessions=group(l,r=>r.s).sort((a,b)=>b.c-a.c||b.t-a.t);
  const rank=new Map(sessions.map((s,i)=>[s.k,i]));
  return {key,label:p.label,from:p.from,last,rows:l,tokens:sum('t'),cost:sum('c'),sessions,rank,
    days:group(l,r=>r.d).sort((a,b)=>a.k-b.k),weeks:group(l,r=>T.monday(r.d)).sort((a,b)=>a.k-b.k),
    cached:cached.filter(x=>x[0]>=p.from).reduce((a,x)=>a+x[1],0)};
};
// Session colours, the same in City and every view that lists sessions.
T.palette=['#f2503b','#ffc533','#2f7de1','#f7f3e8','#12a08a','#f58fb0'];T.other='#a9bcc0';
T.color=(P,s)=>T.palette[P.rank.get(s)]||T.other;
// Several sessions can share a name: then the days they ran tell them apart, and a number if even those match.
const start=new Map(),end=new Map();for(const r of rows){if(!start.has(r.s))start.set(r.s,r.d);end.set(r.s,r.d)}
T.start=s=>start.get(s);
const full=[];{
  const sets=(list,f)=>{const m=new Map();for(const s of list){const k=f(s);(m.get(k)||m.set(k,[]).get(k)).push(s)}return [...m.values()]},a=s=>T.date(start.get(s)),n=s=>D.names[s];
  for(const same of sets(D.names.map((_,i)=>i),n)){if(same.length===1){full[same[0]]=n(same[0]);continue}
    for(const day of sets(same,a)){if(day.length===1){full[day[0]]=`${n(day[0])} (${a(day[0])})`;continue}
      const run=s=>start.get(s)===end.get(s)?a(s):`${a(s)} to ${T.date(end.get(s),{month:T.date(end.get(s)).slice(0,3)===a(s).slice(0,3)?undefined:'short'})}`;
      for(const l of sets(day,run))l.forEach((s,i)=>{full[s]=`${n(s)} (${run(s)}${i?`, no. ${i+1}`:''})`})}}}
T.full=s=>T.hide?T.name(s):full[s];
// A name that may be cut short, followed by its days, which never are.
T.named=(s,parent)=>{const all=T.full(s),n=T.name(s),w=T.el('span','two',null,parent);w.title=all;T.el('span','',n,w);if(all!==n)T.el('small','',all.slice(n.length),w);return w};
T.press=matchMedia('(pointer:coarse)').matches?'Tap':'Click';
T.fmt=(unit,v)=>unit==='cost'?T.usd(v):T.tok(v);
T.pct=x=>{const p=x*100;if(!Number.isFinite(p))return '0%';return (p>0&&p<1?'under 1':p<100&&p>99?'99':Math.round(p))+'%'};
// The same span one week or one month earlier, so a part-finished week is compared with the same days.
const back=(P)=>{
  if(P.key==='week')return [P.from-7,P.last-7,'the same days last week'];
  if(P.key==='month'){const d=new Date((P.from-1)*864e5),a=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/864e5;return [a,Math.min(P.from-1,a+P.last-P.from),'the same days last month']}
  return null;
};
const sum=(l,k)=>l.reduce((a,r)=>a+r[k],0);
T.span=(a,b)=>{const l=rows.filter(r=>r.d>=a&&r.d<=b),se=group(l,r=>r.s).sort((x,y)=>y.t-x.t);return {from:a,to:b,rows:l,tokens:sum(l,'t'),cost:sum(l,'c'),days:group(l,r=>r.d).sort((x,y)=>x.k-y.k),sessions:se}};
// Every fact worth showing about a period, worked out once.
T.stats=P=>{
  const n=P.days.length,span=P.last-P.from+1,top=(l,k)=>l.reduce((a,b)=>b[k]>a[k]?b:a);
  let run=null,best=null;for(const d of P.days){run=run&&d.k===run.to+1?{from:run.from,to:d.k}:{from:d.k,to:d.k};if(!best||run.to-run.from>best.to-best.from)best=run}
  const wd=Array.from({length:7},(_,i)=>({i,t:0,c:0,n:0}));for(let d=P.from;d<=P.last;d++)wd[T.dow(d)].n++;for(const d of P.days){const w=wd[T.dow(d.k)];w.t+=d.t;w.c+=d.c}
  const mk=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
  const byT=[...P.sessions].sort((a,b)=>b.t-a.t),b=back(P),prev=b&&T.span(b[0],b[1]);
  return {active:n,span,perDay:P.tokens/n,perDayCost:P.cost/n,perM:P.cost/P.tokens*1e6,
    bigDay:top(P.days,'t'),bigDayCost:top(P.days,'c'),bigSession:byT[0],byTokens:byT,share:byT[0].t/P.tokens,top3:byT.slice(0,3).reduce((a,s)=>a+s.t,0)/P.tokens,
    oneDay:P.sessions.filter(s=>new Set(s.rows.map(r=>r.d)).size===1).length,fresh:P.sessions.filter(s=>start.get(s.k)>=P.from).length,
    streak:{...best,n:best.to-best.from+1},streakNow:run.to===P.last?run.to-run.from+1:0,
    weekdays:wd,busiest:wd.filter(w=>w.n).sort((x,y)=>y.t/y.n-x.t/x.n)[0],reread:P.cached/P.tokens,
    months:group(P.rows,r=>mk(r.d)).sort((x,y)=>x.k-y.k),
    prev:prev&&{...prev,label:b[2],change:prev.tokens?P.tokens/prev.tokens-1:null,changeCost:prev.cost?P.cost/prev.cost-1:null}};
};
T.times=c=>c===null?'':c>=1?`${(c+1).toFixed(c+1<9.95?1:0)} times`:c>=0?`${Math.round(c*100)}% more`:`${Math.round(-c*100)}% less`;
T.weekday=(i,o='long')=>new Date((i+4)*864e5).toLocaleDateString('en-US',{timeZone:'UTC',weekday:o});
// The facts as short lines: [key, label, value, note]. by: 'tokens' or 'cost', whichever the headline does not already say comes first.
T.factLines=(P,by='tokens')=>{
  const s=T.stats(P),c=by==='cost',d=(k,o)=>T.date(k,o),big=c?s.bigDayCost:s.bigDay,ses=c?P.sessions[0]:s.bigSession,l=[
    c?['total','Tokens',T.tok(P.tokens),`${T.usd(s.perM)} per million tokens`]:['total','At API prices',T.usd(P.cost),`${T.usd(s.perM)} per million tokens`],
    ['active','Days used',`${s.active} of ${s.span}`,s.active===s.span?'every single day':s.streak.n>1?`longest run ${s.streak.n} days, from ${d(s.streak.from)}`:'never two days in a row'],
    ['average','Average day used',c?T.usd(s.perDayCost):T.tok(s.perDay),c?`${T.tok(s.perDay)} tokens`:T.usd(s.perDayCost)],
    ['day','Biggest day',c?T.usd(big.c):T.tok(big.t),`${d(big.k,{weekday:'short'})}, ${c?T.tok(big.t):T.usd(big.c)}`],
    ['sessions','Sessions',String(P.sessions.length),P.sessions.length===1?s.oneDay?'on one day':'over several days':`${P.sessions.length-s.oneDay} ran more than one day`],
    ['session','Biggest session',c?T.usd(ses.c):T.tok(ses.t),`${T.pct(c?ses.c/P.cost:ses.t/P.tokens)} of it all, ${T.name(ses.k)}`]];
  if(s.prev&&s.prev.change!==null)l.push(['prev',P.key==='week'?'Against last week':'Against last month',T.times(c?s.prev.changeCost:s.prev.change),`last ${P.key} had ${c?T.usd(s.prev.cost):T.tok(s.prev.tokens)} by this day`]);
  else{const w=c?s.weekdays.filter(q=>q.n).sort((x,y)=>y.c/y.n-x.c/x.n)[0]:s.busiest;l.push(['weekday','Busiest weekday',T.weekday(w.i),`${c?T.usd(w.c/w.n):T.tok(w.t/w.n)} on average`])}
  l.push(['reread','Claude rereading',T.pct(s.reread),'of tokens, going back over the chat']);
  return l;
};
// A quiet strip of those facts. on:{day,session,...} makes a fact a button. set(by) rewrites it for tokens or cost.
T.factbar=(el,P,on={},by='tokens')=>{
  const w=T.el('dl','facts',null,el);
  w.set=by=>{w.replaceChildren();for(const [k,label,value,note] of T.factLines(P,by)){const f=T.el('div','',null,w);f.dataset.k=k;T.el('dt','',label,f);const dd=T.el('dd','',null,f);
    if(on[k]){const b=T.btn(value,on[k],dd);b.setAttribute('aria-label',`${label}: ${value}, ${note}`)}else T.el('b','',value,dd);const q=T.el('span','',note,dd);q.title=note}};
  w.set(by);return w;
};
T.el=(tag,cls,text,parent)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;if(parent)parent.append(e);return e};
T.btn=(text,fn,parent,cls)=>{const b=T.el('button',cls,text,parent);b.type='button';b.addEventListener('click',fn);return b};
T.ease=x=>1-(1-Math.min(1,Math.max(0,x)))**4;
T.mix=(a,b,k)=>a+(b-a)*k;
// Detail card: a list of sessions for a day or week, or the days of one session.
const card=document.getElementById('card');
let onClose=null;
T.close=()=>{if(card.hidden)return;card.hidden=true;card.replaceChildren();const f=onClose;onClose=null;f&&f()};
T.card=({title,sub,items,prev,next,close})=>{
  const had=card.contains(document.activeElement)?document.activeElement.dataset.k:null;
  card.replaceChildren();onClose=close;card.hidden=false;card.scrollTop=0;
  const x=T.btn('×',T.close,card,'x');x.setAttribute('aria-label','Close');x.dataset.k='x';
  T.el('h2','',title,card);T.el('p','',sub,card);
  const ol=T.el('ol','',null,card);
  for(const [n,t,c] of items){const li=T.el('li','',null,ol),s=T.el('span','',n,li);s.title=n;T.el('em','',T.tok(t),li);T.el('b','',T.usd(c),li)}
  if(prev!==undefined){const w=T.el('div','step',null,card);
    for(const [k,l,f] of [['p','Previous',prev],['n','Next',next]]){const b=T.btn(l,f||(()=>{}),w);b.dataset.k=k;b.disabled=!f}}
  if(had)card.querySelector(`[data-k="${had}"]`)?.focus();
};
T.sessionItems=g=>group(g.rows,r=>r.s).sort((a,b)=>b.c-a.c).map(s=>[T.full(s.k),s.t,s.c]);
T.sessionCard=(s,close)=>T.card({title:T.full(s.k),sub:`${T.tok(s.t)} tokens, ${T.usd(s.c)} at API prices`,items:s.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),close});
// All the facts of the period, in the same card as the details.
T.factsCard=(P,by='tokens',on={},close)=>{
  const [first,...rest]=T.factLines(P,by),u=by==='cost';
  T.card({title:T.range(P.from,P.last),sub:u?`${T.usd(P.cost)} at API prices`:`${T.tok(P.tokens)} tokens`,items:[],close});
  card.querySelector('ol').remove();const w=T.el('dl','all',null,card);
  for(const [k,label,value,note] of [first,...rest]){const f=T.el('div','',null,w);f.dataset.k=k;T.el('dt','',label,f);const dd=T.el('dd','',null,f);
    if(on[k]){const b=T.btn(value,on[k],dd);b.setAttribute('aria-label',`${label}: ${value}, ${note}`)}else T.el('b','',value,dd);T.el('span','',note,dd)}
};
// The calm frame: number, one sentence, one line of facts, and a few buttons. The picture does the rest.
// say(by): the sentence. pairs: extra switches [[name,[[key,label],...],key,fn(key)],...]. change(by), show(day,P up to that day): redraw.
// day(), session(): what the biggest day and session in the facts open. Call ui.frame(dt) every frame and ui.key(e) for the space bar.
T.calm=(el,P,{say,pairs=[],change,show,day,session})=>{
  el.classList.add('calm');
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head),line=T.el('p','line','',head),tools=T.el('div','tools',null,el);
  const first=P.days[0].k,pace=Math.min(1.2,Math.max(.09,14/(P.last-first+1)));let clock=0,hold=0;
  const pair=(name,list,on,fn)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);
    const bs=list.map(([k,l])=>[k,T.btn(l,()=>{if(on===k)return;on=k;mark();fn(k)},w)]),mark=()=>{for(const [k,b] of bs)b.setAttribute('aria-pressed',k===on)};mark();return k=>{on=k;mark()}};
  const ui={by:'tokens',until:P.last,playing:false,now:P,head,h1,sub,tools,
    words(){const Q=ui.now,u=ui.by==='cost',whole=Q===P,s=T.stats(P);h1.textContent=T.fmt(ui.by,u?Q.cost:Q.tokens);sub.textContent=say(ui.by);
      line.textContent=whole?`${u?T.tok(P.tokens)+" tokens":T.usd(P.cost)+" at API prices"}, ${s.active} of ${T.many(s.span,"day")}, ${T.many(P.sessions.length,"session")}`:`by ${T.date(ui.until,{weekday:'long'})}`;
      when.textContent=T.date(ui.until);slide.value=ui.until;slide.setAttribute('aria-valuetext',T.date(ui.until,{year:'numeric'}))},
    to(d){d=Math.max(first,Math.min(P.last,Math.round(d)));if(d===ui.until)return;ui.until=d;ui.now=d===P.last?P:T.span(P.from,d);ui.words();show?.(d,ui.now)},
    run(on){if(on===ui.playing)return;if(on){T.close();if(ui.until>=P.last)ui.to(first);time.hidden=false}ui.playing=on;clock=0;hold=on?0:1.6;play.textContent=on?'Pause':'Play';el.classList.toggle('playing',on)},
    frame(dt){if(ui.playing){clock+=dt;let d=ui.until;while(clock>=pace&&d<P.last){clock-=pace;d++}ui.to(d);if(d>=P.last)ui.run(false)}
      else if(hold>0&&ui.until>=P.last&&document.activeElement!==slide){hold-=dt;if(hold<=0)time.hidden=true}},
    key(e){if(e.key===' '&&e.target?.tagName!=='BUTTON'){e.preventDefault();ui.run(!ui.playing);return true}},
    facts(){T.factsCard(P,ui.by,{day:day&&(()=>day()),session:session&&(()=>session())})},
    destroy(){el.classList.remove('calm','playing')}};
  pair('Measure',[['tokens','Tokens'],['cost','Cost']],'tokens',k=>{ui.by=k;ui.words();change?.(k)});
  ui.set=pairs.map(q=>pair(...q));
  const play=show&&T.btn('Play',()=>ui.run(!ui.playing),tools)||{};T.btn('All facts',()=>ui.facts(),tools);
  const time=T.el('div','time',null,tools),slide=T.el('input','',null,time),when=T.el('span','','',time);time.hidden=true;
  slide.type='range';slide.min=first;slide.max=P.last;slide.step=1;slide.setAttribute('aria-label','Show everything up to this day');
  slide.addEventListener('input',()=>{ui.run(false);hold=1.6;ui.to(+slide.value)});
  ui.words();return ui;
};
// Three.js scene with drag to turn, wheel or pinch to zoom.
T.stage=(el,{fov=38,shadows=true}={})=>{
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true});
  r.setPixelRatio(Math.min(devicePixelRatio,2)*T.q);r.outputEncoding=THREE.sRGBEncoding;
  r.shadowMap.enabled=shadows;r.shadowMap.type=THREE.PCFSoftShadowMap;
  // T.still lets a test step the world without paying for drawing.
  const draw=r.render.bind(r);r.render=(s,c)=>{if(!T.still)draw(s,c)};
  el.append(r.domElement);
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(fov,1,.1,900);
  return {r,scene,cam,canvas:r.domElement,
    size(w,h){r.setPixelRatio(Math.min(devicePixelRatio,2)*T.q);r.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()},
    destroy(){scene.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[])){m.map?.dispose();m.dispose()}});r.dispose();r.forceContextLoss()}};
};
T.lin=c=>new THREE.Color(c).convertSRGBToLinear();   // three r128 lights in linear colour
T.textMesh=(text,h,color,{font='700 64px "Instrument Sans",Arial',align='center'}={})=>{
  const c=document.createElement('canvas'),x=c.getContext('2d');x.font=font;
  c.width=Math.ceil(x.measureText(text).width)+16;c.height=84;x.font=font;x.fillStyle=color;x.textBaseline='middle';x.fillText(text,8,44);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
  const w=h*c.width/c.height,g=new THREE.PlaneGeometry(w,h);if(align==='left')g.translate(w/2,0,0);if(align==='right')g.translate(-w/2,0,0);
  return new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));
};
}
