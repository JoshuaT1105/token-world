// Doll's house: a room for every session, and the front of a room is as large as its tokens. The rooms are packed into one tall,
// slightly crooked house, open like a page in a picture book. The smallest sessions are the little lit boxes under the roof.
WORLDS.push({key:'house',label:'Doll\'s house',bg:'#1b3352',fg:'#fff',on:'#1d3757',make(el,P){
  el.classList.add('house');
  // Turning names off and on opens the world again; then the house is simply there.
  const me=this,again=me.bye&&performance.now()-me.bye<250&&me.hid!==T.hide;
  const S=T.stage(el,{fov:24}),{scene,cam,r}=S,C=S.canvas,TAU=Math.PI*2;
  r.shadowMap.autoUpdate=false;
  const trash=[],keep=x=>(trash.push(x),x),V=(x,y,z)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  const mulberry=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
  const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return (h^h>>>13)>>>0};
  // A very long name, or one long word, ends in dots on its sign.
  const tame=n=>{const w=n.split(' ').map(t=>[...t].length>20&&!CJK.test(t)?[...t].slice(0,13).join('')+'…':t).join(' '),l=[...w];return l.length>60?l.slice(0,48).join('').trimEnd()+'…':w},CJK=/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
  const phone=()=>el.clientWidth<=700,gratis=!(P.cost>0),paid=()=>ui.by==='cost'&&!gratis,val=o=>o[paid()?'c':'t'],money=v=>ui.by==='cost'&&gratis?T.usd(0):T.fmt(ui.by,v);   // gratis: nothing had a price, so rooms keep the size of their tokens
  // With thousands of sessions the smallest move into one room together: each would be smaller than a dot.
  const MOST=300,extra=P.sessions.length>MOST+20?P.sessions.length-MOST:0,FOLK=420;
  const days=P.last-P.from+1,dated=days>331?{year:'numeric'}:{},unit=days<8?'day':days<40?'week':'month';

  // ---------- small solid parts ----------
  // Boxes have cut corners with round normals, so the lamps catch every edge. b=0 is a plain box.
  const cbox=(w,h,d,b=.012)=>{if(!b)return new THREE.BoxGeometry(w,h,d);b=Math.min(b,w*.42,h*.42,d*.42);const p=[],n=[],ix=[],e=[w/2,h/2,d/2];
    for(let k=0;k<8;k++){const s=[k&1?1:-1,k&2?1:-1,k&4?1:-1];for(let a=0;a<3;a++){for(let c=0;c<3;c++){p.push(s[c]*(c===a?e[c]:e[c]-b));n.push(c===a?s[c]:s[c]*.18)}}}
    const v=(k,a)=>k*3+a,q=(a,b,c,d,o)=>{const P=i=>[p[i*3],p[i*3+1],p[i*3+2]],A=P(a),B=P(b),D=P(c),u=[0,1,2].map(i=>B[i]-A[i]),w=[0,1,2].map(i=>D[i]-A[i]);const x=(u[1]*w[2]-u[2]*w[1])*o[0]+(u[2]*w[0]-u[0]*w[2])*o[1]+(u[0]*w[1]-u[1]*w[0])*o[2];const f=x>0;f?ix.push(a,b,c):ix.push(a,c,b);if(d!==null)f?ix.push(a,c,d):ix.push(a,d,c)};
    for(let a=0;a<3;a++){const i=1<<a,j=1<<(a+1)%3,m=1<<(a+2)%3;for(const s of [0,1]){const k=s*i,o=[0,0,0];o[a]=s?1:-1;q(v(k,a),v(k+j,a),v(k+j+m,a),v(k+m,a),o)}
      const b1=(a+1)%3,b2=(a+2)%3;for(const s of [0,1])for(const t of [0,1]){const k=s*j+t*m,o=[0,0,0];o[b1]=s?1:-1;o[b2]=t?1:-1;q(v(k,b1),v(k+i,b1),v(k+i,b2),v(k,b2),o)}}
    for(let k=0;k<8;k++)q(v(k,0),v(k,1),v(k,2),null,[k&1?1:-1,k&2?1:-1,k&4?1:-1]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);return g};
  const at=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),Array.isArray(s)?V(...s):V(s,s,s));
  // What a surface is, told to the shader: plain, tinted by its room, lit from inside, leaf, flame, night glass
  const TINT=1,LIT=2,LEAFY=3,FLAME=4,GLASS=5,FACE=6,WALL=10,SIDE=11,FLOOR=12,CEIL=13,SHINGLE=14,CLAP=15,CUB=16;
  const B=(w,h,d,x,y,z,c,k=0,rx=0,ry=0,rz=0,b=.012)=>[cbox(w,h,d,b),c,k,at(x,y,z,rx,ry,rz)];
  const Y=(a,b,h,x,y,z,c,k=0,rx=0,ry=0,rz=0,n=12)=>[new THREE.CylinderGeometry(a,b,h,n),c,k,at(x,y,z,rx,ry,rz)];
  const O=(R,x,y,z,c,k=0,s=1,n=12)=>[new THREE.SphereGeometry(R,n,Math.ceil(n*.7)),c,k,at(x,y,z,0,0,0,s)];
  const L=(pts,x,y,z,c,k=0,n=16)=>[new THREE.LatheGeometry(pts.map(([a,b])=>new THREE.Vector2(a,b)),n),c,k,at(x,y,z)];
  const R3=(R,r,x,y,z,c,k=0,rx=0,ry=0,rz=0,arc=TAU,n=18)=>[new THREE.TorusGeometry(R,r,6,n,arc),c,k,at(x,y,z,rx,ry,rz)];
  const X=(shape,d,x,y,z,c,k=0,rz=0)=>[new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:10}),c,k,at(x,y,z,0,0,rz)];
  const move=(parts,x,y=0,z=0,ry=0,s=1)=>{const m=at(x,y,z,0,ry,0,s);return parts.map(([g,c,k,q])=>[g,c,k,m.clone().multiply(q)])};
  const leg=(w,d,h,c,t=.022)=>[-1,1].flatMap(i=>[-1,1].map(j=>[i*w/2,j*d/2])).map(([x,z])=>Y(t*.8,t*.55,h,x,h/2,z,c,0,0,0,0,7));
  const OAK='#b9814f',DARK='#6f4529',CREAM='#f3e6cd',INK='#33302c',TERRA='#c4694a',LEAF='#5f8f55',LEAF2='#7fa861',BRASS='#d1a24b',PAPER='#fbf4e4',SKY='#8fc0c4',STEEL='#a9b3b5';
  const BOOKS=['#c4694a','#e2b04a','#4d7a8c','#7c9a63','#efe3cc','#8d4a3e','#5b5f7a'];
  const books=(w,x,y,z,seed,b0=0)=>{const q=mulberry(seed),out=[];let a=0;while(a<w-.02){const b=.02+q()*.018,h=.08+q()*.045;out.push(B(b*.92,h,.075,x-w/2+a+b/2,y+h/2,z,BOOKS[q()*7|0],0,0,0,q()<.1?.16:0,b0));a+=b;if(q()<.06)a+=.05}return out};
  const pot=(x,z,s=1,y=0,c=TERRA)=>[L([[0,0],[.045*s,0],[.058*s,.075*s],[.066*s,.078*s],[.066*s,.095*s],[.054*s,.095*s],[.05*s,.08*s],[0,.08*s]],x,y,z,c,0,12)];
  const leafG=(l,w)=>{const g=new THREE.SphereGeometry(1,6,5);g.scale(w/2,.008,l/2);g.translate(0,0,l/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i)/l;p.setY(i,p.getY(i)+Math.sin(z*2.4)*l*.22)}g.computeVertexNormals();return g};
  const bush=(x,y,z,n,l,w,up=.5)=>Array.from({length:n},(_,k)=>[leafG(l*(.8+.12*(k%4)),w),k%3?LEAF:LEAF2,LEAFY,at(x,y,z,-up-.3*(k%4),k*2.4,0)]);
  const chair=(x,z,ry,c=OAK)=>move([B(.15,.022,.15,0,.17,0,c),B(.15,.17,.02,0,.27,-.068,c,0,-.12),...leg(.115,.115,.165,DARK,.013),B(.13,.02,.13,0,.187,.004,'#ffffff',1,0,0,0,.01)],x,0,z,ry);
  const screen=(x,y,z,ry,w=.2)=>move([B(w,w*.66,.018,0,w*.33+.05,0,INK),B(w*.9,w*.56,.006,0,w*.33+.05,.0085,'#bfe6ee',LIT,0,0,0,0),B(.02,.06,.02,0,.03,-.01,INK),B(.09,.01,.06,0,.005,0,INK)],x,y,z,ry);
  const crescent=R=>{const p=[],n=20;for(let i=0;i<=n;i++){const a=1.035+(TAU-2.07)*i/n;p.push(new THREE.Vector2(Math.cos(a)*R,Math.sin(a)*R))}for(let i=1;i<n;i++){const a=TAU-1.583-(TAU-3.166)*i/n;p.push(new THREE.Vector2((.5+Math.cos(a)*.86)*R,Math.sin(a)*.86*R))}return new THREE.Shape(p)};
  const arch=(w,h)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h-w/2);s.absarc(0,h-w/2,w/2,0,Math.PI,false);s.closePath();return s};
  // ---------- furniture. w is the room it needs, who says where its person belongs and what they do there ----------
  const DEF={
    // scenes with a person
    desk:{w:1.02,who:[-.2,.09,1.12,'type'],g:()=>[B(.56,.026,.27,.18,.265,-.02,OAK),...move(leg(.5,.2,.255,DARK),.18,0,-.02),...screen(.24,.278,-.05,-1.15,.22),B(.1,.008,.05,.055,.283,.03,CREAM,0,0,.45,0,.003),Y(.018,.016,.04,.39,.3,.05,'#ffffff',1),...chair(-.2,.07,1.12),B(.13,.17,.2,.36,.13,-.04,DARK),B(.11,.06,.01,.36,.17,.064,OAK),B(.11,.06,.01,.36,.09,.064,OAK)]},
    read:{w:.72,who:[-.07,.05,.42,'read'],g:()=>[...move([B(.3,.12,.27,0,.12,0,'#ffffff',1,0,0,0,.035),B(.3,.3,.085,0,.27,-.12,'#ffffff',1,-.12,0,0,.04),B(.07,.19,.27,-.15,.18,.01,'#ffffff',1,0,0,0,.032),B(.07,.19,.27,.15,.18,.01,'#ffffff',1,0,0,0,.032),...leg(.24,.2,.06,DARK)],-.07,0,0,.42),...move([Y(.075,.075,.016,0,.2,0,OAK),Y(.012,.014,.2,0,.1,0,DARK),Y(.05,.055,.012,0,.006,0,DARK),...books(.07,0,.208,0,4)],.22,0,.06)]},
    bed:{w:1.0,who:[0,.0,0,'sleep'],g:()=>[B(.8,.07,.34,0,.12,0,OAK),B(.05,.36,.36,-.4,.2,0,OAK,0,0,0,0,.022),B(.045,.24,.36,.4,.14,0,OAK,0,0,0,0,.02),B(.72,.075,.31,0,.185,0,PAPER,0,0,0,0,.03),B(.16,.06,.24,-.28,.24,0,PAPER,0,0,0,.12,.028),B(.5,.085,.35,.12,.205,.004,'#ffffff',1,0,0,0,.035),B(.07,.09,.355,-.12,.206,.004,CREAM,0,0,0,0,.03)]},
    water:{w:.98,who:[-.3,.1,1.45,'water'],g:()=>{const o=[B(.6,.024,.22,.14,.2,-.03,OAK),...move(leg(.52,.16,.19,DARK),.14,0,-.03),B(.52,.014,.18,.14,.09,-.03,OAK)];[-.08,.08,.24,.38].forEach((x,i)=>{o.push(...pot(x,-.03,.85+.1*(i%2),.212));for(let k=0;k<7;k++)o.push([leafG(.1+.03*(k%3),.034),k%2?LEAF:LEAF2,0,at(x,.285,-.03,-.55-.25*(k%3),k*TAU/7+i,0)])});o.push(...pot(.05,-.03,.8,.098),...pot(.25,-.03,.8,.098));return o}},
    bench:{w:1.0,who:[-.12,.13,2.7,'work'],g:()=>[B(.62,.045,.26,.08,.27,-.04,OAK),B(.55,.03,.2,.08,.09,-.04,DARK),...[-.2,.36].flatMap(x=>[-.13,.05].map(z=>B(.045,.25,.045,x,.125,z,DARK))),B(.6,.26,.015,.08,.52,-.16,'#8a6a4b'),...[-.14,-.04,.06,.16,.28].map((x,i)=>i%2?B(.02,.13,.012,x+.02,.52,-.146,'#a9b3b5',0,0,0,.1):Y(.03,.03,.012,x,.56,-.146,TERRA,0,Math.PI/2)),B(.07,.13,.012,.24,.5,-.146,BRASS,0,0,0,-.2),B(.09,.07,.09,.3,.325,-.03,'#5d6f73'),B(.13,.05,.07,.02,.315,0,'#ffffff',1),O(.02,.16,.31,.03,BRASS)]},
    cook:{w:1.02,who:[-.07,.15,2.95,'stir'],g:()=>[B(.32,.3,.26,-.08,.15,-.06,CREAM,0,0,0,0,.018),B(.24,.14,.012,-.08,.13,.072,INK),B(.2,.1,.008,-.08,.13,.078,'#ff9a4a',2),Y(.05,.05,.01,-.15,.305,-.04,INK),Y(.05,.05,.01,-.01,.305,-.04,INK),Y(.05,.045,.07,-.15,.345,-.04,'#ffffff',1),Y(.007,.007,.08,-.08,.36,-.02,DARK,0,0,0,1.5,6),L([[0,0],[.05,.005],[.052,.03],[.03,.06],[.012,.068],[0,.075]],-.01,.31,-.05,TERRA),B(.34,.3,.24,.27,.15,-.06,'#ffffff',1,0,0,0,.018),B(.36,.02,.27,.27,.31,-.05,OAK),B(.14,.11,.01,.19,.16,.064,CREAM),B(.14,.11,.01,.35,.16,.064,CREAM),O(.008,.25,.17,.072,BRASS),O(.008,.3,.17,.072,BRASS),B(.36,.02,.09,.25,.55,-.14,OAK),...[.14,.21,.28,.35].map((x,i)=>Y(.024,.024,.055,x,.588,-.13,['#e2b04a','#c4694a','#7c9a63',CREAM][i])),Y(.035,.03,.03,.3,.335,-.03,'#e2b04a'),O(.018,.29,.355,-.03,TERRA),O(.018,.312,.355,-.025,LEAF)]},
    piano:{w:1.0,who:[-.02,.2,2.75,'play'],g:()=>[B(.52,.36,.13,.08,.23,-.1,DARK,0,0,0,0,.015),B(.55,.022,.16,.08,.42,-.1,DARK),B(.5,.03,.12,.08,.225,.01,DARK),B(.46,.008,.075,.08,.243,.025,PAPER),...Array.from({length:14},(_,i)=>B(.009,.012,.042,-.13+i*.032,.249,.012,INK,0,0,0,0,.002)),B(.04,.22,.1,-.15,.11,.01,DARK),B(.04,.22,.1,.31,.11,.01,DARK),B(.15,.1,.008,.08,.36,-.028,PAPER,0,-.2),B(.18,.028,.1,-.02,.155,.2,'#ffffff',1),...move(leg(.14,.07,.14,DARK,.012),-.02,0,.2),...pot(.26,-.1,.6,.43),...Array.from({length:6},(_,k)=>[leafG(.07,.026),LEAF,0,at(.26,.48,-.1,-.7,k*TAU/6,0)])]},
    game:{w:1.0,who:[-.24,.12,1.15,'game'],g:()=>[...move([B(.24,.5,.22,0,.25,0,'#ffffff',1,0,0,0,.02),B(.19,.14,.014,0,.36,.106,'#9fe3d4',2,-.12),B(.22,.02,.11,0,.255,.13,INK,0,.25),O(.014,-.05,.285,.14,TERRA),Y(.004,.004,.03,-.05,.272,.14,CREAM,0,0,0,0,6),O(.009,.03,.272,.15,BRASS),O(.009,.06,.272,.145,'#8fc0c4'),B(.22,.07,.05,0,.475,.09,'#ffd98a',2)],.24,0,-.05,-.5),O(.15,-.24,.07,.1,'#e2b04a',0,[1,.62,1]),B(.05,.012,.035,-.02,.012,.17,INK)]},
    study:{w:1.06,who:[-.04,.13,2.35,'write'],g:()=>[B(.56,.32,.018,.12,.44,-.2,'#3f5c4e'),B(.6,.022,.03,.12,.61,-.2,OAK),B(.6,.022,.045,.12,.275,-.195,OAK),B(.022,.34,.03,-.18,.44,-.2,OAK),B(.022,.34,.03,.42,.44,-.2,OAK),...[[.02,.53,.2],[.22,.53,.13],[.0,.47,.12],[.17,.47,.22]].map(([x,y,w])=>B(w,.008,.004,x+.02,y,-.189,PAPER,0,0,0,.02,.002)),Y(.035,.035,.003,.34,.38,-.189,PAPER,0,Math.PI/2),B(.26,.02,.18,.33,.2,.06,OAK),...move(leg(.22,.13,.19,DARK,.013),.33,0,.06),...books(.1,.3,.212,.05,9),B(.1,.012,.08,.4,.216,.08,PAPER,0,0,.3)]},
    ladder:{w:1.0,who:[-.2,.12,2.5,'shelve'],g:()=>[B(.72,.66,.02,.06,.33,-.16,DARK),B(.025,.66,.12,-.3,.33,-.11,OAK),B(.025,.66,.12,.42,.33,-.11,OAK),...[.012,.17,.33,.49,.65].map(y=>B(.72,.02,.12,.06,y,-.11,OAK)),...[.022,.18,.34,.5].flatMap((y,i)=>[...books(.33,-.11,y,-.1,20+i),...books(.26-.05*(i%2),.25,y,-.1,40+i)]),...[-.045,.045].map(x=>Y(.009,.009,.6,.22+x,.29,.02,BRASS,0,-.24,0,0,8)),...[.1,.2,.3,.4,.5].map(y=>Y(.007,.007,.09,.22,y,.065-y*.235,BRASS,0,0,0,Math.PI/2,8))]},
    // single pieces that fill longer rooms
    shelf:{w:.5,g:()=>[B(.4,.56,.02,0,.28,-.15,DARK),B(.022,.56,.13,-.2,.28,-.1,OAK),B(.022,.56,.13,.2,.28,-.1,OAK),...[.012,.19,.37,.55].map(y=>B(.4,.02,.13,0,y,-.1,OAK)),...books(.34,0,.022,-.09,61),...books(.2,-.08,.2,-.09,62),O(.045,.11,.245,-.09,'#8fc0c4'),...books(.3,-.02,.38,-.09,63),Y(.03,.022,.07,-.1,.596,-.1,TERRA)]},
    plant:{w:.42,g:()=>[...pot(0,0,1.35),...Array.from({length:13},(_,k)=>[leafG(.15+.032*(k%4),.055),k%3?LEAF:LEAF2,0,at(0,.12,0,-.5-.28*(k%4),k*2.4,0)])]},
    tree:{w:.36,g:()=>[...pot(0,0,1.5),Y(.012,.016,.26,0,.24,0,DARK,0,0,0,0,8),O(.1,0,.43,0,LEAF,0,[1,.95,1]),O(.075,-.07,.36,.03,LEAF2),O(.07,.07,.38,.03,LEAF)]},
    sofa:{w:.74,g:()=>[B(.58,.12,.24,0,.12,0,'#ffffff',1,0,0,0,.035),B(.58,.26,.08,0,.25,-.11,'#ffffff',1,-.12,0,0,.04),B(.07,.18,.25,-.29,.17,.01,'#ffffff',1,0,0,0,.032),B(.07,.18,.25,.29,.17,.01,'#ffffff',1,0,0,0,.032),B(.13,.11,.05,-.17,.235,-.04,CREAM,0,-.35,-.2,.2,.024),B(.13,.11,.05,.16,.235,-.04,'#e2b04a',0,-.35,.2,-.15,.024),...leg(.5,.16,.06,DARK)]},
    table:{w:.62,g:()=>[Y(.17,.17,.02,0,.24,0,OAK,0,0,0,0,26),Y(.018,.022,.23,0,.12,0,DARK),Y(.09,.1,.016,0,.008,0,DARK),...chair(-.2,.03,1.4),...chair(.2,-.03,-1.5),Y(.03,.022,.05,0,.275,0,'#ffffff',1),...Array.from({length:5},(_,k)=>[leafG(.08,.028),LEAF,0,at(0,.29,0,-.9,k*TAU/5,0)]),O(.02,.02,.37,.01,TERRA),O(.018,-.025,.36,.0,'#e2b04a')]},
    boxes:{w:.4,g:()=>[B(.2,.15,.17,-.04,.075,0,'#c79a68'),B(.03,.152,.172,-.04,.076,0,'#e8d4ad'),B(.14,.11,.13,-.02,.207,-.01,'#b9854f',0,0,.4),B(.11,.09,.1,.12,.045,.05,'#d7b07c',0,0,-.3)]},
    drawers:{w:.44,g:()=>[B(.34,.3,.17,0,.18,-.06,'#ffffff',1,0,0,0,.016),...[.1,.19,.275].flatMap(y=>[B(.29,.07,.012,0,y,.028,CREAM),O(.009,0,y,.04,BRASS)]),...move(leg(.28,.1,.04,DARK),0,0,-.06),B(.09,.11,.015,-.07,.385,-.06,BRASS,0,-.15),B(.07,.09,.016,-.07,.385,-.055,PAPER,0,-.15),L([[0,0],[.022,0],[.03,.03],[.014,.07],[.02,.085],[0,.085]],.08,.33,-.05,'#8fc0c4')]},
    globe:{w:.3,g:()=>[Y(.05,.06,.014,0,.007,0,DARK),Y(.01,.012,.22,0,.11,0,DARK),O(.075,0,.3,0,'#5d93a6'),O(.055,.025,.31,.03,LEAF2),[new THREE.TorusGeometry(.088,.007,6,22),BRASS,0,at(0,.3,0,0,.3,.4)]]},
    lampF:{w:.26,g:()=>[Y(.055,.06,.014,0,.007,0,DARK),Y(.008,.008,.44,0,.22,0,BRASS,0,0,0,0,8),Y(.045,.08,.1,0,.47,0,'#ffe2a8',2,0,0,0,18)]},
    stool:{w:.2,g:()=>[Y(.06,.06,.022,0,.15,0,'#ffffff',1),...leg(.08,.08,.145,DARK,.011)]},
    cat:{w:.36,g:()=>[Y(.13,.14,.03,0,.015,0,'#4d7a8c',0,0,0,0,24),Y(.105,.105,.02,0,.032,0,CREAM,0,0,0,0,24),O(.085,0,.075,0,'#d98f4a',0,[1.1,.62,.9]),O(.045,.075,.085,.045,'#d98f4a'),Y(0,.016,.03,.055,.125,.045,'#d98f4a',0,0,0,.2,6),Y(0,.016,.03,.1,.12,.045,'#d98f4a',0,0,0,-.3,6),[new THREE.TorusGeometry(.085,.017,7,18,Math.PI*1.1),'#f0dcc0',0,at(0,.05,.005,Math.PI/2,0,-.5)],O(.017,.08,.075,.085,'#f7ead6'),O(.005,.08,.082,.099,TERRA)]},
    // on the back wall
    frame1:{w:.36,wall:1,g:()=>[B(.22,.17,.018,0,.5,0,BRASS),B(.18,.13,.02,0,.5,.002,PAPER),B(.18,.05,.006,0,.46,.012,'#7c9a63'),O(.02,.04,.53,.01,TERRA,0,[1,1,.2])]},
    frame2:{w:.34,wall:1,g:()=>[B(.12,.16,.018,-.07,.5,0,DARK),B(.09,.13,.02,-.07,.5,.002,'#e2b04a'),B(.1,.1,.018,.075,.53,0,OAK),B(.07,.07,.02,.075,.53,.002,PAPER),O(.022,.075,.53,.01,'#4d7a8c',0,[1,1,.2]),B(.1,.07,.018,.075,.43,0,OAK),B(.075,.045,.02,.075,.43,.002,TERRA)]},
    clock:{w:.26,wall:1,g:()=>[Y(.075,.075,.02,0,.52,.004,DARK,0,Math.PI/2,0,0,24),Y(.062,.062,.024,0,.52,.004,PAPER,0,Math.PI/2,0,0,24),B(.006,.045,.004,0,.54,.018,INK,0,0,0,0,.002),B(.006,.033,.004,.012,.512,.018,INK,0,0,0,-1.2,.002)]},
    wshelf:{w:.52,wall:1,g:()=>[B(.4,.018,.09,0,.45,.04,OAK),B(.014,.05,.06,-.14,.42,.03,BRASS),B(.014,.05,.06,.14,.42,.03,BRASS),...books(.16,-.1,.46,.04,77),...pot(.11,.045,.55,.459),...Array.from({length:7},(_,k)=>[leafG(.09,.028),LEAF2,0,at(.11,.5,.045,.1+.25*(k%3),k*TAU/7,0)])]},
    torso:{g:()=>[L([[0,-.005],[.05,0],[.066,.02],[.068,.055],[.056,.11],[.04,.145],[.022,.158],[0,.16]],0,0,0,'#ffffff',1,20)]},
    head:{g:()=>[O(.072,0,.066,0,'#ffffff',1,[1,1.04,.96],16),O(.0135,0,.058,.071,'#ffffff',1,1,10),O(.0085,-.026,.077,.064,INK,0,[1,1.35,.6],8),O(.0085,.026,.077,.064,INK,0,[1,1.35,.6],8),O(.015,-.071,.063,0,'#ffffff',1,[.6,1,1],8),O(.015,.071,.063,0,'#ffffff',1,[.6,1,1],8),O(.013,-.041,.05,.056,'#e98b77',0,[1,.7,.35],8),O(.013,.041,.05,.056,'#e98b77',0,[1,.7,.35],8),[new THREE.TorusGeometry(.013,.0028,5,10,Math.PI*.8),'#8a3b30',0,at(0,.043,.066,.2,0,Math.PI*1.1)]]},
    headZ:{g:()=>[O(.072,0,.066,0,'#ffffff',1,[1,1.04,.96],16),O(.0135,0,.058,.071,'#ffffff',1,1,10),...[-.026,.026].map(x=>[new THREE.TorusGeometry(.011,.003,5,10,Math.PI),INK,0,at(x,.08,.064,0,x*8,Math.PI)]),O(.015,-.071,.063,0,'#ffffff',1,[.6,1,1],8),O(.015,.071,.063,0,'#ffffff',1,[.6,1,1],8),O(.013,-.041,.05,.056,'#e98b77',0,[1,.7,.35],8),O(.013,.041,.05,.056,'#e98b77',0,[1,.7,.35],8)]},
    hair0:{g:()=>[[new THREE.SphereGeometry(.084,20,10,0,TAU,0,1.42),'#ffffff',1,at(0,.068,-.006,-.35)],O(.034,.032,.128,.038,'#ffffff',1),O(.034,-.012,.137,.036,'#ffffff',1),O(.03,-.05,.12,.028,'#ffffff',1),O(.03,.055,.12,-.01,'#ffffff',1),O(.032,0,.14,-.03,'#ffffff',1)]},
    hair1:{g:()=>[[new THREE.SphereGeometry(.085,20,12,0,TAU,0,1.7),'#ffffff',1,at(0,.066,-.01,-.5)],O(.038,0,.155,-.03,'#ffffff',1),O(.03,-.062,.05,-.02,'#ffffff',1,[.7,1.5,1]),O(.03,.062,.05,-.02,'#ffffff',1,[.7,1.5,1])]},
    hair2:{g:()=>[[new THREE.SphereGeometry(.084,20,10,0,TAU,0,1.42),'#ffffff',1,at(0,.072,-.002,-.12)],[new THREE.TorusGeometry(.075,.014,8,22),'#ffffff',1,at(0,.082,0,Math.PI/2-.12)],O(.02,0,.157,-.01,CREAM)]},   // a knitted cap
    limb:{g:()=>[[new THREE.SphereGeometry(1,12,8),'#ffffff',1,at(0,0,0)]]},
    tool0:{g:()=>[Y(.004,.004,.1,0,.03,0,OAK,0,0,0,0,6),Y(.007,.004,.022,0,.088,0,TERRA,0,0,0,0,8)]},            // brush
    tool1:{g:()=>[B(.075,.1,.008,-.036,0,0,PAPER,0,0,.35),B(.075,.1,.008,.036,0,0,PAPER,0,0,-.35),B(.078,.104,.006,-.038,0,-.008,TERRA,0,0,.35),B(.078,.104,.006,.038,0,-.008,TERRA,0,0,-.35)]},  // open book
    tool2:{g:()=>[Y(.034,.038,.06,0,0,0,'#6fa3ad'),Y(.006,.01,.09,0,.012,.06,'#6fa3ad',0,1.0,0,0,8),Y(.016,.008,.012,0,.04,.1,'#6fa3ad',0,1.0,0,0,10),[new THREE.TorusGeometry(.03,.005,6,14),'#6fa3ad',0,at(0,.02,-.03,0,Math.PI/2)]]},   // watering can

    // bigger set pieces
    fire:{w:1.0,g:()=>[B(.8,.09,.3,0,.045,0,'#8f8578'),B(.17,.52,.24,-.3,.33,-.02,'#b9ad9b'),B(.17,.52,.24,.3,.33,-.02,'#b9ad9b'),B(.77,.16,.25,0,.55,-.02,'#b9ad9b'),B(.92,.05,.32,0,.655,0,CREAM),B(.45,.4,.03,0,.27,-.11,'#2a1c18'),...[-.09,0,.09].map((x,i)=>Y(.026,.026,.3,x*.3,.12+.03*(i%2),-.02+.03*i,DARK,0,0,0,Math.PI/2+.2*(i-1),8)),...[[-.09,.13],[0,.2],[.09,.15],[-.045,.17],[.05,.12]].map(([x,h],i)=>[new THREE.ConeGeometry(.045,h*1.3,8),i%2?'#ffd36a':'#ff9440',FLAME,at(x,.13+h*.6,-.01)]),L([[0,0],[.03,0],[.04,.04],[.02,.09],[.028,.11],[0,.11]],-.33,.68,.02,'#8fc0c4'),...pot(.33,.02,.55,.68),...bush(.33,.72,.02,7,.09,.03,.6),Y(.055,.055,.03,0,.735,.03,BRASS,0,Math.PI/2),Y(.045,.045,.034,0,.735,.03,PAPER,0,Math.PI/2)]},
    grand:{w:.34,g:()=>[B(.24,.12,.16,0,.06,0,DARK),B(.17,.55,.12,0,.38,0,DARK),B(.25,.24,.16,0,.76,0,DARK,0,0,0,0,.02),B(.27,.03,.18,0,.89,0,OAK),[new THREE.CylinderGeometry(.09,.09,.02,20),PAPER,0,at(0,.76,.082,Math.PI/2)],B(.007,.06,.004,0,.785,.095,INK,0,0,0,0,0),B(.007,.045,.004,.018,.755,.095,INK,0,0,0,-1.1,0),B(.11,.4,.01,0,.38,.062,'#4a2c1c'),Y(.005,.005,.24,0,.42,.07,BRASS,0,0,0,0,5),Y(.03,.03,.01,0,.29,.072,BRASS,0,Math.PI/2)]},
    canvas:{w:1.25,who:[-.44,.12,2.15,'paint'],g:()=>[...[-.36,.36].map(x=>Y(.02,.022,1.25,x*.72,.62,-.03,OAK,0,-.1,0,-x*.3,8)),Y(.02,.022,1.2,0,.58,-.2,OAK,0,.22,0,0,8),B(.95,.035,.08,0,.24,.04,OAK),...move([B(.92,.74,.03,0,0,0,PAPER),B(.86,.68,.012,0,0,.016,'#23466b',0,0,0,0,0),B(.86,.2,.012,0,-.24,.02,'#2f6a5a',0,0,0,0,0),Y(.13,.13,.012,.2,.14,.022,'#ffe6a8',0,Math.PI/2,0,0,22),[new THREE.CylinderGeometry(0,.19,.13,4),'#7a4636',0,at(-.16,.1,.03,0,Math.PI/4,0,[1,1,.1])],B(.24,.2,.012,-.16,-.06,.026,'#f2ead8',0,0,0,0,0),B(.05,.06,.012,-.21,-.05,.032,'#ffc860',LIT,0,0,0,0),B(.05,.06,.012,-.1,-.05,.032,'#ffc860',LIT,0,0,0,0),...[.05,.13,.33].map((x,i)=>[new THREE.ConeGeometry(.05,.2+.04*i,6),'#1f4a44',0,at(x,-.1,.03,0,0,0,[1,1,.15])])],0,.64,.05),B(.17,.24,.16,-.72,.12,.0,DARK),...['#e2b04a','#c4694a','#4d7a8c','#7c9a63'].map((c,i)=>Y(.022,.02,.05,-.77+(i%2)*.09,.265,-.03+(i>1?.08:0),c)),B(.24,.01,.18,.36,.006,.2,PAPER,0,0,.4),Y(.035,.03,.06,.33,.035,.18,STEEL),Y(.031,.031,.004,.33,.066,.18,'#e98b6a')]},
    arcade:{w:.5,g:()=>[...[-.15,.15].map(x=>B(.02,.74,.3,x,.37,0,INK)),B(.28,.7,.26,0,.35,-.01,'#ffffff',TINT),B(.27,.2,.02,0,.49,.115,'#4fd0c0',LIT,-.2,0,0,0),...[[-.07,.52,'#ffd36a'],[.02,.46,'#f7f3e8'],[.07,.53,'#ff7a5a']].map(([x,y,c])=>B(.03,.03,.01,x,y,.13,c,LIT,-.2,0,0,0)),B(.27,.03,.13,0,.36,.15,INK,0,.22),Y(.004,.004,.04,-.07,.39,.15,CREAM,0,0,0,0,5),O(.014,-.07,.415,.15,TERRA),...[.02,.055,.09].map((x,i)=>O(.012,x,.375,.15,['#e2b04a',SKY,'#7c9a63'][i])),B(.28,.09,.09,0,.69,.11,'#ffe0a0',LIT),B(.07,.09,.01,0,.2,.13,INK)]},
    tv:{w:1.3,who:[.0,.42,3.0,'game'],g:()=>[B(1.05,.16,.22,0,.08,-.1,DARK),B(.94,.56,.05,0,.5,-.12,INK),B(.88,.5,.01,0,.5,-.092,'#58b6d6',LIT,0,0,0,0),B(.88,.18,.01,0,.34,-.086,'#3b3f55',LIT,0,0,0,0),B(.88,.06,.012,0,.45,-.084,'#8fd07a',LIT,0,0,0,0),Y(.07,.07,.01,.26,.62,-.084,'#ffe08a',LIT,Math.PI/2),...[-.3,-.16,.08,.2].map((x,i)=>B(.09,.12+.05*(i%3),.012,x,.52+.02*(i%3),-.083,['#f4c7a0','#e9e2cf','#f0a0a8','#d9e8ee'][i],LIT,0,0,0,0)),B(.03,.05,.012,0,.29,-.082,'#fff2c4',LIT,0,0,0,0),B(.03,.05,.012,0,.37,-.082,'#fff2c4',LIT,0,0,0,0),B(.15,.06,.02,.0,.305,-.078,'#ff6a4a',LIT),O(.18,0,.075,.42,'#e2b04a',0,[1,.6,1],16),B(.2,.05,.12,-.36,.185,-.06,INK),B(.12,.035,.09,.3,.18,-.05,CREAM)]},
    bagpunch:{w:.4,g:()=>[Y(.006,.006,.4,0,1.2,0,INK,0,0,0,0,5),Y(.09,.095,.46,0,.78,0,TERRA,0,0,0,0,16),O(.09,0,1.0,0,TERRA,0,[1,.35,1]),O(.095,0,.56,0,TERRA,0,[1,.35,1]),Y(.097,.097,.05,0,.86,0,CREAM,0,0,0,0,16)]},
    weights:{w:.74,g:()=>[B(.62,.03,.16,0,.3,-.05,INK,0,.25),B(.62,.03,.16,0,.13,-.03,INK,0,.25),...[-.29,.29].map(x=>B(.03,.36,.2,x,.18,-.04,INK)),...[0,1].flatMap(j=>[-.19,0,.19].flatMap(x=>[Y(.045,.045,.045,x-.045,.35-j*.17,-.04+j*.02,j?SKY:TERRA,0,0,0,Math.PI/2,10),Y(.045,.045,.045,x+.045,.35-j*.17,-.04+j*.02,j?SKY:TERRA,0,0,0,Math.PI/2,10),Y(.012,.012,.08,x,.35-j*.17,-.04+j*.02,STEEL,0,0,0,Math.PI/2,6)]))]},
    liftbar:{w:.7,who:[0,0,0,'lift'],g:()=>[B(.5,.02,.3,0,.01,.02,'#4a5560')]},
    ball:{w:.34,g:()=>[O(.15,0,.15,0,'#e98b6a',0,1,18),R3(.15,.004,0,.15,0,'#d4744f',0,0,.4)]},
    board:{w:1.4,who:[-.42,.22,2.5,'write'],g:()=>[B(1.16,.62,.02,.08,.56,-.2,'#2f5548'),B(1.22,.03,.035,.08,.885,-.195,OAK),B(1.22,.03,.06,.08,.235,-.18,OAK),B(.03,.66,.035,-.52,.56,-.195,OAK),B(.03,.66,.035,.68,.56,-.195,OAK),...[[-.38,.78,.26],[-.38,.72,.18],[-.2,.36,.3],[.0,.3,.2]].map(([x,y,w])=>B(w,.01,.004,x+w/2,y,-.188,PAPER,0,0,0,.015,0)),R3(.1,.005,.3,.66,-.187,PAPER,0,0,0,0,TAU,22),B(.2,.008,.004,.3,.66,-.187,PAPER,0,0,0,.5,0),B(.24,.008,.004,.5,.44,-.187,PAPER,0,0,0,1.05,0),B(.24,.008,.004,.38,.44,-.187,PAPER,0,0,0,-1.05,0),B(.24,.008,.004,.44,.34,-.187,PAPER,0,0,0,0,0),B(.04,.018,.02,.2,.258,-.165,CREAM),B(.2,.3,.15,.62,.15,.1,DARK),...books(.16,.62,.302,.1,31),O(.03,.68,.45,.1,TERRA)]},
    gramo:{w:.42,g:()=>[B(.28,.3,.24,0,.15,-.02,DARK),B(.24,.07,.21,0,.335,-.02,OAK),Y(.09,.09,.012,0,.377,-.02,INK,0,0,0,0,20),Y(.025,.025,.014,0,.378,-.02,TERRA),[(()=>new THREE.CylinderGeometry(.15,.018,.24,16,1,true))(),BRASS,0,at(.03,.56,.03,.95,.35,0)],Y(.012,.012,.16,.0,.44,-.07,BRASS,0,-.2)]},
    guitar:{w:.26,g:()=>{const m=at(0,.32,-.1,-.16,0,.06),f=l=>l.map(([g,c,k,q])=>[g,c,k,m.clone().multiply(q)]);return f([Y(.085,.085,.04,0,-.12,0,'#c98a4a',0,Math.PI/2,0,0,18),Y(.062,.062,.04,0,-.01,0,'#c98a4a',0,Math.PI/2,0,0,18),Y(.026,.026,.044,0,-.05,0,INK,0,Math.PI/2),B(.026,.34,.02,0,.18,.012,DARK),B(.045,.07,.018,0,.37,.01,DARK)])}},
    bigplant:{w:.5,g:()=>[...pot(0,0,1.9,0,CREAM),Y(.012,.018,.2,0,.24,0,DARK,0,0,0,0,6),...bush(0,.2,0,9,.3,.1,.75),...bush(0,.32,0,8,.27,.09,1.0),...bush(0,.42,0,5,.22,.08,1.3)]},
    hangplant:{w:.36,g:()=>[Y(.003,.003,.3,0,-.15,0,INK,0,0,0,0,4),...pot(0,0,1.0,-.38,CREAM),...bush(0,-.3,0,9,.16,.05,-.1),...bush(0,-.32,0,8,.2,.045,-.6)]},
    stove:{w:1.15,who:[-.1,.22,2.95,'stir'],g:()=>[B(.42,.32,.3,-.1,.16,-.08,'#ffffff',TINT,0,0,0,.02),B(.3,.16,.012,-.1,.15,.075,INK),B(.25,.11,.008,-.1,.15,.081,'#ff9a4a',LIT),B(.44,.02,.32,-.1,.33,-.08,INK),L([[0,0],[.07,0],[.08,.02],[.08,.1],[.085,.105],[.075,.11],[0,.1]],-.19,.34,-.08,'#c96a4a'),L([[0,0],[.045,.005],[.05,.03],[.03,.06],[.012,.068],[0,.075]],.02,.34,-.08,STEEL),B(.4,.16,.24,-.1,1.03,-.1,BRASS,0,0,0,0,.03),B(.18,.5,.16,-.1,1.35,-.13,BRASS),B(.44,.32,.28,.36,.16,-.08,CREAM,0,0,0,0,.015),B(.47,.022,.32,.36,.33,-.07,OAK),...[.25,.46].map(x=>B(.18,.24,.01,x,.16,.065,'#efe0c2')),...[.31,.4].map(x=>O(.01,x,.17,.075,BRASS)),L([[0,0],[.05,0],[.075,.04],[.07,.045],[0,.02]],.44,.341,-.06,SKY),...[[.42,.385],[.47,.385],[.445,.41]].map(([x,y],i)=>O(.026,x,y,-.06,[TERRA,'#e2b04a','#7c9a63'][i])),B(.13,.05,.09,.27,.365,-.03,'#d9a35c',0,0,.3,0,.025),B(.12,.32,.02,-.5,.16,.0,DARK)]},
    pans:{w:.7,g:()=>[B(.6,.02,.02,0,.0,0,INK),...[-.22,-.07,.08,.22].flatMap((x,i)=>[Y(.004,.004,.12,x,-.06,0,INK,0,0,0,0,4),Y(.05+.012*(i%2),.045,.025,x,-.18-.015*(i%2),.0,[TERRA,STEEL,BRASS,INK][i],0,Math.PI/2-.15,0,0,14)])]},
    jars:{w:.7,g:()=>[B(.62,.02,.12,0,0,0,OAK),...[-.24,-.14,-.04,.07,.17,.25].flatMap((x,i)=>[Y(.036,.036,.08,x,.05,0,['#e2b04a','#c4694a','#7c9a63',CREAM,'#a2596b',SKY][i]),Y(.028,.028,.018,x,.1,0,DARK)])]},
    tub:{w:1.05,who:[-.12,-.02,.35,'bath'],g:()=>[...[-.28,.28].flatMap(x=>[-.1,.1].map(z=>O(.03,x,.03,z,BRASS))),[(()=>{const g=new THREE.LatheGeometry([[.0,0],[.13,.005],[.17,.06],[.19,.17],[.205,.2],[.215,.205],[.205,.215],[.19,.205]].map(([a,b])=>new THREE.Vector2(a,b)),22);return g})(),'#fbf7ee',0,at(0,.05,0,0,0,0,[2.0,1,.95])],O(.18,0,.235,0,'#e9f5f5',0,[2.0,.18,.93],16),...[[-.3,.05],[-.2,-.09],[-.05,.11],[.06,.06],[.16,-.07],[.24,.05],[.3,-.02],[.02,-.11],[.12,.11],[-.32,-.05]].map(([x,z],i)=>O(.045+.012*(i%3),x,.262,z,'#ffffff',0,1,9)),O(.03,.2,.3,.08,'#ffcf3f'),O(.02,.2,.335,.095,'#ffcf3f'),Y(0,.01,.02,.2,.335,.12,'#f08a3c',0,Math.PI/2,0,0,6),Y(.012,.012,.32,.45,.35,-.05,BRASS),R3(.05,.012,.4,.51,-.05,BRASS,0,0,0,0,Math.PI)]},
    towel:{w:.3,wall:1,g:()=>[B(.24,.014,.014,0,.55,.05,BRASS),B(.18,.26,.02,0,.43,.05,'#ffffff',TINT),B(.182,.03,.022,0,.35,.051,CREAM)]},
    canopy:{w:1.12,who:[0,0,0,'sleep'],g:()=>[...DEF.bed.g(),...[-.42,.42].flatMap(x=>[-.18,.18].map(z=>B(.03,.82,.03,x,.41,z,DARK))),B(.92,.05,.44,0,.84,0,'#ffffff',TINT),...Array.from({length:9},(_,i)=>B(.1,.08,.012,-.4+i*.1,.79,.215,'#ffffff',TINT,0,0,0,.03)),...[-.39,.39].map(x=>B(.08,.66,.05,x,.48,.19,'#ffffff',TINT,0,0,0,.025))]},
    scope:{w:.8,who:[-.24,.1,1.4,'look'],g:()=>[...[0,2.1,4.2].map(a=>Y(.012,.014,.5,.12+Math.cos(a)*.1,.24,Math.sin(a)*.1,OAK,0,Math.sin(a)*.4,0,-Math.cos(a)*.4,7)),O(.03,.12,.48,0,BRASS),Y(.055,.045,.42,.18,.55,0,BRASS,0,0,0,-1.0,16),Y(.06,.06,.04,.345,.655,0,DARK,0,0,0,-1.0,16),Y(.03,.03,.12,-.04,.41,0,DARK,0,0,0,-1.0,12)]},
    robot:{w:.4,g:()=>[B(.2,.2,.14,0,.24,0,SKY,0,0,0,0,.02),B(.16,.13,.13,0,.42,0,SKY,0,0,0,0,.02),...[-.04,.04].map(x=>O(.022,x,.43,.066,'#ffe08a',LIT)),B(.08,.01,.01,0,.385,.068,INK,0,0,0,0,0),Y(.005,.005,.07,0,.52,0,INK,0,0,0,0,5),O(.015,0,.56,0,TERRA,LIT),...[-.055,.055].map(x=>B(.05,.14,.07,x,.07,0,STEEL)),...[-.13,.13].map(x=>B(.04,.17,.05,x,.24,0,STEEL,0,0,0,x*1.5)),O(.02,-.04,.27,.072,TERRA),O(.02,.02,.27,.072,'#e2b04a')]},
    toolwall:{w:.95,wall:1,g:()=>[B(.84,.5,.02,0,.76,.01,'#c79a68'),...[[-.32,.86,TERRA],[-.2,.84,STEEL],[-.08,.86,'#e2b04a'],[.06,.84,SKY]].flatMap(([x,y,c])=>[B(.022,.16,.02,x,y-.04,.035,OAK),B(.08,.045,.03,x,y+.04,.035,c)]),R3(.06,.018,.26,.84,.035,BRASS,0,0,0,0,TAU,14),R3(.035,.014,.34,.72,.035,STEEL,0,0,0,0,TAU,12),B(.3,.05,.01,-.2,.6,.03,STEEL,0,0,0,.06),B(.06,.07,.02,-.38,.6,.035,OAK),B(.2,.02,.07,.2,.58,.045,OAK),...books(.16,.2,.59,.045,5)]},
    rocket:{w:.4,g:()=>[Y(.004,.004,.3,0,.32,0,INK,0,0,0,0,4),...[new THREE.LatheGeometry([[0,-.2],[.05,-.2],[.075,-.05],[.06,.08],[0,.2]].map(([a,b])=>new THREE.Vector2(a,b)),14)].map(g=>[g,PAPER,0,at(0,0,0,0,0,-.5)]),...[0,2.1,4.2].map(a=>[cbox(.02,.12,.1,.006),TERRA,0,at(0,0,0,0,0,-.5).multiply(at(Math.cos(a)*.06,-.17,Math.sin(a)*.06,0,-a))]),O(.025,.02,.035,.062,SKY,LIT)]},
    film:{w:.75,who:[-.16,.08,1.25,'film'],g:()=>[...[0,2.1,4.2].map(a=>Y(.01,.012,.36,.12+Math.cos(a)*.08,.17,Math.sin(a)*.08,INK,0,Math.sin(a)*.45,0,-Math.cos(a)*.45,6)),B(.22,.14,.1,.13,.4,0,INK),Y(.035,.04,.09,.28,.4,0,STEEL,0,0,0,Math.PI/2),...[.08,.19].map(x=>Y(.055,.055,.02,x,.52,0,DARK,0,Math.PI/2,0,0,16)),O(.01,.03,.43,.052,'#ff6a4a',LIT)]},
    softbox:{w:.36,g:()=>[...[0,2.1,4.2].map(a=>Y(.008,.008,.24,Math.cos(a)*.07,.1,Math.sin(a)*.07,INK,0,Math.sin(a)*.6,0,-Math.cos(a)*.6,5)),Y(.009,.009,.7,0,.5,0,INK,0,0,0,0,6),B(.26,.3,.06,-.01,.88,.02,INK,0,.2,-.5),B(.23,.27,.01,-.025,.88,.052,'#fff3d4',LIT,.2,-.5,0,0)]},
    backdrop:{w:.8,wall:1,g:()=>[B(.72,.03,.03,0,1.0,.06,INK),B(.66,.98,.012,0,.5,.05,CREAM,0,0,0,0,0),[new THREE.CylinderGeometry(.2,.2,.014,24),'#e98b6a',0,at(0,.6,.058,Math.PI/2)]]},
    globe2:{w:.5,g:()=>[...leg(.24,.24,.22,DARK,.02),R3(.19,.014,0,.3,0,OAK,0,Math.PI/2),O(.16,0,.34,0,'#5d93a6',0,1,18),O(.12,.06,.38,.07,LEAF2),O(.09,-.08,.28,.09,'#c9a86a'),R3(.18,.008,0,.34,0,BRASS,0,0,.3,.35)]},
    lampBig:{w:.3,g:()=>[Y(.08,.09,.02,0,.01,0,DARK),Y(.01,.01,.72,0,.37,0,BRASS,0,0,0,0,7),Y(.07,.13,.15,0,.78,0,'#ffe2a8',LIT,0,0,0,18)]},
    arm:{w:.5,g:()=>[...move([B(.3,.12,.27,0,.12,0,'#ffffff',TINT,0,0,0,.035),B(.3,.34,.085,0,.29,-.12,'#ffffff',TINT,-.12,0,0,.04),B(.07,.19,.27,-.15,.18,.01,'#ffffff',TINT,0,0,0,.032),B(.07,.19,.27,.15,.18,.01,'#ffffff',TINT,0,0,0,.032),...leg(.24,.2,.06,DARK),B(.13,.11,.05,0,.235,-.03,CREAM,0,-.35,0,.2,.024)],0,0,0,.35)]},
    // things small enough for a little box under the roof
    c0:{w:.24,g:()=>books(.2,0,0,0,71,.004)},
    c1:{w:.24,g:()=>[...pot(0,0,1),...bush(0,.08,0,7,.12,.04,.7)]},
    c2:{w:.24,g:()=>[Y(.03,.04,.012,0,.006,0,DARK),Y(.006,.006,.12,0,.07,0,BRASS,0,0,0,0,5),Y(.03,.06,.07,0,.15,0,'#ffe2a8',LIT)]},
    c3:{w:.26,g:()=>[O(.075,0,.05,0,'#d98f4a',0,[1.15,.68,.9]),O(.042,.07,.07,.03,'#d98f4a'),Y(0,.014,.026,.05,.108,.03,'#d98f4a',0,0,0,.2,5),Y(0,.014,.026,.092,.103,.03,'#d98f4a',0,0,0,-.3,5),R3(.075,.015,0,.03,.005,'#f0dcc0',0,Math.PI/2,0,-.5,Math.PI*1.1,12)]},
    c4:{w:.24,g:()=>[L([[0,0],[.05,.004],[.066,.045],[.045,.09],[.016,.1],[0,.112]],0,0,0,SKY),Y(.008,.014,.07,.075,.06,0,SKY,0,0,0,-.9,6),R3(.03,.008,-.07,.055,0,SKY,0,0,0,1.5,Math.PI)]},
    c5:{w:.24,g:()=>[O(.055,0,.02,0,TERRA,0,[1.5,.5,.8]),Y(.004,.004,.15,0,.1,0,OAK,0,0,0,0,4),[new THREE.ConeGeometry(.055,.13,3),PAPER,0,at(.02,.11,0,0,.3,0,[1,1,.2])]]},
    c6:{w:.22,g:()=>[Y(.035,.04,.012,0,.006,0,DARK),O(.05,0,.075,0,'#5d93a6'),O(.036,.018,.085,.022,LEAF2),R3(.06,.005,0,.075,0,BRASS,0,0,.3,.4)]},
    c7:{w:.24,g:()=>[B(.075,.075,.075,-.045,.038,0,'#c4694a',0,0,.2),B(.075,.075,.075,.045,.038,0,'#e2b04a',0,0,-.2),B(.075,.075,.075,0,.114,0,SKY,0,0,.4)]},
    c8:{w:.22,g:()=>[Y(.045,.05,.03,0,.015,0,DARK),O(.055,0,.075,0,'#cfe6ea'),[new THREE.ConeGeometry(.02,.06,6),LEAF,0,at(0,.07,.035)]]},
    c9:{w:.24,g:()=>[O(.055,0,.055,0,'#a2596b'),...[0,.6,1.2].map(a=>R3(.056,.005,0,.055,0,'#c07a8c',0,a,a*1.7)),Y(.004,.004,.17,.02,.1,.03,OAK,0,.3,0,-.6,4)]},
    c10:{w:.22,g:()=>[L([[0,0],[.03,0],[.04,.035],[.018,.075],[.024,.09],[0,.09]],0,0,0,'#c4694a'),...[-.02,0,.02].flatMap((x,i)=>[Y(.003,.003,.08,x,.12,0,LEAF,0,0,0,-x*8,4),O(.02,x*2,.165+.01*(i%2),0,['#e98b6a','#e2b04a','#f58fb0'][i])])]},
    c11:{w:.22,g:()=>[B(.13,.15,.014,0,.08,0,BRASS,0,-.15),B(.1,.12,.015,0,.08,.002,PAPER,0,-.15),O(.024,0,.09,.012,TERRA,0,[1,1,.2]),B(.08,.02,.004,0,.05,.012,LEAF,0,-.15,0,0,0)]},
  };

  // ---------- one mesh for everything that stands still ----------
  const newBuf=()=>({p:new Float32Array(3*2048),n:new Int8Array(4*2048),c:new Uint8Array(4*2048),r:new Uint16Array(2048),i:new Uint32Array(3*4096),nv:0,ni:0});
  const need=(b,nv,ni)=>{const g=(k,s,n)=>{if(b[k].length<n*s){const o=b[k];b[k]=new o.constructor(Math.max(n*s,o.length*2));b[k].set(o)}};g('p',3,b.nv+nv);g('n',4,b.nv+nv);g('c',4,b.nv+nv);g('r',1,b.nv+nv);g('i',1,b.ni+ni)};
  const hex=new Map(),rgb=c=>{if(typeof c!=='string')return c;let a=hex.get(c);if(!a){const n=parseInt(c.slice(1),16);hex.set(c,a=[(n>>16)/255,(n>>8&255)/255,(n&255)/255])}return a};
  const NM=new THREE.Matrix3(),IDM=new THREE.Matrix4();
  // Copies one part list, moved by m, into a buffer. The tint colours the parts marked TINT.
  const bake=(b,parts,m,room,tint)=>{const t=rgb(tint||'#ffffff'),W=new THREE.Matrix4();
    for(const [g,c,k,q] of parts){const p=g.attributes.position.array,n=g.attributes.normal.array,nv=g.attributes.position.count,ix=g.index?g.index.array:null,ni=ix?ix.length:nv;need(b,nv,ni);
      W.multiplyMatrices(m||IDM,q||IDM);const e=W.elements;NM.getNormalMatrix(W);const f=NM.elements,cc=rgb(c),kt=k===TINT||k===CUB,cr=cc[0]*(kt?t[0]:1)*255,cg=cc[1]*(kt?t[1]:1)*255,cb=cc[2]*(kt?t[2]:1)*255,o=b.nv;
      for(let i=0;i<nv;i++){const x=p[i*3],y=p[i*3+1],z=p[i*3+2],a=n[i*3],d=n[i*3+1],h=n[i*3+2],j=o+i;b.p[j*3]=e[0]*x+e[4]*y+e[8]*z+e[12];b.p[j*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];b.p[j*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14];
        const u=f[0]*a+f[3]*d+f[6]*h,v=f[1]*a+f[4]*d+f[7]*h,w=f[2]*a+f[5]*d+f[8]*h,l=127/(Math.hypot(u,v,w)||1);b.n[j*4]=u*l;b.n[j*4+1]=v*l;b.n[j*4+2]=w*l;b.c[j*4]=cr;b.c[j*4+1]=cg;b.c[j*4+2]=cb;b.c[j*4+3]=k;b.r[j]=room}
      const flip=W.determinant()<0;for(let i=0;i<ni;i+=3){const a=ix?ix[i]:i,d=ix?ix[i+1]:i+1,h=ix?ix[i+2]:i+2;b.i[b.ni++]=o+a;b.i[b.ni++]=o+(flip?h:d);b.i[b.ni++]=o+(flip?d:h)}b.nv+=nv}};
  const stock=new Map(),kit=name=>{let k=stock.get(name);if(!k){const l=DEF[name].g();k=l;stock.set(name,k)}return k};
  const vert=(b,x,y,z,a,d,h,c,k,room)=>{const j=b.nv++;b.p[j*3]=x;b.p[j*3+1]=y;b.p[j*3+2]=z;b.n[j*4]=a*127;b.n[j*4+1]=d*127;b.n[j*4+2]=h*127;b.c[j*4]=c[0]*255;b.c[j*4+1]=c[1]*255;b.c[j*4+2]=c[2]*255;b.c[j*4+3]=k;b.r[j]=room;return j};
  // A flat sheet made of small pieces, so that it can follow the crooked walls.
  const sheet=(b,room,o,u,v,n,c,k,step=.4)=>{c=rgb(c);const lu=Math.hypot(...u),lv=Math.hypot(...v),nu=Math.max(1,Math.ceil(lu/step)),nv=Math.max(1,Math.ceil(lv/step)),s=b.nv;need(b,(nu+1)*(nv+1),nu*nv*6);
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)vert(b,o[0]+u[0]*i/nu+v[0]*j/nv,o[1]+u[1]*i/nu+v[1]*j/nv,o[2]+u[2]*i/nu+v[2]*j/nv,...n,c,k,room);
    const f=(u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2]>0;
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=s+j*(nu+1)+i,d=a+1,h=a+nu+1,g=h+1;for(const t of f?[a,d,g,a,g,h]:[a,g,d,a,h,g])b.i[b.ni++]=t}};
  // A long beam with rounded edges, along x or y, also in small pieces.
  const beam=(b,room,x0,x1,y0,y1,z0,z1,c,k=0,bev=.014)=>{c=rgb(c);const ax=x1-x0>y1-y0?0:1,len=ax?y1-y0:x1-x0,n=Math.max(1,Math.ceil(len/.4)),[a0,a1]=ax?[x0,x1]:[y0,y1],t=Math.min(bev,(a1-a0)*.4,(z1-z0)*.4);if(len<=0||a1<=a0)return;
    const ring=[[a0,z0+t,-1,0],[a0,z1-t,-1,0],[a0+t,z1,0,1],[a1-t,z1,0,1],[a1,z1-t,1,0],[a1,z0+t,1,0],[a1-t,z0,0,-1],[a0+t,z0,0,-1]];need(b,8*(n+3),n*48+36);const s=b.nv,put=(l,q,cap)=>ax?vert(b,q[0],l,q[1],cap?0:q[2],cap||0,cap?0:q[3],c,k,room):vert(b,l,q[0],q[1],cap||0,cap?0:q[2],cap?0:q[3],c,k,room);
    const L0=ax?y0:x0;for(let j=0;j<=n;j++)for(const q of ring)put(L0+len*j/n,q);
    for(let j=0;j<n;j++)for(let i=0;i<8;i++){const a=s+j*8+i,d=s+j*8+(i+1)%8,h=a+8,g=d+8;for(const v of ax?[a,g,d,a,h,g].reverse():[a,g,d,a,h,g])b.i[b.ni++]=v}
    for(const e of [0,1]){const o=b.nv;for(const q of ring)put(e?L0+len:L0,q,e?1:-1);for(let i=1;i<7;i++)for(const v of (e===1)===(ax===0)?[o,o+i+1,o+i]:[o,o+i,o+i+1])b.i[b.ni++]=v}};
  const toMesh=(b,g)=>{g=g||new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(b.p.slice(0,b.nv*3),3));g.setAttribute('normal',new THREE.BufferAttribute(b.n.slice(0,b.nv*4),4,true));g.setAttribute('aC',new THREE.BufferAttribute(b.c.slice(0,b.nv*4),4,true));g.setAttribute('aR',new THREE.BufferAttribute(b.r.slice(0,b.nv),1));g.setIndex(new THREE.BufferAttribute(b.i.slice(0,b.ni),1));return g};

  // ---------- light ----------
  // Each room is a column in a small table the shader reads: where it sits, how far it has moved, its lamps. Moving a room or
  // turning up its lamp is a few numbers, never new geometry.
  const RN=340,ROWS=5,RT=new Float32Array(RN*ROWS*4),rtex=keep(new THREE.DataTexture(RT,RN,ROWS,THREE.RGBAFormat,THREE.FloatType));rtex.minFilter=rtex.magFilter=THREE.NearestFilter;
  const uni={uNear:{value:new THREE.Vector2(1,0)},uR:{value:rtex},uT:{value:0},uW:{value:new THREE.Vector4(0,1,0,0)},uV:{value:new THREE.Vector4(0,1,0,0)},uSpill:{value:new THREE.Vector4(0,1,0,0)},uSign:{value:null}};
  const MOVE=`
    uniform sampler2D uR;uniform float uT;uniform vec4 uW,uV;
    vec4 R(float r,float j){return texture2D(uR,vec2((r+.5)/${RN}.,(j+.5)/${ROWS}.));}
    // The house leans and sags. Sliding rows and columns keeps every area exactly as it was.
    vec3 wonk(vec3 p){p.x+=uW.x*(sin(p.y*uW.y+uW.z)-sin(uW.z))+uW.w*p.y;p.y+=uV.x*sin(p.x*uV.y+uV.z);return p;}
    vec3 place(vec3 p,float r){if(r<.5)return p;vec4 a=R(r,0.),d=R(r,3.);p.xy=(p.xy-a.xy)*a.z+a.xy+d.xy;p.z=p.z*a.z+d.z;return wonk(p);}`;
  const VS=`attribute vec4 aC;attribute float aR;
    #ifdef USE_INSTANCING
    attribute vec3 aTint;
    #endif
    ${MOVE}
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 vL,vN,vP,vV;varying vec4 vC,vA,vB,vD,vE;varying float vK;
    void main(){vec3 p=position,n=normal;vC=aC;vK=floor(aC.a*255.+.5);
      #ifdef USE_INSTANCING
      p=(instanceMatrix*vec4(p,1.)).xyz;n=normalize(mat3(instanceMatrix)*n);if(vK==1.)vC.rgb*=aTint;
      #endif
      vA=R(aR,0.);vB=R(aR,1.);vC.a=aR;vD=R(aR,3.);vE=R(aR,4.);vL=p;
      if(vK==3.){float s=uT*1.1+p.x*1.7+p.z*2.3;p+=vec3(sin(s),.4*sin(s*1.3),cos(s*.8))*.012*smoothstep(0.,.5,p.y);}
      if(vK==4.){p.x+=sin(uT*7.+p.y*26.+p.x*31.)*.012;p.y+=sin(uT*9.+p.x*60.)*.014*step(.2,normal.y+.4);}
      p=place(p,aR);vP=p;vN=n;vec4 worldPosition=vec4(p,1.);vec3 transformedNormal=(viewMatrix*vec4(n,0.)).xyz;
      #include <shadowmap_vertex>
      vec4 mv=viewMatrix*worldPosition;vV=cameraPosition-p;gl_Position=projectionMatrix*mv;}`;
  const FS=`precision highp float;uniform float uT;uniform vec4 uSpill;
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    varying vec3 vL,vN,vP,vV;varying vec4 vC,vA,vB,vD,vE;varying float vK;
    float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
    float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h1(i),h1(i+e.yxx),f.x),mix(h1(i+e.xyx),h1(i+e.yyx),f.x),f.y),mix(mix(h1(i+e.xxy),h1(i+e.yxy),f.x),mix(h1(i+e.xyy),h1(i+e.yyy),f.x),f.y),f.z);}
    float dip(float d,float w){return 1.-.5*exp(-max(d,0.)/w);}
    vec3 paper(vec3 c,vec2 u,float id){vec3 li=mix(c*1.25,vec3(1.,.93,.80),.30),da=c*.66;
      if(id<.5){return mix(c,li,.8*smoothstep(.012,-.012,abs(fract(u.x/.2)-.5)*.2-.05));}
      if(id<1.5){vec2 g=u/.17;g.x+=.5*mod(floor(g.y),2.);return mix(c,li,smoothstep(.2,.15,length(fract(g)-.5)));}
      if(id<2.5){vec2 g=u/.26;g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float a=atan(f.y,f.x),l=length(f);c=mix(c,li,smoothstep(.02,-.02,l-.17-.13*abs(cos(a*2.5))));return mix(c,da,smoothstep(.1,.07,l));}
      if(id<3.5){vec2 f=abs(fract(u/.22)-.5);return mix(mix(c,li,.4*smoothstep(.24,.26,f.x)),li,.4*smoothstep(.24,.26,f.y));}
      if(id<4.5){float z=abs(fract(u.x/.2)-.5)*.2;return mix(c,li,.75*smoothstep(.008,-.008,abs(fract((u.y+z)/.17)-.5)*.17-.026));}
      if(id<5.5){vec2 g=vec2(u.x+u.y*.8,u.x-u.y*.8)/.24,f=fract(g)-.5;c=mix(c,da,.55*mod(floor(g.x)+floor(g.y),2.));return mix(c,li,smoothstep(.1,.07,min(length(fract(g)),min(length(fract(g)-1.),min(length(fract(g)-vec2(1,0)),length(fract(g)-vec2(0,1)))))));}
      vec2 f=abs(fract(u/vec2(.24,.12)+vec2(.5*mod(floor(u.y/.12),2.),0.))-.5);return mix(c,li,.55*max(smoothstep(.47,.49,f.x),smoothstep(.44,.48,f.y)));}
    void main(){vec3 n=normalize(vN),c=vC.rgb*vC.rgb*(.3+.7*vC.rgb),q=vL-vec3(vB.xy,0.);float k=floor(vK+.5),in1=step(.001,vB.z),on=vA.w,occ=1.,D=vE.w;if(!gl_FrontFacing&&k==3.)n=-n;
      if(k>9.5&&k<13.5){float l=min(q.x,vB.z-q.x),bk=D+q.z;float wd=min(.16,vB.w*.12);
        if(k<11.5){vec2 u=k<10.5?q.xy:vec2(q.z,q.y);c=paper(c,u,vE.z);
          // painted boards along the foot of the wall, a rail, and a strip at the top
          float wh=min(.27,vB.w*.3);vec3 bd=vec3(.80,.70,.54);bd*=1.-.28*smoothstep(.006,0.,abs(fract(u.x/.11)-.5)*.11)*step(q.y,wh-.035)*step(.05,q.y);bd*=1.-.3*smoothstep(.007,0.,abs(q.y-wh+.035));c=mix(c,bd,smoothstep(wh+.004,wh-.004,q.y));
          c=mix(c,vec3(.80,.72,.58),smoothstep(vB.w-.05,vB.w-.046,q.y));
          occ=dip(q.y,wd)*dip(vB.w-q.y,wd)*(k<10.5?dip(l,wd):dip(bk,wd));}
        else if(k<12.5){float row=floor(q.z/.13),j=(q.x+row*.53)/.9;c=mix(vec3(.34,.165,.075),vec3(.50,.27,.125),h1(vec3(row,floor(j),2.)));c*=.84+.3*vn(vec3(q.x*3.,1.,q.z*60.));c*=1.-.45*smoothstep(.93,1.,abs(fract(q.z/.13)*2.-1.))-.35*smoothstep(.01,0.,fract(j));
          if(vD.w>.5){vec2 g=floor(vec2(q.x,q.z)/.19);c=mix(vec3(.80,.72,.60),vD.w>1.5?vec3(.10,.10,.12):vec3(.25,.33,.36),mod(g.x+g.y,2.));}occ=dip(l,wd)*dip(bk,wd);}
        else{c=vec3(.72,.62,.48)*(1.-.25*step(.8,fract(q.x/.5)));occ=dip(l,wd)*dip(bk,wd);}}
      else if(k==6.){float g=vn(vec3(vL.x*2.2,vL.y*40.,vL.z*40.));c*=.84+.26*g;}
      else if(k==7.){float m=vn(vec3(vL.x*1.3,1.,vL.z*2.1)),g=vn(vec3(vL.x*14.,2.,vL.z*22.));c*=.72+.34*m+.22*g;}
      else if(k==14.){vec2 g=vL.xy/vec2(.21,.145);g.x+=.5*mod(floor(g.y),2.);vec2 f=vec2(fract(g.x)-.5,fract(g.y));float e=f.y-(.5-sqrt(max(0.,.25-f.x*f.x))),t=h1(vec3(floor(g),1.));float up=step(0.,e);if(up<.5)t=h1(vec3(floor(g.x+.5),floor(g.y)-1.,1.));c*=(.78+.42*t)*mix(.62,1.,smoothstep(0.,.10,abs(e)))*(up>.5?1.:.86)*(.9+.2*f.y);}
      else if(k==15.){float f=fract(vL.y/.14);c*=(.9+.12*h1(vec3(floor(vL.y/.14),1.,3.)))*(1.-.45*smoothstep(.12,0.,f))*(.95+.1*vn(vec3(vL.z*6.,vL.y*50.,vL.x*6.)));}
      else if(k==16.){float w=min(vB.z,vB.w)*.22;occ=dip(min(q.x,vB.z-q.x),w)*dip(min(q.y,vB.w-q.y),w);if(n.y>.5)c=mix(c,vec3(.45,.27,.14),.7);}
      vec3 V=normalize(vV);
      // thumb marks
      float bm=vn(vL*30.),px=length(fwidth(vL))*30.,ba=smoothstep(.9,.2,px);if(k<9.5&&k!=2.&&k!=5.&&ba>.01){vec3 dx=dFdx(vP),dy=dFdy(vP);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 gr=sign(det)*(dFdx(bm)*r1+dFdy(bm)*r2);n=normalize(abs(det)*n-.010*ba*gr);c*=1.+.1*(bm-.5)*ba;}
      float sh=1.;
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      DirectionalLightShadow ds=directionalLightShadows[0];sh=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);
      #endif
      vec3 kd=normalize(vec3(-.52,.62,.60));float kl=max(0.,dot(n,kd))*sh;
      vec3 light;float glow=1.+.6*vD.w*0.;
      if(in1>.5){
        // the lamps of this room
        float N=max(1.,vE.x),s=vB.z/N,i0=floor(q.x/s),sum=0.,sp=0.,rg=vB.w*.85+.5;vec3 P=vec3(q.xy,vL.z);
        for(int j=-1;j<=1;j++){float i=i0+float(j);if(i<-.1||i>N-.9)continue;vec3 l=vec3((i+.5)*s,vE.y,-.42*D)-P;float d2=dot(l,l),il=inversesqrt(d2+.002),nl=dot(n,l)*il;float at=1./(.22+d2*3.4/(rg*rg));sum+=max(0.,nl*.78+.22)*at;sp+=pow(max(0.,dot(n,normalize(l*il+V))),36.)*at;}
        float hv=vA.w;vec3 warm=vec3(1.,.77,.50);
        light=mix(vec3(.035,.055,.10),vec3(.20,.185,.20)+vB.z*0.,min(1.,on))*occ+warm*sum*.40*on*occ+vec3(.42,.52,.72)*kl*.62*mix(.35,1.,on)*(.35+.65*occ);
        vec3 paint=c;c=c*light+warm*sp*.035*on*step(k,9.5);
        if(k==16.)c+=paint*vec3(1.,.74,.44)*.66*on*occ;if(k==2.)c=vC.rgb*vC.rgb*(.10+1.25*on);if(k==4.)c=vC.rgb*vC.rgb*(.05+1.5*on);
      }else{
        float up=.5+.5*n.y;light=mix(vec3(.13,.16,.23),vec3(.27,.36,.52),up)+vec3(.62,.70,.88)*kl*.95+vec3(1.,.80,.58)*max(0.,dot(n,normalize(vec3(-.75,.35,-.5))))*.55;
        // light from the open rooms falls out on the grass
        float wx=smoothstep(uSpill.x-.9,uSpill.x+.6,vP.x)*smoothstep(uSpill.y+.9,uSpill.y-.6,vP.x),z=vP.z;float sl=wx*exp(-max(0.,z-.1)*.62)*step(-.02,z)*(.35+.65*max(0.,dot(n,normalize(vec3(0.,.35,-1.)))));
        light+=vec3(1.,.62,.28)*sl*uSpill.z*2.6;c*=light;if(k==7.||k==3.)c+=vec3(.26,.15,.045)*sl*uSpill.z;if(k==7.)c=mix(c,vec3(.050,.095,.120),smoothstep(-1.5,-9.,vP.z));c+=vec3(.35,.48,.75)*step(k,6.5)*pow(1.-max(0.,dot(n,V)),4.)*.10*sh;
        if(k==2.)c=vC.rgb*vC.rgb*(.06+1.35*on);
      }
      if(k==5.){vec2 g=fract(vL.xy*vec2(3.1,3.7));c=mix(vec3(.10,.24,.50),vec3(.03,.08,.22),clamp(q.y/max(vB.w,.1),0.,1.));float st=h1(vec3(floor(vL.xy*vec2(9.,9.)),4.));vec2 f=fract(vL.xy*9.)-.5;c+=vec3(1.,.95,.8)*step(.86,st)*smoothstep(.12,.02,length(f))*(.6+.4*sin(uT*(1.+st*2.)+st*40.));}
      c=mix(c,1.-(1.-.62)*exp(-(c-.62)/(1.-.62)),step(.62,c));
      gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`;
  const solid=keep(new THREE.ShaderMaterial({uniforms:Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.lights),uni),vertexShader:VS,fragmentShader:FS,lights:true,extensions:{derivatives:true}}));
  const depth=keep(new THREE.ShaderMaterial({uniforms:uni,vertexShader:`attribute float aR;varying vec2 vZ;${MOVE}void main(){gl_Position=projectionMatrix*viewMatrix*vec4(place(position,aR),1.);vZ=gl_Position.zw;}`,fragmentShader:'#include <packing>\nvarying vec2 vZ;void main(){gl_FragColor=packDepthToRGBA(.5*vZ.x/vZ.y+.5);}'}));

  // ---------- the plan of the house ----------
  // Every room's opening is measured inside its walls and is exactly its share. Walls take extra space, so the cells are widened
  // step by step until every opening fits its number.
  const HW=.05,SL=.10,TP=.05,CW=.013,LEAST=.0025,GX=.13;   // half a wall, floor, ceiling, wall of a little box, smallest opening, outer wall
  const inner=c=>({x:c.x+HW,y:c.y+SL,w:c.w-2*HW,h:c.h-SL-TP});
  // Splits the rooms, largest first, across or down, again and again, and keeps the plan with the best shaped rooms.
  const plan=(q,W,H)=>{
    const n=q.length,sum=[0];for(const x of q)sum.push(sum[sum.length-1]+x);const T0=W*H/sum[n],memo=new Map();
    const shape=(w,h)=>{const a=Math.max(.05,w-2*HW)/Math.max(.05,h-SL-TP),l=Math.log(a/1.12);return l*l+(a<.62?6*(.62-a)**2*6:0)+(a>2.1?3*(a-2.1)**2:0)+(h-SL-TP<.62?9*(.62-(h-SL-TP)):0)};
    const best=(i,j,w,h)=>{if(j-i===1)return {c:shape(w,h)*Math.sqrt(q[i]),t:i};
      const key=i*4096+j*64+Math.round(clamp(Math.log(w/h)*6+30,0,63));const m=memo.get(key);if(m)return m;let b=null;const all=sum[j]-sum[i];
      for(let k=i+1;k<j;k++){const f=(sum[k]-sum[i])/all;for(const v of [1,0]){if(v?w*Math.min(f,1-f)<.3:h*Math.min(f,1-f)<.5)continue;const A=v?best(i,k,w*f,h):best(i,k,w,h*f),B=v?best(k,j,w*(1-f),h):best(k,j,w,h*(1-f)),c=A.c+B.c;if(!b||c<b.c)b={c,t:{v,k,a:A.t,b:B.t,i,j}}}}
      if(!b){const v=w>h?1:0,k=i+1,f=(sum[k]-sum[i])/all,A=best(i,k,v?w*f:w,v?h:h*f),B=best(k,j,v?w*(1-f):w,v?h:h*(1-f));b={c:A.c+B.c+20,t:{v,k,a:A.t,b:B.t,i,j}}}
      memo.set(key,b);return b};
    let out={...best(0,n,W,H),corner:0};
    // One session can be nearly everything. Then its hall takes the whole house, and the others are a small tower in its corner.
    if(n>1&&q[0]/sum[n]>.66)for(const f of [.3,.38,.46,.54,.62,.7]){memo.clear();const a=(sum[n]-sum[1])*T0,h=H*f,w=a/h;if(w>W*.5||w<.5)continue;const b=best(1,n,w,h);b.c+=.02;if(b.c<out.c||out.c>1e3)out={c:b.c,t:b.t,corner:f}}
    return out};
  const lay=(t,q,x,y,w,h,out)=>{if(typeof t==='number'){out[t]={x,y,w,h};return}let a=0,s=0;for(let i=t.i;i<t.j;i++){s+=q[i];if(i<t.k)a+=q[i]}const f=a/s;
    if(t.v){lay(t.a,q,x,y,w*f,h,out);lay(t.b,q,x+w*f,y,w*(1-f),h,out)}else{lay(t.a,q,x,y,w,h*f,out);lay(t.b,q,x,y+h*f,w,h*(1-f),out)}};
  const packRooms=(want,asp)=>{const n=want.length,q=want.map(a=>a+.2*Math.sqrt(a)+.03);let W,H,p=null,out=[];
    for(let k=0;k<44;k++){const s=q.reduce((a,b)=>a+b,0);W=Math.sqrt(s*asp);H=W/asp;if(k===0||k===6)p=plan(q,W,H);out=[];
      if(p.corner){const r=s-q[0],h=H*p.corner,w=r/h;lay(p.t,q,W-w,0,w,h,out);out[0]={x:0,y:0,w:W,h:H,cut:{x:W-w,h}}}else lay(p.t,q,0,0,W,H,out);
      for(let i=0;i<n;i++){const o=inner(out[i]);let a=o.w*o.h;if(out[i].cut)a-=(o.x+o.w-out[i].cut.x)*(out[i].cut.h-o.y);q[i]=Math.max(.02,q[i]+(want[i]-a)*.9)}}
    return {W,H,cells:out.map((c,i)=>({...c,...{in:inner(c)}}))}};
  // The little boxes stand in rows under the roof, larger ones below.
  const packAttic=(want,W,pitch)=>{const n=want.length;if(!n)return {G:W*pitch,cells:[]};
    for(let G=W*pitch;;G*=1.04){const wide=y=>(W-.5)*(1-(y+.1)/G)-.24,q=want.map(a=>a+4*CW*Math.sqrt(a)+4*CW*CW);let rows=null,out=[],ok=true;
      const cab=Math.sqrt(q.reduce((a,b)=>a+b,0)*3.4);
      for(let k=0;k<14&&ok;k++){out=[];let y=.1,i=0,r=0;const make=!rows;if(make)rows=[];
        while(i<n){const solve=m=>{let s=0;for(let j=i;j<m;j++)s+=q[j];let h=Math.sqrt(s);for(let z=0;z<9;z++){const w=Math.max(.05,Math.min(cab,wide(y+h)));h=T.mix(h,s/w,.6)}return [h,s]};
          let e;if(make){let bw=1e9;e=i+1;for(let m=i+1;m<=n&&m<i+90;m++){const [h]=solve(m);let worst=0;worst=Math.max(h*h/q[i],q[i]/h/h,h*h/q[m-1]);if(worst<bw){bw=worst;e=m}else if(h*h>q[m-1]*3&&m>i+3)break}rows.push(e)}else e=rows[r];
          let [h,s]=solve(e);h=clamp(h,Math.sqrt(s/(e-i))*.86,Math.sqrt(q[i])*1.05);const w=s/h;let x=(W-w)/2;for(let j=i;j<e;j++){const cw=q[j]/h;out.push({x,y,w:cw,h});x+=cw}
          if(!(h>0)||y+h>G*.8||w>wide(y+h)+.05){ok=false;break}y+=h;i=e;r++}
        if(ok)for(let j=0;j<n;j++)q[j]=Math.max(1e-4,q[j]+(want[j]-(out[j].w-2*CW)*(out[j].h-2*CW))*.9)}
      if(!ok&&G>W*1.6)return null;if(ok)return {G,top:out.length?Math.max(...out.map(c=>c.y+c.h)):0,cells:out.map(c=>({...c,in:{x:c.x+CW,y:c.y+CW,w:c.w-2*CW,h:c.h-2*CW}}))}}};

  // ---------- what stands in each room ----------
  me.hid=T.hide;
  const D0=1.02,DH=1.3;   // how deep a room is, and the great hall
  const SHIRT=['#d9583f','#3f7f98','#e3ab3c','#6f9a5b','#ece0c8','#a2596b','#40586e','#d98a5a'],SKIN=['#f2c9a5','#e0a97f','#c4875d','#9a6242','#f5d3b8','#7a4a33'],HAIR=['#3a2a22','#6b4226','#c98a3c','#1f1a1a','#a4472d','#e2c07a'],TROU=['#4a5a72','#6d5645','#3c4a44','#8a6f52'];
  // floor: things in order of importance; back: things on the wall; high: things for the upper wall and ceiling; pat: wallpaper; tile: floor
  const THEMES={
    art:{pat:2,tile:0,floor:['canvas','drawers','bigplant','arm','lampBig'],back:['frame1','frame2','wshelf'],high:['frame2','frame1']},
    game:{pat:1,tile:0,floor:['tv','arcade','arcade','cat','lampBig'],back:['wshelf','frame2'],high:['rocket','wshelf','clock']},
    gym:{pat:0,tile:1,floor:['liftbar','weights','bagpunch','ball','bigplant'],back:['clock','towel'],high:['wshelf','frame1']},
    study:{pat:3,tile:0,floor:['board','globe2','shelf','table','bigplant'],back:['frame1','clock'],high:['planets','wshelf']},
    read:{pat:5,tile:0,floor:['ladder','arm','lampBig','cat','globe2'],back:['frame2','clock'],high:['wshelf','frame1']},
    maker:{pat:4,tile:1,floor:['bench','robot','boxes','drawers','lampBig'],back:['toolwall','clock'],high:['rocket','wshelf']},
    film:{pat:0,tile:2,floor:['film','softbox','backdrop','stool','bigplant'],back:['frame1','frame2'],high:['wshelf','frame1']},
    music:{pat:2,tile:0,floor:['piano','gramo','guitar','sofa','bigplant'],back:['frame1','clock','frame2'],high:['frame1','wshelf']},
    green:{pat:6,tile:1,floor:['water','bigplant','tree','plant','cat'],back:['wshelf','frame1'],high:['hangplant','hangplant','hangplant']},
    cook:{pat:6,tile:2,floor:['stove','table','boxes','plant'],back:['jars','clock'],high:['pans','jars']},
    bath:{pat:1,tile:2,floor:['tub','plant','stool','lampBig'],back:['towel','frame1'],high:['hangplant','clock']},
    sleep:{pat:3,tile:0,floor:['canopy','cat','drawers','lampBig'],back:['frame1','frame2'],high:['rocket','clock']},
    stars:{pat:1,tile:0,floor:['scope','globe2','shelf','lampBig'],back:['clock','frame2'],high:['planets','frame1']},
    store:{pat:4,tile:0,floor:['ladder','boxes','shelf','boxes','drawers','shelf','boxes'],back:['wshelf','clock'],high:['wshelf','jars']},
    desk:{pat:4,tile:0,floor:['desk','bigplant','shelf','cat','sofa'],back:['wshelf','frame2','clock'],high:['wshelf','frame1']}};
  // A name may choose its room when the word is plain; otherwise, and always when names are hidden, the next free theme is used.
  const WORDS=[[/\bgames?\b|puzzle|chess|sudoku|arcade/,'game'],[/video|film|movie|animation/,'film'],[/fitness|workout|\bgym\b/,'gym'],[/study|school|homework|quiz|flashcard|course/,'study'],[/render|\bart\b|poster|design|draw|pixel/,'art'],[/write|writing|essay|\bbooks?\b|notes|readme/,'read'],[/\bapp\b|\btools?\b|build|plugin/,'maker'],[/website|\bsite\b|dashboard/,'desk'],[/rocket|space|\bstars?\b|launch/,'stars'],[/music|synth|podcast|drum/,'music'],[/recipe|cook|kitchen/,'cook'],[/garden|plant/,'green']];
  const themes=list=>{const free=['music','cook','green','bath','stars','sleep','maker','desk','read','study','game','art','gym','film'],used=new Set(),out=[];
    const take=k=>{used.add(k);return k};
    list.forEach((s,i)=>{let k=null;if(s!==undefined&&!T.hide){const n=window.DATA.names[s].toLowerCase();for(const [w,t] of WORDS)if(w.test(n)&&!used.has(t)){k=t;break}}out[i]=k&&take(k)});
    list.forEach((s,i)=>{if(!out[i]&&s!==undefined)out[i]=take(free.find(k=>!used.has(k))||free[(s*7+i)%free.length])});return out};

  let buf=null,blobs=[],glows=[],people=[],movers=[];
  const RM=new THREE.Matrix4();
  // Sets one thing down in a room, measured from the left foot of the room.
  const setDown=(m,name,x,y,z,{s=1,ry=0,rz=0,sy=1,c=null,floor=true}={})=>{const parts=typeof name==='string'?kit(name):name,w=typeof name==='string'?DEF[name].w:0,X0=m.in.x+x,Y0=m.in.y+y;
    RM.compose(P1.set(X0,Y0,z),QQ.setFromEuler(EE.set(0,ry,rz)),S1.set(s,s*sy,s));const v0=buf.nv,top=m.in.y+m.in.h;bake(buf,parts,RM,m.id,c||m.wall);
    // nothing is taller than its room: what would be ends at the ceiling
    for(let v=v0*3+1;v<buf.nv*3;v+=3)if(buf.p[v]>top)buf.p[v]=top;
    if(floor&&w)blobs.push([X0,Y0+.006,z,w*s*1.02,.46*s,m.id,.62]);
    const who=typeof name==='string'&&DEF[name].who;if(who&&!m.hasWho){m.hasWho=true;addPerson(m,x+(who[0]*Math.cos(ry)+who[1]*Math.sin(ry))*s,y,z+(who[1]*Math.cos(ry)-who[0]*Math.sin(ry))*s,who[2]+ry,who[3],s*1.12)}};
  const addPerson=(m,x,y,z,ry,pose,s,seed=m.seed)=>{people.push({m,x:m.in.x+x,y:m.in.y+y,z,ry,pose,s,seed,ph:(seed%97)*.31});if(pose!=='sleep'&&pose!=='bath')blobs.push([m.in.x+x,m.in.y+y+.007,z,.26*s,.24*s,m.id,.6])};
  const glow=(m,x,y,z,s,c,a)=>glows.push([m?m.in.x+x:x,m?m.in.y+y:y,z,s,...rgb(c),a,m?m.id:0]);

  const rail=(x0,x1,y,z,c=CREAM)=>{const n=Math.max(1,Math.round((x1-x0)/.1)),o=[B(x1-x0,.026,.04,(x0+x1)/2,y+.27,z,DARK),B(x1-x0,.016,.025,(x0+x1)/2,y+.03,z,c,0,0,0,0,0)];for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;o.push(i%6===0?B(.035,.3,.035,x,y+.15,z,c,0,0,0,0,.006):Y(.008,.011,.24,x,y+.14,z,c,0,0,0,0,5))}return o};
  const gallery=(x0,x1,y,z0,z1)=>{const w=x1-x0,o=[B(w,.06,z1-z0,(x0+x1)/2,y-.03,(z0+z1)/2,OAK,6,0,0,0,.01),B(w,.035,.02,(x0+x1)/2,y-.05,z1+.006,CREAM)];const n=Math.max(1,Math.round(w/.8));for(let i=0;i<=n;i++){const x=clamp(x0+w*i/n,x0+.04,x1-.04);o.push(B(.035,.05,z1-z0-.08,x,y-.085,(z0+z1)/2-.02,DARK),B(.03,.2,.03,x,y-.16,z0+.1,DARK,0,.8))}return o};
  // A straight flight from (x0, y) down to (x1, 0), with a runner, a rail and a solid side.
  const stairs=(x0,x1,y,z,w)=>{const n=Math.round(y/.105),o=[],dx=(x1-x0)/n,dy=y/n,len=Math.hypot(x1-x0,y),a=-Math.atan2(y,x1-x0);
    for(let i=0;i<n;i++){const X=x0+dx*(i+.5),Yt=y-dy*(i+1)+dy;o.push(B(Math.abs(dx)+.02,.025,w,X,Yt-.012,z,OAK,0,0,0,0,.005),B(.014,dy,w-.02,X-dx/2+Math.sign(dx)*.007+dx,Yt-dy/2,z,CREAM,0,0,0,0,0),B(Math.abs(dx)+.022,.006,w*.56,X,Yt+.003,z,'#ffffff',TINT,0,0,0,0),B(.006,dy,w*.56,X+dx/2+Math.sign(dx)*.009,Yt-dy/2,z,'#ffffff',TINT,0,0,0,0),Y(.007,.009,.27,X,Yt+.135,z+w/2-.025,CREAM,0,0,0,0,5))}
    o.push(B(len+.05,.13,.03,(x0+x1)/2,y/2-.045,z+w/2+.005,CREAM,0,0,0,dx>0?a:-a),B(len+.06,.03,.045,(x0+x1)/2,y/2+.32,z+w/2-.025,DARK,0,0,0,dx>0?a:-a));
    o.push(B(.05,.36,.05,x1+Math.sign(dx)*.02,.18,z+w/2-.025,DARK),O(.036,x1+Math.sign(dx)*.02,.39,z+w/2-.025,BRASS));return o};
  const archWin=(w,h,z)=>[X(arch(w+.1,h+.05),.03,0,-.05,z,CREAM),X(arch(w,h),.012,0,0,z+.025,'#4a78a8',GLASS),...(w>.7?[-w/6,w/6]:[0]).map(x=>B(.018,h-.04,.02,x,h/2-.02,z+.042,CREAM,0,0,0,0,0)),...Array.from({length:Math.floor((h-w/2)/.3)},(_,i)=>B(w,.018,.02,0,.3*(i+1),z+.042,CREAM,0,0,0,0,0)),B(w+.2,.04,.1,0,-.06,z+.05,CREAM),X(crescent(Math.min(.11,w*.13)),.004,w*.2,h-w*.42,z+.04,'#fff2c4',LIT,-.35)];
  const curtain=(w,h,z,c=CREAM)=>{const o=[Y(.012,.012,w+.42,0,h+.02,z+.09,BRASS,0,0,0,Math.PI/2,6)];for(const s of [-1,1])for(let i=0;i<5;i++)o.push(Y(.028+.012*(i%2),.034+.012*(i%2),h+.1,s*(w/2+.17-i*.045),h/2-.05,z+.085+.012*(i%2),c,0,0,0,0,7));return o};
  const cloth=m=>m.wall==='#f7f3e8'?'#c96f5a':['#f3e6cd','#f0d9b8','#e9e4d8'][m.seed%3];
  const bookcase=(w,h,seed)=>{const o=[B(w,h,.02,0,h/2,-.09,DARK,0,0,0,0,0),B(.03,h,.18,-w/2,h/2,0,OAK),B(.03,h,.18,w/2,h/2,0,OAK),B(w+.06,.045,.2,0,h,0,OAK)],n=Math.max(1,Math.round(h/.2)),q=mulberry(seed);for(let i=0;i<n;i++){const y=h*i/n;o.push(B(w-.02,.018,.17,0,y+.012,0,OAK,0,0,0,0,0));const k=q();if(k<.82)o.push(...books(w*(.62+.3*q()),(q()-.5)*w*.1,y+.021,.01,seed*31+i));else o.push(O(.05,-w*.2,y+.07,0,SKY),...books(w*.45,w*.16,y+.021,.01,seed*17+i))}return o};
  const bunting=(x0,x1,y,z,cs)=>{const n=Math.max(3,Math.round((x1-x0)/.13)),o=[];for(let i=0;i<n;i++){const u=(i+.5)/n,s=y-Math.sin(u*Math.PI)*.1*(x1-x0>1.5?1.6:1),g=new THREE.CylinderGeometry(.045,.0,.09,3);g.scale(1,1,.12);o.push([g,cs[i%cs.length],0,at(x0+(x1-x0)*u,s-.05,z)],B((x1-x0)/n*1.04,.006,.006,x0+(x1-x0)*u,s,z,CREAM,0,0,0,-Math.cos(u*Math.PI)*.35,0))}return o};
  // A framed picture, a different one for every seed.
  const picture=(w,h,seed)=>{const q=mulberry(seed),c=['#4d7a8c','#e2b04a','#7c9a63','#efe3cc','#c4694a','#5b5f7a','#8fc0c4'],a=q()*7|0,b=(a+1+(q()*5|0))%7,o=[B(w,h,.022,0,0,.011,q()<.6?BRASS:DARK),B(w-.045,h-.045,.006,0,0,.024,c[a],0,0,0,0,0)],z=.029,k=q()*4|0;
    if(k===0)o.push(B(w-.045,h*.3,.004,0,-h*.5+.0225+h*.15,z,c[b],0,0,0,0,0),Y(h*.11,h*.11,.004,w*.16,h*.17,z,CREAM,0,Math.PI/2,0,0,14));
    else if(k===1)o.push(Y(h*.17,h*.17,.004,0,h*.08,z,'#f2c9a5',0,Math.PI/2,0,0,14),Y(h*.26,h*.3,.004,0,-h*.3,z,c[b],0,Math.PI/2,0,0,14),B(h*.36,h*.07,.006,0,h*.24,z+.002,INK,0,0,0,0,0));
    else if(k===2)o.push([new THREE.ConeGeometry(w*.28,h*.5,3),c[b],0,at(-w*.08,-h*.1,z,0,0,0,[1,1,.02])],[new THREE.ConeGeometry(w*.2,h*.34,3),CREAM,0,at(w*.17,-h*.16,z+.002,0,0,0,[1,1,.02])]);
    else o.push(...[0,1,2].map(i=>B(w*.2,h*(.25+.2*q()),.004,(i-1)*w*.24,-h*.2,z,c[(b+i*2)%7],0,0,0,0,0)));return o};
  DEF.biplane={w:1.1,g:()=>[Y(.003,.003,1,0,.6,0,INK,0,0,0,0,4),Y(.075,.035,.62,.04,0,0,'#e2b04a',0,0,0,Math.PI/2,12),B(.16,.018,.86,.12,.14,0,CREAM,0,0,0,0,.006),B(.16,.018,.86,.14,-.06,0,CREAM,0,0,0,0,.006),...[-.3,.3].flatMap(z=>[Y(.006,.006,.2,.08,.04,z,DARK,0,0,0,0,4),Y(.006,.006,.2,.17,.04,z,DARK,0,0,0,0,4)]),B(.1,.012,.28,-.25,.03,0,CREAM),B(.1,.13,.012,-.26,.09,0,TERRA),B(.012,.34,.03,.36,0,0,DARK,0,.5),O(.03,.36,0,0,TERRA),O(.045,-.02,.1,0,'#c4875d'),...[-.12,.12].map(z=>Y(.045,.045,.02,.16,-.16,z,INK,0,Math.PI/2,0,0,12))]};
  const PENNY=['#f7ead0','#e98b6a','#e2b04a',SKY,'#7c9a63'];
  const special={planets:m=>{const o=[];[[-.42,.0,.075,'#e2b04a'],[-.2,-.16,.05,SKY],[.02,-.05,.095,'#c4694a'],[.27,-.2,.06,'#7c9a63'],[.46,-.03,.045,CREAM]].forEach(([x,y,R,c])=>o.push(Y(.003,.003,.3-y,x,.15+y/2+.0,0,INK,0,0,0,0,4),O(R,x,y,0,c,0,1,14)));o.push(R3(.135,.008,.02,-.05,0,CREAM,0,1.2,0,.2));return o}};
  DEF.planets={w:1.1};DEF.pendant={w:0,g:()=>[Y(.004,.004,.2,0,-.1,0,INK,0,0,0,0,4),L([[.018,0],[.03,-.006],[.08,-.06],[.09,-.075],[.08,-.07],[.02,-.012]],0,-.19,0,'#ffffff',TINT,16),O(.032,0,-.255,0,'#fff0c8',LIT)]};

  // The biggest session gets a great hall: a gallery of books, a staircase, a tall window, a chandelier and a fire.
  const hall=m=>{const {w,h}=m.in,q=mulberry(m.seed+5),zb=-DH,cut=m.cut?m.cut.x-m.in.x:w,put=(n,x,y,z,o)=>setDown(m,n,x,y,z,o);
    const y1=clamp(h*.36,1.05,1.62),lw=clamp(w*.3,.7,1.75),run=y1*1.12,x0=lw+.02,x1=x0+run,zs=zb+.27,wide=w>5;
    // left: two storeys of books and a fire below them
    put(gallery(0,lw+.05,y1,zb,zb+.52),0,0,0);put(rail(.03,lw+.02,y1,zb+.5),0,0,0);
    const bh=Math.min(h-y1-.35,1.9);put(bookcase(lw-.16,bh,3),lw/2-.02,y1,zb+.12,{floor:false});
    if(bh>1){const lx=lw*.62;put([-.055,.055].map(x=>Y(.011,.011,bh+.05,x,bh/2,.02,BRASS,0,-.13,0,0,6)).concat(Array.from({length:Math.floor(bh/.14)},(_,i)=>Y(.008,.008,.11,0,.1+i*.14,.02+bh*.065-(.1+i*.14)*.13,BRASS,0,0,0,Math.PI/2,5))),lx,y1,zb+.28)}
    const fs=Math.min(1.25,(lw-.1)/.95,(y1-.2)/.72);put('fire',lw/2,0,zb+.17,{s:fs});glow(m,lw/2,.24*fs,zb+.45,.8*fs,'#ff8a3a',.42);
    put('arm',lw*.5+.42*fs,0,zb+.78,{s:1.15,ry:-1.15,floor:true});if(lw>1)put('cat',lw*.5-.32,0,zb+.72,{s:1.05,ry:.5});
    // the stairs, and a place under them
    put(stairs(x0,x1,y1,zs,.42),0,0,0);if(run>1.3){put('globe2',x0+.24,0,zb+.32,{s:.85});}
    // the window over the stairs
    const sx=x0+.1,ex=(m.cut&&h-m.cut.h<h*.7?w:cut)-.12,span=ex-sx,wy=y1*.86+.12,ww=clamp(span*.36,.6,1.35),wh=clamp(h-wy-.42,.8,2.5),nw=Math.max(1,Math.min(3,Math.floor((span+.2)/(ww+.95))));
    for(let i=0;i<nw;i++){const X=sx+span*(i+.5)/nw+(nw===1?.12:0);const low=m.cut&&X+ww/2>cut-.1?Math.max(wy,m.cut.h-m.in.y+.18):wy,H=Math.min(wh,h-low-.4);if(H<.5)continue;const g=[...archWin(ww,H,0),...curtain(ww,H,0,cloth(m))];setDown(m,g,X,low,zb+.01,{floor:false});glow(m,X,low+H*.55,zb+.12,ww*2.1,'#5f9ad8',.22)}
    // pictures in every gap between the windows, hung high and low
    for(let i=0;i<=nw;i++){const a=i?sx+span*(i-.5)/nw+(nw===1?.12:0)+ww/2+.36:x0+.06,b=i<nw?sx+span*(i+.5)/nw+(nw===1?.12:0)-ww/2-.36:w-.1;let y=i?wy-.1:y1*.95;const top=h-.42;for(let r=0;y<top-.2&&r<5;r++){const rh=.26+.2*q(),low=m.cut&&b>cut?m.cut.h+.5:0;let X=a+.02;for(let n=0;n<4;n++){const fw=.2+.24*q(),fh=Math.min(rh,.2+.22*q());if(X+fw>b)break;if(y>low&&(i||X-x0>(y1-y)*1.12+.1||y>y1+.1))put(picture(fw,fh,m.seed%999+i*40+r*7+n),X+fw/2,y+rh/2,zb+.012,{floor:false});X+=fw+.07}y+=rh+.08}}
    // the canvas in front, with its painter
    const cx=clamp(m.cut||w>4.4?x1+.55:w-1.0,1.0,Math.max(1.1,cut-.8)),cs=clamp(h*.27,.85,1.28);put('canvas',cx,0,-.36,{s:cs,ry:-.12});
    // the rest of the floor
    let x=cx+.95*cs;const more=['piano','sofa','lampBig','bigplant','grand','table','globe','bigplant'];let i=0;while(x<cut-.3&&i<more.length){const n=more[i++],d=DEF[n];if(x+d.w>cut-.02)continue;put(n,x+d.w/2,0,n==='grand'||n==='shelf'||n==='piano'?zb+.24:-.72,{s:1.1});x+=d.w*1.12+.06}
    if(cx-.7>x1-.5&&w>4)put('lampBig',x1+.28,0,zb+.28,{s:1.1});if(!m.cut&&w-cx>.95)put('grand',w-.24,0,zb+.2,{s:1.12});else if(!m.cut&&x1<w-.5)put('bigplant',w-.24,0,zb+.24,{s:1.05});
    put([Y(.62,.62,.012,0,.008,0,CREAM,0,0,0,0,40),Y(.56,.56,.016,0,.008,0,'#ffffff',TINT,0,0,0,40),Y(.42,.42,.018,0,.0085,0,CREAM,0,0,0,0,36),Y(.38,.38,.02,0,.009,0,'#7a2f28',0,0,0,0,36)],cx-.25,0,-.52,{floor:false,s:1.1});
    // on top of the small tower: a terrace with a telescope
    if(m.cut){const ty=m.cut.h-m.in.y,tw=w-cut;put([B(tw,.03,.98,cut+tw/2,ty+.015,-.52,OAK,6)],0,0,0,{floor:false});put(rail(cut+.03,w-.03,ty+.03,-.08),0,0,0);const u=m.hasWho;m.hasWho=true;const tall=h-ty>1.35;if(tall)put('scope',cut+tw*.42,ty+.03,-.62,{s:1.1});m.hasWho=u;if(tw>.9||!tall)put('bigplant',tall?w-.22:cut+tw*.5,ty+.03,tall?-.85:-.55,{s:tall?.8:clamp((h-ty)*.75,.4,1)})}
    // upper gallery on the far side when the hall is wide
    if(wide&&!m.cut)put('wshelf',w-.6,y1,zb+.01,{s:1.2,floor:false});
    // chandeliers
    if(w>4.6)movers.push({kit:'biplane',m,x:m.in.x+w*.80,y:m.in.y+h,z:-.45,drop:h*.36,R:.55,ph:2});{const big=w>4.6,X=big?w*.41:clamp(w*.56,x0+.4,w-.75),R=big?.74:clamp(w*.13,.36,.62),drop=big?h*.23:clamp(h*.24,.5,1.05);movers.push({m,x:m.in.x+X,y:m.in.y+h,z:-.55,drop,R,ph:0});glow(m,X,h-drop-.02,-.45,R*3.6,'#ffbe6a',.4)}
    put(bunting(.1,w-.1,h-.1,-.12,PENNY),0,0,0,{floor:false})};

  // Every other room: its own set of things, more of them the wider and taller it is.
  const furnish=m=>{const {w,h}=m.in,t=THEMES[m.theme],zb=-D0,q=mulberry(m.seed),k=clamp(Math.min(h/.74,1.0+Math.max(0,h-1.1)*.28),.62,1.3),put=(n,x,y,z,o)=>setDown(m,special[n]?special[n](m):n,x,y,z,o);
    m.pat=t.pat;m.tile=t.tile;const lead=t.floor[0],dl=DEF[lead],fit=Math.min(k,(w-.04)/(dl.w*.92),h/.72);let x=.03;const placed=[];
    if(fit>=.6){const room=w-dl.w*fit,off=room>1.2?.42+q()*.2:Math.max(.0,room*.42);if(off>.4){put('bigplant',.2,0,zb+.3,{s:k*.9});placed.push([.2,.5])}put(lead,off+dl.w*fit/2,0,-.52,{s:fit});placed.push([off+dl.w*fit/2,dl.w*fit]);x=off+dl.w*fit+.02}
    else{const s=clamp(h/.72,.6,1);addPerson(m,w*.5,0,-.4,.2,'tea',s*1.05);m.hasWho=true;if(w>.42)put('plant',w-.13,0,zb+.24,{s:.7*s});x=w}
    for(let i=1,n=0;n<14&&x<w-.18;n++){const name=i<t.floor.length?t.floor[i++]:['plant','boxes','stool','globe','shelf','table','plant','drawers','lampF'][(n+m.seed)%9],d=DEF[name];let s=k*.96;if(d.w*s>w-x+.05){if(d.w*.62>w-x)continue;s=(w-x)/d.w}const back=['shelf','drawers','gramo','lampBig','bigplant','lampF','guitar','weights'].includes(name);put(name,x+d.w*s/2,0,back?zb+.24:-.5-q()*.12,{s,ry:(q()-.5)*.16});placed.push([x+d.w*s/2,d.w*s]);x+=d.w*s+.02}
    // the wall above
    const tall=(X,W)=>placed.some(([a,b])=>Math.abs(a-X)<(b*.8+W)/2);let wx=.08;const l=[...t.back],hung=[];let i=0;
    const winW=clamp(w*.24,.36,.62);let winX=0;if(w>1.05){winX=h>1.45?w*(.5+.18*(q()<.5?-1:1)):clamp(w-.45,.4,w-.36);const wh=clamp(h*.42,.42,1.05),wy=h>1.45?h-wh-.34:clamp(h-wh-.16,.36,.6);put([...archWin(winW,wh,0),...curtain(winW,wh,0,cloth(m))],winX,wy,zb+.01,{floor:false,s:1});glow(m,winX,wy+wh/2,zb+.1,winW*2.2,'#5f9ad8',.2)}
    const clear=(X,W)=>!winX||Math.abs(X-winX)>(W+winW)/2+.17;
    if(h>.7)for(let n=0;n<20&&wx<w-.2;n++){const name=l[i],pic=!name||name[0]==='f',d=pic?{w:.34}:DEF[name],X=wx+d.w*k/2;if(X+d.w*k/2>w-.03){i++;if(n>6)break;continue}const up=h>1.35?.12:0;if((h<1.2&&tall(X,d.w*.6))||!clear(X,d.w*k)){wx+=.12;continue}if(pic){hung.push(X);put(picture((.24+.1*q())*k,(.24+.1*q())*k,m.seed%991+i),X,Math.min(h*.6,1.0)+up,zb+.012,{floor:false})}else put(name,X,name==='jars'?.62+up:up*1.5,zb+.012,{s:k,floor:false,sy:1});wx+=d.w*k+.12+q()*.2;i++}
    if(h>1.35){const hi=t.high;let x=.34;for(let n=0;n<(hi[0]==='hangplant'?8:hi.length)&&x<w-.25;n++){const name=hi[n%hi.length],d=DEF[name],hang=['hangplant','planets','pans','rocket'].includes(name),s=k*.95;if(d.w*s>w-.1){x+=.2;continue}const X=clamp(x+d.w*s*.3,d.w*s/2+.04,w-d.w*s/2-.04);if(!hang&&(!clear(X,d.w*s)||h<2&&hung.some(a=>Math.abs(a-X)<.5))){x+=.22;continue}if(hang)put(name,X,name==='planets'?h-.42:name==='pans'?h-.12:name==='rocket'?h-.5:h-.02,name==='pans'?-.62:-.36-.2*(n%2),{s,floor:false});else if(name[0]==='f')put(picture(.36*s,.3*s,m.seed%991+50+n),X,h-.36*s-.05,zb+.012,{floor:false});else put(name,X,h-.86*s-.05,zb+.012,{s,floor:false});x+=d.w*s+.34}}
    if(w>1.2)put([Y(.34,.34,.01,0,.007,0,CREAM,0,0,0,0,30),Y(.3,.3,.013,0,.007,0,'#ffffff',TINT,0,0,0,30),Y(.2,.2,.015,0,.0075,0,CREAM,0,0,0,0,26)],placed[0]?placed[placed.length>2?1:0][0]:w/2,0,-.34,{floor:false,s:Math.min(1.2,w*.4)});
    m.lamps=Math.max(1,Math.round(w/1.25));for(let n=0;n<m.lamps;n++){const X=(n+.5)*w/m.lamps,ls=clamp(h*.95,.6,1.25);if(m.theme!=='film')put('pendant',X,h,-.42*D0,{s:ls,floor:false});glow(m,X,h-.27*ls,-.36,1.0*ls,'#ffbe6a',.30)}
    m.lampY=h-.36*clamp(h*.95,.6,1.25)};

  // A month, week or day: everyone who was there, the largest at the back and the small ones on steps in front of them.
  // A person's height squared is their share, so the space they stand in grows with their number, like a room does.
  const stand=(m,k)=>{const {w,h}=m.in,hs=m.list.map(([s,v])=>({s,v,h:Math.max(.10,Math.sqrt(v*k/.44))})),rows=[];let row=null,used=0;
    for(const p of hs){const pw=p.h*.47;if(!row||used+pw>w-.05){if(pw>w-.04)return false;row=[];rows.push(row);used=0}row.push(p);used+=pw}
    const n=rows.length,y=rows.map((_,i)=>rows.slice(i+1).reduce((a,q)=>a+q[0].h*.56,0)),dz=Math.min(.16,(m.cub?.1:.7)/n);if(rows.some((q,i)=>y[i]+q[0].h*1.02>h*.95))return false;
    m.steps=rows.map((q,i)=>({y:y[i],z:(m.cub?-.05:-.16)-dz*(n-1-i),dz}));m.folk=[];
    rows.forEach((q,i)=>{const sum=q.reduce((a,p)=>a+p.h*.47,0),gap=Math.min(.5*q[0].h,(w-.04-sum)/(q.length+1)),line=[];q.forEach((p,j)=>j%2?line.push(p):line.unshift(p));let x=(w-sum-gap*(q.length-1))/2;
      for(const p of line){const pw=p.h*.47;m.folk.push({m,s:p.s,v:p.v,h:p.h,x:m.in.x+x+pw/2,y:m.in.y+y[i],z:m.steps[i].z-Math.max(0,p.h-.6)*.12,seed:hash(p.s*131+7),ry:0,ph:p.s%9,pose:'stand',wv:0});x+=pw+gap}});
    return true};
  const crowdBox=m=>{for(const s of m.steps)if(s.y>.01)setDown(m,[B(m.in.w-.01,s.y,s.dz+.01,m.in.w/2,s.y/2,s.z,'#a06c40',FACE,0,0,0,0)],0,0,0,{floor:false});for(const f of m.folk)f.scale=f.h/.5};
  const crowdRoom=m=>{const {w,h}=m.in,zb=-D0,put=(n,x,y,z,o)=>setDown(m,n,x,y,z,o);m.pat=[5,0,2,4,1,3,6][m.id%7];m.tile=0;
    for(const s of m.steps)if(s.y>.01)put([B(w-.01,s.y,s.dz+.03+(D0+s.z-s.dz/2>0&&s===m.steps[0]?D0+s.z-s.dz/2:0),w/2,s.y/2,s===m.steps[0]?(s.z+s.dz/2+.015-D0)/2:s.z,'#a06c40',FACE,0,0,0,.006)],0,0,0,{floor:false});
    for(const f of m.folk){if(f.h>.18)blobs.push([f.x,f.y+.008,f.z,.5*f.h,.42*f.h,m.id,.55]);f.scale=f.h/.5}
    if(w>.9&&h>.85){const c=w>2.6?2:1,ww=clamp(w*.2,.34,.8),wh=clamp(h*.42,.4,1.7);for(let i=0;i<c;i++){const X=c>1?w*(.2+.6*i):w*(m.id%2?.24:.76);put([...archWin(ww,wh,0),...curtain(ww,wh,0,cloth(m))],X,h-wh-.26,zb+.01,{floor:false});glow(m,X,h-wh*.5-.26,zb+.1,ww*2,'#5f9ad8',.2)}
      const q=mulberry(m.seed);for(let i=0;i<Math.floor(w*1.6);i++){const X=.3+q()*(w-.6),fw=.2+.16*q();if((c>1?[.2,.8]:[m.id%2?.24:.76]).some(u=>Math.abs(X-u*w)<ww/2+.34)||m.took?.some(a=>Math.abs(a-X)<.42))continue;(m.took=m.took||[]).push(X);put(picture(fw,fw*(.8+.5*q()),m.seed%777+i),X,h-.5-q()*.3,zb+.012,{floor:false})}}
    m.lamps=Math.max(1,Math.round(w/1.5));const ls=clamp(h*.6,.45,1.5);for(let i=0;i<m.lamps;i++){const X=(i+.5)*w/m.lamps;put('pendant',X,h,-.3*D0,{s:ls,floor:false});glow(m,X,h-.27*ls,-.26,1.1*ls,'#ffbe6a',.3)}m.lampY=h-.36*ls;
    if(h>.7&&w>.7)put(bunting(.06,w-.06,h-.05,-.06,PENNY),0,0,0,{floor:false})};

  // ---------- people, and other things that move ----------
  DEF.chand={g:()=>[Y(.006,.006,1,0,.75,0,BRASS,0,0,0,0,5),Y(.02,.035,.2,0,.2,0,BRASS),O(.05,0,.06,0,BRASS),O(.03,0,-.09,0,BRASS),R3(.5,.017,0,0,0,BRASS,0,Math.PI/2,0,0,TAU,30),R3(.27,.014,0,.13,0,BRASS,0,Math.PI/2,0,0,TAU,22),...Array.from({length:4},(_,i)=>B(1,.014,.014,0,0,0,BRASS,0,0,i*Math.PI/4,0,0)),
    ...Array.from({length:10},(_,i)=>{const a=i*TAU/10,x=Math.cos(a)*.5,z=Math.sin(a)*.5;return [Y(.03,.02,.02,x,.02,z,BRASS,0,0,0,0,8),Y(.014,.014,.09,x,.07,z,PAPER,0,0,0,0,6),[new THREE.SphereGeometry(.022,7,6),'#ffe9b0',LIT,at(x,.145,z,0,0,0,[.8,1.7,.8])],O(.014,x,-.045,z,'#e9f3f5',LIT,[1,1.7,1],6)]}).flat(),
    ...Array.from({length:6},(_,i)=>{const a=i*TAU/6,x=Math.cos(a)*.27,z=Math.sin(a)*.27;return [Y(.012,.012,.08,x,.18,z,PAPER,0,0,0,0,6),[new THREE.SphereGeometry(.02,7,6),'#ffe9b0',LIT,at(x,.245,z,0,0,0,[.8,1.7,.8])]]}).flat()]};
  DEF.puff={g:()=>[O(1,0,0,0,'#dcd3cc',0,1,10)]};
  DEF.bar={g:()=>[Y(.008,.008,.5,0,0,0,STEEL,0,0,0,Math.PI/2,7),...[-.21,-.185,.185,.21].map(x=>Y(.07,.07,.02,x,0,0,Math.abs(x)>.2?TERRA:INK,0,0,0,Math.PI/2,16))]};
  DEF.fbody={g:()=>[L([[0,-.005],[.05,0],[.066,.02],[.068,.055],[.056,.11],[.04,.145],[.02,.158]],0,.165,0,'#ffffff',TINT,10),...[-1,1].flatMap(q=>[Y(.03,.026,.15,q*.034,.09,0,'#54607a',0,0,0,0,6),O(.026,q*.037,.018,.012,'#4b372b',0,[1,.8,1.5],6),Y(.018,.016,.13,q*.07,.235,.012,'#ffffff',TINT,0,0,q*.24,6)])]};
  DEF.fhead={g:()=>[O(.072,0,.066,0,'#ffffff',TINT,[1,1.04,.96],11),...[-.026,.026].map(x=>O(.0095,x,.077,.064,INK,0,[1,1.35,.6],5)),O(.0135,0,.058,.071,'#ffffff',TINT,1,5)]};
  DEF.fhair={g:()=>[[new THREE.SphereGeometry(.084,11,6,0,TAU,0,1.42),'#ffffff',TINT,at(0,.068,-.006,-.35)],O(.034,.02,.135,.03,'#ffffff',TINT,1,6)]};
  DEF.farm={g:()=>[Y(.019,.016,.14,0,.07,0,'#ffffff',TINT,0,0,0,6)]};
  const live={},QQ=new THREE.Quaternion(),EE=new THREE.Euler(),P1=V(),S1=V(),MP=new THREE.Matrix4(),ML=new THREE.Matrix4(),JA=V(),JB=V(),UP=V(0,1,0);
  const lot=(name,cap)=>{let k=live[name];if(k&&cap<=k.cap)return k;if(k){scene.remove(k.m);k.m.dispose()}else{const b=newBuf();bake(b,DEF[name].g(),null,0,'#ffffff');k=live[name]={g:toMesh(b),n:0,cap:0};k.g.deleteAttribute('aR')}
    const m=new THREE.InstancedMesh(k.g,solid,cap),f=(n,s)=>{const o=k.g.attributes[n],a=new THREE.InstancedBufferAttribute(new Float32Array(cap*s),s);if(o)a.array.set(o.array);a.setUsage(THREE.DynamicDrawUsage);k.g.setAttribute(n,a);return a};
    if(k.m)m.instanceMatrix.array.set(k.m.instanceMatrix.array);k.r=f('aR',1);k.t=f('aTint',3);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;m.count=0;scene.add(m);k.m=m;k.cap=cap;return k};
  const send=(name,mat,c,room)=>{let k=live[name]||lot(name,48);if(k.n>=k.cap)k=lot(name,k.cap*2);const i=k.n++;mat.toArray(k.m.instanceMatrix.array,i*16);k.r.array[i]=room;const t=rgb(c||'#ffffff'),a=k.t.array;a[i*3]=t[0];a[i*3+1]=t[1];a[i*3+2]=t[2]};
  let RO=0;   // the room of the person being drawn
  const v3=(v,a)=>v.set(a[0],a[1],a[2]);
  const limb=(a,b,R,c)=>{v3(JA,a);v3(JB,b);const l=JA.distanceTo(JB);P1.copy(JA).add(JB).multiplyScalar(.5);JB.sub(JA).normalize();QQ.setFromUnitVectors(UP,JB);ML.compose(P1,QQ,S1.set(R,l/2+R*.55,R)).premultiply(MP);send('limb',ML,c,RO)};
  const part=(name,x,y,z,rx,ry,rz,c,s=1)=>{ML.compose(P1.set(x,y,z),QQ.setFromEuler(EE.set(rx,ry,rz)),S1.set(s,s,s)).premultiply(MP);send(name,ML,c,RO)};
  // One clay person: two joints to a limb, facing you at ry 0. wv: how far they have turned to wave at you.
  const person=(o,t,wv)=>{const seed=o.seed,pose=o.pose,s=o.scale||o.s;RO=o.m.id;t+=o.ph;
    const shirt=o.c||SHIRT[seed%8],skin=SKIN[(seed>>>4)%6],hair=HAIR[(seed>>>8)%6],tr=TROU[(seed>>>12)%4],hs='hair'+(seed>>>16)%3,hc=hs==='hair2'?SHIRT[(seed>>>20)%8]:hair,w=Math.sin(t*2.1),f=Math.sin(t*5.3),ph=(seed%100)/16;
    const lying=pose==='sleep',sit=['type','read','play','talk','game','tea'].includes(pose)&&!(pose==='tea'),hop=wv*(sit||pose==='bath'?.012:.035)*Math.abs(Math.sin(t*5));
    // turning goes the short way round
    let ry=o.ry;ry=ry>Math.PI?ry-TAU:ry;ry*=1-wv*(sit?.45:.96);MP.compose(P1.set(o.x,o.y+hop*s,o.z),QQ.setFromEuler(EE.set(0,ry,0)),S1.set(s,s,s));
    if(lying){MP.multiply(o.bed||(o.bed=at(-.205,.295,.02,-Math.PI/2,0,Math.PI/2)));const b=1+.03*Math.sin(t*1.5+ph);part(wv>.4?'head':'headZ',0,0,.02,-.25,.5,0,skin);part(hs,0,0,.02,-.25,.5,0,hc);MP.compose(P1.set(o.x,o.y,o.z),QQ.setFromEuler(EE.set(0,o.ry,0)),S1.set(s,s*b,s));const bl=SHIRT[(seed>>>5)%8];limb([-.15,.23,.01],[-.05,.232,.01],.062,shirt);limb([-.04,.225,.01],[.14,.23,.01],.066,bl);limb([.1,.222,.03],[.3,.215,.03],.05,bl);const ay=wv*(.12+.03*f);limb([-.13,.262,.07],[-.02-.04*wv,.292+ay,.05],.021,shirt);limb([-.02-.04*wv,.292+ay,.05],[-.015-.03*wv,.292+ay*1.5,.045],.018,skin);return}
    const hip=pose==='game'?.15:pose==='bath'?.16:sit?.2:.17,lean=(pose==='type'?.12:pose==='play'?.1:pose==='game'?-.12:pose==='stir'||pose==='work'?.12:0)*(1-wv);
    let nod=pose==='read'?.32+.04*Math.sin(t*.9+ph):pose==='type'?.12+.05*Math.sin(t*1.3+ph):pose==='play'?.12+.08*w:pose==='work'||pose==='stir'?.28:pose==='water'?.2:.02+.05*Math.sin(t*.8+ph),tw=pose==='talk'?.35*Math.sin(t*.7+ph):pose==='paint'?.15*Math.sin(t*.6):.06*Math.sin(t*.5+ph);
    nod*=1-wv;nod-=wv*.08;tw=tw*(1-wv)+wv*(-ry*.75);
    if(sit){const k=pose==='game'?.13:.12,g=pose==='game'?1:0;for(const q of [-1,1]){limb([q*.032,hip+.012,0],[q*.042,hip+.01,k],.031,tr);limb([q*.042,hip+.005,k],[q*.042,.03,k+(g?.07:.02)],.026,tr);limb([q*.042,.018,k+.015+.06*g],[q*.044,.018,k+.055+.06*g],.022,'#4b372b')}}
    else if(pose!=='bath')for(const q of [-1,1]){limb([q*.032,hip+.02,0],[q*.036,.04,0],.03,tr);limb([q*.036,.018,-.005],[q*.04,.018,.035],.022,'#4b372b')}
    const sy=hip+.13,sz=lean*.13;part('torso',0,hip-.005,0,lean,0,0,pose==='bath'?skin:shirt);
    const hy=hip+.147,hz=lean*.15,tilt=wv*.1*Math.sin(t*4);part('head',0,hy,hz,nod,tw,tilt,skin);part(hs,0,hy,hz,nod,tw,tilt,hc);
    const sl=pose==='bath'?skin:shirt,arm=(q,h)=>{if(q>0&&wv>0){const u=wv,k=Math.sin(t*9)*.035*u;h=[T.mix(h[0],.115+k,u),T.mix(h[1],sy+.15,u),T.mix(h[2],.05,u)]}
      const a=[q*.052,sy-.012,sz],up=q>0?wv:0,m=[(a[0]+h[0])/2+q*(.028+.02*up),(a[1]+h[1])/2-.03+.0*up,(a[2]+h[2])/2-.005];limb(a,m,.02,sl);limb(m,h,.0175,sl);limb([h[0],h[1]-.002,h[2]-.002],[h[0],h[1]+.002,h[2]+.006],.018,skin)};
    const held=wv<.5;
    if(pose==='type'){arm(-1,[-.035,.3+.008*Math.max(0,f),.17]);arm(1,[.035,.3+.008*Math.max(0,-f),.17])}
    else if(pose==='play'){arm(-1,[-.07+.03*w,.268+.012*Math.max(0,f),.185]);arm(1,[.07+.03*Math.sin(t*1.6),.268+.012*Math.max(0,-f),.185])}
    else if(pose==='read'){arm(-1,[-.05,.275,.11]);arm(1,[.05,.275,.11]);part('tool1',0,.3+.003*w,.125,-.55,Math.PI,0,null,1)}
    else if(pose==='paint'){const hx=.02+.035*Math.sin(t*1.9),yy=.36+.04*Math.sin(t*1.3);arm(1,[hx+.04,yy,.13]);arm(-1,[-.08,.25,.06]);if(held)part('tool0',hx+.04,yy,.145,1.1,0,-.2,null)}
    else if(pose==='water'){const tp=.18+.22*(.5+.5*Math.sin(t*.9));arm(1,[.03,.31,.13]);arm(-1,[-.02,.29,.12]);if(held)part('tool2',.02,.31,.155,tp,0,0,null)}
    else if(pose==='work'){const a=.05*Math.sin(t*2.6);arm(1,[.05,.315,.14+a]);arm(-1,[-.06,.31,.13])}
    else if(pose==='stir'){arm(1,[.055+.018*Math.cos(t*2.4),.375,.14+.018*Math.sin(t*2.4)]);arm(-1,[-.075,.22,.055]);if(held)part('tool0',.055+.018*Math.cos(t*2.4),.36,.15+.018*Math.sin(t*2.4),Math.PI-.15,0,0,null)}
    else if(pose==='write'){arm(1,[.05+.04*Math.sin(t*1.2),.4+.008*f,.12]);arm(-1,[-.075,.2,.02])}
    else if(pose==='shelve'){const u=.5+.5*Math.sin(t*.8);arm(1,[.05,.33+.1*u,.12]);arm(-1,[-.06,.26,.08]);part('tool1',-.05,.27,.1,.2,Math.PI,0,null,.8)}
    else if(pose==='game'){arm(-1,[-.028,.24+.004*f,.12]);arm(1,[.028,.24-.004*f,.12]);if(held)part('tool1',0,.24,.125,.9,0,0,null,.5)}
    else if(pose==='talk'){arm(1,[.1+.02*w,.32+.05*Math.max(0,Math.sin(t*1.1+ph)),.08]);arm(-1,[-.05,.23,.09])}
    else if(pose==='lift'){const u=smooth(-.5,.6,Math.sin(t*1.25)),y=.27+.27*u;arm(-1,[-.1,y,.06]);arm(1,[.1,y,.06]);if(wv<.15)part('bar',0,y,.075,0,0,0,null);else part('bar',0,.035,.16,0,0,0,null)}
    else if(pose==='look'){arm(1,[.03,.36,.12]);arm(-1,[-.03,.34,.12])}
    else if(pose==='film'){arm(1,[.05,.35+.004*w,.14]);arm(-1,[-.05,.33,.13])}
    else if(pose==='bath'){const u=.5+.5*Math.sin(t*1.7);arm(1,[.09,.27+.1*u,.07]);arm(-1,[-.09,.27+.1*(1-u),.07])}
    else if(pose==='tea'){const u=Math.max(0,Math.sin(t*.55+ph));arm(-1,[-.05,.23,.09]);arm(1,[.045-.02*u,.285+.075*u,.1])}
    else{arm(-1,[-.06,.2,.05]);arm(1,[.06,.2,.05])}};
  const folk=(o,t,wv)=>{RO=o.m.id;const s=o.h/.5,p=o.seed%63/10,j=Math.max(0,Math.sin(t*1.6+p))*.006+wv*.07*Math.abs(Math.sin(t*6+o.x*2.2));MP.compose(P1.set(o.x,o.y+j*s,o.z),QQ.setFromEuler(EE.set(0,.12*Math.sin(t*.5+p),.03*Math.sin(t*.9+p))),S1.set(s,s,s));
    ML.copy(MP);send('fbody',ML,o.c,RO);part('fhead',0,.317,0,.03*Math.sin(t*.7+p),.16*Math.sin(t*.4+p),0,SKIN[(o.seed>>>4)%6]);part('fhair',0,.317,0,.03*Math.sin(t*.7+p),.16*Math.sin(t*.4+p),0,HAIR[(o.seed>>>8)%6]);if(wv>.05){const a=2.75+.3*Math.sin(t*9+p);part('farm',.05,.3,.012,0,0,-a*wv,o.c)}};

  // ---------- dusk, the garden and the shell of the house ----------
  const skyM=keep(new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{uA:{value:1.6},uM:{value:V(.3,.5,.08)},uY:{value:.3},uX:{value:0},uT:uni.uT},vertexShader:'varying vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader:`precision highp float;varying vec2 vU;uniform float uA,uY,uX,uT;uniform vec3 uM;
    float h(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float n(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float ridge(float x,float s){return .55*n(vec2(x*2.1,s))+.3*n(vec2(x*4.7,s+3.))+.1*n(vec2(x*13.,s+7.));}
    float wood(float x,float s){return .012*abs(sin(x*46.+4.*n(vec2(x*9.,s))))*n(vec2(x*16.,s))+.016*n(vec2(x*42.,s));}
    void main(){vec2 p=vec2(vU.x*uA,vU.y);float y=(p.y-uY)/(1.-uY);
      vec3 c=mix(vec3(.86,.42,.24),vec3(.40,.27,.36),smoothstep(-.02,.22,y));c=mix(c,vec3(.060,.150,.340),smoothstep(.12,.50,y));c=mix(c,vec3(.012,.040,.130),smoothstep(.42,1.02,y));
      // stars, clouds, the moon
      vec2 g=p*58.,f=fract(g)-.5;float s=h(floor(g)),tw=.65+.35*sin(uT*(.6+s*2.)+s*50.);vec2 o=vec2(h(floor(g)+7.),h(floor(g)+3.))*.6-.3;c+=vec3(.85,.90,1.)*step(.935,s)*smoothstep(.10*(.5+8.*(s-.935)),0.,length(f-o))*tw*smoothstep(.25,.6,y);
      vec2 m=p-uM.xy;float d=length(m)/uM.z;vec3 mc=vec3(1.,.90,.70)*(.93-.13*smoothstep(.45,.62,n(m/uM.z*2.2+5.))-.06*n(m/uM.z*6.));
      c+=vec3(.95,.72,.48)*(.20*exp(-max(d-1.,0.)*1.1)+.07*exp(-max(d-1.,0.)*.28));c=mix(c,mc,smoothstep(1.,1.-.016/uM.z*.25,d));
      float cl=smoothstep(.52,.78,.6*n(vec2(p.x*1.5-uT*.006,p.y*9.))+.4*n(vec2(p.x*4.-uT*.011,p.y*21.)))*smoothstep(.10,.3,y)*(1.-smoothstep(.5,.85,y));c=mix(c,mix(vec3(.34,.30,.42),vec3(.85,.62,.48),exp(-d*.45)),cl*.42);
      // three hills, each with a line of trees
      float x=p.x+uX;float h1=uY+.215*ridge(x*.8+1.,1.)+.035+wood(x*.6,2.)*.4;c=mix(c,mix(vec3(.115,.170,.270),vec3(.33,.27,.32),smoothstep(h1,uY,p.y)*.7),smoothstep(.0016,-.0016,p.y-h1));
      x=p.x+uX*1.7;h1=uY+.155*ridge(x*.9+4.,5.)+.008+wood(x,6.);c=mix(c,mix(vec3(.052,.110,.170),vec3(.17,.20,.26),smoothstep(h1,uY,p.y)*.8),smoothstep(.0016,-.0016,p.y-h1));
      vec2 v=vec2(x,p.y)*vec2(30.,52.);float hs=h(floor(v)+9.);vec2 vf=fract(v)-.5;c+=vec3(1.,.62,.26)*step(.955,hs)*smoothstep(.13,.02,length(vf*vec2(1.,.8)))*smoothstep(0.,-.02,p.y-h1+.012)*.9;
      x=p.x+uX*2.6;h1=uY+.085*ridge(x*1.1+9.,11.)-.012+wood(x*.8,12.)*1.7;c=mix(c,mix(vec3(.020,.075,.105),vec3(.055,.125,.175),smoothstep(h1,uY-.01,p.y)),smoothstep(.0016,-.0016,p.y-h1));
      gl_FragColor=vec4(pow(c,vec3(1./2.2))+(h(gl_FragCoord.xy)-.5)/255.,1.);}`}));
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),skyM);sky.frustumCulled=false;sky.renderOrder=-9;scene.add(sky);

  const GRASS=7,gy=(x,z,W)=>{const a=Math.max(0,Math.abs(x-W/2)-W*.62),b=Math.max(0,z-.9),c=Math.max(0,-z-2);return -.2-.020*a*a/(1+.06*a)-.032*b*b/(1+.12*b)-.02*c*c/(1+.2*c)};
  const leafy=(b,x,y,z,R,n,seed,cs,sq=.86)=>{const q=mulberry(seed);cs=cs.map(rgb);need(b,n*4,n*6);for(let i=0;i<n;i++){const u=q()*2-1,a=q()*TAU,s=Math.sqrt(1-u*u),nx=s*Math.cos(a),ny=u,nz=s*Math.sin(a);if(nz<-.45||ny<-.8)continue;const r=R*(.84+.2*q()),X0=x+nx*r,Y0=y+ny*r*sq,Z0=z+nz*r,l=.075+.045*q(),w=l*.52,t=q()*TAU;
      // each leaf lies flat on the crown, a little lifted
      let tx=-nz,ty=0,tz=nx;const tl=Math.hypot(tx,tz)||1;tx/=tl;tz/=tl;const bx=ny*tz,by=nz*tx-nx*tz,bz=-ny*tx,c=Math.cos(t),d=Math.sin(t),ux=tx*c+bx*d+nx*.5,uy=ty*c+by*d+ny*.5,uz=tz*c+bz*d+nz*.5,vx=-tx*d+bx*c,vy=-ty*d+by*c,vz=-tz*d+bz*c,co=cs[q()*cs.length|0],k=.75+.35*q(),o=b.nv,C3=[co[0]*k,co[1]*k,co[2]*k].map(v=>Math.min(1,v));
      const NX=nx+(q()-.5)*.6,NY=ny+(q()-.5)*.6,NZ=nz+(q()-.5)*.6,NL=Math.hypot(NX,NY,NZ);
      vert(b,X0-ux*l,Y0-uy*l,Z0-uz*l,NX/NL,NY/NL,NZ/NL,C3,LEAFY,0);vert(b,X0+vx*w,Y0+vy*w,Z0+vz*w,NX/NL,NY/NL,NZ/NL,C3,LEAFY,0);vert(b,X0+ux*l,Y0+uy*l,Z0+uz*l,NX/NL,NY/NL,NZ/NL,C3,LEAFY,0);vert(b,X0-vx*w,Y0-vy*w,Z0-vz*w,NX/NL,NY/NL,NZ/NL,C3,LEAFY,0);
      const f=(vx*uy-vy*ux)*nz+(vy*uz-vz*uy)*nx+(vz*ux-vx*uz)*ny>0;for(const v of f?[0,1,2,0,2,3]:[0,2,1,0,3,2])b.i[b.ni++]=o+v}};
  const TREEC=['#3f7a5a','#4f8c5c','#2f6a58','#68a066'],crown=(b,x,y,z,s,seed,cs=TREEC)=>{const tips=[[0,.55,0,.62],[-.55,.2,.1,.5],[.55,.22,.05,.52],[-.25,.05,.35,.46],[.3,-.02,.33,.44],[-.1,.95,-.05,.44]];tips.forEach(([a,h,c,R],i)=>{bake(b,[[new THREE.SphereGeometry(R*.86*s,12,8),'#1f4a42',0,at(x+a*s,y+h*s,z+c*s,0,0,0,[1,.86,1])]],null,0);leafy(b,x+a*s,y+h*s,z+c*s,R*s,Math.round(230*Math.sqrt(s)),seed*13+i,cs)})};
  const tree=(b,x,z,s,seed,W,cs)=>{const y=gy(x,z,W);bake(b,[Y(.075*s,.13*s,1.25*s,x,y+.55*s,z,'#5a3d2c',0,0,0,.05,10),Y(.04*s,.06*s,.6*s,x-.2*s,y+1.2*s,z,'#5a3d2c',0,0,0,.6,7),Y(.04*s,.06*s,.6*s,x+.2*s,y+1.15*s,z,'#5a3d2c',0,0,0,-.6,7)],null,0);crown(b,x,y+1.45*s,z,s,seed,cs)};
  const fir=(b,x,z,s,W)=>{const y=gy(x,z,W);bake(b,[Y(.05*s,.08*s,.4*s,x,y+.2*s,z,'#4a3428'),...[0,1,2,3].map(i=>[new THREE.ConeGeometry((.52-.11*i)*s,.72*s,11),['#1d4a4c','#235457','#295f5f','#2f6a66'][i],0,at(x,y+(.62+.38*i)*s,z)])],null,0)};

  let W=6,H=4.6,GG=2,still=null,still2=null,glowM=null,blobM=null,signM=null;
  const EAVE=.42;
  const shell=(b,topY)=>{
    const D=1.34,tile='#7b7aa6',trim='#f0e2c4',wall='#5d8088';
    // the foundation and the outer walls rise first
    bake(b,[B(W+.62,.24,D+.55,W/2,-.12,-D/2+.02,'#9a8f82',0,0,0,0,.03),B(W+.44,.07,D+.42,W/2,-.015,-D/2+.02,'#cdbfa8')],null,1);
    sheet(b,1,[-GX,0,-D-.02],[W+2*GX,0,0],[0,H,0],[0,0,1],'#b98d68',CLAP);
    // the timber frame, seen while rooms are still missing
    {const n=Math.max(3,Math.round(W/1.05)),bars=[];for(let i=0;i<=n;i++)bars.push(B(.07,H,.016,.04+(W-.08)*i/n,H/2,-D-.008,'#8f6646',FACE,0,0,0,0));for(let i=0;i<n;i++)bars.push(B(Math.hypot(W/n,H*.5),.05,.012,W*(i+.5)/n,H*(i%2?.72:.28),-D-.010,'#9c7250',FACE,0,0,(i%2?-1:1)*Math.atan2(H*.5,W/n),0));bake(b,bars,null,1)}
    for(const s of [0,1]){const x=s?W+GX:-GX;sheet(b,1,[x,0,s?.0:-D],[0,0,s?-D:D],[0,H,0],[s?1:-1,0,0],wall,CLAP);beam(b,1,s?W:-GX,s?W+GX:0,0,H,-.12,.035,trim,0,.02);beam(b,1,s?W+.0:-GX,s?W+GX:0,0,H,-D,-.12,wall,0,.01)}
    bake(b,[B(W+2*GX+.1,.07,.1,W/2,H+.0,.02,trim),B(W+2*GX+.06,.05,.34,W/2,H+.01,-.15,'#8a6a50')],null,2);
    // the gable, with round shingles
    const apex=H+GG,slope=GG/(W/2+EAVE),half=y=>(apex-y)/slope,n=16;{const c=rgb(tile),s=b.nv;need(b,(n+1)*9,n*8*6);for(let j=0;j<=n;j++){const y=H+(GG-.02)*j/n,h=Math.min(half(y),W/2+GX);for(let i=0;i<=8;i++)vert(b,W/2+h*(i/4-1),y,-.31,0,0,1,c,SHINGLE,2)}for(let j=0;j<n;j++)for(let i=0;i<8;i++){const a=s+j*9+i;for(const v of [a,a+1,a+10,a,a+10,a+9])b.i[b.ni++]=v}}
    const len=Math.hypot(W/2+EAVE,GG)+.05,ang=Math.atan(slope),parts=[];
    for(const s of [-1,1]){const cx=W/2+s*(W/2+EAVE)/2,cy=H+GG/2,nx=s*Math.sin(ang),ny=Math.cos(ang),R=-s*ang;
      parts.push(B(len+.1,.13,D+.62,cx+nx*.1,cy+ny*.1,-D/2+.1,'#3b3a52',0,0,0,R,.03),B(len+.12,.05,D+.70,cx+nx*.185,cy+ny*.185,-D/2+.12,'#565270',0,0,0,R,.02),B(len+.06,.17,.05,cx-nx*.03,cy-ny*.03,.33,trim,0,0,0,R,.015),B(len+.06,.05,.30,cx-nx*.0,cy-ny*.0,.2,'#8a6a50',0,0,0,R,0));
      const k=Math.round(len/.2);for(let i=0;i<k;i++){const u=(i+.5)/k-.5,x=cx+Math.cos(R)*u*len,y=cy+Math.sin(R)*u*len;parts.push([new THREE.CylinderGeometry(.085,.085,.03,10,1,false,-Math.PI/2,Math.PI),trim,0,at(x-nx*.11,y-ny*.11,.33,0,0,0).multiply(at(0,0,0,0,0,R+Math.PI)).multiply(at(0,0,0,-Math.PI/2,0,0))]);if(i%2===0)parts.push(O(.032,x-nx*.215,y-ny*.215,.35,'#ffd58a',LIT,1,7))}}
    parts.push(B(.16,.34,.1,W/2,apex+.12,.33,trim),O(.075,W/2,apex+.36,.33,BRASS),Y(.008,.008,.42,W/2,apex+.6,.33,INK,0,0,0,0,5));
    // a window over the little boxes: a wide fan of light where there is space for it, with a cat on the sill, else a small round one
    const open=apex-topY,wr=clamp(open*.23,.14,.34);if(open>.95){const R=clamp(open*.38,.36,.62),wy=topY+open*.16,arc=(q,d,c,k,z)=>parts.push([new THREE.CylinderGeometry(q,q,d,36,1,false,Math.PI/2,Math.PI),c,k,at(W/2,wy,z,Math.PI/2)]);
      arc(R*1.17,.07,trim,0,-.28);arc(R,.04,'#ff9d33',LIT,-.25);arc(R*.34,.05,trim,0,-.235);arc(R*.26,.06,'#ff9d33',LIT,-.23);
      for(let i=1;i<6;i++){const a=i/6*Math.PI;parts.push(B(.022,R*.72,.03,W/2+Math.cos(a)*R*.66,wy+Math.sin(a)*R*.66,-.222,trim,0,0,0,a-Math.PI/2,0))}
      parts.push(B(R*2.6,.07,.2,W/2,wy-.03,-.2,trim));const cx=W/2+R*.5,ink='#33263c';parts.push(O(.075,cx,wy+.085,-.14,ink,0,[.85,1.25,.7],12),O(.052,cx-.012,wy+.205,-.13,ink,0,1,12),[new THREE.ConeGeometry(.02,.045,5),ink,0,at(cx-.042,wy+.255,-.13,0,0,.2)],[new THREE.ConeGeometry(.02,.045,5),ink,0,at(cx+.018,wy+.255,-.13,0,0,-.2)],O(.02,cx+.09,wy+.03,-.13,ink,0,[3.2,.8,1],8));
      glows.push([W/2,wy+R*.45,.02,R*4.4,...rgb('#ffa94e'),.30,2])}
    else{const wy=topY+open*.40;parts.push([new THREE.CylinderGeometry(wr*1.24,wr*1.24,.06,28),trim,0,at(W/2,wy,-.28,Math.PI/2)],[new THREE.CylinderGeometry(wr,wr,.03,28),'#ff9d33',LIT,at(W/2,wy,-.25,Math.PI/2)],B(wr*2,.022,.03,W/2,wy,-.23,trim,0,0,0,0,0),B(.022,wr*2,.03,W/2,wy,-.23,trim,0,0,0,0,0),B(wr*2.5,.05,.12,W/2,wy-wr*1.22,-.22,trim))}
    // chimney
    const cx=W*.79,cy=apex-Math.abs(cx-W/2)*slope;parts.push(B(.34,1.1,.36,cx,cy+.32,-.55,'#a35a43',0,0,0,.03,.02),B(.42,.08,.44,cx-.015,cy+.88,-.55,trim),Y(.06,.075,.16,cx-.08,cy+1.0,-.55,TERRA,0,0,0,0,10),Y(.06,.075,.16,cx+.09,cy+1.0,-.55,TERRA,0,0,0,0,10));
    bake(b,parts,null,2);chim=[cx+.07,cy+1.12,-.55]};
  let chim=[0,0,0];
  const garden=()=>{const b=newBuf(),q=mulberry(12);
    // the lawn
    const x0=-15,x1=W+15,z0=-16,z1=9,nx=60,nz=44,s=b.nv,c=rgb('#5b8f4a');need(b,(nx+1)*(nz+1),nx*nz*6);for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+(x1-x0)*i/nx,z=z1+(z0-z1)*(j/nz)**1.2,y=gy(x,z,W),e=.05,a=(gy(x-e,z,W)-gy(x+e,z,W))/(2*e),d=(gy(x,z-e,W)-gy(x,z+e,W))/(2*e),l=Math.hypot(a,1,d);vert(b,x,y,z,a/l,1/l,d/l,c,GRASS,0)}
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=s+j*(nx+1)+i;for(const v of [a,a+1,a+nx+2,a,a+nx+2,a+nx+1])b.i[b.ni++]=v}
    // stepping stones from the middle of the house to the front left
    for(let i=0;i<26;i++){const u=i/25,z=.55+u*5.6,x=W*.42-1.1*Math.sin(u*2.6)-u*1.5+(i%2?.13:-.13);bake(b,[[new THREE.CylinderGeometry(.15+.04*q(),.17+.04*q(),.05,9),['#a79c8c','#b8ab98','#968d82'][i%3],0,at(x,gy(x,z,W)+.012,z,0,q()*3,0,[1.25,1,.8])]],null,0)}
    tree(b,-1.6,-1.5,1.32,3,W);tree(b,W+1.55,-1.9,1.25,8,W,['#3a705c','#4b8362','#2b6055','#5f9468']);fir(b,-3.6,-3.4,1.7,W);fir(b,-4.6,-4.2,1.35,W);fir(b,W+3.1,-3.6,1.7,W);fir(b,W+4.1,-4.6,1.4,W);
    for(const [x,z,R,k] of [[-.5,.1,.30,1],[-.95,.28,.22,2],[W+.5,.08,.32,3],[W+.98,.3,.2,4],[W*.93,.5,.14,5]]){bake(b,[[new THREE.SphereGeometry(R*.88,10,7),'#1f4a42',0,at(x,gy(x,z,W)+R*.6,z)]],null,0);leafy(b,x,gy(x,z,W)+R*.6,z,R,120,40+k,['#4f8c5c','#5f9a5e','#3f7a5a'])}
    for(let i=0;i<9;i++){const x=W+.9+i*.62,z=.3+i*.06,y=gy(x,z,W);bake(b,[...[-.2,-.07,.07,.2].map(d=>B(.07,.36,.022,x+d,y+.2,z,CREAM,0,0,0,0,.012)),B(.62,.035,.02,x,y+.12,z-.02,CREAM,0,0,0,0,0),B(.62,.035,.02,x,y+.27,z-.02,CREAM,0,0,0,0,0)],null,0)}
    for(let i=0;i<7;i++){const x=-1.6-i*.62,z=.25+i*.05,y=gy(x,z,W);bake(b,[...[-.2,-.07,.07,.2].map(d=>B(.07,.36,.022,x+d,y+.2,z,CREAM,0,0,0,0,.012)),B(.62,.035,.02,x,y+.12,z-.02,CREAM,0,0,0,0,0),B(.62,.035,.02,x,y+.27,z-.02,CREAM,0,0,0,0,0)],null,0)}
    // a lamp by the path
    {const x=-.62,z=1.0,y=gy(x,z,W);bake(b,[Y(.018,.028,1.15,x,y+.57,z,INK,0,0,0,0,8),Y(.07,.085,.06,x,y+.03,z,INK),Y(.075,.05,.17,x,y+1.22,z,'#ffd88f',LIT,0,0,0,6),[new THREE.ConeGeometry(.12,.1,6),INK,0,at(x,y+1.35,z)],Y(.055,.055,.025,x,y+1.13,z,INK)],null,0);lampAt=[x,y+1.22,z]}
    // low flowers along the foundation
    for(let i=0;i<Math.round(W*3.2);i++){const x=-.1+(W+.2)*(i+q()*.7)/Math.round(W*3.2),z=.42+q()*.12,y=gy(x,z,W),R=.09+q()*.05;leafy(b,x,y+R*.6,z,R,26,300+i,['#4f8c5c','#6aa35f','#3f7a5a']);const c=['#f0a6b8','#f7ead0','#c9a3d8','#f2c25a'][q()*4|0];for(let k=0;k<4;k++)bake(b,[O(.02+q()*.012,x+(q()-.5)*R*1.6,y+R*(.9+q()*.7),z+R*(.3+q()*.6),c,0,1,5)],null,0)}
    // flowers and grass
    const gr=['#5f9a56','#4a8450','#7bb062','#3d744c'].map(rgb),fl=['#f7ead0','#f0a6b8','#f2c25a','#ec8a68'];need(b,3*2600,3*2600);
    for(let i=0;i<1500;i++){const z=.35+q()*q()*5.5,x=-6+q()*(W+12),y=gy(x,z,W),h=.07+q()*.13,l=(q()-.5)*.08,c=gr[q()*4|0],o=b.nv;vert(b,x-.012,y,z,0,.8,.6,c,LEAFY,0);vert(b,x+.012,y,z,0,.8,.6,c,LEAFY,0);vert(b,x+l,y+h,z+.02,0,.8,.6,c,LEAFY,0);b.i[b.ni++]=o;b.i[b.ni++]=o+1;b.i[b.ni++]=o+2}
    for(let i=0;i<70;i++){const z=.4+q()*q()*4.4,x=-4+q()*(W+8),y=gy(x,z,W),h=.1+q()*.09,s=.035+q()*.018,c=fl[q()*4|0];bake(b,[B(.007,h,.007,x,y+h/2,z,LEAF,LEAFY,0,0,0,0),O(s,x,y+h,z,c,0,[1,.6,1],6),O(s*.45,x,y+h+s*.45,z,'#e2a53a',0,1,5)],null,0)}
    return b};
  let lampAt=[0,0,0];

  // Soft lights in the air and soft shadows under things, both as small flat pictures.
  const cards=(list,mat,quad)=>{const g=new THREE.InstancedBufferGeometry(),n=list.length;g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);const a=new Float32Array(n*4),c=new Float32Array(n*4),o=new Float32Array(n);list.forEach((l,i)=>quad(l,i,a,c,o));
    g.setAttribute('aA',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aB',new THREE.InstancedBufferAttribute(c,4));g.setAttribute('aR',new THREE.InstancedBufferAttribute(o,1));g.instanceCount=n;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;scene.add(m);return m};
  const glowMat=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:uni,vertexShader:`attribute vec4 aA,aB;attribute float aR;varying vec2 vU,vQ;varying vec4 vC;varying vec4 vR;${MOVE}void main(){vU=position.xy;vQ=aA.xy+position.xy*aA.w*.5;vR=aR<2.5?vec4(-99.,-99.,999.,999.):R(aR,1.);float on=aR<.5?1.:R(aR,0.).w;vC=aB;vC.a*=on*(.94+.06*sin(uT*3.1+aA.x*7.));vec4 p=viewMatrix*vec4(place(aA.xyz,aR),1.);p.xy+=position.xy*aA.w*.5;p.z+=.12;gl_Position=projectionMatrix*p;}`,
    fragmentShader:'varying vec2 vU,vQ;varying vec4 vC,vR;void main(){float d=dot(vU,vU);vec2 q=min(vQ-vR.xy,vR.xy+vR.zw-vQ);if(d>1.||min(q.x,q.y)<0.)discard;float g=(1.-d);g*=g*(.35+.65*g*g);gl_FragColor=vec4(vC.rgb*vC.rgb*g*vC.a,1.);}'}));
  const blobMat=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:uni,vertexShader:`attribute vec4 aA,aB;attribute float aR;varying vec2 vU;varying float vC;${MOVE}void main(){vU=position.xy;vC=aB.z;gl_Position=projectionMatrix*viewMatrix*vec4(place(aA.xyz+vec3(position.x*aB.x,0.,-position.y*aB.y),aR),1.);}`,
    fragmentShader:'varying vec2 vU;varying float vC;void main(){float d=length(vU);if(d>1.)discard;float g=1.-d;gl_FragColor=vec4(.07,.03,.015,vC*g*g*(3.-2.*g));}'}));
  const signMat=keep(new THREE.ShaderMaterial({transparent:true,uniforms:uni,vertexShader:`attribute float aR;attribute vec2 aP;uniform vec2 uNear;varying vec2 vU;varying float vO;${MOVE}void main(){vU=uv;vO=R(aR,0.).w;vec3 p=position;p.xy=aP+(p.xy-aP)*(abs(aR-uNear.y)<.5?0.:uNear.x);gl_Position=projectionMatrix*viewMatrix*vec4(place(p,aR),1.);}`,
    fragmentShader:'uniform sampler2D uSign;varying vec2 vU;varying float vO;void main(){vec4 c=texture2D(uSign,vU);gl_FragColor=vec4(c.rgb*mix(.35,1.,clamp(vO,0.,1.))*(1.+.08*max(0.,vO-1.)),c.a);}'}));

  // ---------- putting it together ----------
  const monthName=(k,o='long')=>new Date(k*864e5).toLocaleDateString('en-US',{timeZone:'UTC',month:o,...dated});
  const groups=unit==='day'?P.days:unit==='week'?P.weeks:T.stats(P).months;
  const groupName=g=>unit==='day'?T.date(g.k,{weekday:'long',month:'short'}):unit==='week'?T.range(Math.max(P.from,g.k),Math.min(P.last,g.k+6)):monthName(g.k),groupShort=g=>unit==='day'?T.date(g.k,{weekday:'long',month:undefined,day:undefined}):unit==='week'?groupName(g):monthName(g.k);
  // Quiet colours for the sessions beyond the first six, and for months. None is close to one of the six.
  const SMALL=['#88a67a','#a288b4','#c08f78','#7f9ab4','#b3a36c','#a5738a','#8db3a6','#c7b491'],MONTHC=['#a9c7c9','#c6b2d2','#e2bd9a','#b7cba2','#dda99d','#adb8d8'];
  let hoverF=null,mode='s',cells=[],cubs=[],all=[],byId=new Map(),hoverId=0,focus=0,born=T.reduced||again?99:0,rush=1,shadowDue=2;
  const key=new THREE.DirectionalLight('#fff',1);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0012;key.shadow.normalBias=.035;key.shadow.radius=2.2;scene.add(key,key.target);

  const colorOf=s=>{const c=T.color(P,s);return c===T.other?SMALL[hash(s*7+3)%SMALL.length]:c};
  const area=()=>(unit==='day'?22:unit==='week'?25:33)*(phone()?.62:1);
  const drop=o=>{if(o){scene.remove(o);o.geometry.dispose()}};
  let bodyAsp=1.35;const people_=groups.map(g=>new Set(g.rows.map(x=>x.s)).size),crowd=people_.reduce((a,b)=>a+b,0)>FOLK?Math.max(10,Math.floor(FOLK/groups.length)):1e9,left=people_.some(n=>n>crowd);   // crowd: how many people one room shows at most
  const compose=()=>{
    const list=(mode==='s'?P.sessions.map(s=>({s:s.k,k:s.k,g:s})):groups.map(g=>({k:g.k,g}))).map(o=>({...o,v:val(o.g)})).filter(o=>o.g.t>0||o.v>0).sort((a,b)=>b.v-a.v);
    if(mode==='s'&&extra){const l=list.splice(MOST).map(o=>o.g),o={k:'rest',rest:l.length,g:l.reduce((a,s)=>{a.t+=s.t;a.c+=s.c;for(const x of s.rows)a.rows.push(x);return a},{t:0,c:0,rows:[]})};o.v=val(o.g);const i=list.findIndex((a,i)=>i&&a.v<o.v);list.splice(i<0?list.length:i,0,o)}
    const tot=list.reduce((a,o)=>a+o.v,0),K=area()/tot,want=list.map(o=>Math.max(LEAST,o.v*K));let n=mode==='s'?want.findIndex((a,i)=>a<.275||i>=18):want.findIndex((a,i)=>a<.5&&i>0);if(n<0)n=list.length;
    let R,A;
    // The attic can be too full for its roof: then its largest rooms move down into the house, and every room keeps its true size.
    for(;;n=Math.min(want.length,n+3)){R=packRooms(want.slice(0,n),bodyAsp);A=packAttic(want.slice(n),R.W,phone()?.30:want.length-n<60?.262:.29);if(A)break}W=R.W;H=R.H;GG=A.G;
    const top=A.top||0;uni.uW.value.set(.055,.95,.4,.014);uni.uV.value.set(.035,.8,1.9,0);uni.uSpill.value.set(0,W,1,0);
    buf=newBuf();blobs=[];glows=[];people=[];movers=[];cells=[];cubs=[];byId=new Map();
    const th=mode==='s'?themes(list.slice(0,n).map(o=>o.s)):[];
    list.slice(0,n).forEach((o,i)=>{const c=R.cells[i];cells.push(Object.assign(o,{id:3+i,x:c.x,y:c.y,w:c.w,h:c.h,in:c.in,cut:c.cut,wall:mode==='s'?o.rest?'#a9bcc0':colorOf(o.s):MONTHC[i%MONTHC.length],theme:o.rest?'store':th[i],seed:hash('r'+o.k),folk:[],D:i===0&&mode==='s'?DH:D0,want:want[i]}))});
    list.slice(n).forEach((o,i)=>{const c=A.cells[i];cubs.push(Object.assign(o,{id:3+n+i,x:c.x,y:H+c.y,w:c.w,h:c.h,in:{...c.in,y:H+c.in.y},cub:true,folk:[],wall:mode==='s'?o.rest?'#a9bcc0':colorOf(o.s):MONTHC[(n+i)%MONTHC.length],seed:hash('r'+o.k),D:Math.min(.26,2.4*Math.min(c.in.w,c.in.h)),want:want[n+i]}))});
    all=[...cells,...cubs];for(const m of all)byId.set(m.id,m);
    shell(buf,H+top);
    // In a month everyone stands together, and how large a person stands is what their session used there: one scale for the whole house.
    if(mode==='g'){for(const m of all)m.list=[...m.g.rows.reduce((a,x)=>a.set(x.s,(a.get(x.s)||0)+val(x)),new Map())].sort((a,b)=>b[1]-a[1]).slice(0,crowd);
      // a box too low for the smallest person stays empty
      const homes=all.filter(m=>m.in.h>.12&&m.in.w>.09);for(const m of all){m.steps=[];m.folk=[]}
      let share=Math.min(.46,...homes.map(m=>(m.in.h*.93)**2*.44/(K*(m.list[0][1]||1))));while(share>.02&&!homes.every(m=>stand(m,share*K)))share*=.94;for(const m of all)for(const f of m.folk)f.c=colorOf(f.s)}
    cells.forEach((m,i)=>{const I=m.in,D=m.D,xr=m.cut?m.cut.x:I.x+I.w,wall='#efe2c8',fl='#c4935a';
      sheet(buf,m.id,[I.x,I.y,-D],[I.w,0,0],[0,I.h,0],[0,0,1],m.wall,WALL);sheet(buf,m.id,[I.x,I.y,-D],[0,0,D],[0,I.h,0],[1,0,0],m.wall,SIDE);
      const y0=m.cut?m.cut.h:I.y;sheet(buf,m.id,[I.x+I.w,y0,0],[0,0,-D],[0,I.y+I.h-y0,0],[-1,0,0],m.wall,SIDE);
      sheet(buf,m.id,[I.x,I.y,0],[xr-I.x,0,0],[0,0,-D],[0,1,0],'#ffffff',FLOOR);sheet(buf,m.id,[I.x,I.y+I.h,-D],[I.w,0,0],[0,0,D],[0,-1,0],'#ffffff',CEIL);
      if(m.cut)sheet(buf,m.id,[m.cut.x-.003,I.y,-D],[0,0,D-.02],[0,m.cut.h-I.y,0],[-1,0,0],m.wall,SIDE);
      beam(buf,m.id,m.x,xr===I.x+I.w?m.x+m.w:xr,m.y,I.y-.001,-D,0,fl,FACE);beam(buf,m.id,m.x,I.x-.001,I.y,m.y+m.h,-D,-.004,wall);beam(buf,m.id,I.x+I.w+.001,m.x+m.w,y0,m.y+m.h,-D,-.004,wall);beam(buf,m.id,I.x,I.x+I.w,I.y+I.h+.001,m.y+m.h,-D,-.008,wall);
      if(mode==='s'){if(i===0&&I.w>2&&I.h>2){m.pat=THEMES[m.theme].pat;m.tile=2;m.lamps=Math.max(1,Math.round(I.w/2.3));m.lampY=I.h*.62;hall(m)}else furnish(m)}
      else crowdRoom(m)});
    cubs.forEach(m=>{const I=m.in,D=m.D,e='#51405a',o=[0,0,0];m.pat=0;m.tile=0;m.lamps=1;m.lampY=I.h*.8;
      const back=[[1,I.x,I.y,-D,I.w,0,0,0,I.h,0,0,0,1]];sheet(buf,m.id,[I.x,I.y,-D],[I.w,0,0],[0,I.h,0],[0,0,1],m.wall,CUB,9);sheet(buf,m.id,[I.x,I.y,-D],[0,0,D+.03],[0,I.h,0],[1,0,0],m.wall,CUB,9);sheet(buf,m.id,[I.x+I.w,I.y,.03],[0,0,-D-.03],[0,I.h,0],[-1,0,0],m.wall,CUB,9);sheet(buf,m.id,[I.x,I.y,.03],[I.w,0,0],[0,0,-D-.03],[0,1,0],m.wall,CUB,9);sheet(buf,m.id,[I.x,I.y+I.h,-D],[I.w,0,0],[0,0,D+.03],[0,-1,0],m.wall,CUB,9);
      // the frame of the box, one flat ring
      for(const [x,y,w,h] of [[m.x,m.y,m.w,CW],[m.x,I.y+I.h,m.w,CW],[m.x,I.y,CW,I.h],[I.x+I.w,I.y,CW,I.h]])sheet(buf,m.id,[x,y,.03],[w,0,0],[0,h,0],[0,0,1],e,0,9);
      if(mode==='g')crowdBox(m);else if(Math.min(I.w,I.h)>.085){const l=['c0','c1','c2','c3','c4','c5','c6','c7','c8','c9','c10','c11'],n=l[m.seed%l.length],s=Math.min(I.w/.27,I.h/.23,1.7);setDown(m,n,I.w/2,.001,-D*.42,{s,floor:false,ry:.15});if(I.w>.5*s)setDown(m,l[(m.seed>>>5)%l.length],I.w*.5+.24*s,.001,-D*.45,{s:s*.9,floor:false})}
      if(Math.min(I.w,I.h)>.05)glow(m,I.w/2,I.h*.6,.0,Math.max(I.w,I.h)*1.7,'#ffc070',.16)});
    // the shelf they stand on; a few boxes get a proper cabinet around them
    if(cubs.length){const x0=Math.min(...cubs.map(c=>c.x)),x1=Math.max(...cubs.map(c=>c.x+c.w)),y0=H+.1,y1=H+top,c='#f1e4c8',o=[B(x1-x0+.24,.06,.16,(x0+x1)/2,H+.07,.0,c)];
      if(cubs.length<60&&(x1-x0)/2+.12<(GG-top-.03)/(GG/(W/2+EAVE))+.12){for(const x of [x0-.045,x1+.045])o.push(B(.075,y1-y0+.02,.13,x,(y0+y1)/2,-.0,c));o.push(B(x1-x0+.3,.055,.18,(x0+x1)/2,y1+.03,.01,c),B(x1-x0+.18,.04,.12,(x0+x1)/2,y1+.075,.0,'#c9955c'))}
      bake(buf,o,null,2)}
    drop(still2);still2=new THREE.Mesh(toMesh(garden()),solid);still2.frustumCulled=false;still2.receiveShadow=true;still2.customDepthMaterial=depth;scene.add(still2);
    glows.push([...lampAt,1.7,...rgb('#ffc777'),.42,0]);
    drop(still);still=new THREE.Mesh(toMesh(buf),solid);still.frustumCulled=false;still.castShadow=still.receiveShadow=true;still.customDepthMaterial=depth;scene.add(still);
    for(const m of [glowM,blobM])drop(m);
    blobM=cards(blobs,blobMat,([x,y,z,w,d,id,a],i,A,B,O)=>{A.set([x,y,z,0],i*4);B.set([w/2,d/2,a,0],i*4);O[i]=id});blobM.renderOrder=2;
    glowM=cards(glows,glowMat,([x,y,z,s,r0,g0,b0,a,id],i,A,B,O)=>{A.set([x,y,z,s],i*4);B.set([r0,g0,b0,a],i*4);O[i]=id});glowM.renderOrder=5;
    // where every room is, for the shader
    RT.fill(0);const row=(j,i,a)=>RT.set(a,(j*RN+i)*4);row(0,1,[W/2,0,1,1]);row(0,2,[W/2,H,1,1]);
    for(const m of all){m.z=1;m.zT=1;m.ox=m.oy=m.oz=0;m.lit=1;m.hv=0;m.wv=0;row(0,m.id,[m.x+m.w/2,m.y,1,1]);row(1,m.id,[m.in.x,m.in.y,m.in.w,m.in.h]);row(3,m.id,[0,0,0,m.tile]);row(4,m.id,[m.lamps,m.lampY,m.pat,m.D])}
    const l=[...cells].sort((a,b)=>(a.y+a.x*.12)-(b.y+b.x*.12));l.forEach((m,i)=>m.delay=.28+i/l.length*.95);cubs.forEach((m,i)=>m.delay=1.72+.55*i/cubs.length);
    const ctr=V(W/2,(H+GG)/2-.3,-.6);key.position.copy(ctr).add(V(-5.2,6.2,6.0));key.target.position.copy(ctr);const z=Math.max(W,H+GG)*.62;Object.assign(key.shadow.camera,{left:-z,right:z,top:z,bottom:-z,near:1,far:20});key.shadow.camera.updateProjectionMatrix();key.updateMatrixWorld();key.target.updateMatrixWorld();
    for(const k in live){live[k].n=0;live[k].m.count=0}shadowDue=2;measure()};

  // ---------- the words on the page ----------
  const grown=o=>o.g.rows.reduce((a,x)=>x.d<=ui.until?a+val(x):a,0);
  const ui=T.calm(el,P,{say:by=>{const f=by==='cost'&&gratis,more=by==='cost'&&!f?'cost more':'used more tokens',b=f?'All of it was free, so bigger':'Bigger';return mode==='g'?`Everyone is a session. ${b} people and rooms ${more}.${left?` Each room shows its ${crowd} biggest.`:''}`:`${b} rooms ${more}. ${T.press} one to look in.${extra?` The ${T.many(extra,'smallest session','smallest sessions')} share one.`:''}`},
    pairs:[['Rooms',[['s','Sessions'],['g',{day:'Days',week:'Weeks',month:'Months'}[unit]]],'s',k=>{mode=k;ui.words();restack()}]],
    change(){restack()},show(){grow()},
    day(){const k=T.stats(P)[paid()?'bigDayCost':'bigDay'],g=P.days.find(d=>d.k===k.k);const m=mode==='g'&&cells.find(m=>m.g.rows.some(r=>r.d===k.k));if(m)look(m.id,true);T.card({title:T.date(g.k,{weekday:'long',...dated}),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:T.sessionItems(g),close:m?home:undefined})},
    session(){if(mode!=='s'){mode='s';ui.set[0]('s');ui.words();restack()}look(all[0].id)}});
  const restack=()=>{T.close();focus=0;el.classList.remove('close');hoverId=0;hoverF=null;tip.hidden=true;compose();grow();size1();if(!T.reduced){born=0;rush=1.7}};
  let partial=false;
  const grow=()=>{const p=ui.until<P.last;if(p!==partial){partial=p;signs()}for(const m of all){m.zT=ui.until>=P.last?1:m.v>0?Math.sqrt(Math.max(0,grown(m)/m.v)):m.g.rows[0].d<=ui.until?1:0}};
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  // The smallest rooms and people are drawn a little larger than their share, or nobody could see them. They say so.
  const tiny=o=>o.want?o.want<=LEAST:o.h<=.1,OVER='drawn larger than its share';
  const nameOf=m=>mode==='s'?m.rest?T.many(m.rest,'small session'):T.full(m.s):groupName(m.g);

  // ---------- signs over the largest rooms ----------
  let ppu=100;
  const signs=()=>{drop(signM);signM=null;uni.uSign.value?.dispose();uni.uSign.value=null;const max=phone()?4:7,list=[];
    const X=document.createElement('canvas').getContext('2d'),U=2.5;
    const seen=new Set();for(const m of cells){if(list.length>=max)break;const big=m===cells[0],f0=phone()?(big?14:12.5):big?17:14,wpx=(m.cut?m.in.w:m.w)*ppu;if(wpx<(phone()?64:cells[0].cut?50:82))continue;
      let fs=f0;const f=w=>`${w} ${fs}px "Instrument Sans",Arial`,aw=(X.font=f(700),X.measureText(money(m.v)).width);
      // Next to a hall that fills the house the rooms are narrow: their signs may be a little wider and sit on the beam above.
      // A name on one line with its amount; else the amount below it; else the name on two lines; else no sign
      const n=mode==='s'?m.rest?nameOf(m):tame(T.name(m.s)):groupShort(m.g),tower=cells[0].cut&&!big?(phone()?20:40):0,full=Math.min(wpx-(phone()?2:10),big?460:340)-22+tower,least=phone()?11.5:12.5,wide=t=>X.measureText(t).width;if(seen.has(n))continue;let am=partial?'':money(m.v),lines=[n];
      const tall=m.in.h*ppu,most=tower?2:tall<78?1:2,more=tower?2:tall<112?1:tall<128?2:3,amount=am;X.font=f(600);
      if(wide(n)>full-(am?aw+10:0)){am='';while(fs>least&&wide(n)>full){fs-=.5;X.font=f(600)}if(wide(n)>full){if(most<2)continue;const gap=CJK.test(n)&&!n.includes(' ')?'':' ',w=gap?n.split(gap):[...n];let best=null;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(gap),b=w.slice(i).join(gap),q=Math.max(wide(a),wide(b));if(!best||q<best[0])best=[q,a,b]}if(!best||best[0]>full)continue;lines=best.slice(1)}
        // the amount goes on a line of its own where the room is tall enough
        if(amount&&lines.length<more)lines.push(amount)}
      const tw=Math.max(...lines.map(wide)),pad=tower?7:11,w=tw+pad*2+(am?aw+10:0),h=(1+(lines.length-1)*1.14)*fs+11;seen.add(n);list.push({m,lines,am,w,h,fs,pad,own:!am&&lines.length>1&&lines[lines.length-1]===amount,up:tower?.34:0})}
    if(!list.length)return;const c=document.createElement('canvas'),x=c.getContext('2d'),dpr=Math.min(2,devicePixelRatio)*U/1.6;c.width=Math.ceil(Math.max(...list.map(l=>l.w))*dpr);c.height=Math.ceil(list.reduce((a,l)=>a+l.h+2,0)*dpr);x.scale(dpr,dpr);x.textBaseline='middle';
    const pos=[],uv=[],room=[],pin=[],ix=[];let y=0;for(const l of list){x.fillStyle='#5a3d28';x.beginPath();rr(x,0,y,l.w,l.h,6);x.fill();x.fillStyle='#f8ecd2';x.beginPath();rr(x,1.5,y+1.5,l.w-3,l.h-4,4.5);x.fill();x.fillStyle='#2c2118';x.font=`600 ${l.fs}px "Instrument Sans",Arial`;l.lines.forEach((q,i)=>{if(l.own&&i===l.lines.length-1)x.font=`700 ${l.fs}px "Instrument Sans",Arial`;x.fillText(q,l.lines.length>1?l.w/2-x.measureText(q).width/2:l.pad,y+l.h/2+(i-(l.lines.length-1)/2)*l.fs*1.14)});x.font=`700 ${l.fs}px "Instrument Sans",Arial`;x.fillText(l.am,l.w-l.pad-x.measureText(l.am).width,y+l.h/2);
      const m=l.m,W2=l.w/ppu/2,H2=l.h/ppu,cx=m.cut?m.in.x+m.in.w/2:Math.min(m.x+m.w/2,cells[0].cut&&m!==cells[0]?m.x+m.w-W2-.03:1e9),yt=m.y+m.h-.03+(l.up?H2*l.up:Math.min(H2*.28,.075)),o=pos.length/3,n=6;for(let i=0;i<=n;i++){const u=i/n;pos.push(cx-W2+2*W2*u,yt-H2,.09,cx-W2+2*W2*u,yt,.09);const a=u*l.w*dpr/c.width;uv.push(a,1-(y+l.h)*dpr/c.height,a,1-y*dpr/c.height);room.push(m.id,m.id);pin.push(cx,yt,cx,yt);if(i<n)ix.push(o+i*2,o+i*2+2,o+i*2+3,o+i*2,o+i*2+3,o+i*2+1)}y+=l.h+2}
    const t=new THREE.CanvasTexture(c);t.anisotropy=8;uni.uSign.value=t;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('aR',new THREE.Float32BufferAttribute(room,1));g.setAttribute('aP',new THREE.Float32BufferAttribute(pin,2));g.setIndex(ix);signM=new THREE.Mesh(g,signMat);signM.frustumCulled=false;signM.renderOrder=4;scene.add(signM)};
  const rr=(x,a,b,w,h,r)=>{x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};

  // ---------- the camera ----------
  const wonk=(x,y,o)=>{const a=uni.uW.value,b=uni.uV.value;o.x=x+a.x*(Math.sin(y*a.y+a.z)-Math.sin(a.z))+a.w*y;o.y=y+b.x*Math.sin(o.x*b.y+b.z);return o},unwonk=(X,Y,o)=>{const a=uni.uW.value,b=uni.uV.value,y=Y-b.x*Math.sin(X*b.y+b.z);o.y=y;o.x=X-a.x*(Math.sin(y*a.y+a.z)-Math.sin(a.z))-a.w*y;return o};
  const YAW0=-.10,PIT0=.045,rest={x:0,y:0,z:0,d:20,ox:0,oy:0,yaw:YAW0,pit:PIT0},goal={...rest},now={...rest},from={...rest},drag={yaw:0,pit:0,vy:0,vp:0,on:null,zoom:1,zx:0,zy:0},lean={x:0,y:0,tx:0,ty:0};let fly=1,flyT=.95;
  const pv=V(),free={l:0,r:1,t:0,b:1};
  const setCam=(c,w,h)=>{const cp=Math.cos(c.pit);cam.position.set(c.x+Math.sin(c.yaw)*cp*c.d,c.y+Math.sin(c.pit)*c.d,c.z+Math.cos(c.yaw)*cp*c.d);cam.lookAt(c.x,c.y,c.z);cam.near=Math.max(.2,c.d*.35);cam.far=c.d+70;cam.setViewOffset(w,h,c.ox,c.oy,w,h);cam.updateMatrixWorld()};
  // Finds how far back to stand, and how far to shift the picture, so that the house fills the room the words leave.
  const measure=()=>{const w=el.clientWidth||1,h=el.clientHeight||1,small=w<=760,hd=ui.head.getBoundingClientRect(),q=el.getBoundingClientRect();
    const hb=hd.bottom-q.top;Object.assign(free,small?{l:3,r:w-3,t:hb+8,b:h-(w<=560?122:96)}:{l:w*.275,r:w-w*.022,t:58,b:h-h*.052});
    Object.assign(rest,{x:W/2,y:(H+GG)/2,z:-.4,yaw:YAW0,pit:PIT0,ox:0,oy:0,d:rest.d||20});const pts=[[-EAVE-.1,H-.35,.3],[W+EAVE+.1,H-.35,.3],[-GX,-.25,.1],[W+GX,-.25,.1],[W/2,H+GG+.65,.3]],o={};
    for(let i=0;i<7;i++){setCam(rest,w,h);let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const [x,y,z] of pts){wonk(x,y,o);pv.set(o.x,o.y,z).project(cam);const X=(pv.x+1)*w/2,Y=(1-pv.y)*h/2;a=Math.min(a,X);b=Math.max(b,X);c=Math.min(c,Y);d=Math.max(d,Y)}
      const k=Math.max((b-a)/(free.r-free.l),(d-c)/(free.b-free.t));rest.d*=k;const cx=w/2-rest.ox,cy=h/2-rest.oy;rest.ox=(((a+b)/2-cx)/k+w/2)-(free.l+free.r)/2;rest.oy=(((c+d)/2-cy)/k+h/2)-(free.t+free.b)/2;
      if(!small){const bottom=free.b;rest.oy+=((free.t+free.b)/2+(d-c)/k/2)-bottom}}
    setCam(rest,w,h);wonk(0,0,o);const A=pv.set(o.x,o.y,0).project(cam).x;wonk(1,0,o);ppu=(pv.set(o.x,o.y,0).project(cam).x-A)*w/2;
    skyM.uniforms.uA.value=w/h};
  const home=()=>{focus=0;el.classList.remove('close');goalTo(rest)};
  const goalTo=c=>{Object.assign(from,now);Object.assign(goal,c);fly=0;flyT=.95;drag.yaw=drag.pit=drag.vy=drag.vp=0;drag.zoom=1;if(T.reduced){Object.assign(now,goal);fly=1}};
  const view=m=>{const w=el.clientWidth,h=el.clientHeight,small=w<=760,o=wonk(m.in.x+m.in.w/2,m.in.y+m.in.h/2,{}),cw=small?0:Math.min(380,w-32)+w*.02+20;
    const L=small?0:Math.min(40,w*.02),R=w-cw-(small?0:14),t=small?104:70,b=small?h*.52:h-(w<900?80:30),pad=m.cub?Math.max(.62,Math.min(m.in.w,m.in.h)*2.2):0,rw=Math.max(m.w+.25,pad),rh=Math.max(m.h+.25,pad*.8);
    const k=Math.max(rw/(R-L),rh/(b-t)),d=k*h/2/Math.tan(cam.fov*Math.PI/360);return {x:o.x,y:o.y,z:m.cub?0:-.35,d:d+(m.cub?0:.35),ox:w/2-(L+R)/2,oy:h/2-(t+b)/2,yaw:m.cub?-.10:-.13,pit:.05}};
  const look=(id,quiet)=>{const m=byId.get(id);if(!m)return;focus=id;el.classList.add('close');hoverId=0;hoverF=null;tip.hidden=true;joy=1;goalTo(view(m));if(quiet)return;const l=all,i=l.indexOf(m);
    T.card({title:nameOf(m),sub:`${T.tok(m.g.t)} tokens, ${T.usd(m.g.c)} at API prices${tiny(m)?', '+OVER:''}`,items:mode==='s'&&!m.rest?m.g.rows.map(r=>[T.date(r.d,{weekday:'short',...dated}),r.t,r.c]):T.sessionItems(m.g),prev:i?()=>look(l[i-1].id):null,next:i<l.length-1?()=>look(l[i+1].id):null,close:home})};
  let joy=0,shade=0;

  // ---------- hands ----------
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2(),hit={x:0,y:0};
  const at2=(cx,cy)=>{const b=C.getBoundingClientRect();v2.set((cx-b.left)/b.width*2-1,1-(cy-b.top)/b.height*2);ray.setFromCamera(v2,cam);const o=ray.ray.origin,d=ray.ray.direction,k=-o.z/d.z;unwonk(o.x+d.x*k,o.y+d.y*k,hit);const {x,y}=hit;
    if(y>H+.02&&cubs.length){let best=0,bd=phone()?.16:.05;for(const m of cubs){const dx=Math.max(m.x-x,0,x-m.x-m.w),dy=Math.max(m.y-y,0,y-m.y-m.h),e=Math.hypot(dx,dy);if(e<bd){bd=e;best=m.id}}return best}
    for(let i=cells.length-1;i>=0;i--){const m=cells[i];if(x>=m.x&&x<=m.x+m.w&&y>=m.y&&y<=m.y+m.h)return m.id}return 0};
  C.style.touchAction='none';const pts=new Map();
  const say=(e,id)=>{hoverId=id;hoverF=null;C.style.cursor=id?'pointer':'grab';const m=byId.get(id);tip.hidden=!m;if(!m)return;const by=ui.by==='cost',v=grown(m),part=ui.until<P.last;tip.replaceChildren();
    if(m.folk.length&&!part)for(let i=m.folk.length-1;i>=0;i--){const f=m.folk[i];if(Math.abs(hit.x-f.x)<f.h*.23&&hit.y>f.y&&hit.y<f.y+f.h){hoverF=f;break}}
    if(hoverF){T.el('b','',T.full(hoverF.s),tip);T.el('br','',null,tip);tip.append(`${money(hoverF.v)} of ${money(m.v)}${unit==='week'?', ':unit==='day'?' on ':' in '}${groupShort(m.g)}`)}else{T.el('b','',nameOf(m),tip);T.el('br','',null,tip);tip.append(part?`${money(v)} by ${T.date(ui.until)}`:by?`${T.usd(m.g.c)}, ${T.tok(m.g.t)} tokens`:`${T.tok(m.g.t)} tokens, ${T.usd(m.g.c)}`)}
    if(!part&&tiny(hoverF||m)){T.el('br','',null,tip);tip.append(OVER[0].toUpperCase()+OVER.slice(1))}
    tip.style.transform=`translate(${Math.max(8,Math.min(e.clientX+16,el.clientWidth-tip.offsetWidth-8))}px,${Math.max(64,Math.min(e.clientY-62,el.clientHeight-70))}px)`};
  const skip=()=>{if(born<9){born=99}};
  const down=e=>{skip();pts.set(e.pointerId,e);C.setPointerCapture?.(e.pointerId);drag.on={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,moved:0,span:0,z:drag.zoom};drag.vy=drag.vp=0};
  const moveP=e=>{const w=el.clientWidth,h=el.clientHeight;if(e.pointerType!=='touch'){lean.tx=e.clientX/w-.5;lean.ty=e.clientY/h-.5}
    if(drag.on&&pts.has(e.pointerId)){pts.set(e.pointerId,e);if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.on.span=drag.on.span||s;drag.on.moved=99;zoomAt((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,clamp(drag.on.z*drag.on.span/Math.max(20,s),.3,1.1));return}
      const dx=e.clientX-drag.on.lx,dy=e.clientY-drag.on.ly;drag.on.lx=e.clientX;drag.on.ly=e.clientY;drag.on.moved=Math.max(drag.on.moved,Math.hypot(e.clientX-drag.on.x,e.clientY-drag.on.y));if(drag.on.moved>4){tip.hidden=true;hoverId=0;C.style.cursor='grabbing';drag.vy=-dx*.0034;drag.vp=dy*.0022;drag.yaw+=drag.vy;drag.pit+=drag.vp;drag.fresh=0}return}
    if(e.pointerType!=='touch')say(e,at2(e.clientX,e.clientY))};
  const up=e=>{pts.delete(e.pointerId);const o=drag.on;if(!pts.size)drag.on=null;if(o&&o.moved<=6&&e.type==='pointerup'){const id=at2(e.clientX,e.clientY);if(id&&id!==focus)look(id);else T.close()}};
  // Zooming keeps the thing under the pointer where it is.
  const zoomAt=(x,y,z)=>{const k=z/drag.zoom,w=el.clientWidth,h=el.clientHeight;if(focus)return;const X=x-w/2+now.ox+drag.zx,Y=y-h/2+now.oy+drag.zy;drag.zx+=X*(1/k-1);drag.zy+=Y*(1/k-1);drag.zoom=z;if(z>=.999){drag.zx*=.6;drag.zy*=.6}};
  const wheel=e=>{e.preventDefault();skip();zoomAt(e.clientX,e.clientY,clamp(drag.zoom*Math.exp(e.deltaY*.0012),.3,1.1))};
  C.addEventListener('pointerdown',down);C.addEventListener('pointermove',moveP);C.addEventListener('pointerup',up);C.addEventListener('pointercancel',up);C.addEventListener('pointerleave',()=>{tip.hidden=true;hoverId=0;hoverF=null;lean.tx=lean.ty=0});C.addEventListener('wheel',wheel,{passive:false});

  // ---------- every frame ----------
  let cw=0,ch=0,clock=0,asp0=0;
  const size1=()=>{measure();signs();if(!focus){Object.assign(now,rest);Object.assign(goal,rest);fly=1}else{Object.assign(now,view(byId.get(focus)));Object.assign(goal,now);fly=1}};
  const fall=u=>u<=0?1:u>=1?0:u<.6?1-(u/.6)**2:.055*4*((u-.6)/.4)*(1-(u-.6)/.4);
  const pop=u=>u<=0?0:u>=1?1:1+2.2*(u-1)**3+1.2*(u-1)**2;
  const frame=dt=>{
    if(!cw)return;const still=T.reduced;if(!still)clock+=dt;const t=clock;uni.uT.value=t;ui.frame(dt);born+=dt*rush;if(joy>0)joy=Math.max(0,joy-dt*.5);
    // rooms: dropping in, growing, glowing
    const e=1-Math.exp(-dt*14),g=still?1:1-Math.exp(-dt*9),arriving=born<2.9;let moving=arriving;
    // one little box looked at closely keeps its lamp, the others go down
    shade+=((byId.get(focus)?.cub?1:0)-shade)*(still?1:e*.6);if(shade<.002)shade=0;
    for(const m of all){const o=m.id*4,a=RT,hv=m.id===hoverId||(m.id===focus&&joy>.0)?1:0;m.hv+=(hv-m.hv)*(still?1:e);if(m.hv<.001)m.hv=0;m.wv+=(hv-m.wv)*(still?1:1-Math.exp(-dt*9));if(m.wv<.002)m.wv=0;
      const d=m.zT-m.z;if(Math.abs(d)>.0004){m.z+=d*g;moving=true}else m.z=m.zT;
      let oy=0,s=m.z,on=m.z>.01?1:0;if(arriving){if(m.cub){s*=pop((born-m.delay)/.42);on*=clamp((born-m.delay-.15)/.25,0,1)}else{const u=(born-m.delay)/.62;oy=fall(u)*(H+GG+3.2);const l=born-m.delay-.55;on*=l<=0?0:l<.10?.9:l<.17?.25:Math.min(1,.25+(l-.17)*4)}}
      a[o+2]=Math.max(.0001,s);a[o+3]=on*(1+.45*m.hv)*(m.cub?m.id===focus?1+.18*shade:1-.72*shade:1);const j=(3*RN+m.id)*4;a[j+1]=oy;a[j+2]=m.hv*.05}
    {const u=born/.55,s1=arriving?-(1-smooth(0,1,u))*(H+.6):0,ro=arriving?fall((born-1.28)/.66)*(GG+3.4):0,l=arriving?clamp((born-2.0)/.5,0,1):1;RT[3*RN*4+4+1]=s1;RT[3*RN*4+8+1]=ro;RT[4+3]=RT[8+3]=l;uni.uSpill.value.z=arriving?clamp((born-.7)/1.4,0,1):1}
    rtex.needsUpdate=true;
    // people
    for(const k in live)live[k].n=0;for(const p of people)if(p.m.z>.02)person(p,t,p.m.wv);for(const m of all)for(const f of m.folk)if(m.z>.02){const w=f===hoverF||m.id===focus&&joy>0?1:0;f.wv+=(w-f.wv)*(still?1:1-Math.exp(-dt*9));if(f.h>.6)person(f,t,f.wv);else folk(f,t,f.wv)}
    for(const c of movers){const a=(still?0:.035*Math.sin(t*1.05+c.ph))+(c.m.hv?.05*c.m.hv*Math.sin(t*3.2):0),k=c.R*2;MP.compose(P1.set(c.x+Math.sin(a)*c.drop,c.y-Math.cos(a)*c.drop,c.z),QQ.setFromEuler(EE.set(0,.12*Math.sin(t*.3+c.ph),a)),S1.set(k,c.kit?1:k*Math.min(1,c.drop/k/.6),k));send(c.kit||'chand',MP,null,c.m.id)}
    if(!still)for(let i=0;i<7;i++){const u=(t*.085+i/7)%1,s=(.05+.17*u)*Math.min(1,u*9)*(1-smooth(.72,1,u));MP.compose(P1.set(chim[0]+u*u*1.5+.06*Math.sin(u*9+i),chim[1]+u*Math.min(1.1,H+GG+.25-chim[1]),chim[2]),QQ.identity(),S1.set(s,s*.86,s));send('puff',MP,null,2)}
    for(const k in live){const q=live[k];q.m.count=q.n;q.m.visible=q.n>0;if(q.n){q.m.instanceMatrix.needsUpdate=q.r.needsUpdate=q.t.needsUpdate=true}}
    // camera
    if(fly<1){fly=Math.min(1,fly+dt/flyT);const u=fly<.5?4*fly**3:1-(-2*fly+2)**3/2,arc=Math.sin(Math.PI*u);for(const k of ['x','y','z','ox','oy','yaw','pit'])now[k]=T.mix(from[k],goal[k],u);now.d=Math.exp(T.mix(Math.log(from.d),Math.log(goal.d),u))*(1+.06*arc);now.yaw+=.10*arc}else Object.assign(now,goal);
    if(!drag.on){drag.yaw+=drag.vy;drag.pit+=drag.vp;const f=Math.exp(-dt*3.4);drag.vy*=f;drag.vp*=f;if(still)drag.vy=drag.vp=0;if(drag.zoom>1){drag.zoom=T.mix(drag.zoom,1,g)}if(drag.zoom>=.999){drag.zx*=1-g;drag.zy*=1-g}}else if((drag.fresh=(drag.fresh||0)+dt)>.06)drag.vy=drag.vp=0;
    const yl=focus?.34:.5;drag.yaw=clamp(drag.yaw,-yl,yl+.12);drag.pit=clamp(drag.pit,-.03,.42);lean.x+=((still?0:lean.tx)-lean.x)*(1-Math.exp(-dt*3));lean.y+=((still?0:lean.ty)-lean.y)*(1-Math.exp(-dt*3));
    const c=view1;Object.assign(c,now);c.yaw+=drag.yaw+lean.x*.07+(still?0:.022*Math.sin(t*.21));c.pit=Math.max(.012,c.pit+drag.pit+lean.y*.035);c.d*=drag.zoom;c.ox+=drag.zx;c.oy+=drag.zy;setCam(c,cw,ch);
    // close up the signs stay about the size of a sign, and the open room has its name on the card
    uni.uNear.value.set(clamp(c.d/rest.d*1.15,.05,1),fly>.45?focus:0);
    // the sky keeps to the horizon
    pv.set(c.x-Math.sin(c.yaw)*15,gy(W/2,-15,W)+.25,c.z-Math.cos(c.yaw)*15);pv.project(cam);const hy=(pv.y+1)/2;skyM.uniforms.uY.value=clamp(hy,-.4,.95);skyM.uniforms.uX.value=c.yaw*1.1+c.ox/ch*.12;moonAt(c);
    if(moving||shadowDue>0){r.shadowMap.needsUpdate=true;shadowDue--;if(moving)shadowDue=1}
    S.r.render(scene,cam)};
  const view1={...rest},moonAt=c=>{const u=skyM.uniforms.uM.value,small=cw<=760,slim=cw<=560,a=cw/ch;u.set((slim?.15:small?.83:.165)*a-(c.yaw-YAW0)*.55-(c.ox-rest.ox)/ch*.25,(slim?.665:small?.80:.555)+(c.pit-PIT0)*.5,small?.045:.088)};
  return {
    size(w,h){S.size(w,h);cw=w;ch=h;const small=w<=760,a=clamp((small?w*.94/Math.max(180,(h-104-120-118)):w*.70/(h*.86))*1.42,.95,1.66),k=Math.round(a*12)/12+(w<=700?100:0);if(k!==asp0){asp0=k;bodyAsp=k%100;measure();compose();grow()}size1()},
    key(e,dn){if(!dn)return;if(ui.key(e)){skip();return}const s={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!s)return;e.preventDefault();skip();const i=focus?all.indexOf(byId.get(focus)):-1;look(all[focus?clamp(i+s,0,all.length-1):s>0?0:all.length-1].id)},
    frame,probe:()=>({mode,W,H,GG,ppu,asp:bodyAsp,free,rest,now:{...now},focus,hoverId,born,cells:all.map(m=>({s:mode==='s'?m.s:null,k:m.k,v:m.v,w:m.in.w,h:m.in.h,x:m.in.x,y:m.in.y,cut:m.cut||null,D:m.D,scale:m.z,want:m.want,cub:!!m.cub,theme:m.theme||''})),people:people.length,folk:all.flatMap(m=>m.folk.map(f=>({m:m.k,s:f.s,v:f.v,h:f.h,x:f.x,y:f.y})))}),
    screen(id){const m=byId.get(id)||all[id];const o=wonk(m.in.x+m.in.w*.3,m.in.y+m.in.h*.4,{});pv.set(o.x,o.y,0).project(cam);return [(pv.x+1)*cw/2,(1-pv.y)*ch/2]},
    destroy(){me.bye=performance.now();ui.destroy();el.classList.remove('house','close');uni.uSign.value?.dispose();for(const k in live)live[k].m.dispose();for(const x of trash)x.dispose();key.shadow.map?.dispose();S.destroy()}};
}});
