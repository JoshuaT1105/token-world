// Layers: a block of ground cut open. Left to right is time, height is the running total, every session is a layer of rock.
{
const N2=512,cache={};
// Rock patterns, painted once as light and dark only: the colour comes from the session, so the key always matches.
const hash=(x,y,s)=>{let h=(x*374761393+y*668265263+s*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
const smooth=x=>x*x*(3-2*x),mod=(a,n)=>((a%n)+n)%n;
const noise=(u,v,px,py,s)=>{const x=u*px,y=v*py,i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j),q=(k,l)=>hash(mod(k,px),mod(l,py),s);
  return T.mix(T.mix(q(i,j),q(i+1,j),a),T.mix(q(i,j+1),q(i+1,j+1),a),b)};
const cells=(u,v,px,py,s)=>{const x=u*px,y=v*py,i=Math.floor(x),j=Math.floor(y);let a=9,b=9,id=0;
  for(let k=-1;k<2;k++)for(let l=-1;l<2;l++){const p=mod(i+k,px),q=mod(j+l,py),dx=i+k+hash(p,q,s)-x,dy=j+l+hash(p,q,s+7)-y,d=dx*dx+dy*dy;if(d<a){b=a;a=d;id=hash(p,q,s+3)}else if(d<b)b=d}
  return [Math.sqrt(a),Math.sqrt(b)-Math.sqrt(a),id]};
const line=(x,w)=>{const f=Math.abs(x-Math.round(x));return Math.max(0,1-f/w)};
const rock={
  // Sandstone: thin beds, some laid down at a slant
  sandstone(u,v){const w=v+.02*noise(u,v,4,4,1),b=Math.floor(w*5),slant=hash(mod(b,5),0,2)>.45,f=w*5-b;
    const lam=slant?noise(mod(u*1+f*.12,1),mod(w,1),30,2,3):noise(u,mod(w,1),5,70,4);return 1-.2*lam-.26*line(w*5,.045)-.08*noise(u,v,180,180,5)-.1*(hash(mod(b,5),4,6))},
  // Loose sand with grit
  sand(u,v){const g=noise(u,v,200,200,8),w=v+.025*noise(u,v,5,3,9);return 1-.1*g-(g>.86?.16:0)-.13*line(w*7,.05)*noise(u,v,18,7,10)-.08*noise(u,v,7,5,11)},
  // Chalk in jointed blocks, with dark flints
  chalk(u,v){const r=Math.floor(v*6),x=u*5+hash(mod(r,6),1,12),[a,,id]=cells(u,v,14,9,13);return 1-.17*line(v*6,.035)-.13*line(x,.012)-.05*noise(u,v,90,90,14)-(id>.88&&a<.26?.34:0)},
  // Blue slate, split at angles
  slate(u,v){const [,e,id]=cells(u,v,9,16,15);return .92-.2*id+(e<.07?.14:0)-.05*noise(u,v,8,120,16)},
  // Turquoise with a web of veins
  turquoise(u,v){const m=.05*noise(u,v,9,9,17),[,e]=cells(mod(u+m,1),mod(v+m,1),8,11,18),[,f]=cells(u,v,19,23,19);return 1-(e<.1?.26*(1-e/.1):0)-(f<.06?.09:0)-.1*noise(u,v,12,12,20)},
  // Clay full of pebbles
  clay(u,v){const [a,,id]=cells(u,v,16,20,21);return .9-.07*noise(u,v,10,16,22)+(id>.5&&a<.34?.1:id>.5&&a<.42?-.16:0)-.05*noise(u,v,150,150,23)},
  // Shale: many thin sheets
  shale(u,v){const w=v+.014*noise(u,v,5,4,24),b=mod(Math.floor(w*34),34),c=mod(Math.floor(w*9),9);return 1-.13*hash(b,1,25)-.1*hash(c,2,27)-.12*line(w*9,.06)-.1*noise(u,mod(w,1),26,90,26)}
};
const kinds=['sandstone','sand','slate','chalk','turquoise','clay'];
const paintRock=k=>{if(cache[k])return cache[k];
  const c=document.createElement('canvas');c.width=c.height=N2;const x=c.getContext('2d'),im=x.createImageData(N2,N2),d=im.data;let sum=0;
  for(let j=0;j<N2;j++)for(let i=0;i<N2;i++){const v=Math.max(0,Math.min(1,rock[k](i/N2,j/N2))),o=(j*N2+i)*4;sum+=v;d[o]=d[o+1]=d[o+2]=v*255;d[o+3]=255}
  x.putImageData(im,0,0);return cache[k]={c,mean:sum/N2/N2}};

WORLDS.push({key:'layers',label:'Layers',bg:'#f1cbbd',fg:'#33201f',on:'#fff3ec',make(el,P){
  el.style.background=this.bg;el.classList.add('layers');el.style.setProperty('--ink','#33201f');
  const S=T.stage(el,{fov:20}),{scene,r}=S;r.localClippingEnabled=true;
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,1,400);   // no perspective: a billion is the same height everywhere
  const H=10,TRAY=.92,LIP=.42,TURF=.1,A=P.from,N=P.last-P.from+1,sub=Math.max(1,Math.ceil(150/N)),M=N*sub;
  const dated=N>330?{year:'numeric'}:{};   // over a year of days, so dates carry their year
  let by='tokens',only=false,W=20,D=4.6,sel=null;

  // The layers, deepest first: sessions without a colour at the base, then the six with one, in the order they began.
  const six=P.sessions.slice(0,6).sort((a,b)=>T.start(a.k)-T.start(b.k)||P.rank.get(a.k)-P.rank.get(b.k)),rest=P.sessions.slice(6);
  const m1=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5};
  const bands=new Map();
  for(const s of [...rest].sort((a,b)=>T.start(a.k)-T.start(b.k))){const f=T.start(s.k);
    const [k,n]=rest.length<=6?[s.k,T.full(s.k)]:f<P.from?[-1,`began before ${T.date(P.from,dated)}`]:N>70?[m1(f),`began in ${T.date(m1(f),{month:'long',day:undefined,...dated})}`]:[T.monday(f),`began ${T.range(Math.max(P.from,T.monday(f)),Math.min(P.last,T.monday(f)+6))}`];
    const b=bands.get(k)||bands.set(k,{gray:true,name:n,list:[],t:0,c:0}).get(k);b.list.push(s);b.t+=s.t;b.c+=s.c}
  const grays=['#a3b4b9','#b7c6ca','#93a6ac'];
  const L=[...bands.values()].map((b,i)=>({...b,color:grays[i%3],kind:'shale'}));
  for(const s of six)L.push({s:s.k,ses:s,list:[s],t:s.t,c:s.c,color:T.color(P,s.k),kind:kinds[P.rank.get(s.k)]});
  // Running totals at the end of each day, exact.
  for(const l of L){l.sum={};for(const v of ['t','c']){const a=new Float64Array(N+1);for(const s of l.list)for(const q of s.rows)a[q.d-A+1]+=q[v];for(let i=1;i<=N;i++)a[i]+=a[i-1];l.sum[v]=a}
    l.now=new Float32Array(M+1);l.old=new Float32Array(M+1);l.aim=new Float32Array(M+1)}
  const v=()=>by==='cost'?'c':'t',on=l=>!(only&&l.gray),whole=d=>L.reduce((a,l)=>a+(on(l)?l.sum[v()][d]:0),0);
  const top=new Float32Array(M+1),yAt=(a,u)=>{const x=Math.max(0,Math.min(M,u*sub)),i=Math.min(M-1,Math.floor(x));return T.mix(a[i],a[i+1],x-i)};

  // Light: tall windows in front, a fill from the right so the cut end reads.
  scene.add(new THREE.HemisphereLight('#ffffff','#e9b9a8',.62));
  const sun=new THREE.DirectionalLight('#fff4e2',.7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight('#fff',.3);fill.position.set(1,.25,.1);scene.add(fill);
  const cutL=new THREE.Plane(new THREE.Vector3(-1,0,0),0),cutR=new THREE.Plane(new THREE.Vector3(1,0,0),0);
  const left=new THREE.Group(),right=new THREE.Group(),caps=new THREE.Group();scene.add(left,right,caps);
  const junk=[],keep=o=>(junk.push(o),o);
  const mat=(color,o={})=>keep(new THREE.MeshPhongMaterial({color:T.lin(color),specular:'#000',shininess:1,shadowSide:THREE.DoubleSide,clipShadows:true,...o}));
  // The same shape twice: the ground before the cut and the ground after it.
  const both=(geo,make)=>{const g=keep(geo),out=[[left,cutL],[right,cutR]].map(([p,c])=>{const m=make(c),o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;p.add(o);return o});return out};
  const quads=(n,extra=0)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n*3),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));return g};
  L.forEach((l,li)=>{
    const {c,mean}=paintRock(l.kind),tx=keep(new THREE.CanvasTexture(c));tx.wrapS=tx.wrapT=THREE.RepeatWrapping;tx.anisotropy=8;
    l.out=l.gray?.02:[.09,.03,.07,.01][li%4];l.base=T.lin(l.color).multiplyScalar(1/mean);l.pale=T.lin('#bdaaa3').multiplyScalar(1/mean);l.shade=1;
    const mk=c=>{const m=mat('#fff',{map:tx,bumpMap:tx,bumpScale:.05,clippingPlanes:c?[c]:null});m.color.copy(l.base);(l.mats=l.mats||[]).push(m);return m};
    const g=quads((M+1)*4),ix=[],n=g.attributes.normal;
    for(let i=0;i<=M;i++){const o=i*4;n.setXYZ(o,0,0,1);n.setXYZ(o+1,0,0,1);n.setXYZ(o+2,0,1,0);n.setXYZ(o+3,0,1,0);if(i<M){const q=o+4;ix.push(o,q,o+1,o+1,q,q+1,o+2,q+2,o+3,o+3,q+2,q+3)}}
    g.setIndex(ix);l.geo=g;both(g,mk);
    const e=keep(quads(4));for(let i=0;i<4;i++)e.attributes.normal.setXYZ(i,1,0,0);e.setIndex([0,1,2,2,1,3]);l.cap=e;const cm=new THREE.Mesh(e,mk(null));cm.receiveShadow=true;cm.frustumCulled=false;caps.add(cm);
    const f=keep(e.clone());l.far=f;const fm=new THREE.Mesh(f,mk(null));fm.receiveShadow=true;fm.frustumCulled=false;right.add(fm);
  });
  // Turf over the top, coloured by slope
  const ZS=7,turf=quads((M+1)*ZS+(M+1)*2),tc=new THREE.BufferAttribute(new Float32Array(turf.attributes.position.count*3),3);turf.setAttribute('color',tc);
  {const ix=[];for(let i=0;i<M;i++){for(let j=0;j<ZS-1;j++){const o=i*ZS+j,q=o+ZS;ix.push(o,q,o+1,o+1,q,q+1)}const o=(M+1)*ZS+i*2;ix.push(o,o+2,o+1,o+1,o+2,o+3)}turf.setIndex(ix)}
  both(turf,c=>mat('#fff',{vertexColors:true,clippingPlanes:[c]}));
  const turfCap=keep(quads(4));turfCap.setIndex([0,1,2,2,1,3]);for(let i=0;i<4;i++)turfCap.attributes.normal.setXYZ(i,1,0,0);{const o=new THREE.Mesh(turfCap,mat('#5f9a3f'));o.frustumCulled=false;caps.add(o)}
  // Tray the block stands on
  const tray=both(new THREE.BoxGeometry(1,1,1),c=>mat('#fbf1e2',{clippingPlanes:[c]})),trayCap=new THREE.Mesh(keep(new THREE.PlaneGeometry(1,1)),mat('#fbf1e2'));trayCap.rotation.y=Math.PI/2;caps.add(trayCap);
  const floor=new THREE.Mesh(keep(new THREE.PlaneGeometry(400,400)),keep(new THREE.ShadowMaterial({color:T.lin('#6b2f2a'),opacity:.13})));floor.rotation.x=-Math.PI/2;floor.position.y=-TRAY-.01;floor.receiveShadow=true;scene.add(floor);
  // Soft dark where the tray meets the table
  const sc=document.createElement('canvas');sc.width=256;sc.height=64;{const x=sc.getContext('2d');x.filter='blur(7px)';x.fillStyle='#5a241f';x.fillRect(18,18,220,28)}
  const st=keep(new THREE.CanvasTexture(sc));st.encoding=THREE.sRGBEncoding;const sg=keep(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)),sm=keep(new THREE.MeshBasicMaterial({map:st,transparent:true,opacity:.5,depthWrite:false}));
  const soft=[caps,right].map(g=>{const m=new THREE.Mesh(sg,sm);g.add(m);return m}),under=(m,a,b)=>{const w=Math.max(.01,b-a);m.visible=w>.5;m.scale.set(w*256/220,1,(D+LIP*2+.5)*64/28);m.position.set((a+b)/2,-TRAY+.004,-D/2)};
  let cut=N,aim=N,open=0,gap=5;
  // Small life on the grass: trees and a few houses, never on a cliff
  const seed=(i,s)=>hash(i,31,s+40),life=[],inst=(geo,color,n)=>both(geo,c=>mat(color,{clippingPlanes:[c]})).map((m,i)=>{const p=m.parent;p.remove(m);const o=new THREE.InstancedMesh(m.geometry,m.material,n);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;p.add(o);junk.push(o);return o});
  const NT=90,NH=6,crown=new THREE.IcosahedronGeometry(.5,1),crowns=inst(crown,'#3f8a4c',NT),crowns2=inst(crown.clone(),'#6aa845',NT),trunks=inst(new THREE.CylinderGeometry(.05,.07,.5,5),'#7a5238',NT*2),
    walls=inst(new THREE.BoxGeometry(1,1,1),'#fffaf0',NH),roofs=inst(new THREE.ConeGeometry(.82,.6,4,1).rotateY(Math.PI/4),'#8d6a58',NH);
  const o3=new THREE.Object3D(),put=(ms,i,x,y,z,sx,sy,sz,ry=0)=>{o3.position.set(x,y,z);o3.scale.set(sx,sy,sz);o3.rotation.set(0,ry,0);o3.updateMatrix();for(const m of ms)m.setMatrixAt(i,o3.matrix)};
  const slope=u=>Math.abs(yAt(top,u+.5*N/60)-yAt(top,u-.5*N/60))/(W/60);
  // A house needs level ground on both sides, or a cliff hides half of it
  const level=u=>Math.abs(yAt(top,u+1.5/W*N)-yAt(top,u-1.3/W*N))<.45;
  // Keep the ground open under the scale's words
  const clear=(u,z)=>{const c=Math.cos(view.tyaw),n=Math.sin(view.tyaw),cp=Math.cos(view.tpitch),sp=Math.sin(view.tpitch),x=u/N*W,sx=x*c-z*n,sy=yAt(top,u)*cp-(x*n+z*c)*sp,px=1/view.ts;
    return !marks.some(m=>{if(!m.on)return false;const a=m.u/N*W,d=a*c-sx,y=m.h*cp-a*n*sp;return d>-10*px&&d<135*px&&sy<y+26*px&&sy+.85>y-4*px})};
  const uncut=u=>open<.001||Math.abs(u-cut)*W/N>.5;   // the cut never leaves half a tree
  const plant=()=>{
    const n=Math.min(NT,Math.round(W*1.7));
    for(const [ms,s] of [[crowns,1],[crowns2,2]])for(let i=0;i<NT;i++){
      const group=Math.floor(i/4),u=(seed(group,s)+.035*(seed(i,s+3)-.5))*N,z=-D*(.2+.72*seed(i,s+4)),q=i<n&&u>N*.01&&u<N*.99&&slope(u)<.55&&clear(u,z)&&uncut(u),h=q?.34+.24*seed(i,s+5):0,y=yAt(top,u)+TURF,x=u/N*W;
      put(ms,i,x,y+h*1.05,z,h,h*1.25,h,i);put(trunks,i+(s-1)*NT,x,y+h*.3,z,h?1:0,h?1:0,h?1:0)}
    for(let i=0;i<NH;i++){const u=(.05+.9*(i+.2+.6*seed(i,9))/NH)*N,z=-D*(.42+.4*seed(i,10)),k=slope(u)<.3&&level(u)&&clear(u,z)&&uncut(u)?.5+.12*seed(i,11):0,y=yAt(top,u)+TURF,x=u/N*W;put(walls,i,x,y+k*.32,z,k*1.15,k*.7,k*.9,.1);put(roofs,i,x,y+k*.86,z,k*1.05,k*.65,k*.85,.1)}
    for(const m of [...crowns,...crowns2,...trunks,...walls,...roofs])m.instanceMatrix.needsUpdate=true};
  const turfA=T.lin('#8fc25a'),turfB=T.lin('#79b04e'),soil=T.lin('#b58a5c'),tmp=new THREE.Color();
  // Write every height into the model. Called while heights are moving, not otherwise.
  const shape=()=>{
    top.fill(0);
    for(const l of L){const p=l.geo.attributes.position,t=l.geo.attributes.uv,zf=l.out;
      for(let i=0;i<=M;i++){const x=i/M*W,a=top[i],h=l.now[i],b=a+h,o=i*4;p.setXYZ(o,x,a,zf);p.setXYZ(o+1,x,b,zf);p.setXYZ(o+2,x,b,zf);p.setXYZ(o+3,x,b,-.2);
        const q=x/5.2;t.setXY(o,q,0);t.setXY(o+1,q,h/5.2);t.setXY(o+2,q,h/5.2);t.setXY(o+3,q,h/5.2+.05);top[i]=b}
      p.needsUpdate=t.needsUpdate=true}
    const p=turf.attributes.position,E=(M+1)*ZS;
    for(let i=0;i<=M;i++){const x=i/M*W,h=top[i],sl=Math.abs(top[Math.min(M,i+1)]-top[Math.max(0,i-1)])/((Math.min(M,i+1)-Math.max(0,i-1))/M*W);
      for(let j=0;j<ZS;j++){const f=j/(ZS-1),o=i*ZS+j,b=f>0&&f<1?.1*(noise(x/W,f,Math.max(3,Math.round(W*1.2)),5,33)-.4)*(sl<1?1:0):0;p.setXYZ(o,x,h+TURF+b,.1-f*(D+.1));
        tmp.copy(turfA).lerp(turfB,noise(x/W,f,Math.max(3,Math.round(W*.8)),4,34)).lerp(soil,Math.max(0,Math.min(1,(sl-1.4)*.8)));tc.setXYZ(o,tmp.r,tmp.g,tmp.b)}
      p.setXYZ(E+i*2,x,h,.12);p.setXYZ(E+i*2+1,x,h+TURF,.12);tmp.copy(turfB).multiplyScalar(.8);tc.setXYZ(E+i*2,tmp.r,tmp.g,tmp.b);tc.setXYZ(E+i*2+1,tmp.r,tmp.g,tmp.b)}
    p.needsUpdate=tc.needsUpdate=true;turf.computeVertexNormals();
    const n=turf.attributes.normal;for(let i=E;i<n.count;i++)n.setXYZ(i,0,0,1);
    let y=0;for(const l of L){quad(l.far,W+.004,y,y+l.now[M],l.out);y+=l.now[M]}
    ends()};
  // The freshly cut end
  const quad=(g,x,a,b,z)=>{const p=g.attributes.position,t=g.attributes.uv;p.setXYZ(0,x,a,z);p.setXYZ(1,x,a,-D);p.setXYZ(2,x,b,z);p.setXYZ(3,x,b,-D);t.setXY(0,0,0);t.setXY(1,D/5.2,0);t.setXY(2,0,(b-a)/5.2);t.setXY(3,D/5.2,(b-a)/5.2);p.needsUpdate=t.needsUpdate=true};
  const ends=()=>{plant();shown();const x=cut/N*W+.004;let y=0;for(const l of L){const h=yAt(l.now,cut);quad(l.cap,x,y,y+h,l.out);y+=h}quad(turfCap,x,y,y+TURF,.12);
    trayCap.position.set(x,-TRAY/2,-D/2);trayCap.scale.set(D+LIP*2,TRAY,1);cutL.constant=cut/N*W-.002;cutR.constant=-(cut/N*W+gap*open);right.position.x=gap*open;right.visible=open>.001&&cut<N-.001;under(soft[0],0,x);under(soft[1],x,W)};

  // Dates printed on the front of the tray
  let names=[];
  const small=()=>el.clientWidth<700,print=new Map(),letters=()=>{
    for(const o of print.values())for(const m of o){m.parent.remove(m);m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}print.clear();
    const px=view.ts,day=view.tw/N*px*Math.cos(view.tyaw),h=Math.min(TRAY*.86,(small()?17.5:px>30?22:19)/px),add=(u,txt,center)=>{if(h*px<=14)return;const a=T.textMesh(txt,h,'#4a322b',{align:center?'center':'left'});twin(a,u+'t',u,center?0:(small()?2:4)/px,m=>m.position.set(0,-TRAY*.5,LIP+.012))},
    twin=(a,key,u,dx,set)=>[[left,cutL],[right,cutR]].map(([p,c],i)=>{const m=i?new THREE.Mesh(a.geometry,a.material.clone()):a;m.material.clippingPlanes=[c];m.userData=[u,dx,a.geometry.parameters.width,i];set(m);p.add(m);print.set(key+i,[m]);return m}),
    tick=(u,k)=>[[left,cutL],[right,cutR]].forEach(([p,c],i)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.4/px,TRAY*k),new THREE.MeshBasicMaterial({color:T.lin('#4a322b'),clippingPlanes:[c]}));m.position.set(0,-TRAY*k/2,LIP+.012);m.userData=[u,0,.1,i];p.add(m);print.set(u+'l'+i,[m])});
    if(N<=7)for(let d=0;d<N;d++){if(d)tick(d,1);add(d+.5,day>76?T.date(A+d,{weekday:'short'}):T.weekday(T.dow(A+d),'short'),true)}
    else if(N<70){const every=day>25;for(let d=0;d<N;d++){const show=every||d%7===0;if(d&&show)tick(d,.22);if(show)add(d+(every?.5:0),d?T.date(A+d,{month:undefined}):T.date(A+d,day>50||!every?{}:{month:undefined}),every)}}
    else{const wide=day*30.4,every=wide>(dated.year?42:27)?1:[2,3,4,6,12].find(n=>n*wide>=(small()?40:52))||12;   // name fewer months when they are too narrow for a word
      for(let d=0;d<N;d++){const f=m1(A+d)===A+d;if(!f&&d)continue;const mo=new Date((A+d)*864e5).getUTCMonth(),room=day*(Math.min(P.last+1,m1(m1(A+d)+32))-A-d)*every;if(f)tick(d,mo%every?.22:1);
        if(every>1?mo%every===0&&day*(N-d)>40:room>27)add(d,dated.year&&!mo&&(every>1||room<=(small()?66:78))?T.date(A+d,{day:undefined,month:undefined,year:'numeric'}):T.date(A+d,{day:undefined,...(dated.year&&(!d||!mo)&&room>(small()?66:78)?dated:{})}))}}
    // Session names painted on the front of their own layer, wherever it is thick enough to hold them
    names=[];const ts=view.tw/N/sub,G=60;let floor0=new Float32Array(M+1);
    for(const l of L){const a=floor0,b=a.map((x,i)=>x+l.aim[i]);floor0=b;if(l.gray||!on(l))continue;
      for(const size of small()?[21,18]:[27,23,19]){const hh=size/px,mesh=T.textMesh(T.full(l.s),hh,l.color===T.palette[2]?'#fff':'#2b1a19'),wide=mesh.geometry.parameters.width,n=wide/ts;let best=null;
        for(let k=1;k<G&&n<M*.94;k++){const i0=k/G*(M-n)+.001,q=(e,i)=>T.mix(e[Math.floor(i)],e[Math.min(M,Math.floor(i)+1)],i%1),e0=(q(a,i0)+q(b,i0))/2,e1=(q(a,i0+n)+q(b,i0+n))/2,mid=(q(a,i0+n/2)+q(b,i0+n/2))/2;
          for(const tilt of [0,1]){const c0=T.mix(mid,e0,tilt),c1=T.mix(mid,e1,tilt),rise=Math.abs(c1-c0);if(rise>wide*.36)continue;   // level if there is room, else along the layer
            let room=hh*1.1;for(let j=0;j<=12;j++){const i=i0+n*j/12,c=T.mix(c0,c1,j/12);room=Math.min(room,c-q(a,i),q(b,i)-c)}
            const score=room-.12*rise;if(room>hh*.5&&(!best||score>best.score+1e-6))best={score,u:(i0+n/2)/sub,y:(c0+c1)/2,rot:Math.atan2(c1-c0,wide)}}}
        if(best){for(const m of twin(mesh,'n'+l.s,best.u,0,m=>{m.position.set(0,best.y,l.out+.012);m.rotation.z=best.rot;m.material.opacity=0}))names.push([m,l]);break}
        mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose()}}
    spread()},
  spread=()=>{for(const o of print.values())for(const m of o)m.position.x=m.userData[0]/N*W+m.userData[1];shown()},
  // Each half of the block draws only the lettering on its own side of the cut
  shown=()=>{const xc=cut/N*W;for(const o of print.values())for(const m of o){const [,,wide,side]=m.userData,x=m.position.x;m.visible=side?x+wide>xc:x-wide<xc}};

  // Words
  const head=T.el('div','head',null,el),h1=T.el('h1','big','',head),say=T.el('p','','',head);
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('aria-hidden','true');el.append(svg);
  const shapeEl=(n,c)=>{const e=document.createElementNS(NS,n);e.setAttribute('class',c);svg.append(e);return e};
  const hot=shapeEl('polygon','hot'),blade=shapeEl('line','blade');
  const marks=Array.from({length:8},()=>({level:shapeEl('path','level'),lab:T.el('div','mark',null,el)}));
  for(const m of marks){m.n=T.el('b','','',m.lab);m.d=T.el('span','','',m.lab)}
  const list=T.el('ul','strata',null,el);list.setAttribute('aria-label','Layers, newest on top');
  const other={gray:true,list:rest,t:rest.reduce((a,s)=>a+s.t,0),c:rest.reduce((a,s)=>a+s.c,0),parts:L.filter(l=>l.gray)};
  const rows=[...L.filter(l=>!l.gray).reverse(),...(rest.length?[other]:[])].map(l=>{
    const li=T.el('li','',null,list),b=T.btn('',()=>sel===l?T.close():show(l),li),n=T.el('span','n',null,b),name=l.gray?T.many(rest.length,'other session'):T.name(l.s);
    const label=T.el('span','',name,n);if(!l.gray&&T.full(l.s)!==name)T.el('small','',T.full(l.s).slice(name.length+2,-1),n);b.title=l.gray?name:T.full(l.s);
    const q=T.el('span','q',null,b),lead=shapeEl('path','lead');return {l,li,b,name:label,dot:T.el('i','',null,q),v:T.el('b','','',q),p:T.el('span','','',q),lead,y:0,parts:l.parts||[l]}});
  for(const r of rows)r.dot.style.background=r.l.gray?grays[0]:r.l.color;
  const pill=T.btn('',()=>{},el,'cut'),pd=T.el('span','','',pill);pill.setAttribute('role','slider');pill.setAttribute('aria-label','Cut the block at this date');pill.setAttribute('aria-valuemin',1);pill.setAttribute('aria-valuemax',N);
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const facts=T.factbar(el,P,{day(){const q=T.stats(P);dayCard((by==='cost'?q.bigDayCost:q.bigDay).k)},session(){const s=by==='cost'?P.sessions[0]:T.stats(P).bigSession;const l=L.find(l=>l.s===s.k);l?show(l):T.sessionCard(s)}});
  const tools=T.el('div','tools',null,el),pairs=[];
  const pair=(name,opts,get,set)=>{const w=T.el('div','pair',null,tools);w.setAttribute('role','group');w.setAttribute('aria-label',name);for(const [k,l,more] of opts){const b=T.btn(l,()=>{if(get()===k)return;set(k);T.close();redo()},w);if(more)T.el('span','extra',more,b);pairs.push([k,b,get])}};
  pair('Height shows',[['tokens','Tokens'],['cost','Cost']],()=>by,k=>{by=k});
  if(rest.length)pair('Layers shown',[[false,'All',' sessions'],[true,'Named',' '+['','one','two','three','four','five','six'][six.length]]],()=>only,k=>{only=k});
  const shut=T.btn('Close',()=>{T.close();slice(N)},tools);T.el('span','extra',' the block',shut);shut.setAttribute('aria-label','Close the block');shut.hidden=true;

  // When a session ran, counted from its very first day
  const ran=s=>{const a=T.start(s.k),b=Math.max(...s.rows.map(q=>q.d));return (a===b?`Used on ${T.date(a,dated)} only`:`Used ${b-a>330?T.range(a,b):`${T.date(a)} to ${T.date(b,dated)}`}`).replace(/([a-z]{3}) (\d)/g,'$1\u00a0$2')};
  // Card for a layer, or for a day
  const show=l=>{
    const i=rows.findIndex(r=>r.l===l),f=rows.filter(r=>on(r.l)||r.l===l),j=f.findIndex(r=>r.l===l),go=k=>f[k]?()=>show(f[k].l):null,keepSel=()=>{sel=null;mood()};
    sel=l;mood();
    T.card({title:l.gray?rows[i].b.title:T.full(l.s),sub:`${T.tok(l.t)} tokens, ${T.usd(l.c)} at API prices${l.gray?'':'. '+ran(l.ses)}`,
      items:l.gray?l.parts.map(b=>[b.list.length>1||rest.length>6?`${b.list.length.toLocaleString('en-US')} ${b.name}`:b.name,b.t,b.c]):l.ses.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),prev:go(j-1),next:go(j+1),close:keepSel});card=true;facts.classList.add('away');view.dirty=true};
  let card=false;const mood=()=>{card=false;facts.classList.remove('away');view.dirty=true;for(const r of rows)r.b.setAttribute('aria-pressed',r.l===sel)};
  const dayCard=d=>{sel=null;mood();slice(d-A+1);const i=P.days.findIndex(g=>g.k===d),g=P.days[i],near=P.days.reduce((a,x,j)=>x.k<d?j:a,-1),go=j=>P.days[j]?()=>dayCard(P.days[j].k):null;
    T.card({title:T.date(d,{weekday:'long',...dated}),sub:g?`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`:'No tokens this day',items:g?T.sessionItems(g):[],prev:go(near),next:go(near+(g?2:1)),close:mood});card=true;facts.classList.add('away');view.dirty=true};

  const fmt=x=>T.fmt(by,x);
  // Everything that depends on the date of the cut
  const tell=()=>{
    const t=whole(aim),all=whole(N)||1,free=!whole(N),c=by==='cost',d=A+aim-1,done=aim===N;
    h1.textContent=fmt(t);const what=c?'at API prices':'tokens',who=only?` ${c?'for':'in'} the ${six.length} named sessions`:'';
    say.textContent=free?`${what}${who}, ${T.range(P.from,P.last)}. These sessions were free, so there is no height to show.`
      :done?`${what}${who}, ${T.range(P.from,P.last)}. Height is the running total, ${P.sessions.length<2?'here of a single session.':'each layer a session.'}${N>1?' Drag the date to cut it open.':''}`
      :`${what}${who} by ${T.date(d,dated)}, ${T.pct(t/all)} of the ${fmt(all)} reached by ${T.date(P.last,dated)}. ${t?'The cut shows what it was made of.':'None of them had begun yet.'}`;
    pd.textContent=T.date(d,dated);pill.setAttribute('aria-valuenow',aim);pill.setAttribute('aria-valuetext',`${T.date(d)}, ${fmt(t)}`);shut.hidden=done;
    for(const r of rows){const x=r.parts.reduce((a,l)=>a+(on(l)?l.sum[v()][aim]:0),0);r.x=x;r.has=x>0;r.v.textContent=fmt(x);r.p.textContent=t?T.pct(x/t):'';
      if(r.l.gray){const n=rest.filter(s=>s.rows.some(q=>q.d<=d)).length;r.name.textContent=T.many(n,'other session')}}
    view.moved=true};
  const slice=n=>{n=Math.max(1,Math.min(N,n));if(n===aim)return;aim=n;tell()};
  // New heights: the block eases from the old shape to the new one.
  let morph=1;
  const steps=max=>{if(!(max>0))return 1;for(let p=Math.floor(Math.log10(max))-1;;p++)for(const k of [1,2,5]){const s=k*10**p;if(max/s<6.99)return s}};
  const redo=()=>{
    for(const [k,b,get] of pairs)b.setAttribute('aria-pressed',k===get());facts.set(by);
    const all=whole(N)||1;for(const l of L){l.old.set(l.now);const a=l.sum[v()];for(let i=0;i<=M;i++){const d=i/sub,j=Math.min(N-1,Math.floor(d));l.aim[i]=on(l)?T.mix(a[j],a[j+1],d-j)/all*H:0}}
    morph=T.reduced?1:0;if(T.reduced){for(const l of L)l.now.set(l.aim)}
    const st=steps(all);marks.forEach((m,i)=>{const x=st*(i+1);m.lab.hidden=!(m.on=x<=whole(N));m.level.style.display=m.on?'':'none';if(!m.on)return;let d=1;while(whole(d)<x)d++;const a=whole(d-1);m.u=d-1+(x-a)/(whole(d)-a);m.h=x/all*H;m.n.textContent=c0(x);m.d.textContent=T.date(A+d-1);m.wide=0});
    tell();view.dirty=true};
  const c0=x=>by==='cost'?x<1?T.usd(x):'$'+x.toLocaleString('en-US'):x>=1e9?+(x/1e9).toFixed(2)+'B':x>=1e6?+(x/1e6).toFixed(1)+'M':x>=1e3?+(x/1e3).toFixed(1)+'K':String(x);

  // The view. Screen positions are plain sums, so labels, clicks and the drawing always agree.
  let drag=null;
  const view={get w(){return W},set w(x){W=x;resize()},tw:20,yaw:.36,pitch:.2,tyaw:.36,tpitch:.2,s:30,ox:0,oy:0,ts:30,tox:0,toy:0,dirty:true,moved:true,first:true,col:200};
  const X=(x,z)=>view.ox+view.s*(x*Math.cos(view.yaw)-z*Math.sin(view.yaw)),Y=(x,y,z)=>view.oy-view.s*(y*Math.cos(view.pitch)-(x*Math.sin(view.yaw)+z*Math.cos(view.yaw))*Math.sin(view.pitch));
  const textBox=e=>{const q=document.createRange();q.selectNodeContents(e);const b=q.getBoundingClientRect(),o=el.getBoundingClientRect();return {l:b.left-o.left,r:b.right-o.left,t:b.top-o.top,b:b.bottom-o.top}};
  const layout=()=>{
    const w=el.clientWidth,h=el.clientHeight,small=w<700,tight=card&&w<1000,sn=Math.sin(view.tyaw),cs=Math.cos(view.tyaw),sp=Math.sin(view.tpitch),cp=Math.cos(view.tpitch),o=el.getBoundingClientRect();
    view.col=tight?0:small?124:w<1000?170:212;view.tight=tight;D=small?2.6:4.6;
    const box=card&&!small?document.getElementById('card').getBoundingClientRect():null,low=card&&small?document.getElementById('card').getBoundingClientRect().top-o.top-8:null;
    el.classList.toggle('brief',tight&&small);
    const xa=small?16:Math.max(24,w*.026),x1=(box?box.left-o.left-16:w-(small?6:Math.max(20,w*.02))),y1=low??(card?tools.getBoundingClientRect().top-o.top-10:facts.getBoundingClientRect().top-o.top-12),words=[h1,...tight&&small?[]:[say]].map(textBox);
    const aimTop=i=>{let y=0;for(const l of L)y+=l.aim[i];return y};
    const fitFrom=x0=>{for(let s=90,wd,oy;;s*=.985){
      const span=(x1-x0-view.col-30)/s-2*D*sn;wd=Math.min(38,Math.max(small||tight?4.5:8,span/cs));
      const g=(view.col+30)/s/cs+D*sn/cs;oy=y1-50-s*(TRAY*cp+((wd+g)*sn+LIP*cs)*sp);
      let ok=wd*cs<=span+.01;for(let i=0;i<=40&&ok;i++){const k=Math.round(i/40*M),x=k/M*wd,px=x0+s*(x*cs+D*sn),py=oy-s*(aimTop(k)*cp-(x*sn-D*cs)*sp)-(small?18:30);
        if(py<(small?104:66))ok=false;for(const b of words)if(px-14<b.r&&py<b.b+8)ok=false}
      for(const m of marks)if(m.on&&ok){const x=m.u/N*wd,px=x0+s*x*cs,py=oy-s*(m.h*cp-x*sn*sp);for(const b of words)if(px-118<b.r&&py-32<b.b)ok=false}
      if(ok||s<4)return {x0,s,wd,oy}}};
    // Under the headline if there is height for it, beside it in a short window
    let best=fitFrom(xa);if(!small&&!tight){const b=fitFrom(Math.max(...words.map(b=>b.r))+22);if(!drag)view.beside=best.s<b.s*.75;if(view.beside)best=b}
    const {x0,s,wd,oy}=best;view.words=words;
    view.tw=wd;view.ts=s;view.tox=x0;view.toy=oy;gap=(view.col+30)/s/cs+D*sn/cs;view.dirty=false;
    if(view.first||T.reduced){view.s=s;view.ox=x0;view.oy=oy;W=wd;view.first=false}
    resize();
    if(drag&&drag.moved>=6)view.late=true;else letters();   // no new lettering while the block is being turned
    view.moved=true};
  const resize=()=>{for(const t of tray){t.scale.set(W,TRAY,D+LIP*2);t.position.set(W/2,-TRAY/2,-D/2)}
    sun.position.set(W/2+17,26,19);sun.target.position.set(W/2,0,-D/2);const c=sun.shadow.camera;Object.assign(c,{left:-W*.9,right:W*.9,top:14,bottom:-12,near:1,far:70});c.updateProjectionMatrix();spread();view.shape=true};

  // What is under the pointer: {d, l} on the front, the cut end or the grass
  const at=(px,py)=>{
    const sn=Math.sin(view.yaw),cs=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch),a=(px-view.ox)/view.s,b=(view.oy-py)/view.s,xc=cut/N*W;
    const find=(u,y)=>{let q=0;for(const l of L){q+=yAt(l.now,u);if(y<=q)return l}return null};
    for(const [off,lo,hi] of right.visible?[[gap*open,xc,W],[0,0,xc]]:[[0,0,xc]]){
      const x=a/cs-off,y=(b+(a/cs)*sn*sp)/cp,u=x/W*N;
      if(x>=lo&&x<=hi&&y>=-TRAY-.3){const h=yAt(top,u);if(y<=h)return {d:Math.min(N,Math.floor(u)+1),l:y<0?null:find(u,y),face:true}}
      // Going back from the front: over the edge onto the grass, or in through the end face
      const zi=(a-(hi+off)*cs)/sn;if(zi>=0&&zi<=D){const y=(b+((hi+off)*sn-zi*cs)*sp)/cp,u=hi/W*N;if(y>=0&&y<=yAt(top,u))return {d:Math.round(u),l:find(u,y)}}
      for(let z=-.05;z>-D;z-=D/40){const x=(a+z*sn)/cs-off,u=x/W*N;if(x<lo||x>hi)continue;const y=(b+((x+off)*sn+z*cs)*sp)/cp;if(y>=0&&y<=yAt(top,u)+TURF)return {d:Math.min(N,Math.floor(u)+1),l:null}}
    }
    return null};
  const rowOf=l=>l&&(l.gray?rows[rows.length-1].l:l);
  S.canvas.style.cssText+='position:absolute;touch-action:none';S.canvas.setAttribute('role','img');S.canvas.setAttribute('aria-label','A block of ground whose height is the running total');
  const dayAt=px=>(px-view.ox)/view.s/Math.cos(view.yaw)/W*N;
  const here=e=>{const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  S.canvas.addEventListener('pointerdown',e=>{const [x,y]=here(e),q=at(x,y);S.canvas.setPointerCapture(e.pointerId);drag={x,y,q,yaw:view.tyaw,pitch:view.tpitch,moved:0};tip.hidden=true});
  S.canvas.addEventListener('pointermove',e=>{const [x,y]=here(e);
    if(drag){drag.moved=Math.max(drag.moved,Math.hypot(x-drag.x,y-drag.y));if(drag.moved<6)return;
      if(drag.q)slice(Math.ceil(dayAt(x)));else{view.tyaw=Math.max(.12,Math.min(.5,drag.yaw-(x-drag.x)*.003));view.tpitch=Math.max(.08,Math.min(.27,drag.pitch+(y-drag.y)*.002));view.dirty=true}return}
    hover(at(x,y),x,y)});
  let over=null;
  const hover=(q,x,y)=>{over=q;S.canvas.style.cursor=q?'pointer':'grab';tip.hidden=!q;for(const r of rows)r.b.classList.toggle('over',!!q&&!!q.l&&r.l===rowOf(q.l));view.moved=true;if(!q)return;
    tip.replaceChildren();const g=P.days.find(z=>z.k===A+q.d-1),k=v(),day=T.date(A+q.d-1,{weekday:'short',...dated});
    if(q.l){const l=rowOf(q.l),r=rows.find(r=>r.l===l),sum=r.parts.reduce((a,p)=>a+p.sum[k][q.d],0),was=r.parts.reduce((a,p)=>a+p.sum[k][q.d-1],0);
      T.el('b','',r.b.title,tip);tip.append(T.el('br'),`${fmt(sum)} by ${T.date(A+q.d-1,dated)}, ${sum-was>0?`${fmt(sum-was)} of it that day`:'none of it that day'}`)}
    else{T.el('b','',`${day}: ${g?`${T.tok(g.t)}, ${T.usd(g.c)}`:'no tokens'}`,tip);tip.append(T.el('br'),`${fmt(whole(q.d))} by then`)}
    tip.style.transform=`translate(${Math.max(8,Math.min(x+14,el.clientWidth-tip.offsetWidth-8))}px,${Math.max(66,y-58)}px)`};
  const up=e=>{const g=drag;drag=null;if(view.late){view.late=false;view.dirty=true}if(!g||g.moved>=6||e.type!=='pointerup')return;if(!g.q)return T.close();const l=rowOf(g.q.l);l?(sel===l?T.close():show(l)):dayCard(A+g.q.d-1)};
  S.canvas.addEventListener('pointerup',up);S.canvas.addEventListener('pointercancel',up);S.canvas.addEventListener('pointerleave',()=>{if(!drag)hover(null)});
  // The date itself is the handle
  let grab=null;
  pill.addEventListener('pointerdown',e=>{pill.setPointerCapture(e.pointerId);const [x]=here(e);grab={x,off:x-(view.ox+view.s*aim/N*W*Math.cos(view.yaw)),moved:0}});
  pill.addEventListener('pointermove',e=>{if(!grab)return;const [x]=here(e);grab.moved=Math.max(grab.moved,Math.abs(x-grab.x));if(grab.moved>4)slice(Math.round(dayAt(x-grab.off)))});
  const drop=e=>{const g=grab;grab=null;if(g&&g.moved<=4&&e.type==='pointerup')dayCard(A+aim-1)};pill.addEventListener('pointerup',drop);pill.addEventListener('pointercancel',drop);
  pill.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();dayCard(A+aim-1)}});

  const draw=(e,f)=>e.setAttribute('d',f);
  // Put the words where the model is now
  const place=()=>{
    const w=el.clientWidth,h=el.clientHeight,xc=cut/N*W,Z=X(xc,-D)+0,colX=Math.min(w-view.col-6,Z+26);
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    const hc=yAt(top,cut),bx=X(xc,0),by0=Y(xc,-TRAY,LIP),yTop=Y(xc,hc,0);
    blade.setAttribute('x1',bx);blade.setAttribute('x2',bx);blade.setAttribute('y1',yTop-8);blade.setAttribute('y2',by0+10);
    pill.style.transform=`translate(${Math.max(4,Math.min(w-pill.offsetWidth-4,bx-pill.offsetWidth/2))}px,${by0+4}px)`;
    // Labels beside the cut end, pushed apart until none touch
    let y=0;const pos=new Map();for(const l of L){const t=yAt(l.now,cut);pos.set(l,[y,y+t]);y+=t}
    const roof=Math.max(small()?104:70,...view.words.map(b=>b.r>colX-8&&b.l<colX+view.col?b.b+4:0)),RH=Math.max(34,Math.min(small()?38:40,(by0+4-roof)/rows.filter(r=>r.has).length)),lo=by0-RH/2+4,hi=roof+RH/2;
    // In a low window only the biggest layers get a label; the rest still answer to the pointer
    const fits=Math.floor((lo-hi)/RH+1.05),big=rows.filter(r=>r.has&&!view.tight).sort((a,b)=>b.x-a.x).slice(0,Math.max(1,fits));
    for(const r of rows){const h=!big.includes(r);if(r.li.hidden!==h){r.li.hidden=h;r.lead.style.display=h?'none':''}}
    const vis=rows.filter(r=>!r.li.hidden),want=vis.map(r=>{const a=pos.get(r.parts[0])[0],b=pos.get(r.parts[r.parts.length-1])[1];return r.mid=Y(xc,(a+b)/2,-D)});
    // Smallest moves that leave a full row between neighbors: touching rows share their average
    const pool=[];
    want.forEach((y,i)=>{pool.push({y:y-i*RH,n:1});while(pool.length>1&&pool[pool.length-2].y>pool[pool.length-1].y){const b=pool.pop(),a=pool[pool.length-1];a.y=(a.y*a.n+b.y*b.n)/(a.n+b.n);a.n+=b.n}});
    const p=pool.flatMap(g=>Array(g.n).fill(g.y)).map((y,i)=>Math.max(hi+i*RH,Math.min(lo-(want.length-1-i)*RH,y+i*RH)));
    vis.forEach((r,i)=>{r.li.style.transform=`translate(${colX}px,${p[i]-RH/2}px)`;draw(r.lead,`M${Z-3} ${r.mid}L${Z+6} ${r.mid}L${colX-8} ${p[i]}`)});
    list.style.setProperty('--col',Math.min(view.col+(open<.5?40:0),w-colX-6)+'px');
    // The scale: a level line where the ground reaches each round number
    const colR=colX+view.col;let py=1e9,pa=0,pr=0;
    for(const m of marks){if(!m.on)continue;const x=m.u/N*W+(m.u>cut?gap*open:0),fx=X(x,.1),fy=Y(x,m.h,.1),lw=m.wide=m.wide||m.lab.offsetWidth,a=fx-lw-4,hide=a<2||m.u>cut&&a<colR+4&&fx>colX-10||py-fy<18&&a<pr&&fx>pa;if(!hide)[py,pa,pr]=[fy,a,fx];
      draw(m.level,`M${fx} ${fy}H${a}`);m.lab.style.transform=`translate(${a}px,${fy-20}px)`;m.lab.style.opacity=m.level.style.opacity=hide?0:1}
    // The day under the pointer
    if(over&&over.face&&!drag){const a=(over.d-1)/N,b=over.d/N,o=(over.d>cut?gap*open:0);const pts=[];for(let i=0;i<=sub;i++){const u=over.d-1+i/sub;pts.push([X(u/N*W+o,0),Y(u/N*W+o,yAt(top,u),0)])}pts.push([X(b*W+o,0),Y(b*W+o,0,0)],[X(a*W+o,0),Y(a*W+o,0,0)]);hot.setAttribute('points',pts.map(p=>p.join()).join(' '));hot.style.display=''}else hot.style.display='none'};

  redo();
  return {view,size(w,h){S.size(w,h);view.dirty=true;view.first=true},
    key(e,down){if(!down)return;if(e.target?.closest?.('.cut')&&['Enter',' '].includes(e.key))return;
      const s={ArrowLeft:-1,ArrowRight:1}[e.key],u={ArrowUp:-1,ArrowDown:1}[e.key];
      if(s){e.preventDefault();slice(aim+s*(e.shiftKey&&N>20?7:1))}else if(e.key==='Home'){e.preventDefault();slice(1)}else if(e.key==='End'){e.preventDefault();slice(N)}
      else if(u){e.preventDefault();const f=rows.filter(r=>on(r.l)),i=f.findIndex(r=>r.l===sel);show(f[i<0?(u>0?0:f.length-1):Math.max(0,Math.min(f.length-1,i+u))].l)}},
    frame(dt){
      if(view.dirty)layout();
      if(morph<1){morph=Math.min(1,morph+dt/.95);const k=T.ease(morph);for(const l of L)for(let i=0;i<=M;i++)l.now[i]=T.mix(l.old[i],l.aim[i],k);view.shape=true}
      const k=T.reduced?1:1-Math.exp(-dt*7);let go=0;
      for(const [a,b,e] of [['s','ts',.01],['ox','tox',.1],['oy','toy',.1],['w','tw',.002],['yaw','tyaw',.0005],['pitch','tpitch',.0005]]){const d=view[b]-view[a];if(d){view[a]=Math.abs(d)<e?view[b]:view[a]+d*k;go=1}}
      const kc=T.reduced?1:1-Math.exp(-dt*16),want=aim<N?1:0;
      if(cut!==aim){cut=Math.abs(cut-aim)<.004?aim:T.mix(cut,aim,kc);go=2}
      if(open!==want){open=Math.abs(open-want)<.002?want:T.mix(open,want,k*1.0);go=2}
      if(view.shape){shape();view.shape=false;go=1}else if(go===2)ends();
      for(const l of L){const w=sel&&rowOf(l)!==sel?0:1;if(l.shade!==w){l.shade=Math.abs(l.shade-w)<.01?w:T.mix(l.shade,w,T.reduced?1:1-Math.exp(-dt*10));for(const m of l.mats)m.color.copy(l.pale).lerp(l.base,l.shade);view.moved=true}}
      for(const [m,l] of names){const w=morph<1?0:sel&&rowOf(l)!==sel?.25:1,o=m.material;if(o.opacity!==w)o.opacity=Math.abs(o.opacity-w)<.02||T.reduced?w:T.mix(o.opacity,w,1-Math.exp(-dt*9))}
      if(go||view.moved){place();view.moved=false}
      el.classList.toggle('ready',morph>.75);
      const w=el.clientWidth,h=el.clientHeight,s=view.s;cam.left=-view.ox/s;cam.right=(w-view.ox)/s;cam.top=view.oy/s;cam.bottom=-(h-view.oy)/s;cam.updateProjectionMatrix();
      const c=Math.cos(view.pitch);cam.position.set(Math.sin(view.yaw)*c*150,Math.sin(view.pitch)*150,Math.cos(view.yaw)*c*150);cam.lookAt(0,0,0);r.render(scene,cam)
    },
    destroy(){for(const o of junk)o.dispose?.();S.destroy();el.style.background='';el.style.removeProperty('--ink');el.classList.remove('layers','ready','brief')}};
}});
}
