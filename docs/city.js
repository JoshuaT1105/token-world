// City: every day is a tower, height is tokens, each block of floors is one session. After GitHub Skyline.
WORLDS.push({key:'city',label:'City',bg:'linear-gradient(#1c5a6b,#e9a27c 62%,#f6cf9d)',fg:'#fff',on:'#1c4a58',make(el,P){
  el.style.background=this.bg;
  const S=T.stage(el,{fov:32}),{scene,cam}=S;
  el.style.setProperty('--ink','#12343f');
  scene.fog=new THREE.Fog(T.lin('#eab28a'),110,330);
  scene.add(new THREE.HemisphereLight('#bfe3ee','#c07a55',.95));
  const sun=new THREE.DirectionalLight('#ffe0b5',1.5);sun.position.set(-34,40,26);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:42,bottom:-42,far:150});sun.shadow.bias=-.0008;sun.shadow.normalBias=.04;scene.add(sun);
  // One window pattern, repeated by real size so every tower has the same floor height.
  const wc=document.createElement('canvas');wc.width=wc.height=128;const wx=wc.getContext('2d');
  wx.fillStyle='#fff';wx.fillRect(0,0,128,128);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){wx.fillStyle=['#5b7d8c','#ffe9a8','#6b8b98','#48697a'][(i*3+j*5+(i*j))%4];wx.fillRect(i*32+7,j*32+8,18,17)}
  const wt=new THREE.CanvasTexture(wc);wt.wrapS=wt.wrapT=THREE.RepeatWrapping;wt.encoding=THREE.sRGBEncoding;wt.anisotropy=8;
  const mats=new Map(),mat=c=>mats.get(c)||mats.set(c,[new THREE.MeshLambertMaterial({color:T.lin(c),map:wt}),new THREE.MeshLambertMaterial({color:T.lin(c)})]).get(c);
  const box=(w,h,d,c,roof)=>{const g=new THREE.BoxGeometry(w,h,d),u=g.attributes.uv;for(let i=0;i<16;i++){const side=i<8?d:w;u.setXY(i,u.getX(i)*Math.max(1,Math.round(side*1.6)),u.getY(i)*h*1.4)}
    const [a,b]=mat(c),m=new THREE.Mesh(g,[a,a,b,b,a,a]);m.castShadow=m.receiveShadow=true;return m};
  const root=new THREE.Group();scene.add(root);
  const v3=new THREE.Vector3();let room=null,whole=60,first=6,high=[];const off={x:0,y:0};let unit='day',by='tokens',lit=null,tall=0,towers=[],cars=[],W=0,DZ=0,sel=null,hover=null,born=0;
  const goal={x:0,y:3,z:0,dist:60},look={x:0,y:3,z:0,dist:90},spin={yaw:-.62,pitch:.42,tyaw:-.62,tpitch:.42};
  let zoom=1,touched=0;const phone=()=>el.clientWidth<700;let sway=0;const front=phone()?(P.weeks.length<2||P.last-P.from<7?.42:.95):-.5;spin.yaw=spin.tyaw=front;if(phone())spin.pitch=spin.tpitch=.6;
  const plain=(w,h,d,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:T.lin(c)}));m.receiveShadow=true;return m};
  const dated=P.last-P.from>330?{year:'numeric'}:{};   // over a year of days, so dates carry their year
  const build=()=>{
    root.traverse(o=>{if(o.geometry){o.geometry.dispose();if(!Array.isArray(o.material)){o.material.map?.dispose();o.material.dispose()}}});root.clear();towers=[];cars=[];
    const groups=unit==='day'?P.days:P.weeks,w0=T.monday(P.from),cols=(T.monday(P.last)-w0)/7+1;
    // A few days stand in one row, and a day or two get a row of just that length instead of a mostly empty week.
    const span=P.last-P.from+1,few=unit==='week'||cols<=1||span<=7,short=span<=2||cols>1,d0=short?P.from:w0;
    const wrap=unit==='week'?cols<2&&span<3?1:Math.ceil(Math.sqrt(cols*2)):7;
    // A long history folds into two or more bands of weeks with an avenue between them.
    const bands=few||cols<=40?1:Math.max(2,Math.round(Math.sqrt(cols/16))),long=Math.ceil(cols/bands);
    const X=unit==='week'?wrap:few?short?span:7:long,Z=unit==='week'?Math.ceil(cols/wrap):few?1:bands*8-1,size=unit==='week'?2.6:few?span<2?3.6:2.6:cols<8?2.2:1.35,gap=size*.42;
    const v=by==='cost'?'c':'t',max=Math.max(...groups.map(g=>g[v]))||1,top=few&&unit==='day'?12:15;
    W=X*(size+gap)+gap;DZ=Z*(size+gap)+gap;
    const far=Math.max(48,Math.hypot(W,DZ)*.62);Object.assign(sun.shadow.camera,{left:-far,right:far,top:far*.875,bottom:-far*.875});sun.shadow.camera.updateProjectionMatrix();
    const base=plain(W+2.4,1.4,DZ+3.6,'#e8d9c0');base.position.set(0,-.86,.6);root.add(base);
    const road=plain(W,.16,DZ,'#3e5560');road.position.y=-.08;root.add(road);
    const place=(i,z)=>[-W/2+gap+size/2+i*(size+gap),-DZ/2+gap+size/2+z*(size+gap)];
    for(let x=0;x<X;x++)for(let z=0;z<Z;z++){if(bands>1&&(z%8===7||(z>>3)*long+x>=cols))continue;const l=plain(size+.22,.12,size+.22,'#8fa79a'),[a,b]=place(x,z);l.position.set(a,.04,b);root.add(l)}
    groups.forEach((g,i)=>{
      const k=(g.k-w0)/7|0,[x,z]=unit==='week'?place(k%wrap,k/wrap|0):few?place(g.k-d0,0):place(k%long,(k/long|0)*8+T.dow(g.k));
      const tw=new THREE.Group();tw.position.set(x,.1,z);let y=0;
      const parts=new Map();for(const r of g.rows)parts.set(r.s,(parts.get(r.s)||0)+r[v]);
      const list=[...parts].sort((a,b)=>b[1]-a[1]);let rest=0;
      list.forEach(([s,t],j)=>{const h=t/max*top;if(h<.12){rest+=h;return}
        const f=1-Math.min(.36,j*.12),m=box(size*f,h,size*f,T.color(P,s));m.userData.s=s;m.position.y=y+h/2;tw.add(m);y+=h});
      if(rest||!y){const h=Math.max(.1,rest),m=box(size*.6,h,size*.6,T.other);m.position.y=y+h/2;tw.add(m);y+=h}
      if(y>top*.6){const mast=plain(.07,1.6,.07,'#fff');mast.position.y=y+.8;mast.castShadow=true;tw.add(mast)}
      tw.scale.y=.001;tw.userData=towers.length;root.add(tw);towers.push({g,tw,x,z,h:y,delay:(x+W/2)/W*1.1+Math.abs(z)/40});
    });
    // Labels on the front edge of the base, and on the avenues between bands
    let lastM='',late=false;
    if(unit==='day')for(let i=0;i<(few?X:cols);i++){const d=few?d0+i:Math.max(P.from,w0+i*7),x=i%long,b=few?0:i/long|0,front=b===bands-1;if(!x&&bands>1)lastM='';
      const txt=few?T.date(d,{weekday:'short',month:undefined,day:'numeric'}):T.date(d,cols<8?{}:{day:undefined});
      if(txt===lastM)continue;const jan=!few&&dated.year&&(!lastM||txt==='Jan'||late)&&cols>=8;late=!few&&cols>=8&&!lastM&&T.date(d+21,{day:undefined})!==txt;lastM=txt;if(late)continue;   // no room before the next month: that one takes the label
      const m=T.textMesh(jan?T.date(d,{day:undefined,year:'numeric'}):txt,few?1:bands>1?1.25:.95,front?'#4a3a2a':'#f7ecd8',{align:few?'center':'left'});m.rotation.x=-Math.PI/2;m.position.set(place(few?i:x,0)[0]-(few?0:size/2),front?-.14:.03,front?DZ/2+1.2:place(0,b*8+7)[1]);root.add(m)}
    for(let i=0;i<Math.min(46,X*Z*2);i++){const c=plain(.34,.16,.17,['#f2503b','#fff','#ffc533','#1c4a58'][i%4]);c.castShadow=true;const alongX=i%2;
      const lane=Math.floor(Math.random()*((alongX?Z:X)+1))*(size+gap)-(alongX?DZ:W)/2+gap/2;if(!alongX)c.rotation.y=Math.PI/2;root.add(c);
      cars.push({c,alongX,lane:lane+(i%4<2?.12:-.12),v:(i%4<2?1:-1)*(1+Math.random()*1.6),p:Math.random()})}
    high=towers.map((t,i)=>i).sort((a,b)=>towers[b].h-towers[a].h).slice(0,12);tall=towers.reduce((a,t,i)=>t.h>towers[a].h?i:a,0);const g=towers[tall].g;fd.textContent=unit==='day'?T.date(g.k,dated):`Week of ${T.date(g.k,dated)}`;fv.textContent=T.fmt(by,g[v]);flag.hidden=!g[v];born=0;sel=null;home();
  };
  const home=()=>{goal.x=0;goal.y=5.2;goal.z=0;goal.dist=0};
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head);
  // Which colour is which session. Choosing one leaves only its floors in colour.
  const key=T.el('ul','key',null,head),top=P.sessions.slice(0,6),left=P.sessions.length-top.length,kv=[];
  for(const g of top){const li=T.el('li','',null,key),b=T.btn('',()=>lit===g.k?T.close():show(g),li);T.el('i','',null,b).style.background=T.color(P,g.k);T.named(g.k,b);kv.push([T.el('b','','',b),g,b,li])}
  if(left>0){const li=T.el('li','',`${left.toLocaleString('en-US')} ${left===1?'other is':'others are'} gray`,key);li.className='more'}
  const grey=[new THREE.MeshLambertMaterial({color:T.lin('#cfd8d2'),map:wt}),new THREE.MeshLambertMaterial({color:T.lin('#cfd8d2')})];
  const paint=s=>{lit=s;for(const [,g,b] of kv)b.setAttribute('aria-pressed',g.k===s);
    for(const t of towers)for(const m of t.tw.children)if(Array.isArray(m.material)){m.userData.m=m.userData.m||m.material;m.material=s===null||m.userData.s===s?m.userData.m:[grey[0],grey[0],grey[1],grey[1],grey[0],grey[0]]}};
  const show=g=>{T.sessionCard(g,()=>paint(null));paint(g.k)};
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const flag=T.el('div','lab',null,el),fd=T.el('b','','',flag),fv=T.el('span','','',flag);flag.style.cssText='text-shadow:0 1px 8px #12343f,0 0 2px #12343f;font-size:15px';
  const facts=T.factbar(el,P,{day(){if(unit!=='day'){unit='day';redo()}const q=T.stats(P);pick(towers.findIndex(t=>t.g.k===(by==='cost'?q.bigDayCost:q.bigDay).k))},session(){T.close();show(by==='cost'?P.sessions[0]:T.stats(P).bigSession)}});
  const tools=T.el('div','tools',null,el);
  const group=(name,list,get,set)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return list.map(([k,l])=>[k,T.btn(l,()=>{if(get()===k)return;set(k);T.close();redo()},w),get])};
  const ub=[...group('One tower per',[['day','Days'],['week','Weeks']],()=>unit,k=>{unit=k}),...group('Height shows',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k})];
  const groups=()=>(unit==='day'?P.days:P.weeks).length;
  const redo=()=>{for(const [k,b,get] of ub)b.setAttribute('aria-pressed',k===get());
    const c=by==='cost';facts.set(by);h1.textContent=c?T.usd(P.cost):T.tok(P.tokens);
    sub.textContent=`${c?'at API prices':'tokens'}, ${T.range(P.from,P.last)}. ${c&&!P.cost?`A tower per ${unit}. These sessions were free, so the towers have no height.`:groups()===1?`One tower for the ${unit}, a block of floors per session. ${T.press} it to go inside.`:`A tower per ${unit}, as tall as its ${by}. ${T.press} one to go inside.`}`;
    const m=c?'c':'t';kv.sort((a,b)=>b[1][m]-a[1][m]);kv.forEach(([e,g,,li],i)=>{e.textContent=T.fmt(by,g[m]);if(key.children[i]!==li)key.insertBefore(li,key.children[i])});build()};
  const title=g=>unit==='day'?T.date(g.k,{weekday:'long',...dated}):`Week of ${T.date(g.k,dated)}`;
  const pick=i=>{
    const t=towers[i];if(!t)return;paint(null);sel=i;facts.classList.add('away');goal.x=t.x;goal.z=t.z;goal.y=t.h*.5;goal.dist=Math.max(17,t.h*3);zoom=1;
    T.card({title:title(t.g),sub:`${T.tok(t.g.t)} tokens, ${T.usd(t.g.c)} at API prices`,items:T.sessionItems(t.g),prev:i?()=>pick(i-1):null,next:i<towers.length-1?()=>pick(i+1):null,close(){sel=null;zoom=1;facts.classList.remove('away');home()}});
  };
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2();
  const at=e=>{const b=S.canvas.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);
    const h=ray.intersectObjects(towers.map(t=>t.tw),true)[0];return h?h.object.parent.userData:null};
  let drag=null;const pts=new Map();S.canvas.style.touchAction='none';
  S.canvas.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);S.canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw:spin.tyaw,pitch:spin.tpitch,moved:0,zoom,span:0};touched=1});
  S.canvas.addEventListener('pointermove',e=>{
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||s;zoom=Math.min(2.2,Math.max(.35,drag.zoom*drag.span/s));drag.moved=99;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));spin.tyaw=drag.yaw-dx*.006;spin.tpitch=Math.min(1.35,Math.max(.08,drag.pitch+dy*.005));tip.hidden=true;return}
    hover=at(e);S.canvas.style.cursor=hover===null?'grab':'pointer';tip.hidden=hover===null;
    if(hover!==null){const g=towers[hover].g;tip.replaceChildren();T.el('b','',`${title(g)}: ${T.tok(g.t)}, ${T.usd(g.c)}`,tip);const m=T.sessionItems(g);tip.append(T.el('br'),`Mostly ${m[0][0]}`+(m.length>1?`, ${m.length} sessions`:''));tip.style.transform=`translate(${Math.max(8,Math.min(e.clientX+14,el.clientWidth-tip.offsetWidth-8))}px,${e.clientY-46}px)`}
  });
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<6&&e.type==='pointerup'){const i=at(e);if(i!==null)pick(i);else T.close()}if(!pts.size)drag=null};
  S.canvas.addEventListener('pointerup',up);S.canvas.addEventListener('pointercancel',up);
  S.canvas.addEventListener('pointerleave',()=>{tip.hidden=true});
  S.canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.min(2.2,Math.max(.35,zoom*Math.exp(e.deltaY*.001)))},{passive:false});
  redo();
  if(T.reduced)Object.assign(look,goal,{dist:60});
  return {size(w,h){S.size(w,h);room=null},
    key(e,down){if(!down)return;const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(s){e.preventDefault();pick(sel===null?(s>0?0:towers.length-1):Math.min(towers.length-1,Math.max(0,sel+s)))}},
    frame(dt){
      born+=dt;for(const t of towers)t.tw.scale.y=T.reduced?1:Math.max(.001,T.ease((born-t.delay)/1.3));
      for(const c of cars){const L=c.alongX?W:DZ;if(!T.reduced)c.p=(c.p+c.v*dt/L+1)%1;const q=(c.p-.5)*L;c.c.position.set(c.alongX?q:c.lane,.09,c.alongX?c.lane:q)}
      if(!T.reduced&&!touched&&sel===null){sway+=dt;spin.tyaw=front+Math.sin(sway*.16)*.3}  // sways, so the dates on the front edge stay readable
      const k=T.reduced?1:1-Math.exp(-dt*3.2);
      const fit=goal.dist||whole;
      look.x=T.mix(look.x,goal.x,k);look.y=T.mix(look.y,goal.y,k);look.z=T.mix(look.z,goal.z,k);look.dist=T.mix(look.dist,fit*zoom,k);
      spin.yaw=T.mix(spin.yaw,spin.tyaw,Math.min(1,k*3));spin.pitch=T.mix(spin.pitch,spin.tpitch,Math.min(1,k*3));
      const c=Math.cos(spin.pitch);cam.position.set(look.x+Math.sin(spin.yaw)*c*look.dist,look.y+Math.sin(spin.pitch)*look.dist,look.z+Math.cos(spin.yaw)*c*look.dist);
      cam.lookAt(look.x,look.y,look.z);
      // Keep the whole city inside the space the words leave free, whichever way it is turned.
      const w=el.clientWidth,h=el.clientHeight;
      if(!room){const q=el.getBoundingClientRect(),k=key.getBoundingClientRect(),f=facts.getBoundingClientRect(),hd=head.getBoundingClientRect(),small=w<=700;
        room={l:small?10:Math.min(w*.4,(k.width?Math.max(k.right,dated.year?hd.right-30:0):hd.right)-q.left+6),r:w-(small?10:w*.025),t:small?hd.bottom-q.top+(P.last-P.from<3?50:34):96,b:f.top-q.top-14}}
      cam.clearViewOffset();cam.updateMatrixWorld();let a=1e9,b=-1e9,d=1e9,e=-1e9;
      const see=(x,y,z)=>{v3.set(x,y,z).project(cam);a=Math.min(a,v3.x);b=Math.max(b,v3.x);d=Math.min(d,v3.y);e=Math.max(e,v3.y)};
      for(const x of [-1,1])for(const z of [-1,1])see(x*(W/2+1.2),-1.6,z*(DZ/2+1.8)+.6);for(const i of high)see(towers[i].x,towers[i].h+1.8,towers[i].z);
      const need=Math.max((b-a)*w/2/(room.r-room.l),(e-d)*h/2/(room.b-room.t));whole=Math.min(400,Math.max(20,look.dist*need));
      const free=sel===null?1:0,m=T.reduced||first?1:1-Math.exp(-dt*5);
      off.x=T.mix(off.x,free*((a+b)/4*w+w/2-(room.l+room.r)/2),m);off.y=T.mix(off.y,free*(h/2-(d+e)/4*h-(room.t+room.b)/2),m);
      if(first){first--;look.dist=whole*zoom*(first||T.reduced?1:1.25)}
      cam.setViewOffset(w,h,off.x,off.y,w,h);S.r.render(scene,cam);
      // Name the tallest tower
      const t=towers[tall],full=t&&born>t.delay+1.3&&sel===null;flag.style.opacity=full?1:0;
      if(full){v3.set(t.x,t.h+2.1,t.z).project(cam);flag.style.transform=`translate(${(v3.x*.5+.5)*el.clientWidth}px,${(.5-v3.y*.5)*el.clientHeight}px) translate(-50%,-100%)`}
    },destroy(){el.style.background='';el.style.removeProperty('--ink');for(const m of grey)m.dispose();wt.dispose();S.destroy()}};
}});
