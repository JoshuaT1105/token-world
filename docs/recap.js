// Recap: seven cards you tap through, with a quiz and a bar race. After Spotify Wrapped.
WORLDS.push({key:'recap',label:'Recap',bg:'#ff5fa2',fg:'#1a0f16',on:'#ff5fa2',make(el,P){
  const root=T.el('div','recap',null,el),css=document.documentElement.style;
  const cols=['#ff4d2e','#1d4ed8','#ffd400','#0f9d6b','#ff8fc0','#7a3cff','#00a3c7','#ff9a1f'];
  let i=0,sec=null,tick=null,ptr=null,answered=null;
  const top=P.sessions[0],bigDay=[...P.days].sort((a,b)=>b.t-a.t)[0],span=P.last-P.from+1,minutes=P.tokens*.75/150,years=minutes/60/24/365.25,one=P.sessions.length===1;
  // Money decides who is first, or tokens if no prices are known.
  const money=P.cost>0,M=money?'c':'t',worth=v=>money?T.usd(v):T.tok(v),aloud=years>=1?T.many(Math.round(years),'year'):minutes>=2880?T.many(Math.round(years*365.25),'day'):minutes>=90?T.many(Math.round(minutes/60),'hour'):T.many(Math.max(1,Math.round(minutes)),'minute');
  const H=(t,s=sec)=>T.el('h1','big',t,s),p=(t,s=sec)=>T.el('p','',t,s);
  const huge=(txt,run)=>{const h=T.el('div','big huge',null,sec);h.setAttribute('aria-label',txt);const ls=[...txt].map(c=>{const s=T.el('span','',c,h);s.ariaHidden='true';return s});
    // Letters stretch toward the pointer, or in a slow wave.
    const n=ls.length;h.style.fontSize=`min(${Math.floor(118/n)}vw,${Math.floor(1240/n*1.2)}px,40vh)`;
    return t=>{const b=h.getBoundingClientRect();const m=ptr?(ptr.x-b.left)/Math.max(1,b.width)*n-.5:T.reduced?-9:((t*.9)%(n/2+3))*2-2;
      const ws=ls.map((_,k)=>Math.exp(-((k-m)**2)/1.6)),mean=ws.reduce((a,x)=>a+x,0)/n;ls.forEach((s,k)=>{s.style.fontStretch=Math.max(55,Math.min(150,104+(ws[k]-mean)*80))+'%';s.style.fontWeight=Math.round(Math.max(300,Math.min(900,650+(ws[k]-mean)*420)));
        if(run&&!T.reduced&&/\d/.test(txt[k])){const r=t-.25-k*.16;s.textContent=r<.55?String(Math.floor(t*31+k*7)%10):txt[k]}})}};
  const cards=[
    {bg:'#ff5fa2',fg:'#1a0f16',draw(){H(P.key==='week'?'Your week in tokens':P.key==='month'?'Your month in tokens':'You and Claude, by the numbers');const f=huge(T.tok(P.tokens),true);p(`tokens in ${T.many(P.sessions.length,'session')} since ${T.date(P.from,{year:'numeric'})}.${money?` At API prices that’s ${T.usd(P.cost)}.`:''}`);return f}},
    !one&&{bg:'#1d3fd8',fg:'#fff',pop:'#ff4d2e',draw(){
      H(money?'Which session cost the most?':'Which session used the most tokens?');const o=P.sessions.slice(0,4).map((s,k)=>[s,k]).sort((a,b)=>(a[0].k*7+P.sessions.length)%5-(b[0].k*7+P.sessions.length)%5||a[0].k-b[0].k),w=T.el('div','opts',null,sec),out=p('Take a guess.');
      const show=b=>{bs.forEach(([s,k,e])=>{e.disabled=true;e.classList.toggle('no',k!==0);if(!e.querySelector('small'))T.el('small','',`${money?T.usd(s.c)+', ':''}${T.tok(s.t)} tokens`,e);const bar=T.el('i','',null,e);bar.style.width='0';requestAnimationFrame(()=>requestAnimationFrame(()=>{bar.style.width=s[M]/top[M]*100+'%'}))});
        out.textContent=`${b===0?'Right.':'Not that one.'} ${T.name(top.k)} was ${T.pct(top[M]/P[money?'cost':'tokens'])} of everything.`};
      const same=new Set(o.map(([s])=>T.name(s.k))).size<o.length,bs=o.map(([s,k])=>[s,k,T.btn(same?T.full(s.k):T.name(s.k),()=>{answered=k;show(k)},w)]);if(answered!==null)show(answered)}},
    {bg:'#ffd400',fg:'#161616',draw(){H('Your biggest day');const f=huge(T.date(bigDay.k));p(`${T.tok(bigDay.t)} tokens${bigDay.c>0?` and ${T.usd(bigDay.c)}`:''} on one ${T.date(bigDay.k,{weekday:'long',month:undefined,day:undefined})}. ${P.days.length===1?'It’s the only day with any tokens.':`That’s ${(bigDay.t/(P.tokens/span)).toFixed(1)} times your average day.`}`);
      T.btn('See that day',()=>T.card({title:T.date(bigDay.k,{weekday:'long'}),sub:`${T.tok(bigDay.t)} tokens`,items:T.sessionItems(bigDay)}),sec).style.cssText='align-self:flex-start;border-radius:22px;background:#161616;color:#ffd400;font-weight:700;padding:0 20px';return f}},
    !one&&{bg:'#fff',fg:'#111',draw(){
      H('The race to the top');const r=T.el('div','race',null,sec),sc=T.el('div','scrub',null,sec),from=P.days[0].k-P.from,pace=(span-from)/Math.min(14,(span-from)*3.5),b=T.btn('Pause',()=>{if(k>=span)k=from;run=!run;lab()},sc),inp=T.el('input','',null,sc),dt=T.el('b','','',sc);
      b.style.fontWeight=700;inp.type='range';inp.min=from;inp.max=span;inp.step='any';inp.id='race-day';inp.setAttribute('aria-label','Day');let k=T.reduced?span:from,run=!T.reduced,lt=0;const lab=()=>{b.textContent=run?'Pause':'Play'};lab();
      inp.addEventListener('input',()=>{k=+inp.value;run=false;lab()});
      // Running cost of every session, day by day
      // Everybody who is in the first eight on some day takes part
      const sum=new Map(),lead=new Set();let ahead=[];for(const d of P.days){const now=new Set(ahead);for(const q of d.rows){sum.set(q.s,(sum.get(q.s)||0)+q[M]);now.add(q.s)}ahead=[...now].sort((x,y)=>sum.get(y)-sum.get(x)).slice(0,8);for(const s of ahead)lead.add(s)}
      const ss=P.sessions.map((s,j)=>[s,j]).filter(([s])=>lead.has(s.k)).map(([s,j])=>{const a=new Float64Array(span+1);for(const q of s.rows)a[q.d-P.from+1]+=q[M];for(let d=1;d<=span;d++)a[d]+=a[d-1];const e=T.el('div','',null,r),bar=T.el('i','',null,e),n=T.el('span','','',e);bar.style.background=cols[j%8];e.style.opacity=0;return {s,a,e,bar,n,y:9}});
      return t=>{const d=lt?t-lt:0;lt=t;if(run){k+=d*pace;if(k>=span){k=span;run=false;lab()}inp.value=k}const f=Math.min(span-1,Math.floor(k)),fr=k-f,v=s=>s.a[f]+(s.a[f+1]-s.a[f])*fr;
        for(const s of ss)s.v=v(s);const o=[...ss].sort((x,y)=>y.v-x.v),m=Math.max(o[0].v,.01),hh=r.clientHeight/8,wmax=r.clientWidth*.56;
        o.forEach((s,q)=>{const on=q<8&&s.v>0;s.e.style.opacity=on?1:0;s.e.style.transform=`translateY(${Math.min(q,8)*hh}px)`;s.bar.style.width=s.v/m*wmax+'px';if(on)s.n.textContent=`${worth(s.v)}  ${T.name(s.s.k)}`});
        dt.textContent=T.date(P.from+f)}}},
    {bg:'#ff4d2e',fg:'#fff',draw(){H('Saying it all out loud would take');const f=huge(aloud);p('No sleep, no breaks, at 150 words a minute. A token is about three quarters of a word.');return f}},
    P.cached>0&&{bg:'#0f7a5a',fg:'#fff',draw(){const r=Math.min(1,P.cached/P.tokens);H(`${(r*100).toFixed(1)}% was Claude rereading`);const l=T.el('div','lens',null,sec),a=T.el('i','',null,l),b=T.el('i','',null,l);a.style.cssText=`background:#fff;width:0;transition:width 1.4s cubic-bezier(.2,.8,.2,1)`;b.style.cssText='background:#ffd400;flex:1';requestAnimationFrame(()=>requestAnimationFrame(()=>{a.style.width=r*100+'%'}));
      p(`Before each reply Claude goes back over the saved conversation. That’s the white part, and it’s billed at a much lower rate. The yellow ${r>.8?'sliver':'part'}, ${T.tok(Math.max(0,P.tokens-P.cached))} tokens, is everything new.`)}},
    {bg:'#161616',fg:'#fff',draw(){
      const c=T.el('div','poster',null,sec),h=T.el('div','',null,c);T.el('b','',span===1?T.date(P.last,{year:'numeric'}):span>331?T.range(P.from,P.last):`${T.date(P.from)} to ${T.date(P.last,{year:'numeric'})}`,h);T.el('div','big',T.tok(P.tokens),h);T.el('span','','tokens through Claude Code',h);
      const NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');const room=Math.max(4,span);s.setAttribute('viewBox',`${(span-room)/2} 0 ${room} 100`);s.setAttribute('preserveAspectRatio','none');s.setAttribute('aria-hidden','true');for(const d of P.days){const q=document.createElementNS(NS,'rect'),hh=d.t/bigDay.t*100;q.setAttribute('x',d.k-P.from);q.setAttribute('width',.86);q.setAttribute('y',100-hh);q.setAttribute('height',hh);q.setAttribute('fill',d===bigDay?'#ff4d2e':'#161616');s.append(q)}c.append(s);
      const dl=T.el('dl','',null,c);for(const [a,b,w] of [...money?[['at API prices',T.usd(P.cost)]]:[],[one?'session':'sessions',P.sessions.length.toLocaleString('en-US')],['top session',T.name(top.k),1]]){const d=T.el('div',w?'wide':'',null,dl);T.el('dt','',a,d);T.el('dd',w?'wide':'',b,d)}
      const n=p('Screenshot it. Press Hide names first if it’s going public.');n.style.alignSelf='center';n.style.textAlign='center';
      return t=>{const b=c.getBoundingClientRect(),x=ptr?(ptr.x-b.left-b.width/2)/b.width:T.reduced?0:Math.sin(t*.8)*.4,y=ptr?(ptr.y-b.top-b.height/2)/b.height:0;c.style.setProperty('--ry',Math.max(-18,Math.min(18,x*22))+'deg');c.style.setProperty('--rx',Math.max(-14,Math.min(14,-y*16))+'deg')}}}
  ].filter(Boolean);
  const nav=T.el('div','dots',null,el),back=T.btn('Back',()=>show(i-1),nav,'go'),pos=T.el('span','','',nav),next=T.btn('Next',()=>show(i+1),nav,'go');
  let t0=0,clock=0;
  const show=n=>{if(n<0||n>=cards.length)return;i=n;T.close();sec?.remove();const c=cards[i];root.style.backgroundColor=c.bg;css.setProperty('--fg',c.fg);css.setProperty('--on',c.bg);root.style.setProperty('--pop',c.pop||c.fg);sec=T.el('section','',null,root);t0=clock;tick=c.draw()||null;pos.textContent=`${i+1} of ${cards.length}`;back.disabled=!i;next.disabled=i===cards.length-1};
  root.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')ptr={x:e.clientX,y:e.clientY}});root.addEventListener('pointerleave',()=>{ptr=null});
  let sx=null;root.addEventListener('pointerdown',e=>{sx=e.target.closest('input,button')?null:e.clientX});root.addEventListener('pointerup',e=>{if(sx!==null){const d=e.clientX-sx;if(Math.abs(d)>50)show(i+(d<0?1:-1));sx=null}});
  show(0);
  return {key(e,d){const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(d&&s){e.preventDefault();show(i+s)}},frame(dt){clock+=dt;tick?.(clock-t0)}};
}});
