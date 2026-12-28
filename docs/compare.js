// Then and now: towers on a quay are one stretch of days, and the water under them holds an earlier stretch instead of a reflection.
// The picture is laid out in screen pixels on one flat front plane, so a pixel is worth the same amount everywhere, above and below.
{
const U=.01;                     // scene units per pixel
const FAR=1100;                  // eye to front plane, in pixels
// A stretch of days, kept on one line
const plain=(a,b)=>(a===b?T.date(a):`${T.date(a)} to ${T.date(a).split(' ')[0]===T.date(b).split(' ')[0]?T.date(b).split(' ')[1]:T.date(b)}`).replace(/ /g,'\u00a0');
// The same with its year, for a history long enough to hold one month twice
const ages=T.last-T.periods[T.periods.length-1].from>330,year=d=>new Date(d*864e5).getUTCFullYear(),rng=(a,b)=>plain(a,b)+(ages&&year(b)!==year(T.last)?`,\u00a0${year(b)}`:'');
const inn=s=>s.from===s.to?'on ':'in ';
const press=matchMedia('(pointer:coarse)').matches?'Tap':'Click';
let kept=null;                   // the choices made here, so hiding names does not undo them
const month1=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
const nextMonth=d=>month1(month1(d)+32);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// Boxes for towers. Windows, edges and light are worked out per pixel, so towers can be any size.
const BOXV=`attribute vec3 iPos,iSize,iColor;attribute vec2 iMark;varying vec3 vC,vN,vP,vS;varying vec2 vM;varying float vH;uniform float uBase;
void main(){vec3 p=vec3(position.x,position.y,position.z);vC=iColor;vN=normal;vS=iSize;vP=p*iSize;vM=iMark;vH=iPos.y+p.y*iSize.y-uBase;
gl_Position=projectionMatrix*viewMatrix*vec4((iPos+p*iSize)*${U},1.);}`;
const BOXF=`precision highp float;varying vec3 vC,vN,vP,vS;varying vec2 vM;varying float vH;uniform float uTick;
float h1(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
void main(){
  bool top=vN.y>.5,side=abs(vN.x)>.5;
  vec3 c=vC;float y=vP.y;
  float w=side?vS.z:vS.x,u=side?-vP.z:vP.x+vS.x*.5;
  if(top)c=mix(c,vec3(.93,.96,1.),.42);
  else{
    c*=side?(vN.x<0.?.74:.6):1.;
    // Windows, whole ones only, centred on each block
    float fw=vS.x>74.?1.:0.,fh=mix(15.,21.,fw),cw=w<16.?8.:mix(11.,16.,fw),nx=floor((w-5.)/cw),ny=floor((vS.y-4.)/fh);
    if(nx>0.&&ny>0.){
      vec2 q=vec2((u-(w-nx*cw)*.5)/cw,(y-(vS.y-ny*fh)*.5)/fh),id=floor(q),f=(fract(q)-.5)*vec2(cw,fh);
      if(id.x>=0.&&id.y>=0.&&id.x<nx&&id.y<ny){
        vec2 hs=vec2(cw>9.?mix(3.1,4.6,fw):2.,mix(4.3,6.2,fw)),d=hs-abs(f);float a=smoothstep(-.5,.5,min(d.x,d.y));
        float r=h1(vec3(id,floor(vM.y+.5)+(side?7.:0.)));
        vec3 glass=mix(c*.5,vec3(.42,.6,.72),.32)*(f.y>hs.y*.4?1.16:1.),on=mix(vec3(1.,.86,.55),vec3(1.,.95,.78),fract(r*17.));
        c=mix(c,r>.86?on:glass,a*(r>.86?.96:.82));
      }
    }
    // A fine ledge on top of each block and a soft edge down the corner
    c+=.16*smoothstep(1.6,.4,vS.y-y)*step(6.,vS.y);
    c*=1.-.2*smoothstep(1.8,.2,y)*step(6.,vS.y);
    if(!side)c+=.09*smoothstep(1.4,.2,u);
  }
  // Evening light: cooler and darker by the ground, warmed there by the lamps. A band runs round at every step of the scale.
  if(!top){
    float e=abs(mod(vH+uTick*.5,uTick)-uTick*.5);
    if(vH>uTick*.5)c=mix(c,c*.62,smoothstep(1.3,.5,e)*.9);
    c*=mix(.80,1.05,smoothstep(0.,150.,vH));
    c+=vec3(.30,.17,.04)*exp(-vH/13.)*(side?.7:1.);
  }
  c=mix(c,vec3(.36,.5,.6),vM.x);
  gl_FragColor=vec4(c,1.);
}`;
// Sky, far shore and water in one full-screen pass. The time before is drawn upright into a texture and laid upside down into the water here.
const AIRF=`precision highp float;uniform vec2 uSize;uniform float uPx,uY0,uHor,uT,uGlow,uDeep,uEye,uWarm;uniform vec2 uIsl;uniform sampler2D uBelow;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.28+ns(p*4.3+3.)*.17;}
vec3 sky(float x,float e){ // e: pixels above the horizon
  float gx=(x-uGlow)/(uSize.x*.40),g=exp(-gx*gx)*uWarm,k=e/560.;
  vec3 low=mix(vec3(.30,.47,.57),vec3(.43,.59,.68),g);
  vec3 c=mix(low,vec3(.17,.37,.52),smoothstep(0.,.42,k));c=mix(c,vec3(.055,.155,.285),smoothstep(.28,1.,k));
  c=mix(c,vec3(.95,.72,.55),g*exp(-e/42.)*.88);
  float cl=smoothstep(.50,.82,fb(vec2(x*.0019+uT*.0014,e*.014)))*smoothstep(10.,70.,e)*exp(-e/240.);
  c=mix(c,mix(vec3(.38,.53,.62),vec3(.92,.72,.60),g),cl*.30);
  float x1=x+uEye*.05,x2=x+uEye*.09;            // two far shores in the mist
  float r1=14.+30.*fb(vec2(x1*.0040,3.)),r2=3.+17.*fb(vec2(x2*.0075+20.,9.));
  c=mix(c,mix(vec3(.25,.42,.53),vec3(.46,.53,.58),g*.8),smoothstep(.8,-.8,e-r1)*.80);
  c=mix(c,mix(vec3(.14,.30,.42),vec3(.25,.39,.48),g*.7),smoothstep(.8,-.8,e-r2)*.92);
  return c;}
void main(){
  vec2 p=gl_FragCoord.xy/uPx;float x=p.x,y=p.y-(uSize.y-uY0);vec3 c;
  if(y>uHor)c=sky(x,y-uHor);
  else{
    float d=uHor-y,z=5200./(d+6.);                        // z grows toward the horizon
    float n=ns(vec2(x*z*.00075+uT*.04,z*1.5+uT*.16))-.5,m=ns(vec2(x*z*.0022-uT*.05,z*4.2+uT*.3))-.5,near=smoothstep(6.,150.,d);
    c=sky(x+n*30.*near,max(0.,d+(n*26.+m*8.)*near));
    c=mix(c*vec3(.72,.88,.95),vec3(.045,.185,.285),.22+.60*smoothstep(0.,430.,d));
    c+=vec3(.45,.58,.64)*smoothstep(.22,.42,n*.75+m*.45)*.10*near*smoothstep(620.,120.,d);
    if(y<0.){
      float dn=-y;
      // Sideways ripple only, so depths stay exact
      float amp=min(1.7,.2+max(0.,dn-uDeep)*.015);
      float o=(ns(vec2(dn*.075-uT*.35,x*.003))-.5)*2.6+(ns(vec2(dn*.2+uT*.5,x*.008))-.5)*.7;
      vec4 b=texture2D(uBelow,vec2((x+o*amp)/uSize.x,dn/(uSize.y-uY0)));
      vec3 t=b.rgb/max(b.a,.001);float text=smoothstep(uDeep+2.,uDeep,dn);
      t=mix(t,mix(t*vec3(.86,.94,.98),vec3(.07,.28,.40),.15),1.-text*.85);
      t+=vec3(.28,.38,.42)*smoothstep(.60,.95,ns(vec2(x*.011,dn*.30-uT*.30)))*.24*(1.-text*.8);
      c=mix(c,t,b.a*.97);
      c+=vec3(.75,.85,.88)*smoothstep(1.6,.2,dn)*.5*step(uIsl.x,x)*step(x,uIsl.y); // where stone meets water
    }
  }
  c=mix(c,mix(c,vec3(.52,.62,.67),.5),exp(-abs(y-uHor)/9.)*.55*smoothstep(.25,.7,x/uSize.x));
  c*=mix(.80,1.,smoothstep(0.,uSize.x*.40,x));
  c+=(h2(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;

WORLDS.push({key:'compare',label:'Then and now',bg:'linear-gradient(#12304d,#4d7a90 58%,#143b50)',fg:'#fff',on:'#17374f',make(el,P){
  const S=T.stage(el,{shadows:false}),{r,scene,cam,canvas}=S,sceneB=new THREE.Scene(),camB=new THREE.PerspectiveCamera();
  el.classList.add('tn');el.style.background=this.bg;el.style.setProperty('--ink','#fff');
  const picks=P.key!=='week'&&P.key!=='month',first=T.periods[T.periods.length-1].from;
  let {by,unit,pair}=kept?.key===P.key?kept:{by:'tokens',unit:'month',pair:null};
  let sel=null,lit=null,L=null,V=null,W=0,H=0,clock=0,born=0,swayT=0,pan=0,wantPan=0,dirty=true,anim=null,drew=false;
  el.classList.toggle('picks',picks);
  const v=()=>by==='cost'?'c':'t',amt=x=>T.fmt(by,x),val=s=>s?s[by==='cost'?'cost':'tokens']:0;

  // ---- What stands against what
  // Every calendar month or week on record. from and to are the days there are numbers for.
  const units={month:[],week:[]};
  for(let d=month1(first);d<=P.last;d=nextMonth(d))units.month.push({start:d,end:nextMonth(d)-1,short:T.date(d,{day:undefined}),long:T.date(d,{day:undefined})+(ages&&year(d)!==year(T.last)?' '+year(d):'')});
  for(let d=T.monday(first);d<=P.last;d+=7)units.week.push({start:d,end:d+6,short:T.date(d)});
  for(const l of Object.values(units))for(const u of l){u.from=Math.max(u.start,first);u.to=Math.min(u.end,P.last);u.whole=u.from===u.start&&u.to===u.end;Object.assign(u,{span:T.span(u.from,u.to)})}
  // Two unfinished stretches are cut to the days both have, so like is set against like.
  const match=(a,b)=>{
    if(a.whole&&b.whole)return [T.span(a.from,a.to),T.span(b.from,b.to),false];
    const lo=Math.max(a.from-a.start,b.from-b.start),hi=Math.min(a.to-a.start,b.to-b.start);
    return hi<lo?[a.span,b.span,false]:[T.span(a.start+lo,a.start+hi),T.span(b.start+lo,b.start+hi),true]};
  const daysOf=(a,b)=>{const n=Math.max(a.to-a.from,b.to-b.from)+1,g=(s,i)=>s.from+i<=s.to?T.span(s.from+i,s.from+i):null;return Array.from({length:n},(_,i)=>({a:g(a,i),b:g(b,i)}))};
  const view=()=>{
    if(!picks){const s=T.stats(P).prev,a=T.span(P.from,P.last),w=P.key;
      return {a,b:T.span(s.from,s.to),cols:daysOf(a,s),nameA:`This ${w}, ${rng(a.from,a.to)}`,nameB:`Last ${w}, ${rng(s.from,s.to)}`,shortA:`This ${w}`,shortB:`Last ${w}`,than:s.label,week:w==='week',day:true}}
    const l=units[unit];
    // With only one month or week on record there is nothing to set it against, so its days stand alone.
    if(l.length<2){const a=l[0].span;return {a,b:T.span(0,-1),cols:daysOf(a,{from:0,to:-1}),only:true,nameA:rng(a.from,a.to),nameB:'Nothing earlier yet',shortA:l[0].short,shortB:'',day:true,week:unit==='week'}}
    const i=pair?pair[0]:l.length-1,j=pair?pair[1]:l.length-2,[a,b,cut]=match(l[i],l[j]);
    const base={a,b,cut,shortA:l[i].long||l[i].short,shortB:l[j].long||l[j].short,week:unit==='week',pick:true};
    if(pair)return {...base,cols:daysOf(a,b),nameA:rng(a.from,a.to),nameB:rng(b.from,b.to),day:true};
    return {...base,all:true,cols:l.map((u,k)=>({a:u.span,b:k?(u.to<u.end?match(u,l[k-1])[1]:l[k-1].span):null})).filter(c=>c.a.to>=P.from),nameA:`Each ${unit}`,nameB:`The ${unit} before it`,day:false};
  };

  // ---- Words
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head),hint=T.el('p','hint','',head);
  const list=T.el('div','tn-diff',null,el);
  const over=T.el('div','tn-over',null,el),tip=T.el('div','tip',null,el);tip.hidden=true;
  const facts=T.factbar(el,P,{
    day(){const s=T.stats(P),d=(by==='cost'?s.bigDayCost:s.bigDay).k;
      if(picks){unit='month';const i=units.month.findIndex(u=>u.to>=d);pair=units.month.length>1?[i,i?i-1:1]:null;redo()}
      open('a',V.cols.findIndex(c=>c.a&&c.a.from===d))},
    session(){const s=(by==='cost'?P.sessions[0]:T.stats(P).bigSession).k;session(s)}});
  const tools=T.el('div','tools',null,el);
  const group=(name,l,get,set)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return l.map(([k,t])=>[k,T.btn(t,()=>{if(get()===k)return;T.close();set(k);redo()},w),get])};
  const ub=[...(picks?group('Compare by',[['month','Months'],['week','Weeks']],()=>unit,k=>{unit=k;pair=null}):[]),...group('Height shows',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k})];
  const more=T.btn('Changes',()=>{T.close();more.setAttribute('aria-pressed',el.classList.toggle('listing'));words();place()},tools,'tn-more');more.setAttribute('aria-pressed',false);

  // The one number, and how to say it: [big, small, sentence], where the sentence works for "last week" and for two dates.
  const ratio=(a,b)=>{
    const c=by==='cost',A=amt(a),B=amt(b),one=!V.than,then=V.than||(V.only?'':rng(V.b.from,V.b.to)),now=one?` ${inn(V.a)}${rng(V.a.from,V.a.to)}`:'',of=one?inn(V.b)+then:then;
    const used=V.a.tokens+V.b.tokens;
    if(c&&!a&&!b&&used)return [A,'',V.a.tokens?`at API prices. ${T.tok(V.a.tokens)} tokens were used${now}, but none of them had a price.`:`at API prices. Nothing was used${now||' yet'}, and what was used ${of} had no price.`];
    if(V.only)return [A,'',`${c?'at API prices':'tokens'}${now}. This is your first ${unit}, so there is nothing earlier to compare it with yet.`];
    if(!a&&!b)return ['None','',`Nothing was used${now||' yet'} or ${of}.`];
    if(!b)return [A,'',`${c?'at API prices':'tokens'}${now}, up from nothing ${of}.`];
    if(!a)return ['None','',`Nothing was ${c&&V.a.tokens?'charged':'used'}${now}. There ${c?'was':'were'} ${B}${c?'':' tokens'} ${of}.`];
    const x=a/b,tail=`: ${A}, ${a>=b?'up':'down'} from ${B}.`;
    if(x>=1.995)return [x<9.95?x.toFixed(1):Math.round(x).toLocaleString('en-US'),'times',(c&&!one?`the API cost of ${then}`:`${c?'as much at API prices':'as many tokens'}${now} as ${of}`)+tail];
    if(Math.abs(x-1)<.005)return ['Same','',`${c?'at API prices':'number of tokens'}${now} as ${of}, ${a===b?`exactly: ${A} both times.`:A===B?`within half a percent: ${A} both times.`:`within half a percent${tail}`}`];
    const p=Math.round(Math.abs(x-1)*100);return [(x<1&&p>99?'Over 99':p)+'%',x>1?'more':'less',`${c?'at API prices':'tokens'}${now} than ${of}${tail}`];
  };
  const words=()=>{
    const [n,w,line]=ratio(val(V.a),val(V.b));h1.replaceChildren(n);if(w){h1.append(' ');T.el('small','',w,h1)}fitHead();
    sub.textContent=line;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`${h1.textContent} ${line} ${V.nameA} above the water${V.only?'':`, ${V.nameB} in it`}.`);
    const l=units[unit],part=V.cut&&l[l.length-1].to<l[l.length-1].end;
    hint.textContent=V.only?`${press} a tower for its day.`:W<=700?`One scale for both. ${press} a tower to look inside.`:V.all?`Below each ${unit} is the one before it${part?` (for ${l[l.length-1].short}, the same days)`:''}. ${press} one to look inside.`
      :`The water holds ${V.than||rng(V.b.from,V.b.to)}, on the same scale.${V.cut?' Only days that both have are counted.':''} ${press} a tower for its day.`;
  };
  const fitHead=()=>{h1.style.fontSize='';const w=h1.offsetWidth,m=W<=700?W-32:list.offsetWidth-4;if(w>m)h1.style.fontSize=parseFloat(getComputedStyle(h1).fontSize)*m/w+'px'};

  const nameIn=(k,b)=>{const full=T.full(k),m=/^(.*) \(([A-Z][a-z]{2} \d+[^()]*)\)$/.exec(full),w=T.el('span','nm',null,b);w.title=full;T.el('span','',m&&!T.hide?m[1]:full,w);if(m&&!T.hide)T.el('small','',m[2],w)};

  // ---- Which sessions made the difference
  const rows=()=>{const m=new Map(),k=v();for(const [q,s] of [['a',V.a],['b',V.b]])for(const g of s.sessions){const e=m.get(g.k)||m.set(g.k,{k:g.k,a:0,b:0}).get(g.k);e[q]=g[k]}return [...m.values()].map(e=>({...e,d:e.a-e.b}))};
  let every=false;                // the list shows every change, not only the biggest
  const listing=()=>{
    const held=list.contains(document.activeElement)?document.activeElement.dataset.s:null,down=list.querySelector('.all')?.scrollTop||0,small=W<=700,whole=every||small;
    list.replaceChildren();list.classList.toggle('whole',whole);
    const l=rows().filter(e=>e.d),row=H<=800&&!small?26:28,foot=30,ups=l.filter(e=>e.d>0).sort((x,y)=>y.d-x.d),downs=l.filter(e=>e.d<0).sort((x,y)=>x.d-y.d),big=[...l].sort((x,y)=>Math.abs(y.d)-Math.abs(x.d));
    const point=(b,k)=>{b.dataset.s=k;b.addEventListener('pointerenter',()=>{if(sel===null&&lit===null)glow(k)});b.addEventListener('pointerleave',()=>{if(lit===null)glow(null)})};
    const sec=(name,items,cols)=>{if(!items.length)return null;const h=T.el('h2','',null,list);T.el('span','',name,h);if(cols){T.el('em','',V.shortB,h);T.el('b','',V.shortA,h)}
      const ul=T.el('ul','',null,list);
      for(const e of items){const b=T.btn('',()=>lit===e.k?T.close():session(e.k),T.el('li','',null,ul));T.el('i','',null,b).style.background=T.color(P,e.k);nameIn(e.k,b);
        const fresh=e.a&&T.start(e.k)>=V.a.from;T.el('em','',V.only?'':e.b?amt(e.b):fresh?'new':'0',b);T.el('b','',e.a?amt(e.a):'0',b);b.setAttribute('aria-pressed',lit===e.k);
        b.setAttribute('aria-label',`${T.full(e.k)}: ${V.only?'':`${V.shortB} ${amt(e.b)}, `}${V.shortA} ${amt(e.a)}${fresh&&!V.only?', new':''}`);point(b,e.k)}
      return ul};
    if(whole){const ul=sec(`${T.many(l.length,V.only?'session':'change')}, biggest first`,big,true);if(ul){ul.className='all';ul.style.maxHeight=Math.max(60,list.clientHeight-row-foot-(small?18:4))+'px';ul.scrollTop=down}}
    else{
      const inside=new Set(V.cols.flatMap(c=>[...(c.a?.sessions||[]),...(c.b?.sessions||[])]).map(s=>s.k)),colours=P.sessions.slice(0,T.palette.length).filter(s=>inside.has(s.k));
      // As many rows as fit, after the colours in the picture that those rows would leave unnamed. With little room the colours go first.
      let nu=0,nd=0,extra=[];const fit=(n,names)=>{nd=Math.min(downs.length,Math.max(1,Math.floor(n*.42),n-ups.length));nu=Math.min(ups.length,n-nd);
        const named=new Set([...ups.slice(0,nu),...downs.slice(0,nd)].map(e=>e.k));extra=names?colours.filter(s=>!named.has(s.k)):[];
        return (nu+nd+(nu?1:0)+(nd?1:0))*row+4+(extra.length?Math.ceil((extra.length+1)/2)*row+4:0)+foot<=list.clientHeight};
      let ok=false;for(let n=30;n>3&&!ok;n--)ok=fit(n,true);for(let n=30;n>1&&!ok;n--)ok=fit(n,false);
      sec(V.only?'Biggest sessions':'Biggest rises',ups.slice(0,nu),true);sec('Biggest falls',downs.slice(0,nd),!nu);
      if(extra.length){const w=T.el('div','also',null,list);T.el('h3','','Also in color',w);for(const s of extra){const b=T.btn('',()=>lit===s.k?T.close():session(s.k),w);T.el('i','',null,b).style.background=T.color(P,s.k);nameIn(s.k,b);point(b,s.k)}}}
    const fresh=l.filter(e=>e.a&&T.start(e.k)>=V.a.from).length,gone=l.filter(e=>e.b&&!e.a).length,p=T.el('p','',null,list);
    T.el('span','',!l.length?by==='cost'?'No costs to compare.':'No changes.':V.only?`${T.many(l.length,'session')}.`:[fresh?`${fresh.toLocaleString('en-US')} new.`:'',gone?`${gone.toLocaleString('en-US')} did not run${list.clientWidth<330?'':' '+(V.than?`this ${P.key}`:inn(V.a)+plain(V.a.from,V.a.to))}.`:''].filter(Boolean).join(' '),p);
    if(!small&&(every||list.querySelectorAll('li').length<l.length)){const b=T.btn(every?'Show fewer':`See all ${l.length.toLocaleString('en-US')}`,()=>{every=!every;listing()},p,'every');b.dataset.s='every'}
    if(held)list.querySelector(`[data-s="${held}"]`)?.focus({preventScroll:true});
  };

  // ---- Choosing two months or weeks: the strip is a small copy of the picture, bars up for the quay, bars down for the water
  const strip=picks?T.el('div','tn-strip',null,el):null;let shown=null;
  const stripe=()=>{if(!strip)return;const keep=shown===unit?strip.querySelector('.tn-sc')?.scrollLeft:null;shown=unit;const at=strip.contains(document.activeElement)?document.activeElement.dataset.k:null;
    strip.replaceChildren();const l=units[unit],top=Math.max(...l.map(u=>val(u.span)));
    const all=T.btn(`All ${unit}s`,()=>{if(!pair)return;T.close();pair=null;redo()},strip,'tn-all');all.setAttribute('aria-pressed',!pair);all.dataset.k='all';
    const cap=T.el('div','tn-cap',null,strip);T.el('span','','Pick one above',cap);T.el('span','','and one in the water',cap);
    const sc=T.el('div','tn-sc',null,strip);let mo='';
    l.forEach((u,i)=>{const c=T.el('div','tn-c',null,sc),sum=val(u.span),nm=u.short.split(' ')[0],lab=unit==='month'?u.short:nm!==mo?nm:'';mo=nm;
      for(const q of [0,1]){const b=T.btn('',()=>{if(pair&&pair[q]===i)return;T.close();const p=pair?[...pair]:[l.length-1,i];p[q]=i;if(!pair)p[1-q]=q?l.length-1:i?i-1:1;
          if(p[0]===p[1])p[1-q]=pair?pair[q]:(i?i-1:1);pair=p;redo()},c,q?'dn':'up');
        b.dataset.k=i+'-'+q;b.setAttribute('aria-pressed',!!pair&&pair[q]===i);b.setAttribute('aria-label',`${q?'In the water':'Above the water'}: ${rng(u.from,u.to)}, ${amt(sum)}`);b.title=`${rng(u.from,u.to)}: ${amt(sum)}`;
        const bar=T.el('i','',null,b);bar.style.height=Math.max(sum?1.5:0,sum/top*26)+'px';if(!q)T.el('span','',lab,b)}});
    if(keep!=null)sc.scrollLeft=keep;else sc.scrollLeft=1e5;if(at)strip.querySelector(`[data-k="${at}"]`)?.focus({preventScroll:true})};

  // ---- The model
  const unitBox=new THREE.BoxGeometry(1,1,1);unitBox.translate(0,.5,-.5);
  const MAX=Math.max(900,units.week.length*14+14),boxMat=new THREE.ShaderMaterial({vertexShader:BOXV,fragmentShader:BOXF,uniforms:{uBase:{value:0},uTick:{value:1e6}}});
  const boxes=()=>{const g=new THREE.InstancedBufferGeometry();g.index=unitBox.index;g.attributes.position=unitBox.attributes.position;g.attributes.normal=unitBox.attributes.normal;
    const at=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MAX*n),n);a.setUsage(THREE.DynamicDrawUsage);return a};
    g.setAttribute('iPos',at(3));g.setAttribute('iSize',at(3));g.setAttribute('iColor',at(3));g.setAttribute('iMark',at(2));g.instanceCount=0;
    const m=new THREE.Mesh(g,boxMat);m.frustumCulled=false;return m};
  const mesh={a:boxes(),b:boxes()};scene.add(mesh.a);sceneB.add(mesh.b);
  const rgb=new Map(),hex=c=>rgb.get(c)||rgb.set(c,[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255)).get(c);
  // Lettered stone walls
  const wall={};for(const q of ['a','b']){const c=document.createElement('canvas'),t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t}));wall[q]={c,t,m};(q==='a'?scene:sceneB).add(m)}
  const flat=(col)=>new THREE.ShaderMaterial({uniforms:{c:{value:new THREE.Vector3(...hex(col))}},vertexShader:'varying vec3 n;void main(){n=normal;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',
    fragmentShader:'uniform vec3 c;varying vec3 n;void main(){vec3 m=normalize(n);gl_FragColor=vec4(c*(.74+.2*m.y+.16*m.z-.12*m.x),1.);}'});
  const deckMat=flat('#c3cdd0'),deck={a:new THREE.Mesh(unitBox,deckMat),b:new THREE.Mesh(unitBox,deckMat)};scene.add(deck.a);sceneB.add(deck.b);
  const leaf=new THREE.IcosahedronGeometry(1,1),leafMat=flat('#4f8379'),postG=new THREE.CylinderGeometry(1,1,1,6),postMat=flat('#24414f'),bulbMat=new THREE.MeshBasicMaterial({color:T.lin('#ffe2a6')});
  const TREES=40,LAMPS=16,mk=(g,m,n)=>['a','b'].reduce((o,q)=>{const i=new THREE.InstancedMesh(g,m,n);i.frustumCulled=false;(q==='a'?scene:sceneB).add(i);o[q]=i;return o},{});
  const trees=mk(leaf,leafMat,TREES),posts=mk(postG,postMat,LAMPS),bulbs=mk(leaf,bulbMat,LAMPS);
  const gc=document.createElement('canvas');gc.width=gc.height=64;{const x=gc.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,190,100,.8)');g.addColorStop(.25,'rgba(255,160,70,.28)');g.addColorStop(1,'rgba(255,140,50,0)');x.fillStyle=g;x.fillRect(0,0,64,64)}
  const gt=new THREE.CanvasTexture(gc);gt.encoding=THREE.sRGBEncoding;const halo=mk(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:gt,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),LAMPS);
  const RT=r.capabilities.isWebGL2?THREE.WebGLMultisampleRenderTarget:THREE.WebGLRenderTarget,rt=new RT(4,4,{});rt.texture.encoding=THREE.sRGBEncoding;
  const air=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:AIRF,
    uniforms:{uSize:{value:new THREE.Vector2()},uPx:{value:1},uY0:{value:0},uHor:{value:100},uT:{value:0},uGlow:{value:0},uWarm:{value:1},uDeep:{value:50},uEye:{value:0},uIsl:{value:new THREE.Vector2()},uBelow:{value:rt.texture}}}));
  air.frustumCulled=false;air.renderOrder=-10;scene.add(air);const au=air.material.uniforms;

  const M=new THREE.Matrix4(),nice=x=>{if(!(x>0))return 1;const p=10**Math.floor(Math.log10(x)),m=x/p;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p};
  const rect=e=>{const a=e.getBoundingClientRect(),b=el.getBoundingClientRect();return {l:a.left-b.left,r:a.right-b.left,t:a.top-b.top,b:a.bottom-b.top,w:a.width,h:a.height}};
  // Works out where everything goes in the space the words leave free, then moves the model there.
  const place=now=>{
    if(!W||!V)return;const small=W<=700,cardEl=document.getElementById('card'),open=sel!==null||lit!==null;
    el.classList.toggle('open',open);
    const hd=rect(head),f=rect(facts),st=strip&&!strip.hidden&&rect(strip),cr=open&&!cardEl.hidden?cardEl.getBoundingClientRect():null;
    if(!small||el.classList.contains('listing')){list.style.top=hd.b+14+'px';list.style.height=Math.max(60,Math.min(f.t,st?st.t:1e9)-hd.b-30)+'px';listing()}
    const lw=small?0:rect(list).r;
    let l=small?6:Math.max(lw+26,W*.27),ri=W-(small?12:Math.max(24,W*.026)),t=small?hd.b+10:76,b=Math.min(f.t,st?st.t:1e9)-14;
    if(cr){if(small){t=100;b=cr.top-10}else{ri=cr.left-24;b=H-84}}
    const cols=V.cols,n=cols.length,key=v(),tall=V.all&&unit==='month'&&(ri-l-80)/n<90,wallH=tall?(small?62:70):small?46:54;
    const mA=Math.max(...cols.map(c=>val(c.a))),mB=Math.max(...cols.map(c=>val(c.b))),few=n<=7,padT=few?26:44,padB=few?28:46;
    const px=Math.max(30,b-t-2*wallH-padT-padB),sc=px/Math.max(1e-9,mA+mB);
    const x0=l+(small?53:50),x1=ri,edge=few?14:8,cw=(x1-x0-edge*2)/n,tw=Math.min(cw*(few?.6:.68),150),depth=clamp(tw*1.1,16,110);
    const y0=t+padT+(mA+mB?mA*sc:px*.45)+wallH;
    L={tall,l,r:ri,t,b,x0,x1,cw,tw,depth,wallH,y0,sc,mA,mB,edge,small,cx:i=>x0+edge+cw*(i+.5)};
    let step=nice((mA+mB)/5);while(step*sc<34)step=nice(step*1.6);L.step=step;boxMat.uniforms.uBase.value=wallH;boxMat.uniforms.uTick.value=step*sc;
    // Towers: the same session is always lowest, the gray rest is always on top.
    const next=new Map();
    cols.forEach((c,i)=>{for(const q of ['a','b']){const s=c[q];if(!s)continue;let y=wallH,rest=0,j=0;const col=[];
      for(const g of s.sessions)if(P.rank.get(g.k)<T.palette.length)col.push(g);else rest+=g[key];
      col.sort((x,z)=>P.rank.get(x.k)-P.rank.get(z.k));
      const put=(id,h,color,ses)=>{const f=1-Math.min(.3,j*.09);next.set(q+s.from+'/'+id,{q,i,ses,color,seed:(s.from*7+j*13)%97,to:[L.cx(i),y,tw*f,h,depth*f,-(depth*(1-f))*.5]});y+=h;j++};
      for(const g of col){const h=g[key]*sc;if(h<1.2)rest+=g[key];else put(g.k,h,T.color(P,g.k),g.k)}
      if(rest>0)put('rest',Math.max(j?0:1.5,rest*sc),T.other,-1);
      c['h'+q]=y-wallH}});
    const old=anim?.items;let fresh=0;
    for(const [k,e] of next){const o=old?.get(k);e.from=o?o.cur.slice():(fresh++,[e.to[0],wallH,e.to[2],0,e.to[4],e.to[5]]);e.cur=e.from.slice();e.delay=o?0:e.i/n*.35;e.mark=o?o.mark:0}
    anim={items:next,t:now||T.reduced?9:0,dur:fresh?.8:.5};
    const all=[...next.values()];for(const q of ['a','b']){let i=0;const g=mesh[q].geometry.attributes;for(const e of all)if(e.q===q){e.n=i;const c=hex(e.color);g.iColor.setXYZ(i,...c);g.iMark.setXY(i,e.mark,e.seed);i++}mesh[q].geometry.instanceCount=i;g.iColor.needsUpdate=g.iMark.needsUpdate=true}
    furnish();label();eye();dirty=true;
  };
  // Quay, lettering, trees and lamps
  const furnish=()=>{
    const {x0,x1,wallH,cw,depth}=L,w=x1-x0,pr=r.getPixelRatio(),deep=depth+64,n=V.cols.length;
    for(const q of ['a','b']){const o=wall[q],up=q==='a',c=o.c,x=c.getContext('2d');c.width=Math.round(w*pr);c.height=Math.round(wallH*pr);x.scale(c.width/w,c.height/wallH);
      if(!up){x.translate(0,wallH);x.scale(1,-1)} // the water turns it over again, so it reads the right way up
      const Y=t=>up?t:wallH-t;  // t: distance from the towers
      x.fillStyle=up?'#dfe5e4':'#2f6076';x.fillRect(0,0,w,wallH);
      const g=x.createLinearGradient(0,Y(0),0,Y(wallH));g.addColorStop(0,'rgba(255,255,255,.0)');g.addColorStop(1,up?'rgba(60,100,120,.34)':'rgba(10,40,60,.0)');x.fillStyle=g;x.fillRect(0,0,w,wallH);
      x.fillStyle=up?'#f4f6f3':'#4a7c91';x.fillRect(0,Math.min(Y(0),Y(3)),w,3);
      x.fillStyle=up?'#16354a':'#f3fafc';x.textBaseline='middle';
      const F=(z,b)=>`${b} ${z}px "Instrument Sans",Arial`,cols=V.cols;
      const labs=cols.map((e,i)=>{const s=e[q];if(!s)return V.all?'none':'';if(V.day)return V.week?T.date(s.from,{weekday:'short',month:undefined}).replace(/^(\d+) (\w+)$/,'$2 $1'):String(T.date(s.from).split(' ')[1]);
        if(L.tall)return T.date(s.from,{day:undefined});
        if(unit==='month')return s.from===month1(s.from)&&s.to===nextMonth(s.from)-1?T.date(s.from,{month:cw>96?'long':'short',day:undefined}):cw>84?plain(s.from,s.to):V.cols[i].a.to<nextMonth(V.cols[i].a.from)-1?plain(s.from,s.to).replace(/^\w+\s/,''):T.date(s.from,{day:undefined});
        return T.date(s.from)});
      const fs=14,small=L.small;x.font=F(fs,600);const need=Math.max(...labs.map(s=>s==='none'&&n>7?0:x.measureText(s).width))+7;let step=1;while(step*cw<need)step+=step===2?3:step===5?2:1;
      const yd=small?14:16,yt=wallH-(small?13:16);x.textAlign='center';
      labs.forEach((s,i)=>{const last=V.day||V.all&&unit==='month'?0:(n-1)%step;if((i-last)%step===0){const tw=x.measureText(s).width/2+5;x.fillText(s,clamp(L.cx(i)-x0,tw,w-tw),Y(yd))}});
      // With little width the days of a part month go on a line of their own
      if(L.tall){x.font=F(13,500);let free=1e9;for(let i=n-1;i>=0;i--){const s=cols[i][q],part=s&&(s.from!==month1(s.from)||s.to!==nextMonth(s.from)-1);if(!part&&!(s&&ages&&T.date(s.from,{day:undefined})==='Jan'))continue;
        const t=part?plain(s.from,s.to).replace(/^\w+\s/,''):String(year(s.from)),h=x.measureText(t).width/2+4,X=clamp(L.cx(i)-x0,h,w-h);if(X+h>free)continue;x.fillText(t,X,Y(small?30:33));free=X-h}}
      const m=small?10:14;x.font=F(small?14:17,700);const tot=V.all?(up?`${amt(V.cols.reduce((n,c)=>n+val(c.a),0))} in all`:''):!up&&V.only?'':amt(val(up?V.a:V.b));
      x.textAlign='left';x.fillText(up?V.nameA:V.nameB,m,Y(yt));x.textAlign='right';x.fillText(tot,w-m,Y(yt));
      o.t.needsUpdate=true;o.m.scale.set(w*U,wallH*U,1);o.m.position.set((x0+x1)/2*U,wallH/2*U,.002);
      deck[q].scale.set(w*U,(wallH-.5)*U,deep*U);deck[q].position.set((x0+x1)/2*U,0,-.001);
      // Trees stand behind the towers, lamps at the edge between them
      const nt=Math.min(TREES,Math.max(8,Math.round(w/34)));
      for(let i=0;i<TREES;i++){const k=i<nt?1:0,R=(4.2+((i*37)%10)*.22)*k,h=(20+((i*53)%13))*k;M.makeScale(R*U,h*.55*U,R*U);M.setPosition((x0+10+(i+.5+(((i*29)%10)/10-.5)*.6)/nt*(w-20))*U,(wallH+h*.5)*U,-(depth+26+((i*17)%20))*U);trees[q].setMatrixAt(i,M)}
      const every=few()?1:7,nl=few()?n+1:Math.floor(n/7)+1;
      for(let i=0;i<LAMPS;i++){const on=i<nl?1:0,X=few()?clamp(L.x0+L.edge+cw*i,x0+7,x1-7):clamp(L.x0+L.edge+cw*Math.min(n,i*every),x0+5,x1-5),h=22;
        M.makeScale(.8*U*on,h*U*on,.8*U*on);M.setPosition(X*U,(wallH+h/2)*U,-.03);posts[q].setMatrixAt(i,M);M.makeScale(2.2*U*on,2.2*U*on,2.2*U*on);M.setPosition(X*U,(wallH+h)*U,-.03);bulbs[q].setMatrixAt(i,M);
        const hs=up?46:26;M.makeScale(hs*U*on,hs*U*on,1);M.setPosition(X*U,(wallH+h)*U,-.01);halo[q].setMatrixAt(i,M)}
      for(const o of [trees,posts,bulbs,halo])o[q].instanceMatrix.needsUpdate=true;
    }
  };
  const few=()=>V.cols.length<=7;
  // Scale and amounts, as real text over the picture
  const label=()=>{
    over.replaceChildren();const {x0,y0,wallH,sc,mA,mB}=L,put=(cls,x,y,parts)=>{const d=T.el('div',cls,null,over);for(const [t,s] of parts)T.el(t,'',s,d);d.style.left=x+'px';d.style.top=y+'px';return d};
    const side=(max,s)=>{const zero=y0-s*wallH,len=max*sc;const ax=T.el('i','tn-ax',null,over);ax.style.cssText=`left:${x0-7}px;top:${s>0?zero-len:zero}px;height:${len}px`;
      return zero};
    const step=L.step;
    for(const [max,s] of [[mA,1],[mB,-1]]){if(!max)continue;const zero=side(max,s);for(let q=0;q*step<=max*1.0001;q++){const y=zero-s*q*step*sc,k=T.el('i','tn-tk',null,over);k.style.cssText=`left:${x0-12}px;top:${y}px`;
        const n=q*step;put('tn-num '+(s<0?'wet':''),x0-15,y,[['span',n?(by==='cost'?'$'+n.toLocaleString('en-US',{minimumFractionDigits:step%1?2:0}):T.tok(n).replace(/\.0+(?=\D)|(\.\d*?)0+(?=\D)/,'$1')):'0']])}}
    let ta=-1,tb=-1;V.cols.forEach((c,i)=>{if(c.a&&val(c.a)&&(ta<0||val(c.a)>val(V.cols[ta].a)))ta=i;if(c.b&&val(c.b)&&(tb<0||val(c.b)>val(V.cols[tb].b)))tb=i});
    V.cols.forEach((c,i)=>{for(const [q,s,big] of [['a',1,ta],['b',-1,tb]]){const o=c[q];if(!o||!(few()||i===big))continue;
      const y=y0-s*(wallH+c['h'+q]),t=o.rows.length?amt(val(o)):'none',on=V.day||unit==='week'?T.date(o.from):T.date(o.from,{day:undefined,year:ages&&year(o.from)!==year(T.last)?'numeric':undefined});put('tn-val '+(s>0?'up':'dn'),L.cx(i),y,few()?[['b',t]]:s>0?[['span',on],['b',t]]:[['b',t],['span',on]])}});
    for(const d of over.querySelectorAll('.tn-val')){const w=d.offsetWidth/2,x=parseFloat(d.style.left);d.style.left=clamp(x,x0+w,W-w-6)+'px'}
  };
  const eye=()=>{
    const {y0,wallH,x0,x1}=L,ex=x0+(x1-x0)*.36+pan+(T.reduced?0:Math.sin(swayT*.21)*46),ey=clamp(wallH+118,wallH+30,Math.max(wallH+30,y0-60)),n=1,k=n/FAR/U*U;
    const set=(c,l,r2,t,b,y)=>{c.position.set(ex*U,y*U,FAR*U);c.rotation.set(0,0,0);c.near=n;c.far=60;c.projectionMatrix.makePerspective(l*k,r2*k,t*k,b*k,n,60);c.projectionMatrixInverse.copy(c.projectionMatrix).invert()};
    set(cam,-ex,W-ex,y0-ey,y0-H-ey,ey);const hb=H-y0;set(camB,-ex,W-ex,hb+ey,ey,-ey);
    au.uY0.value=y0;au.uHor.value=ey;au.uEye.value=ex-x0;au.uWarm.value=W<=700?.55:1;au.uGlow.value=x0+(x1-x0)*.62;au.uDeep.value=wallH;au.uIsl.value.set(x0,x1);au.uSize.value.set(W,H);
  };
  // Leaves one session, or one tower, in colour
  let glowS=null;const glow=s=>{glowS=s;dirty=true};
  const markOf=e=>sel?(e.i!==sel.i?.66:e.q===sel.q?0:.3):glowS!==null?(e.ses===glowS?0:.74):lit!==null?(e.ses===lit?0:.74):0;

  // ---- Cards
  const dayName=s=>V.day?T.date(s.from,{weekday:'long'}):rng(s.from,s.to);
  const open=(q,i)=>{const c=V.cols[i],s=c&&c[q];if(!s||!s.rows.length)return;lit=null;sel={q,i};el.classList.remove('listing');more.setAttribute('aria-pressed',false);tip.hidden=true;
    const o=c[q==='a'?'b':'a'],step=k=>{for(let j=i+k;j>=0&&j<V.cols.length;j+=k)if(V.cols[j][q]?.rows.length)return ()=>open(q,j);return null};
    T.card({title:dayName(s),sub:`${T.tok(s.tokens)} tokens, ${T.usd(s.cost)} at API prices.${o?` ${q==='a'?'In the water below':'On the quay above'}, ${V.day?T.date(o.from,{weekday:'short'}):rng(o.from,o.to)}: ${o.rows.length?`${T.tok(o.tokens)}, ${T.usd(o.cost)}`:'none'}.`:''}`,
      items:T.sessionItems(s),prev:step(-1),next:step(1),close(){sel=null;place()}});
    place()};
  const session=k=>{sel=null;const l=[...V.a.rows,...V.b.rows].filter(r=>r.s===k).sort((a,b)=>b.d-a.d);let sum='';el.classList.remove('listing');more.setAttribute('aria-pressed',false);
    const has=l.length,all=has?l:P.rows.filter(r=>r.s===k),tot=s=>[s.rows.filter(r=>r.s===k).reduce((a,r)=>a+r.t,0),s.rows.filter(r=>r.s===k).reduce((a,r)=>a+r.c,0)];
    if(has){const f=s=>{const [t,c]=tot(s);return t?`${T.tok(t)}, ${T.usd(c)} ${inn(s)}${rng(s.from,s.to)}`:`none ${inn(s)}${rng(s.from,s.to)}`};sum=`${f(V.a)}.${V.only?'':` ${f(V.b).replace(/^n/,'N')}.`}`}else{const g=P.sessions.find(s=>s.k===k);sum=`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`}
    T.card({title:T.full(k),sub:`Began ${T.date(T.start(k))}. `+sum.replace(/^n/,'N'),items:all.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),close(){lit=null;glow(null);place()}});lit=k;place()};

  // ---- Pointer: a whole column answers, so days too small to touch still work
  const at=e=>{if(!L)return null;const x=e.clientX-canvas.getBoundingClientRect().left,y=L.y0-(e.clientY-canvas.getBoundingClientRect().top),i=Math.floor((x-L.x0-L.edge)/L.cw);
    if(i<0||i>=V.cols.length||el.classList.contains('listing'))return null;const q=y>=0?'a':'b',c=V.cols[i],s=c[q],d=Math.abs(y)-L.wallH;if(!s||d>Math.max(q==='a'?L.mA*L.sc*.0+c['h'+q]+40:c.hb+40,44))return null;
    let ses=null;if(d>0)for(const o of anim.items.values())if(o.q===q&&o.i===i&&d+L.wallH>=o.to[1]&&d+L.wallH<=o.to[1]+o.to[3])ses=o.ses;return {q,i,s,ses,o:c[q==='a'?'b':'a']}};
  let drag=null;canvas.style.touchAction='none';
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,pan:wantPan,m:0};canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{
    if(drag){drag.m=Math.max(drag.m,Math.hypot(e.clientX-drag.x,e.clientY-drag.y));if(drag.m>6){wantPan=clamp(drag.pan-(e.clientX-drag.x)*1.4,-W*.45,W*.45);tip.hidden=true;return}}
    const h=e.pointerType==='touch'?null:at(e);canvas.style.cursor=h&&h.s.rows.length?'pointer':'grab';tip.hidden=!h;if(!h)return;
    const say=s=>s.rows.length?`${T.tok(s.tokens)}, ${T.usd(s.cost)}`:'none';tip.replaceChildren();T.el('b','',`${dayName(h.s)}: ${say(h.s)}`,tip);
    if(h.ses!==null&&h.ses>=0){const g=h.s.sessions.find(s=>s.k===h.ses);tip.append(T.el('br'),`${T.full(h.ses)}: ${T.tok(g.t)}, ${T.usd(g.c)}`)}
    else if(h.ses===-1){const g=h.s.sessions.filter(s=>P.rank.get(s.k)>5||P.rank.get(s.k)===undefined);if(g.length)tip.append(T.el('br'),`Gray: ${g.length===1?T.full(g[0].k):`${g.length.toLocaleString('en-US')} other sessions`}`)}
    if(h.o)tip.append(T.el('br'),`${h.q==='a'?'In the water':'On the quay'}, ${V.day?T.date(h.o.from,{weekday:'short'}):rng(h.o.from,h.o.to)}: ${say(h.o)}`);
    tip.style.transform=`translate(${clamp(e.clientX+16,8,W-tip.offsetWidth-8)}px,${clamp(e.clientY-tip.offsetHeight-12,64,H-tip.offsetHeight-8)}px)`});
  canvas.addEventListener('pointerup',e=>{const d=drag;drag=null;if(!d||d.m>6)return;const h=at(e);if(h&&h.s.rows.length)open(h.q,h.i);else T.close()});
  canvas.addEventListener('pointercancel',()=>{drag=null});canvas.addEventListener('pointerleave',()=>{tip.hidden=true});

  const redo=()=>{
    kept={key:P.key,by,unit,pair};V=view();sel=null;lit=null;tip.hidden=true;for(const [k,b,get] of ub)b.setAttribute('aria-pressed',k===get());
    el.classList.toggle('weeks',unit==='week');if(strip){strip.hidden=units[unit].length<2;el.classList.toggle('picks',!strip.hidden)}facts.set(by);words();stripe();place()};
  V=view();
  return {look:()=>({V,L,items:[...anim.items]}),   // for tests
    size(w,h){W=w;H=h;S.size(w,h);const pr=r.getPixelRatio();au.uPx.value=pr;if(!over.childElementCount)redo();else{words();place(true)}
      rt.setSize(Math.round(w*pr),Math.max(4,Math.round((h-L.y0)*pr)));},
    key(e,down){if(!down)return;const s={ArrowLeft:-1,ArrowRight:1}[e.key],n=V.cols.length;
      if(s){e.preventDefault();const q=sel?sel.q:'a';for(let j=sel?sel.i+s:s>0?0:n-1;j>=0&&j<n;j+=s)if(V.cols[j][q]?.rows.length){open(q,j);break}}
      else if((e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();const q=e.key==='ArrowUp'?'a':'b';if(sel)open(q,sel.i);else{const j=V.cols.findIndex(c=>c[q]?.rows.length);if(j>=0)open(q,j)}}},
    frame(dt){
      if(!W||!L)return;if(!T.reduced){clock+=dt;swayT+=dt}
      pan=T.mix(pan,wantPan,T.reduced?1:1-Math.exp(-dt*6));
      if(anim.t<2){anim.t+=dt;dirty=true}
      if(dirty){let moving=false;
        for(const e of anim.items.values()){const k=T.ease((anim.t-e.delay)/anim.dur),a=mesh[e.q].geometry.attributes;for(let i=0;i<6;i++)e.cur[i]=T.mix(e.from[i],e.to[i],k);
          a.iPos.setXYZ(e.n,e.cur[0],e.cur[1],e.cur[5]);a.iSize.setXYZ(e.n,e.cur[2],Math.max(.01,e.cur[3]),e.cur[4]);
          const m=markOf(e),d=m-e.mark;if(Math.abs(d)>.004){e.mark=T.reduced?m:e.mark+d*(1-Math.exp(-dt*12));moving=true}else e.mark=m;a.iMark.setX(e.n,e.mark)}
        for(const q of ['a','b']){const a=mesh[q].geometry.attributes;a.iPos.needsUpdate=a.iSize.needsUpdate=a.iMark.needsUpdate=true}
        dirty=moving||anim.t<2}
      // When only the water moves, every other frame is enough
      if(!T.still&&!dirty&&drew&&Math.abs(pan-wantPan)<.5){drew=false;return}drew=!T.still;
      au.uT.value=clock;eye();
      const pr=r.getPixelRatio(),rw=Math.round(W*pr),rh=Math.max(4,Math.round((H-L.y0)*pr));if(rt.width!==rw||rt.height!==rh)rt.setSize(rw,rh);
      r.setRenderTarget(rt);r.setClearColor(0,0);r.clear();r.render(sceneB,camB);r.setRenderTarget(null);r.render(scene,cam);
    },
    destroy(){el.classList.remove('tn','listing','open','picks','weeks');el.style.background='';el.style.removeProperty('--ink');rt.dispose();gt.dispose();
      sceneB.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});S.destroy()}};
}});
}
