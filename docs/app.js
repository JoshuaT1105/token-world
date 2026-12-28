// Picks the world and period from the link (#city-total), runs one animation loop.
{
const $=i=>document.getElementById(i),stage=$('stage');
let now=null,world=null,period='total',t0=0,prev=0;
const link=(w,p)=>{const h=w+'-'+p;if(location.hash.slice(1)===h)open();else location.hash=h};
// The gallery: every world as a picture. The world underneath rests while it is open.
const gal=$('gallery'),clear=['city','overview','blocks','metro','harbor','compare','layers'],notes={city:'A tower for every day',overview:'Every number on one sheet',blocks:'City again, with a neighborhood per session',metro:'When each session ran, as a transit map',harbor:'Countable boxes, stacked by month or session',compare:'This time above the water, last time below',layers:'How it all added up, session by session',aquarium:'Your biggest session is the whale',planets:'Bigger planets used more tokens',balloons:'Bigger balloons hold more tokens, at sunrise',tree:'A light for every day, an ornament for every session',candy:'Bigger jars hold more tokens',house:'Bigger rooms used more tokens',coaster:'Ride your daily chart from the front seat',library:'Every 100,000 tokens is a book on a shelf',hole:'Your days as rings around a black hole',ink:'Each day poured into water as ink',stadium:'A full stadium holds up cards to draw your charts',dominoes:'A million tokens a domino, one push',launch:'Ride a rocket along your tokens, typed in one line',cash:'What it would cost, in one-dollar bills and wind',forest:'A tree for every session, summer to snow',popup:'Your months, folded out of paper',swarm:'A dot for every million tokens, swirling into charts',dive:'Sink through every token you used',recap:'Seven cards, a quiz and a race'};
const shots=WORLDS.map(w=>{const b=T.btn('',()=>{gal.close();link(w.key,period)},$(clear.includes(w.key)?'clear':'fun')),im=T.el('img','',null,b);im.src=`thumbs/${w.key}.jpg`;im.alt='';im.width=640;im.height=400;im.loading='lazy';im.onerror=()=>{im.style.visibility='hidden'};b.style.setProperty('--tile',w.bg);T.el('b','',w.label,b);T.el('span','',notes[w.key]||'',b);return [w.key,b]});
$('pick').addEventListener('click',()=>{T.close();gal.showModal();gal.scrollTop=0;shots.find(s=>s[0]===world.key)[1].focus({preventScroll:true})});
$('shut').addEventListener('click',()=>gal.close());
gal.addEventListener('click',e=>{if(e.target===gal)gal.close()});
$('next').addEventListener('click',()=>link(WORLDS[(WORLDS.indexOf(world)+1)%WORLDS.length].key,period));
const pb=T.periods.map(p=>[p.key,T.btn(p.label,()=>link(world.key,p.key),$('periods'))]);
const fit=()=>now?.size?.(stage.clientWidth,stage.clientHeight);
const gl=()=>{try{return !!document.createElement('canvas').getContext('webgl')}catch{return false}};
const open=()=>{
  const [w,p]=location.hash.slice(1).split('-');
  const was=world;world=WORLDS.find(x=>x.key===w)||WORLDS[0];if(was!==world)T.q=1;period=T.periods.some(x=>x.key===p)?p:'total';
  T.close();now?.destroy?.();now=null;stage.replaceChildren();
  const css=document.documentElement.style;css.setProperty('--bg',world.bg);css.setProperty('--fg',world.fg);css.setProperty('--on',world.on);
  $('name').textContent=world.label;for(const [k,b] of shots)b.setAttribute('aria-current',k===world.key);
  for(const [k,b] of pb)b.setAttribute('aria-pressed',k===period);
  try{now=world.make(stage,T.get(period))}catch(e){
    console.error(e);const h=T.el('div','head',null,stage);T.el('p','',gl()?'This world could not open with these numbers. The others should work.':'This world needs 3D graphics, which this browser has turned off. Dive and Recap work without it.',h)}
  t0=prev=performance.now();slow=16;runs=0;fit();
};
$('hide').addEventListener('click',e=>{T.hide=!T.hide;e.currentTarget.setAttribute('aria-pressed',T.hide);open()});
// If frames stay slow for a while, draw at a lower resolution instead of stuttering.
let slow=0,runs=0;
const pace=ms=>{if(TW.pause||document.hidden||ms>400)return;runs++;if(runs<50)return;slow=slow*.96+ms*.04;if(slow>27&&T.q>.45){T.q=Math.max(.45,T.q*.8);slow=16;runs=0;fit()}};
window.TW={pause:false,get now(){return now}};
const loop=n=>{requestAnimationFrame(loop);const ms=Math.max(0,n-prev),dt=Math.min(.05,ms/1000);prev=n;if(TW.pause||gal.open)return;pace(ms);now?.frame?.(dt,(n-t0)/1000)};
addEventListener('resize',fit);addEventListener('hashchange',open);
addEventListener('keydown',e=>{if(gal.open)return;if(e.key==='Escape')T.close();else if(!e.target.closest?.('input,select,#card'))now?.key?.(e,true)});
addEventListener('keyup',e=>now?.key?.(e,false));
// Canvas lettering needs the fonts first, but never waits long for them.
Promise.race([Promise.all(['850 90px Anybody','700 64px "Instrument Sans"'].map(f=>document.fonts.load(f))).catch(()=>{}),new Promise(r=>setTimeout(r,1500))]).then(()=>{open();requestAnimationFrame(loop)});
// The demo says so, and links to the project it is served from.
if(DATA.demo){const l=T.el('a','','Demo numbers. Get yours',null);const [,who]=location.hostname.match(/^([\w-]+)\.github\.io$/)||[];l.id='demo';if(who)l.href=`https://github.com/${who}/${location.pathname.split('/')[1]||''}`;else l.textContent='Demo numbers';$('bar').querySelector('#right').prepend(l)}
}
