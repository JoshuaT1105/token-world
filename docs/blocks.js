// Neighborhoods: every session is a neighborhood whose ground is its tokens, with one building per day it was used.
// One scale runs through everything: one paving square of ground and one floor of a building are both 25M tokens (or $25), less for a small history.
WORLDS.push({key:'blocks',label:'Neighborhoods',bg:'linear-gradient(#1f6a55,#397b54 60%,#a5c87f 76%,#cfe19d)',fg:'#fff',on:'#1d5b49',make(el,P){
  el.style.setProperty('--ink','#12362c');el.classList.add('blocks');
  const S=T.stage(el,{fov:30}),{scene,cam}=S;S.r.shadowMap.autoUpdate=false;
  // The tallest building gets a sensible number of floors: a round unit, kept at 25 of its kind for most people.
  const free=P.cost<=0,unitOf=(k,base)=>{const m=new Map();for(const r of P.rows){const id=r.s+' '+r.d;m.set(id,(m.get(id)||0)+r[k])}const most=Math.max(...m.values()),sum=k==='t'?P.tokens:P.cost;
    if(!(most>0)||sum/base>=30&&sum/base<=1500&&most/base<=70)return base;
    for(let p=Math.floor(Math.log10(most/36));;p++)for(const n of [1,2.5,5]){const u=+(n*10**p).toPrecision(3);if(most/u<=36&&sum/u<=1500)return u}};
  const UNIT={tokens:unitOf('t',25e6),cost:unitOf('c',25)},FLOOR=.5,PAVE=2.5;            // world height of a floor, world area of a paving square
  const LAND='#b9d08c',STREET='#f1ead9',SOIL='#d5d2b0',FADE='#c8d0bf',SLAB='#f3e8d0';
  const phone=()=>el.clientWidth<=560;
  const few=P.last-P.from<7,YAW=-.3,spin0=phone()?.86:.78;   // the resting view
  const dated=P.last-P.from>330?{year:'numeric'}:{};   // over a year of days, so dates carry their year
  let by='tokens',sort='big',until=P.last,seed=1;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight('#d3e8f5','#a59a6c',.62));
  const sun=new THREE.DirectionalLight('#ffedc8',.72);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;scene.add(sun,sun.target);

  // ---------- one box with small bevels, used for every plot and building ----------
  // Each corner is stored as a sign plus how far to step in, so the bevel keeps its width at any size.
  const bevelBox=()=>{
    const p=[],n=[],ins=[],q=(vs,nn)=>{for(const i of vs.length===3?[0,1,2]:[0,1,2,0,2,3]){p.push(...vs[i][0]);ins.push(...vs[i][1]);n.push(...nn)}};
    const v=(x,y,z,face)=>[[x*.5,y,z*.5],[face==='x'?0:x,y&&face!=='y'?1:0,face==='z'?0:z]];
    const r=Math.SQRT1_2,t=1/Math.sqrt(3);
    const turn=(a,b)=>a>0?b:[b[0],...b.slice(1).reverse()];
    for(const s of [-1,1]){
      q(turn(s,[v(s,0,1,'x'),v(s,0,-1,'x'),v(s,1,-1,'x'),v(s,1,1,'x')]),[s,0,0]);
      q(turn(s,[v(-1,0,s,'z'),v(1,0,s,'z'),v(1,1,s,'z'),v(-1,1,s,'z')]),[0,0,s]);
      q(turn(s,[v(s,1,1,'x'),v(s,1,-1,'x'),v(s,1,-1,'y'),v(s,1,1,'y')]),[s*r,r,0]);
      q(turn(s,[v(-1,1,s,'z'),v(1,1,s,'z'),v(1,1,s,'y'),v(-1,1,s,'y')]),[0,r,s*r]);
      for(const u of [-1,1]){const k=s*u;q(turn(-k,[v(s,0,u,'x'),v(s,0,u,'z'),v(s,1,u,'z'),v(s,1,u,'x')]),[s*r,0,u*r]);q(turn(-k,[v(s,1,u,'x'),v(s,1,u,'z'),v(s,1,u,'y')]),[s*t,t,u*t])}
    }
    q([v(-1,1,1,'y'),v(1,1,1,'y'),v(1,1,-1,'y'),v(-1,1,-1,'y')],[0,1,0]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('ins',new THREE.Float32BufferAttribute(ins,3));
    return g;
  };
  const SIZE='vec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));';
  const STEP='float bv=min(BEVEL,.22*min(sz.x,min(sz.y,sz.z)));transformed-=ins*vec3(1.,1.,1.)*bv/sz;';
  const patch=(m,bevel,head,color)=>{m.onBeforeCompile=s=>{
    s.vertexShader=`#define BEVEL ${bevel}\nattribute vec3 ins;attribute float more;varying vec3 vP;varying vec3 vS;varying vec3 vO;varying float vMore;\n`+s.vertexShader
      .replace('#include <beginnormal_vertex>',SIZE+'vec3 objectNormal=normal*sz;vO=normal;')
      .replace('#include <begin_vertex>','vec3 transformed=position;'+STEP+'vP=transformed*sz;vS=sz;vMore=more;');
    s.fragmentShader='varying vec3 vP;varying vec3 vS;varying vec3 vO;varying float vMore;\n'+head+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+color)};m.customProgramCacheKey=()=>'blocks'+bevel;return m};  // the key keeps three.js from sharing one program between the two
  const depth=bevel=>{const m=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});m.onBeforeCompile=s=>{s.vertexShader=`#define BEVEL ${bevel}\nattribute vec3 ins;\n`+s.vertexShader.replace('#include <begin_vertex>',SIZE+'vec3 transformed=position;'+STEP)};m.customProgramCacheKey=()=>'blocksdepth'+bevel;return m};
  // Buildings: a row of windows for every whole floor, so floors can be counted. Far away the rows melt into an even tone.
  const LINE=`float band(float x,float a,float b){float w=max(fwidth(x),1e-4);float f=fract(x);return clamp((f-a)/w+.5,0.,1.)*clamp((b-f)/w+.5,0.,1.);}\n`;
  const wallMat=patch(new THREE.MeshLambertMaterial({color:'#fff'}),'.07',LINE,`
    if(vO.y>.9){float e=min(vS.x*.5-abs(vP.x),vS.z*.5-abs(vP.z));float r=min(.24,vS.x*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.97,.9),.42+.2*smoothstep(r-.02,r+.02,e));}
    else if(abs(vO.y)<.1&&vMore>.5){
      float along=abs(vO.x)>.5?vP.z/vS.z:vP.x/vS.x,wide=abs(vO.x)>.5?vS.z:vS.x;
      float n=max(2.,floor(wide/.42)),u=(along+.5)*n,v=vP.y/${FLOOR.toFixed(3)};
      float inside=step(floor(v)+1.,vS.y/${FLOOR.toFixed(3)}+.001);
      float w=band(u,.2,.8)*band(v,.26,.78),far=smoothstep(.35,.9,max(fwidth(u),fwidth(v)));
      float h=fract(sin(dot(floor(vec2(u,v))+vMore,vec2(12.99,78.23)))*43758.5);
      float pale=1.-smoothstep(.0,.05,distance(diffuseColor.rgb,vec3(${T.lin(FADE).toArray().map(v=>v.toFixed(4)).join()})));vec3 glass=mix(vec3(.03,.075,.11),vec3(.10,.2,.26),h*h);
      diffuseColor.rgb=mix(diffuseColor.rgb*1.16,glass,mix(w,.26,far)*inside*.86*(1.-.72*pale));
      diffuseColor.rgb*=.8+.2*smoothstep(0.,1.6,vP.y);
    }`);
  // Plots: paved from the left as the session's running total grows, bare soil until then.
  const plotMat=patch(new THREE.MeshLambertMaterial({color:'#fff'}),'.05',LINE,`
    float side=${Math.sqrt(PAVE).toFixed(4)};vec2 g=vec2(vP.x+vS.x*.5,vS.z*.5-vP.z)/side;
    float a=clamp((vMore-(vP.x/vS.x+.5))*vS.x/max(fwidth(vP.x),1e-4)+.5,0.,1.);if(vMore>=1.)a=1.;if(vMore<=0.)a=0.;
    if(vO.y>.9){vec2 fw=max(fwidth(g),1e-4);vec2 l=1.-smoothstep(vec2(.018),vec2(.018)+fw,min(fract(g),1.-fract(g)));float ln=max(l.x,l.y)*clamp(1.3-max(fw.x,fw.y)*3.,0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*.72,vec3(1.),.12),ln*.55);}
    diffuseColor.rgb=mix(vec3(.60,.58,.37),diffuseColor.rgb,a);`);
  const boxes=(count,mat,dep)=>{const g=bevelBox();g.setAttribute('more',new THREE.InstancedBufferAttribute(new Float32Array(count),1));const m=new THREE.InstancedMesh(g,mat,count);m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(count*3),3);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.customDepthMaterial=dep;return m};

  // ---------- the data as plots and buildings (these objects stay, only their targets change) ----------
  const lots=P.sessions.map((s,i)=>({i,s,col:new THREE.Color(),x:0,z:0,w:0,d:0,f:null,to:{},frac:0,goal:0,b:[]}));
  const lotOf=new Map(lots.map(l=>[l.s.k,l])),houses=[];
  for(const l of lots){const m=new Map();for(const r of l.s.rows){const q=m.get(r.d)||m.set(r.d,{d:r.d,t:0,c:0}).get(r.d);q.t+=r.t;q.c+=r.c}
    for(const q of [...m.values()].sort((a,b)=>a.d-b.d)){const b={...q,l,i:houses.length,x:0,z:0,f:0,h:0,to:{},goal:0,wait:0};l.b.push(b);houses.push(b)}}
  const plots=boxes(lots.length,plotMat,depth('.05')),walls=boxes(houses.length,wallMat,depth('.07'));scene.add(plots,walls);
  // A soft dark pool where each building meets the ground
  const sc=document.createElement('canvas');sc.width=sc.height=64;{const x=sc.getContext('2d'),im=x.createImageData(64,64);for(let i=0;i<64;i++)for(let j=0;j<64;j++){const q=v=>Math.max(0,Math.abs(v-31.5)/31.5-.62)/.38,r=Math.min(1,Math.hypot(q(i),q(j)));im.data[(j*64+i)*4+3]=255*(1-r)*(1-r)}x.putImageData(im,0,0)}
  const softTex=new THREE.CanvasTexture(sc),poolMat=new THREE.MeshBasicMaterial({map:softTex,color:T.lin('#10261e'),transparent:true,opacity:.36,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const flat=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),pools=new THREE.InstancedMesh(flat,poolMat,houses.length);pools.frustumCulled=false;pools.renderOrder=1;scene.add(pools);

  // ---------- the town plan ----------
  const val=o=>o[by==='cost'?'c':'t'],areaOf=l=>by==='cost'&&free?PAVE:val(l.s)/UNIT[by]*PAVE,tallOf=b=>val(b)/UNIT[by]*FLOOR;
  const ROAD=1.25,LANE=.85,LIFT=.14,LOW=-.12,rise=l=>l.to.named?LIFT:LOW;
  let town={W:1,x0:0,x1:1,z0:0,z1:1},order=[];
  const inOrder=l=>[...l].sort(sort==='big'?(a,b)=>val(b.s)-val(a.s):(a,b)=>b.b[0].d-a.b[0].d||val(b.s)-val(a.s));
  const plan=()=>{
    const all=inOrder(lots),sum=all.reduce((a,l)=>a+areaOf(l),0),min=Math.max(1.9,sum*(sort==='big'?.004:.012));  // by date, only clearly big sessions get a street front, or slivers appear
    const big=all.filter(l=>areaOf(l)>=min),small=all.filter(l=>areaOf(l)<min);
    // Rows of big plots. In a row every plot has the same depth, so width alone carries the amount and the area is exact.
    // Try many widths and all ways to break into rows; keep plots near a pleasant shape and tall buildings at the back.
    // Thousands of small plots stand closer together, so they still make a village and not a meadow.
    const near=Math.min(1,Math.max(.34,Math.sqrt(260/(small.length||1)))),cell=.42*near,grass=.34*near;
    const village=small.reduce((a,l)=>a+(Math.max(cell,Math.sqrt(areaOf(l)))+grass)**2,0)*(sort==='big'?1.4:2.6),base=Math.sqrt(sum),want=phone()?1.05:el.clientWidth<=700||few?1.5:2.1;let best=null;
    for(let k=.9;k<2.5;k+=.05){const W=base*k,n=big.length,c=[0],from=[0];
      const row=(i,j)=>{let a=0;for(let q=i;q<j;q++)a+=areaOf(big[q]);const room=W-(j-i-1)*LANE;if(room<W*.4)return null;const d=Math.max(a/room,Math.min(3,Math.sqrt(a/(j-i)/2.1))),used=a/d+(j-i-1)*LANE;let v=(1-used/W)*base*.35;
        for(let q=i;q<j;q++){const ar=areaOf(big[q]),r=Math.log(ar/d/d/1.5);v+=Math.max(3,Math.sqrt(ar))*r*r*(r<0?2.4:1);const top=Math.max(...big[q].b.map(tallOf));if(i>0)v+=Math.max(0,top-5)*5}
        return {d,v,used}};
      for(let j=1;j<=n;j++){c[j]=1e9;for(let i=0;i<j;i++){const r=row(i,j);if(r&&c[i]+r.v<c[j]){c[j]=c[i]+r.v;from[j]=i}}}
      const cuts=[];for(let j=n;j>0;j=from[j])cuts.unshift([from[j],j]);
      const D=cuts.reduce((a,[i,j])=>a+row(i,j).d+ROAD,0)+(small.length?4+village/W:0),v=c[n]/base+Math.log(W/D/want)**2*9;
      if(!best||v<best.v)best={v,W,rows:cuts.map(([i,j])=>({i,j,...row(i,j)}))}}
    const {W}=best;let z=0;order=[...big,...small];const streets=[],parks=[];
    for(const r of best.rows){let x=0;for(let q=r.i;q<r.j;q++){const l=big[q],w=areaOf(l)/r.d;l.to={x:x+w/2,z:z+r.d/2,w,d:r.d,named:true};x+=w+LANE;}z+=r.d+ROAD;if(W-r.used>1.2)parks.push([r.used+LANE,z-ROAD-r.d,W,z-ROAD]);streets.push(z-ROAD/2)}
    const blockEnd=z-ROAD;let river=null,bay=0;const lanes=[];   // lanes: the footpaths the village stands along
    if(small.length){
      // The small sessions live across the river: square plots at the same true scale, in rows, with grass between.
      const RIV=2.1;river=blockEnd+1.1+RIV/2;bay=Math.min(9,Math.max(3.4,W*.2));z=river+RIV/2+.75;
      const wide=W-bay,gap=grass;let row=[],x=0;
      const flush=()=>{const h=Math.max(...row.map(o=>o.p));for(const o of row){const s=o.l.side;o.l.to={x:o.x+o.p/2,z:z+h-s/2,w:s,d:s,named:false}}z+=h+gap;lanes.push([z-gap/2,x-gap]);row=[];x=0};
      const cells=small.map(l=>{l.side=Math.max(.02,Math.sqrt(areaOf(l)));return {l,p:Math.max(cell,l.side)}});
      for(const o of cells){if(x+o.p>wide&&row.length)flush();o.x=x;x+=o.p+gap;row.push(o)}
      if(row.length)flush();z-=gap;
    }
    const x0=-1.7,x1=W+1.7,z0=-1.7,z1=z+(small.length?1.3:1.7),cx=W/2,cz=(z0+z1)/2;
    town={W,x0:x0-cx,x1:x1-cx,z0:z0-cz,z1:z1-cz,blockEnd:blockEnd-cz,river:river===null?null:river-cz,bay,streets:streets.slice(0,-1).map(s=>s-cz),front:streets[streets.length-1]-cz,path:.06*near,lanes:lanes.map(([z,x])=>[z-cz,x-cx]),parks:parks.map(([a,b,c,d])=>[a-cx,b-cz,c-cx,d-cz])};
    for(const l of lots){l.to.x-=cx;l.to.z-=cz;settle(l)}
  };
  // Buildings stand in date order, left to right, behind the name painted at the front of the plot.
  const settle=l=>{
    const {x,z,w,d,named}=l.to,n=l.b.length,pad=named?Math.min(.5,d*.1):Math.min(.06,d*.12),sign=named?Math.min(d*.42,few?2.1:2.9):0,W=w-pad*2,D=d-pad*2-sign;let best=null;
    for(let r=1;r<=n;r++){const c=Math.ceil(n/r),f=Math.min(2.7,W/c*.74,D/r*.86);if(!best||f>best.f*1.12)best={f,r,c}}
    l.to.sign=sign;l.to.pad=pad;
    // Where there is ground to spare, buildings step back and their date (and amount, if it fits) is painted at the door.
    const cw=W/best.c,cd=D/best.r,spare=cd-best.f-.3,tag=named&&spare>.55&&cw>2?{h:Math.min(spare,3.5),w:cw*.9,two:spare>1.35&&cw>3}:null;
    l.b.forEach((b,i)=>{const r=i/best.c|0,back=z-d/2+pad+cd*r;b.to={x:x-W/2+cw*(i%best.c+.5),z:tag?back+best.f/2+.05:back+cd/2,f:best.f,h:tallOf(b),tag:tag&&{...tag,z:back+best.f+.2}}});
  };

  // ---------- everything that is not data: base, water, streets, trees, cars, boats, lettering ----------
  const props=new THREE.Group();scene.add(props);let cars=[],boats=[];
  const clear=()=>{props.traverse(o=>{if(o.isInstancedMesh)o.dispose?.();if(o.geometry)o.geometry.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});props.clear();cars=[];boats=[]};
  const mat=(c,o)=>new THREE.MeshLambertMaterial({color:T.lin(c),...o});
  const add=(g,c,y=0,cast=false)=>{const m=new THREE.Mesh(g,mat(c));m.position.y=y;m.castShadow=cast;m.receiveShadow=true;props.add(m);return m};
  const roundRect=(x0,z0,x1,z1,r)=>{const s=new THREE.Shape();s.moveTo(x0+r,-z0);s.lineTo(x1-r,-z0);s.quadraticCurveTo(x1,-z0,x1,-z0-r);s.lineTo(x1,-z1+r);s.quadraticCurveTo(x1,-z1,x1-r,-z1);s.lineTo(x0+r,-z1);s.quadraticCurveTo(x0,-z1,x0,-z1+r);s.lineTo(x0,-z0-r);s.quadraticCurveTo(x0,-z0,x0+r,-z0);return s};
  const lay=(shape,c,y)=>add(new THREE.ShapeGeometry(shape,20).rotateX(-Math.PI/2),c,y);
  const letters=(lines,color,w,h)=>{ // painted lettering that fills at most w by h
    const f=96,c=document.createElement('canvas'),x=c.getContext('2d'),font=`700 ${f}px "Instrument Sans",Arial`;x.font=font;
    const wide=Math.max(...lines.map(t=>x.measureText(t).width)),k=Math.min(1,1500/wide);c.width=Math.ceil(wide*k)+8;c.height=Math.ceil(lines.length*f*1.12*k)+8;
    x.scale(k,k);x.font=font;x.fillStyle=color;x.textBaseline='middle';if(lines.mid){x.textAlign='center'}lines.forEach((t,i)=>x.fillText(t,lines.mid?wide/2+4:4,f*1.12*(i+.52)+4));
    const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;const s=Math.min(w/c.width,h/c.height);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(c.width*s,c.height*s).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:t,transparent:true,depthWrite:false,emissive:color==='#fff'?'#666':'#000',polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    m.receiveShadow=true;m.renderOrder=2;m.userData={w:c.width*s,h:c.height*s};return m};
  const breaks=(name,n)=>{const w=name.split(' '),out=[];let best=null;const go=(i,l)=>{if(i===w.length){if(l.length===n){const m=Math.max(...l.map(t=>t.length));if(!best||m<best.m)best={m,l:[...l]}}return}
    if(l.length&&l.length<=n){l[l.length-1]+=' '+w[i];go(i+1,l);l[l.length-1]=l[l.length-1].slice(0,-w[i].length-1)}if(l.length<n){l.push(w[i]);go(i+1,l);l.pop()}};if(w.length>9)return n===1?[name]:null;go(0,[]);return best&&best.l};
  const onColor=c=>({'#f2503b':'#fff','#2f7de1':'#fff','#12a08a':'#fff','#ffc533':'#43330a','#f7f3e8':'#3d3a30','#f58fb0':'#4d1529'})[c]||'#22383b';
  let names=[];
  // The stretches of a name's strip that no tower of a nearer street hides from the front. A name would rather be small than covered.
  const gaps=(l,a,b,z)=>{const w=el.clientWidth||1280,far=(town.x1-town.x0)*(el.clientHeight||760)/(.536*w*(w<=700?.85:.47)),c=Math.cos(spin0)*far,cx=Math.sin(YAW)*c,cy=Math.sin(spin0)*far,cz=Math.cos(YAW)*c,hid=[];   // about where the camera rests
    for(const o of houses){const t=o.to;if(o.l===l||t.z<=z||cz+(t.z-cz)*cy/(cy-t.h)-t.f/2>z+.4)continue;const x=cx+(t.x-cx)*(z-cz)/(t.z-cz),r=t.f*.62+.15;if(x+r>a&&x-r<b)hid.push([x-r,x+r])}
    const out=[[a,b,hid.length?.45:1]];let at=a;for(const [p,q] of hid.sort((m,n)=>m[0]-n[0])){if(p-at>1.5)out.push([at,p,1]);at=Math.max(at,q)}if(hid.length&&b-at>1.5)out.push([at,b,1]);return out};
  const dress=()=>{
    clear();seed=7;names=[];const t=town,W=t.x1-t.x0,DZ=t.z1-t.z0;
    const slab=new THREE.ExtrudeGeometry(roundRect(t.x0-.5,t.z0-.5,t.x1+.5,t.z1+.5,1),{depth:1.3,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:2,curveSegments:8}).rotateX(-Math.PI/2);
    add(slab,SLAB,-1.62,true);
    lay(roundRect(t.x0,t.z0,t.x1,t.z1,.7),LAND,-.19);
    const end=t.river===null?t.blockEnd+ROAD*.6:t.blockEnd+.5;
    lay(roundRect(t.x0+1.1,t.z0+1.1,t.x1-1.1,end,.4),STREET,-.17);
    for(const [z,x] of t.lanes)lay(roundRect(-t.W/2-.1,z-t.path,x+.1,z+t.path,t.path*.8),STREET,-.125);
    for(const [a,b,c,d] of t.parks)lay(roundRect(a,b,c,d,.35),LAND,-.12);
    if(t.river!==null){
      // The river meets a bay in the front right corner. Three nested shapes make sand, shallows and deep water.
      const x0=t.x0,x1=t.x1,z=t.river,bx=x1-1.7-t.bay+.9,edge=(o,c,y)=>{const s=new THREE.Shape(),h=1.05+o,wob=x=>Math.sin(x*.42+1)*.16+Math.sin(x*.17)*.12;
        s.moveTo(x0,-(z-h+wob(x0)));const N=40;for(let i=1;i<=N;i++){const x=x0+(x1-x0)*i/N;s.lineTo(x,-(z-h+wob(x)))}
        s.lineTo(x1,-t.z1+.7);s.quadraticCurveTo(x1,-t.z1,x1-.7,-t.z1);s.lineTo(bx+.7-o,-t.z1);
        s.bezierCurveTo(bx-.9-o,-(t.z1-(t.z1-z)*.25),bx+.9-o,-(z+(t.z1-z)*.55),bx-.7-o,-(z+h));
        for(let i=0;i<=30;i++){const x=(bx-.9-o)+(x0-(bx-.9-o))*i/30;s.lineTo(x,-(z+h+wob(x)*.8))}return lay(s,c,y)};
      edge(.32,'#f4e3b4',-.165);edge(.1,'#a5dcd9',-.155);edge(-.16,'#5fb6cc',-.145);
      // Bridges carry the side streets of the front row over the water
      const n=Math.max(1,Math.round(W/16));for(let i=0;i<n;i++){const x=T.mix(x0+2.4,bx-2,n>1?i/(n-1):.4);
        const b=add(new THREE.BoxGeometry(.95,.16,2.9),'#fbf5e6',.02,true);b.position.x=x;b.position.z=z;for(const s of [-1,1]){const r=add(new THREE.BoxGeometry(.09,.22,2.9),'#d9775a',.17,true);r.position.x=x+s*.45;r.position.z=z}}
      for(let i=0;i<(W>30?3:2);i++){const g=new THREE.Group(),hull=new THREE.Mesh(new THREE.BoxGeometry(.75,.16,.26),mat('#fff')),sail=new THREE.Mesh(new THREE.ConeGeometry(.3,.95,3,1),mat(['#fff','#ffe3a6','#fff'][i]));sail.scale.z=.12;sail.position.y=.62;hull.castShadow=sail.castShadow=true;g.add(hull,sail);
        g.position.set(bx+1.3+rnd()*Math.max(.2,t.bay-1.6),-.06,T.mix(z+.8,t.z1-.8,(i+.6)/3.2));g.rotation.y=rnd()*2-1;props.add(g);boats.push({g,x:g.position.x,p:rnd()*6})}
    }
    // Dashes down the middle of the main streets
    const dash=[];for(const z of t.streets)for(let x=t.x0+2.3;x<t.x1-2.3;x+=1.3)dash.push([x,z]);
    const M=new THREE.Matrix4(),inst=(g,c,list,cast)=>{if(!list.length)return;const m=new THREE.InstancedMesh(g,mat(c),list.length);list.forEach(([x,z,s=1,y=0],i)=>{M.makeScale(s,s,s).setPosition(x,y,z);m.setMatrixAt(i,M)});m.castShadow=cast;m.receiveShadow=true;m.frustumCulled=false;props.add(m)};
    inst(new THREE.BoxGeometry(.5,.01,.07),'#cfc5ad',dash.map(([x,z])=>[x,z,1,-.16]),false);
    // Trees only in the green edge and on the river banks, so they never stand on a plot
    const tree=[],put=(x,z)=>tree.push([x+(rnd()-.5)*.3,z+(rnd()-.5)*.3,.72+rnd()*.5]);
    for(let x=t.x0+.6;x<t.x1-.4;x+=1.05+rnd()*1.3)put(x,t.z0+.5);
    for(let z=t.z0+1.5;z<(t.river===null?t.z1:t.river-1.6);z+=1.1+rnd()*1.4){put(t.x0+.5,z);put(t.x1-.5,z)}
    if(t.river!==null)for(let z=t.river+1.9;z<t.z1-.4;z+=1.2+rnd())put(t.x0+.5,z);
    else for(let x=t.x0+.6;x<t.x1-.4;x+=1.2+rnd())put(x,t.z1-.5);
    for(const [a,b,c,d] of t.parks)for(let x=a+.6;x<c-.4;x+=1.1+rnd()*.9)for(let z=b+.55;z<d-.3;z+=1.2+rnd()*.8)put(x,z);
    const two=[tree.filter((_,i)=>i%3),tree.filter((_,i)=>i%3===0)];
    inst(new THREE.CylinderGeometry(.05,.07,.4,5).translate(0,.1,0),'#8a6a48',tree,true);
    inst(new THREE.IcosahedronGeometry(.36,1).translate(0,.58,0),'#5d9a56',two[0],true);inst(new THREE.IcosahedronGeometry(.34,1).scale(1,1.25,1).translate(0,.62,0),'#7fb35c',two[1],true);
    // A few slow cars on the main streets
    const lanes=t.streets.length?t.streets:[t.front];
    for(let i=0;i<Math.min(9,lanes.length*3);i++){const m=add(new THREE.BoxGeometry(.42,.17,.21),['#ffffff','#e9785c','#3f7fae'][i%3],-.06,false);m.position.z=lanes[i%lanes.length]+(i%2?.24:-.24);cars.push({m,v:(i%2?1:-1)*(.5+rnd()*.5),p:rnd(),L:W-3.4})}
    // Names painted at the front of each big plot
    for(const l of order){if(!l.to.named)continue;const {x,z,w,d,sign,pad}=l.to,name=T.name(l.s.k),W=w-pad*2,H=sign-.1;let best=null;
      for(const [a,b,worth] of gaps(l,x-w/2+pad,x+w/2-pad,z+d/2-pad*.8-H/2))for(let n=1;n<=3;n++){const t=breaks(name,n);if(!t)continue;const m=Math.max(...t.map(t=>t.length)),s=Math.min((b-a)/m/.53,H/n/1.12,1.75);if(!best||s*worth>best.v*1.08)best={v:s*worth,s,b:t,n,a,w:b-a}}
      if(best.s<.2)continue;const m=letters(best.b,onColor(T.color(P,l.s.k)),best.w,Math.min(H,best.s*best.n*1.12+.1));
      m.position.set(best.a+m.userData.w/2,LIFT+.012,z+d/2-pad*.8-m.userData.h/2);props.add(m);names.push({m,l,em:m.userData.h/best.n/1.12});
      for(const b of l.b)if(b.to.tag){const g=b.to.tag,t=[T.date(b.d)];if(g.two)t.push(T.fmt(by,val(b)));t.mid=true;const m=letters(t,onColor(T.color(P,l.s.k)),g.w,Math.min(g.h,t.length*1.7));m.position.set(b.to.x,LIFT+.012,g.z+m.userData.h/2);props.add(m);names.push({m,l,b,em:m.userData.h/t.length/1.12})}}
    // The table under the model takes its shadow
    const table=new THREE.Mesh(new THREE.PlaneGeometry(400,400).rotateX(-Math.PI/2),new THREE.ShadowMaterial({color:T.lin('#0b2c21'),opacity:.36}));table.position.y=-1.76;table.receiveShadow=true;props.add(table);
    const soft=new THREE.Mesh(new THREE.PlaneGeometry(W*1.32,DZ*1.4).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),color:T.lin('#0c3327'),transparent:true,opacity:.42,depthWrite:false}));soft.position.set(.4,-1.75,.5);soft.renderOrder=-1;props.add(soft);
    const R=Math.hypot(W,DZ)/2+3,top=Math.max(...houses.map(b=>b.to.h));sun.position.set(-R*.72,R*1.25,R*.62);sun.target.position.set(0,0,0);
    Object.assign(sun.shadow.camera,{left:-R,right:R,top:R*.95+top*.3,bottom:-R*.95,near:.1,far:R*4+top});sun.shadow.camera.updateProjectionMatrix();
  };

  // ---------- words ----------
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),sub=T.el('p','','',head);
  const key=T.el('ul','key',null,head),kv=[];
  for(const g of P.sessions.slice(0,6)){const li=T.el('li','',null,key),b=T.btn('',()=>sel?.l===lotOf.get(g.k)?T.close():visit(lotOf.get(g.k)),li);T.el('i','',null,b).style.background=T.color(P,g.k);T.named(g.k,b);kv.push({g,b,li,v:T.el('b','','',b)})}
  const more=T.el('li','rest',null,key);const allOf=T.btn('',()=>roll(),more);if(P.sessions.length>6)T.el('span','','The rest are gray',more);
  let facts=null;const tools=T.el('div','tools',null,el);
  const group=(name,list,get,set)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);return list.map(([k,l])=>{const b=T.btn(l,()=>{if(get()===k)return;set(k);T.close();rebuild()},w);return ()=>b.setAttribute('aria-pressed',k===get())})};
  const marks=[...group('Size shows',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k}),...group('Order',[['big','Biggest'],['new','Newest']],()=>sort,k=>{sort=k})];
  const time=T.el('div','time',null,tools),play=T.btn('Play',()=>run(!playing),time),slide=T.el('input','',null,time),when=T.el('span','','',time);
  slide.type='range';slide.min=P.days[0].k;slide.max=P.last;slide.step=1;slide.value=P.last;slide.setAttribute('aria-label','Show the town up to this day');
  slide.addEventListener('input',()=>{run(false);T.close();show(+slide.value)});
  const veil=T.el('div','veil',null);S.canvas.after(veil);   // page colour behind the words, for when the camera moves in close
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const labels=T.el('div','bl',null,el),pool=[];

  // The same period, cut off at a day: headline, key and facts all follow the slider.
  const cachedAt=Object.entries(window.DATA.cached).map(([d,n])=>[Date.parse(d)/864e5,n]);
  const cut=d=>{if(d>=P.last)return P;const rows=P.rows.filter(r=>r.d<=d),sum=(l,k)=>l.reduce((a,r)=>a+r[k],0);
    const cutTo=g=>{const l=g.rows.filter(r=>r.d<=d);return {k:g.k,rows:l,t:sum(l,'t'),c:sum(l,'c')}};
    return {...P,last:d,rows,tokens:sum(rows,'t'),cost:sum(rows,'c'),sessions:P.sessions.map(cutTo).filter(g=>g.rows.length).sort((a,b)=>b.c-a.c||b.t-a.t),days:P.days.filter(g=>g.k<=d),weeks:P.weeks.map(cutTo).filter(g=>g.rows.length),
      cached:cachedAt.filter(x=>x[0]>=P.from&&x[0]<=d).reduce((a,x)=>a+x[1],0)}};
  let Q=P,playing=false,clock=0,room=null;
  const unitText=()=>{const u=UNIT[by];if(by==='tokens'){const s=T.tok(u);return s.includes('.')?s.replace(/\.?0+(?=\D*$)/,''):s};if(u>=1)return u%1?T.usd(u):'$'+u.toLocaleString('en-US');const n=+(u*100).toPrecision(3);return `${n} ${n===1?'cent':'cents'}`};
  const words=()=>{
    named=null;const c=by==='cost',m=c?'c':'t';h1.textContent=T.fmt(by,c?Q.cost:Q.tokens);
    sub.textContent=`${c?'at API prices':'tokens'}, ${T.range(P.from,until)}. A neighborhood per session, a building per day. ${c&&free?'These sessions were free, so the plots are equal and nothing is built.':`A floor, or a square of ground, is ${unitText()}.`} ${sort==='new'&&P.sessions.length>1?'Newest at the back left.':T.press+' to visit.'}`;
    const now=new Map(Q.sessions.map(g=>[g.k,g]));for(const o of kv){const g=now.get(o.g.k);o.now=g?g[m]:0;o.v.textContent=g?T.fmt(by,g[m]):'not yet'}
    if(Q===P){kv.sort((a,b)=>b.g[m]-a.g[m]);kv.forEach((o,i)=>{if(key.children[i]!==o.li)key.insertBefore(o.li,key.children[i])})}
    const x=facts?facts.scrollLeft:0,away=facts?.classList.contains('away');facts?.remove();
    facts=T.factbar(el,Q,{day(){const s=T.stats(Q);meet((by==='cost'?s.bigDayCost:s.bigDay).k)},sessions(){P.sessions.length<2?visit(lots[0]):roll()},session(){visit(lotOf.get((by==='cost'?Q.sessions[0]:T.stats(Q).bigSession).k))}},by);
    facts.scrollLeft=x;if(away!==undefined)facts.style.animation='none';if(away)facts.classList.add('away');el.insertBefore(facts,tools);
    allOf.textContent=`${Q.sessions.length>1?'All ':''}${T.many(Q.sessions.length,'session')}${Q===P?'':' so far'}`;allOf.hidden=P.sessions.length<2;when.textContent=T.date(until,dated);slide.value=until;slide.setAttribute('aria-valuetext',T.date(until,{year:'numeric'}));
  };
  const show=d=>{until=d;Q=cut(d);words();aim()};
  // Goal heights and paved share for the day the slider stands on
  const aim=()=>{for(const l of lots){let s=0;for(const b of l.b){const on=b.on=b.d<=until;b.goal=on?b.to.h:0;if(on)s+=val(b)}l.goal=l.b[l.b.length-1].d<=until?1:s/(val(l.s)||1)}busy=1};
  const run=on=>{if(on&&until>=P.last)show(P.days[0].k);if(on)T.close();playing=on;clock=0;play.textContent=on?'Pause':'Play'};
  const pace=Math.min(1.1,Math.max(.085,6/(P.last-P.days[0].k+1)));      // seconds per day while playing

  // ---------- choosing ----------
  let sel=null,over=null,named=null;   // sel: {l} a neighborhood, {day} a day, {all} the full list. named: what the small labels say, worked out again only when something changes
  const COL=new THREE.Color(),fade=T.lin(FADE),white=new THREE.Color(1,1,1);
  const paint=()=>{
    for(const l of lots){const on=!sel||sel.all||(sel.l?sel.l===l:l.b.some(b=>b.d===sel.day)),h=over===l?.16:0;l.col.copy(T.lin(T.color(P,l.s.k)));
      COL.copy(on?l.col:fade).lerp(white,h);plots.setColorAt(l.i,COL);
      for(const b of l.b){const o=!sel||sel.all||(sel.l?sel.l===l:b.d===sel.day);COL.copy(o?l.col:fade).lerp(white,h);walls.setColorAt(b.i,COL)}}
    plots.instanceColor.needsUpdate=walls.instanceColor.needsUpdate=true;
    for(const o of kv)o.b.setAttribute('aria-pressed',!!sel?.l&&sel.l.s.k===o.g.k);
  };
  const choose=s=>{sel=s;named=null;zoom=1;pan.x=pan.z=0;facts.classList.toggle('away',!!s);el.classList.toggle('picked',!!s);room=null;tip.hidden=true;paint()};
  const alive=()=>order.filter(l=>l.b[0].d<=until);
  const span=l=>{const d=l.b.filter(b=>b.d<=until),a=d[0].d,z=d[d.length-1].d;return d.length===1?`1 day, ${T.date(a,dated)}`:`${d.length} days, ${z-a>330?T.range(a,z):`${T.date(a)} to ${T.date(z,dated)}`}`};
  const total=l=>l.b.filter(b=>b.d<=until).reduce((a,b)=>({t:a.t+b.t,c:a.c+b.c}),{t:0,c:0});
  const visit=l=>{
    if(!l||l.b[0].d>until)return;run(false);const list=alive(),i=list.indexOf(l),s=total(l);
    T.card({title:T.full(l.s.k),sub:`${T.tok(s.t)} tokens, ${T.usd(s.c)} at API prices. ${span(l)}`,items:l.b.filter(b=>b.d<=until).map(b=>[T.date(b.d,{weekday:'short'}),b.t,b.c]),
      prev:i>0?()=>visit(list[i-1]):null,next:i<list.length-1?()=>visit(list[i+1]):null,close(){choose(null)}});choose({l});
  };
  const meet=d=>{
    run(false);const days=Q.days,i=days.findIndex(g=>g.k===d),g=days[i];if(!g)return;
    T.card({title:T.date(d,{weekday:'long',...dated}),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:T.sessionItems(g),prev:i?()=>meet(days[i-1].k):null,next:i<days.length-1?()=>meet(days[i+1].k):null,close(){choose(null)}});choose({day:d});
  };
  // Every session as a list whose names lead to their neighborhoods
  const roll=()=>{
    run(false);const list=alive().sort((a,b)=>val(total(b))-val(total(a)));T.card({title:`${list.length>1?'All ':''}${T.many(list.length,'session')}`,sub:`${list.length<2?'':`Most ${by==='cost'?'expensive':'tokens'} first. `}${T.press} a name to visit it.`,items:list.map(l=>{const s=total(l);return [T.full(l.s.k),s.t,s.c]}),close(){choose(null)}});
    document.querySelectorAll('#card li span').forEach((s,i)=>{const n=s.textContent;s.textContent='';T.btn(n,()=>visit(list[i]),s,'go').title=n});choose({all:true});
  };

  // ---------- pointer ----------
  const spin={yaw:YAW,pitch:spin0,tyaw:YAW,tpitch:spin0},pan={x:0,z:0};let zoom=1,touched=false,sway=0;
  const ray=new THREE.Raycaster(),v2=new THREE.Vector2(),v3=new THREE.Vector3(),A=new THREE.Vector3();
  const aimRay=e=>{const b=S.canvas.getBoundingClientRect();v2.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v2,cam);return ray.ray};
  const ground=(e,y=LIFT)=>{const {origin:o,direction:d}=aimRay(e),t=(y-o.y)/d.y;return t>0?{x:o.x+d.x*t,z:o.z+d.z*t,t}:null};
  const at=e=>{ // nearest building under the pointer, else the plot, else the closest small plot within a finger's width
    const {origin:o,direction:d}=aimRay(e);let hit=null,best=1e9;
    for(const b of houses){if(b.h<.004)continue;const f=b.f/2,low=rise(b.l);let a=0,z=1e9;for(const [p,q,lo,hi] of [[o.x,d.x,b.x-f,b.x+f],[o.y,d.y,low,low+b.h],[o.z,d.z,b.z-f,b.z+f]]){let u=(lo-p)/q,v=(hi-p)/q;if(u>v)[u,v]=[v,u];a=Math.max(a,u);z=Math.min(z,v)}if(a<z&&a<best){best=a;hit={l:b.l,b}}}
    const top=ground(e),foot=ground(e,LOW);if(!foot||!top||foot.t>best&&hit.b.h>.3)return hit;if(top.t>best&&hit.l.to.named)return hit;
    let near=null,far=look.dist*(e.pointerType==='touch'?.017:.009);
    for(const l of lots){if(l.b[0].d>until)continue;const g=l.to.named?top:foot,q=Math.hypot(Math.max(0,Math.abs(g.x-l.x)-l.w/2),Math.max(0,Math.abs(g.z-l.z)-l.d/2));if(q===0)return hit&&hit.l===l?hit:{l};if(!l.to.named&&q<far){far=q;near={l}}}
    return hit||near;
  };
  const setOver=l=>{if(over===l)return;over=l;paint()};
  const hint=e=>{if(!born||e.target!==C)return;const h=at(e);setOver(h?h.l:null);S.canvas.style.cursor=h?'pointer':'grab';tip.hidden=!h;if(!h)return;
    tip.replaceChildren();T.el('b','',T.full(h.l.s.k),tip);const s=total(h.l);
    if(h.b)tip.append(T.el('br'),`${T.date(h.b.d,{weekday:'short'})}: ${T.tok(h.b.t)}, ${T.usd(h.b.c)}`);
    tip.append(T.el('br'),`${h.b?'All days: ':''}${T.tok(s.t)}, ${T.usd(s.c)}`);if(!h.b)tip.append(T.el('br'),span(h.l));else if(h.b.to.h<.012)tip.append(T.el('br'),'So small it is drawn a little taller');
    tip.style.transform=`translate(${Math.max(8,Math.min(e.clientX+14,el.clientWidth-tip.offsetWidth-8))}px,${Math.max(66,e.clientY-tip.offsetHeight-10)}px)`};
  // Zooming keeps the spot under the pointer where it is. The spot is held for a whole scroll, because the camera follows late.
  let pin=null;
  const zoomTo=(z,e)=>{
    z=Math.min(1.8,Math.max(.12,z));const now=performance.now();if(!pin||now-pin.t>250||Math.hypot(pin.x-e.clientX,pin.y-e.clientY)>12)pin={g:ground(e),x:e.clientX,y:e.clientY};pin.t=now;
    if(z>=1)pan.x=pan.z=0;else if(z<zoom&&pin.g){const k=1-z/zoom;pan.x+=(pin.g.x-goal.x-pan.x)*k;pan.z+=(pin.g.z-goal.z-pan.z)*k}else if(z>zoom){const k=(1-z)/(1-zoom||1);pan.x*=k;pan.z*=k}
    pan.x=Math.min(town.x1-goal.x,Math.max(town.x0-goal.x,pan.x));pan.z=Math.min(town.z1-goal.z,Math.max(town.z0-goal.z,pan.z));zoom=z;touched=true};
  let drag=null;const pts=new Map(),C=S.canvas;C.style.touchAction='none';
  C.addEventListener('pointerdown',e=>{pts.set(e.pointerId,e);try{C.setPointerCapture(e.pointerId)}catch{}drag={x:e.clientX,y:e.clientY,yaw:spin.tyaw,pitch:spin.tpitch,moved:0,zoom,span:0};touched=true});
  C.addEventListener('pointermove',e=>{
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||s;zoomTo(drag.zoom*drag.span/s,{clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});drag.moved=99;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));if(drag.moved<5||drag.moved===99)return;spin.tyaw=drag.yaw-dx*.006;spin.tpitch=Math.min(1.5,Math.max(.16,drag.pitch+dy*.005));tip.hidden=true;return}
    hint(e)});
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<6&&e.type==='pointerup'){const h=at(e);if(h)visit(h.l);else T.close();if(e.pointerType==='touch'){tip.hidden=true;setOver(null)}}if(!pts.size)drag=null};
  C.addEventListener('pointerup',up);C.addEventListener('pointercancel',up);C.addEventListener('pointerleave',()=>{tip.hidden=true;setOver(null)});
  C.addEventListener('wheel',e=>{e.preventDefault();zoomTo(zoom*Math.exp(e.deltaY*.0012),e)},{passive:false});

  // ---------- camera: always turned to fit what matters into the space the words leave free ----------
  const look={x:0,y:3,z:0,dist:80,ox:0,oy:0},goal={...look},fitPts=[];
  const text=document.createRange(),measure=()=>{
    const w=el.clientWidth,h=el.clientHeight,q=el.getBoundingClientRect(),r=e=>e.getBoundingClientRect(),small=w<=700,card=document.getElementById('card'),c=sel&&!card.hidden?r(card):null;
    text.selectNodeContents(h1);const left=Math.max(r(key).right,r(text).right-90,sel?0:r(sub).right-60),low=(sel?r(tools).top-14:r(facts).top-(small?10:6));
    room=small?{l:10,r:w-10,t:r(head).bottom+(sel?46:14),b:c?c.top-14:low}:{l:w<1000?Math.min(left+8,w*.38):left+(sel?26:66),r:c&&w>=1000?c.left-20:w-w*.022,t:112,b:low};
    if(!small&&w<1000){room={l:14,r:w-14,t:r(h1).bottom+ (r(key).width?0:0),b:low};room.t=Math.max(r(head).bottom+58,96);if(c){room.b=c.top-14}}
    veil.style.cssText=small?`--l:-200px;--t:${r(head).bottom-26}px;--b:${h-low}px`:`--f:${sel?24:70}px;--l:${r(key).width?left:-200}px;--t:${w<1000&&!r(key).width?r(head).bottom:44}px;--b:${h-low}px`;
    if(room.b-room.t<120)room.t=Math.max(96,room.b-120);
  };
  const points=()=>{fitPts.length=0;const p=(x,y,z)=>fitPts.push([x,y,z]);
    if(sel?.l){const l=sel.l,o=l.to,m=Math.max(0,3.2-Math.min(o.w,o.d))/2;for(const a of [-1,1])for(const b of [-1,1])p(o.x+a*(o.w/2+m),0,o.z+b*(o.d/2+m));for(const b of l.b)if(b.d<=until)p(b.to.x,b.to.h+.6,b.to.z)}
    else if(sel&&!sel.all){for(const b of houses)if(b.d===sel.day){const o=b.l.to;for(const a of [-1,1])for(const c of [-1,1])p(o.x+a*(o.w/2+2),0,o.z+c*(o.d/2+2));p(b.to.x,b.to.h+1.5,b.to.z)}}
    else{for(const x of [town.x0-.6,town.x1+.6])for(const z of [town.z0-.6,town.z1+.6])p(x,-1.6,z);for(const b of tops)p(b.to.x,b.to.h+.4,b.to.z)}};
  let ink=1,tops=[],busy=0,snap=true,born=0,shift=1;
  const solve=()=>{ // the distance and offset that make those points exactly fill the room
    const w=el.clientWidth,h=el.clientHeight;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(const [x,y,z] of fitPts){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z)}
    goal.x=(x0+x1)/2;goal.y=(y0+y1)/2;goal.z=(z0+z1)/2;let d=goal.dist||60;
    const c=Math.cos(spin.pitch),s=Math.sin(spin.pitch),sy=Math.sin(spin.yaw),cy=Math.cos(spin.yaw),f=h/2/Math.tan(cam.fov*Math.PI/360);let a,b,e,g;
    for(let n=0;n<7;n++){a=e=1e9;b=g=-1e9;for(const p of fitPts){const X=p[0]-goal.x,Y=p[1]-goal.y,Z=p[2]-goal.z,u=X*cy-Z*sy,fw=X*sy+Z*cy,v=Y*c-fw*s,dep=Math.max(1,d-(Y*s+fw*c)),px=u/dep*f,py=v/dep*f;a=Math.min(a,px);b=Math.max(b,px);e=Math.min(e,py);g=Math.max(g,py)}
      d*=Math.max((b-a)/(room.r-room.l),(g-e)/(room.b-room.t));d=Math.min(400,Math.max(sel?.l?8:16,d))}
    goal.dist=d;goal.ox=(a+b)/2-((room.l+room.r)/2-w/2);goal.oy=-(e+g)/2-((room.t+room.b)/2-h/2)};
  const place=(k)=>{for(const n of ['x','y','z','dist','ox','oy']){let g=goal[n];if(n==='dist')g*=zoom;if(n==='x')g+=pan.x;if(n==='z')g+=pan.z;if(n==='y')g*=Math.min(1,zoom);look[n]=T.mix(look[n],g,k)}
    const w=el.clientWidth,h=el.clientHeight,c=Math.cos(spin.pitch);cam.position.set(look.x+Math.sin(spin.yaw)*c*look.dist,Math.max(1.2,look.y+Math.sin(spin.pitch)*look.dist),look.z+Math.cos(spin.yaw)*c*look.dist);cam.lookAt(look.x,look.y,look.z);
    cam.near=Math.max(.5,look.dist*.1);cam.far=look.dist*4+60;cam.setViewOffset(w,h,look.ox,look.oy,w,h);cam.updateMatrixWorld()};

  // ---------- moving the boxes ----------
  const m4=new THREE.Matrix4();
  const write=()=>{
    const pm=plots.geometry.attributes.more,wm=walls.geometry.attributes.more;
    for(const l of lots){const up=rise(l);m4.makeScale(l.w,up+.2,l.d).setPosition(l.x,-.2,l.z);plots.setMatrixAt(l.i,m4);pm.array[l.i]=l.frac;
      for(const b of l.b){const on=b.h>.0005||b.on&&b.to.h<=.0005,h=Math.max(.012,b.h),f=on?b.f:1e-4;m4.makeScale(f,on?h:1e-4,f).setPosition(b.x,up,b.z);walls.setMatrixAt(b.i,m4);wm.array[b.i]=b.h>=FLOOR*.98?b.i%97+1:0;
        const p=on?b.f*1.62:1e-4;m4.makeScale(p,1,p).setPosition(b.x,up+.006,b.z);pools.setMatrixAt(b.i,m4)}}
    pm.needsUpdate=wm.needsUpdate=plots.instanceMatrix.needsUpdate=walls.instanceMatrix.needsUpdate=pools.instanceMatrix.needsUpdate=true;S.r.shadowMap.needsUpdate=true};
  const move=dt=>{
    shift=Math.min(1,shift+dt/(T.reduced?.001:.9));const e=shift<.5?4*shift**3:1-(-2*shift+2)**3/2,k=T.reduced?1:1-Math.exp(-dt*(playing?11:6));let still=shift>=1;
    for(const l of lots){const o=l.f,t=l.to;l.x=T.mix(o.x,t.x,e);l.z=T.mix(o.z,t.z,e);l.w=T.mix(o.w,t.w,e);l.d=T.mix(o.d,t.d,e);l.frac=T.mix(l.frac,l.goal,k);if(Math.abs(l.frac-l.goal)>.002)still=false;else l.frac=l.goal;
      for(const b of l.b){const q=b.old;b.x=T.mix(q.x,b.to.x,e);b.z=T.mix(q.z,b.to.z,e);b.f=T.mix(q.f,b.to.f,e);if(born<b.wait){still=false;continue}b.h=T.mix(b.h,b.goal,k);if(Math.abs(b.h-b.goal)>.004)still=false;else b.h=b.goal}}
    write();ink=Math.max(0,e*2-1);if(still)busy=0};
  const rebuild=(start)=>{
    run(false);for(const l of lots){l.f={x:l.x,z:l.z,w:l.w,d:l.d};for(const b of l.b)b.old={x:b.x,z:b.z,f:b.f}}
    plan();dress();tops=[...houses].sort((a,b)=>b.to.h-a.to.h).slice(0,14);
    if(start){for(const l of lots){l.f=l.to;for(const b of l.b){b.old=b.to;b.wait=T.reduced?0:(b.to.x/town.W+.5)*.35+(b.to.z-town.z0)/(town.z1-town.z0)*.2}}shift=1}else shift=0;
    for(const m of marks)m();words();aim();for(const l of lots)if(start)l.frac=l.goal;room=null;paint()};
  rebuild(true);
  const band=()=>phone()?0:el.clientWidth<=700?1:2;let was=band();   // the town is planned again when the page becomes narrow or wide

  // ---------- small labels over buildings ----------
  const want=()=>{const f=v=>T.fmt(by,v);if(sel?.l)return sel.l.b.filter(b=>b.d<=until).map(b=>({b,a:T.date(b.d),v:f(val(b))}));
    if(sel?.all)return [];if(sel)return houses.filter(b=>b.d===sel.day).map(b=>({b,a:T.name(b.l.s.k),v:f(val(b))})).slice().sort((a,b)=>val(b.b)-val(a.b)).slice(0,6);
    const l=alive().sort((a,b)=>val(total(b))-val(total(a)))[0];if(!l||el.clientWidth<=700)return [];const b=l.b.filter(b=>b.d<=until).reduce((a,b)=>b.to.h>a.to.h?b:a);return [{b,a:T.name(l.s.k),v:`${f(val(total(l)))}${alive().length<2?'':`, the biggest${Q===P?'':' so far'}`}`,wide:true}]};
  // Painted words show only when they are large enough to read, and dates give way to the tags of a visited neighborhood.
  const letter=()=>{const px=el.clientHeight/(2*Math.tan(cam.fov*Math.PI/360)*look.dist)*Math.sin(spin.pitch);
    for(const n of names){const o=ink*(sel?.l&&sel.l!==n.l?.45:1)*Math.min(1,Math.max(0,(n.em*px-5)/1.5));n.m.material.opacity=o;n.m.visible=o>.02&&(n.b?n.b.on&&!sel?.l:n.l.goal>0)}};
  const label=()=>{
    if(!named)named=want().sort((a,b)=>b.b.to.h-a.b.to.h);const list=!sel&&zoom<.7?[]:named,w=el.clientWidth,h=el.clientHeight,put=[];let n=0;
    for(const o of list){v3.set(o.b.x,rise(o.b.l)+o.b.h+(o.b.l.to.named?.7:.3),o.b.z).project(cam);const x=(v3.x*.5+.5)*w,y=(.5-v3.y*.5)*h;let e=pool[n];if(!e){e=pool[n]=T.el('div','',null,labels);T.el('b','','',e);T.el('span','','',e)}
      if(e.firstChild.textContent!==o.a)e.firstChild.textContent=o.a;if(e.lastChild.textContent!==o.v)e.lastChild.textContent=o.v;e.hidden=false;
      const W=e.offsetWidth/2+3,H=e.offsetHeight,X=Math.min((sel&&room.r||w)-W-6,Math.max(W+room.l,x));if(put.some(q=>Math.abs(q.X-X)<q.W+W&&y-H<q.y&&y>q.y-q.H)||y<60){e.hidden=true;continue}
      put.push({X,y,W,H});e.style.transform=`translate(${X.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;n++}
    for(let i=n;i<pool.length;i++)pool[i].hidden=true};

  return {size(w,h){S.size(w,h);room=null;if(band()!==was){was=band();rebuild(true);snap=true}},
    key(e,down){if(!down)return;const s={ArrowLeft:-1,ArrowRight:1}[e.key];
      if(s){e.preventDefault();if(sel?.day!==undefined){const i=Q.days.findIndex(g=>g.k===sel.day)+s;if(Q.days[i])meet(Q.days[i].k);return}const l=alive(),i=sel?l.indexOf(sel.l)+s:s>0?0:l.length-1;visit(l[Math.min(l.length-1,Math.max(0,i))])}
      else if(e.key===' '&&e.target?.tagName!=='BUTTON'){e.preventDefault();run(!playing)}},
    frame(dt){
      born+=dt;
      if(playing){clock+=dt;let d=until;while(clock>=pace&&d<P.last){clock-=pace;d++}if(d!==until)show(d);if(d>=P.last)run(false)}
      if(busy||snap)move(dt);
      for(const c of cars){if(!T.reduced)c.p=(c.p+c.v*dt/c.L+1)%1;c.m.position.x=(c.p-.5)*c.L}
      for(const b of boats)if(!T.reduced){b.g.position.x=b.x+Math.sin(born*.12+b.p)*.5;b.g.rotation.z=Math.sin(born*.9+b.p)*.05}
      if(!T.reduced&&!touched&&!sel){sway+=dt;spin.tyaw=YAW+Math.sin(sway*.14)*.07}
      const k=T.reduced||snap?1:1-Math.exp(-dt*3.6);spin.yaw=T.mix(spin.yaw,spin.tyaw,Math.min(1,k*2.6));spin.pitch=T.mix(spin.pitch,spin.tpitch,Math.min(1,k*2.6));
      if(!room)measure();points();solve();place(k);snap=false;letter();label();S.r.render(scene,cam);
    },destroy(){el.style.removeProperty('--ink');el.classList.remove('blocks','picked');clear();softTex.dispose();S.destroy()}};
}});
