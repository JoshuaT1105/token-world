// Holiday tree: a light for every day, an ornament for every session, a present for every month (week, day).
// Everything is an honest volume: twice the tokens is twice the glass, light or box. No pictures, all of it is made here.
{
let hidden=null;   // remembers Hide names, so switching it does not play the arrival again
WORLDS.push({key:'tree',label:'Holiday tree',bg:'#16243f',fg:'#fff',on:'#1b2a47',make(el,P){
  el.classList.add('tree');
  const S=T.stage(el,{fov:24,shadows:false}),{scene,cam,r}=S,C=S.canvas,small=Math.min(innerWidth,innerHeight)<=700;
  const TAU=Math.PI*2,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=T.mix,step=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*rnd();
  const trash=[],keep=x=>(trash.push(x),x),wrap=a=>a-Math.round(a/TAU)*TAU,back=x=>{x=clamp(x,0,1)-1;return 1+2.4*x*x*x+1.4*x*x};   // back: runs a little past the end and returns
  const N=P.last-P.from+1,few=N<8,mid=!few&&N<40;                      // week, month, and everything longer
  const quick=T.reduced||hidden!==null&&hidden!==T.hide;hidden=T.hide;

  // ---------- sizes, all as volumes ----------
  // dense: with more days on the string every light is smaller
  const dense=N>170?Math.sqrt(170/N):1,BIG=few?.53:mid?.42:.345,MIN=.0125,BULB=(few?.088:mid?.07:.05)*dense,DARK=few?.03:mid?.02:.0085,GIFT=few?.47:mid?.54:.45;
  const free=!(P.cost>0),dated=P.last-P.from>330?{year:'numeric'}:{};   // free: nothing had a price, so sizes keep showing tokens. dated: over a long time a date needs its year
  const yearOf=d=>new Date(d*864e5).getUTCFullYear();let by='tokens',ui=null,most=BIG;const paid=()=>by==='cost'&&!free,val=o=>o[paid()?'c':'t'],amount=o=>by==='cost'?T.usd(o.c):T.tok(o.t),dayTop=()=>Math.max(...P.days.map(val)),sesTop=()=>Math.max(...P.sessions.map(val)),radius=(v,top,max,min)=>Math.max(min,max*Math.cbrt(v/top)||0);

  // ---------- the shape of the tree ----------
  const RT=1.24,TOP=2.5,LOW=.34,HT=TOP-LOW,Rh=h=>{h=clamp(h,0,1);return .04+RT*Math.pow(h,.9)*(1-.09*Math.pow(h,6))},Ry=y=>Rh((TOP-y)/HT);
  const onTree=(a,y,o=0,v=V())=>{const R=Ry(y)+o;return v.set(Math.sin(a)*R,y,Math.cos(a)*R)};

  // ---------- small tools ----------
  const mat=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),Array.isArray(s)?V(...s):V(s,s,s));
  const merge=parts=>{let n=0;const l=parts.map(([g,c,m])=>{const q=g.index?g.toNonIndexed():g.clone();if(m)q.applyMatrix4(m);g.dispose();n+=q.attributes.position.count;return [q,T.lin(c)]}),p=new Float32Array(n*3),nn=new Float32Array(n*3),cc=new Float32Array(n*3),uv=new Float32Array(n*2);let o=0;
    for(const [q,c] of l){const k=q.attributes.position.count;p.set(q.attributes.position.array,o*3);nn.set(q.attributes.normal.array,o*3);if(q.attributes.uv)uv.set(q.attributes.uv.array,o*2);for(let i=0;i<k;i++){cc[(o+i)*3]=c.r;cc[(o+i)*3+1]=c.g;cc[(o+i)*3+2]=c.b}o+=k;q.dispose()}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.setAttribute('color',new THREE.BufferAttribute(cc,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g};
  const rbox=(w,h,d,b=.02,n=2)=>{const k=n*2+1,g=new THREE.BoxGeometry(1,1,1,k,k,k),p=g.attributes.position,q=g.attributes.normal,v=V(),e=V(w/2-b,h/2-b,d/2-b),f=x=>{const i=Math.round((x+.5)*k);return i<=n?[-1,-(1-i/n)]:[1,(i-n-1)/n]};
    for(let i=0;i<p.count;i++){const [sx,ax]=f(p.getX(i)),[sy,ay]=f(p.getY(i)),[sz,az]=f(p.getZ(i));v.set(Math.tan(ax*Math.PI/4),Math.tan(ay*Math.PI/4),Math.tan(az*Math.PI/4)).normalize();q.setXYZ(i,v.x,v.y,v.z);p.setXYZ(i,sx*e.x+v.x*b,sy*e.y+v.y*b,sz*e.z+v.z*b)}
    const u=g.attributes.uv,F=p.count/6;for(let i=0;i<p.count;i++){const s=Math.floor(i/F);s<2?u.setXY(i,p.getZ(i),p.getY(i)):s<4?u.setXY(i,p.getX(i),p.getZ(i)):u.setXY(i,p.getX(i),p.getY(i))}return g};
  const canvas=(w,h,draw,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=keep(new THREE.CanvasTexture(c));t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return Object.assign(t,o)};
  // One gentle film curve for the whole picture: true colours up to half, then a soft shoulder into white.
  const FIN='vec3 fin(vec3 c){float m=max(c.r,max(c.g,c.b));c=mix(c,vec3(m),smoothstep(1.2,9.,m)*.55);return mix(c,.55+.45*(1.-exp(-(c-.55)/.45)),step(.55,c));}\n';
  const END='gl_FragColor.rgb=fin(max(gl_FragColor.rgb,0.));\n#include <encodings_fragment>\n';
  const NOISE='float sq(float x){return x*x;}float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n';
  const shader=o=>keep(new THREE.ShaderMaterial({...o,fragmentShader:FIN+o.fragmentShader}));
  const std=o=>{const m=keep(new THREE.MeshStandardMaterial(o));m.onBeforeCompile=s=>{s.fragmentShader=FIN+s.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb=fin(gl_FragColor.rgb);')};return m};
  const time={value:0},fire={value:1},dim={value:1},run={value:2},arr={value:9},turn={value:new THREE.Vector2(0,1)};

  // ---------- painting onto textures on the card ----------
  const flat=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),flatCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const paint=(target,m)=>{const was=T.still,old=r.getRenderTarget();T.still=false;flat.material=m;r.setRenderTarget(target);r.render(flat,flatCam);r.setRenderTarget(old);T.still=was};
  const cube=(size,code)=>{ // a small world to reflect, as a function of direction; stored as a square root so bright lamps survive
    const t=keep(new THREE.WebGLCubeRenderTarget(size,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter})),s=new THREE.Scene(),m=new THREE.ShaderMaterial({side:THREE.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:NOISE+`varying vec3 d;vec3 look(vec3 n){${code}}void main(){gl_FragColor=vec4(sqrt(look(normalize(d))/8.),1.);}`}),g=new THREE.SphereGeometry(10,32,24);
    s.add(new THREE.Mesh(g,m));const was=T.still;T.still=false;new THREE.CubeCamera(.1,50,t).update(r,s);T.still=was;g.dispose();m.dispose();return t.texture};
  const roomCube=cube(small?256:512,`float a=atan(n.x,n.z),y=n.y;vec3 c=mix(vec3(.20,.07,.05),vec3(.05,.035,.06),smoothstep(-.1,.9,y));
    c=mix(c,vec3(.16,.065,.03)*1.25,smoothstep(-.22,-.3,y));
    vec2 w=vec2((a+.75)/.80,(y-.905)/.055);float pane=step(abs(w.x),1.)*step(abs(w.y),1.)*step(.05,abs(w.x))*step(.05,abs(w.y));c=mix(c,mix(vec3(1.3,2.,3.4),vec3(3.2,3.9,5.),w.y*.5+.5),pane);
    c+=vec3(.25,.45,.95)*exp(-sq((a+2.25)*1.5)-sq((y-.25)*1.8));
    c+=vec3(6.5,2.1,.4)*exp(-sq((a-1.75)*2.1)-sq((y+.22)*3.2));c+=vec3(5.5,3.7,1.9)*exp(-sq((a-1.25)*4.)-sq((y-.90)*16.));return c;`);
  const pineCube=cube(small?128:256,`float g=vn(n.xy*24.+n.z*9.)*.6+vn(n.yz*50.)*.4;vec3 c=vec3(.012,.05,.028)*(.3+2.2*g*g);vec2 q=vec2(atan(n.x,-n.z)*4.5,n.y*7.5+atan(n.x,-n.z)),i=floor(q);q=fract(q)-.5;float k=h2(i+3.);c+=vec3(7.,3.6,1.1)*smoothstep(.17,.04,length(q-(vec2(k,fract(k*7.))-.5)*.5))*step(.5,k);return c;`);

  // ---------- the room behind: painted sharp, then thrown out of focus once ----------
  const WALL=-2.1,WW=15,WH=7.5,wide=innerWidth/innerHeight>1.05;
  // The window and the fire stand where the page has space for them: far apart on a wide page, closer on a phone.
  const L=wide?{wx0:-3.75,wx1:-.75,fx:2.12}:{wx0:-1.62,wx1:-.1,fx:1.5};
  const SILL=.98,WINTOP=4.7;
  const wall=(()=>{
    const pw=small?1024:2048,ph=pw/2,tex=canvas(pw,ph,(x,w,h)=>{
      const k=w/WW,rect=(a,b,c,d,f)=>{x.fillStyle=f;x.fillRect(a,b,c-a,d-b)},lg=(a,b,c,d,...s)=>{const g=x.createLinearGradient(a,b,c,d);for(const [o,f] of s)g.addColorStop(o,f);return g},rg=(a,b,R,...s)=>{const g=x.createRadialGradient(a,b,0,a,b,R);for(const [o,f] of s)g.addColorStop(o,f);return g};
      x.setTransform(k,0,0,-k,w/2,h);
      rect(-8,0,8,8,'#55191f');rect(-8,0,8,8,rg(L.fx,1,3.4,[0,'rgba(255,120,50,.62)'],[.5,'rgba(220,70,40,.25)'],[1,'rgba(200,60,40,0)']));rect(-8,1.5,8,8,lg(0,1.5,0,4.2,[0,'rgba(22,8,24,0)'],[.45,'rgba(22,8,24,.5)'],[1,'rgba(22,8,24,.8)']));
      rect(-8,0,8,.98,'#34131a');rect(-8,.92,8,.99,'#6d2d2a');rect(-8,0,8,.2,'#5a2325');
      // outside: a blue evening, hills, firs and one house with its lamp on
      const {wx0:a,wx1:b}=L,W=b-a,cx=(a+b)/2;x.save();x.beginPath();x.rect(a,SILL,W,WINTOP-SILL);x.clip();
      rect(a,SILL,b,WINTOP,lg(0,SILL,0,WINTOP,[0,'#7fa8d8'],[.16,'#4a7cc0'],[.36,'#22508f'],[.6,'#17376f'],[1,'#0f2450']));
      const mx=wide?a+W*.86:a+W*.6,my=SILL+(wide?1.36:2.6);rect(a,SILL,b,WINTOP,rg(mx,my,1.5,[0,'rgba(220,235,255,.55)'],[.25,'rgba(170,205,255,.22)'],[1,'rgba(170,205,255,0)']));x.fillStyle='#fdfcf0';x.beginPath();x.arc(mx,my,.17,0,TAU);x.fill();
      const hill=(y,A,f,p,c)=>{x.fillStyle=c;x.beginPath();x.moveTo(a,0);for(let u=a;u<=b+.05;u+=.05)x.lineTo(u,y+A*Math.sin(u*f+p));x.lineTo(b,0);x.fill()},firT=(u,y,s,c)=>{x.fillStyle=c;for(let i=0;i<4;i++){const q=y+s*i*.2,ww=s*(.3-.062*i);x.beginPath();x.moveTo(u-ww,q);x.lineTo(u+ww,q);x.lineTo(u,q+s*.42);x.fill()}};
      hill(SILL+1.02,.16,1.5,1,'#5b86bd');for(let i=0;i<16;i++)firT(a+rnd()*W,SILL+.86+rnd()*.12,.28+rnd()*.2,'#33598f');hill(SILL+.72,.12,1.9,3.2,'#86aad4');for(let i=0;i<9;i++)firT(a+rnd()*W,SILL+.52+rnd()*.12,.5+rnd()*.3,'#1f4070');
      const ux=wide?a+W*.70:a+W*.42,uy=SILL+.56;rect(ux-.22,uy,ux+.22,uy+.24,'#1b2b4c');x.fillStyle='#dbe9fa';x.beginPath();x.moveTo(ux-.3,uy+.22);x.lineTo(ux+.3,uy+.22);x.lineTo(ux,uy+.46);x.fill();rect(ux-.13,uy+.06,ux-.04,uy+.17,'#ffd27a');rect(ux+.04,uy+.06,ux+.13,uy+.17,'#ffd27a');
      hill(SILL+.36,.1,1.7,5.2,'#c3d9f2');firT(a+W*.07,SILL+.2,1.25,'#142f5b');firT(b-W*.02,SILL+.16,1.5,'#142f5b');x.restore();
      // its frame, the sill and heavy curtains
      const wood=lg(a,0,b,0,[0,'#7f8fb0'],[1,'#c9b7ab']);const bar=(p,q,s,t)=>rect(p,q,s,t,wood);
      const nx=wide?3:2;for(let i=1;i<nx;i++)bar(a+W*i/nx-.035,SILL,a+W*i/nx+.035,WINTOP);for(const y of [1.25,2.45])bar(a,SILL+y-.03,b,SILL+y+.03);bar(a-.12,SILL-.02,a+.02,WINTOP);bar(b-.02,SILL-.02,b+.12,WINTOP);bar(a-.12,WINTOP-.04,b+.12,WINTOP+.12);
      rect(a-.3,SILL-.14,b+.3,SILL,'#e6d8cc');rect(a-.3,SILL-.2,b+.3,SILL-.13,'#8d6f6c');
      const curtain=(c0,c1)=>{for(let i=0;i<7;i++){const u0=mix(c0,c1,i/7),u1=mix(c0,c1,(i+1)/7);rect(Math.min(u0,u1),.12,Math.max(u0,u1),WINTOP+.35,lg(u0,0,u1,0,[0,'#571722'],[.5,'#a02f33'],[1,'#4a121d']))}};curtain(b+.03,b+.5);curtain(a-.55,a-.02);
      // the fireplace, with its fire, a garland and candles
      const f=L.fx,st=(p,q,s,t,c)=>rect(f+p,q,f+s,t,c);st(-1.12,0,1.12,1.42,lg(f-1.1,0,f+1.1,0,[0,'#b98a6c'],[1,'#dcb58c']));st(-1.28,1.42,1.28,1.58,'#f3d9b4');st(-1.2,1.34,1.2,1.42,'#8c5f49');st(-.78,.04,.78,1.08,'#2a0d0a');st(-.78,.04,.78,1.08,rg(f,.3,.95,[0,'#ffb347'],[.35,'#f0701c'],[.75,'rgba(150,40,12,.8)'],[1,'rgba(60,16,10,0)']));st(-.42,.1,.42,.2,'#3a150c');
      for(let i=0;i<60;i++){const u=-1.2+2.4*i/59,y=1.5-.2*Math.abs(Math.sin(u*2.7));x.fillStyle=i%2?'#1f4a34':'#2c6243';x.beginPath();x.arc(f+u,y,.085,0,TAU);x.fill()}
      for(const [u,q] of [[-.98,.34],[-.80,.22],[.72,.3],[.95,.2]]){st(u-.05,1.58,u+.05,1.58+q,'#f7ead2');x.fillStyle=rg(f+u,1.58+q+.08,.34,[0,'rgba(255,200,110,.85)'],[1,'rgba(255,150,60,0)']);x.fillRect(f+u-.35,1.4+q,.7,.7);x.fillStyle='#fff6d8';x.beginPath();x.ellipse(f+u,1.58+q+.08,.035,.08,0,0,TAU);x.fill()}
      st(-.46,1.72,.46,2.34,'#b98a42');st(-.40,1.78,.40,2.28,'#e6d3ae');st(-.32,1.86,.32,2.20,lg(0,1.86,0,2.20,[0,'#3f6353'],[.5,'#c98f5a'],[1,'#e6bd84']))});
    // what is outside lets the snow through
    const lens=(R)=>new THREE.ShaderMaterial({uniforms:{m:{value:tex}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 u;uniform sampler2D m;void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<72;i++){float f=float(i)+.5,q=sqrt(f/72.)*${R.toFixed(4)},a=f*2.39996;vec2 o=vec2(cos(a),sin(a)*2.)*q;vec3 c=texture2D(m,u+o).rgb;c*=c;float k=1.+5.*smoothstep(.55,1.,dot(c,vec3(.33)));s+=c*k;w+=k;}gl_FragColor=vec4(sqrt(s/w),1.);}`});
    const tw=pw/2,mk=()=>keep(new THREE.WebGLRenderTarget(tw,tw/2,{generateMipmaps:false,minFilter:THREE.LinearFilter,depthBuffer:false})),A=mk(),q=lens(.068/WW);tex.encoding=THREE.LinearEncoding;paint(A,q);q.dispose();tex.dispose();
    const m=shader({uniforms:{m:{value:A.texture},t:time,fire,dim,win:{value:new THREE.Vector4(L.wx0,L.wx1,SILL,WINTOP)},fx:{value:L.fx}},vertexShader:'varying vec2 p;varying vec2 u;void main(){u=uv;p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`${NOISE}varying vec2 p,u;uniform sampler2D m;uniform float t,fire,dim,fx;uniform vec4 win;
      void main(){vec3 c=texture2D(m,u).rgb;c=c*c;
        float in_=smoothstep(win.x-.02,win.x+.08,p.x)*smoothstep(win.y+.02,win.y-.08,p.x)*smoothstep(win.z,win.z+.1,p.y);
        if(in_>0.)for(int i=0;i<3;i++){float k=float(i),s=mix(1.7,4.2,k/2.);vec2 v=p*s+vec2(sin(t*.3+k*2.)*.35+k*3.,t*(.62-.1*k)*s*.42),id=floor(v),e=fract(v)-.5;float a=h2(id+k*17.);e-=(vec2(a,fract(a*13.))-.5)*.5;e.x+=.1*sin(t*.8+a*20.);c+=vec3(.50,.62,.80)*in_*smoothstep(mix(.105,.15,k/2.),.05,length(e))*step(.55,a)*mix(.42,.24,k/2.);}
        // the fire: slow tongues of light, already soft
        vec2 f=vec2((p.x-fx)/.62,(p.y-.12)/.92);if(abs(f.x)<1.3&&f.y>-.2&&f.y<1.3){float n=vn(vec2(f.x*2.2,f.y*2.-t*1.5))*.6+vn(vec2(f.x*4.6+3.,f.y*3.4-t*2.4))*.4;float b=(1.-abs(f.x+(n-.5)*.6*f.y))*1.2-f.y*1.1+(n-.45)*1.3;b=smoothstep(.05,1.05,b)*smoothstep(-.12,.12,f.y)*smoothstep(1.15,.8,abs(f.x));c+=(vec3(1.5,.34,.04)*b+vec3(1.,.75,.3)*b*b*b)*fire;}
        c+=c*(fire-1.)*1.1*exp(-sq((p.x-fx)*.55)-sq((p.y-.9)*.7));c*=mix(vec3(.38,.5,.8)*.55,vec3(1.),dim);
        gl_FragColor=vec4(c+(h2(gl_FragCoord.xy)-.5)*(.0008+.006*c),1.);${END}}`});
    const w=new THREE.Mesh(new THREE.PlaneGeometry(WW,WH).translate(0,WH/2,0),m);w.position.z=WALL;w.frustumCulled=false;scene.add(w);return w})();

  // ---------- the floor, with a rug, moonlight through the window and the soft shade of the presents ----------
  const shade=Array.from({length:12},()=>new THREE.Vector4(0,0,0,0));
  {
    const boards=canvas(1024,1024,(x,w,h)=>{for(let i=0;i<8;i++){let y=-rnd()*400;while(y<h){const l=420+rnd()*420,c=rnd();x.fillStyle=`hsl(${20+c*8},${50+c*8}%,${30+c*8}%)`;x.fillRect(i*128,y,128,l);x.save();x.beginPath();x.rect(i*128,y,128,l);x.clip();for(let k=0;k<22;k++){x.strokeStyle=`rgba(${rnd()<.6?'30,8,2':'255,200,130'},${.05+rnd()*.08})`;x.lineWidth=.6+rnd()*2;const a=i*128+rnd()*128;x.beginPath();x.moveTo(a,y);x.bezierCurveTo(a+rr(-14,14),y+l*.3,a+rr(-14,14),y+l*.7,a+rr(-6,6),y+l);x.stroke()}x.restore();x.fillStyle='rgba(20,5,2,.65)';x.fillRect(i*128,y,128,2.4);x.fillRect(i*128,y,2.4,l);y+=l}}},{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});
    const rug=canvas(1024,1024,(x,w,h)=>{x.translate(w/2,h/2);const ring=(R,c)=>{x.fillStyle=c;x.beginPath();x.arc(0,0,R,0,TAU);x.fill()},each=(n,f)=>{for(let i=0;i<n;i++){x.save();x.rotate(i/n*TAU);f(i);x.restore()}};ring(511,'#7d2026');
      ring(486,'#7d2026');ring(452,'#e3cda6');ring(440,'#7d2026');ring(424,'#e3cda6');ring(416,'#8f262a');ring(268,'#e3cda6');ring(260,'#1d3f63');x.fillStyle='#e3cda6';each(36,()=>{x.save();x.translate(0,-342);for(let k=0;k<3;k++){x.rotate(TAU/6);x.fillRect(-2.5,-26,5,52)}x.restore()});
      x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-atop';for(let i=0;i<20000;i++){x.fillStyle=`rgba(${rnd()<.5?'255,230,200':'20,4,2'},.08)`;x.fillRect(rnd()*w,rnd()*h,2,6)}});
    const m=shader({uniforms:{b:{value:boards},g:{value:rug},s:{value:shade},fire,dim,run,fx:{value:L.fx},wx:{value:new THREE.Vector2(L.wx0,L.wx1)}},vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',fragmentShader:`varying vec3 p;uniform sampler2D b,g;uniform vec4 s[12];uniform float fire,dim,run,fx;uniform vec2 wx;
      vec3 lin(vec3 c){return c*c*(.3*c+.7);}
      void main(){float far=smoothstep(.6,-2.,p.z);vec3 c=lin(texture2D(b,p.xz*vec2(.62,.5).yx,far*3.2).rgb);
        vec2 q=(p.xz-vec2(0.,.55))/3.5+.5;vec4 k=texture2D(g,q,far*3.);float rd=length(q-.5)*2.,re=fwidth(rd)*1.2;c=mix(c,lin(k.rgb)*1.15,smoothstep(.955+re,.955-re,rd));
        float R=length(p.xz-vec2(0.,.2));vec3 l=vec3(.25,.27,.40);
        l+=vec3(1.5,.92,.46)*exp(-R*R*.20)*smoothstep(0.,1.4,run);l+=vec3(3.4,1.1,.25)*fire/(1.+1.7*dot(p.xz-vec2(fx,-1.6),p.xz-vec2(fx,-1.6)));
        // moonlight lying on the boards in panes
        float u=(p.x+(p.z+2.1)*-.32-wx.x)/(wx.y-wx.x),v=(p.z+1.75)/2.5;float e=.03+.05*max(v,0.);float pane=smoothstep(0.,e,u)*smoothstep(1.,1.-e,u)*smoothstep(0.,.05,v)*smoothstep(1.,.8,v);pane*=smoothstep(.02,.02+e,abs(fract(u*3.+.5)-.5)*.9)*smoothstep(.02,.02+e,abs(fract(v*2.5)-.5));l+=vec3(.45,1.15,2.9)*pane*.6;
        float a=1.;a*=1.-.72*exp(-pow(length((p.xz-vec2(.02,.0))*vec2(1.,1.15)),4.)*1.6);
        for(int i=0;i<12;i++){vec4 o=s[i];if(o.z<=0.)continue;float ca=cos(o.w),sa=sin(o.w);vec2 d=p.xz-o.xy;d=vec2(ca*d.x-sa*d.y,sa*d.x+ca*d.y);vec2 w=abs(d)-o.z*.47;float f=length(max(w,0.));a*=1.-.8*exp(-f*f*220./(o.z+.1));a*=1.-.35*exp(-f*f*14./(o.z*o.z+.02));}
        c=c*l*a+vec3(.02,.055,.13)*pane*a;c*=mix(vec3(.3,.42,.7)*.6,vec3(1.),dim);gl_FragColor=vec4(c,1.);${END}}`});
    const f=new THREE.Mesh(new THREE.PlaneGeometry(16,9).rotateX(-Math.PI/2),m);f.position.set(0,0,WALL+4.5);f.frustumCulled=false;scene.add(f);
  }
  // ---------- the cat on the window sill. It is watching the snow, until you come near. ----------
  const cat=(()=>{const look_={value:0},ear={value:0},s=1.12;
    const m=shader({transparent:true,depthWrite:false,uniforms:{t:time,look:look_,ear,dim},vertexShader:'varying vec2 u;void main(){u=uv*vec2(2.,2.)-vec2(1.,.62);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;uniform float t,look,ear,dim;
      float el(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
      float tri(vec2 p,float h,float w){p.x=abs(p.x);return max(dot(p,normalize(vec2(h,w)))-w*h/length(vec2(h,w)),-p.y);}
      float seg(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
      float cat(vec2 p){float br=1.+.012*sin(t*1.3);float d=el(p-vec2(0.,.26),vec2(.33,.28)*br);d=sm(d,el(p-vec2(0.,.52),vec2(.235,.30)),.16);vec2 h=p-vec2(.03*look,.90);float c=el(h,vec2(.245,.195));
        vec2 a=h-vec2(-.135,.10),b=h-vec2(.135,.10);a=mat2(.96,.28,-.28,.96)*a;float w=-.28+ear*.3;b=mat2(cos(w),-sin(w),sin(w),cos(w))*b;c=sm(c,tri(a,.17,.105),.03);c=sm(c,tri(b,.17,.105),.03);d=sm(d,c,.10);
        vec2 o=vec2(.24,.07);for(int i=1;i<11;i++){float k=float(i)/10.;vec2 n=vec2(.24+.34*sin(min(k*2.2,1.571))+k*k*(.05+.10*sin(t*.9-k*1.6)),.07-.62*k*k+.10*sin(k*3.1416)*.4);d=k<.15?sm(d,seg(p,o,n,.05),.05):min(d,seg(p,o,n,.050-.012*k));o=n;}return d;}
      void main(){float d=cat(u),e=.035,a=smoothstep(e*.5,-e,d);if(a<.004)discard;vec2 g=vec2(cat(u+vec2(.02,0.))-d,cat(u+vec2(0.,.02))-d)/.02;
        vec3 c=vec3(.018,.017,.034);float rim=smoothstep(-.055,.0,d)*smoothstep(.05,.16,u.y);c+=vec3(.20,.36,.62)*rim*max(0.,dot(g,normalize(vec2(-.5,.8))))*1.1;c+=vec3(.9,.30,.10)*rim*max(0.,dot(g,vec2(.95,-.1)))*.30;
        vec2 h=u-vec2(.03,.90);h.x=abs(h.x)-.085;float blink=mix(.1,1.,smoothstep(0.,.06,abs(fract(t*.21)-.5)));float ey=smoothstep(.018,-.012,el(h,vec2(.044,.036*look*blink+.001)));c=mix(c,vec3(1.5,1.1,.35),ey*look);c=mix(c,vec3(.02),smoothstep(.012,-.008,el(h,vec2(.013,.034)))*look*blink);
        c*=mix(.6,1.,dim);gl_FragColor=vec4(c,a);${END}}`});
    const q=new THREE.Mesh(new THREE.PlaneGeometry(s*1.0,s*1.0).translate(0,s*.19,0),m);q.position.set(wide?L.wx0+.98:L.wx0+.62,SILL,WALL+.25);if(!wide)q.scale.setScalar(.72);q.renderOrder=1;scene.add(q);
    return {m:q,look:look_,ear,want:0,flick:3,near:false}})();

  // ---------- light falling into the needles: painted on the unrolled surface of the tree (across: way round, up: height) ----------
  const LW=small?96:128,LH=small?56:80,LY0=.1,LY1=2.7,lumRaw=new Float32Array(LW*LH),shadeRaw=new Float32Array(LW*LH),lumData=new Uint8Array(LW*LH*4),lum=keep(new THREE.DataTexture(lumData,LW,LH,THREE.RGBAFormat));lum.wrapS=THREE.RepeatWrapping;lum.magFilter=lum.minFilter=THREE.LinearFilter;
  const splat=(o,th,y,k,soft,round)=>{for(let j=0;j<LH;j++){const Y=LY0+(LY1-LY0)*(j+.5)/LH,dy=Y-y,rad=Math.max(.08,Ry(Y));if(dy*dy>(round?soft*6:.9))continue;for(let i=0;i<LW;i++){let a=(i+.5)/LW*TAU-Math.PI-th;const s=2*Math.sin(a/2)*rad,d=s*s+dy*dy;o[j*LW+i]+=round?k*Math.exp(-d/soft):k/(d/soft+1)/(1+d*3)}}};
  const lumPack=()=>{for(let i=0;i<LW*LH;i++){lumData[i*4]=255*Math.sqrt(Math.min(1,lumRaw[i]/9));lumData[i*4+1]=255*Math.min(1,shadeRaw[i]);lumData[i*4+3]=255}lum.needsUpdate=true};
  const LUM=`uniform sampler2D lum;uniform float run,hush;uniform vec4 flare;vec2 bulbs(vec3 q){vec4 l=texture2D(lum,vec2((atan(q.x,q.z)+3.14159265)/6.2831853,(q.y-${LY0.toFixed(2)})/${(LY1-LY0).toFixed(2)}));vec3 f=q-flare.xyz;return vec2(l.r*l.r*9.*hush*smoothstep(run-.02,run-.12,(${TOP.toFixed(2)}-q.y)/${HT.toFixed(2)})+flare.w/(1.+dot(f,f)*26.),l.g);}\n`;
  const flare={value:new THREE.Vector4(0,0,0,0)},hush={value:1},lights={lum:{value:lum},run,flare,fire,dim,hush,t:time};   // hush: up close the lights are turned down, so a bulb is seen and not a blaze

  // ---------- the tree: thousands of needles on bowed branches, in slices so the far side is not drawn ----------
  const tree=new THREE.Group();scene.add(tree);const SLICES=10,slices=[];
  {
    const p=[],q=[],a=[],n=small?30:38,v=(x,y,z,nx,ny,nz,t,s)=>{p.push(x,y,z);q.push(nx,ny,nz);a.push(t,s)};
    for(let i=0;i<n;i++){const z=.02+.96*Math.pow(i/n,.94),side=i%2?1:-1,f=rnd(),up=f<.7?rr(-.12,.35):rr(.4,1.25),lift=rr(.42,.72)+(i>n-6?.5:0),len=(.31+.13*Math.sin(z*3.1))*rr(.85,1.15)*(i>n-5?.8:1);
      const o=V(side*Math.cos(up),Math.sin(up),0),d=o.clone().multiplyScalar(Math.cos(lift)).add(V(0,0,Math.sin(lift))),w=V().crossVectors(d,V(0,1,.2)).normalize().multiplyScalar(small?.034:.028),s=rnd(),nn=o.clone().add(V(0,.7,0)).normalize();
      v(-w.x,-w.y,z-w.z,nn.x,nn.y,nn.z,0,s);v(w.x,w.y,z+w.z,nn.x,nn.y,nn.z,0,s);v(d.x*len,d.y*len-.03,z+d.z*len,nn.x,nn.y,nn.z,1,s)}
    for(let i=0;i<2;i++){const A=i/2*TAU,R=.013;v(Math.cos(A)*R,Math.sin(A)*R,0,0,1,0,-1,0);v(-Math.cos(A)*R,R,0,0,1,0,-1,0);v(0,0,.95,0,1,0,-1,0)}
    const lists=Array.from({length:SLICES},()=>[]),X=V(),Y=V(),Z=V(),up=V(0,1,0),m=new THREE.Matrix4();
    const put=(o,d,l,dep,roll=0)=>{Z.copy(d).normalize();X.crossVectors(up,Z).normalize();Y.crossVectors(Z,X);if(roll){const c=Math.cos(roll),s=Math.sin(roll),x=X.clone();X.multiplyScalar(c).addScaledVector(Y,s);Y.multiplyScalar(c).addScaledVector(x,-s)}m.makeBasis(X,Y,Z);m.scale(V(l,l,l));m.setPosition(o);lists[Math.floor((Math.atan2(o.x,o.z)/TAU+1)*SLICES)%SLICES].push([m.clone(),dep,rnd()])};
    const tiers=small?19:23;let ph=0;
    for(let j=0;j<tiers;j++){const h=Math.pow((j+.55)/tiers,1.15),tipY=TOP-.02-h*HT,R=Rh(h),cn=Math.round((small?6:8)+h*(small?17:23));ph+=2.4;
      for(let i=0;i<cn;i++){const b=ph+(i+rr(-.3,.3))/cn*TAU,LL=R*rr(.84,1.1),ty=tipY+rr(-.025,.025)*(1+1.2*(1-h)),droop=mix(-.42,.36,Math.pow(h,.42))*LL+.02,dir=V(Math.sin(b),0,Math.cos(b)),side=V(dir.z,0,-dir.x);
        const A=V(0,ty+droop,0),B=dir.clone().multiplyScalar(LL*.62).setY(ty+droop*.62),D=dir.clone().multiplyScalar(LL).setY(ty),pt=s=>{const k=1-s;return V().addScaledVector(A,k*k).addScaledVector(B,2*k*s).addScaledVector(D,s*s).setY(A.y*k*k+B.y*2*k*s+D.y*s*s+Math.max(0,s-.8)*.14*LL)};
        const gap=small?.07:.062,cnt=Math.max(2,Math.floor(LL*.62/gap));for(let k=0;k<cnt;k++){const s=1-(k+.35)*gap/LL;if(s<.3)break;const o=pt(s),tan=pt(Math.min(1,s+.03)).sub(pt(s-.03)).normalize(),l=clamp(.085+(1-s)*LL*.52,.09,.215)*rr(.85,1.15)*(small?1.16:1);
          for(const w of [-1,1])if(rnd()<.95)put(o,tan.clone().multiplyScalar(rr(.55,.8)).addScaledVector(side,w*rr(.75,1)).add(V(0,rr(-.24,.06),0)),l,s,w*rr(-.1,.35))}
        if(h<.45)for(let q=0;q<2;q++)put(pt(rr(.25,.8)),dir.clone().multiplyScalar(rr(.5,.9)).addScaledVector(side,rr(-.5,.5)).add(V(0,rr(.35,1.1),0)),rr(.08,.125),rr(.55,.9),rr(-.4,.4));
        put(pt(.9).addScaledVector(dir,-.03),pt(1).sub(pt(.86)),clamp(.11+LL*.09,.11,.19)*(small?1.12:1),1)}}
    for(let i=0;i<9;i++)put(V(Math.sin(i*2.4)*.004,TOP-.1+i*.012,Math.cos(i*2.4)*.004),V(Math.sin(i*2.4)*.35,1,Math.cos(i*2.4)*.35),.13,1);
    const mat_=shader({side:THREE.DoubleSide,uniforms:lights,vertexShader:`attribute vec2 aT;attribute vec2 aI;uniform float t,fire,dim;varying vec3 vC;${LUM}
      float Rh(float h){h=clamp(h,0.,1.);return .04+${RT.toFixed(3)}*pow(h,.9)*(1.-.09*pow(h,6.));}
      void main(){vec3 q=(instanceMatrix*vec4(position,1.)).xyz,n=normalize(mat3(instanceMatrix)*normal);
        float rad=length(q.xz),R=Rh((${TOP.toFixed(2)}-q.y)/${HT.toFixed(2)});vec2 l=bulbs(q);
        float dep=clamp(rad/R,0.,1.15),o_=smoothstep(.45,1.02,dep);vec3 o=vec3(q.x,0.,q.z)/max(rad,.01);
        q.y+=.0035*sin(t*.7+q.x*3.+q.z*2.)*dep*dep;                                             // the whole tree breathes a little
        vec3 g=mix(vec3(.004,.040,.026),vec3(.014,.118,.056),aT.x*.6+.25*aT.y+.35*aI.y*aT.x);g=mix(g,vec3(.055,.20,.070),smoothstep(.93,1.,aI.x)*aT.x*.6);if(aT.x<-.5)g=vec3(.055,.036,.02);
        vec3 N=normalize(mat3(modelMatrix)*n),O=mat3(modelMatrix)*o;float ao=mix(.05,1.,o_*o_*o_)*(.72+.5*aI.y)*(1.-.6*l.g*smoothstep(1.12,.9,dep));
        vec3 li=vec3(.34,.36,.44)*(.55+.45*N.y)*ao;
        li+=vec3(.80,.70,.58)*max(0.,dot(normalize(O*.8+N*.6),normalize(vec3(-.30,.55,.75))))*ao;                    // the room
        li+=vec3(3.4,1.15,.34)*fire*max(0.,dot(normalize(O+N*.5),normalize(vec3(.90,-.10,-.36))))*ao*1.3;             // the fire on the right
        li+=vec3(.55,1.05,2.1)*max(0.,dot(normalize(O+N*.4),normalize(vec3(-.88,.30,-.30))))*ao*1.25;                 // the window on the left
        li*=mix(.25,1.,dim);float b=l.r/(1.+l.r*1.15)*mix(.10,1.,smoothstep(.55,1.,dep));
        vC=g*(li+vec3(2.1,1.15,.50)*b*(.45+.6*aT.y))+vec3(1.,.44,.09)*b*b*.030*step(.5,aT.y)*max(0.,aT.x);
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(q,1.);}`,fragmentShader:`varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);${END}}`});
    lists.forEach((l,i)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));g.setAttribute('aT',new THREE.Float32BufferAttribute(a,2));const im=new THREE.InstancedMesh(g,mat_,l.length),ai=new Float32Array(l.length*2);l.forEach(([m,d,s],k)=>{im.setMatrixAt(k,m);ai[k*2]=d;ai[k*2+1]=s});g.setAttribute('aI',new THREE.InstancedBufferAttribute(ai,2));im.frustumCulled=false;im.userData.a=(i+.5)/SLICES*TAU;slices.push(im);tree.add(im)});
    // a dark heart so nothing shows through, and the trunk in its pot
    const pts=[];for(let i=0;i<=20;i++){const h=i/20;pts.push(new THREE.Vector2(Rh(h)*.5*clamp(h*3-.25,.04,1),TOP-.2-h*(HT-.42)))}pts.push(new THREE.Vector2(.02,LOW+.2));
    tree.add(new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(),24),keep(new THREE.MeshBasicMaterial({color:new THREE.Color(.002,.010,.007),side:THREE.DoubleSide}))));
  }
  // The room's lamps for the pot and the presents
  scene.add(new THREE.HemisphereLight('#a9a3bd','#6a3a22',.62));const lamp=new THREE.DirectionalLight('#ffe2bd',1.15);lamp.position.set(-2,4.2,4.4);const hearth=new THREE.PointLight('#ff7a30',3,5,2);hearth.position.set(1.9,.7,.1);const glowL=new THREE.PointLight('#ffc06a',1.2,3,2);glowL.position.set(0,1.1,1.5);const cool=new THREE.DirectionalLight('#7fb0ff',.55);cool.position.set(-4,1.6,-.6);scene.add(lamp,hearth,glowL,cool);
  {const cyl=(a,b,h,n=20)=>new THREE.CylinderGeometry(a,b,h,n),m=new THREE.Mesh(merge([[cyl(.06,.075,.6,12),'#5b3520',mat(0,.4,0)],[cyl(.27,.21,.32,28),'#a5672f',mat(0,.16,0)],[cyl(.276,.276,.035,28),'#e2b066',mat(0,.29,0)],[cyl(.236,.232,.035,28),'#e2b066',mat(0,.07,0)]]),std({vertexColors:true,roughness:.5}));scene.add(m)}

  // ---------- the string: one bulb a day, first day at the top, slower round the front so most days can be seen ----------
  const TURNS=few?0:mid?5:10,H0=few?.24:mid?.17:.11,H1=few?.86:.93,POW=few?.9:mid?.72:.74;
  const hOf=x=>H0+(H1-H0)*Math.pow(clamp(x/Math.max(1,N-1),0,1),POW),yOf=x=>TOP-hOf(x)*HT,FRONT=[-.62,.62,-1.18,.35];
  const angOf=x=>{if(few){const i=clamp(Math.floor(x),0,N-1),f=x-i,s=j=>FRONT[j%4]*(j>3?.8:1)+TAU*j;return i>=N-1?s(N-1)+f*3:mix(s(i),s(i+1),f)}const a=TAU*(hOf(x)-H1)/(H1-H0)*TURNS+.5;return a-.42*Math.sin(a)};
  const DAYS=Array.from({length:N},(_,i)=>{const d=P.from+i,y=yOf(i),a=angOf(i);return {i,d,g:P.days.find(q=>q.k===d),a,y,p:onTree(a,y,.03),r:0,want:0,on:0,big:0}});
  {const pts=[],k=few?70:mid?16:7;for(let i=0;i<=(N>1?(N-1)*k:k-1);i++){const x=i/k,f=x%1;pts.push(onTree(angOf(x),yOf(x)-Math.sin(f*Math.PI)*(few?.05:mid?.03:.008),few?-.05:.004))}
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),Math.min(small?900:1500,pts.length),.0042,3);tree.add(new THREE.Mesh(g,keep(new THREE.MeshBasicMaterial({color:T.lin('#0f2a1c')}))))}
  const aB=new THREE.InstancedBufferAttribute(new Float32Array(N*3),3),ONE=`attribute vec3 aB;uniform float t,run;float on(){float k=clamp((run-aB.z)/.05,0.,1.);return aB.x*k*(1.+1.6*k*(1.-k))*(1.+.07*sin(t*1.1+aB.y)+.03*sin(t*2.7+aB.y*3.));}\n`;
  const bulbG=new THREE.LatheGeometry((few||mid?[[0,-1.3],[.3,-1.17],[.68,-.76],[.93,-.2],[.97,.18],[.78,.62],[.44,.94],[.40,.97],[.42,1.1],[.38,1.2],[.42,1.3],[.38,1.5],[0,1.55]]:[[0,-1.3],[.32,-1.16],[.70,-.74],[.94,-.18],[.95,.22],[.76,.62],[.44,.94],[.40,.97],[.40,1.5],[0,1.55]]).map(([x,y])=>new THREE.Vector2(x,y)),few?22:mid?16:12);bulbG.setAttribute('aB',aB);
  const bulbs=new THREE.InstancedMesh(bulbG,shader({uniforms:lights,vertexShader:ONE+'varying vec3 vN,vV;varying float vO,vY;void main(){vO=on();vY=position.y;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=mat3(modelViewMatrix)*mat3(instanceMatrix)*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:`varying vec3 vN,vV;varying float vO,vY;void main(){vec3 n=normalize(vN),v=normalize(vV);float f=max(0.,dot(n,v)),s=pow(max(0.,dot(n,normalize(vec3(-.5,.7,.6)))),40.);vec3 off=vec3(.10,.06,.03)*(.35+.65*f)+vec3(.5)*s,lit=mix(vec3(.62,.10,.004),vec3(.95,.29,.015),smoothstep(0.,.45,f));lit=mix(lit,vec3(1.15,.52,.055),smoothstep(.4,.95,f));vec2 fil=vec2(n.x,vY*.75+.12);lit+=vec3(2.4,1.7,.75)*exp(-dot(fil,fil)*7.)*f;lit+=vec3(.6)*s;lit=mix(off,lit*(.55+.45*vO),min(1.,vO*5.));gl_FragColor=vec4(mix(lit,vec3(.30,.17,.05)*(.25+.9*f)+vec3(.8,.6,.3)*s,step(.955,vY)),1.);${END}}`}),N);
  bulbs.frustumCulled=false;tree.add(bulbs);
  const haloG=new THREE.PlaneGeometry(2,2);haloG.setAttribute('aB',aB);
  const halos=new THREE.InstancedMesh(haloG,shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:lights,vertexShader:ONE+'varying vec2 u;varying float k;void main(){u=uv*2.-1.;k=on();vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[0].xyz)*(.8+.2*k);p.xyz+=normalize(-p.xyz)*min(.16,s*.3);p.xy+=position.xy*s;gl_Position=projectionMatrix*p;}',
    fragmentShader:`uniform float hush;varying vec2 u;varying float k;void main(){float d=length(u);if(d>1.)discard;float a=${few?'.13':mid?'.16':'.24'}*pow(1.-d,2.2)*smoothstep(.02,.30,d)+.05*pow(1.-d,3.);gl_FragColor=vec4(vec3(1.7,.50,.07)*a*k*hush,1.);${END}}`}),N);
  halos.frustumCulled=false;halos.renderOrder=4;tree.add(halos);

  // ---------- glass ----------
  // The large ones are real meshes with lettering; the many small ones are flat cards on which each pixel works out its place on a ball.
  const GLASS=(named,ball)=>shader({uniforms:{...lights,room:{value:roomCube},pine:{value:pineCube},arr,turn,...(named||{})},defines:named?{NAMED:1}:ball?{BALL:1}:{},alphaToCoverage:!!ball,
    vertexShader:`${LUM}uniform float arr;uniform vec2 turn;varying vec3 vN,vP,vL,vO,vC;varying vec4 vK;varying vec2 vB;
      #ifdef BALL
      varying vec3 vR,vU,vF;
      #endif
      #ifdef NAMED
      uniform vec3 tint;uniform vec4 kind;uniform vec3 home;
      #else
      attribute vec3 aC;attribute vec4 aK;
      #endif
      void main(){vL=position;
      #ifdef NAMED
        vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*normal;vC=tint;vK=kind;vec3 q=home;
      #else
        vec3 c=instanceMatrix[3].xyz,q=c;float k=clamp((arr-.75-aK.w)/.55,0.,1.)-1.,s=1.+2.6*k*k*k+1.6*k*k;q.y+=.35*k*k;vec3 l=mat3(instanceMatrix)*position*s;vec4 w=modelMatrix*vec4(q+l,1.);vN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;vC=aC;vK=aK;
      #endif
      #ifdef BALL
        w=modelMatrix*vec4(q,1.);float R=length(instanceMatrix[0].xyz)*s,D=distance(cameraPosition,w.xyz);vF=(cameraPosition-w.xyz)/D;vR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vL=vec3(position.xy*1.06,0.);w.xyz+=vF*R*.6+(vR*vL.x+vU*vL.y)*R*(D-R*.6)/D;
      #endif
        vO=normalize(mat3(modelMatrix)*vec3(q.x,0.,q.z)+vec3(0.,0.,1e-4));
      #ifdef NAMED
        vec3 o=normalize(vec3(q.x,0.,q.z));vO=vec3(o.x*turn.y+o.z*turn.x,0.,o.z*turn.y-o.x*turn.x);
      #endif
        vP=w.xyz;vB=bulbs(q);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`float soft(float x){return .5*(x+sqrt(x*x+.05));}   // light that ends without an edge
      uniform samplerCube room,pine;uniform float fire,dim,t;uniform vec2 turn;varying vec3 vN,vP,vL,vO,vC;varying vec4 vK;varying vec2 vB;
      #ifdef BALL
      varying vec3 vR,vU,vF;
      #endif
      #ifdef NAMED
      uniform sampler2D label;uniform vec3 ink,gold;uniform vec4 near_[4];uniform float show,glint;
      float line(float x,float w){float e=fwidth(x)*1.2;return smoothstep(w+e,w-e,abs(x));}
      #endif
      void main(){vec3 N=normalize(vN);float edge=1.;
      #ifdef BALL
        float r2=length(vL.xy),fw=fwidth(r2);edge=smoothstep(1.+fw*.3,1.-fw,r2);if(edge<.02)discard;N=normalize(vR*vL.x+vU*vL.y+vF*sqrt(max(.045,1.-r2*r2)));
      #endif
      vec3 W=normalize(cameraPosition-vP),R=reflect(-W,N),c=vC;float nv=max(dot(N,W),0.),coat=vK.x,mark=0.;
      #ifdef NAMED
        // painted decoration round the top and bottom, and the lettering across the middle
        vec3 s=normalize(vL);float lon=atan(s.x,s.z),lat=asin(clamp(vL.y,-1.,1.)),al=abs(lat);float g=0.;
        if(vK.y<.5){g=line(al-.80,.020)+line(al-1.02,.020)+line(length(vec2((fract(lon*24./6.2831853)-.5)*.26*cos(lat)*4.,al-.91)*vec2(.25,1.)),.030);}
        else if(vK.y<1.5){float z=abs(fract(lon*18./6.2831853)-.5)*.30;g=line(al-.76-z,.022)+line(al-1.12,.018)+line(al-.70,.012);}
        else if(vK.y<2.5){g=line(al-.78,.040)+line(al-.92,.014)+line(al-1.08,.040);}
        else if(vK.y<3.5){float q=fract(lon*14./6.2831853)-.5;vec2 e=vec2(q*.44*cos(lat)*1.6,al-.90);float a=atan(e.y,e.x),l=length(e);g=smoothstep(.02,-.01,l-.085*(.55+.45*abs(cos(a*3.))))+line(al-.76,.010)+line(al-1.06,.010);}
        else {g=line(al-.78,.014)+smoothstep(.55,.9,sin(lon*28.)*.5+.5)*line(al-.98,.13);}
        g=clamp(g,0.,1.);c=mix(c,gold,g);float th=acos(clamp(s.z,-1.,1.));vec2 u=s.xy*(th/max(.001,length(s.xy)));u=vec2(u.x/2.618+.5,u.y/1.309+.5);float in_=step(abs(u.x-.5),.5)*step(abs(u.y-.5),.5);mark=texture2D(label,u,-1.).a*in_*show;
      #endif
        // what the glass sees: the room in front of it, dark needles and small lights behind it
        vec3 Q=vec3(R.x*vO.z-R.z*vO.x,R.y,R.z*vO.z+R.x*vO.x);float b=vK.z;vec3 a=textureCube(room,R,b).rgb,p=textureCube(pine,Q,b).rgb;a*=a*8.;p*=p*8.;float in2=smoothstep(.7,-1.,dot(R,vO));vec3 e=mix(a,p,in2)*mix(vec3(.25,.33,.5),vec3(1.),dim);
        float F=pow(max(0.,1.-nv),5.),ao=mix(.28,1.,smoothstep(-.95,.25,dot(N,vO)))*(.75+.25*smoothstep(1.,.55,N.y));
        vec3 d=vec3(.36,.37,.46)*(.7+.3*N.y)+vec3(.92,.78,.60)*soft(dot(N,normalize(vec3(-.30,.55,.75))))+vec3(1.9,.62,.18)*fire*soft(dot(N,normalize(vec3(.92,-.25,.05))))+vec3(.35,.70,1.4)*soft(dot(N,normalize(vec3(-.92,.15,-.30))));d*=mix(.3,1.,dim);
        d+=vec3(1.1,.50,.15)*min(.8,vB.x*.16)*smoothstep(-.4,1.,-dot(N,vO)*.6+.4);
        float body=mix(.42,1.,smoothstep(0.,.75,nv));vec3 col=c*d*ao*body*mix(1.,.62,coat)+c*sqrt(c)*e*1.25*coat*ao+e*(.045+.75*F)*(.25+.75*coat);
      #ifdef NAMED
        for(int i=0;i<4;i++){vec4 n=near_[i];vec3 l=vec3(n.x*turn.y+n.z*turn.x,n.y,n.z*turn.y-n.x*turn.x)-vP;float q=dot(l,l);l/=sqrt(q);col+=vec3(1.7,.80,.24)*n.w*(c*pow(max(0.,dot(N,l)*.6+.4),2.4)*.030/(q+.05)+3.*pow(max(0.,dot(R,l)),900.)*coat+.10*pow(max(0.,dot(R,l)),90.)*coat);}
        col=mix(col,ink*(min(d,vec3(1.15))*.72+.18)+e*.05,mark);
        float sw=dot(N,normalize(vec3(.8,.6,.35)))-glint;col+=vec3(1.,.93,.8)*exp(-sw*sw*70.)*.55*step(-1.,glint)*(1.-mark*.7);
      #endif
        gl_FragColor=vec4(col,edge);${END}}`});

  // ---------- ornaments: one a session ----------
  const QUIET=['#d69a62','#b9c6d2','#8f6aa8','#b5654a','#5f9a96','#7a3f5c'].map(T.lin),firstDay=s=>Math.min(...s.rows.map(q=>q.d));
  const orns=P.sessions.map((s,i)=>({s,i,d:firstDay(s),x:0,z:0,r:0,want:0,to:0,a:0,y:0,p:V(),n:0,top:.98,tx:0,tz:0,vx:0,vz:0,tw:0,glint:-9,drop:0,m:null,ii:-1}));
  const tintOf=o=>o.i<6?T.lin(T.color(P,o.s.k)):QUIET[(o.s.k*7+3)%QUIET.length];
  const share=s=>Math.max(s.t/P.tokens,free?0:s.c/P.cost),NAMED=few?4:mid?6:7,ranked=[...orns].sort((a,b)=>share(b.s)-share(a.s)),glassed=ranked.slice(0,few?4:mid?8:10),rest=ranked.slice(glassed.length);
  // Names without spaces are broken where a script allows it, very long ones end in dots.
  const tame=name=>{const cut=(s,n)=>{const l=[...s];return l.length>n?l.slice(0,n-1).join('')+'…':s};if(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(name)&&!/ /.test(name)){const l=[...cut(name,24)],n=Math.max(4,Math.ceil(l.length/Math.ceil(l.length/7)));return Array.from({length:Math.ceil(l.length/n)},(_,i)=>l.slice(i*n,i*n+n).join(''))}
    const w=name.split(' ').filter(Boolean).map(t=>t.length>18?cut(t,12):t),l=[];let n=0;for(const t of w){if(l.length&&(l.length>7||n+t.length>60)){l[l.length-1]+='…';break}l.push(t);n+=t.length+1}return l};
  const lines=(x,name,W,H,F)=>{const w=tame(name);let best=null;const go=(i,l)=>{if(i===w.length){x.font=`700 ${F}px "Instrument Sans",Arial`;const m=Math.max(...l.map(t=>x.measureText(t).width)),k=Math.min(W/m,H/((l.length+.95)*F*1.04));if(!best||k>best.k)best={k,l:[...l]};return}if(l.length){const o=l[l.length-1];l[l.length-1]=o+' '+w[i];go(i+1,l);l[l.length-1]=o}if(l.length<4){l.push(w[i]);go(i+1,l);l.pop()}};go(0,[]);return best};
  {const names=new Set();for(const o of glassed){const n=DATA.names[o.s.k];o.place=names.has(n)?99:names.size;names.add(n)}} // each name is written once; its twin says so in its tip
  const letter=o=>{const c=o.m.material.uniforms.label.value.image,x=c.getContext('2d'),w=c.width,h=c.height,F=w/9;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';
    const name=T.name(o.s.k),{k,l}=lines(x,name,w*.69,h*.86,F),whole=!ui||ui.until>=P.last;x.translate(w/2,h/2);x.scale(Math.min(k,1.5),Math.min(k,1.5));
    x.font=`700 ${F}px "Instrument Sans",Arial`;const y0=-(l.length-1+(whole?.95:0))/2*F*1.04;l.forEach((t,i)=>x.fillText(t,0,y0+i*F*1.04));if(whole){const s=amount(o.s);let f=F*.92;x.font=`500 ${f}px "Instrument Sans",Arial`;const m=x.measureText(s).width,lim=w*.66/Math.min(k,1.5);if(m>lim)f*=lim/m;x.font=`500 ${f}px "Instrument Sans",Arial`;x.fillText(s,0,y0+(l.length-.02)*F*1.04)}
    o.m.material.uniforms.label.value.needsUpdate=true};
  const ballG=new THREE.SphereGeometry(1,small?32:46,small?22:32);
  glassed.forEach((o,i)=>{const lin=tintOf(o),hex=o.i<6?T.color(P,o.s.k):null,dark=hex==='#f7f3e8'||hex==='#ffc533'||hex==='#f58fb0',cw=(i===0?2048:1024)/(small?2:1),c=document.createElement('canvas');c.width=cw;c.height=cw/2;const t=keep(new THREE.CanvasTexture(c));t.anisotropy=8;
    const matte=i%4===3,m=GLASS({tint:{value:lin},kind:{value:new THREE.Vector4(matte?.25:1,i%5,matte?2.6:0,0)},home:{value:V()},label:{value:t},ink:{value:T.lin(hex==='#f7f3e8'?'#7a1f22':hex==='#ffc533'?'#421a04':hex==='#f58fb0'?'#4a0a22':'#fff4dc')},gold:{value:T.lin(dark?hex==='#f7f3e8'?'#c2442f':'#fff3d6':'#ffd98a')},near_:{value:[0,1,2,3].map(()=>new THREE.Vector4())},show:{value:o.place<NAMED?1:0},glint:{value:-9}});
    // drawn after the lights' halos, which would otherwise cut through the glass
    m.transparent=true;o.m=new THREE.Mesh(ballG,m);o.m.renderOrder=4.5;o.m.frustumCulled=false;tree.add(o.m)});
  const mkSmall=(list,g,m)=>{if(!list.length)return null;const im=new THREE.InstancedMesh(g,m,list.length),c=new Float32Array(list.length*3),k=new Float32Array(list.length*4);im.frustumCulled=false;g.setAttribute('aC',new THREE.InstancedBufferAttribute(c,3));g.setAttribute('aK',new THREE.InstancedBufferAttribute(k,4));tree.add(im);return im};
  const plain=GLASS(),cards=GLASS(null,true),smalls=[];{const g=new THREE.PlaneGeometry(2,2),im=mkSmall(rest,g,cards);if(im){im.renderOrder=1;smalls.push(im);rest.forEach((o,i)=>{const c=tintOf(o);o.im=im;o.ii=i;g.attributes.aC.setXYZ(i,c.r,c.g,c.b)})}}
  // brass caps and wire loops, one mesh for all
  const capG=merge([[new THREE.CylinderGeometry(.34,.38,.42,8),'#fff',mat(0,.21,0)],[new THREE.TorusGeometry(.17,.05,3,8),'#fff',mat(0,.56,0)],[new THREE.CylinderGeometry(.03,.03,1.3,3,1,true),'#fff',mat(0,1.3,0)]]),caps=(()=>{const im=mkSmall(orns,capG,plain);const c=T.lin('#e8b04e');orns.forEach((o,i)=>capG.attributes.aC.setXYZ(i,c.r,c.g,c.b));return im})();

  // Where they hang. The biggest find their places first: facing the room, whole, apart from each other, large ones low. The rest fill the tree all round.
  const DIST=6.6,seen=(p,o)=>{const k=DIST/(DIST-p.z);o.x=p.x*k;o.y=(p.y-1.2)*k;o.k=k;return o};
  // Many sessions of about the same size would cover the whole tree, so then all of them shrink together.
  const fit=()=>{const top=sesTop(),sum=l=>l.reduce((a,o)=>a+(BIG*Math.cbrt(val(o.s)/top))**2,0);most=BIG*Math.min(1,Math.sqrt((few?.44:.62)/sum(glassed)),Math.sqrt((few?.6:1.9)/sum(orns)))};
  const hang=()=>{const hot=DAYS.filter(e=>e.g),a={},b={},dm=dayTop(),order=[...orns].sort((x,y)=>(y.m?1:0)-(x.m?1:0)||val(y.s)-val(x.s)),p=V();fit();const st=sesTop();for(const o of orns)o.to=radius(val(o.s),st,most,MIN);for(const q of DAYS)q.big=q.g?radius(val(q.g),dm,BULB,DARK):DARK;
    // With very many, each looks only at what hangs at its own height. They come largest first, so none reaches further than the one before it.
    const LV=.05,shelf=()=>Array.from({length:64},()=>[]),lay=(l,e,reach)=>{for(let k=Math.max(0,Math.floor((e.p.y-reach)/LV));k<=Math.min(63,Math.floor((e.p.y+reach)/LV));k++)l[k].push(e)};
    const tryAll=(list,done,tries_)=>{let sum=0;const crowd=list.length>400,levels=crowd&&shelf(),lamps=crowd&&shelf();if(crowd){const R0=list[0].to;for(const e of done)for(const l of levels)l.push(e);for(const e of hot)lay(lamps,e,R0+e.big*1.3)}
      list.forEach((o,n)=>{n=o.n;const R=o.to,big=!!o.m,face=big&&o.place<NAMED;let best=null;const tries=tries_;
      for(let q=0;q<tries;q++){
        const lo=LOW+(big?.34:.12)+R*(big?.75:1),hi=big?Math.max(lo+.1,TOP-.45-R*1.5):R>.2?Math.max(lo+.1,TOP-.2-R*2):TOP-.16,y=lo+(hi-lo)*(big?rnd():Math.pow(rnd(),1.55)),an=n===0?rr(-.55,.45):face?rr(-1.15,1.15):big?rr(-1.35,1.35):few?rr(-1.2,1.2):rr(-Math.PI,Math.PI);
        onTree(an,y,Math.min(.3,R*.74)+.015,p);seen(p,a);let v=5*Math.max(0,R-.27*Ry(y)-(big?.06:.02));
        if(big){const X=Math.abs(a.x)+R*a.k*.72,E=Rh((TOP-y)/HT)*1.06;v+=6*Math.max(0,X-E);v+=n===0?1.4*Math.abs(y-(few?1.16:1.02))+1.3*Math.abs(a.x+.24):.45*Math.max(0,y-1.2)*R/most+.12*Math.abs(an)}
        const lv=crowd?clamp(Math.floor(y/LV),0,63):0;for(const e of crowd?levels[lv]:done){const dx=p.x-e.p.x,dy=p.y-e.p.y,dz=p.z-e.p.z,d=Math.hypot(dx,dy,dz)-(R+e.to)*1.04-.012;if(d<0)v+=3-d*30;
          if(e.m){seen(e.p,b);const s=Math.hypot(a.x-b.x,a.y-b.y)-(R*a.k+e.to*b.k);if(big){if(s<.03)v+=4.+(.03-s)*(face||e.place<NAMED?60:20);else v+=.05/(.12+s)}else if(s<0&&p.z>0)v+=p.z>e.p.z?5:.5}}
        for(const e of crowd?lamps[lv]:hot){if(e.big<BULB*.3)continue;const f=e.big/BULB,d=Math.hypot(p.x-e.p.x,p.y-e.p.y,p.z-e.p.z)-R-e.big*1.3;if(d<0)v+=big?.5*f+4*f*Math.min(.12,-d):2.5;if(big&&e.p.z>0){seen(e.p,b);if(Math.hypot(a.x-b.x,a.y-b.y)<R*a.k+e.big*(few?1.5:.8))v+=(few?1.6:.55)*f}}
        if(!best||v<best.v)best={v,an,y};if(!big&&best.v<.01)break}
      o.a=best.an;o.y=best.y;onTree(o.a,o.y,Math.min(.3,R*.74)+.015,o.p);sum+=best.v;if(crowd)lay(levels,o,o.to*2.08+.012);else done.push(o)});return sum};
    order.forEach((o,n)=>{o.n=n});const first=order.filter(o=>o.m),others=order.filter(o=>!o.m);let best=null;for(let t=1;t<=(hot.length>300?9:24);t++){seed=t*7919;const v=tryAll(first,[],220);if(!best||v<best.v)best={v,l:first.map(o=>[o.a,o.y,o.p.clone()])}}first.forEach((o,i)=>{[o.a,o.y]=best.l[i];o.p.copy(best.l[i][2])});seed=77;tryAll(others,[...first],most<BIG&&others.length<150?240:36);
    for(const o of glassed){const u=o.m.material.uniforms,l=DAYS.filter(e=>e.g).map(e=>({e,d:e.p.distanceTo(o.p)-o.to})).sort((x,y)=>x.d-y.d).slice(0,4);u.home.value.copy(o.p);o.near=l.map(q=>q.e);u.near_.value.forEach((v,i)=>l[i]?v.set(l[i].e.p.x,l[i].e.p.y,l[i].e.p.z,0):v.set(0,9,0,0));letter(o)}
    for(const o of orns){const phase=.95*(1-(o.y-LOW)/HT)+.12*((o.i*37%11)/11);o.drop=phase;if(o.im){o.im.geometry.attributes.aK.setXYZW(o.ii,o.i%3?1:.3,0,o.i%3?.8:2.6,phase)}capG.attributes.aK.setXYZW(o.i,.9,0,3,phase)}
    for(const im of [...smalls,caps])im.geometry.attributes.aK.needsUpdate=true;
    shadeRaw.fill(0);for(const o of glassed)splat(shadeRaw,o.a,o.p.y,1,o.to*o.to*1.3,true)};

  // ---------- presents ----------
  const partOf=(d,n)=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth()-x.getUTCMonth()%n,1)/864e5},monthOf=d=>{const x=new Date(d*864e5);return Date.UTC(x.getUTCFullYear(),x.getUTCMonth(),1)/864e5},
    // More than eight months get a present a quarter, and more than ten quarters a present a year, so that they fit under the tree.
    months=new Set(P.days.map(d=>monthOf(d.k))).size,every=months<9?1:new Set(P.days.map(d=>partOf(d.k,3))).size<11?3:12,chunk=d=>few?d:Math.max(P.from,mid?T.monday(d):partOf(d,every)),papers=[['#d9b27c','#a5302d','plain'],['#f3e8d2','#2c6243','lines'],['#2c6243','#f0d79a','dots'],['#1d3f63','#f3e8d2','stars'],['#f3e8d2','#a5302d','check'],['#a5302d','#f0d79a','dots']];
  const giftName=(k,long)=>few?T.date(k,{weekday:long?'long':'short',...(long?{}:{month:undefined,day:undefined})}):mid?(()=>{let e=k;while(e<P.last&&chunk(e+1)===k)e++;return e===k?T.date(k):`${T.date(k)} to ${T.date(e,{month:monthOf(e)===monthOf(k)?undefined:'short'})}`})():((o,a,y)=>every===12?y:every===1?T.date(k,{...o,...(long?dated:{})}):!long&&dated.year?`Q${new Date(a*864e5).getUTCMonth()/3+1} ${y}`:`${T.date(a,o)} to ${T.date(a+63,o)}${dated.year?' '+y:''}`)({month:long?'long':'short',day:undefined},partOf(k,every),String(new Date(k*864e5).getUTCFullYear()));
  const groups=new Map();for(const d of P.days){const k=chunk(d.k),g=groups.get(k)||groups.set(k,{k,t:0,c:0,rows:[]}).get(k);g.t+=d.t;g.c+=d.c;g.rows.push(...d.rows)}
  const BH=.88,LID=.2,ribbon=[];
  const boxes=[...groups.values()].sort((a,b)=>a.k-b.k).map((g,i)=>{const [c,rc,pat]=papers[i%6],tex=canvas(256,256,(x,w,h)=>{x.fillStyle=c;x.fillRect(0,0,w,h);x.fillStyle=x.strokeStyle=rc;x.globalAlpha=pat==='plain'?0:.85;
      if(pat==='lines')for(let k=0;k<8;k++)x.fillRect(k*32+13,0,6,h);if(pat==='dots')for(let k=0;k<5;k++)for(let j=0;j<4;j++){x.beginPath();x.arc(k*51.2+25.6*(j%2)+12,j*64+32,8,0,TAU);x.fill()}if(pat==='check'){x.globalAlpha=.4;for(let k=0;k<4;k++){x.fillRect(k*64+16,0,24,h);x.fillRect(0,k*64+16,w,24)}}
      if(pat==='stars')for(let k=0;k<4;k++)for(let j=0;j<4;j++){x.save();x.translate(k*64+32*(j%2)+16,j*64+32);x.lineWidth=3;for(let q=0;q<3;q++){x.rotate(TAU/6);x.beginPath();x.moveTo(-11,0);x.lineTo(11,0);x.stroke()}x.restore()}},{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});
    tex.repeat.set(1.6,1.6);const grp=new THREE.Group(),paper=std({map:tex,roughness:.6}),rib=std({color:T.lin(rc),roughness:.34,side:THREE.DoubleSide}),W=1,D=1/(W*BH),bh=BH-LID;
    const base=new THREE.Mesh(rbox(W*.96,bh+.02,D*.96,.018).translate(0,bh/2+.01,0),paper),lid=new THREE.Group(),bow=[];
    for(const s of [-1,1]){const g=new THREE.PlaneGeometry(1,1,18,1),p=g.attributes.position;for(let k=0;k<=18;k++)for(let j=0;j<2;j++){const a=k/18*TAU;p.setXYZ(k+j*19,Math.sin(a/2)*.31*s,Math.sin(a)*.13+Math.sin(a/2)*.12+.02,(j-.5)*(.11+.07*Math.sin(k/18*Math.PI)))}g.computeVertexNormals();bow.push([g.clone(),rc,mat(0,LID,0,0,.5,0)],[g,rc,mat(0,LID,0,0,-.75,0,.86)]);
      const t=new THREE.PlaneGeometry(.11,.4,1,8),q=t.attributes.position;for(let k=0;k<q.count;k++){const u=.2-q.getY(k);q.setXYZ(k,q.getX(k)+s*u*.6,.05-u*u*.2+Math.sin(u*18)*.01+Math.max(0,u-.25)*.1,u*.95)}t.computeVertexNormals();bow.push([t,rc,mat(0,LID,.03)])}bow.push([new THREE.SphereGeometry(.06,12,8),rc,mat(0,LID+.05,0,0,0,0,[1,.8,1])]);
    base.add(new THREE.Mesh(merge([[rbox(.13,bh+.025,D*.96+.014,.008,1),rc,mat(0,bh/2+.01,0)],[rbox(W*.96+.014,bh+.025,.13,.008,1),rc,mat(0,bh/2+.01,0)]]),rib));
    lid.add(new THREE.Mesh(merge([[rbox(W,.03,D,.012,1),'#fff',mat(0,LID-.015,0)],[rbox(W,LID,.03,.012,1),'#fff',mat(0,LID/2,D/2-.015)],[rbox(W,LID,.03,.012,1),'#fff',mat(0,LID/2,-D/2+.015)],[rbox(.03,LID,D-.01,.012,1),'#fff',mat(W/2-.015,LID/2,0)],[rbox(.03,LID,D-.01,.012,1),'#fff',mat(-W/2+.015,LID/2,0)]]),paper),new THREE.Mesh(merge([[rbox(.13,.03,D+.014,.008,1),rc,mat(0,LID-.008,0)],[rbox(W+.014,.03,.13,.008,1),rc,mat(0,LID-.008,0)],[rbox(.13,LID+.006,.03,.008,1),rc,mat(0,LID/2,D/2-.006)],[rbox(.03,LID+.006,.13,.008,1),rc,mat(W/2-.006,LID/2,0)],[rbox(.03,LID+.006,.13,.008,1),rc,mat(-W/2+.006,LID/2,0)],...bow]),rib));
    lid.children.forEach(m=>{m.position.z=D/2});const inside=new THREE.Mesh(new THREE.PlaneGeometry(.88,.88*D).rotateX(-Math.PI/2),keep(new THREE.MeshBasicMaterial({color:new THREE.Color(1,.78,.36)})));inside.position.y=bh+.022;inside.visible=false;grp.add(base,lid,inside);scene.add(grp);
    // its gift tag
    const tc=document.createElement('canvas');tc.width=320;tc.height=180;const tt=keep(new THREE.CanvasTexture(tc));tt.encoding=THREE.sRGBEncoding;tt.anisotropy=8;const tag=new THREE.Mesh(new THREE.PlaneGeometry(1,1),keep(new THREE.MeshBasicMaterial({map:tt,transparent:true})));tag.renderOrder=2;scene.add(tag);
    return {g,i,grp,lid,inside,tag,tc,tt,D,s:0,want:0,to:0,x:0,z:0,open:0,hop:0,vh:0,ry:(i%2?1:-1)*(.09+.05*(i%3))}});
  let tagSize=1,gift=GIFT;
  const write=b=>{const x=b.tc.getContext('2d'),w=320,h=180;x.clearRect(0,0,w,h);const n=giftName(b.g.k),v=amount(totals(b.g));x.font='600 52px "Instrument Sans",Arial';const W=Math.min(312,Math.max(x.measureText(n).width,x.measureText(v).width*1.12)+52);b.tw=W/h;x.fillStyle='#fff8ea';x.beginPath();const l=(w-W)/2,q=14;x.moveTo(l+q,8);x.arcTo(l+W,8,l+W,h-8,q);x.arcTo(l+W,h-8,l,h-8,q);x.arcTo(l,h-8,l,8,q);x.arcTo(l,8,l+W,8,q);x.fill();
    x.fillStyle='#3a1a18';x.textAlign='center';x.textBaseline='middle';const m=x.measureText(n).width;x.save();x.translate(w/2,60);if(m>272)x.scale(272/m,272/m);x.fillText(n,0,0);x.restore();x.font='700 58px "Instrument Sans",Arial';x.fillText(v,w/2,124);b.tt.needsUpdate=true};
  const layGifts=()=>{const top=Math.max(...boxes.map(b=>val(b.g)));const gap=.05,wide=g=>boxes.map(b=>Math.max(few?boxes.length>6?.34:.4:mid?.36:.26,b.to=radius(val(b.g),top,g,.05))+gap);gift=GIFT;while(gift>.26&&wide(gift).reduce((a,b)=>a+b,0)>2.95)gift*=.97;const w=wide(gift),all=w.reduce((a,b)=>a+b,0)-gap;let x=-all/2+.02;boxes.forEach((b,i)=>{b.x=x+(w[i]-gap)/2;x+=w[i];b.z=1.26-.10*b.x*b.x+(.25-b.to*.5)*.5})};

  // ---------- star, dust in the light, and a puff of glitter ----------
  const star=new THREE.Group();{const p=[],q=[],c=V(0,0,.05);for(const s of [1,-1])for(let i=0;i<10;i++){const f=k=>{const a=k/10*TAU,R=k%2?.066:.158;return V(Math.sin(a)*R,Math.cos(a)*R,0)},a=f(i),b=f(i+1),z=c.clone().multiplyScalar(s),n=V().crossVectors(a.clone().sub(z),b.clone().sub(z)).normalize();if(n.z*s<0)n.negate();for(const v of [z,a,b]){p.push(v.x,v.y,v.z);q.push(n.x,n.y,n.z)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));
    const m=shader({side:THREE.DoubleSide,uniforms:{dim:run},vertexShader:'varying vec3 n;void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 n;uniform float dim;void main(){float d=dot(normalize(n),normalize(vec3(-.55,.6,.6)));gl_FragColor=vec4(mix(vec3(.16,.08,.03),mix(vec3(.85,.34,.05),vec3(1.9,1.25,.42),smoothstep(-.1,.95,d)),smoothstep(0.,.08,dim)),1.);${END}}`});
    const h=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{dim:run,t:time},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;uniform float dim,t;void main(){float d=length(u),a=.38*pow(max(0.,1.-d),2.6);a+=.5*pow(max(0.,1.-abs(u.x)*.95),6.)*pow(max(0.,1.-abs(u.y)*14.),2.)+.5*pow(max(0.,1.-abs(u.y)*.95),6.)*pow(max(0.,1.-abs(u.x)*14.),2.);gl_FragColor=vec4(vec3(1.6,.85,.28)*a*smoothstep(0.,.1,dim)*(1.+.12*sin(t*.9)),1.);${END}}`}));h.position.z=.08;h.renderOrder=5;
    star.add(new THREE.Mesh(g,m),h);star.position.set(0,TOP+.1,.04);scene.add(star)}
  const dots=(n,make,o)=>{const p=new Float32Array(n*3),s=new Float32Array(n*4);for(let i=0;i<n;i++)make(i,p,s);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('aS',new THREE.BufferAttribute(s,4));const q=new THREE.Points(g,shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,...o}));q.frustumCulled=false;q.renderOrder=6;scene.add(q);return q};
  const px={value:600},SOFT=`varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.5,1.,.5)*k*smoothstep(1.,.1,d),1.);${END}}`;
  dots(small?36:70,(i,p,s)=>{p[i*3]=rr(-2.6,2.2);p[i*3+1]=rr(.1,3);p[i*3+2]=rr(-.9,2.2);for(let j=0;j<4;j++)s[i*4+j]=rnd()},{uniforms:{t:time,px,dim},vertexShader:'attribute vec4 aS;uniform float t,px,dim;varying float k;void main(){vec3 p=position;p.y=mod(p.y+t*(.008+.02*aS.x),3.);p.x+=.14*sin(t*.16+aS.y*20.);p.z+=.1*sin(t*.13+aS.z*20.);vec4 q=modelViewMatrix*vec4(p,1.);k=dim*(.12+.32*aS.w*aS.w)*(.6+.4*sin(t*.6+aS.x*30.))*exp(-p.x*p.x*.25);gl_PointSize=px*(.006+.010*aS.w)/-q.z;gl_Position=projectionMatrix*q;}',fragmentShader:SOFT});
  const puff={value:9},puffAt={value:V()},puffs=dots(70,(i,p,s)=>{const a=rnd()*TAU,u=rr(-.2,1);p[i*3]=Math.cos(a);p[i*3+1]=u;p[i*3+2]=Math.sin(a);for(let j=0;j<4;j++)s[i*4+j]=rnd()},{uniforms:{t:puff,o:puffAt,px,R:{value:.2}},vertexShader:'attribute vec4 aS;uniform float t,px,R;uniform vec3 o;varying float k;void main(){float e=t/(.8+aS.x*.7);vec3 p=o+normalize(position)*R*(.95+(1.-exp(-t*3.))*(.25+.9*aS.y));p.y-=.22*t*t;p.x+=.03*sin(t*5.+aS.z*20.);vec4 q=modelViewMatrix*vec4(p,1.);k=2.2*max(0.,1.-e)*(.5+.5*sin(t*22.+aS.w*40.));gl_PointSize=px*(.010+.014*aS.w)/-q.z;gl_Position=projectionMatrix*q;}',fragmentShader:SOFT});puffs.visible=false;
  const sparkle=(p,R)=>{if(T.reduced)return;puff.value=0;puffAt.value.copy(p);puffs.material.uniforms.R.value=R;puffs.visible=true};

  // ---------- what everything measures on the day the slider stands on ----------
  let until=P.last,Q=P,busy=true,lit=null;
  const some=(g,m)=>until>=P.last?g[m]:g.rows.reduce((a,x)=>x.d<=until?a+x[m]:a,0),totals=g=>({t:some(g,'t'),c:some(g,'c')});
  const aim=()=>{const m=paid()?'c':'t',st=sesTop(),dt=dayTop(),gt=Math.max(...boxes.map(b=>val(b.g)));
    for(const o of orns){const v=some(o.s,m);o.want=v||some(o.s,'t')?radius(v,st,most,MIN):0}for(const b of DAYS){const lit=b.g&&b.d<=until,v=lit?val(b.g):0;b.want=lit?radius(v,dt,BULB,DARK*1.15):DARK;b.on=lit?.12+.88*Math.pow(v/dt,.5):0}for(const b of boxes){const v=some(b.g,m),on=v||some(b.g,'t'),a=amount(totals(b.g));b.want=on?radius(v,gt,gift,.05):0;if(b.old!==a){b.old=a;if(on)write(b)}}busy=true};
  const light=()=>{ // add the days that came on; start again only when going back or changing the measure
    if(!lit||lit.by!==by||lit.d>until){lumRaw.fill(0);lit={by,d:P.from-1}}for(const b of DAYS)if(b.on&&b.d>lit.d&&b.d<=until)splat(lumRaw,b.a,b.y,b.on*(few?1.15:mid?1.25:1.05)*dense,few?.026:mid?.02:.010);lit.d=until;lumPack();for(const o of glassed)o.near.forEach((e,i)=>{o.m.material.uniforms.near_.value[i].w=e.on*Math.min(few?.2:1,e.big/.05)})};
  const show=(d,q)=>{const was=until>=P.last;until=d;Q=q;aim();light();if(was!==until>=P.last)for(const o of glassed)letter(o)};
  const change=k=>{by=k;T.close();hang();layGifts();aim();light()};

  // ---------- writing sizes and swings to the scene ----------
  const M=new THREE.Matrix4(),QQ=new THREE.Quaternion(),EE=new THREE.Euler(),A1=V(),A2=V(),UP=V(0,1,0),QI=new THREE.Quaternion(),TW_=new THREE.Quaternion();
  const born=o=>clamp((arr.value-.75-o.drop)/.55,0,1);
  const hangOne=o=>{ // hangs from its hook: swing about the point above it
    const R=Math.max(1e-4,o.r),arm=R*1.2+.03;QI.setFromEuler(EE.set(o.tx,0,o.tz));A1.copy(o.p);if(o.m&&arr.value<9){const k=born(o)-1;A1.y+=.45*k*k;}
    A2.set(0,-arm,0).applyQuaternion(QI);A1.y+=arm;const hx=A1.x,hy=A1.y,hz=A1.z;A1.add(A2);
    if(o.m){const s=R*(arr.value<9?Math.max(1e-3,back(born(o))):1);o.m.position.copy(A1);o.m.scale.setScalar(s);TW_.setFromAxisAngle(UP,o.tw-spin.r);o.m.quaternion.copy(QI).multiply(TW_);o.m.visible=o.r>.001}
    else{M.compose(A1,QI,A2.set(R,R,R));o.im.setMatrixAt(o.ii,M);o.im.dirty=true}
    const k=o.r>.001?clamp(o.r*.26,.007,.055):1e-5,j=o.m&&arr.value<9?Math.max(1e-3,born(o)):1;A2.set(0,-arm+R*.985*j,0).applyQuaternion(QI);M.compose(A1.set(hx+A2.x,hy+A2.y,hz+A2.z),QI,A2.set(k*j,k*j,k*j));caps.setMatrixAt(o.i,M);caps.dirty=true};
  const placeGift=b=>{const t=clamp((arr.value-.55-b.i*.13)/.6,0,1),f=b.s,bo=t<1?back(t):1,q=b.hop,y=(t<1?(1-t)*(1-t)*.9:0)+Math.max(0,q)*.12;b.grp.visible=f>.004&&t>0;b.grp.scale.set(f*(1-q*.12),Math.max(.001,f*bo*(1+q*.16)),f*(1-q*.12));b.grp.position.set(b.x,y,b.z);b.grp.rotation.y=b.ry;b.lid.rotation.x=-b.open*.62;b.lid.position.set(0,BH-LID+.012,-b.D/2);b.inside.visible=b.open>.02;
    shade[b.i]?.set(b.x,b.z,b.grp.visible?f*t:0,b.ry);const th=.115*tagSize;b.tag.visible=b.grp.visible&&t>.6;b.tag.scale.set(th*320/180,th,1);const tiny=b.s<.2;b.tag.position.set(b.x+(tiny?0:b.s*(.10-.1*tagSize)),tiny?b.s*1.12+th*.55+y:Math.max(th*.52,b.s*bo*.40+y),b.z+(tiny?-.02:b.s*.62+.03));b.tag.rotation.set(-.08,0,-.05+.03*(b.i%3)+b.hop*.25)};
  const settle=dt=>{const k=T.reduced||arr.value<9||snap?1:1-Math.exp(-dt*(ui.playing?9:5));let still=true;const go=(o,n,w)=>{o[n]=mix(o[n],w,k);if(Math.abs(o[n]-w)>Math.max(2e-5,w*.004))still=false;else o[n]=w};
    for(const b of DAYS){go(b,'r',b.want);const R=b.r;QQ.setFromEuler(EE.set(-.45,b.a,0,'YXZ'));M.compose(b.p,QQ,A1.set(R,R,R));bulbs.setMatrixAt(b.i,M);const s=b.on?R*(few?5.6:mid?6:4.4)+.05*dense:1e-5;M.makeScale(s,s,s).setPosition(b.p);halos.setMatrixAt(b.i,M);aB.setXYZ(b.i,b.on,b.i*2.4,hOf(b.i))}bulbs.instanceMatrix.needsUpdate=halos.instanceMatrix.needsUpdate=aB.needsUpdate=true;
    for(const o of orns){go(o,'r',o.want);hangOne(o)}for(const b of boxes){go(b,'s',b.want);placeGift(b)}if(still)busy=false};

  // ---------- choosing ----------
  let sel=null,over=null,room=null,restSpin=0;const spin={r:0,v:0,pitch:.05,tp:.05,lean:0,tl:0,from:0,to:0};
  const look={x:0,y:1.3,z:0,d:7,ox:0,oy:0},goal={...look},from={...look};let fly=1,arc=0;
  const start=()=>{Object.assign(from,look);spin.from=spin.r;spin.v=0;fly=T.reduced?1:0};
  // how far the tree must turn to show one thing with nothing larger hanging in front of it
  const facing=t=>{const D=Math.max(.7,(t.on===undefined?Math.max(t.r*1.55,.095):Math.max(t.r*4.2,.26))*9),sy=Math.sin(spin.tp),cy=Math.cos(spin.tp);let best=-.12,low=1e9;
    for(const f of [-.12,.18,-.4,.45,-.65,.7,-.9,.95,-1.15,1.2]){const c=Math.cos(f-t.a),s=Math.sin(f-t.a),x=t.p.x*c+t.p.z*s,z=t.p.z*c-t.p.x*s;let v=0;
      for(const e of orns){if(e===t||e.r<.002)continue;const ex=e.p.x*c+e.p.z*s-x,ey=e.p.y-t.p.y,ez=e.p.z*c-e.p.x*s-z,w=ey*sy+ez*cy;if(w<-e.r||w>D)continue;const m=e.r+t.r*(1-Math.max(0,w)/D)*.9-Math.hypot(ex,ey-w*sy,ez-w*cy);if(m>0)v+=m/t.r}
      if(v<low-.05){low=v;best=f}if(!low)break}return best};
  const choose=s=>{if(s&&!sel)restSpin=spin.r;sel=s;room=null;tip.hidden=true;el.classList.toggle('picked',!!s);start();const a=s?.o?s.o.a:s?.b?s.b.a:null;spin.to=spin.r+wrap((a===null?restSpin:facing(s.o||s.b)-a)-spin.r);arc=s?(spin.to>spin.r?1:-1):0};
  const list=()=>orns.filter(o=>o.d<=until).sort((a,b)=>some(b.s,paid()?'c':'t')-some(a.s,paid()?'c':'t'));
  const span=g=>{const d=[...new Set(g.rows.filter(x=>x.d<=until).map(x=>x.d))].sort((a,b)=>a-b);return d.length===1?`1 day, ${T.date(d[0],dated)}`:`${d.length} days, ${T.date(d[0],yearOf(d[0])===yearOf(d[d.length-1])?{}:dated)} to ${T.date(d[d.length-1],dated)}`};
  const close=()=>choose(null),stop=()=>ui.run(false);
  const card=(title,g,items,l,i,open)=>{const s=totals(g);T.card({title,sub:`${T.tok(s.t)} tokens, ${T.usd(s.c)} at API prices`,items,prev:i>0?()=>open(l[i-1]):null,next:i<l.length-1?()=>open(l[i+1]):null,close})};
  const visit=o=>{if(!o||o.d>until)return;stop();const l=list();card(T.full(o.s.k),o.s,o.s.rows.filter(x=>x.d<=until).map(x=>[T.date(x.d,{weekday:'short',...dated}),x.t,x.c]),l,l.indexOf(o),visit);choose({o});nudge(o,1.1);world(o.p,A1);sparkle(A1,o.r)};
  const meet=b=>{if(!b?.g||b.d>until)return;stop();const l=DAYS.filter(q=>q.g&&q.d<=until);card(T.date(b.d,{weekday:'long',...dated}),b.g,T.sessionItems(b.g),l,l.indexOf(b),meet);choose({b});world(b.p,A1);sparkle(A1,b.r)};
  const unwrap=b=>{if(!b||b.want<=0)return;stop();const l=boxes.filter(q=>q.want>0);card(giftName(b.g.k,true),b.g,T.sessionItems({rows:b.g.rows.filter(x=>x.d<=until)}),l,l.indexOf(b),unwrap);choose({g:b});sparkle(A1.set(b.x,b.s*.8,b.z),b.s*.35)};
  const nudge=(o,k=1)=>{if(T.reduced)return;const f=.55*k/Math.pow(1+o.r*9,.5);o.vz+=(o.a>0?1:-1)*f*3.4;o.vx+=f*1.6;o.glint=-1.1;moving.add(o)};

  // ---------- pointer ----------
  const v3=V(),w3=V(),at_={},moving=new Set();
  const project=(v,o)=>{v3.copy(v).project(cam);o.x=(v3.x*.5+.5)*el.clientWidth;o.y=(.5-v3.y*.5)*el.clientHeight;return o};
  const world=(p,o=w3)=>{const c=Math.cos(spin.r),s=Math.sin(spin.r);return o.set(p.x*c+p.z*s,p.y,p.z*c-p.x*s)};
  const scaleAt=p=>el.clientHeight/(2*Math.tan(cam.fov*Math.PI/360)*Math.max(.3,cam.position.distanceTo(p)));   // pixels per unit there
  const hit=e=>{const q=C.getBoundingClientRect(),x=e.clientX-q.left,y=e.clientY-q.top,slack=e.pointerType==='touch'?16:7,a={};let best=null,near=slack,front=-9;
    for(const b of [...boxes].sort((p,q)=>q.z-p.z)){if(b.s<.02)continue;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const i of [-.5,.5])for(const j of [0,BH+.1])for(const k of [-.5,.5]){project(w3.set(b.x+i*b.s,j*b.s,b.z+k*b.D*b.s),a);x0=Math.min(x0,a.x);x1=Math.max(x1,a.x);y0=Math.min(y0,a.y);y1=Math.max(y1,a.y)}if(x>x0&&x<x1&&y>y0&&y<y1)return {g:b}}
    for(const o of orns){if(o.r<.002)continue;const p=world(o.p),z=p.z;if(z<-.1)continue;const R=o.r*scaleAt(p);project(p,a);const d=Math.hypot(a.x-x,a.y-y)-R;if(d<0){if(z>front){front=z;best={o};near=0}}else if(front<-8&&d<near){near=d;best={o}}}
    if(front>-8&&best.o.r>.04)return best;let bd=front>-8?0:near;
    for(const b of DAYS){const p=world(b.p);if(p.z<-.05)continue;const R=b.r*scaleAt(p)+2;project(p,a);const d=Math.hypot(a.x-x,a.y-y)-R;if(d<bd){bd=d;best={b}}}
    if(!best){project(cat.m.position,a);const s=scaleAt(cat.m.position)*cat.m.scale.x;if(Math.abs(x-a.x)<s*.24&&y<a.y+s*.05&&y>a.y-s*.55)best={cat:true}}
    return best};
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const hint=e=>{if(e.target!==C||ui.playing&&e.pointerType==='touch')return;const h=hit(e),k=h&&(h.o||h.b||h.g||'cat'),was=over&&(over.o||over.b||over.g||'cat');cat.want=h?.cat?1:0;if(k!==was){if(h?.o)nudge(h.o);if(h?.g&&!T.reduced)h.g.vh=5.2;over=h;if(h?.cat)cat.flick=0;C.style.cursor=h&&!h.cat?'pointer':'grab';tip.hidden=!h||!!h.cat;
      if(!tip.hidden){tip.replaceChildren();const g=h.o?.s||h.b?.g||h.g?.g,s=g&&totals(g),name=h.o?T.full(h.o.s.k):h.b?T.date(h.b.d,{weekday:'long',...dated}):giftName(h.g.g.k,true);T.el('b','',name,tip);tip.append(T.el('br'),h.b&&(!g||h.b.d>until)?h.b.d>until?'Not yet':'Not used, so its light is off':`${T.tok(s.t)}, ${T.usd(s.c)}`);if(h.o)tip.append(T.el('br'),span(h.o.s));if(h.o?most*Math.cbrt(val(h.o.s)/sesTop())<MIN:h.b&&g&&h.b.d<=until&&BULB*Math.cbrt(val(g)/dayTop())<DARK*1.15)tip.append(T.el('br'),'So small it is drawn a little larger')}}
    // beside the thing itself, so its name and face stay in view
    if(!tip.hidden){const g=h.g,p=g?w3.set(g.x,g.s*.55,g.z):world((h.o||h.b).p),R=(g?g.s*.62:(h.o||h.b).r)*scaleAt(p),W=tip.offsetWidth,H=tip.offsetHeight,w=el.clientWidth;project(p,at_);let x=at_.x+R+14,y=at_.y-H/2;if(x+W>w-8)x=at_.x-R-14-W;if(x<8){x=clamp(at_.x-W/2,8,w-W-8);y=at_.y-R-H-12}
      tip.style.transform=`translate(${x.toFixed(1)}px,${clamp(y,w<760?104:66,el.clientHeight-H-8).toFixed(1)}px)`}};
  let drag=null,touched=false,zoom=1;const pts=new Map(),skip=()=>{if(arr.value<9)arr.value=8.99};
  C.addEventListener('pointerdown',e=>{skip();pts.set(e.pointerId,e);try{C.setPointerCapture(e.pointerId)}catch{}drag={x:e.clientX,y:e.clientY,lx:e.clientX,p:spin.tp,moved:0,zoom,span:0};spin.v=0});
  C.addEventListener('pointermove',e=>{if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,e);
      if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);drag.span=drag.span||s;zoom=clamp(drag.zoom*drag.span/s,.4,1.15);drag.moved=99;return}
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));const mx=e.clientX-drag.lx;drag.lx=e.clientX;if(drag.moved<5)return;touched=true;fly=1;spin.r+=mx*.0062;drag.v=mx*.0062;drag.age=0;spin.tp=clamp(drag.p+dy*.0016,.0,.34);tip.hidden=true;return}
    if(e.pointerType!=='touch')spin.tl=T.reduced?0:(e.clientX/el.clientWidth-.5)*.07;hint(e)});
  const up=e=>{pts.delete(e.pointerId);if(drag&&drag.moved<6&&e.type==='pointerup'){const h=hit(e);if(h?.o)visit(h.o);else if(h?.g)unwrap(h.g);else if(h?.b?.g&&h.b.d<=until)meet(h.b);else T.close();if(e.pointerType==='touch'){tip.hidden=true;over=null;if(h?.cat){cat.want=1;cat.flick=0;cat.rest=1.6}}}else if(drag&&drag.moved<99&&drag.age<.12&&!T.reduced)spin.v=clamp(drag.v*60,-7,7);if(!pts.size)drag=null};
  C.addEventListener('pointerup',up);C.addEventListener('pointercancel',up);C.addEventListener('pointerleave',()=>{tip.hidden=true;over=null;cat.want=0});
  C.addEventListener('wheel',e=>{e.preventDefault();skip();zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.4,1.15)},{passive:false});

  // ---------- camera: the rest view fills the page, a visit comes close beside the card ----------
  const fitPts=[],put=(x,y,z)=>fitPts.push([x,y,z]);
  const measure=()=>{const w=el.clientWidth,h=el.clientHeight,cd=document.getElementById('card'),c=sel&&!cd.hidden?cd.getBoundingClientRect():null,phone=w<=760,hb=ui.head.getBoundingClientRect(),tt=ui.tools.getBoundingClientRect();
    if(c)room=phone||w<1000?{l:16,r:w-16,t:hb.bottom+14,b:c.top-14}:{l:Math.min(w*.30,430),r:c.left-24,t:84,b:h-84};
    else if(w>=1000)room={l:0,r:w,cx:w*(w/h>1.35?.605:.58),t:16,b:slid?tt.top-4:h-12};else room=w<560?{l:4,r:w-4,cx:w*.5,t:hb.bottom+6,b:tt.top-8}:{l:8,r:w-8,cx:w*.62,t:116,b:tt.top-6};
    if(room.b-room.t<130)room.t=Math.max(96,room.b-130)};
  const points=()=>{fitPts.length=0;
    if(sel?.o||sel?.b){const o=sel.o||sel.b,q=world(o.p),k=sel.o?Math.max(o.r*1.55,.095):Math.max(o.r*4.2,.26);for(const a of [-1,1])for(const b of [-1,1])put(q.x+a*k,q.y+b*k,q.z);return}
    if(sel?.g){const b=sel.g,k=Math.max(.24,b.s*.85);for(const a of [-1,1]){put(b.x+a*k,-.04,b.z+b.s*.5);put(b.x+a*k,b.s*1.3+.1,b.z)}return}
    put(0,TOP+.26,0);put(-RT-.05,.5,0);put(RT+.05,.5,0);const f=boxes.reduce((a,b)=>Math.max(a,b.z+b.to*.55),1);put(0,-.02,f);const g=boxes[0],l=boxes[boxes.length-1],th=.115*tagSize;put(Math.min(-.9,g.x-Math.max(g.to*.6,th*.9)),0,g.z);put(Math.max(.9,l.x+l.to*.62),0,l.z)};
  const solve=()=>{const w=el.clientWidth,h=el.clientHeight;let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9];for(const q of fitPts)for(let i=0;i<3;i++){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}goal.x=(a[0]+b[0])/2;goal.y=(a[1]+b[1])/2;goal.z=(a[2]+b[2])/2;let d=goal.d||7,u0,u1,v0,v1;const c=Math.cos(spin.pitch),s=Math.sin(spin.pitch),f=h/2/Math.tan(cam.fov*Math.PI/360),cx=room.cx??(room.l+room.r)/2;
    const half=2*Math.min(cx-room.l,room.r-cx);for(let n=0;n<7;n++){u0=v0=1e9;u1=v1=-1e9;for(const q of fitPts){const X=q[0]-goal.x,Y=q[1]-goal.y,Z=q[2]-goal.z,v=Y*c-Z*s,dep=Math.max(.5,d-(Y*s+Z*c)),i=X/dep*f,j=v/dep*f;u0=Math.min(u0,i);u1=Math.max(u1,i);v0=Math.min(v0,j);v1=Math.max(v1,j)}d*=Math.max((u1-u0)/half,(v1-v0)/(room.b-room.t));d=clamp(d,.7,24)}
    goal.d=d;goal.ox=(u0+u1)/2-(cx-w/2);goal.oy=-(v0+v1)/2-((room.t+room.b)/2-h/2)};
  const place=dt=>{let k=1;if(fly<1){fly=Math.min(1,fly+dt/.95);k=fly<.5?4*fly*fly*fly:1-Math.pow(-2*fly+2,3)/2}for(const n in look)look[n]=mix(from[n],goal[n],k);if(fly>=1)Object.assign(from,goal);
    const w=el.clientWidth,h=el.clientHeight,bend=Math.sin(Math.PI*k),yaw=spin.lean+arc*bend*.16,pit=spin.pitch+bend*.05,c=Math.cos(pit),D=look.d*shownZoom;cam.position.set(look.x+Math.sin(yaw)*c*D,Math.max(.1,look.y+Math.sin(pit)*D),look.z+Math.cos(yaw)*c*D);cam.lookAt(look.x,look.y,look.z);cam.near=.1;cam.far=40;cam.setViewOffset(w,h,look.ox,look.oy,w,h);cam.updateMatrixWorld();if(fly<1)spin.r=mix(spin.from,spin.to,k)};
  let slid=false,time_=null,nameMax=NAMED,shownZoom=1,snap=true,flareOn=0;

  ui=T.calm(el,P,{say:u=>`A light for every day, an ornament for every session. ${u==='cost'&&free?'All of it was free, so bigger':'Bigger'} ${u==='cost'&&!free?'cost more':'means more tokens'}.`,change,show,day(){const s=T.stats(P);meet(DAYS[(paid()?s.bigDayCost:s.bigDay).k-P.from])},session(){visit([...orns].sort((a,b)=>val(b.s)-val(a.s))[0])}});
  time_=ui.tools.querySelector('.time');hang();layGifts();aim();light();if(!quick){arr.value=0;run.value=0;dim.value=0}

  return {size(w,h){S.size(w,h);room=null;px.value=h*r.getPixelRatio()*2.2;const n=w<560?Math.min(4,NAMED):NAMED;nameMax=n;busy=true},
    key(e,down){if(!down)return;skip();const s={ArrowLeft:-1,ArrowRight:1}[e.key];
      if(s){e.preventDefault();const [l,k,f]=sel?.b?[DAYS.filter(b=>b.g&&b.d<=until),sel.b,meet]:sel?.g?[boxes.filter(b=>b.want>0),sel.g,unwrap]:[list(),sel?.o,visit],i=k?l.indexOf(k)+s:s>0?0:l.length-1;f(l[clamp(i,0,l.length-1)])}
      else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();touched=true;if(T.reduced)spin.r+=e.key==='ArrowUp'?.35:-.35;else{fly=1;spin.v+=e.key==='ArrowUp'?1.1:-1.1}}
      else ui.key(e)},
    frame(dt){
      if(!T.reduced)time.value+=dt;ui.frame(dt);
      // the arrival: the star, then the lights run down the string, then ornaments and presents drop in
      if(arr.value<9){arr.value+=dt;if(arr.value>2.75)arr.value=9;const t=arr.value;run.value=t>=9?2:Math.max(0,(t-.12)/1.15);dim.value=step(.1,1.5,t);busy=true;if(t>=9)for(const o of glassed)o.done=1;else for(const o of glassed)if(!o.done&&born(o)>.55){o.done=1;o.vz+=(o.a>0?-1:1)*1.1/Math.pow(1+o.r*9,.5);moving.add(o)}}else if(run.value<2){run.value=2;dim.value=1}
      if(drag)drag.age=(drag.age||0)+dt;else if(spin.v){spin.r+=spin.v*dt;spin.v*=Math.exp(-dt*2.1);if(Math.abs(spin.v)<.004)spin.v=0}
      else if(!T.reduced&&!touched&&!sel&&fly>=1&&arr.value>=9)spin.r+=Math.cos(time.value*.16)*.0062*dt*2;
      const k=T.reduced||snap?1:1-Math.exp(-dt*4);spin.pitch=mix(spin.pitch,spin.tp,k);spin.lean=mix(spin.lean,spin.tl,k*.5);shownZoom=mix(shownZoom,zoom,k);
      if(slid!==!time_.hidden){slid=!slid;if(!sel){room=null;start();spin.to=spin.r;arc=0}}const fresh=!room;if(!room)measure();points();solve();if(fresh&&!sel){ // letters and tags must stay readable, whatever the window
        const w=el.clientWidth,u=el.clientHeight/2/Math.tan(cam.fov*Math.PI/360)/goal.d;tagSize=clamp((w<560?boxes.length>5?50:62:w<1000?66:78)/(.115*1.78*u*1.2),1,2);for(const o of glassed)o.m.material.uniforms.show.value=o.place<nameMax&&o.to*u>(w<1000?33:39)?1:0;busy=true}
      place(snap?9:dt);tree.rotation.y=spin.r;turn.value.set(Math.sin(spin.r),Math.cos(spin.r));
      const f=T.reduced?1:.95+.07*Math.sin(time.value*5.3)*Math.sin(time.value*2.1)+.05*Math.sin(time.value*9.7);fire.value=f;hearth.intensity=3*f*dim.value;glowL.intensity=1.2*dim.value;lamp.intensity=mix(.2,1.15,dim.value);
      if(busy||snap)settle(dt);snap=false;
      // swings: every ornament is a small pendulum, only the ones in motion are worked out
      for(const o of moving){const w=26/(1+o.r*3.2);o.vx+=(-w*o.tx-1.5*o.vx)*dt;o.vz+=(-w*o.tz-1.5*o.vz)*dt;o.tx+=o.vx*dt;o.tz+=o.vz*dt;if(o.glint>-9){o.glint+=dt*2.6;if(o.glint>1.4)o.glint=-9}if(o.glint===-9&&Math.abs(o.vx)+Math.abs(o.vz)+Math.abs(o.tx)*3+Math.abs(o.tz)*3<.004){o.tx=o.tz=o.vx=o.vz=0;moving.delete(o)}if(!o.m)hangOne(o)}
      for(const o of glassed){const face=wrap(o.a+spin.r),aim_=Math.abs(face)<1.9?Math.atan2(cam.position.x-world(o.p).x,cam.position.z-w3.z):face,s=T.reduced?0:Math.sin(time.value*.55+o.i*2.1)*.035;o.tw+=wrap(aim_+s-o.tw)*k;const u=o.m.material.uniforms;u.glint.value=o.glint;hangOne(o)}
      for(const im of smalls)if(im.dirty){im.dirty=false;im.instanceMatrix.needsUpdate=true}if(caps.dirty){caps.dirty=false;caps.instanceMatrix.needsUpdate=true}
      for(const b of boxes){const w=sel?.g===b?1:0;if(b.open!==w||b.hop||b.vh){b.open=T.reduced?w:Math.abs(b.open-w)<.003?w:mix(b.open,w,1-Math.exp(-dt*7));b.vh+=(-190*b.hop-9*b.vh)*dt;b.hop+=b.vh*dt;if(Math.abs(b.hop)+Math.abs(b.vh)*.02<.002)b.hop=b.vh=0;placeGift(b)}}
      const fb=over?.b?.on?over.b:sel?.b;flareOn=mix(flareOn,fb?1:0,T.reduced?1:1-Math.exp(-dt*14));if(fb)flare.value.set(fb.p.x,fb.p.y,fb.p.z,0);flare.value.w=flareOn*(sel?.b?.35+.5*(fb?.on||.5):1.2+2.4*(fb?.on||.5));hush.value=mix(hush.value,sel?.b?.22:sel?.o?.7:1,T.reduced?1:1-Math.exp(-dt*3.5));
      for(const m of slices)m.visible=Math.cos(m.userData.a+spin.r)>-.27;
      cat.look.value=mix(cat.look.value,cat.want,T.reduced?1:1-Math.exp(-dt*9));if(cat.rest){cat.rest-=dt;if(cat.rest<=0){cat.rest=0;cat.want=0}}cat.flick+=dt;if(cat.flick>7)cat.flick=0;cat.ear.value=T.reduced?0:cat.flick<.5?Math.sin(cat.flick*TAU*4)*(1-cat.flick*2):0;
      if(puff.value<2)puff.value+=dt;else puffs.visible=false;
      r.render(scene,cam)},
    probe:()=>({by,until,days:DAYS.map(b=>({d:b.d,r:b.r,want:b.want,on:b.on,y:b.y,a:b.a})),orns:orns.map(o=>({s:o.s.k,r:o.r,want:o.want,p:o.p.toArray(),y:o.y,d:o.d,tx:o.tx,tz:o.tz,named:o.place<NAMED})),gifts:boxes.map(b=>({k:b.g.k,s:b.s,want:b.want,x:b.x})),BIG,MIN,BULB,DARK,GIFT,zoom,spin:{...spin},look:{...look}}),
    destroy(){ui.destroy();el.classList.remove('tree','picked');scene.background=null;for(const x of trash)x.dispose();for(const m of [bulbs,halos,caps,...slices,...smalls])m.dispose?.();flat.geometry.dispose();S.destroy()}};
}});
}
