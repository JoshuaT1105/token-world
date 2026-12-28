// Dive: depth is tokens. Scroll down through every day; big sessions swim past. After neal.fun's The Deep Sea.
WORLDS.push({key:'dive',label:'Dive',bg:'#0b3b5c',fg:'#fff',on:'#0b3b5c',make(el,P){
  // Tokens per pixel, finer for a short history and coarser for a very long one, so that there is always a dive and it always ends.
  const PX=P.tokens<8e8?P.tokens/3200:Math.max(250000,P.tokens/9e4),K=PX/250000,DEEP=Math.max(10.7e9*K,P.tokens),SKY=.62; // SKY: share of the first screen that is sky
  const box=T.el('div','dive',null,el);box.style.cssText='position:absolute;inset:0';
  const cv=T.el('canvas','',null,box),g=cv.getContext('2d'),sea=T.el('div','sea',null,box),tall=T.el('div','',null,sea);
  sea.tabIndex=0;sea.setAttribute('role','region');sea.setAttribute('aria-label','Scroll down to dive through the days');
  const head=T.el('div','head',null,el);T.el('h1','big',`${T.tok(P.tokens)} deep`,head);T.el('p','',`Scroll down through every token since ${T.date(P.from,P.last-P.from>330?{year:'numeric'}:{})}. ${P.sessions.length===1?'Your session swims past.':'The big sessions swim past.'}`,head);
  const ga=T.el('div','gauge',null,el),num=T.el('div','big','0',ga),where=T.el('p','','At the surface',ga);
  const tools=T.el('div','tools',null,el);
  let auto=false,w=0,h=0,dpr=1,y=0,vy=0,lamp={x:0,y:0},mx=null,t=0;
  const dive=T.btn('Dive',()=>{auto=!auto;if(auto&&sea.scrollTop>=tall.offsetHeight-h-4)sea.scrollTop=0;y=sea.scrollTop;dive.textContent=auto?'Stop':'Dive'},tools);
  T.btn('Surface',()=>{auto=false;dive.textContent='Dive';sea.scrollTo({top:0,behavior:'auto'})},tools);
  // Days stack downward in date order; each is as tall as its tokens.
  let sum=0;const days=P.days.map(d=>{const o={...d,a:sum,b:sum+d.t};sum+=d.t;return o});
  const beasts=[];let side=0;
  for(const d of days){let a=d.a;for(const r of [...d.rows].sort((p,q)=>q.t-p.t)){const v=r.t/K;if(v>=9e6)beasts.push({r,a,b:a+r.t,at:a+r.t*.5,len:Math.min(560,46+Math.sqrt(v/1e6)*17),kind:v>3e8?'whale':v>1e8?'ray':v>4e7?'squid':v>2e7?'jelly':'fish',x:.3+((side*.618)%1)*.6,ph:side++*1.7});a+=r.t}}
  // Comparisons, at about 0.75 words a token and 150 spoken words a minute.
  const marks=[[1.45e6,'All seven Harry Potter books, about 1.1 million words'],[1.05e8,'A year of talking without a pause'],[1e9,'A billion tokens, about 9 years and 6 months of nonstop talking'],[2.9e9,'About 2,000 readings of all seven Harry Potter books'],[5.26e9,'50 years of nonstop talking'],[1.0e10,'Ten billion tokens, 95 years of nonstop talking']].filter(m=>m[0]<P.tokens);
  // More of them where the ones above leave room, which is in short dives and very long ones.
  for(const m of [[363,'The Gettysburg Address, 272 words'],[2200,'Martin Luther King’s “I Have a Dream”, about 1,650 words'],[12e3,'An hour of talking without a pause'],[35300,'Alice’s Adventures in Wonderland, about 26,500 words'],[62700,'The Great Gatsby, about 47,000 words'],[127e3,'The Hobbit, about 95,000 words'],[288e3,'A day and a night of nonstop talking'],[783e3,'War and Peace, about 587,000 words'],[8.64e6,'A month of nonstop talking'],[2.1e10,'200 years of nonstop talking'],[1.05e11,'A thousand years of nonstop talking']])
    if(m[0]<P.tokens&&m[0]/PX>60&&marks.every(q=>Math.abs(q[0]-m[0])/PX>110))marks.push(m);
  const dep=()=>Math.max(0,Math.min(P.tokens,(sea.scrollTop+h*.5-h*SKY)*PX));
  const Y=tok=>h*SKY+tok/PX-sea.scrollTop;
  const hues=[[0,[33,150,178]],[.06,[14,108,148]],[.25,[9,66,108]],[.55,[6,34,66]],[1,[2,10,24]]];
  const tone=f=>{for(let i=1;i<hues.length;i++)if(f<=hues[i][0]){const [a,A]=hues[i-1],[b,B]=hues[i],k=(f-a)/(b-a);return A.map((v,j)=>v+(B[j]-v)*k)}return hues[4][1]};
  const rgb=(c,a=1)=>`rgba(${c.map(Math.round)},${a})`;
  const shape={
    fish(L,s){for(let i=0;i<5;i++){const x=(i%3-1)*L*.42,y2=((i*37)%5-2)*L*.12+Math.sin(t*2+i)*2,l=L*.3;g.beginPath();g.ellipse(x,y2,l*.5,l*.2,0,0,7);g.fill();g.beginPath();g.moveTo(x-l*.42,y2);g.lineTo(x-l*.75,y2-l*.2+Math.sin(t*9+i)*l*.06);g.lineTo(x-l*.75,y2+l*.2+Math.sin(t*9+i)*l*.06);g.fill();g.save();g.fillStyle='#0a1a2a';g.beginPath();g.arc(x+l*.28,y2-l*.04,l*.045,0,7);g.fill();g.restore()}},
    jelly(L,s){const p=1+Math.sin(t*2.2+s)*.08,r=L*.36;g.beginPath();g.moveTo(-r*p,0);g.bezierCurveTo(-r*p,-r*1.5/p,r*p,-r*1.5/p,r*p,0);for(let i=0;i<5;i++)g.quadraticCurveTo(r*p-(i+.5)*r*p*.4,r*.2,r*p-(i+1)*r*p*.4,0);g.fill();g.lineWidth=Math.max(2,L*.025);g.strokeStyle=g.fillStyle;for(let i=-2;i<3;i++){g.beginPath();g.moveTo(i*r*.36,r*.05);for(let k=1;k<7;k++)g.lineTo(i*r*.36+Math.sin(t*2.4+k*.9+i+s)*r*.13,r*.05+k*r*.27);g.stroke()}},
    squid(L,s){g.beginPath();g.moveTo(L*.5,0);g.quadraticCurveTo(L*.3,-L*.17,-L*.02,-L*.08);g.lineTo(-L*.02,L*.08);g.quadraticCurveTo(L*.3,L*.17,L*.5,0);g.fill();g.beginPath();g.moveTo(L*.5,0);g.lineTo(L*.27,-L*.2);g.lineTo(L*.25,L*.2);g.fill();g.beginPath();g.ellipse(-L*.05,0,L*.08,L*.075,0,0,7);g.fill();g.lineWidth=L*.026;g.lineCap='round';g.strokeStyle=g.fillStyle;for(let i=0;i<6;i++){const o=(i-2.5)*L*.024;g.beginPath();g.moveTo(-L*.09,o);for(let k=1;k<7;k++)g.lineTo(-L*.09-k*L*.065,o*(1+k*.45)+Math.sin(t*3-k*.8+i)*L*.014*k*.5);g.stroke()}g.fillStyle='#fff';g.beginPath();g.arc(-L*.05,-L*.01,L*.024,0,7);g.fill();g.fillStyle='#0a1a2a';g.beginPath();g.arc(-L*.054,-L*.01,L*.012,0,7);g.fill()},
    ray(L,s){const f=Math.sin(t*1.6+s)*L*.1;g.beginPath();g.moveTo(L*.3,0);g.quadraticCurveTo(L*.12,-L*.1,-L*.05,-L*.42+f);g.quadraticCurveTo(-L*.08,-L*.12,-L*.26,0);g.quadraticCurveTo(-L*.08,L*.12,-L*.05,L*.42-f);g.quadraticCurveTo(L*.12,L*.1,L*.3,0);g.fill();g.lineWidth=L*.014;g.strokeStyle=g.fillStyle;g.beginPath();g.moveTo(-L*.24,0);g.quadraticCurveTo(-L*.45,Math.sin(t*2)*L*.05,-L*.62,Math.sin(t*2+1)*L*.07);g.stroke();for(const q of [-1,1]){g.beginPath();g.moveTo(L*.28,q*L*.02);g.lineTo(L*.37,q*L*.055);g.stroke()}},
    whale(L,s){const f=Math.sin(t*1.3+s)*L*.03;g.beginPath();g.moveTo(L*.5,L*.01);g.bezierCurveTo(L*.47,-L*.16,L*.1,-L*.17,-L*.12,-L*.09);g.bezierCurveTo(-L*.28,-L*.03,-L*.36,-L*.02,-L*.43,-L*.02+f);g.lineTo(-L*.55,-L*.11+f*1.8);g.quadraticCurveTo(-L*.5,-L*.01+f,-L*.56,L*.07+f*1.8);g.lineTo(-L*.42,L*.03+f);g.bezierCurveTo(-L*.25,L*.09,L*.05,L*.17,L*.3,L*.13);g.bezierCurveTo(L*.45,L*.11,L*.5,L*.06,L*.5,L*.01);g.fill();
      g.save();g.globalAlpha*=.35;g.fillStyle='#fff';g.beginPath();g.moveTo(L*.49,L*.04);g.bezierCurveTo(L*.3,L*.06,L*.1,L*.09,-L*.05,L*.1);g.bezierCurveTo(L*.1,L*.15,L*.3,L*.15,L*.4,L*.11);g.quadraticCurveTo(L*.48,L*.08,L*.49,L*.04);g.fill();g.restore();
      g.beginPath();g.moveTo(L*.14,L*.1);g.quadraticCurveTo(L*.06,L*.24+f,-L*.06,L*.25+f);g.quadraticCurveTo(0,L*.15,L*.03,L*.1);g.fill();g.fillStyle='#06131f';g.beginPath();g.arc(L*.36,-L*.005,L*.011,0,7);g.fill()}
  };
  const cols=['#ff7a59','#ffd35c','#8ce8dc','#f7a8c4','#bcd7ff','#ffb14e'];
  const bx=b=>Math.max(b.len*.55+10,Math.min(w-b.len*.6-(w<700?10:110),w*b.x+Math.sin(t*.22+b.ph)*w*.06)),// A session longer than the screen keeps pace with the diver until its tokens run out
  at=b=>{const c=(sea.scrollTop+h*.66-h*SKY)*PX,m=Math.min((b.b-b.a)/2,1.2e8*K);return b.b-b.a>1.5e8*K?Math.max(b.a+m,Math.min(b.b-m,c)):b.at},by=b=>Y(at(b))+Math.sin(t*.7+b.ph)*8;
  let open=null;
  const hit=(x,yy)=>beasts.find(b=>Math.abs(by(b)-yy)<Math.max(26,b.len*.24)&&Math.abs(bx(b)-x)<Math.max(30,b.len*.55));
  sea.addEventListener('pointermove',e=>{mx={x:e.clientX,y:e.clientY};sea.style.cursor=hit(mx.x,mx.y)?'pointer':'default'});
  sea.addEventListener('pointerleave',()=>{mx=null});
  sea.addEventListener('click',e=>{const b=hit(e.clientX,e.clientY);if(b)T.sessionCard(P.sessions.find(s=>s.k===b.r.s));else T.close()});
  const stop=()=>{if(auto){auto=false;dive.textContent='Dive'}};sea.addEventListener('wheel',stop,{passive:true});sea.addEventListener('touchstart',stop,{passive:true});
  let prev=0;
  const label=(txt,x,yy,al='left',big)=>{g.font=`${big?700:500} ${big?17:15}px "Instrument Sans",Arial`;g.textAlign=al;g.fillText(txt,x,yy)};
  return {size(W,H){w=W;h=H;dpr=Math.min(2,devicePixelRatio);cv.width=w*dpr;cv.height=h*dpr;cv.style.width=w+'px';cv.style.height=h+'px';tall.style.height=h*SKY+P.tokens/PX+h*.62+'px';lamp={x:w*.5,y:h*.5}},
    key(e,d){if(d&&e.target!==sea){const k={ArrowDown:120,ArrowUp:-120,PageDown:h*.8,PageUp:-h*.8,End:1e9,Home:-1e9}[e.key];if(k){e.preventDefault();stop();sea.scrollTop+=k}}},
    frame(dt){
      if(!T.reduced)t+=dt;if(auto){y+=dt*Math.min(2600,Math.max(420,(tall.offsetHeight-h)/26));sea.scrollTop=y;if(y>=tall.offsetHeight-h){stop()}}
      const s=sea.scrollTop;vy=T.mix(vy,(s-prev)/Math.max(dt,.001),.12);prev=s;
      const d=dep(),f=d/DEEP;head.style.opacity=Math.max(0,1-s/(h*.35));ga.style.opacity=s<h*.12?0:1;
      num.textContent=T.tok(d);const day=days.find(q=>d<=q.b)||days[days.length-1];where.textContent=d<=0?'At the surface':d>=P.tokens?`The bottom. ${T.usd(P.cost)} at API prices.`:`tokens down, ${T.date(day.k,{year:'numeric'})}`;
      g.setTransform(dpr,0,0,dpr,0,0);
      const top=Math.max(0,(s-h*SKY)*PX)/DEEP,bot=Math.max(0,(s+h-h*SKY)*PX)/DEEP;
      const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,rgb(tone(top)));bg.addColorStop(1,rgb(tone(Math.min(1,bot+.03))));g.fillStyle=bg;g.fillRect(0,0,w,h);
      // Light shafts near the surface
      if(top<.12){g.fillStyle=`rgba(255,255,255,${.07*(1-top/.12)})`;for(let i=0;i<6;i++){const x=w*(i/5.2)+Math.sin(t*.2+i)*30,y0=Math.max(0,Y(0));g.beginPath();g.moveTo(x,y0);g.lineTo(x+50+i*9,y0);g.lineTo(x-90-i*12,h);g.lineTo(x-260,h);g.fill()}}
      // Sky, sun and waves
      const sy=Y(0);if(sy>-40){const sk=g.createLinearGradient(0,sy-h*SKY,0,sy);sk.addColorStop(0,'#d9482b');sk.addColorStop(1,'#ffb45e');
        const wave=(o,a,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(0,-9);g.lineTo(0,sy);for(let x=0;x<=w+12;x+=12)g.lineTo(x,sy+o+Math.sin(x*.012+t*a)*7+Math.sin(x*.027-t)*3);g.lineTo(w,-9);g.fill()};
        wave(10,1.1,'#7fd0d0');wave(0,.8,sk);g.fillStyle='#fff3cf';g.beginPath();g.arc(w*.76,sy-h*.2,Math.min(w,h)*.1,0,7);g.fill();
        g.fillStyle='#fff3cf';for(let i=0;i<5;i++)g.fillRect(w*.76-(60-i*9)+Math.sin(t+i)*6,sy+22+i*13,(60-i*9)*2,4);
        const b=w*.6,r=Math.sin(t*1.1)*.04;g.save();g.translate(b,sy+3+Math.sin(b*.012+t*.8)*7);g.rotate(r);g.fillStyle='#14384a';g.beginPath();g.moveTo(-62,-16);g.lineTo(66,-18);g.quadraticCurveTo(52,12,34,14);g.lineTo(-44,14);g.quadraticCurveTo(-56,6,-62,-16);g.fill();g.fillStyle='#fff';g.fillRect(-32,-38,46,22);g.fillStyle='#d9432f';g.fillRect(-14,-56,13,18);g.fillStyle='#14384a';for(let i=0;i<3;i++)g.fillRect(-26+i*14,-32,8,8);g.restore()}
      // Marine snow
      g.fillStyle='#fff';for(let i=0;i<70;i++){const z=.3+(i%7)/9,px=(i*197.3+Math.sin(t*.3+i)*20)%w,py=((i*331.7-s*z+t*8*z)%h+h)%h;if(py>sy+14){g.globalAlpha=.1+z*.25;g.fillRect(px,py,1+z*2,1+z*2)}}g.globalAlpha=1;
      // Day lines down the right edge
      let lastY=-99;for(const q of days){const a=Y(q.a);if(a>h+20)break;if(a<sy+8&&q!==days[0]||a<-20)continue;g.fillStyle='#ffffff';g.globalAlpha=.55;g.fillRect(w-26,a,26,1.5);if(a-lastY>22){g.globalAlpha=.9;label(T.date(q.k),w-34,a+5,'right');lastY=a}g.globalAlpha=1}
      for(const [v,txt] of marks){const a=Y(v);if(a<-30||a>h+30)continue;g.fillStyle='#ffd35c';g.globalAlpha=.9;g.fillRect(0,v<4e7*K?a+8:a,w*.5,2);wrap(txt,Math.min(w-140,460)).forEach((s,i,l)=>label(s,max24(w),v<4e7*K?a+32+i*20:a-9-(l.length-1-i)*20,'left',true));g.globalAlpha=1}
      for(const b of beasts){const yy=by(b);if(yy<-b.len*.4-40||yy>h+b.len*.4+40)continue;const x=bx(b),dir=Math.cos(t*.22+b.ph)>0?1:-1;
        b.dir=T.mix(b.dir??dir,dir,Math.min(1,dt*3));g.save();g.translate(x,yy);if(b.kind!=='jelly')g.scale(Math.abs(b.dir)<.15?.15*Math.sign(b.dir||1):b.dir,1);g.fillStyle=cols[P.rank.get(b.r.s)]||'#a9c6d4';shape[b.kind](b.len,b.ph);g.restore();
        g.fillStyle='#fff';const ly=yy+(b.kind==='ray'?b.len*.44:b.kind==='jelly'?b.len*.66:b.kind==='whale'?b.len*.27:b.len*.24)+20;g.shadowColor='#04101c';g.shadowBlur=6;const nm=T.name(b.r.s);g.font='700 17px "Instrument Sans",Arial';const hw=g.measureText(nm).width/2+12,lx=Math.max(hw,Math.min(w-hw-(w<700?0:80),x));label(nm,lx,ly,'center',true);label(`${T.tok(b.r.t)}, ${T.usd(b.r.c)}`,lx,ly+20,'center');g.shadowBlur=0}
      // Seabed
      const fy=Y(P.tokens);if(fy<h+40){g.fillStyle='#d8b98a';g.beginPath();g.moveTo(0,h);g.lineTo(0,fy+30);for(let x=0;x<=w+20;x+=20)g.lineTo(x,fy+26+Math.sin(x*.009)*12+Math.sin(x*.031)*4);g.lineTo(w,h);g.fill();const low=beasts.filter(b=>fy-by(b)<b.len*.66+110),fx=w*([.7,.86,.12,.3].find(q=>low.every(b=>Math.abs(w*b.x-w*q-30)>Math.max(120,b.len*.5+70)))||.7);g.fillStyle='#d9432f';g.fillRect(fx,fy-44,4,84);g.beginPath();g.moveTo(fx+4,fy-44);g.lineTo(fx+64,fy-30+Math.sin(t*2)*3);g.lineTo(fx+4,fy-14);g.fill()}
      // Diver with a lamp once it is dark
      const dk=Math.min(1,Math.max(0,(f-.3)/.35));const gx=mx?mx.x:w*.5,gy=mx?mx.y:h*.5;lamp.x=T.mix(lamp.x,gx,.12);lamp.y=T.mix(lamp.y,gy,.12);
      if(dk>0){const R=Math.max(w,h)*.62,l=g.createRadialGradient(lamp.x,lamp.y,40,lamp.x,lamp.y,R);l.addColorStop(0,'rgba(2,8,20,0)');l.addColorStop(.45,`rgba(2,8,20,${.18*dk})`);l.addColorStop(1,`rgba(2,8,20,${.72*dk})`);g.fillStyle=l;g.fillRect(0,0,w,h)}
      if(s>h*.12){const tilt=Math.max(-.5,Math.min(1.1,vy/2400));g.save();g.translate(w<700?w*.16:w*.5,h*.42);g.rotate(tilt);g.fillStyle='#ffc21a';g.beginPath();g.ellipse(0,0,34,19,0,0,7);g.fill();g.fillRect(-12,-31,18,16);g.fillRect(-46,-4,16,8);g.fillStyle='#d9432f';const pr=Math.abs(Math.sin(t*14))*12+2;g.fillRect(-50,-pr,5,pr*2);g.fillStyle='#14384a';g.beginPath();g.arc(13,-1,10,0,7);g.fill();g.fillStyle='#bff0ff';g.beginPath();g.arc(13,-1,7,0,7);g.fill();g.restore()}
    }};
  function wrap(s,m){g.font='700 17px "Instrument Sans",Arial';const o=[''];for(const q of s.split(' ')){const n=(o[o.length-1]+' '+q).trim();if(g.measureText(n).width>m)o.push(q);else o[o.length-1]=n}return o}
  function max24(q){return Math.max(24,q*.026)}
}});
