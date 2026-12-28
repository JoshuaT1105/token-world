// Harbor: tokens as things you can count. One shipping container is 10 million tokens (or $10), less or more for a small or huge total, stacked on one quay per month, week or day.
{
const DECK=2.2,BL=6,BW=2.44,BH=2.6,PX=6.3,PZ=2.6;           // meters: deck height, container length, width, height, and their spacing
const GRASS=9,RIM=2.2,LEDGE=8.5,FOV=14;
const PITCH=.7,YAW=-.24;
// Give out n whole boxes so they add up, largest remainders first.
const portion=(vals,n)=>{const o=vals.map(Math.floor);let left=n-o.reduce((a,b)=>a+b,0);
  vals.map((v,i)=>[v-o[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([f,i])=>{if(left>0&&f>0){o[i]++;left--}});return o};
// Round a table so that every row and every column still adds up: spare boxes are matched to cells like seats to guests.
const table=(ex,R,C)=>{
  const n=ex.map(r=>r.map(Math.floor)),up=ex.map(r=>r.map(()=>0)),need=R.map((v,i)=>v-n[i].reduce((a,b)=>a+b,0)),room=C.map((v,j)=>v-n.reduce((a,r)=>a+r[j],0));
  for(let cap=1;cap<4&&need.some(v=>v>0);cap++)for(let i=0;i<R.length;i++)while(need[i]>0){
    const seen=new Set(),go=r=>{for(let j=0;j<C.length;j++){if(seen.has(j)||ex[r][j]<=0||up[r][j]>=cap||(cap===1&&ex[r][j]===n[r][j]))continue;seen.add(j);
      if(room[j]>0){room[j]--;up[r][j]++;return true}
      for(let q=0;q<R.length;q++)if(q!==r&&up[q][j]>0&&go(q)){up[q][j]--;up[r][j]++;return true}}return false};
    if(!go(i))break;need[i]--}
  return n.map((r,i)=>r.map((v,j)=>v+up[i][j]));
};
// Many painted parts in one mesh. A part is [geometry, colour, x, y, z, turn around y, tilt around z].
const weld=parts=>{
  const g=new THREE.BufferGeometry(),p=[],n=[],c=[],m=new THREE.Matrix4(),e=new THREE.Euler();
  for(const [geo,col,x=0,y=0,z=0,ry=0,rz=0] of parts){const q=geo.index?geo.toNonIndexed():geo;q.applyMatrix4(m.makeRotationFromEuler(e.set(0,ry,rz)).setPosition(x,y,z));
    const k=T.lin(col),a=q.attributes.position.array;p.push(...a);n.push(...q.attributes.normal.array);for(let i=0;i<a.length;i+=3)c.push(k.r,k.g,k.b);q.dispose();geo.dispose()}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g;
};
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d),Y=(a,b,h,s=10)=>new THREE.CylinderGeometry(a,b,h,s);
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
const texture=(c,r)=>{const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=r.capabilities.getMaxAnisotropy();return t};
const [,ruler]=canvas(8,8);
const wide=(s,font)=>{ruler.font=font;return ruler.measureText(s).width};
const trim=(s,font,max)=>{if(wide(s,font)<=max)return s;while(s.length>1&&wide(s+'…',font)>max)s=s.slice(0,-1);return s.trimEnd()+'…'};
// The most even way to break a name over two lines, or null for a single word.
const halves=(s,font)=>{const w=s.split(' '),most=a=>Math.max(...a.map(l=>wide(l,font)));return w.map((_,i)=>[w.slice(0,i).join(' '),w.slice(i).join(' ')]).slice(1).sort((a,b)=>most(a)-most(b))[0]||null};
const wrap=(s,font,one,max)=>(wide(s,font)<=one?[s]:halves(s,font)||[s]).map(l=>trim(l,font,max));
const dark=c=>{const k=new THREE.Color(c);return k.r*.3+k.g*.59+k.b*.11>.62};
const BOLD='700 96px "Instrument Sans",Arial',MID='500 96px "Instrument Sans",Arial';

WORLDS.push({key:'harbor',label:'Harbor',bg:'linear-gradient(#b5d9ea,#dcedf2 58%,#eff4ef)',fg:'#10303f',on:'#eaf5f8',make(el,P){
  el.classList.add('harbor');el.style.setProperty('--ink','#10303f');
  const S=T.stage(el,{fov:FOV}),{scene,cam,r}=S;
  T.el('div','mist',null,el);
  scene.add(new THREE.HemisphereLight('#eef7ff','#93aeac',.7));
  const sun=new THREE.DirectionalLight('#fff0d2',.8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.12;scene.add(sun,sun.target);
  const paintMat=new THREE.MeshLambertMaterial({vertexColors:true});
  const solid=(parts,to,cast=true)=>{const m=new THREE.Mesh(weld(parts),paintMat);m.castShadow=cast;m.receiveShadow=true;to.add(m);return m};

  // ---- What there is: quays, sessions and whole boxes ----
  let by='tokens',mode='time',lit=null,sel=null,day=null,hover=null;   // sel: the chosen quay, day: the day whose card is open
  const month=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
  const every=P.key==='week'?'day':P.key==='month'?'week':'month',slot={day:d=>d,week:T.monday,month}[every];
  const times=[];for(let d=P.from;d<=P.last;d++){const k=slot(d),g=times[times.length-1];if(!g||g.k!==k)times.push({k,a:d,b:d,t:0,c:0,rows:[]});else g.b=d}
  {const at=new Map(times.map(g=>[g.k,g]));for(const x of P.rows){const g=at.get(slot(x.d));g.t+=x.t;g.c+=x.c;g.rows.push(x)}}
  // What one box holds: ten times less or more when there would be too few boxes to count or too many to see. Prices go by whole cents.
  const most=Math.max(1200,times.length*100),UNIT={tokens:T.unit(P.tokens,1e7,30,most),cost:P.cost?T.unit(P.cost*100,1000,30,most)/100:10};
  // With many quays one very long one would shrink all the others.
  if(times.length>8)for(const [by,k] of [['tokens','t'],['cost','c']])while(Math.max(...times.map(g=>g[k]))/UNIT[by]>400)UNIT[by]*=10;
  const stretch=g=>g.a===g.b?T.date(g.a):month(g.a)===month(g.b)?`${T.date(g.a)} to ${T.date(g.b,{month:undefined})}`:`${T.date(g.a)} to ${T.date(g.b)}`;
  const ages=P.last-P.from>330,year=d=>new Date(d*864e5).getUTCFullYear();   // long enough to hold one month twice
  const timeName=(g,long)=>every==='day'?T.date(g.k,{weekday:long?'long':'short'}):every==='week'?stretch(g):T.date(g.k,{month:long===0?'short':'long',day:undefined})+(ages&&year(g.k)!==year(P.last)?' '+year(g.k):'');
  const v=()=>by==='cost'?'c':'t';
  let D=null;   // the current deal of boxes
  const deal=()=>{
    const k=v(),u=UNIT[by],N=Math.round(P[by]/u),big=P.sessions.filter(s=>s[k]>=u),small=P.sessions.filter(s=>s[k]<u);
    const named=big.filter(s=>P.rank.get(s.k)<6).sort((a,b)=>b[k]-a[k]),plain=big.filter(s=>P.rank.get(s.k)>=6).sort((a,b)=>b[k]-a[k]);
    const cols=[...named,...plain,...(small.length?[{k:-1,t:small.reduce((a,s)=>a+s.t,0),c:small.reduce((a,s)=>a+s.c,0),rows:small.flatMap(s=>s.rows)}]:[])];
    const ex=times.map(()=>cols.map(()=>0)),tn=new Map(times.map((g,i)=>[g.k,i]));
    cols.forEach((c,j)=>{for(const x of c.rows)ex[tn.get(slot(x.d))][j]+=x[k]/u});
    const R=portion(times.map(g=>g[k]/u),N),C=portion(cols.map(c=>c[k]/u),N),n=table(ex,R,C);
    // One box is {q: its place in time, j: its session}. The order is the order they are stacked in.
    const boxes=[];n.forEach((row,q)=>row.forEach((m,j)=>{for(let i=0;i<m;i++)boxes.push({q,j,s:cols[j].k})}));
    const rest=[...plain,...small],tq=times.map((g,i)=>({g,name:timeName(g),short:every==='month'?timeName(g,0):timeName(g),n:R[i],q:i,sessions:new Set(g.rows.map(x=>x.s)).size}));
    const sq=named.map((g,j)=>({g,name:T.full(g.k),s:g.k,n:0,sessions:1}));
    if(rest.length)sq.push({g:{t:rest.reduce((a,s)=>a+s.t,0),c:rest.reduce((a,s)=>a+s.c,0)},rest,name:rest.length===1?T.full(rest[0].k):T.many(rest.length,'other session'),n:0,sessions:rest.length});
    for(const b of boxes){b.t=Math.min(b.j,named.length);sq[b.t].n++}
    D={N,cols,ex,n,boxes,small,named,quays:{time:tq,session:sq},shared:small.length?boxes.filter(b=>b.s===-1).length:0};
  };

  // ---- Where it stands: as few boxes behind each other as the free space allows ----
  let room=null;
  const place=()=>{
    const quays=D.quays[mode],most=Math.max(...quays.map(q=>q.n)),c=Math.cos(YAW),s=Math.abs(Math.sin(YAW)),sp=Math.sin(PITCH),cp=Math.cos(PITCH);
    let best=null;const small=el.clientWidth<=700,k=v(),total=q=>T.fmt(by,q.g[k]);
    // Names stand on the yard beside each quay when there is width to spare, or along the front of the deck when there is not.
    for(const reach of [0,96,140,190])for(const [rows,tiers] of [[1,5],[2,5],[5,4]]){
      const side=!reach,row=quays.length>8,cap=rows*tiers,run=Math.ceil(most/cap)*PX,H=tiers*BH,deep=rows*PZ,hidden=H/Math.tan(PITCH);let ppm=4,L;
      for(let i=0;i<6;i++){
        const em=Math.min(20,Math.max(side?6.6:6.4,(side?small?14:17:15)/(ppm*sp))),f=em*.8/96,A=side?2.8:em*1.12+2,gap=side?Math.max(8.5,hidden-A-2.4):Math.max(8,hidden-1);let step=deep+A+3+gap,names,widths,yard=0,lead=4,tail=4;
        if(side){const max=(mode==='time'?70:78)/f,cut=mode==='time'&&quays.some(q=>wide(q.name,BOLD)>max);names=row?quays.map(q=>[small?q.short:q.name]):quays.map(q=>wrap(cut?q.short:q.name,BOLD,max,mode==='time'?max:(small?160:104)/f));const lines=row?1:Math.max(...names.map(n=>n.length))+1,tall=lines*em*.51+1.5;step=Math.max(step,tall*2);lead=Math.max(lead,tall-(A-3)/2-deep/2-3);tail=Math.max(tail,tall+(A-3)/2-deep/2-A);widths=names.map((n,i)=>row?(wide(n[0]+'  ',BOLD)+wide(total(quays[i]),MID))*f:Math.max(wide(total(quays[i]),MID),...n.map(l=>wide(l,BOLD)))*f);yard=Math.max(...widths)+6}
        else{const limit=Math.max(run*.96,reach);names=quays.map(q=>[trim(q.name,BOLD,limit/f-wide('  '+total(q),MID)-10)]);widths=quays.map((q,i)=>(wide(names[i][0]+'  ',BOLD)+wide(total(q),MID))*f)}
        const ends=quays.map((q,i)=>{const n=Math.ceil(q.n/cap);return Math.max(n*PX+(n>3?17:7),side?16:widths[i]+9)}),X=RIM*2+GRASS+yard+Math.max(...ends)+(side?9:7),Z=RIM+lead+3+(quays.length-1)*step+deep+A+tail+LEDGE;
        const w=X*c+Z*s,h=(X*s+Z*c)*sp+(H*.6+5)*cp;ppm=Math.min((room.r-room.l)/w,(room.b-room.t)/h);
        L={mode,side,row,yard,rows,tiers,cap,em,A,f,H,X,Z,ppm,names,widths,ends,quays,deep,step,x0:-X/2+RIM+GRASS+yard,z:quays.map((q,i)=>-Z/2+RIM+lead+3+deep/2+i*step)};
      }
      L.score=ppm*(mode==='time'?{5:1.6,10:1.2,20:1}:{5:.95,10:1.05,20:1})[cap]*(side?small?1.12:1.35:1)/(1+.6*L.names.filter(n=>n.some(l=>l.endsWith('…'))).length/quays.length);if(!best||L.score>best.score)best=L;  // fewer boxes hidden behind others is worth a little size
    }
    const idx=quays.map(()=>0);
    for(const b of D.boxes){b.quiet=false;const q=mode==='time'?b.q:b.t,i=idx[q]++,k=i%best.cap;b.at=[best.x0+4+BL/2+Math.floor(i/best.cap)*PX,DECK+BH/2+Math.floor(k/best.rows)*BH,best.z[q]+(best.rows-1)*PZ/2-k%best.rows*PZ];b.bay=Math.floor(i/best.cap);b.front=k%best.rows===0;b.on=q;b.tier=Math.floor(k/best.rows)}
    return best;
  };

  // ---- The model: table shadow, tray, water, shore ----
  const slab=(c,n=1)=>Array.from({length:n},()=>{const m=new THREE.Mesh(B(1,1,1),new THREE.MeshLambertMaterial({color:T.lin(c)}));m.receiveShadow=true;scene.add(m);return m});
  const rims=slab('#e7decd',5),[shore]=slab('#a9cda0');
  const fitTray=(w,d)=>{const put=(m,x0,x1,y0,y1,z0,z1)=>{m.scale.set(x1-x0,y1-y0,z1-z0);m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)},x=w/2,z=d/2;
    put(rims[0],-x,x,-5,-.2,-z,z);put(rims[1],-x,x,-1,1,z-LEDGE,z);put(rims[2],-x,x,-1,1,-z,-z+RIM);put(rims[3],x-RIM,x,-1,1,-z+RIM,z-LEDGE);put(rims[4],-x,-x+RIM,-1,1,-z+RIM,z-LEDGE);
    put(shore,-x+RIM,-x+RIM+GRASS,-1,DECK,-z+RIM,z-LEDGE);water.scale.set(w-1,1,d-1);under.scale.set(w*1.2,1,d*1.2);under.position.set(5,-5.1,2)};
  const [sc,sx]=canvas(128,128),sg=sx.createImageData(128,128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){const e=q=>{const k=Math.min(1,(1-Math.abs(q/63.5-1))/.22);return k*k*(3-2*k)};sg.data[(y*128+x)*4+3]=255*e(x)*e(y)}sx.putImageData(sg,0,0);
  const soft=texture(sc,r),shade=(o,c='#0c3446')=>new THREE.MeshBasicMaterial({map:soft,color:T.lin(c),transparent:true,opacity:o,depthWrite:false});
  const under=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade(.26,'#2a5a70'));under.renderOrder=-2;scene.add(under);
  // Water: lit like the rest, plus a mirrored picture of the port, bent by small ripples.
  const mirror=new THREE.WebGLRenderTarget(4,4,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}),eye=new THREE.PerspectiveCamera(),uni={uMir:{value:mirror.texture},uM:{value:new THREE.Matrix4()},uT:{value:0}};
  const sea=new THREE.MeshLambertMaterial({color:T.lin('#2a93a9')});
  sea.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
    s.vertexShader='uniform mat4 uM;varying vec4 vMir;varying vec3 vW;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 wp=modelMatrix*vec4(transformed,1.);vW=wp.xyz;vMir=uM*wp;');
    s.fragmentShader='uniform sampler2D uMir;uniform float uT;varying vec4 vMir;varying vec3 vW;\n'+`
      float hs(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      float wv(vec2 p){return ns(p*vec2(.16,.42)+uT*vec2(.10,.05))+.5*ns(p*vec2(.4,1.1)-uT*vec2(.12,.09));}\n`+s.fragmentShader.replace('#include <dithering_fragment>','').replace('vec4 diffuseColor = vec4( diffuse, opacity );',`
      vec2 p=vW.xz;float a=wv(p),b=wv(p+vec2(0.,.7))-a,d=wv(p+vec2(.7,0.))-a;
      vec4 diffuseColor=vec4(diffuse*(.88+.2*a)*mix(1.12,.86,smoothstep(-90.,130.,vW.x)),opacity);`).replace('#include <encodings_fragment>',`
      vec2 m=vMir.xy/vMir.w+vec2(d,b)*vec2(.010,.022);vec4 q=texture2D(uMir,m);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,q.rgb,q.a*.36);
      gl_FragColor.rgb+=vec3(.55,.62,.6)*smoothstep(1.16,1.3,a)*.10;
      #include <encodings_fragment>`)};
  const water=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),sea);water.receiveShadow=true;scene.add(water);

  // ---- One container, drawn once ----
  const [cc,cx]=canvas(512,512);
  const face=(y,h,ribs)=>{cx.fillStyle='#f1f1f1';cx.fillRect(0,y,512,h);for(let i=0;i<ribs;i++){const x=16+i*480/ribs,w=480/ribs;cx.fillStyle='#d3d3d3';cx.fillRect(x+w*.5,y+12,w*.32,h-24);cx.fillStyle='#fff';cx.fillRect(x+w*.1,y+12,w*.22,h-24)}
    cx.lineWidth=9;cx.strokeStyle='#8c8c8c';cx.strokeRect(2,y+2,508,h-4);cx.lineWidth=7;cx.strokeStyle='#fff';cx.strokeRect(11,y+11,490,h-22)};
  face(0,220,22);face(220,170,14);
  cx.fillStyle='#eee';cx.fillRect(0,390,122,122);cx.fillStyle='#bdbdbd';for(const x of [24,46,72,94])cx.fillRect(x,398,4,106);cx.fillStyle='#8c8c8c';cx.fillRect(59,392,4,118);cx.lineWidth=5;cx.strokeStyle='#8c8c8c';cx.strokeRect(2,392,118,118);
  const skin=texture(cc,r),can=B(BL,BH-.04,BW),uv=can.attributes.uv,cut=[[0,390,122,122],[0,390,122,122],[0,220,512,170],[0,220,512,170],[0,0,512,220],[0,0,512,220]];
  for(let i=0;i<24;i++){const [x,y,w,h]=cut[i/4|0];uv.setXY(i,(x+uv.getX(i)*w)/512,1-(y+(1-uv.getY(i))*h)/512)}
  const steel=new THREE.MeshLambertMaterial({map:skin}),plate=new THREE.PlaneGeometry(BL-.7,BH-.7).translate(0,0,BW/2+.03);
  let boxes=null,tags=null,atlas=null;
  const GREY='#a9bcc0',PALE=T.lin('#dbe5e6'),mm=new THREE.Matrix4(),hx=new THREE.Color(),v3=new THREE.Vector3();
  const tagMat=new THREE.MeshLambertMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  tagMat.onBeforeCompile=s=>{s.vertexShader='attribute vec3 aCell;varying float vShow;\n'+s.vertexShader.replace('#include <uv_vertex>','vUv=vec2((aCell.x+uv.x)/4.,1.-(aCell.y+1.-uv.y)/aCell.z);');};
  const stock=()=>{   // new boxes after a change of measure
    for(const m of [boxes,tags])if(m){scene.remove(m);m.dispose()}
    const n=D.N,most=Math.max(1,n);boxes=new THREE.InstancedMesh(can,steel,most);boxes.count=n;boxes.castShadow=boxes.receiveShadow=true;boxes.frustumCulled=false;scene.add(boxes);
    D.boxes.forEach((b,i)=>{b.hue=T.lin(b.s<0?'#8fa4aa':T.color(P,b.s));boxes.setColorAt(i,b.hue)});
    // The lettering for every container side: one cell per session.
    const used=D.cols.map((c,j)=>j).filter(j=>D.n.some(r=>r[j])).slice(0,163),lines=Math.floor(used.length/4)+1,[a,x]=canvas(2048,lines*190);x.textAlign='center';x.textBaseline='middle';
    used.forEach((j,i)=>{const c=D.cols[j],name=c.k<0?'Shared by small sessions':T.name(c.k),cx=(i%4)*512+256,cy=(i>>2)*190+95;x.fillStyle=c.k<0||dark(T.color(P,c.k))?'#173a48':'#fff';
      let size=74,out;for(;;size-=6){x.font=`700 ${size}px "Instrument Sans",Arial`;out=[''];for(const w of name.split(' ')){const l=out[out.length-1],k=l?l+' '+w:w;if(x.measureText(k).width<=490||!l)out[out.length-1]=k;else out.push(w)}
        if(out.length<=2&&out.every(l=>x.measureText(l).width<=490)||size<=44)break}
      if(out.length>2)out=[out[0],trim(out.slice(1).join(' '),x.font,490)];out=out.map(l=>trim(l,x.font,490));
      out.forEach((l,k)=>x.fillText(l,cx,cy+(k-(out.length-1)/2)*size*1.06))});
    atlas?.dispose();atlas=texture(a,r);tagMat.map=atlas;tagMat.needsUpdate=true;
    const g=plate.clone(),cell=new Float32Array(most*3);D.boxes.forEach((b,i)=>{const at=used.indexOf(b.j),k=at<0?lines*4-1:at;   // past the biggest 163 the sides stay blank
      cell.set([k%4,k>>2,lines],i*3)});g.setAttribute('aCell',new THREE.InstancedBufferAttribute(cell,3));
    tags=new THREE.InstancedMesh(g,tagMat,most);tags.count=n;tags.frustumCulled=false;tags.renderOrder=2;scene.add(tags);
  };

  // ---- Quays with everything painted on them ----
  let set=null,old=null,L=null;
  const flat=(segs,em,squeeze,color)=>{   // painted letters, stretched away from the eye like road markings
    let w=0;for(const [s,f] of segs)w+=wide(s,f);const k=Math.min(1,3600/w),[c,x]=canvas(Math.ceil(w*k)+8,Math.ceil(124*k));x.scale(k,k);x.textBaseline='middle';x.fillStyle=color;let at=2;for(const [s,f,o=1] of segs){x.font=f;x.globalAlpha=o;x.fillText(s,at,64);at+=wide(s,f)}
    const W=w*em*squeeze/96,H=124/96*em,m=new THREE.Mesh(new THREE.PlaneGeometry(W,H).translate(W/2,0,0),new THREE.MeshLambertMaterial({map:texture(c,r),transparent:true,depthWrite:false}));m.userData.w=W;return m};
  const round=x=>by==='cost'?'$'+x.toLocaleString('en-US',{minimumFractionDigits:x%1?2:0}):x>=1e9?+(x/1e9).toFixed(2)+'B':x>=1e6?x/1e6+'M':x>=1e3?x/1e3+'K':String(x);
  const pave=()=>{
    const g=new THREE.Group(),x0=L.x0,fixed=[],hits=[],murals=[],aos=[],k=v(),lift=new THREE.Group();g.add(lift);
    // The scale, in round numbers of boxes: lines across every deck, figures along the front edge.
    const most=Math.max(...L.quays.map(q=>q.n)),tick=[10,20,50,100,200,500].find(n=>n%L.cap===0&&most/n<=6&&n/L.cap*PX>wide(round(n*UNIT[by]*3),BOLD)*Math.max(5.4,L.em*.72)*.8/96*1.3)||1000,long=[...L.quays].map(q=>q.n).sort((a,b)=>b-a)[1]||0;
    L.quays.forEach((q,i)=>{
      const z=L.z[i],a=z-L.deep/2-3,b=z+L.deep/2+L.A,len=L.ends[i],mid=x0+len/2,dz=b-a;
      fixed.push([B(len+1.2,.7,dz+1.2),'#f4f1e6',mid-.6,DECK-.35-.04,(a+b)/2],[B(len+.4,DECK+1,dz-.6),'#8aa3ab',mid-.4,DECK/2-1,(a+b)/2]);
      const deck=new THREE.Mesh(B(len,.2,dz),new THREE.MeshLambertMaterial({color:T.lin('#54727f')}));deck.position.set(mid,DECK-.1+.02,(a+b)/2);deck.receiveShadow=true;deck.userData.q=i;lift.add(deck);hits.push(deck);
      fixed.push([B(len-.6,.05,.45),'#ffffff',mid,DECK+.02,z+L.deep/2+1]);if(L.side)fixed.pop();
      for(let n=0;n*PX*tick/L.cap<len-3;n++)if(n)fixed.push([B(.45,.05,L.deep+3.4),'#c9dadf',x0+4+n*tick/L.cap*PX-.15,DECK+.015,z-.3]);
      for(let x=x0+6;x<x0+len-1;x+=11)fixed.push([Y(.34,.42,1),'#17394a',x,DECK+.5,b-.4]);
      for(let x=x0+14;x<x0+len;x+=38)fixed.push([Y(.13,.18,9,6),'#e9f0ee',x,DECK+4.5,a+.7],[B(.5,.2,2.2),'#e9f0ee',x,DECK+9,a+1.5],[B(.45,.12,.9),'#fff6cf',x,DECK+8.85,a+2.2]);
      if(L.side){const n=L.row?[[[L.names[i][0]+'  ',BOLD],[T.fmt(by,q.g[k]),MID]]]:[...L.names[i].map(l=>[[l,BOLD]]),[[T.fmt(by,q.g[k]),MID]]],h=L.em*1.02,zc=z+(L.A-3)/2;
          n.forEach((l,j)=>{const m=flat(l,L.em,.8,'#fff');m.rotation.x=-Math.PI/2;m.position.set(x0-3-m.userData.w,DECK+.08,zc+(j-(n.length-1)/2)*h);m.renderOrder=1;lift.add(m)})
          const pad=new THREE.Mesh(B(L.yard,.2,L.step),hits[0].material);pad.position.set(x0-L.yard/2,DECK-.1+.02,zc);pad.visible=false;pad.userData.q=i;lift.add(pad);hits.push(pad)}
      else{const w=flat([[L.names[i][0]+'  ',BOLD],[T.fmt(by,q.g[k]),MID]],L.em,.8,'#fff');w.rotation.x=-Math.PI/2;w.position.set(x0+4,DECK+.08,z+L.deep/2+1.2+(L.A-1.2)/2);w.renderOrder=1;lift.add(w)}
      // Soft dark where the boxes meet the deck
      const bays=Math.ceil(q.n/L.cap);if(q.n){const ao=new THREE.Mesh(new THREE.PlaneGeometry(bays*PX+5,L.deep+5).rotateX(-Math.PI/2),shade(.5));aos.push(ao);ao.position.set(x0+4+bays*PX/2-.15,DECK+.05,z);lift.add(ao)}
      // Long runs of one session carry its name across the whole wall.
      const mine=D.boxes.filter(o=>o.on===i),full=[];for(let c=0;c<bays;c++){const o=mine.slice(c*L.cap,(c+1)*L.cap);full.push(o.length===L.cap&&o[0].s>=0&&o.every(x=>x.s===o[0].s)?o[0].s:null)}
      for(let c=0;c<bays;){let e=c+1;while(e<bays&&full[e]===full[c])e++;const s=full[c],W=(e-c)*PX-2.4;
        if(s!==null&&e-c>1){const name=T.name(s),least=8.6/(L.ppm*.76),ink=dark(T.color(P,s))?'#173a48':'#fff';   // on one line or two, whichever is larger; cut only when neither fits
          const two=name.length>10&&halves(name,BOLD);
          const size=(l,cap)=>Math.min(cap*L.H,W*96/Math.max(...l.map(x=>wide(x,BOLD))));let lines=[name],hh=size(lines,.56);if(two&&size(two,.38)>hh*1.1){lines=two;hh=size(two,.38)}
          if(hh<least*.7){hh=least;lines=[trim(name,BOLD,W*96/hh)];if(lines[0].length<name.length*.6||hh>L.H*.7)lines=[]}
          lines.forEach((l,j)=>{const m=flat([[l,BOLD]],hh,1,ink);m.material.polygonOffset=true;m.material.polygonOffsetFactor=-2;m.position.set(x0+4+c*PX+1,DECK+L.H/2-(j-(lines.length-1)/2)*hh*1.08,z+L.deep/2+.06);m.renderOrder=3;m.userData={q:i,s};g.add(m);murals.push(m)});
          if(lines.length)mine.forEach(o=>{if(o.bay>=c&&o.bay<e)o.quiet=true})}
        c=e}
      // A yard crane rides over the longer stacks.
      if(bays>3&&q.n>=long){const w=L.deep+3.4,h=L.H+4.5,p=[],c='#1d4b66';for(const sx of [-3.6,3.6])for(const sz of [-w/2,w/2])p.push([B(.55,h,.55),c,sx,h/2,sz],[B(1.6,.8,.8),'#12303f',sx,.4,sz]);
        for(const sz of [-w/2,w/2])p.push([B(8,.5,.5),c,0,1.4,sz],[B(8,.4,.4),c,0,h-2.2,sz]);for(const sx of [-3.6,3.6])p.push([B(.6,1.1,w+1.6),c,sx,h,0]);p.push([B(7.6,.9,2.2),'#f6f8f4',0,h+.7,w*.16],[B(1.7,1.9,1.7),'#f6f8f4',2.2,h-1.3,w*.38],[B(1.72,.8,1.72),'#7fb6cb',2.2,h-1.1,w*.38]);
        const m=solid(p,lift);m.position.set(0,DECK,z);m.userData={crane:true,a:x0+4+bays*PX+4.4,b:x0+L.ends[i]-4.8,seed:i*1.7}}
    });
    for(let n=1;n*tick/L.cap*PX<Math.max(...L.ends)-6;n++){const x=x0+4+n*tick/L.cap*PX-.15,m=flat([[round(n*tick*UNIT[by]),BOLD]],Math.max(5.4,L.em*.72),.8,'#33505c');m.rotation.x=-Math.PI/2;m.position.set(x-m.userData.w/2,1.12,L.Z/2-LEDGE/2+.7);lift.add(m);fixed.push([B(.4,.06,1.6),'#33505c',x,1.1,L.Z/2-LEDGE+.8])}
    solid(fixed,lift);
    if(L.side){const zz=(RIM-LEDGE)/2,d=L.Z-RIM-LEDGE,m=new THREE.Mesh(B(L.yard,DECK+1,d),new THREE.MeshLambertMaterial({color:T.lin('#54727f')}));m.position.set(x0-L.yard/2,DECK/2-.5+.01,zz);m.receiveShadow=true;lift.add(m);
      for(let i=0;i<=L.quays.length;i++){const z=i?L.z[i-1]+L.deep/2+L.A+(L.step-L.deep-L.A-3)/2:0;if(i&&i<L.quays.length)fixed.push([B(L.yard-5,.05,.3),'#87a1ab',x0-L.yard/2,DECK+.03,z])}
      let from=-L.Z/2+RIM;L.z.forEach((z,i)=>{const a=z-L.deep/2-3.6;fixed.push([B(.7,.7,a-from),'#f4f1e6',x0,DECK-.33,(a+from)/2]);from=z+L.deep/2+L.A+.6});const to=L.Z/2-LEDGE;fixed.push([B(.7,.7,to-from),'#f4f1e6',x0,DECK-.33,(to+from)/2])}
    // Life on the shore and in the open water: never in container colours or shapes.
    const green=new THREE.Group(),p=[],sxx=-L.X/2+RIM,rnd=(n=>()=>(n=(n*16807)%2147483647)/2147483647)(77);
    for(let z=-L.Z/2+6,i=0;z<L.Z/2-LEDGE-3;i++){const h=1.4+rnd()*1.1,x=sxx+2.4+rnd()*(GRASS-4.8);p.push([Y(.22,.3,2,6),'#7d6a55',x,DECK+1,z],[new THREE.IcosahedronGeometry(h,1),['#4f9a6b','#5fab76','#3f8a63'][i%3],x,DECK+1.6+h*.8,z]);z+=3+rnd()*(i%5===4?15:4)}
    solid(p,green);g.add(green);
    const xr=L.X/2-RIM,free=L.ends.map(e=>xr-(x0+e)),at=free.indexOf(Math.max(...free)),boats=[];
    if(free[at]>60){const n=Math.min(66,free[at]-14),s=solid(ship(n),g);s.position.set(xr-n/2-5,0,L.z[at]+1);boats.push(s)}
    L.ends.map((e,i)=>[free[i],i]).sort((a,b)=>b[0]-a[0]).filter(([f,i])=>i!==at||free[at]<=60).slice(0,3).forEach(([f,i],n)=>{const s=solid(n%2?tug():sail(),g);s.position.set(xr-Math.min(f*.45,26)+2,0,L.z[i]+(n-1)*5);s.rotation.y=[.5,2.7,-.4][n];boats.push(s)});
    scene.add(g);return {g,lift,green,hits,murals,aos,boats,cranes:lift.children.filter(m=>m.userData.crane),L};
  };
  const hull=(n,w,h,c,top)=>{const s=new THREE.Shape();s.moveTo(-n/2,-w/2);s.lineTo(n*.3,-w/2);s.quadraticCurveTo(n*.44,-w*.42,n/2,0);s.quadraticCurveTo(n*.44,w*.42,n*.3,w/2);s.lineTo(-n/2,w/2);s.quadraticCurveTo(-n*.53,0,-n/2,-w/2);
    return [[new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false}).rotateX(-Math.PI/2),c,0,-.8,0],[new THREE.ExtrudeGeometry(s,{depth:.35,bevelEnabled:false}).rotateX(-Math.PI/2),top,0,h-.8,0]]};
  const ship=n=>{const p=[...hull(n,10.5,4.6,'#1b4157','#dfe8e4')],y=4.2;for(let x=-n*.22;x<n*.3;x+=9)p.push([B(7,.4,6.6),'#c5d2d0',x,y+.15,0]);
    p.push([B(8,3,8.6),'#fdfcf6',-n*.38,y+1.5,0],[B(6.4,2.4,7.4),'#fdfcf6',-n*.38,y+4.2,0],[B(4.6,2.2,8.8),'#fdfcf6',-n*.38+.6,y+6.5,0],[B(4.7,.8,8.9),'#2d5a70',-n*.38+.6,y+6.8,0],[Y(1,1.2,3.4),'#1b4157',-n*.38-2.2,y+8.6,0],[Y(1.03,1.03,.7),'#fdfcf6',-n*.38-2.2,y+9.2,0],[Y(.14,.2,8,6),'#fdfcf6',n*.4,y+4,0]);return p};
  const sail=()=>{const t=new THREE.Shape();t.moveTo(0,0);t.lineTo(3.2,0);t.lineTo(0,8);const u=new THREE.Shape();u.moveTo(0,0);u.lineTo(-2.2,0);u.lineTo(0,6.4);const o={depth:.08,bevelEnabled:false};
    return [...hull(7.4,2.4,1.5,'#fdfcf6','#d8b98a'),[Y(.09,.12,9,6),'#d8b98a',.4,5,0],[new THREE.ExtrudeGeometry(t,o),'#fffef8',.5,1.6,0],[new THREE.ExtrudeGeometry(u,o),'#e8f3f3',.2,1.6,0]]};
  const tug=()=>[...hull(10,4.2,2.3,'#1b4157','#dfe8e4'),[B(3.6,2.2,2.8),'#fdfcf6',.6,2.7,0],[B(2.6,1.5,2.4),'#fdfcf6',.9,4.5,0],[B(2.65,.6,2.45),'#2d5a70',.9,4.6,0],[Y(.45,.5,2,8),'#1b4157',-1.4,4.4,0]];
  const scrap=s=>{if(!s)return;s.g.traverse(o=>{if(o.geometry){o.geometry.dispose();if(o.material!==paintMat){if(o.material.map!==soft)o.material.map?.dispose();o.material.dispose()}}});scene.remove(s.g)};

  // ---- Words ----
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head);
  const key=T.el('ul','key',null,head),top=P.sessions.slice(0,6),left=P.sessions.length-top.length,kv=[];
  for(const g of top){const li=T.el('li','',null,key),b=T.btn('',()=>lit===g.k||sel!==null&&D.quays[mode][sel].s===g.k?T.close():show(g),li);T.el('i','',null,b).style.background=T.color(P,g.k);T.named(g.k,b);kv.push([T.el('b','','',b),g,b,li])}
  const more=T.el('li','','',key);more.className='more';
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const count=n=>n?T.many(n,'box','boxes'):'no boxes',size=()=>{const u=UNIT[by];return by==='cost'?u>=1?'$'+u.toLocaleString('en-US'):T.many(Math.round(u*100),'cent'):u>=1e9?`${u/1e9} billion`:u>=1e6?`${u/1e6} million`:u.toLocaleString('en-US')},one=()=>size()+(by==='cost'?'':UNIT[by]===1?' token':' tokens');
  const facts=T.factbar(el,P,{day(){const q=T.stats(P);dayCard(P.days.findIndex(d=>d.k===(by==='cost'?q.bigDayCost:q.bigDay).k))},sessions(){roll()},session(){show(by==='cost'?P.sessions[0]:T.stats(P).bigSession)}});
  const tools=T.el('div','tools',null,el);
  const group=(name,list,get,put)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return list.map(([k,l])=>[k,T.btn(l,()=>{if(get()===k)return;T.close();put(k)},w),get])};
  const ub=[...group('One quay per',[['time',{day:'Days',week:'Weeks',month:'Months'}[every]],['session','Sessions']],()=>mode,k=>{mode=k;words();arrange('move')}),
    ...group('Count',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k;deal();stock();words();arrange('drop')})];
  const words=()=>{for(const [k,b,get] of ub)b.setAttribute('aria-pressed',k===get());
    const c=by==='cost',m=v();facts.set(by);h1.textContent=c?T.usd(P.cost):T.tok(P.tokens);
    sub.textContent=`${c?'at API prices':'tokens'}, ${T.range(P.from,P.last)}. ${D.N?`${count(D.N)} of ${size()}${D.N===1?'':' each'}, one quay per ${mode==='time'?every:'session'}. ${T.press} a quay to see inside.`:P[by]?'That is too little for a single box.':c?'Nothing here had a price, so there are no boxes. Tokens still has them.':'There are no boxes yet.'}`;
    kv.sort((a,b)=>b[1][m]-a[1][m]);kv.forEach(([e,g,,li],i)=>{e.textContent=T.fmt(by,g[m]);if(key.children[i]!==li)key.insertBefore(li,key.children[i])});
    const none=D.N&&D.small.length&&!D.shared;more.hidden=left<1&&!none;more.textContent=(left?`${left.toLocaleString('en-US')} ${left===1?'other is':'others are'} gray.`:'')+(none?` ${D.small.length.toLocaleString('en-US')} too small for a box.`:D.small.length>1&&D.shared?` ${D.small.length.toLocaleString('en-US')} too small for a box share ${count(D.shared)}.`:'')};

  // ---- Cards ----
  const inBoxes=x=>!x?'No boxes':x<UNIT[by]/2?'Less than one box':`About ${count(Math.round(x/UNIT[by]))}`;
  const sorted=l=>by==='cost'?l:[...l].sort((a,b)=>b[1]-a[1]);
  const show=g=>{const i=mode==='session'?D.quays.session.findIndex(q=>q.s===g.k):-1;if(i>=0)return pick(i,g.k);
    const l=bySize(),n=l.indexOf(g),few=g[v()]<UNIT[by];open(null,true);
    T.card({title:T.full(g.k),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices. ${span(g)}${few&&D.N?'. Too small for a box of its own':''}`,items:daysOf(g),prev:n>0?()=>show(l[n-1]):null,next:n<l.length-1?()=>show(l[n+1]):null,close(){open(null)}});
    lit=few?-1:g.k;tint()};
  const bySize=()=>[...P.sessions].sort((a,b)=>b[v()]-a[v()]),daysOf=g=>g.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]);
  const span=g=>{const d=[...new Set(g.rows.map(r=>r.d))].sort((a,b)=>a-b),n=d.length;return n===1?`1 day, ${T.date(d[0])}`:`${n} days, ${T.date(d[0])} to ${T.date(d[n-1])}`};
  // Every session as a list whose names open their cards
  const roll=()=>{const l=bySize();open(null,true);T.card({title:l.length===1?'1 session':`All ${l.length.toLocaleString('en-US')} sessions`,sub:`Most ${by==='cost'?'expensive':'tokens'} first. ${T.press} a name to see its days.`,items:l.map(g=>[T.full(g.k),g.t,g.c]),close(){open(null)}});
    document.querySelectorAll('#card li span').forEach((s,i)=>{const n=s.textContent;s.textContent='';T.btn(n,()=>show(l[i]),s,'go').title=n})};
  const open=(i,card=i!==null)=>{sel=i;day=null;lit=null;tint();el.classList.toggle('picked',card);facts.classList.toggle('away',card);tip.hidden=true;ring.visible=false;zoom=1;pan.x=pan.y=0;room=null};
  const pick=i=>{
    const l=D.quays[mode],q=l[i];if(!q)return;open(i);const g=q.g,sum=`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices, ${count(q.n)}${q.s!==undefined?`. ${span(g)}`:''}`;
    T.card({title:mode==='time'?every==='month'?timeName(g):every==='day'?T.date(g.k,{weekday:'long'}):stretch(g):q.name,sub:sum,
      items:sorted(q.rest?q.rest.map(s=>[T.full(s.k),s.t,s.c]):mode==='time'?T.sessionItems(g):[]).concat(mode==='session'&&!q.rest?daysOf(g):[]),
      prev:i?()=>pick(i-1):null,next:i<l.length-1?()=>pick(i+1):null,close(){open(null)}});
    if(q.s!==undefined)for(const [,g,b] of kv)b.setAttribute('aria-pressed',g.k===q.s);
  };
  const dayCard=i=>{const g=P.days[i];if(!g)return;const at=times.findIndex(t=>t.k===slot(g.k));if(mode==='time'&&every==='day')return pick(at);open(mode==='time'?at:null,true);day=i;
    const on=mode==='time'?`, on the ${every==='week'?stretch(times[at]):timeName(times[at])} quay`:'';
    T.card({title:T.date(g.k,{weekday:'long'}),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices. ${inBoxes(g[v()])}${on}`,items:sorted(T.sessionItems(g)),prev:i?()=>dayCard(i-1):null,next:i<P.days.length-1?()=>dayCard(i+1):null,close(){open(null)}})};
  const tint=()=>{for(const [,g,b] of kv)b.setAttribute('aria-pressed',g.k===lit);
    D.boxes.forEach((b,i)=>boxes.setColorAt(i,sel!==null?b.on===sel&&(lit===null||b.s===lit)?b.hue:hx.copy(b.hue).lerp(PALE,.62):lit===null||b.s===lit?b.hue:PALE));if(boxes.instanceColor)boxes.instanceColor.needsUpdate=true;for(const m of set?.murals||[])m.visible=sel!==null?m.userData.q===sel:lit===null||m.userData.s===lit};

  // ---- Moving boxes ----
  let mv=null;const now={w:0,d:0,k:1};
  const write=()=>{D.boxes.forEach((b,i)=>{const s=b.off?0:1;mm.makeScale(s,s,s).setPosition(b.p[0],b.p[1],b.p[2]);boxes.setMatrixAt(i,mm);if(b.quiet&&!mv)mm.makeScale(0,0,0);tags.setMatrixAt(i,mm)});boxes.instanceMatrix.needsUpdate=tags.instanceMatrix.needsUpdate=true;boxes.boundingSphere=null};
  const arrange=kind=>{
    room=null;measure();L=place();scrap(old);old=set;set=pave();if(old)for(const m of old.murals)m.visible=false;
    const still=T.reduced||kind==='none',far=Math.max(0,...D.boxes.map(b=>b.bay))||1;
    D.boxes.forEach((b,i)=>{b.from=kind==='move'&&b.p?b.p:[b.at[0],b.at[1]+16,b.at[2]];b.p=[...b.from];b.off=kind==='drop';
      b.wait=kind==='move'?(1-b.from[1]/20)*.2+((i*.618)%1)*.3:b.bay/far*.62+b.tier*.035+b.on*.02;b.time=kind==='move'?.95:.42});
    mv={t:0,kind,end:Math.max(.6,...D.boxes.map(b=>b.wait+b.time))+.02};
    if(still){for(const b of D.boxes){b.p=[...b.at];b.off=false}mv=null;scrap(old);old=null}
    if(!now.w||still){now.w=L.X;now.d=L.Z}
    if(!old&&!still)set.fresh=true;
    write();tint();rise(mv?0:1);
    sun.position.set(-.5,.95,.62).multiplyScalar(260);const R=Math.hypot(L.X,L.Z)/2+6;Object.assign(sun.shadow.camera,{left:-R,right:R,top:R*.86,bottom:-R*.86,near:40,far:520});sun.shadow.camera.updateProjectionMatrix();
  };
  const rise=k=>{   // new quays come up out of the water while the old ones go down
    const up=set.fresh?1:T.ease((k-.3)/.6);set.lift.position.y=(1-up)*-7;set.green.scale.y=(set.fresh?1:Math.max(.001,up));
    for(const b of set.boats)b.visible=k>.35||!!set.fresh;for(const m of set.murals)m.material.opacity=Math.max(0,Math.min(1,(k-.86)/.14));for(const m of set.aos)m.material.opacity=.5*Math.max(0,Math.min(1,(k-.45)/.4));
    if(old){const dn=T.ease(k/.5);old.lift.position.y=dn*-7;old.green.scale.y=(Math.max(.001,1-dn));for(const b of old.boats)b.visible=k<.2;if(k>=.6){scrap(old);old=null}}};
  const ring=new THREE.LineSegments(new THREE.EdgesGeometry(B(BL+.12,BH+.1,BW+.12)),new THREE.LineBasicMaterial({color:T.lin('#0b2433')}));ring.visible=false;scene.add(ring);

  // ---- The eye ----
  const spin={yaw:YAW,pitch:PITCH,ty:YAW,tp:PITCH},pan={x:0,y:0},look={x:0,y:0,z:0,dist:0,ox:0,oy:0},probe=new THREE.PerspectiveCamera(FOV,1,1,6000);let zoom=1,touched=0,sway=0,first=true,view=null;
  const card=document.getElementById('card');
  const measure=()=>{   // the space the words leave free, for the whole port
    const on=el.classList.contains('picked');el.classList.remove('picked');
    const w=el.clientWidth,h=el.clientHeight,q=el.getBoundingClientRect(),k=key.getBoundingClientRect(),f=facts.getBoundingClientRect(),hd=head.getBoundingClientRect(),small=w<=700;
    room={l:small?8:Math.min(w*.4,Math.max(k.width?k.right:0,sub.getBoundingClientRect().right)-q.left+10),r:w-(small?8:w*.022),t:small?hd.bottom-q.top+8:70,b:f.top-q.top-12};{const n=document.createRange();n.selectNodeContents(h1);const b=n.getBoundingClientRect();room.hr=b.right-q.left+12;room.hb=b.bottom-q.top+4}
    el.classList.toggle('picked',on);view=room;
    if(!card.hidden){const c=card.getBoundingClientRect(),n=head.getBoundingClientRect();
      if(w<=900)view={...room,t:n.bottom-q.top+8,b:Math.max(n.bottom-q.top+90,c.top-q.top-8),l:8,r:w-8};
      else if(on)view={l:20,r:c.left-q.left-18,t:h1.getBoundingClientRect().bottom-q.top+14,b:h-74};}
    const s=el.style;s.setProperty('--l',(!on&&w>700?Math.max(room.l,room.hr)-14:-70)+'px');s.setProperty('--t',(!on&&w>700?46:view.t-10)+'px');s.setProperty('--b',(!on?h-room.b:70)+'px')};
  const corners=()=>{const o=[],add=(x0,x1,y0,y1,z0,z1)=>{for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1])o.push([x,y,z])};
    if(sel===null){add(-L.X/2,L.X/2,-5,1,-L.Z/2,L.Z/2);L.quays.forEach((q,i)=>add(L.x0,L.x0+Math.ceil(q.n/L.cap)*PX+4,DECK,DECK+L.H+(q.n>3*L.cap?6:1),L.z[i],L.z[i]))}
    else add(L.x0-(L.side?L.widths[sel]+8:6),L.x0+L.ends[sel]+5,0,DECK+L.H+6,L.z[sel]-L.deep/2-4,L.z[sel]+L.deep/2+L.A+3);return o};
  const goal={x:0,y:0,z:0,dist:400,ox:0,oy:0};let pts8=null,ptsFor=null;
  const set3=(c,g)=>{const k=Math.cos(spin.pitch);c.position.set(g.x+Math.sin(spin.yaw)*k*g.dist,g.y+Math.sin(spin.pitch)*g.dist,g.z+Math.cos(spin.yaw)*k*g.dist);c.lookAt(g.x,g.y,g.z)};
  const aim=()=>{
    const w=el.clientWidth,h=el.clientHeight,id=L.X+'/'+L.Z+'/'+sel+mode;if(ptsFor!==id){ptsFor=id;pts8=corners();goal.x=goal.y=goal.z=0;let n=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const p of pts8)p.forEach((c,i)=>{lo[i]=Math.min(lo[i],c);hi[i]=Math.max(hi[i],c)});goal.x=(lo[0]+hi[0])/2;goal.y=(lo[1]+hi[1])/2;goal.z=(lo[2]+hi[2])/2}
    probe.aspect=w/h;probe.updateProjectionMatrix();let a,b,d,e;
    let l=view.l;const free=!el.classList.contains('picked')&&w>700&&view.l<view.hr;   // the back corner may slip under the sentence, never under the big number
    for(let i=0;i<(free?9:3);i++){set3(probe,goal);probe.updateMatrixWorld();probe.matrixWorldInverse.copy(probe.matrixWorld).invert();a=d=1e9;b=e=-1e9;for(const p of pts8){v3.set(p[0],p[1],p[2]).project(probe);a=Math.min(a,v3.x);b=Math.max(b,v3.x);d=Math.min(d,v3.y);e=Math.max(e,v3.y)}
      const far=i<(free?8:2);if(far)goal.dist=Math.min(4000,Math.max(40,goal.dist*Math.max((b-a)*w/2/(view.r-l),(e-d)*h/2/(view.b-view.t))));
      if(far&&free){v3.set(-L.X/2,1,-L.Z/2).project(probe);const x=(v3.x-a)*w/2+l,y=(e-v3.y)*h/2+(view.t+view.b)/2-(e-d)*h/4;if(y<view.hb&&x<view.hr)l+=view.hr-x}}
    goal.ox=(a+b)/4*w+w/2-(l+view.r)/2;goal.oy=h/2-(d+e)/4*h-(view.t+view.b)/2};
  const near=(px,py,f)=>{const z=Math.min(1.6,Math.max(.12,zoom*f)),k=zoom/z,cx=el.clientWidth/2-goal.ox,cy=el.clientHeight/2-goal.oy;pan.x=(px-cx)-((px-cx)-pan.x)*k;pan.y=(py-cy)-((py-cy)-pan.y)*k;zoom=z;if(zoom>=1&&f>1){pan.x*=.6;pan.y*=.6}touched=1};

  // ---- Pointer ----
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2();
  const at=e=>{if(mv)return null;const b=S.canvas.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);
    const x=ray.intersectObject(boxes)[0],y=ray.intersectObjects(set.hits)[0];if(x&&(!y||x.distance<y.distance))return {box:D.boxes[x.instanceId],on:D.boxes[x.instanceId].on};return y?{on:y.object.userData.q}:null};
  const say=(x,y,lines)=>{tip.replaceChildren();lines.forEach((l,i)=>{if(i)tip.append(T.el('br'));tip.append(i?l:T.el('b','',l))});tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.transform=`translate(${Math.max(8,Math.min(x+16,el.clientWidth-w-8))}px,${Math.max(64,y-h-12)}px)`};
  const point=e=>{const h=hover=at(e);S.canvas.style.cursor=h?'pointer':'grab';ring.visible=!!h?.box;if(!h){tip.hidden=true;return}
    const b=h.box,q=D.quays[mode][h.on];if(b){ring.position.set(...b.p);
      const t=times[b.q],c=D.cols[b.j],n=D.n[b.q][b.j],val=T.fmt(by,D.ex[b.q][b.j]*UNIT[by]),w=every==='day'?T.date(t.k,{weekday:'short'}):timeName(t);
      const few=b.s<0?new Set(c.rows.filter(x=>slot(x.d)===t.k).map(x=>x.s)).size:0;
      say(e.clientX,e.clientY,b.s<0?[`${T.many(few,'small session')}, ${w}`,few===1?`${val} in ${count(n)}`:`${val} together, sharing ${count(n)}`,`One box is ${one()}, rounded`]:[T.full(b.s),`${w}: ${val} in ${count(n)}`,`One box is ${one()}, rounded`])}
    else say(e.clientX,e.clientY,[q.name,`${T.tok(q.g.t)}, ${T.usd(q.g.c)}`,`${q.n?count(q.n):'No boxes'}${q.sessions>1?`, ${T.many(q.sessions,'session')}`:''}`])};
  let drag=null;const pts=new Map();S.canvas.style.touchAction='none';
  const mid=()=>{const [a,b]=[...pts.values()];return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,s:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}};
  S.canvas.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);S.canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,ty:spin.ty,tp:spin.tp,px:pan.x,py:pan.y,slide:e.shiftKey||e.button===2,moved:pts.size>1?99:0,pinch:pts.size>1?mid():null};touched=1});
  S.canvas.addEventListener('pointermove',e=>{
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);tip.hidden=true;ring.visible=false;
      if(pts.size>1){const m=mid(),p=drag.pinch;pan.x+=m.x-p.x;pan.y+=m.y-p.y;if(m.s>8&&p.s>8)near(m.x,m.y,p.s/m.s);drag.pinch=m;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));if(drag.moved<5||drag.pinch)return;
      if(drag.slide){pan.x=drag.px+dx;pan.y=drag.py+dy}else{spin.ty=Math.max(-1.35,Math.min(1.35,drag.ty-dx*.005));spin.tp=Math.min(1.4,Math.max(.16,drag.tp+dy*.004))}return}
    point(e)});
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<6&&e.type==='pointerup'){const h=at(e);if(h&&h.on!==sel)pick(h.on);else if(!h)T.close()}if(!pts.size)drag=null};
  S.canvas.addEventListener('pointerup',up);S.canvas.addEventListener('pointercancel',up);
  S.canvas.addEventListener('pointerleave',()=>{tip.hidden=true;ring.visible=false});
  S.canvas.addEventListener('contextmenu',e=>e.preventDefault());
  S.canvas.addEventListener('dblclick',()=>{zoom=1;pan.x=pan.y=0;spin.ty=YAW;spin.tp=PITCH});
  S.canvas.addEventListener('wheel',e=>{e.preventDefault();near(e.clientX,e.clientY,Math.exp(e.deltaY*.0012))},{passive:false});

  deal();stock();words();arrange('drop');
  return {size(w,h){S.size(w,h);const k=S.r.getPixelRatio()*.6;mirror.setSize(Math.max(2,w*k|0),Math.max(2,h*k|0));const was=L;measure();const l=place();if(l.cap!==was.cap||Math.abs(l.em/was.em-1)>.08)arrange('none');else L.ppm=l.ppm;room=null;first=true},
    key(e,down){if(!down||e.target.closest?.('.tools')&&e.key===' ')return;const s={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key],n=D.quays[mode].length;
      if(s&&day!==null){e.preventDefault();dayCard(Math.min(P.days.length-1,Math.max(0,day+s)))}
      else if(s){e.preventDefault();pick(sel===null?(s>0?0:n-1):Math.min(n-1,Math.max(0,sel+s)))}
      else if('+=-'.includes(e.key))near((view.l+view.r)/2,(view.t+view.b)/2,e.key==='-'?1.2:1/1.2);else if(e.key==='0'){zoom=1;pan.x=pan.y=0;spin.ty=YAW;spin.tp=PITCH}},
    frame(dt,t){
      if(!room)measure();
      if(mv){mv.t+=dt;const done=mv.t>=mv.end,k=done?1:mv.t/mv.end,arc=mv.kind==='move';
        D.boxes.forEach((b,i)=>{const x=done?1:Math.min(1,Math.max(0,(mv.t-b.wait)/b.time));b.off=!arc&&x<=0;
          if(arc){const e=x*x*x*(x*(x*6-15)+10);for(let a=0;a<3;a++)b.p[a]=T.mix(b.from[a],b.at[a],e);b.p[1]+=Math.sin(Math.PI*e)*(16+(i*.382%1)*16)}
          else{b.p[0]=b.at[0];b.p[2]=b.at[2];b.p[1]=b.at[1]+16*(1-x*x*(3-2*x))}
          if(done)b.p=[...b.at]});
        const kind=mv.kind;if(done){mv=null;set.fresh=false}write();rise(k);if(kind==='move'){now.w=T.mix(now.w,L.X,1-Math.exp(-dt*6));now.d=T.mix(now.d,L.Z,1-Math.exp(-dt*6))}}
      const m=T.reduced||first?1:1-Math.exp(-dt*5);
      now.w=T.mix(now.w,L.X,m);now.d=T.mix(now.d,L.Z,m);fitTray(now.w,now.d);
      for(const c of set.cranes){const u=c.userData;c.position.x=T.mix(u.a,u.b,T.reduced?.6:.5+.5*Math.sin(t*.05+u.seed))}
      if(!T.reduced)set.boats.forEach((b,i)=>{b.position.y=Math.sin(t*.8+i*2)*.12;b.rotation.x=Math.sin(t*.6+i)*.012});
      if(!T.reduced&&!touched&&sel===null){sway+=dt;spin.ty=YAW+Math.sin(sway*.14)*.05}
      const q=T.reduced?1:Math.min(1,dt*9);spin.yaw=T.mix(spin.yaw,spin.ty,q);spin.pitch=T.mix(spin.pitch,spin.tp,q);
      aim();for(const k of ['x','y','z','ox','oy'])look[k]=T.mix(look[k],goal[k]-(k==='ox'?pan.x:k==='oy'?pan.y:0),m);look.dist=T.mix(look.dist,goal.dist*zoom,m);
      if(first){first=false;aim();Object.assign(look,goal);look.dist=goal.dist*zoom*(T.reduced?1:1.06)}
      const w=el.clientWidth,h=el.clientHeight;cam.near=Math.max(1,look.dist*.25);cam.far=look.dist*3+300;set3(cam,look);cam.setViewOffset(w,h,look.ox,look.oy,w,h);cam.updateMatrixWorld();
      // Small lettering only when it is large enough to read
      const ppm=h/(2*Math.tan(FOV*Math.PI/360)*look.dist),o=Math.min(1,Math.max(0,(ppm-6.5)/3));tagMat.opacity=o;tags.visible=o>.02;
      el.classList.toggle('misty',zoom<.97||el.classList.contains('picked')||Math.abs(pan.x)+Math.abs(pan.y)>8);
      if(T.still)return;
      uni.uT.value=T.reduced?3:t*.5;
      eye.fov=FOV;eye.aspect=w/h;eye.near=cam.near;eye.far=cam.far;eye.setViewOffset(w,h,-look.ox,look.oy,w,h);eye.position.copy(cam.position);eye.position.y*=-1;eye.up.set(0,-1,0);eye.lookAt(look.x,-look.y,look.z);eye.updateMatrixWorld();eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      uni.uM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      const hide=[water,under,...rims,tags,ring],was=hide.map(m=>m.visible);hide.forEach(m=>{m.visible=false});
      r.shadowMap.autoUpdate=true;r.setRenderTarget(mirror);r.clear();r.render(scene,eye);r.setRenderTarget(null);r.shadowMap.autoUpdate=false;
      hide.forEach((m,i)=>{m.visible=was[i]});r.render(scene,cam);
    },destroy(){el.classList.remove('harbor','picked','misty');el.removeAttribute('style');scrap(set);scrap(old);mirror.dispose();atlas?.dispose();soft.dispose();boxes.dispose();tags.dispose();S.destroy()}};
}});
}
