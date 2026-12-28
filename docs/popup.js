// Pop-up book: every spread is a paper world that folds out of the gutter. After Robert Sabuda's books and the game Tearaway.
{
const {sin,cos,PI,abs,min,max,sqrt,floor,ceil,hypot,atan2,exp}=Math,TAU=PI*2;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,k)=>a+(b-a)*k,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const seeded=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// Everything is measured in inches. A page is 10 wide and 11.5 tall; x runs across the spread, y up off the paper, z toward the reader.
const W=10,H=11.5,BOARD=.17,LEAF=.16;
// Every standing piece is glued along a shallow V whose point faces the reader, 77 degrees off the gutter. That one angle decides how it all folds.
const VEE=77*PI/180,COT=1/Math.tan(VEE);

/* --------------------------------------------------------------- colour */
// Gouache colours for the biggest sessions, then quiet papers for the rest.
const INK=['#e3402b','#2456b8','#f5ad17','#12856a','#e8708f','#2fa3bf','#f0772a','#7a2f45','#8fae32','#5b4a9c','#c98a2b','#1d3f5e'],PALE=['#c9d3d1','#dcccae','#b9c9d9','#d9bcae','#c3cba9','#cfc3d2'];
const inkOf=i=>i<INK.length?INK[i]:PALE[i%PALE.length];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=a=>'#'+a.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('');
const tone=(h,k,to=k<0?'#10203a':'#ffffff')=>{const a=rgb(h),b=rgb(to);return hex(a.map((v,i)=>mix(v,b[i],abs(k))))};
const lightInk=h=>{const [r,g,b]=rgb(h);return r*.3+g*.59+b*.11>150};

/* -------------------------------------------------------------- shapes */
// Outlines are arrays of [x,y] in inches, anticlockwise.
const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const ring=(cx,cy,r,n=28,ry=r,a0=0)=>{const o=[];for(let i=0;i<n;i++){const a=a0+i/n*TAU;o.push([cx+cos(a)*r,cy+sin(a)*ry])}return o};
const star=(cx,cy,r,q,n=5,a0=PI/2)=>{const o=[];for(let i=0;i<n*2;i++){const a=a0+i/n*PI,s=i%2?q:r;o.push([cx+cos(a)*s,cy+sin(a)*s])}return o};
const under=(x0,x1,f,step=.25,base=0)=>{const o=[[x0,base],[x1,base]],n=max(2,ceil((x1-x0)/step));for(let i=n;i>=0;i--){const x=mix(x0,x1,i/n);o.push([x,f(x)])}return o};
// A top edge made of round bumps, like clouds or foam. f gives the height the bumps sit on.
const bumps=(x0,x1,f,size,amp,R,base=0)=>{const xs=[x1];let x=x1;while(x>x0+size*.5){x-=size*(.7+R()*.7);xs.push(max(x,x0))}if(xs[xs.length-1]>x0)xs.push(x0);
  const o=[[x0,base],[x1,base]];for(let i=0;i<xs.length-1;i++){const a=xs[i],b=xs[i+1],ya=f(a),yb=f(b),l=hypot(a-b,ya-yb),nx=(ya-yb)/l,ny=(a-b)/l;for(let k=0;k<7;k++){const u=k/7,s=sin(PI*u)**.75*l*amp;o.push([mix(a,b,u)-nx*s*0,mix(ya,yb,u)+ny*s])}}o.push([x0,f(x0)]);return o};
const cloud=(cx,cy,w,h,R)=>{const o=[],n=9;for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU,r=.82+R()*.3;for(let k=0;k<6;k++){const u=k/6,t=mix(a,b,u),q=(1+.26*sin(PI*u)**.8*r);const y=sin(t)*q;o.push([cx+cos(t)*q*w/2,cy+(y<0?y*.42:y)*h/2])}}return o};
const move=(p,x,y,s=1,a=0)=>{const c=cos(a)*s,d=sin(a)*s;return p.map(q=>[x+q[0]*c-q[1]*d,y+q[0]*d+q[1]*c])};
const flip=p=>p.map(q=>[-q[0],q[1]]).reverse();
// Keeps the side of an outline where a*x+b*y>=c.
const clip=(p,a,b,c)=>{const o=[];for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],d=q[0]*a+q[1]*b-c,e=r[0]*a+r[1]*b-c;if(d>=0)o.push(q);if(d>=0!==e>=0&&d!==e){const t=d/(d-e);o.push([mix(q[0],r[0],t),mix(q[1],r[1],t)])}}return o.length>2?o:null};
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const bounds=p=>{let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [x,y] of p){a=min(a,x);b=min(b,y);c=max(c,x);d=max(d,y)}return[a,b,c,d]};
const FONT='850 100px Anybody,"Arial Black",Impact,sans-serif',SANS='700 100px "Instrument Sans",Arial,sans-serif';
// Cuts lettering out of paper: draws the text, walks round the edge of each letter and returns the outlines with their holes.
const letters=(text,h)=>{
  const c=document.createElement('canvas'),x=c.getContext('2d'),S=100;x.font=FONT;try{x.fontStretch='expanded'}catch{}
  // The typeface has capitals hardly taller than its small letters, so the first one is cut larger.
  const init=/^[A-Z][a-z]/.test(text),BIG=FONT.replace('100px','124px'),set=(f)=>{x.font=f;try{x.fontStretch='expanded'}catch{}x.textBaseline='alphabetic'};let iw=0;if(init){set(BIG);iw=x.measureText(text[0]).width-2;set(FONT)}
  const w=c.width=ceil(iw+x.measureText(init?text.slice(1):text).width)+24,g=c.height=130;if(init){set(BIG);x.fillText(text[0],10,105)}set(FONT);x.fillText(init?text.slice(1):text,12+iw,105);
  const d=x.getImageData(0,0,w,g).data,v=(i,j)=>i<0||j<0||i>=w||j>=g?0:d[(j*w+i)*4+3]/255,loops=[],next=new Map(),K=(i,j,e)=>(j*w+i)*2+e;
  // Marching squares: each cell edge that crosses one half leads to exactly one other.
  const put=(a,b)=>next.set(a,b);
  for(let j=0;j<g-1;j++)for(let i=0;i<w-1;i++){const a=v(i,j)>.5,b=v(i+1,j)>.5,e=v(i+1,j+1)>.5,f=v(i,j+1)>.5,T0=K(i,j,0),R0=K(i+1,j,1),B0=K(i,j+1,0),L0=K(i,j,1);
    const m=a*1+b*2+e*4+f*8;({1:()=>put(T0,L0),2:()=>put(R0,T0),3:()=>put(R0,L0),4:()=>put(B0,R0),5:()=>{put(T0,L0);put(B0,R0)},6:()=>put(B0,T0),7:()=>put(B0,L0),8:()=>put(L0,B0),9:()=>put(T0,B0),10:()=>{put(R0,T0);put(L0,B0)},11:()=>put(R0,B0),12:()=>put(L0,R0),13:()=>put(T0,R0),14:()=>put(L0,T0)})[m]?.()}
  const at=k=>{const e=k%2,q=(k-e)/2,i=q%w,j=(q-i)/w,a=v(i,j),b=e?v(i,j+1):v(i+1,j),t=clamp((.5-a)/(b-a||1));return e?[i,j+t]:[i+t,j]};
  while(next.size){const s=next.keys().next().value;let k=s;const o=[];while(next.has(k)){o.push(at(k));const n=next.get(k);next.delete(k);k=n}if(o.length>8)loops.push(o)}
  const thin=(p,e)=>{const keep=new Uint8Array(p.length);keep[0]=1;let far=0,fd=0;p.forEach((q,i)=>{const l=hypot(q[0]-p[0][0],q[1]-p[0][1]);if(l>fd){fd=l;far=i}});keep[far]=1;
    const go=(a,b)=>{let m=-1,md=e;const A=p[a],B=p[b%p.length],l=hypot(B[0]-A[0],B[1]-A[1])||1;for(let i=a+1;i<b;i++){const t=abs((p[i][0]-A[0])*(B[1]-A[1])-(p[i][1]-A[1])*(B[0]-A[0]))/l;if(t>md){md=t;m=i}}if(m>0){keep[m]=1;go(a,m);go(m,b)}};go(0,far);go(far,p.length);return p.filter((_,i)=>keep[i])};
  let lo=1e9,hi=-1e9;for(const l of loops)for(const q of l){lo=min(lo,q[1]);hi=max(hi,q[1])}
  const cap=72,k=h/cap,all=loops.map(l=>thin(l,.45).map(q=>[(q[0]-12)*k,(105-q[1])*k])).map(p=>({p,a:area(p)})),big=all.reduce((s,l)=>abs(l.a)>abs(s)?l.a:s,0);
  const outs=all.filter(l=>l.a*big>0).map(l=>({p:l.a<0?l.p.reverse():l.p,holes:[]})),inside=(q,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>q[1]!==p[j][1]>q[1]&&q[0]<(p[j][0]-p[i][0])*(q[1]-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
  for(const l of all)if(l.a*big<0)outs.find(o=>inside(l.p[0],o.p))?.holes.push(l.a>0?l.p.reverse():l.p);
  return{outs,w:(w-24)*k}};

/* ---------------------------------------------------------------- press */
// A pen that paints in inches with y up. Glow marks paper that is lit from behind (kept in the picture's alpha).
const pen=x=>{const path=p=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath()};
  const k={x,path,
    fill(p,c){path(p);x.fillStyle=c;x.fill();return k},
    rect(a,b,w,h,c){x.fillStyle=c;x.fillRect(a,b,w,h);return k},
    dot(a,b,r,c,ry=r){x.beginPath();x.ellipse(a,b,r,ry,0,0,TAU);x.fillStyle=c;x.fill();return k},
    line(p,c,w=.03,shut){x.beginPath();p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));if(shut)x.closePath();x.strokeStyle=c;x.lineWidth=w;x.lineJoin=x.lineCap='round';x.stroke();return k},
    inside(p,f){x.save();path(p);x.clip();f();x.restore();return k},
    fade(a,b,c,d,...s){const g=x.createLinearGradient(a,b,c,d);s.forEach((q,i)=>g.addColorStop(i/(s.length-1),q));return g},
    halo(a,b,r,...s){const g=x.createRadialGradient(a,b,0,a,b,r);s.forEach((q,i)=>g.addColorStop(i/(s.length-1),q));return g},
    glow(p,c,much=.6){path(p);x.fillStyle=c;x.fill();x.globalCompositeOperation='destination-out';x.fillStyle=`rgba(0,0,0,${much*.5})`;x.fill();x.globalCompositeOperation='source-over';return k},
    text(s,a,b,size,c,{font=SANS,align='center',fit=0,turn=0}={}){x.save();x.translate(a,b);if(turn)x.rotate(turn);x.scale(size/100,-size/100);x.font=font;x.textAlign=align;x.textBaseline='middle';x.fillStyle=c;if(fit){const w=x.measureText(s).width*size/100;if(w>fit)x.scale(fit/w,fit/w)}x.fillText(s,0,6);x.restore();return k},
    // Breaks a name into at most n lines that fit the width; returns the lines and the size that fits.
    wrap(s,w,h,n,most){x.save();x.font=SANS;let best={size:0,lines:[s]};for(let q=1;q<=n;q++){const words=s.split(' '),lines=[];const total=x.measureText(s).width/q;let l='';for(const o of words){const t=l?l+' '+o:o;if(l&&lines.length<q-1&&x.measureText(t).width>total*1.12){lines.push(l);l=o}else l=t}lines.push(l);
        const m=max(...lines.map(l=>x.measureText(l).width))/100,size=min(w/m,h/(lines.length*1.12),most);if(size>best.size*1.04)best={size,lines}}x.restore();return best},
    para(s,cx,cy,w,h,c,{n=2,most=.4}={}){const b=k.wrap(s,w,h,n,most);b.lines.forEach((l,i)=>k.text(l,cx,cy+((b.lines.length-1)/2-i)*b.size*1.12,b.size,c));return b.size},
    // Printer's dots that thin out upward or downward.
    dots(a,b,w,h,c,from,to,step=.09){x.fillStyle=c;x.beginPath();for(let j=0,y=b;y<b+h;y+=step,j++){const r=mix(from,to,(y-b)/h)*step*.62;if(r>.004)for(let i=a+(j%2)*step;i<a+w;i+=step*2){x.moveTo(i+r,y);x.arc(i,y,r,0,TAU)}}x.fill();return k}};
  return k};
// Collects the cut pieces of a spread into one mesh, and their printing into one picture.
class Sheet{
  constructor(){this.v=[];this.n=[];this.q=[];this.a=[];this.ix=[];this.jobs=[];this.keys=new Map();this.bones=[null];this.anim=[]}
  // Books a rectangle on the printing plate. The same key prints once.
  art(x0,y0,w,h,paint,ppi=84,key){if(key&&this.keys.has(key))return this.keys.get(key);const j={i:this.jobs.length,x0,y0,w,h,ppi,paint};this.jobs.push(j);if(key)this.keys.set(key,j);return j}
  bone(b={}){this.bones.push(b);return this.bones.length-1}
  vert(x,y,z,nx,ny,nz,j,u,v,o,mat){this.v.push(x,y,z);this.n.push(nx,ny,nz);this.q.push(j?j.i:-1,u,v);this.a.push(o.bone||0,o.sess??-1,o.id||0,mat);return this.v.length/3-1}
  quad(p,n,j,uv,o,mat=0){const b=p.map((q,i)=>this.vert(q[0],q[1],q[2],n[0],n[1],n[2],j,uv[i][0],uv[i][1],o,mat));this.ix.push(b[0],b[1],b[2],b[0],b[2],b[3])}
  // A flat die-cut piece standing at depth z. It is creased at the gutter, and at any extra x in o.cuts.
  card(poly,j,o={}){
    const z=o.z||0,th=(o.th??.055)/2,cuts=[-99,...(o.whole?[]:[0]),...(o.cuts||[]),99].sort((a,b)=>a-b),m=o.page?8:0,P=o.flat?(x,y,e)=>[x,z+e,-y]:(x,y,e)=>[x,y,z+e],N=o.flat?[0,1,0]:[0,0,1];
    for(let i=0;i<cuts.length-1;i++){let p=poly;if(cuts[i]>-99)p=clip(p,1,0,cuts[i]);if(p&&cuts[i+1]<99)p=clip(p,-1,0,-cuts[i+1]);if(!p||abs(area(p))<1e-4)continue;
      p=p.filter((q,k)=>{const r=p[(k+1)%p.length];return hypot(q[0]-r[0],q[1]-r[1])>1e-5});if(p.length<3)continue;
      const holes=(o.holes||[]).filter(h=>h[0][0]>cuts[i]&&h[0][0]<cuts[i+1]),all=p.concat(...holes),V=THREE.Vector2,tri=THREE.ShapeUtils.triangulateShape(p.map(q=>new V(q[0],q[1])),holes.map(h=>h.map(q=>new V(q[0],q[1]))));
      for(const s of [1,-1]){if(s<0&&o.noBack)continue;const b=this.v.length/3;for(const q of all){const w=P(q[0],q[1],s*th);this.vert(w[0],w[1],w[2],N[0]*s,N[1]*s,N[2]*s,j,q[0]-(o.du||0),q[1]-(o.dv||0),o,(s>0?0:2)+m)}
        for(const t of tri)s>0?this.ix.push(b+t[0],b+t[1],b+t[2]):this.ix.push(b+t[0],b+t[2],b+t[1])}
      for(const l of [p,...holes])for(let k=0;k<l.length;k++){const a=l[k],b=l[(k+1)%l.length];if(cuts.some(c=>abs(a[0]-c)<1e-5&&abs(b[0]-c)<1e-5))continue;const w=hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/w,ny=(a[0]-b[0])/w,n=o.flat?[nx,0,-ny]:[nx,ny,0];
        this.quad([P(a[0],a[1],th),P(a[0],a[1],-th),P(b[0],b[1],-th),P(b[0],b[1],th)],n,j,[a,a,b,b],o,1+m)}}
    return this}
  // A paper box with an open bottom. Front art starts at the box's own corner; the sides borrow the edge of the front unless they have their own.
  box(x0,x1,y0,y1,z0,z1,front,top,o={},v0=y0,side=front){
    const cut=x0<-.001&&x1>.001?[[x0,0],[0,x1]]:[[x0,x1]],d=z1-z0;
    for(const [a,b] of cut){
      if(front)this.quad([[a,y0,z1],[b,y0,z1],[b,y1,z1],[a,y1,z1]],[0,0,1],front,[[a-x0,y0-v0],[b-x0,y0-v0],[b-x0,y1-v0],[a-x0,y1-v0]],o);
      if(top)this.quad([[a,y1,z1],[b,y1,z1],[b,y1,z0],[a,y1,z0]],[0,1,0],top,[[a-x0,0],[b-x0,0],[b-x0,d],[a-x0,d]],o)}
    if(side){const e=min(d,x1-x0);this.quad([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0],side,[[0,y0-v0],[e,y0-v0],[e,y1-v0],[0,y1-v0]],o);
      this.quad([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0],side,[[x1-x0-e,y0-v0],[x1-x0,y0-v0],[x1-x0,y1-v0],[x1-x0-e,y1-v0]],o)}
    return this}
  // A pitched roof whose gable faces the reader.
  gable(x0,x1,y,rise,z0,z1,slope,front,o={}){const m=(x0+x1)/2,w=(x1-x0)/2,l=hypot(w,rise),d=z1-z0,s=rise/l,c=w/l;
    this.quad([[x0,y,z1],[m,y+rise,z1],[m,y+rise,z0],[x0,y,z0]],[-s,c,0],slope,[[0,0],[0,l],[d,l],[d,0]],o);this.quad([[m,y+rise,z1],[x1,y,z1],[x1,y,z0],[m,y+rise,z0]],[s,c,0],slope,[[0,l],[0,0],[d,0],[d,l]],o);
    if(front)this.card([[x0,y],[x1,y],[m,y+rise]],front,{...o,z:z1-.06,du:x0,dv:y});return this}
  // A cone of flat gores, for tents and spires.
  cone(cx,cz,y,r,rise,n,art,o={},r1=0,rz=r){for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU,p=(t,R,yy)=>[cx+sin(t)*R,yy,cz+cos(t)*R*rz/r],m=(a+b)/2,l=hypot(r,rise),n0=[sin(m)*rise/l,r/l,cos(m)*rise/l],u=i%2*.5;this.quad([p(a,r,y),p(b,r,y),p(b,r1,y+rise),p(a,r1,y+rise)],n0,art,[[u+.02,0],[u+.48,0],[u+.25+(r1/r)*.23,1],[u+.25-(r1/r)*.23,1]],o)}return this}
  // Packs the plate, then returns a list of small print jobs so a page can be printed over several frames.
  finish(maxSize){
    const pad=3,list=[...this.jobs].sort((a,b)=>b.h*b.ppi-a.h*a.ppi),CW=2048,total=list.reduce((s,j)=>s+(j.w*j.ppi+pad*2)*(j.h*j.ppi+pad*2),0);let k=min(1,sqrt(CW*maxSize*.86/total)),ch;
    for(;;){let x=0,y=0,row=0;for(const j of list){const w=ceil(j.w*j.ppi*k)+pad*2,h=ceil(j.h*j.ppi*k)+pad*2;if(x+w>CW){x=0;y+=row;row=0}j.px=x+pad;j.py=y+pad;j.k=j.ppi*k;x+=w;row=max(row,h)}ch=y+row;if(ch<=maxSize)break;k*=.95}
    const CH=ch<=1024?1024:ch<=2048?2048:4096,c=document.createElement('canvas');c.width=CW;c.height=CH;const x=c.getContext('2d');x.fillStyle='#f6f2e8';x.fillRect(0,0,CW,CH);
    const n=this.v.length/3,uv=new Float32Array(n*2),J=this.jobs;for(let i=0;i<n;i++){const j=J[this.q[i*3]];if(j){uv[i*2]=(j.px+(this.q[i*3+1]-j.x0)*j.k)/CW;uv[i*2+1]=1-(j.py+(j.y0+j.h-this.q[i*3+2])*j.k)/CH}else uv[i*2]=-1}
    const g=new THREE.BufferGeometry(),A=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s);g.setAttribute('position',A(this.v,3));g.setAttribute('normal',A(this.n,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aA',A(this.a,4));g.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(this.ix),1):new THREE.BufferAttribute(new Uint16Array(this.ix),1));
    const todo=this.jobs.map(j=>()=>{x.save();x.beginPath();x.rect(j.px-pad,j.py-pad,j.w*j.k+pad*2,j.h*j.k+pad*2);x.clip();x.setTransform(j.k,0,0,-j.k,j.px-j.x0*j.k,j.py+(j.y0+j.h)*j.k);j.paint(pen(x));x.restore()});
    this.v=this.n=this.q=this.a=this.ix=this.jobs=this.keys=null;return{geo:g,canvas:c,todo,fill:ch/CH*k}}
}
/* --------------------------------------------------------------- shaders */
// How paper space becomes the real page: x along the glued V, y up the standing card, z along the gutter. Pages that bend carry their pieces with them.
const FOLD=`
uniform vec3 uBl,uBr,uC,uO,uUl,uUr,uNl,uNr;uniform vec4 uCurlL,uCurlR;
void curl(inout vec3 p,inout vec3 n,vec3 U,vec3 N,vec4 c){vec3 q=p-uO;float X=dot(q,U),Y=dot(q,N),k=c.x+c.y*q.z;float t=X-c.z;if(t>0.&&abs(k)>1e-5){float a=k*t,s=sin(a),o=cos(a);
  p=uO+vec3(0,0,q.z)+U*(c.z+s/k-Y*s)+N*((1.-o)/k+Y*o);float nu=dot(n,U),nn=dot(n,N);n+=U*(nu*o-nn*s-nu)+N*(nu*s+nn*o-nn);}}
void bend(inout vec3 p,inout vec3 n,bool left){if(left)curl(p,n,uUl,uNl,uCurlL);else curl(p,n,uUr,uNr,uCurlR);}
`;
const POP_V=`
attribute vec4 aA;uniform sampler2D uBones;uniform float uBoneN,uPick,uHover;varying vec2 vUv;varying vec3 vN,vP;varying vec4 vI;varying float vClip,vFade;${FOLD}
vec4 bone(float r){return texture2D(uBones,vec2((r+.5)*.25,(aA.x+.5)/uBoneN));}
void main(){vUv=uv;vec4 a=bone(0.),b=bone(1.),c=bone(2.),e=bone(3.),l=vec4(position,1.);vec3 s=vec3(dot(a,l),dot(b,l),dot(c,l)),m=vec3(dot(a.xyz,normal),dot(b.xyz,normal),dot(c.xyz,normal));
  bool left=s.x<0.||(s.x==0.&&position.x<0.);float mat=aA.w;vec3 w,n;vClip=s.y-e.x;vFade=e.y;
  if(mat>7.5){mat-=8.;vec3 U=left?-uUl:uUr,N=left?uNl:uNr;w=uO+U*s.x+N*s.y+vec3(0,0,s.z);n=U*m.x+N*m.y+vec3(0,0,m.z);}
  else{vec3 B=left?uBl:uBr,G=vec3(0,0,1);w=uO+B*s.x+uC*s.y+G*s.z;n=m.x*cross(uC,G)+m.y*cross(G,B)+m.z*cross(B,uC);}
  bend(w,n,left);vN=normalize(n+vec3(0,1e-6,0));vP=w;vI=vec4(aA.y,aA.z,mat,s.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const PAGE_V=`
varying vec2 vUv;varying vec3 vN,vP;varying vec4 vI;varying float vClip,vFade;attribute float aEdge;${FOLD}
void main(){bool left=position.x<0.;vec3 U=left?uUl:uUr,N=left?uNl:uNr;vec3 w=uO+U*abs(position.x)+N*position.y+vec3(0,0,position.z),n=N;if(aEdge>.5)n=normalize(U*normal.x+vec3(0,0,normal.z));bend(w,n,left);
  vUv=uv;vN=n;vP=w;vI=vec4(position.x,position.z,aEdge>.5?1.:0.,position.y);vClip=1.;vFade=0.;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SOLID_V=`
attribute vec3 color;varying vec2 vUv;varying vec3 vN,vP,vC;varying vec4 vI;varying float vClip,vFade;
void main(){vUv=uv;vC=color;vec4 w=modelMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*normal);vP=w.xyz;vI=vec4(0.);vClip=1.;vFade=0.;gl_Position=projectionMatrix*viewMatrix*w;}`;
// One lamp, one cool window behind it, and light that bounces off the paper itself. Shadows get softer the further they fall.
const LOOK=`
precision highp float;
varying vec2 vUv;varying vec3 vN,vP;varying vec4 vI;varying float vClip,vFade;
uniform sampler2D uMap,uNoise,uDepth;uniform mat4 uShadow;uniform vec3 uLamp,uEye,uBounce;uniform vec4 uNear;uniform vec2 uSize;uniform float uPick,uHover,uTime,uOpen,uTaps;
float lin(float z){return uNear.x*uNear.y/(uNear.y-z*(uNear.y-uNear.x));}
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float lamp(vec3 p,vec3 N,vec3 L){vec4 s=uShadow*vec4(p+L*.05+N*.035,1.);vec3 q=s.xyz/s.w*.5+.5;if(q.x<.002||q.y<.002||q.x>.998||q.y>.998)return 1.;
  float z=lin(q.z),r0=hash(gl_FragCoord.xy)*1.5,sum=0.,cnt=0.,R=uNear.z*(z-uNear.x*1.6)/(z*z)*.45;
  for(int i=0;i<10;i++){float a=float(i)*2.4+r0,r=sqrt((float(i)+.5)/10.)*R;float d=lin(texture2D(uDepth,q.xy+vec2(cos(a),sin(a))*r).x);if(d<z-.02){sum+=d;cnt+=1.;}}
  if(cnt<.5)return 1.;if(cnt>9.5)return 0.;float gap=max(z-sum/cnt,0.),w=clamp(uNear.z*gap/(z*(z-gap)),.0007,.02),lit=0.;
  for(int i=0;i<20;i++){float a=float(i)*2.4+r0,r=sqrt((float(i)+.5)/20.)*w;lit+=smoothstep(z-.05-w*3.,z-.015-w*3.,lin(texture2D(uDepth,q.xy+vec2(cos(a),sin(a))*r).x));}
  return 1.-(1.-lit/20.)*smoothstep(0.,3.5,cnt);}
vec3 film(vec3 c){c=max(c,vec3(0.));c=c*(1.+c*.12)/(1.+c*.62)*1.16;float g=dot(c,vec3(.3,.6,.1));c=max(mix(vec3(g),c,1.13),0.);return mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));}
vec3 toLin(vec3 c){return mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,vec3(lessThanEqual(c,vec3(.04045))));}
const vec3 WARM=vec3(1.0,.80,.56),COOL=vec3(.30,.47,.78);
float pool(vec3 p){return smoothstep(26.,5.,length(p.xz-vec2(0.,-.5)));}
vec3 light(vec3 alb,vec3 N,vec3 P,float ao,float thin,out float key){vec3 l=uLamp-P;float d=length(l);vec3 L=l/d;float nl=dot(N,L),pl=pool(P),sh=pl>.004?lamp(P,N*(nl<0.?0.:1.),L):1.,fall=430./(d*d)*pl;
  key=sh*fall;float f=max(nl,0.)*.92+.08*max(nl+.35,0.);vec3 c=alb*WARM*f*sh*fall*2.35;
  c+=alb*alb*vec3(1.05,.72,.42)*max(-nl,0.)*sh*fall*1.15*thin;                                // the lamp showing through the paper
  float up=N.y*.5+.5;c+=alb*COOL*(.13+.20*up)*ao*(.45+.55*pool(P));                         // the room
  c+=alb*uBounce*(1.-up*.75)*.42*ao*exp(-max(P.y-.6,0.)*.24)*pool(P);                         // light off the pages
  c+=alb*vec3(.42,.55,.85)*max(dot(N,normalize(vec3(.8,.35,-.55))),0.)*.20*ao;return c;}
`;
const PAPER_F=`${LOOK}
void main(){if(vClip<0.)discard;vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float mat=vI.z;
  vec4 t=texture2D(uMap,vUv);vec2 px=vUv*uSize/88.;vec4 f=texture2D(uNoise,px*.42),g=texture2D(uNoise,px*.055+.3);vec3 alb=toLin(t.rgb),white=vec3(.86,.82,.74);float glow=clamp((1.-t.a)*2.,0.,1.);
  if(vUv.x<0.)alb=white;
  if(mat>.5){alb=mat<1.5?white*1.08:mix(white,alb,.72);glow=mat<1.5?0.:glow*.5;}
  else{alb*=.93+.16*(g.r-.5)+.10*(g.g-.5)*2.;                                                  // gouache never dries quite flat
    float ink=1.-dot(t.rgb,vec3(.3,.6,.1)),aa=fwidth(px.x*11.)+fwidth(px.y*11.);vec2 h=vec2(px.x+px.y,px.x-px.y)*7.8,c=fract(h)-.5;                    // printer's dots
    float amt=clamp(.30*(1.-clamp(vI.w*.22,0.,1.))+ink*.22,0.,.5),d=smoothstep(.05,-.05,length(c)-amt*.8)*(1.-smoothstep(.5,1.6,aa));alb*=1.-d*.16;}
  alb*=.955+.09*f.b;
  if(uPick>-.5&&vI.x>-.5&&mat<1.5&&abs(vI.x-uPick)>.5){float l=dot(alb,vec3(.3,.6,.1));alb=mix(white*(.72+.4*l),alb,.05);glow*=.25;}
  float rel=max(vI.w,0.),ao=mix(.42,1.,1.-exp(-rel*.85));N=normalize(N+(vec3(f.r,f.g,f.r)-.5)*.10);
  float key;vec3 c=light(alb,N,vP,ao,mat<.5||mat>1.5?1.:0.,key);
  c+=alb*glow*vec3(1.6,1.25,.8)*1.25+glow*vec3(.25,.14,.03);
  if(uHover>.5&&abs(vI.y-uHover)<.5)c=c*1.22+alb*.10;
  gl_FragColor=vec4(film(c),1.);}`;
// The printed page: soft darkness gathers wherever a card is glued on.
const PAGE_F=`${LOOK}
uniform vec4 uFeet[8];uniform float uUp;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec2 px=vec2(vI.x,vI.y);vec4 f=texture2D(uNoise,px*.42),g=texture2D(uNoise,px*.055);
  vec3 alb=toLin(texture2D(uMap,vUv).rgb)*(.93+.16*(g.r-.5)+.1*(g.g-.5)*2.)*(.955+.09*f.b);
  if(vI.z>.5)alb=vec3(.86,.82,.74)*(.7+.3*step(.5,fract(vI.w*40.)));
  float v=px.y+abs(px.x)*${COT.toFixed(5)},ao=1.;for(int i=0;i<8;i++){vec4 q=uFeet[i];if(q.z>0.){float d=v-q.x,wide=smoothstep(q.y+.4,q.y-.2,abs(px.x));ao*=1.-wide*uUp*(d>0.?.62*exp(-d*1.3/q.z):.70*exp(d*.9/q.z)*step(-q.w,d)+.3*step(d,-q.w)*exp((d+q.w)*1.2));}}
  float gut=1.-.5*exp(-abs(px.x)*5.);
  float key;vec3 c=light(alb*(.55+.45*ao)*gut,normalize(N+(vec3(f.r,0.,f.g)-.5)*.10),vP,ao*gut,.35,key);gl_FragColor=vec4(film(c),1.);}`;
// Book cloth, page edges and the things lying on the desk.
const SOLID_F=`${LOOK}
varying vec3 vC;uniform float uKind,uLeaves,uInk;
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 alb=vC;float sp=.0,gl=20.;
  if(uKind>.5&&uKind<1.5){float x=vUv.y*uLeaves,k=fract(x),n=texture2D(uNoise,vec2(vUv.x*.09,vP.y*.7)).r;alb=vec3(.84,.79,.70)*(.52+.48*smoothstep(0.,.35,k)*smoothstep(1.,.8,k))*(.86+.28*n);}
  if(uKind>1.5){vec4 t=vUv.x<0.?vec4(0.,0.,0.,1.):texture2D(uMap,vUv);vec2 q=vUv.x<0.?vP.xz+vP.y:vUv*vec2(10.3,12.1);vec2 w=q*26.;float th=sin(w.x*6.283)*sin(w.y*6.283),nn=texture2D(uNoise,q*.12).r;vec3 cl=vC*(.86+.10*th*(1.-smoothstep(.3,.9,fwidth(w.x)))+.25*(nn-.5));float foil=clamp((1.-t.a)*2.,0.,1.)*step(0.,vUv.x);
    alb=mix(cl,vec3(.88,.60,.22),foil);sp=foil*1.6;gl=26.;N=normalize(N+(texture2D(uNoise,q*.5).rgb-.5)*mix(.12,.16,foil));}
  vec3 L=normalize(uLamp-vP);float key;vec3 c=light(alb,N,vP,.9*(.55+.45*smoothstep(0.,1.2,vP.y+.4)),0.,key);vec3 Hh=normalize(L+V);
  if(uKind<.5)sp=vUv.x,gl=max(vUv.y,4.);c+=vec3(1.,.85,.62)*pow(max(dot(N,Hh),0.),gl)*sp*key*1.1;gl_FragColor=vec4(film(c),1.);}`;
const DESK_F=`${LOOK}
uniform vec3 uBack;uniform vec4 uBook;
void main(){vec2 p=vP.xz;vec4 a=texture2D(uNoise,p*vec2(.012,.11)),b=texture2D(uNoise,p*vec2(.045,.5)+.3),d=texture2D(uNoise,p*.021);float grain=a.r*.55+b.g*.3+d.r*.3;
  vec3 alb=mix(vec3(.020,.045,.105),vec3(.050,.105,.215),smoothstep(.25,.9,grain));alb*=.90+.35*pow(b.r,3.);
  vec3 N=normalize(vec3((a.g-.5)*.05,1.,(b.b-.5)*.06)),V=normalize(uEye-vP),L=normalize(uLamp-vP);
  vec2 q=abs(p-uBook.xy)-uBook.zw;float dist=length(max(q,0.))+min(max(q.x,q.y),0.),ao=1.-.72*exp(-max(dist,0.)*1.5);
  float key;vec3 c=light(alb*1.25,N,vP,ao,0.,key);c+=vec3(1.,.82,.58)*(pow(max(dot(N,normalize(L+V)),0.),42.)*.16+pow(max(dot(N,normalize(L+V)),0.),8.)*.035)*key*(.6+.8*b.g);
  c=mix(uBack,film(c),smoothstep(30.,13.,length(p-vec2(0.,-2.))));gl_FragColor=vec4(c,1.);}`;
const DEPTH_F=`precision highp float;varying float vClip;void main(){if(vClip<0.)discard;gl_FragColor=vec4(1.);}`;
// A tile of paper fibre: r and g are cloudy, b is fine and hairy.
let noiseCache=null;
const noiseTexture=()=>{const N=256;if(!noiseCache){const R=seeded(5),d=new Uint8Array(N*N*4),oct=(n,seed)=>{const r=seeded(seed),g=Float32Array.from({length:n*n},r);return(x,y)=>{x*=n/N;y*=n/N;const i=floor(x),j=floor(y),s=x-i,t=y-j,u=s*s*(3-2*s),v=t*t*(3-2*t),q=(a,b)=>g[(b%n)*n+a%n];return mix(mix(q(i,j),q(i+1,j),u),mix(q(i,j+1),q(i+1,j+1),u),v)}};
    const A=[4,8,16,32,64].map((n,i)=>oct(n,i+1)),B=[4,8,16,32,64].map((n,i)=>oct(n,i+20)),F=new Float32Array(N*N).fill(.5);
    for(let k=0;k<900;k++){let x=R()*N,y=R()*N,a=R()*TAU;const c=R()<.5?.24:-.2,l=8+R()*22,da=(R()-.5)*.16;for(let i=0;i<l;i++){const p=(floor(y+N)%N)*N+floor(x+N)%N;F[p]+=c*(1-abs(i/l*2-1));x+=cos(a);y+=sin(a);a+=da}}
    const w=[.36,.26,.18,.12,.08];for(let y=0;y<N;y++)for(let x=0;x<N;x++){const i=(y*N+x)*4,s=o=>o.reduce((q,f,k)=>q+f(x,y)*w[k],0);d[i]=clamp((s(A)-.5)*1.7+.5)*255;d[i+1]=clamp((s(B)-.5)*1.7+.5)*255;d[i+2]=clamp(F[y*N+x]*.8+R()*.2)*255;d[i+3]=255}noiseCache=d}
  const t=new THREE.DataTexture(noiseCache,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
/* ---------------------------------------------------------------- props */
const EDGE='#f8f4ea',SPAN=9.35;
// Cuts one shape, prints it and stands it up. Shapes with a key are printed once and used many times.
const put=(S,poly,paint,o={})=>{const [a,b,c,d]=bounds(poly),x=o.x||0,y=o.y||0,j=S.art(a-.04,b-.04,c-a+.08,d-b+.08,k=>{paint(k);if(o.edge!==0)k.line(poly,EDGE,o.edge||.075,true);for(const h of o.holes||[])k.line(h,EDGE,.06,true)},o.ppi||84,o.key);
  S.card(x||y?move(poly,x,y):poly,j,{...o,du:x,dv:y,holes:(o.holes||[]).map(h=>x||y?move(h,x,y):h)});return S};
const shade=(k,p,c,o={})=>{const [a,b,w,d]=bounds(p);k.inside(p,()=>{k.rect(a,b,w-a,d-b,k.fade(0,b,0,d,tone(c,o.low??-.22),c,tone(c,o.high??.16)));if(o.dots!==0)k.dots(a,b,w-a,(d-b)*.6,tone(c,-.34)+'66',.75,0,o.step||.085)})};
const treeTop=(R,w,h,n=11)=>{const o=[];for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU,r=.9+R()*.2;for(let q=0;q<5;q++){const u=q/5,t=mix(a,b,u),s=r*(1+.17*sin(PI*u)**.8);o.push([cos(t)*s*w/2,sin(t)*s*h/2+h/2])}}return o};
const tree=(S,x,y,z,h,col,seed,o={})=>{const R=seeded(seed),w=h*(.55+R()*.12),key=o.key&&'tree'+o.key,p=treeTop(R,w,h*.72),tr=[[-h*.05,0],[h*.05,0],[h*.03,h*.4],[-h*.03,h*.4]];
  put(S,tr,k=>{shade(k,tr,'#7a4a30',{dots:0})},{x,y,z:z-.06,key:key&&key+'t',th:.04,...o.at});
  put(S,p,k=>{shade(k,p,col);const Q=seeded(seed+3);k.inside(p,()=>{for(let i=0;i<9;i++){const a=(Q()-.5)*w,b=Q()*h*.7,r=h*(.05+Q()*.05);k.line(Array.from({length:7},(_,q)=>[a+cos(q/6*PI)*r,b+sin(q/6*PI)*r*.7]),tone(col,.3),.028)}if(o.snow)k.fill(under(-w,w,q=>h*.52+.05*sin(q*9)+q*q*-.6,.1).map(q=>q[1]===0?[q[0],h]:q),'#f7fafc')})},{x,y:y+h*.28,z,key:key&&key+'c',th:.05,...o.at})};
const pine=(S,x,y,z,h,col,seed,o={})=>{const w=h*.5,p=[[-.05*h,0],[.05*h,0],[.05*h,.12*h]];const n=4,half=[];for(let i=0;i<n;i++){const y0=h*(.12+i*.205),r=w*.5*(1-i/n*.78);half.push([r,y0],[r*.42,y0+h*.20])}half.push([0,h]);
  const poly=[...p,...half,...half.slice(0,-1).reverse().map(q=>[-q[0],q[1]]),[-.05*h,.12*h]],key=o.key&&'pine'+o.key+h.toFixed(1);
  put(S,poly,k=>{shade(k,poly,col);for(let i=0;i<n;i++){const y0=h*(.12+i*.205),r=w*.5*(1-i/n*.78);if(o.snow)k.fill([[r,y0],[r*.40,y0+h*.215],[-r*.40,y0+h*.215],[-r,y0],[-r*.62,y0+h*.075],[-r*.35,y0+h*.03],[0,y0+h*.085],[r*.35,y0+h*.03],[r*.62,y0+h*.075]],'#f4f8fb');else k.line([[-r,y0],[r,y0]],tone(col,-.35),.03)}k.rect(-.05*h,0,.1*h,.12*h,'#6b4430')},{x,y,z,key,...o.at})};
const SKIN=['#f0c39c','#c98d62','#8d5a3c','#f3cfae','#6f4430'];
// Paper people, about three quarters of an inch tall.
const person=(S,x,y,z,seed,o={})=>{if(S.keep&&z>4&&!o.at&&x>S.keep[0]&&x<S.keep[1])return;const R=seeded(seed*77+5),h=o.h||.78,c=INK[floor(R()*9)],c2=INK[floor(R()*9)],skin=SKIN[floor(R()*5)],hair=['#2b1c17','#5a3320','#c98a3a','#1e1e28'][floor(R()*4)],skirt=R()<.5;
  const b=[[-.11,0],[-.02,0],[0,.18],[.02,0],[.11,0],[skirt?.17:.13,.22],[.12,.46],[.05,.53],...Array.from({length:12},(_,i)=>{const a=-PI/2+.5+i/11*(TAU-1);return[cos(a)*.115,.64+sin(a)*.12]}),[-.05,.53],[-.12,.46],[skirt?-.17:-.13,.22]].map(q=>[q[0]*h/.76,q[1]*h/.76]),s=h/.76;
  put(S,b,k=>{k.rect(-.3,0,.6,.24*s,skirt?c2:tone(c2,-.3));k.rect(-.3,.2*s,.6,.33*s,c);k.rect(-.3,0,.6,.05*s,'#2a2430');k.dot(0,.64*s,.13*s,skin);k.inside(ring(0,.65*s,.14*s,20),()=>k.rect(-.2*s,.67*s,.4*s,.2*s,hair));k.dot(-.04*s,.63*s,.014*s,'#22181a').dot(.04*s,.63*s,.014*s,'#22181a');if(o.scarf)k.rect(-.09*s,.5*s,.18*s,.06*s,INK[floor(R()*4)])},{x,y,z,edge:.035,th:.035,ppi:110,...o.at})};
// A named flag on a pole, planted on the day a session did most.
const banner=(S,x,y,z,name,c,o={})=>{const n=o.big||1,w=2.35*n,h=.74*n,d=o.dir||1;let p=o.pole||.55;const seen=S.signs||(S.signs=[]),fits=()=>!seen.some(s=>min(x,x+d*w)<s[2]&&max(x,x+d*w)>s[0]&&y+p<s[3]+.06&&y+p+h>s[1]-.06);if(o.free)for(let i=0;i<24&&!fits();i++)p+=.15;seen.push([min(x,x+d*w),y+p,max(x,x+d*w),y+p+h]);(S.flags||(S.flags=[])).push([x+d*w,y+p+h,z],[x,y+p+h+.1,z]);const fg=lightInk(c)?'#1b2036':'#fffaf0';
  const f=[[0,0],[w,0],[w-.2*n,h/2],[w,h],[0,h]],fl=d>0?f:flip(f),pole=rect(-.035,-.6,.035,p+h+.1);
  put(S,pole,k=>k.rect(-1,-1,3,9,'#f3e7cf'),{x,y,z:z-.03,edge:.01,th:.05,bone:o.bone,id:o.id,whole:true,key:'pole'+p.toFixed(2)+n});
  put(S,fl,k=>{k.rect(-w,-1,w*2,3,c);k.dots(-w,0,w*2,h*.7,tone(c,-.35)+'77',.7,0);k.para(name,d*(w-.2*n)/2,h/2,w-.42*n,h-.16*n,fg,{most:.36*n})},{x,y:y+p,z,bone:o.bone,id:o.id,sess:o.sess,ppi:120,cuts:[]})};
const bunting=(S,x0,y0,x1,y1,z,sag,cols,o={})=>{const n=max(6,round2(hypot(x1-x0,y1-y0)/.42)),y=u=>mix(y0,y1,u)-sag*4*u*(1-u),p=[],up=[];for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n,a=mix(x0,x1,u),b=mix(x0,x1,v),ya=y(u),yb=y(v);p.push([a,ya-.035],[mix(a,b,.14),mix(ya,yb,.14)-.035],[mix(a,b,.5),mix(ya,yb,.5)-.38],[mix(a,b,.86),mix(ya,yb,.86)-.035])}p.push([x1,y1-.035]);for(let i=n;i>=0;i--)up.push([mix(x0,x1,i/n),y(i/n)+.02]);
  const all=[...p,...up];put(S,all,k=>{for(let i=0;i<n;i++){const a=mix(x0,x1,i/n),b=mix(x0,x1,(i+1)/n);k.rect(a,-20,b-a+.01,40,cols[i%cols.length])}},{z,edge:.03,th:.03,...o})};
const round2=x=>Math.round(x);
const lights=(S,x0,y0,x1,y1,z,sag,o={})=>{const n=round2(abs(x1-x0)/.3),y=u=>mix(y0,y1,u)-sag*4*u*(1-u),p=[],up=[];for(let i=0;i<=n;i++){const u=i/n,x=mix(x0,x1,u),q=y(u);p.push([x-.03,q-.03]);if(i%1===0&&i<n)for(let a=0;a<=6;a++)p.push([x-cos(a/6*PI)*.075+.0,q-.09-sin(a/6*PI)*.09]);p.push([x+.03,q-.03]);up.unshift([x,q+.02])}
  const all=[...p,...up];put(S,all,k=>{k.rect(-20,-20,40,40,'#26364f');for(let i=0;i<n;i++){const u=i/n,x=mix(x0,x1,u),q=y(u);k.glow(ring(x,q-.12,.10,14),['#ffd36b','#ff8a5c','#8fe0d0','#ffe9b0'][i%4],1)}},{z,edge:.001,th:.03,...o})};
const cloudCard=(S,x,y,z,w,h,seed,c='#fdfbf6',o={})=>{const p=cloud(0,0,w,h,seeded(seed)),b=S.bone({x,y,z});put(S,p,k=>{shade(k,p,c,{low:o.low??-.14,high:.2,step:.1});},{bone:b,whole:true,ppi:70,...o});
  S.anim.push(t=>{const q=S.bones[b];q.x=x+sin(t*.35+seed)*.16;q.y=y+sin(t*.5+seed*2)*.05});return b};
// Rows of waves that slide sideways past each other, like the pull-along sea in a toy theatre.
const waves=(S,z,base,h,c,seed,o={})=>{const R=seeded(seed),half=o.span||9.2,step=o.step||.86,p=[[-half,0],[half,0]],n=round2(half*2/step),st=half*2/n;
  for(let i=n;i>0;i--){const x=-half+i*st,k=h*(.8+R()*.4);for(let q=0;q<6;q++){const u=q/6;p.push([x-u*st,base+k*(1-cos(u*TAU))*.25+k*.5*u*u*u])}p.push([x-st+.02,base+k*.5])}p.push([-half,base]);
  const b=S.bone();put(S,p,k=>{shade(k,p,c,{low:-.3,high:.12});for(let i=n;i>0;i--){const x=-half+i*st;for(let r=0;r<3;r++)k.line(Array.from({length:7},(_,q)=>[x-st*(.95-q*.11),base-r*.2+h*(.18+.12*cos(q*.55))]),tone(c,.45-r*.12),.035)}},{z,bone:b,ppi:60,cuts:[-6,-3,3,6]});
  S.anim.push(t=>{const q=S.bones[b],w=o.wild||1;q.x=sin(t*.8*(w>1?1.3:1)+seed)*.17*w;q.y=min(0,sin(t*1.1+seed*1.7)*.05*w-.05*w)});return b};
const sail=(S,x,y,z,s,c,seed)=>{const b=S.bone({x,y,z}),hull=[[-.8,0],[.7,0],[1.0,.42],[-.95,.42]].map(q=>[q[0]*s,q[1]*s]),m=[[-.05,.4],[.03,.4],[.03,2.7],[-.05,2.7]].map(q=>[q[0]*s,q[1]*s]),A=[[.1,.55],[.95,.6],[.55,1.5],[.1,2.55]].map(q=>[q[0]*s,q[1]*s]),B=[[-.12,.55],[-.12,2.2],[-.5,1.3],[-.85,.62]].reverse().map(q=>[q[0]*s,q[1]*s]).reverse();
  put(S,hull,k=>{shade(k,hull,'#fdf6e6',{low:-.1});k.rect(-2,.30*s,4,.07*s,c)},{bone:b,whole:true,key:'hull'+s+c});put(S,m,k=>k.rect(-1,-1,4,9,'#8a5a38'),{bone:b,z:-.03,whole:true,edge:.02,key:'mast'+s});
  put(S,A,k=>{shade(k,A,c);for(let i=1;i<4;i++)k.line([[0,.55*s+i*.45*s],[2,.5*s+i*.45*s]],'#ffffff88',.03)},{bone:b,z:.05,whole:true,key:'sa'+s+c});put(S,area(B)>0?B:[...B].reverse(),k=>shade(k,B,'#fffaf0'),{bone:b,z:.02,whole:true,key:'sb'+s});
  S.anim.push(t=>{const q=S.bones[b];q.rz=sin(t*1.2+seed)*.07;q.y=y+sin(t*1.5+seed)*.06;q.x=x+sin(t*.25+seed)*.35});return b};
const gull=(S,x,y,z,s,seed)=>{const p=[[0,-.07],[.18,.05],[.55,.12],[.95,-.02],[.6,.26],[.2,.22],[0,.1],[-.2,.22],[-.6,.26],[-.95,-.02],[-.55,.12],[-.18,.05]].map(q=>[q[0]*s,q[1]*s]).filter((_,i)=>1),b=S.bone({x,y,z});
  put(S,p,k=>{k.rect(-2,-2,4,4,'#ffffff');k.rect(.6*s,-1,1,2,'#39424f').rect(-1.6*s,-1,1,2,'#39424f')},{bone:b,whole:true,edge:.02,th:.03,key:'gull'+s});
  S.anim.push(t=>{const q=S.bones[b];q.x=x+sin(t*.4+seed)*.6;q.y=y+sin(t*.9+seed*3)*.18;q.rz=sin(t*.9+seed)*.12;q.sy=1+.5*sin(t*4+seed)})};
// Loose paper in the air: leaves, snow, spray. It only falls while the book lies open.
const falling=(S,n,make,o)=>{const R=seeded(o.seed||9);for(let i=0;i<n;i++){const b=S.bone({x:0,y:0,z:0}),x=(R()-.5)*19,z=-2.8+R()*7.4,ph=R()*50,sp=o.speed*(.7+R()*.6),top=o.top||8.5;make(S,b,i,R);S.anim.push((t,dt,up)=>{const q=S.bones[b],y=top-((t*sp+ph)%(top+.6)),k=up*smooth(-.3,.2,y)*smooth(top,top-.8,y);q.x=x+sin(t*.7+ph)*o.sway;q.z=z+cos(t*.5+ph)*o.sway*.6;q.y=max(y,.05);q.rz=t*o.spin*(i%2?1:-1)+ph;q.rx=sin(t*o.spin*1.3+ph)*1.1;q.ry=t*o.spin*.7+ph;q.sx=q.sy=q.sz=max(k,.0001)})}};
const flake=(S,b,i,R)=>{const r=.07+(i%4)*.022,p=star(0,0,r*1.5,r*.62,6);put(S,p,k=>k.rect(-1,-1,2,2,'#ffffff'),{bone:b,whole:true,edge:.001,th:.02,key:'flake'+i%4,noBack:false})};
const leafy=cols=>(S,b,i,R)=>{const c=cols[i%cols.length],p=[[0,-.2],[.05,-.1],[.13,-.02],[.1,.1],[0,.24],[-.1,.1],[-.13,-.02],[-.05,-.1]];put(S,p,k=>{k.rect(-1,-1,2,2,c);k.line([[0,-.2],[0,.18]],tone(c,-.3),.02)},{bone:b,whole:true,edge:.012,th:.02,key:'leaf'+c})};
const hill=(S,z,f,c,o={})=>{const p=under(-(o.span||9.5),o.span||9.5,f,.35);put(S,p,k=>{shade(k,p,c);o.paint?.(k,p)},{z,ppi:58,...o})};
// The painted sky at the back: an arch of cloud bumps, so the whole spread fans out from the gutter.
const arch=(top,side,span=9.7)=>x=>side+(top-side)*max(0,1-(x/span)**2)**.62;
const sky=(S,f,cols,paint,o={})=>{const R=seeded(o.seed||3),p=bumps(-9.7,9.7,f,o.size||2.1,o.amp||.30,R);put(S,p,k=>{k.rect(-10,0,20,12,k.fade(0,0,0,f(0)+.6,...cols));paint?.(k,p)},{z:-3.25,ppi:56,edge:.12});return p};
const rays=(k,x,y,r,c,n=22)=>{for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+.5)/n*TAU;k.fill([[x,y],[x+cos(a)*r,y+sin(a)*r],[x+cos(b)*r,y+sin(b)*r]],c)}};

/* ------------------------------------------------------------ buildings */
// Every style prints one day: a stack of storeys, one storey a session, as tall as its tokens. Whatever sits on top is only a hat.
const bandsOf=(k,it,w,f)=>{for(const b of it.bands)f(b,b.y0-(b.y0<=0?.6:0),b.y1)};
const label=(k,it,w,o={})=>{for(const b of it.bands){const h=b.y1-b.y0;if(h<.26||w<.8||!b.name)continue;const ph=min(h*.8,w>1.6?.62:.46,h-.06),y=b.y1-ph/2-min(.16,(h-ph)/2)-min(b===it.bands[it.bands.length-1]&&it.drop||0,max(0,(h-ph)/2)),p=rect(w*.06,y-ph/2,w*.94,y+ph/2);k.fill(p,o.paper||'#fdf5e2');k.line(p,tone(b.ink,-.35),.025,true);k.para(b.name,w/2,y,w*.82,ph*.86,'#1c2238',{most:w>1.6?.27:.2})}};
const seam=(k,b,w)=>{if(b.y0>0)k.rect(0,b.y0-.02,w,.04,'#fffaf0')};
const STYLE={
  brick(k,it,w){bandsOf(k,it,w,(b,a,c)=>{k.rect(0,a,w,c-a,k.fade(0,a,0,c,tone(b.ink,-.12),b.ink));k.x.globalAlpha=.24;for(let y=a,i=0;y<c;y+=.105,i++){k.rect(0,y,w,.012,'#fff3df');for(let x=(i%2)*.11;x<w;x+=.22)k.rect(x,y,.012,min(.105,c-y),'#fff3df')}k.x.globalAlpha=1;seam(k,b,w)});
    const n=max(2,round2(w/.5)),s=w/n;for(let y=.16;y+.42<it.h;y+=.68)for(let i=0;i<n;i++){const x=(i+.5)*s;k.rect(x-.13,y,.26,.4,'#fff6e4');k.rect(x-.10,y+.03,.2,.34,it.R()<.35?'#ffe7a3':'#5e86a0').rect(x-.012,y,.024,.4,'#fff6e4').rect(x-.12,y+.19,.24,.024,'#fff6e4').rect(x-.16,y-.03,.32,.04,'#fffaf0')}label(k,it,w)},
  stripe(k,it,w){bandsOf(k,it,w,(b,a,c)=>{k.rect(0,a,w,c-a,k.fade(0,a,0,c,tone(b.ink,-.1),b.ink));const n=max(3,round2(w/.42)),s=w/n/2;for(let i=0;i<n;i++)k.rect(s*(i*2+.5),a,s,c-a,'#fff4dd');
      if(c-a>.3){for(let x=0;x<w;x+=.2){k.dot(x+.1,c-.05,.1,tone(b.ink,-.25))}k.rect(0,c-.07,w,.07,tone(b.ink,-.25))}seam(k,b,w)});
    if(it.h>.55&&it.bands[0].y1>.5){const m=w/2;k.fill([[m-.17,-.6],[m+.17,-.6],[m+.17,.25],...Array.from({length:9},(_,i)=>[m+cos(i/8*PI)*.17,.25+sin(i/8*PI)*.17])],'#3a2030')}label(k,it,w)},
  plank(k,it,w){bandsOf(k,it,w,(b,a,c)=>{k.rect(0,a,w,c-a,k.fade(0,a,0,c,tone(b.ink,-.1),b.ink));for(let y=a;y<c;y+=.9){k.rect(0,y+.45,w,min(.45,max(0,c-y-.45)),'#fff8ea')}k.x.globalAlpha=.16;for(let y=a;y<c;y+=.11)k.rect(0,y,w,.014,'#10203a');k.x.globalAlpha=1;seam(k,b,w)});
    for(let y=.62;y+.3<it.h;y+=.95){k.dot(w/2,y,.15,'#fff8ea');k.dot(w/2,y,.11,'#2b6d86');k.dot(w/2-.03,y+.03,.03,'#d7f2f2')}label(k,it,w)},
  bark(k,it,w){bandsOf(k,it,w,(b,a,c)=>{k.rect(-1,a,w+2,c-a,k.fade(-.1,0,w+.1,0,tone(b.ink,-.3),b.ink,tone(b.ink,.1),tone(b.ink,-.25)));seam(k,b,w)});const R=it.R;k.x.globalAlpha=.4;for(let i=0;i<it.h*7+6;i++){const x=R()*w,y=R()*it.h,l=.15+R()*.5;k.line([[x,y],[x+(R()-.5)*.06,y+l]],R()<.5?'#2b1720':'#fff2dc',.022)}k.x.globalAlpha=1;
    if(it.h>.7){const m=w/2;k.fill([[m-.14,-.6],[m+.14,-.6],[m+.14,.2],...Array.from({length:9},(_,i)=>[m+cos(i/8*PI)*.14,.2+sin(i/8*PI)*.14])],'#4a2a22');k.dot(m+.07,.12,.02,'#ffd36b')}for(let y=.8;y+.2<it.h;y+=.85){k.dot(w/2,y,.13,'#fff2dc');k.glow(ring(w/2,y,.095,16),'#ffc65c',.7);k.rect(w/2-.01,y-.1,.02,.2,'#5a3222')}label(k,it,w)},
  glass(k,it,w){bandsOf(k,it,w,(b,a,c)=>{k.rect(0,a,w,c-a,k.fade(0,a,0,c,tone(b.ink,-.28),b.ink));seam(k,b,w)});const n=max(3,round2(w/.27)),s=w/n;for(let y=.1;y+.2<it.h;y+=.3)for(let i=0;i<n;i++){const x=(i+.5)*s,p=rect(x-s*.29,y,x+s*.29,y+.18);if(it.R()<.62)k.glow(p,'#ffd98a',.85);else k.fill(p,'#223a63')}
    for(const x of [.02,w-.05])k.rect(x,-.6,.03,it.h+.6,'#ffffff44');label(k,it,w)}};
const roofArt=(S,c,key,paint)=>S.art(0,0,2.6,2.6,k=>{k.rect(-1,-1,5,5,c);paint?.(k)},50,key);
// What sits on top of each kind of day.
const HAT={
  house(S,b){const c=['#3d4f66','#8c3b32','#4a5a48'][b.n%3],w=b.x1-b.x0,rise=w*.42,s=b.snow?'#f5f9fc':c,sl=roofArt(S,s,'slate'+s,k=>{if(!b.snow)for(let y=0;y<2.6;y+=.13)k.rect(0,y,2.6,.02,tone(c,-.4)).rect(0,y+.02,2.6,.015,tone(c,.2))}),g=S.art(0,0,w,rise,k=>{k.rect(0,0,w,rise,b.top);k.dot(w/2,rise*.38,.12,'#fff6e4');k.dot(w/2,rise*.38,.08,'#46677e');k.line([[0,0],[w/2,rise],[w,0]],b.snow?'#ffffff':'#fff6e4',.13)});
    S.gable(b.x0-.09,b.x1+.09,b.y,rise+.05,b.z0-.02,b.z1+.12,sl,null,b.o);S.card([[b.x0,b.y],[b.x1,b.y],[(b.x0+b.x1)/2,b.y+rise]],g,{...b.o,z:b.z1,du:b.x0,dv:b.y,whole:false});
    if(b.n%2===0){const x=b.x0+w*.74;S.box(x-.1,x+.1,b.y+rise*.2,b.y+rise+.18,b.z0+.2,b.z0+.42,S.art(0,0,.2,1,k=>{k.rect(0,0,.2,1,'#9a4a38');k.rect(0,.88,1,.12,b.snow?'#fff':'#e9d9c0')},84,'chim'+b.snow),roofArt(S,b.snow?'#ffffff':'#33272a','soot'+b.snow),b.o)}return rise+.2},
  tent(S,b){const w=b.x1-b.x0,r=w*.70,m=(b.x0+b.x1)/2,z=(b.z0+b.z1)/2,rise=w*.95,c=b.top,rz=(b.z1-b.z0)*.62,a=S.art(0,0,1,1,k=>{k.rect(0,0,.5,1,c);k.rect(.5,0,.5,1,'#fff4dd');k.rect(0,0,1,.12,'#f5ad17')},60,'gore'+c);
    S.cone(m,z,b.y-.02,r,rise,12,a,b.o,.03,rz);const f=[[0,0],[.5,.14],[0,.28]];put(S,rect(-.02,-.1,.02,.42),k=>k.rect(-1,-1,3,3,'#fff4dd'),{x:m,y:b.y+rise,z,edge:.01,...b.o,key:'peg',whole:true});put(S,f,k=>k.rect(-1,-1,3,3,'#e3402b'),{x:m,y:b.y+rise+.14,z,edge:.02,th:.03,...b.o,key:'pennant'+b.n%2,whole:true});return rise+.45},
  lantern(S,b){const m=(b.x0+b.x1)/2,w=b.x1-b.x0,z=(b.z0+b.z1)/2,d=(b.z1-b.z0)/2;const s=w*.30,red=roofArt(S,'#d8402c','redroof'),glow=S.art(0,0,1,1,k=>{k.glow(rect(0,0,1,1),'#ffe08a',1);for(let i=0;i<=3;i++)k.rect(i/3-.03,0,.06,1,'#fff8ea')},60,'lamp');
    S.box(b.x0-.12,b.x1+.12,b.y,b.y+.12,b.z0-.1,b.z1+.1,S.art(0,0,3,.12,k=>k.rect(0,0,3,1,'#fff8ea'),60,'rail'),roofArt(S,'#fff8ea','railtop'),b.o);
    S.box(m-s,m+s,b.y+.12,b.y+.72,z-d*.55,z+d*.55,S.art(0,0,s*2,.6,k=>{k.glow(rect(0,0,s*2,.6),'#ffe08a',1);for(let i=0;i<=4;i++)k.rect(i/4*s*2-.025,0,.05,.6,'#fff8ea')}),red,b.o);S.cone(m,z,b.y+.72,s*1.35,.5,10,S.art(0,0,1,1,k=>k.rect(0,0,1,1,'#d8402c'),40,'dome'),b.o,.02);return 1.3},
  hut(S,b){const w=b.x1-b.x0,rise=w*.36,c=INK[(b.n*3+1)%9],sl=roofArt(S,c,'hut'+c,k=>{for(let i=0;i<9;i++)k.rect(0,i*.3,2.6,.15,'#fff8ea')}),g=S.art(0,0,w,rise,k=>{k.rect(0,0,w,rise,b.top);k.line([[0,0],[w/2,rise],[w,0]],'#fff8ea',.13)});S.gable(b.x0-.1,b.x1+.1,b.y,rise+.05,b.z0,b.z1+.14,sl,null,b.o);S.card([[b.x0,b.y],[b.x1,b.y],[(b.x0+b.x1)/2,b.y+rise]],g,{...b.o,z:b.z1,du:b.x0,dv:b.y});return rise+.1},
  tower(S,b){const w=b.x1-b.x0,m=(b.x0+b.x1)/2,white=roofArt(S,b.snow?'#ffffff':'#31486e','top'+b.snow),z=(b.z0+b.z1)/2,d=b.z1-b.z0,big=b.h>4;
    const cap=(x0,x1,y,h,z0,z1)=>{const j=S.art(0,0,x1-x0,h,k=>{k.rect(0,0,9,9,k.fade(0,0,0,h,'#dfe9f2','#ffffff'))},60);S.box(x0,x1,y,y+h,z0,z1,j,white,b.o)};
    cap(b.x0-.07,b.x1+.07,b.y,.13,b.z0-.05,b.z1+.07);let y=b.y+.13;
    if(big){for(const [s,h] of [[.72,.55],[.44,.42]]){const q=w*s/2,zz=d*s/2;S.box(m-q,m+q,y,y+h,z-zz,z+zz,S.art(0,0,q*2,h,k=>{k.rect(0,0,9,9,b.top);const n=round2(q*2/.24);for(let i=0;i<n;i++)k.glow(rect((i+.28)/n*q*2,.1,(i+.72)/n*q*2,h-.12),'#ffe19a',.9)}),white,b.o);y+=h;cap(m-q-.05,m+q+.05,y,.09,z-zz-.04,z+zz+.05);y+=.09}
      S.cone(m,z,y,.13,1.25,8,S.art(0,0,1,1,k=>k.rect(0,0,1,1,'#f5ad17'),40,'spire'),b.o,.01);return y+1.25-b.y}
    if(b.n%3===0&&w>.7){S.cone(m,z,y+.22,w*.22,.2,9,S.art(0,0,1,1,k=>k.rect(0,0,1,1,'#f5f9fc'),40,'tankroof'),b.o,.01);S.box(m-w*.17,m+w*.17,y,y+.24,z-.15,z+.15,S.art(0,0,1,.3,k=>{k.rect(0,0,2,2,'#8a5a3c');for(let i=0;i<9;i++)k.rect(i*.11,0,.02,1,'#5b3626')},60,'tank'),white,b.o)}return .55}};

/* ----------------------------------------------------------------- sets */
const deckTop=(S,c,key,paint)=>S.art(-10,0,20,2.2,k=>{k.rect(-10,0,20,3,c);paint?.(k)},40,key);
const cobble=(k,a,b,c,seed)=>{const R=seeded(seed);for(let y=0;y<b;y+=.17)for(let x=-a+(round2(y/.17)%2)*.13;x<a;x+=.26)k.dot(x,y+.08,.115,tone(c,(R()-.5)*.3),.07)};
const SETS={
  // July: the seaside, with a sea that slides.
  sea:{hat:(b)=>b.h>1.6?'lantern':'hut',style:'plank',ground:'#f0cf94',riser(k,r,i){k.rect(-10,0,20,r,k.fade(0,0,0,r,'#d9a45c','#f2cf90'));k.dots(-10,0,20,r,'#b97f3f66',.8,0);const R=seeded(i+3);for(let j=0;j<40;j++)k.dot((R()-.5)*19,R()*r*.7,.05+R()*.05,['#fff4dc','#e8846a','#c98f52'][j%3])},deck:'#f6dba6',tag:'#7b4a20',
    page(k){const f=x=>1.6+.5*sin(x*.6)+.25*sin(x*1.7+1);k.rect(-10,-5.75,20,11.5,k.fade(0,-5.75,0,5.75,'#f7dca4','#f1cd8c'));k.fill([[-10,5.75],...Array.from({length:81},(_,i)=>[-10+i*.25,-f(-10+i*.25)+3.6]),[10,5.75]],'#5cc3cb');
      const R=seeded(4);for(let i=0;i<260;i++)k.dot((R()-.5)*20,-5.7+R()*5,.02+R()*.03,['#dba65e','#fff3d6','#e58e6c'][i%3]);for(const x of [-7.4,6.1])for(let i=0;i<3;i++)k.fill(star(x+i*.9,-4.9+.3*(i%2),.2,.09,5,i),['#e8704f','#f5ad17','#fff3d6'][i])},
    back(S){sky(S,arch(6.7,3.4),['#ffe2ad','#bfe6e4','#6cc4df','#3ba3d0'],(k)=>{k.x.globalAlpha=.32;rays(k,3.6,4.9,14,'#fff6cf',26);k.x.globalAlpha=1;for(const [x,y,w] of [[-6,3.1,2.6],[-2.2,5.4,2.2],[7.3,2.7,2]]){k.fill(cloud(x,y,w,w*.36,seeded(floor(x*9))),'#ffffffd0')}},{seed:6});
      const s=S.bone({x:3.6,y:4.9,z:-3.02}),p=star(0,0,1.45,1.12,20);put(S,p,k=>{k.fill(p,'#f5ad17');k.dot(0,0,1.02,'#ffd552');k.dots(-1.1,-1.1,2.2,1.5,'#ef8a2466',.9,0)},{bone:s,whole:true});S.anim.push(t=>{S.bones[s].rz=t*.12});
      hill(S,-2.95,x=>.9+1.5*exp(-((x+7.6)**2)*.09)+1.0*exp(-((x-8.6)**2)*.12),'#6fae6a',{paint:k=>{k.rect(-10,0,20,.95,'#f4e3c0')}});waves(S,-2.72,.95,.34,'#2f9fc0',1);
      for(const [x,y,z,s] of [[-6.8,5.3,-2.6,.55],[-3.4,6.1,-1.6,.45],[7.2,4.6,-1.4,.5],[.6,5.8,.2,.4]])gull(S,x,y,z,s,x)},
    front(S,g){if(g.empty.includes(0)){waves(S,2.65,.55,.42,'#1b86ad',4);sail(S,-5.4,.62,2.25,.92,'#e3402b',1);sail(S,4.4,.62,2.35,1.12,'#f5ad17',4);waves(S,1.95,.72,.46,'#2496b8',7);sail(S,-.9,.95,1.45,.72,'#12856a',9)}
      waves(S,3.15,.30,.40,'#3cb4c6',2);
      parasol(S,-6.6,4.3,1,'#e3402b');parasol(S,6.4,4.4,1.1,'#2456b8');parasol(S,-3.3,4.75,.9,'#f5ad17');for(const [x,z,s] of [[-5.5,4.5,2],[-4.6,4.85,5],[5.2,4.7,8],[3.4,4.75,11],[-2.2,4.8,14],[7.7,4.5,3]])person(S,x,0,z,s);castle(S,1.5,4.5)}},
  // August: the fairground at the end of the day.
  fair:{hat:()=>'tent',style:'stripe',ground:'#7fb05a',riser(k,r,i){k.rect(-10,0,20,r,k.fade(0,0,0,r,'#a03a35','#d9574a'));for(let x=-10;x<10;x+=.8)k.fill([[x,0],[x+.4,0],[x+.4,r],[x,r]],'#fbe6c4');k.rect(-10,r-.1,20,.1,'#f5ad17');for(let x=-9.9;x<10;x+=.4)k.glow(ring(x,r-.05,.055,10),'#fff0b8',.9)},deck:'#e9c27c',tag:'#7a1f28',
    page(k,snow){k.rect(-10,-5.75,20,11.5,snow?k.fade(0,-5.75,0,5.75,'#f4f8fb','#d3e0ec'):k.fade(0,-5.75,0,5.75,'#86b85c','#5f9a55'));const R=seeded(8);for(let i=0;i<420;i++){const x=(R()-.5)*20,y=(R()-.5)*11.5;k.line([[x,y],[x+(R()-.5)*.1,y+.14]],snow?'#ffffff':i%2?'#a9cf6d':'#4f8a4b',.03)}k.fill([[-1.5,-5.75],[1.5,-5.75],[2.2,5.75],[-2.2,5.75]],'#eacb8f');k.fill([[-10,-4.4],[10,-4.4],[10,-3.3],[-10,-3.3]],'#eacb8f');for(let i=0;i<150;i++)k.dot((R()-.5)*20,-4.4+R()*1.1,.035,INK[i%8])},
    back(S,o){sky(S,arch(6.9,3.3),o.snow?['#ffd08a','#f28f63','#2f7f96','#174f7a','#143c66']:['#ffd9a0','#ffb067','#f0795a','#c9536b'],k=>{k.x.globalAlpha=.25;rays(k,0,0,14,'#fff0b8',30);k.x.globalAlpha=1;for(const [x,y,w] of [[6.6,3.2,2.4],[1.6,5.8,2.6],[-8,2.6,1.8]])k.fill(cloud(x,y,w,w*.33,seeded(floor(x*7+40))),'#ffe9c9c0')},{seed:11});
      wheelRide(S,-5.0,3.55,-2.85,2.45);slide(S,5.6,-2.85);balloon(S,2.5,6.0,-2.5,1,'#2456b8','#fff4dd');balloon(S,8.2,4.9,-2.2,.72,'#12856a','#f5ad17');hill(S,-2.62,x=>.95+.25*sin(x*.9)+.12*sin(x*2.3),o.snow?'#e6eff6':'#4f9a5d');
      bunting(S,-9,3.0,-.2,4.9,-2.45,.8,['#e3402b','#fff4dd','#2456b8','#f5ad17','#12856a'],{});bunting(S,.2,4.9,9,3.0,-2.45,.8,['#f5ad17','#e3402b','#fff4dd','#2fa3bf','#e8708f'],{})},
    front(S,g,o){bunting(S,-9.1,1.75,9.1,1.75,3.0,.35,['#f5ad17','#e3402b','#fff4dd','#2456b8','#e8708f','#12856a'],{});for(const x of [-9.1,9.1])put(S,rect(-.05,0,.05,1.95),k=>k.rect(-1,0,2,3,'#fff4dd'),{x,z:3.0,edge:.02,key:'bpole'});
      carousel(S,-6.6,3.7,1);stall(S,6.3,3.85,'#2456b8');stall(S,3.7,4.3,'#e3402b');if(o?.snow)falling(S,44,flake,{speed:.6,sway:.55,spin:.6,seed:14});for(const [x,z,s] of [[-4.6,4.4,1],[-3.8,4.6,4],[-2.7,4.5,7],[-1.4,4.75,9],[1.2,4.7,12],[2.3,4.6,6],[5.1,4.9,15],[7.9,4.6,18]])person(S,x,0,z,s);balloons(S,-.75,4.35)}},
  // September: back to school.
  street:{hat:()=>'house',style:'brick',ground:'#7e8b99',riser(k,r,i){k.rect(-10,0,20,r,'#c9b7a0');for(let y=0,i=0;y<r;y+=.22,i++)for(let x=-10+(i%2)*.3;x<10;x+=.6)k.rect(x+.02,y+.02,.56,.18,tone('#c4ad92',((x*7+i*3)%3)*.1-.1));k.rect(-10,r-.1,20,.1,'#fbf1dd')},deck:'#d8cbb8',tag:'#28364c',
    page(k,snow){k.rect(-10,-5.75,20,11.5,snow?'#e6eef5':'#8fae7a');const R=seeded(21);if(!snow)for(let i=0;i<300;i++){const x=(R()-.5)*20,y=(R()-.5)*11.5;k.line([[x,y],[x+.03,y+.13]],i%2?'#a8c48c':'#789a68',.03)}k.rect(-10,-4.9,20,1.75,snow?'#8d9bab':'#5d6876');for(let x=-9.6;x<10;x+=1.2)k.rect(x,-4.08,.65,.09,'#fdf3d8');k.rect(-10,-3.2,20,.1,'#fdf3d8').rect(-10,-4.95,20,.1,'#fdf3d8');for(let i=0;i<7;i++)k.rect(-.95+i*.3,-4.85,.17,1.6,'#fdf3d8')},
    back(S,o){const c=o.snow?['#ffe0c8','#c9e2f2','#7fb9e6','#3f86cf']:['#fdf0cf','#c6e4ec','#86c3e2','#559fd0'];sky(S,arch(6.4,3.1),c,k=>{for(const [x,y,w] of [[-6.5,2.8,2.4],[-2.4,5.4,2.6],[4.4,5.0,2.2],[8.2,2.6,1.7]])k.fill(cloud(x,y,w,w*.34,seeded(floor(x*5+60))),'#ffffffd8')},{seed:17});
      school(S,o.snow);for(const [x,h,s] of [[-8.6,2.6,1],[-6.9,3.1,2],[7.0,3.2,3],[8.7,2.5,4]])tree(S,x,0,-2.5,h,o.snow?'#5f7f86':['#e0a02c','#8fae32','#d9772c','#b9b03a'][s-1],s,{snow:o.snow});cloudCard(S,-4.2,5.9,-2.7,2.2,.8,3);cloudCard(S,5.6,5.3,-2.4,1.9,.7,5)},
    front(S,g,o){bus(S,3.72);for(const [x,h,s] of [[-8.3,1.9,5],[8.4,2.0,6],[-3.0,1.35,7],[3.1,1.4,8]].slice(o.few?2:0))tree(S,x,0,3.0,h,o.snow?'#6f8f94':['#e0a02c','#d9772c','#8fae32','#c9582c'][s%4],s+10,{snow:o.snow});
      for(const [x,z,s] of [[-6.2,4.85,1],[-5.5,4.9,2],[-2.3,4.9,4],[-1.5,4.85,5],[2.0,4.9,6],[2.8,4.85,8],[5.4,4.9,9],[6.9,4.8,10]])person(S,x,0,z,s+30,{scarf:o.snow});lamp(S,-4.3,3.15);lamp(S,5.7,3.15)}},
  // October: an owl's wood where the days are tree houses.
  wood:{hat:null,style:'bark',ground:'#8a5a34',riser(k,r,i,snow){k.rect(-10,0,20,r,k.fade(0,0,0,r,snow?'#7d8fa3':'#5b3426',snow?'#cfdbe6':'#8a5232'));const R=seeded(i+30);for(let j=0;j<60;j++)k.dot((R()-.5)*19.5,R()*r*.8,.05+R()*.08,snow?['#6e8094','#a9bacb'][j%2]:['#3f231d','#a8693c','#6d3f2a'][j%3],.05);k.fill(bumps(-10,10,()=>r-.2,.34,.3,R,r+.1).map(q=>[q[0],2*r-.32-q[1]+.3]),snow?'#f7fafc':'#7d9440')},deck:'#8c9a45',snowDeck:'#eef4f8',tag:'#3c1f1c',
    page(k,snow){k.rect(-10,-5.75,20,11.5,k.fade(0,-5.75,0,5.75,snow?'#f4f8fb':'#b8743a',snow?'#d3e0ec':'#74492e'));const R=seeded(31),L=snow?['#dfe9f2','#ffffff','#c5d4e3']:['#e3702b','#f5ad17','#c43d28','#8d3a26','#dc9440'];for(let i=0;i<900;i++){const x=(R()-.5)*20,y=(R()-.5)*11.5,a=R()*TAU;k.fill(move([[0,-.13],[.08,0],[0,.16],[-.08,0]],x,y,1,a),L[i%L.length])}k.x.globalAlpha=.85;k.fill([[-1.2,-5.75],[1.3,-5.75],[.6,-4.1],[2.0,-2.9],[-.4,-3],[-1.1,-4.2]],snow?'#c9d8e6':'#e2b577');k.x.globalAlpha=1},
    back(S,o){const c=o.snow?['#ffe6bd','#ffc0a0','#a9c3e2','#4f8bcf']:['#fff0bd','#fbc765','#f0923f','#d8632f'];sky(S,arch(6.8,3.2),c,k=>{k.dot(-3.4,3.4,1.35,o.snow?'#fff6e6':'#fff3c4');k.x.globalAlpha=.28;rays(k,-3.4,3.4,14,'#fff6d6',28);k.x.globalAlpha=1},{seed:23});
      const back=o.snow?['#6f9cc6','#3f74a5']:['#c9562f','#96352c'];for(let l=0;l<2;l++){const R=seeded(40+l),p=[[-9.4,0],[9.4,0]];let x=9.4;while(x>-9.4){const w=.75+R()*.7,h=(l?1.6:2.5)+R()*.9+(l?.5:1)*(1-(x/9.4)**2);p.push([x,h*.45],[x-w*.18,h*.5],[x-w*.12,h*.68],[x-w*.34,h*.7],[x-w*.5,h],[x-w*.66,h*.7],[x-w*.88,h*.68],[x-w*.82,h*.5],[x-w,h*.45]);x-=w}p.push([-9.4,.6]);const P=p.map(q=>[clamp(q[0],-9.4,9.4),q[1]]);put(S,P,k=>shade(k,P,back[l],{low:-.35}),{z:-2.98+l*.26,ppi:56})}
      owl(S,6.7,3.2,-2.4)},
    front(S,g,o){const cols=o.snow?['#5d8a80','#3f7468','#77a095']:['#e3702b','#f5ad17','#c43d28','#dc9440'];if(o.snow)for(const [x,h,z] of [[-8.4,o.few?1.6:2.5,2.95+(o.few?1:0)],[8.6,o.few?1.6:2.8,2.95+(o.few?.5:0)],[-6.9,1.7,3.6],[6.7,1.8,3.7],[-3.2,1.2,3.5],[3.4,1.3,3.45]])pine(S,x,0,z,h,cols[(h*10|0)%3],1,{snow:1,key:'w'});else for(const [x,h,z,s] of [[-8.4,2.5,2.95,1],[8.2,2.8,2.95,2],[-6.9,1.6,3.7,3],[6.7,1.7,3.75,4]])tree(S,x,0,z,h,cols[s%4],s+50);
      fox(S,-5.0,3.35);shroom(S,3.0,4.6,.8);shroom(S,3.6,4.85,.55);hog(S,5.0,4.75);for(const [x,s] of [[-2.0,3],[-1.35,8]])person(S,x,0,4.75,s+60,{scarf:1});
      falling(S,o.snow?44:40,o.snow?flake:leafy(['#e3702b','#f5ad17','#c43d28','#dc9440','#8d3a26']),{speed:o.snow?.55:.75,sway:.6,spin:o.snow?.5:1.3,seed:3})}},
  // November: a gale. Every day is a wave.
  storm:{hat:null,style:null,ground:'#1d4a63',riser(k,r,i){const c=['#1f6f8b','#195a78','#154a68'][i];k.rect(-10,0,20,r,k.fade(0,0,0,r,tone(c,-.3),c));for(let y=.12;y<r;y+=.24)k.line(Array.from({length:90},(_,q)=>[-10+q*.225,y+.05*sin(q*1.1+y*9)]),tone(c,.3),.03)},deck:'#2c7f97',tag:'#0f3044',
    page(k){k.rect(-10,-5.75,20,11.5,k.fade(0,-5.75,0,5.75,'#2d8398','#123a55'));const R=seeded(41);for(let i=0;i<170;i++){const x=(R()-.5)*20,y=(R()-.5)*11.5,s=.25+R()*.4;k.line(Array.from({length:9},(_,q)=>[x+(q/8-.5)*s*2,y+sin(q/8*PI)*.14]),i%4?'#5fb3bd':'#d9f0ec',.04)}},
    back(S,o){const c=o.snow?['#cfe0ea','#8fb1c9','#52789c','#2f4f78']:['#e8dcae','#94b0a8','#4c7285','#243f5e'];sky(S,arch(6.9,3.6),c,k=>{const R=seeded(9);k.x.globalAlpha=.35;for(let i=0;i<130;i++){const x=(R()-.5)*20,y=R()*7;k.line([[x,y],[x-.28,y-.75]],'#e9f4f4',.025)}k.x.globalAlpha=1},{seed:29,size:2.6,amp:.36});
      for(const [x,y,w,h,s] of [[-6.4,4.5,4.2,1.35,1],[-1.6,6.2,4.6,1.5,2],[3.6,5.8,4.2,1.4,3],[7.6,4.2,3.4,1.2,4]])cloudCard(S,x,y,-2.95+s*.06,w,h,s+70,['#55687c','#3f5268','#4c6076','#5d7186'][s-1],{low:-.4});
      bolt(S,-3.6,5.7,-2.84,1);bolt(S,5.4,5.3,-2.84,2);light(S,-8.0,-2.5);waves(S,-2.62,.9,.6,'#174f6d',5,{wild:2,step:1.2})},
    front(S,g,o){waves(S,3.0,.62,.62,'#2389a0',3,{wild:2,step:1.15});ship(S,5.9,.62,3.4,.92);whale(S,-6.0,3.45);waves(S,3.85,.30,.52,'#3fa5b2',8,{wild:2,step:1.0});boat(S,-2.6,.28,4.25);waves(S,4.55,.06,.36,'#6cc3c6',6,{wild:1.5,step:.8,span:8.8});if(o.snow)falling(S,40,flake,{speed:1.1,sway:1.1,spin:.8,seed:6})}},
  // December: a city in paper snow.
  city:{hat:()=>'tower',style:'glass',snow:1,ground:'#e8f0f7',riser(k,r,i){k.rect(-10,0,20,r,k.fade(0,0,0,r,'#7f97b8','#b9cbe0'));const R=seeded(i+50);k.fill(under(-10,10,x=>r-.16-.08*sin(x*2+i)-.05*sin(x*5.3),.2).map(q=>q[1]===0?[q[0],r+.1]:q),'#ffffff');for(let x=-9.4;x<9.5;x+=.62)if(r>.8)k.glow(rect(x,.18,x+.26,r-.48),'#ffcf7d',.7)},deck:'#fbfdff',tag:'#1c2f55',
    page(k){k.rect(-10,-5.75,20,11.5,k.fade(0,-5.75,0,5.75,'#f7fafd','#c9d9e9'));const R=seeded(51);for(let i=0;i<240;i++)k.fill(star((R()-.5)*20,(R()-.5)*11.5,.05+R()*.08,.03,6,R()),'#ffffff');k.rect(-10,-4.75,20,1.15,'#a9bcd2');for(let x=-9.6;x<10;x+=1.1)k.rect(x,-4.2,.55,.07,'#ffffff');for(const s of [-1,1])for(let i=0;i<26;i++)k.dot(s*2.4+.16*(i%2)-.08,-5.6+i*.44,.05,'#9fb5cc',.09)},
    back(S,o){sky(S,arch(7.0,3.2),['#ffc9a0','#e88f93','#7e79b0','#33508f','#1f3a75'],k=>{const R=seeded(5);for(let i=0;i<130;i++)k.fill(star((R()-.5)*19,2.6+R()*5,.045+R()*.05,.02,4,R()),'#fff6d8');},{seed:37});
      const m=S.bone({x:-5.4,y:5.1,z:-3.0}),mp=ring(0,0,.92,36);put(S,mp,k=>{k.glow(mp,'#fff1c4',.75);for(const [x,y,r] of [[-.3,.2,.2],[.25,-.3,.15],[.35,.35,.1],[-.2,-.45,.1]])k.dot(x,y,r,'#eed9a0')},{bone:m,whole:true});S.anim.push(t=>{S.bones[m].y=5.1+sin(t*.4)*.07});
      for(let l=0;l<2;l++){const R=seeded(60+l),p=[[-9.4,0],[9.4,0]],wins=[];let x=9.4;while(x>-9.39){const w=min(.6+R()*.7,x+9.4),h=(l?1.7:2.7)+R()*1.5+(l?.7:1.5)*(1-(x/9.4)**2);p.push([x,h]);if(R()<.4)p.push([x-w*.4,h],[x-w*.5,h+.55],[x-w*.6,h]);p.push([x-w,h]);wins.push([x-w,w,h]);x-=w;if(w<.05)break}const c=['#5c6aa3','#3d5288'][l];put(S,p,k=>{shade(k,p,c,{low:-.2});for(const [a,w,h] of wins){k.rect(a,h-.1,w,.12,'#f4f8fc');for(let y=.3;y<h-.3;y+=.27)for(let i=.12;i<w-.12;i+=.2)if(R()<.45)k.glow(rect(a+i,y,a+i+.09,y+.14),'#ffd98a',.8)}},{z:-2.98+l*.26,ppi:64})}},
    front(S,g,o){const L=o.few?-.75:0;lights(S,-9.1,2.1+L,-3.1,2.3+L,2.98,.5);lights(S,-3.1,2.3+L,3.1,2.3+L,2.98,.55);lights(S,3.1,2.3+L,9.1,2.1+L,2.98,.5);for(const x of [-9.1,-3.1,3.1,9.1])put(S,rect(-.05,0,.05,2.4+L),k=>k.rect(-1,0,2,3,'#26364f'),{x,z:2.95,edge:.02,key:'lpole'+L});
      pine(S,-8.1,0,3.6,2.3,'#2c7a68',1,{snow:1,key:'c'});pine(S,-6.9,0,4.0,1.6,'#2c7a68',2,{snow:1,key:'c'});pine(S,8.3,0,3.5,2.1,'#2c7a68',3,{snow:1,key:'c'});pine(S,7.2,0,4.1,1.4,'#2c7a68',4,{snow:1,key:'c'});snowman(S,-4.9,4.35);sleigh(S,4.6,4.0);for(const [x,z,s] of [[-3.6,4.6,3],[-2.7,4.75,6],[-1.0,4.8,9],[1.4,4.75,13],[2.3,4.6,16]])person(S,x,0,z,s+90,{scarf:1});falling(S,60,flake,{speed:.6,sway:.55,spin:.6,seed:12,top:10})}}};
/* one-off props */
const parasol=(S,x,z,s,c)=>{const n=9,p=[[-.95,1.25]];for(let i=0;i<=16;i++){const a=PI-i/16*PI;p.push([cos(a)*.95,1.25+sin(a)*.72])}p.reverse();const q=p.map(v=>[v[0]*s,v[1]*s]);put(S,rect(-.03,0,.03,1.9*s),k=>k.rect(-1,0,2,3,'#fff8ea'),{x,z:z-.05,edge:.01,key:'pp'+s});put(S,area(q)>0?q:q.reverse(),k=>{for(let i=0;i<n;i++)k.fill([[0,2.1*s],[(-1.1+i*2.2/n)*s*1.2,.9*s],[(-1.1+(i+1)*2.2/n)*s*1.2,.9*s]],i%2?'#fff8ea':c)},{x,z,key:'pa'+c+s});
  const t=[[-.7,0],[.9,0],[.75,.16],[-.62,.16]];put(S,t,k=>{k.rect(-1,0,3,1,c);for(let i=0;i<6;i++)k.rect(-.7+i*.3,0,.12,1,'#fff8ea')},{x:x+.3,z:z+.22,key:'tw'+c,edge:.03})};
const castle=(S,x,z)=>{const p=[[-.75,0],[.75,0],[.75,.45],[.6,.45],[.6,.62],[.42,.62],[.42,.45],[.2,.45],[.2,.9],[.08,.9],[.08,.8],[-.08,.8],[-.08,.9],[-.2,.9],[-.2,.45],[-.42,.45],[-.42,.62],[-.6,.62],[-.6,.45],[-.75,.45]];put(S,p,k=>{shade(k,p,'#e2ab62');k.fill([[-.12,0],[.12,0],[.12,.2],[0,.32],[-.12,.2]],'#8a5a2c');k.dot(-.5,.25,.05,'#8a5a2c').dot(.5,.25,.05,'#8a5a2c')},{x,z});const f=[[0,0],[.36,.1],[0,.2]];put(S,f,k=>k.rect(-1,-1,3,3,'#e3402b'),{x,y:1.0,z:z+.02,edge:.02,whole:true});put(S,rect(-.015,0,.015,.35),k=>k.rect(-1,0,3,3,'#8a5a2c'),{x,y:.85,z:z-.02,edge:.005})};
const wheelRide=(S,x,y,z,r)=>{const leg=[[-1.25,0],[-1.0,0],[0,y-.3],[1.0,0],[1.25,0],[.16,y+.18],[-.16,y+.18]];put(S,leg,k=>{shade(k,leg,'#2456b8')},{x,z:z-.12});const b=S.bone({x,y,z}),n=12,o=ring(0,0,r,60),holes=[];for(let i=0;i<n;i++){const a=(i+.09)/n*TAU,c=(i+.91)/n*TAU,q=[];for(let j=0;j<=5;j++){const t=mix(a,c,j/5);q.push([cos(t)*r*.9,sin(t)*r*.9])}const m=(a+c)/2;q.push([cos(c)*r*.60,sin(c)*r*.60],[cos(m)*r*.57,sin(m)*r*.57],[cos(a)*r*.60,sin(a)*r*.60]);holes.push(q.reverse());const q2=[];q2.push([cos(a)*r*.5,sin(a)*r*.5],[cos(m)*r*.48,sin(m)*r*.48],[cos(c)*r*.5,sin(c)*r*.5],[cos(m)*r*.14,sin(m)*r*.14]);holes.push(q2.reverse())}
  put(S,o,k=>{k.rect(-3,-3,6,6,'#e3402b');k.line(ring(0,0,r*.95,60),'#f5ad17',.1,true);for(let i=0;i<48;i++){const a=i/48*TAU;k.glow(ring(cos(a)*r*.95,sin(a)*r*.95,.05,10),'#fff3c0',1)}k.dot(0,0,r*.13,'#f5ad17')},{bone:b,whole:true,holes,edge:.05});
  for(let i=0;i<n;i++){const g=S.bone({x,y,z:z+.1}),p=[[-.25,-.42],[.25,-.42],[.3,-.12],[.3,.06],[0,.2],[-.3,.06],[-.3,-.12]],c=INK[i%8];put(S,p,k=>{k.rect(-1,-1,2,2,c);k.rect(-.22,-.12,.44,.14,'#fff4dd');k.rect(-1,-.44,2,.06,'#fff4dd')},{bone:g,whole:true,key:'gon'+i%8,edge:.04});S.anim.push(t=>{const a=t*.16+i/n*TAU,q=S.bones[g];q.x=x+cos(a)*r*.97;q.y=y+sin(a)*r*.97;q.rz=sin(t*1.7+i)*.09})}S.anim.push(t=>{S.bones[b].rz=t*.16})};
const slide=(S,x,z)=>{const p=[[-.95,0],[.95,0],[.55,3.4],[-.55,3.4]];put(S,p,k=>{for(let i=0;i<8;i++)k.rect(-1,i*.5,2,.25,i%2?'#f5ad17':'#e3402b').rect(-1,i*.5+.25,2,.25,'#fff4dd');for(let i=0;i<4;i++)k.line(Array.from({length:12},(_,q)=>[-.95+q*.17,.55+i*.85-q*.05+sin(q/11*PI)*-.12]),'#2456b8',.13)},{x,z});const c=[[-.75,0],[.75,0],[0,1.3]];put(S,c,k=>{for(let i=0;i<6;i++)k.fill([[0,1.3],[-.75+i*.25,0],[-.5+i*.25,0]],i%2?'#fff4dd':'#e3402b')},{x,y:3.35,z:z+.06})};
const balloon=(S,x,y,z,s,c,c2)=>{const b=S.bone({x,y,z,sx:s,sy:s}),p=[];for(let i=0;i<=22;i++){const a=-PI*.36+i/22*PI*1.72;p.push([cos(a)*.95,.55+sin(a)*1.0])}p.push([-.2,-.72],[.2,-.72]);put(S,p,k=>{for(let i=0;i<7;i++){const u=(i-3)/3.5;k.fill([[0,1.6],[u*1.25,.5],[u*.35,-.8],[(u+.29)*.35,-.8],[(u+.29)*1.25,.5]],i%2?c2:c)}k.dots(-1,-.7,2,1.4,'#10203a55',.8,0)},{bone:b,whole:true,key:'bal'+c+c2});const q=[[-.2,-1.25],[.2,-1.25],[.24,-.95],[-.24,-.95]];put(S,q,k=>k.rect(-1,-2,2,2,'#9a6236'),{bone:b,whole:true,key:'bask',edge:.03});for(const d of [-1,1])put(S,[[d*.17-.012,-.97],[d*.17+.012,-.97],[d*.17+.012,-.7],[d*.17-.012,-.7]],k=>k.rect(-1,-2,2,2,'#5a3a24'),{bone:b,whole:true,key:'rp'+d,edge:.004,th:.02});
  S.anim.push(t=>{const w=S.bones[b];w.y=y+sin(t*.6+x)*.16;w.rz=sin(t*.5+x)*.05})};
const carousel=(S,x,z,s)=>{const top=[[-1.5,1.55],[1.5,1.55],[0,2.55]],val=[[-1.5,1.6],...Array.from({length:8},(_,i)=>[[-1.5+i*.375+.09,1.33],[-1.5+i*.375+.28,1.33],[-1.5+(i+1)*.375,1.5]]).flat(),[1.5,1.6]],base=rect(-1.4,0,1.4,.3);put(S,base,k=>{k.rect(-2,0,4,1,'#2456b8');for(let i=0;i<9;i++)k.glow(ring(-1.25+i*.31,.15,.06,10),'#fff0b8',.9)},{x,z:z+.12});
  for(let i=0;i<5;i++){const b=S.bone({x,y:0,z}),p=[[-.3,.55],[-.2,.5],[-.16,.62],[.1,.62],[.16,.48],[.25,.5],[.2,.72],[.3,.95],[.42,.92],[.44,1.02],[.3,1.14],[.16,1.1],[.08,.86],[-.2,.88],[-.34,.72]],c=['#fff4dd','#f5ad17','#e8708f','#2fa3bf','#12856a'][i];put(S,rect(-.02,.2,.02,1.55),k=>k.rect(-1,0,2,2,'#f5ad17'),{bone:b,z:-.03,whole:true,edge:.004,key:'cp'});put(S,p,k=>{k.rect(-1,0,2,2,c);k.rect(-.1,.76,.2,.13,'#e3402b');k.dot(.32,1.03,.025,'#1b2036')},{bone:b,whole:true,key:'horse'+i,edge:.04});S.anim.push(t=>{const a=t*.7+i/5*TAU,q=S.bones[b];q.x=x+sin(a)*1.1;q.z=z+cos(a)*.10-.02;q.y=sin(t*2.6+i*2)*.1})}
  put(S,val,k=>{for(let i=0;i<8;i++)k.rect(-1.5+i*.375,1,.375,1,i%2?'#fff4dd':'#e3402b')},{x,z:z+.2,edge:.04});put(S,top,k=>{for(let i=0;i<8;i++)k.fill([[0,2.55],[-1.5+i*.375,1.5],[-1.5+(i+1)*.375,1.5]],i%2?'#e3402b':'#fff4dd')},{x,z:z+.14})};
const stall=(S,x,z,c)=>{const p=rect(-.9,0,.9,.72),r=[[-1.05,1.35],...Array.from({length:7},(_,i)=>[[-1.05+i*.3+.07,1.2],[-1.05+i*.3+.23,1.2],[-1.05+(i+1)*.3,1.35]]).flat(),[.85,1.85],[-.85,1.85]];for(const d of [-.82,.82])put(S,rect(-.04,0,.04,1.5),k=>k.rect(-1,0,2,2,'#fff4dd'),{x:x+d,z:z-.02,key:'sp',edge:.01});put(S,p,k=>{k.rect(-1,0,2,1,'#fff4dd');for(let i=0;i<5;i++)k.rect(-.9+i*.4,0,.2,1,c);k.rect(-1,.62,2,.1,'#9a6236')},{x,z:z+.12,key:'st'+c});put(S,r,k=>{for(let i=0;i<7;i++)k.fill([[-1.05+i*.3,1.1],[-.75+i*.3,1.1],[-.6+i*.243,1.9],[-.85+i*.243,1.9]],i%2?'#fff4dd':c)},{x,z:z+.18,key:'sr'+c});person(S,x-.1,.25,z,floor(x*3)+20)};
const balloons=(S,x,z)=>{for(let i=0;i<6;i++){const a=(i-2.5)*.26,l=.75+.18*(i%3),b=S.bone({x,y:.55,z:z+.02*i}),c=INK[[0,2,1,4,3,6][i]];put(S,[[-.008,0],[.008,0],[.008,l],[-.008,l]],k=>k.rect(-1,0,2,3,'#fff4dd'),{bone:b,whole:true,edge:.002,th:.015,key:'str'+l});const p=ring(0,l+.2,.17,18,.21);put(S,p,k=>{k.rect(-1,0,2,3,c);k.dot(-.06,l+.27,.04,'#ffffffb0')},{bone:b,whole:true,edge:.02,key:'bl'+i});S.anim.push(t=>{S.bones[b].rz=-a+sin(t*1.1+i)*.06})}};
const school=(S,snow)=>{const w=4.7,h=2.35,p=[[-w,0],[w,0],[w,h],[1.5,h],[1.5,3.3],[.8,3.3],[.8,4.6],[0,5.5],[-.8,4.6],[-.8,3.3],[-1.5,3.3],[-1.5,h],[-w,h]];put(S,p,k=>{k.rect(-5,0,10,6,k.fade(0,0,0,5,'#a8442f','#cf6243'));k.x.globalAlpha=.25;for(let y=0,i=0;y<4.7;y+=.12,i++){k.rect(-5,y,10,.014,'#fff0dc');for(let x=-5+(i%2)*.13;x<5;x+=.26)k.rect(x,y,.014,.12,'#fff0dc')}k.x.globalAlpha=1;for(const y of [.3,1.35])for(let x=-4.3;x<4.5;x+=.72)if(abs(x)>1.1){k.rect(x-.2,y,.4,.66,'#fff4e0');k.rect(x-.16,y+.04,.32,.58,'#5c8ba6').rect(x-.015,y,.03,.66,'#fff4e0').rect(x-.18,y+.33,.36,.03,'#fff4e0')}
    k.rect(-5,h-.13,3.5,.13,snow?'#fff':'#fff4e0').rect(1.5,h-.13,3.5,.13,snow?'#fff':'#fff4e0').rect(-1.5,3.17,3,.13,'#fff4e0');k.fill([[-.8,4.6],[.8,4.6],[0,5.5]],snow?'#fff':'#3d4f66');k.dot(0,3.95,.5,'#fff4e0');k.dot(0,3.95,.42,'#fffdf6');for(let i=0;i<12;i++)k.dot(sin(i/12*TAU)*.34,3.95+cos(i/12*TAU)*.34,.025,'#28364c');k.line([[0,3.95],[-.17,4.08]],'#28364c',.05).line([[0,3.95],[0,4.24]],'#28364c',.035);k.rect(-1.25,2.45,2.5,.42,'#28364c');k.text('School',0,2.65,.36,'#fff4e0',{font:FONT});k.rect(-.42,0,.84,1.25,'#fff4e0').rect(-.35,0,.7,1.15,'#24606e').rect(-.015,0,.03,1.15,'#fff4e0')},{z:-2.85,ppi:70})};
const bus=(S,z)=>{const b=S.bone({x:0,y:0,z}),p=[[-1.55,.2],[1.6,.2],[1.6,.75],[1.25,.85],[1.12,1.32],[1.0,1.38],[-1.45,1.38],[-1.55,1.28]],cu=[-1,-.5,0,.5,1];put(S,p,k=>{k.rect(-2,0,4,2,k.fade(0,.2,0,1.4,'#e8961a','#ffc23a'));for(let i=0;i<5;i++){k.rect(-1.35+i*.46,.82,.36,.36,'#28364c').rect(-1.33+i*.46,.84,.32,.32,'#a7d5e4');k.dot(-1.17+i*.46,.93,.09,SKIN[i%5]);k.rect(-1.26+i*.46,.97,.18,.06,['#2b1c17','#5a3320','#c98a3a'][i%3])}k.rect(-2,.55,4,.05,'#28364c').rect(-2,.42,4,.04,'#28364c');k.text('School bus',-.2,.68,.15,'#28364c');k.dot(1.5,.5,.06,'#fff6d0')},{bone:b,whole:true,cuts:cu});
  for(const x of [-1.0,.95]){const w=S.bone({x:0,y:.2,z:z+.05}),q=ring(0,0,.23,20);put(S,q,k=>{k.rect(-1,-1,2,2,'#28303c');k.dot(0,0,.1,'#e9e3d6');k.rect(-.02,-.1,.04,.2,'#7a7f88')},{bone:w,whole:true,key:'tyre',edge:.02});S.anim.push(t=>{const u=(t*.55)%23-11.5;S.bones[w].x=clamp(u,-7.9,7.9)+x;S.bones[w].rz=-u/.23})}S.anim.push(t=>{const u=(t*.55)%23-11.5;S.bones[b].x=clamp(u,-7.9,7.9);S.bones[b].y=abs(sin(t*7))*.02*(abs(u)<7.9)})};
const lamp=(S,x,z)=>{const p=[[-.13,0],[.13,0],[.04,.16],[.04,1.55],[-.04,1.55],[-.04,.16]],g=[[-.12,1.52],[.12,1.52],[.18,1.9],[0,2.05],[-.18,1.9]];put(S,p,k=>k.rect(-1,0,2,3,'#28364c'),{x,z,key:'lpst',edge:.02});put(S,g,k=>{k.glow(g,'#ffe08a',.9);k.rect(-1,1.88,2,.3,'#28364c')},{x,z:z+.03,key:'lhd',edge:.03})};
const owl=(S,x,y,z)=>{const b=S.bone({x,y,z}),p=[[-.42,-.5],[.42,-.5],[.55,0],[.5,.55],[.42,.9],[.2,.72],[-.2,.72],[-.42,.9],[-.5,.55],[-.55,0]];put(S,p,k=>{shade(k,p,'#8a5a3c');for(let j=0;j<4;j++)for(let i=0;i<5;i++)k.dot(-.34+i*.17+(j%2)*.08,-.35+j*.14,.07,j%2?'#e8c795':'#c99a66');for(const s of [-1,1]){k.dot(s*.2,.45,.2,'#fff2d6');k.dot(s*.2,.45,.11,'#f5ad17');k.dot(s*.2,.45,.06,'#241a1c')}k.fill([[-.06,.38],[.06,.38],[0,.24]],'#f0772a')},{bone:b,whole:true});S.anim.push(t=>{S.bones[b].rz=sin(t*.8)*.05});const br=[[-1.6,-.62],[2.4,-.55],[2.4,-.38],[-1.5,-.48]];put(S,br,k=>k.rect(-3,-2,7,3,'#4a2a22'),{x,y,z:z-.05})};
const fox=(S,x,z)=>{const p=[[-.85,.05],[-.3,0],[.35,0],[.42,.3],[.62,.42],[.86,.5],[.62,.68],[.6,.95],[.45,.78],[.28,.95],[.22,.66],[0,.52],[-.3,.5],[-.55,.32],[-.95,.42],[-1.15,.25]];put(S,p,k=>{shade(k,p,'#e3702b');k.fill([[-1.2,.45],[-.95,.4],[-.92,.12],[-1.2,.1]],'#fff4dd');k.fill([[.4,.32],[.62,.42],[.9,.52],[.6,.56],[.42,.46]],'#fff4dd');k.dot(.52,.63,.03,'#241a1c').dot(.84,.5,.035,'#241a1c');k.rect(.0,0,.45,.07,'#3a1f1c')},{x,z})};
const shroom=(S,x,z,s)=>{const st=[[-.12,0],[.12,0],[.09,.45],[-.09,.45]].map(q=>[q[0]*s,q[1]*s]),c=[[-.45,.4],[.45,.4],...Array.from({length:11},(_,i)=>[cos(i/10*PI)*.45,.44+sin(i/10*PI)*.42])].map(q=>[q[0]*s,q[1]*s]);put(S,st,k=>k.rect(-1,0,2,2,'#fff4dd'),{x,z:z-.05,key:'ss'+s});put(S,c,k=>{shade(k,c,'#d8402c');for(const [a,b,r] of [[-.2,.6,.07],[.1,.7,.08],[.28,.55,.05],[-.03,.5,.045]])k.dot(a*s,b*s,r*s,'#fff4dd')},{x,z,key:'sc'+s})};
const hog=(S,x,z)=>{const p=[[-.4,0],[.36,0],[.52,.1],[.36,.24]];for(let i=0;i<=12;i++){const a=.35+i/12*(PI-.35);p.push([cos(a)*(i%2?.42:.54),.05+sin(a)*(i%2?.38:.5)])}put(S,p,k=>{k.rect(-1,0,2,1,'#5b3a2a');k.fill([[.2,0],[.55,0],[.55,.2],[.3,.3]],'#e8c795');k.dot(.36,.17,.02,'#1b1416').dot(.51,.1,.025,'#1b1416')},{x,z,edge:.03})};
const bolt=(S,x,y,z,s)=>{const b=S.bone({x,y,z}),p=[[.1,0],[-.35,-1.1],[-.02,-1.02],[-.5,-2.5],[.45,-.72],[.1,-.8],[.55,0]].reverse();const q=area(p)>0?p:p.reverse();put(S,q,k=>{k.glow(q,'#ffe25e',1)},{bone:b,whole:true,key:'bolt',edge:.05});S.anim.push(t=>{const u=(t*.37+s*.43)%1,k=T.reduced?1:u<.3?1:u<.36?.2:u<.8?1:.0001;S.bones[b].sy=max(k,.0001);S.bones[b].sx=k>.5?1:max(k,.0001)})};
const light=(S,x,z)=>{const p=[[-1.3,0],[1.3,0],[.9,.8],[.45,1.0],[.3,3.3],[-.3,3.3],[-.45,1.0],[-.95,.7]];put(S,p,k=>{k.rect(-2,0,4,1.05,'#4a4f5c');for(let i=0;i<4;i++)k.rect(-1,1.0+i*.58,2,.3,i%2?'#e3402b':'#e3402b').rect(-1,1.3+i*.58,2,.3,'#fff8ea')},{x,z});const q=[[-.42,3.28],[.42,3.28],[.42,3.42],[.26,3.42],[.26,3.85],[0,4.2],[-.26,3.85],[-.26,3.42],[-.42,3.42]];put(S,q,k=>{k.rect(-1,3,2,2,'#28303c');k.glow(rect(-.22,3.45,.22,3.83),'#ffe25e',1)},{x,z:z+.04})};
const ship=(S,x,y,z,s)=>{const b=S.bone({x,y,z,sx:s,sy:s}),h=[[-1.0,0],[.95,0],[1.5,.95],[1.1,.8],[-.7,.72],[-.8,1.15],[-1.45,1.15]];put(S,h,k=>{shade(k,h,'#7a4a2c');for(let y=.15;y<1.1;y+=.17)k.line([[-1.5,y],[1.5,y]],'#4c2a1c',.025);k.rect(-2,.52,4,.09,'#f5ad17');for(let i=0;i<5;i++)k.rect(-.75+i*.36,.28,.15,.14,'#23141a')},{bone:b,whole:true});
  for(const [m,t,w] of [[-.75,2.3,.75],[.05,2.9,.95],[.8,2.2,.7]]){put(S,rect(m-.035,.7,m+.035,t+.35),k=>k.rect(-3,0,6,5,'#4c2a1c'),{bone:b,z:-.05,whole:true,edge:.01});for(let i=0;i<2;i++){const y0=mix(1.15,t,i*.5)+.02,H1=(t-1.15)*.46,v=w*(1-i*.22)/2,p=[[m-v,y0],[m-v*.3,y0+.07],[m+v*.3,y0+.07],[m+v,y0],[m+v*.88,y0+H1],[m-v*.88,y0+H1]];put(S,p,k=>{shade(k,p,'#fbf0d8',{low:-.18});if(i)k.dot(m,y0+H1*.5,.1,'#e3402b')},{bone:b,z:.02+i*.02,whole:true,edge:.03})}const f=[[m,t+.2],[m+.4,t+.27],[m,t+.36]];put(S,f,k=>k.rect(-3,0,6,5,'#e3402b'),{bone:b,whole:true,edge:.01,th:.03})}
  S.anim.push(t=>{const q=S.bones[b];q.rz=sin(t*1.0)*.14;q.y=y+sin(t*1.0+1.1)*.14;q.x=x+sin(t*.3)*.3})};
const boat=(S,x,y,z)=>{const b=S.bone({x,y,z}),h=[[-.6,0],[.55,0],[.8,.35],[-.8,.35]];put(S,h,k=>{shade(k,h,'#f5ad17');k.rect(-1,.26,2,.05,'#fff8ea')},{bone:b,whole:true});person(S,0,.2,-.05,44,{h:.7,at:{bone:b,whole:true}});S.anim.push(t=>{const q=S.bones[b];q.rz=sin(t*1.4+2)*.13;q.y=y+sin(t*1.4)*.09})};
const whale=(S,x,z)=>{const b=S.bone({x,y:0,z}),p=[[-.18,0],[.18,0],[.14,.8],[.5,1.25],[1.05,1.35],[.55,1.68],[.1,1.5],[0,1.36],[-.1,1.5],[-.55,1.68],[-1.05,1.35],[-.5,1.25],[-.14,.8]];put(S,p,k=>{shade(k,p,'#31506e');k.line([[0,.2],[0,1.2]],'#5c7f9c',.03)},{bone:b,whole:true});S.anim.push(t=>{const q=S.bones[b];q.rz=sin(t*.7)*.12;q.y=-.1+sin(t*.7+1)*.22})};
const snowman=(S,x,z)=>{const p=[];for(let i=0;i<=14;i++){const a=-1.1+i/14*2.35;p.push([cos(a)*.42,.4+sin(a)*.42])}for(let i=0;i<=16;i++){const a=-.75+i/16*(PI+1.5);p.push([cos(a)*.27,1.0+sin(a)*.27])}for(let i=0;i<=14;i++){const a=PI-1.25+i/14*2.35;p.push([cos(a)*.42,.4+sin(a)*.42])}put(S,p,k=>{shade(k,p,'#ffffff',{low:-.12});k.dot(-.09,1.06,.03,'#1b2036').dot(.09,1.06,.03,'#1b2036');k.fill([[0,1.0],[.28,.94],[0,.92]],'#f0772a');k.rect(-.24,.72,.48,.09,'#e3402b');for(const y of [.55,.4,.25])k.dot(0,y,.03,'#1b2036')},{x,z,edge:.03});const h=[[-.32,1.2],[.32,1.2],[.32,1.26],[.18,1.26],[.18,1.56],[-.18,1.56],[-.18,1.26],[-.32,1.26]];put(S,h,k=>{k.rect(-1,1,2,1,'#1b2036');k.rect(-1,1.27,2,.07,'#e3402b')},{x,z:z+.03,edge:.02})};
const sleigh=(S,x,z)=>{const b=S.bone({x,y:0,z}),p=[[-.7,.12],[.7,.12],[1.0,.3],[.9,.36],[.65,.24],[.6,.35],[.72,.75],[.5,.78],[.3,.5],[-.35,.5],[-.6,.95],[-.8,.9],[-.6,.3]];put(S,p,k=>{shade(k,p,'#e3402b');k.line([[-.7,.15],[.7,.15],[.95,.32]],'#f5ad17',.05);k.line([[-.5,.42],[.45,.42]],'#f5ad17',.03)},{bone:b,whole:true});for(const [a,h,c] of [[-.25,.45,'#12856a'],[.12,.32,'#f5ad17'],[-.02,.62,'#2456b8']]){const q=rect(a-.16,.42,a+.16,.42+h);put(S,q,k=>{k.rect(-1,0,2,2,c);k.rect(a-.03,0,.06,2,'#fff8ea')},{bone:b,z:-.05-h*.05,whole:true,edge:.03})}S.anim.push(t=>{S.bones[b].x=x+sin(t*.25)*.5})};
/* -------------------------------------------------------------- spreads */
const NICE=[1,1.5,2,2.5,3,4,5,6,7.5,8,10];
const unitFor=(most,tall)=>{const raw=most/tall;let p=10**floor(Math.log10(raw));for(let k=0;k<2;k++,p*=10)for(const n of NICE)if(n*p>=raw*.9999)return n*p;return raw};
const say=n=>n>=1e9?`${+(n/1e9).toFixed(2)} billion`:n>=1e6?`${+(n/1e6).toFixed(2)} million`:Math.round(n).toLocaleString('en-US');
const WINTER=m=>m===11||m<2,MONTHSET=['city','storm','street','street','sea','fair','sea','fair','street','wood','storm','city'];
const monthOf=d=>new Date(d*864e5).getUTCMonth();
// The plan of the book: a spread for each month, week or day, then one for everything.
const planBook=P=>{
  const dated=P.last-P.from>330?{year:'numeric'}:{};   // over a year of days, so months and dates carry their year
  const order=[...P.sessions].sort((a,b)=>b.t-a.t),rank=new Map(order.map((s,i)=>[s.k,i])),pages=[];
  const add=(set,title,short,groups,days,from,to,o={})=>{const t=days.reduce((a,g)=>a+g.t,0),c=days.reduce((a,g)=>a+g.c,0);pages.push({kind:'set',set,title,short,days,items:groups,t,c,from,to,...o})};
  if(P.key==='week'){const w=['street','fair','wood'];P.days.forEach((g,i)=>{const list=T.sessionItems(g).length&&[...groupBy(g.rows,r=>r.s)].map(([k,rows])=>({k,t:rows.reduce((a,r)=>a+r.t,0),c:rows.reduce((a,r)=>a+r.c,0),rows})).sort((a,b)=>b.t-a.t).slice(0,9);
      const mid=[];list.forEach((s,j)=>j%2?mid.push(s):mid.unshift(s));                      // the biggest stands in the middle
      add(i===P.days.length-1?'city':w[i%3],T.date(g.k,{weekday:'long',month:undefined,day:undefined}),T.date(g.k,{weekday:'short',month:undefined,day:undefined}),mid,[g],g.k,g.k,{few:true,by:'session',of:new Set(g.rows.map(r=>r.s)).size,snow:WINTER(monthOf(g.k))})})}
  else if(P.key==='month'){const w=['wood','fair','street'];P.weeks.forEach((g,i)=>{const a=max(g.k,P.from),b=min(g.k+6,P.last),days=P.days.filter(d=>d.k>=a&&d.k<=b),slots=[];for(let k=a;k<=b;k++)slots.push(P.days.find(d=>d.k===k)||{k,t:0,c:0,rows:[]});
      add(i===P.weeks.length-1?'city':w[i%3],a===b?T.date(a):T.date(a)+' to '+T.date(b,{month:monthOf(a)===monthOf(b)?undefined:'short'}),T.date(a),slots,days,a,b,{few:true,by:'day',snow:WINTER(monthOf(a))})})}
  else{const m=new Map();for(const d of P.days){const q=new Date(d.k*864e5),k=q.getUTCFullYear()*12+q.getUTCMonth();(m.get(k)||m.set(k,[]).get(k)).push(d)}
    for(const [k,days] of m){const a=Date.UTC(k/12|0,k%12,1)/864e5,b=Date.UTC(k/12|0,k%12+1,0)/864e5;add(MONTHSET[k%12],T.date(a,{month:'long',day:undefined}),T.date(a,{day:undefined}),days,days,max(a,P.from),min(b,P.last),{by:'day',first:a,snow:WINTER(k%12),full:T.date(a,{month:'long',day:undefined,...dated}),brief:T.date(a,{day:undefined,...dated})})}}
  pages.push({kind:'sum',title:T.tok(P.tokens),short:'All',days:P.days,parts:pages.slice(),items:order.slice(0,8),t:P.tokens,c:P.cost,from:P.from,to:P.last});
  return{pages,order,rank}};
const groupBy=(l,f)=>{const m=new Map();for(const r of l){const k=f(r);(m.get(k)||m.set(k,[]).get(k)).push(r)}return m};
const bandsFor=(rows,rank,unit,most=7)=>{const l=[...groupBy(rows,r=>r.s)].map(([s,q])=>({s,t:q.reduce((a,r)=>a+r.t,0)})).sort((a,b)=>b.t-a.t),out=[];let y=0;l.forEach((q,i)=>{const h=q.t/unit;if(i>=most||i&&h<.025){const b=out[out.length-1];if(b.rest){b.y1+=h;b.t+=q.t}else out.push({sess:9999,ink:'#d9cfb8',name:'Others',y0:y,y1:y+h,t:q.t,rest:1})}else out.push({sess:rank.get(q.s),ink:inkOf(rank.get(q.s)),name:T.name(q.s),y0:y,y1:y+h,t:q.t});y+=h});return out};

// One day as a paper building, tree or wave.
const raiseDay=(S,set,it,x0,x1,r,z0,z1,o)=>{
  const w=x1-x0,m=(x0+x1)/2,b=S.bone({x:0,y:-it.h-3,z:0,clip:r+.002}),h=it.h,id=o.id,at={bone:b,id};let hat=0;const R=it.R;
  if(set==='storm'){                                                                              // a wave in three layers, with its crest curling over
    const hw=w*.80,wave=[[-1,-.5],[1,-.5],[1,0],[.66,.12],[.46,.30],[.36,.52],[.37,.70],[.47,.79],[.60,.76],[.70,.68],[.71,.80],[.60,.92],[.38,.99],[.12,1],[-.14,.93],[-.36,.76],[-.54,.52],[-.72,.26],[-.88,.09],[-1,0]],d=o.n%2?-1:1;
    const poly=wave.map(q=>[q[0]*hw,q[1]<0?q[1]:q[1]*h]),p=d>0?poly:flip(poly),j=S.art(-hw,-.6,hw*2,h+.7,k=>{k.x.translate(-hw,0);const f={...it};bandsOf(k,f,hw*2,(b,a,c)=>{k.rect(0,a,hw*2,c-a,k.fade(0,a,0,c,tone(b.ink,-.24),tone(b.ink,.06)));for(let y=a+.12;y<c;y+=.24)k.line(Array.from({length:26},(_,i)=>[i*hw*2/25,y+.045*sin(i*1.05+y*7)]),tone(b.ink,.32),.028);if(b.y0>0)k.line(Array.from({length:26},(_,i)=>[i*hw*2/25,b.y0+.03*sin(i*.9)]),'#f4fbfa',.05)});
      const top=p.filter(q=>q[1]>=0).map(q=>[q[0]+hw,q[1]]);k.line(top,'#f4fbfa',min(.2,h*.25+.05));for(let i=0;i<top.length;i++)if(top[i][1]>h*.66)for(let n=0;n<4;n++)k.dot(top[i][0]+(R()-.5)*.3,top[i][1]-R()*.32,.03+R()*.05,'#f4fbfa');k.x.translate(hw,0);const lw=hw*.72;k.x.translate(-hw*.42*d-lw/2,0);if(o.few)label(k,it,lw);k.x.translate(hw*.42*d+lw/2,0)},o.few?70:80);
    [[z0+.05,.90,.05],[(z0+z1)/2,.95,-.04],[z1,1,0]].forEach(([z,s,dx],L)=>{const P=p.map(q=>[q[0]*s,q[1]]);it.bands.forEach((q,i)=>{let c=clip(P,0,1,i?q.y0:-9);if(c&&i<it.bands.length-1)c=clip(c,0,-1,-q.y1);if(c)S.card(move(c,m+dx,r),j,{...at,sess:q.sess,z,du:m+dx,dv:r,whole:m-hw>0||m+hw<0})})});hat=.1}
  else if(set==='wood'){
    const tw=min(w*.62,1.7),j=S.art(0,-.6,tw,h+.7,k=>STYLE.bark(k,it,tw),84);const cols=o.snow?['#86a39b','#6c9088','#9db5b0']:[['#e3702b','#c9532a','#f0923f'],['#f5ad17','#dc8a24','#f8c652'],['#c43d28','#9f3026','#dd6240']][o.n%3];
    let y=0;for(const q of it.bands){S.box(m-tw/2,m+tw/2,r+(y?q.y0:-.5),r+q.y1,z0+.2,z1-.1,null,null,{...at,sess:q.sess});S.box(m-tw/2,m+tw/2,r+(y?q.y0:-.5),r+q.y1,z0+.2,z1-.1,j,null,{...at,sess:q.sess},r);y=1}
    const cw=min(w*1.2,o.few?3.3:1.85)*clamp(.5+h*.32,.5,1),ch=cw*.74,Q=seeded(o.n+5);for(let L=0;L<3;L++){const s=[.92,1,.74][L],p=treeTop(Q,cw*s,ch*s,10),dx=[-.12,.08,-.05][L]*cw,yy=r+h-ch*[.02,.10,.20][L]*(L===2?1:.6);
      put(S,p,k=>{shade(k,p,cols[L]);const E=seeded(L+o.n);k.inside(p,()=>{for(let i=0;i<14;i++){const a=(E()-.5)*cw,b=E()*ch,c=.07+E()*.05;k.fill(move([[0,-c*1.7],[c,0],[0,c*1.7],[-c,0]],a,b,1,E()*3),tone(cols[L],E()<.5?.28:-.2))}if(o.snow)k.fill([...Array.from({length:21},(_,i)=>[(i/10-1)*cw*.6,ch*s*(.72-(i/10-1)**2*.45)+.05*sin(i*2)]),[cw,ch*2],[-cw,ch*2]],'#f7fafc')})},{x:m+dx,y:yy,z:[z0+.12,(z0+z1)/2+.1,z1+.04][L],...at,ppi:62})}hat=ch*.9}
  else{const K=SETS[set],j=S.art(0,-.6,w,h+.7,k=>STYLE[K.style](k,it,w),84);let y=0;for(const q of it.bands){S.box(x0,x1,r+(y?q.y0:-.5),r+q.y1,z0,z1,j,null,{...at,sess:q.sess},r);y=1}
    const topc=it.bands[it.bands.length-1],B={x0,x1,y:r+h,z0,z1,h,n:o.n,top:tone(topc.ink,-.12),snow:o.snow,o:{...at,sess:topc.sess}};S.box(x0,x1,r+h-.01,r+h,z0,z1,null,roofArt(S,B.top,'rt'+B.top),B.o);hat=HAT[K.hat(B)](S,B)}
  return{bone:b,id,h,hat,x0,x1,m,r,z0,z1}};

const buildSet=(P,book,pg)=>{
  const S=new Sheet(),K=SETS[pg.set],marks=[],feet=[],snow=pg.snow||K.snow,o={snow},big=max(...pg.items.map(i=>i.t),1),last=pg.to===P.last&&!pg.few;
  const unit=unitFor(big,pg.few?(pg.by==='session'?8.2:7.6):last?10.4:5.4),tiers=pg.few?[{z:-.55,r:.95,D:2.1,a:-1e9,b:1e9}]:[{z:1.75,r:.42,D:1,a:0,b:9},{z:-.25,r:1.0,D:1,a:10,b:19},{z:-2.25,r:1.6,D:1,a:20,b:40}];
  pg.unit=unit;const g={empty:[]};K.back(S,o);
  tiers.forEach((q,i)=>{
    const slots=[];if(pg.few)pg.items.forEach(it=>slots.push(it));else for(let k=max(pg.first+q.a,pg.from);k<=min(pg.first+q.b,pg.to);k++)slots.push(pg.items.find(d=>d.k===k)||{k,t:0,c:0,rows:[]});
    if(!slots.length){g.empty.push(i);return}
    const n=slots.length,span=pg.few?9.3:[9.35,9.1,8.8][i],sw=min(span*2/n,pg.few?4.4:2.5),z1=q.z+q.D;feet.push([z1,span,.9,q.D]);
    const base=rect(-span,0,span,q.r);put(S,base,k=>{K.riser(k,q.r,i,snow)},{z:z1,ppi:70,edge:.05});
    const top=deckTop(S,snow&&K.snowDeck||K.deck,'deck',null);for(const [a,b] of [[-span,0],[0,span]])S.quad([[a,q.r,z1],[b,q.r,z1],[b,q.r,q.z-.1],[a,q.r,q.z-.1]],[0,1,0],top,[[a,0],[b,0],[b,1],[a,1]],{});
    slots.forEach((it,s)=>{const cx=(s-(n-1)/2)*sw,name=pg.by==='session'?null:String(new Date(it.k*864e5).getUTCDate()),w=min(sw*(pg.set==='storm'?.74:.72),pg.few?2.35:1.55)*(pg.few?clamp(.6+it.t/unit*.8,.6,1):(.94+.12*seeded(it.k)())*clamp(.62+it.t/unit*.6,.62,1));
      if(name){const tw=pg.few?1.7:.62,th=pg.few?.56:.40,p=rect(-tw/2,0,tw/2,th),wd=pg.few?T.date(it.k,{weekday:'short',month:undefined}).replace(/^(\d+) (\w+)$/,'$2 $1'):name;put(S,p,k=>{k.rect(-2,0,4,2,it.t?'#fffaf0':'#e9e0cf');k.text(wd,0,th*.48,th*.72,it.t?K.tag:tone(K.tag,.5),{font:SANS})},{x:cx,y:q.r-th*.72,z:z1+.05,ppi:110,edge:.03,th:.05,id:s+1+i*40})}
      if(!it.t)return;
      const R=seeded(floor(it.t%99991)+s),u=pg.by==='session'?[{sess:book.rank.get(it.k),ink:inkOf(book.rank.get(it.k)),name:T.name(it.k),y0:0,y1:it.t/unit,t:it.t}]:bandsFor(it.rows,book.rank,unit),h=max(it.t/unit,.02);u[u.length-1].y1=h;
      const inset=pg.few?[.35,.25]:[.12,.14],m=raiseDay(S,pg.set,{h,bands:u,R,drop:pg.set==='wood'?pg.few?.8:.42:0},cx-w/2,cx+w/2,q.r,q.z+inset[0],z1-inset[1],{id:s+1+i*40,n:s+i*3,few:pg.few,snow});
      marks.push({...m,it,t:it.t,k:pg.by==='session'?pg.from:it.k,sess:pg.by==='session'?book.rank.get(it.k):-1,tier:i,cx,big:it.t===big})})});
  // A thin spread gets a little company between its few buildings.
  if(pg.few&&pg.items.length<5&&pg.set!=='fair')for(let i=0;i<=pg.items.length;i++){const sw=min(18.6/pg.items.length,4.4),x=(i-pg.items.length/2)*sw,q=tiers[0];for(const [dx,h,dz] of [[-.35,1.25,.45],[.4,.9,.8]])if(abs(x+dx)<9)pg.set==='street'?tree(S,x+dx,q.r,q.z+dz,h,snow?'#6f8f94':'#8fae32',i+20,{snow}):pine(S,x+dx,q.r,q.z+dz,h,'#3f7468',1,{snow,key:'gap'})}
  marks.sort((a,b)=>pg.by==='session'?a.t-b.t:a.k-b.k);
  // Flags name the sessions: the busiest three, each on its own best day (every session, when a spread is one day).
  const by=[...groupBy(pg.days.flatMap(d=>d.rows),r=>r.s)].map(([s,l])=>({s,t:l.reduce((a,r)=>a+r.t,0),best:l.reduce((a,r)=>r.t>a.t?r:a)})).sort((a,b)=>b.t-a.t),used=new Map();
  if(pg.by==='session')marks.slice().sort((a,b)=>a.cx-b.cx).forEach((m,i,l)=>{if(m.big)return;banner(S,m.m,m.r+m.h,m.z0+.3,T.name(m.it.k),inkOf(m.sess),{bone:m.bone,id:m.id,sess:m.sess,free:1,pole:m.hat+.2,dir:m.m>0?1:-1,big:l.length>6?.86:1})});
  else for(const q of by.slice(0,pg.few?2:3)){const m=marks.find(m=>m.k===q.best.d);if(!m)continue;const n=used.get(m)||0;used.set(m,n+1);const rk=book.rank.get(q.s),dir=m.m>6||m.m<0&&m.m>-6?-1:1,z=m.hat>1.5?m.z1+.06:(m.z0+m.z1)/2;let pole=(m.hat>1.5?.62:m.hat+.16)+n*.86;
    // Seen from the reader's chair, a flag has to clear whatever stands in front of it.
    for(const f of marks)if(f!==m&&f.z1>m.z0&&abs(f.m-m.m-dir*1.1)<1.9)pole=max(pole,min((f.r+f.h+min(f.hat,2.4)-(f.z1-z)*.52)-(m.r+m.h),pole+2.2));
    banner(S,m.m+(m.hat>1.5?dir*.62:0),m.r+m.h,z,T.name(q.s),inkOf(rk),{bone:m.bone,id:m.id,sess:rk,pole,free:1,dir,big:pg.few?1.25:1.12})}
  const tt=title(S,pg.title,-9.3,5.1,.98,pg.few?7:5.9);S.keep=[-9.6,-9.1+tt.w];K.front(S,g,{...o,few:pg.few});feet.push([3.05,9.2,.5,.1],[-3.2,9.7,.8,.1]);
  return finishSpread(S,pg,k=>K.page(k,snow),{marks,feet,sessions:by.slice(0,12).map(q=>({s:q.s,t:q.t,rank:book.rank.get(q.s)})),fit:[[0,7.2,-3.2],[-6,5.8,-4],[6,5.8,-4],...marks.map(m=>[m.m,m.r+m.h+m.hat+.1,(m.z0+m.z1)/2]),...(S.flags||[])]})};
// The name of the spread, cut out with a knife and stood along the front.
const title=(S,text,x,z,h,most,c='#e3402b',mid)=>{let L=letters(text,h);if(L.w>most)L=letters(text,h*=most/L.w);const x0=mid?x-L.w/2:x,low=Math.min(0,...L.outs.map(l=>bounds(l.p)[1])),up=low<-.02?.02-low:0;
  // Letters with tails stand on a low step, so that a y does not lose its tail in the page.
  if(up)put(S,rect(-.16,0,L.w+.16,up+.16),k=>{k.rect(-1,-1,40,4,'#fdf3dd');k.rect(-1,up+.07,40,1,tone(c,.1))},{x:x0,z:z-.24,th:.05});for(const l of L.outs)for(const [dz,th,col] of [[-.10,.16,null],[.02,.05,c]])put(S,l.p,k=>{k.rect(-1,-2,40,9,col||'#fffaf0');if(col)k.dots(-.5,-.1,L.w+1,h*.8,tone(c,-.4)+'88',.8,0,.075)},{x:x0,y:up,z:z+dz,th,holes:l.holes,edge:col?.05:0,ppi:90});return{w:L.w,h}};

const buildSum=(P,book,pg)=>{
  const S=new Sheet(),unit=unitFor(P.tokens,P.key==='week'?11.8:12.6),marks=[],feet=[],tiers=[],n=pg.parts.length;pg.unit=unit;
  // Two pleated fans that open like a tail.
  const fan=(z,r,count,cols,seed)=>{for(let i=0;i<count;i++){const a=(i+.5)/count*PI,hw=PI/count*.56,b=S.bone({x:0,y:0,z:z-(i%2)*.05,rz:0}),R=r*(i%2?.93:1)*(1-.10*cos(a)**2),p=[[-.02,.2],[.02,.2],[sin(hw)*R,cos(hw)*R],...Array.from({length:7},(_,q)=>{const u=mix(hw,-hw,(q+1)/8);return[sin(u)*(R+.42*sin((q+1)/8*PI)),cos(u)*(R+.42*sin((q+1)/8*PI))]}),[-sin(hw)*R,cos(hw)*R]],c=cols[i%cols.length];
      put(S,p,k=>{k.rect(-2,0,4,14,k.fade(0,0,0,R,tone(c,-.3),c));k.dots(-1.2,R*.45,2.4,R*.55,tone(c,.4)+'aa',0,.75,.11);k.line([[0,0],[0,R]],tone(c,-.35),.02);k.dot(0,R-.28,.17,cols[(i+1)%cols.length]);k.dot(0,R-.28,.08,'#fff4dd')},{bone:b,whole:true,ppi:46,key:'fan'+seed+i%(cols.length*2)+(abs(cos(a))*20|0),edge:.06,th:.035});
      S.anim.push((t,dt,up,open)=>{const k=smooth(.25,.97,open);S.bones[b].rz=(a-PI/2)*k+sin(t*.6+i*.3)*.004})}};
  fan(-3.15,9.3,34,['#f5ad17','#fff1d2','#e3402b','#fff1d2'],1);fan(-2.92,6.6,26,['#2456b8','#2fa3bf','#12856a','#fff1d2'],2);
  // The tower: a storey for every month, week or day, sliding out of the one below like a telescope.
  let y=.55;const base=rect(-9.2,0,9.2,.55);put(S,base,k=>{k.rect(-10,0,20,1,k.fade(0,0,0,.55,'#16305c','#2456b8'));for(let x=-9;x<9.2;x+=.6)k.fill(star(x,.27,.12,.05,5),'#f5ad17')},{z:1.35,ppi:70});const dk=S.art(-10,0,20,1,k=>{k.rect(-10,0,20,1,'#fbeecb');for(let x=-10;x<10;x+=.5)k.rect(x,0,.25,1,'#f3dca6')},40);for(const [a,b] of [[-9.2,0],[0,9.2]])S.quad([[a,.55,1.35],[b,.55,1.35],[b,.55,-2.6],[a,.55,-2.6]],[0,1,0],dk,[[a,0],[b,0],[b,1],[a,1]],{});feet.push([1.35,9.2,1,3.9]);
  pg.parts.forEach((q,i)=>{
    const h=q.t/unit,u=n<2?0:i/(n-1),w=mix(5.0,2.7,u),z0=mix(-2.55,-1.9,u),z1=mix(1.0,-.15,u),bone=S.bone({y:-20,clip:0}),bands=bandsFor(q.days.flatMap(d=>d.rows),book.rank,unit,6),R=seeded(i+3),id=200+i,at={bone,id},K=SETS[q.set],style=STYLE[K.style||'plank'];bands[bands.length-1].y1=h;
    const it={h,bands,R},last=bands[bands.length-1],j=S.art(0,-.6,w,h+.7,k=>{style(k,{...it,bands:bands.map((b,s)=>({...b,name:s===bands.length-1||b.y1>h-.95&&h>1.6||h<1.2?'':b.name})),R},w);if(h>.34){const ph=min(.62,h*.7),py=h>1.6?h-.62:h/2,p=rect(w*.10,py-ph/2,w*.90,py+ph/2);k.fill(p,'#fffaf0');k.line(p,'#16305c',.035,true);k.text(q.title+'  '+T.tok(q.t),w/2,py,ph*.56,'#16305c',{fit:w*.72});if(h>1.6&&last.y1-last.y0>1.5){const q=rect(w*.10,py-1.12,w*.90,py-.5);k.fill(q,'#fdf5e2');k.line(q,tone(last.ink,-.35),.025,true);k.para(last.name,w/2,py-.81,w*.74,.52,'#1c2238',{most:.27})}}},80);
    let yy=0;for(const b of bands){S.box(-w/2,w/2,y+(yy?b.y0:-.5),y+b.y1,z0,z1,j,null,{...at,sess:b.sess},y);yy=1}
    const snow=q.snow||K.snow,topc=snow?'#ffffff':K.ground,top=S.art(-3,0,6,4,k=>k.rect(-3,0,6,4,topc),20,'tt'+topc);S.box(-w/2-.12,w/2+.12,y+h-.07,y+h,z0-.1,z1+.12,S.art(0,0,6,.1,k=>k.rect(0,0,6,1,'#fffaf0'),40,'rim'),top,at);
    // A little of each spread's scenery stands on its step.
    const nw=i<n-1?mix(5.0,2.7,(i+1)/(n-1))/2:0,sx=(w/2+nw)/2,Y=y+h;
    if(i<n-1)for(const d of [-1,1]){const X=d*(sx+.02),Z=z1-.35;if(q.set==='wood')snow?pine(S,X,Y,Z,.95,'#2c7a68',1,{snow:1,key:'s',at}):tree(S,X,Y,Z,1.0,'#e3702b',3,{at,key:'so'});else if(q.set==='city')pine(S,X,Y,Z,.9,'#2c7a68',1,{snow:1,key:'s',at});else if(q.set==='street')tree(S,X,Y,Z,.9,snow?'#6f8f94':'#8fae32',5,{at,snow,key:'st'+snow});else if(q.set==='fair'){const p=[[-.34,0],[.34,0],[.34,.4],[0,.95],[-.34,.4]];put(S,p,k=>{for(let s=0;s<6;s++)k.rect(-.36+s*.12,0,.12,1,s%2?'#fff4dd':'#e3402b')},{x:X,y:Y,z:Z,...at,key:'mt',whole:true})}else{const p=under(-.42,.42,v=>.22+.14*sin(v*9),.06);put(S,p,k=>shade(k,p,'#2f9fc0'),{x:X,y:Y,z:Z+.1,...at,key:'mw',whole:true})}
      if(!q.snow&&i%2===0)person(S,d*(w/2-.22),Y,z1-.12,i*3+d+9,{h:.5,at})}
    if(i===n-1){const p=star(0,1.55,.95,.42,5),s=S.bone({y:-20,clip:0});tiers.star=s;put(S,rect(-.05,-.3,.05,1.0),k=>k.rect(-1,-1,2,3,'#fffaf0'),{bone:s,z:z0+.6,edge:.01});put(S,p,k=>{k.fill(p,'#f5ad17');for(let a=0;a<5;a++){const t=PI/2+a/5*TAU;k.fill([[0,1.55],[cos(t)*.95,1.55+sin(t)*.95],[cos(t+PI/5)*.42,1.55+sin(t+PI/5)*.42]],'#ffd552')}},{bone:s,z:z0+.66,id})}
    tiers.push({bone,h,y,part:q,z0,z1,w,id});y+=h});
  // The biggest sessions stand round it on the same scale, each under its own flag.
  const spots=[-3.65,3.65,-5.35,5.35,-7.0,7.0,-8.5,8.5],tw=1.35;
  pg.items.forEach((s,i)=>{const h=s.t/unit,x=spots[i],c=inkOf(i),bone=S.bone({y:-20,clip:.552}),id=300+i,at={bone,id,sess:i},z0=-.55,z1=.85,R=seeded(i+70),it={h,R,bands:[{y0:0,y1:h,ink:c,name:''}]},st=['glass','brick','stripe','plank','glass','brick','stripe','plank'][i],j=S.art(0,-.6,tw,h+.7,k=>{STYLE[st](k,it,tw);if(h>.3){const ph=min(.40,h*.72),p=rect(.10,.05,tw-.10,.05+ph);k.fill(p,'#fffaf0');k.line(p,tone(c,-.35),.025,true);k.text(T.tok(s.t),tw/2,.05+ph/2,ph*.78,'#1c2238',{fit:tw*.74})}},110);
    S.box(x-tw/2,x+tw/2,.05,.55+h,z0,z1,j,null,at,.55);const B={x0:x-tw/2,x1:x+tw/2,y:.55+h,z0,z1,h:min(h,3),n:i+1,top:tone(c,-.12),snow:0,o:at};S.box(B.x0,B.x1,B.y-.01,B.y,z0,z1,null,roofArt(S,B.top,'rt'+B.top),at);S.box(B.x0-.08,B.x1+.08,B.y,B.y+.12,z0-.05,z1+.08,S.art(0,0,2,.12,k=>k.rect(0,0,2,1,'#fffaf0'),40,'rim2'),roofArt(S,tone(c,.18),'rt2'+c),at);const hat=.12;
    banner(S,x,.55+h,.1,T.name(s.k),c,{bone,id,sess:i,pole:hat+.12,dir:x<0?-1:1,big:i<2?1.25:1.1,free:1});
    const cum=[];let a=0;for(const r of [...s.rows].sort((p,q)=>p.d-q.d)){a+=r.t;cum.push([r.d,a])}
    marks.push({bone,id,h,hat:hat+1.9,x0:x-tw/2,x1:x+tw/2,m:x,r:.55,z0,z1,it:s,t:s.t,sess:i,cum,k:s.rows[0].d})});
  title(S,pg.title,0,4.0,1.9,11,'#e3402b',true);
  for(const [x,z,s] of [[-7.6,3.9,1],[-6.8,4.2,4],[-5.9,3.9,7],[5.9,4.1,9],[6.8,3.9,12],[7.7,4.2,6]])person(S,x,0,z,s+200);
  bunting(S,-9.2,1.7,9.2,1.7,2.35,.5,['#f5ad17','#e3402b','#fff4dd','#2456b8','#12856a'],{});for(const x of [-9.2,9.2])put(S,rect(-.05,0,.05,1.9),k=>k.rect(-1,0,2,3,'#fff4dd'),{x,z:2.35,edge:.02,key:'bpole'});
  feet.push([3.6,4.6,.5,.3],[-2.9,9,.9,.3]);
  const page=k=>{k.rect(-10,-5.75,20,11.5,'#f6dfae');const cols=['#f1c56f','#f6dfae'];for(let i=0;i<48;i++){const a=i/48*TAU,b=(i+1)/48*TAU;k.fill([[0,1.4],[cos(a)*20,1.4+sin(a)*20],[cos(b)*20,1.4+sin(b)*20]],cols[i%2])}const R=seeded(77);for(let i=0;i<260;i++)k.fill(move(rect(-.07,-.035,.07,.035),(R()-.5)*20,(R()-.5)*11.5,1,R()*3),INK[i%9]);k.line(rect(-9.7,-5.45,9.7,5.45),'#e3402b',.07,true);k.line(rect(-9.55,-5.3,9.55,5.3),'#2456b8',.03,true)};
  return finishSpread(S,pg,page,{marks,feet,tiers,sessions:pg.items.map((s,i)=>({s:s.k,t:s.t,rank:i})),fit:[[0,y+2.6,-1.9],[-7,6.6,-4.4],[7,6.6,-4.4],...(S.flags||[])],sum:true})};

// Adds the parts every spread shares (the pull tab and the colour wheel) and lays out the printing.
const finishSpread=(S,pg,page,o)=>{
  const tab=S.bone({x:-1.9,y:-.05,z:H/2}),p=[[-.62,1.2],[-.62,-.9],...Array.from({length:9},(_,i)=>[-.5+cos(PI+i/8*PI/2)*.12,-.98+sin(PI+i/8*PI/2)*.12]),...Array.from({length:9},(_,i)=>[.5+cos(-PI/2+i/8*PI/2)*.12,-.98+sin(-PI/2+i/8*PI/2)*.12]),[.62,1.2]];
  put(S,p,k=>{k.rect(-1,-2,2,4,'#e3402b');k.text('Pull',0,-.62,.34,'#fffaf0');for(const y of [-.28,-.16,-.04])k.rect(-.35,y,.7,.04,'#fffaf0')},{bone:tab,flat:true,page:true,whole:true,th:.05,ppi:110});
  const L=o.sessions,n=max(L.length,1),wheel=S.bone({x:8.75,y:.05,z:4.25}),R=1.42,q=[];for(let i=0;i<96;i++){const a=i/96*TAU;q.push([cos(a)*(R-(i%4===0?.07:0)),sin(a)*(R-(i%4===0?.07:0))])}
  put(S,q,k=>{k.dot(0,0,R,'#fffaf0');for(let i=0;i<n;i++){const a=PI/2-(i+.5)/n*TAU+.02,b=PI/2-(i-.5)/n*TAU-.02,s=[[0,0]];for(let j=0;j<=10;j++){const t=mix(a,b,j/10);s.push([cos(t)*(R-.16),sin(t)*(R-.16)])}k.fill(s,inkOf(L[i]?.rank??20))}k.dot(0,0,.5,'#fffaf0');k.text('Turn',0,-.3,.24,'#1c2238')},{bone:wheel,flat:true,page:true,whole:true,th:.05,ppi:100});
  const cover=[...ring(8.75,-4.25,.16,14)],ptr=[[8.75-.17,-4.25+R-.02],[8.75+.17,-4.25+R-.02],[8.75,-4.25+R-.40]].reverse();put(S,cover,k=>k.rect(0,-9,12,9,'#c98a2b'),{z:.11,flat:true,page:true,whole:true,th:.04,edge:.01});put(S,ptr,k=>k.rect(0,-9,12,9,'#1c2238'),{z:.11,flat:true,page:true,whole:true,th:.04,edge:.03});
  const pc=document.createElement('canvas');pc.width=2048;pc.height=1178;
  const bones=S.bones,anim=S.anim,made=S.finish(4096);made.todo.unshift(()=>{const x=pc.getContext('2d');x.setTransform(102.4,0,0,-102.4,1024,589);const k=pen(x);page(k);const s=102.4;k.line([[-1.9-.66,-5.75],[-1.9-.66,-4.62],[-1.9+.66,-4.62],[-1.9+.66,-5.75]],'#00000030',.04)});
  return{pg,...made,...o,page:pc,bones,anim,tab,wheel,wheelAt:[8.75,4.25,R]}};
// Rows 0 to 2 are the piece's own matrix; row 3 says where the slot it slides through is.
const setBone=(d,i,b)=>{const o=i*16;if(!b){d.set([1,0,0,0,0,1,0,0,0,0,1,0,-99,0,0,0],o);return}
  const a=b.rz||0,p=b.rx||0,y=b.ry||0,ca=cos(a),sa=sin(a),cp=cos(p),sp=sin(p),cy=cos(y),sy=sin(y),X=b.sx??1,Y=b.sy??1,Z=b.sz??1;
  d[o]=(ca*cy-sa*sp*sy)*X;d[o+1]=-sa*cp*Y;d[o+2]=(ca*sy+sa*sp*cy)*Z;d[o+3]=b.x||0;d[o+4]=(sa*cy+ca*sp*sy)*X;d[o+5]=ca*cp*Y;d[o+6]=(sa*sy-ca*sp*cy)*Z;d[o+7]=b.y||0;d[o+8]=-cp*sy*X;d[o+9]=sp*Y;d[o+10]=cp*cy*Z;d[o+11]=b.z||0;d[o+12]=b.clip??-99;d[o+13]=0};
// The front board: the title and a foil sunburst with a ray for every day, as long as its tokens.
const paintCover=(c,P)=>{const x=c.getContext('2d'),s=c.width/10.3;x.fillStyle='#8b2620';x.fillRect(0,0,c.width,c.height);x.setTransform(s,0,0,-s,0,c.height);const k=pen(x),Hh=12.1,foil=f=>{x.globalCompositeOperation='destination-out';f('rgba(0,0,0,.5)');x.globalCompositeOperation='source-over'};
  const of=new Map(P.days.map(g=>[g.k,g.t])),rays=max(1,ceil(24/(P.last-P.from+1))),days=[];for(let d=P.from;d<=P.last;d++)for(let i=0;i<rays;i++)days.push(of.get(d)||0);const most=max(...days),n=days.length;   // a few days get several rays each, or the sun would be a slab
  foil(o=>{k.line(rect(.5,.5,9.8,Hh-.5),o,.07,true);k.line(rect(.68,.68,9.62,Hh-.68),o,.025,true);
    k.text(T.tok(P.tokens),5.15,9.35,2.35,o,{font:FONT,fit:7.9});k.text('A pop-up book of your tokens',5.15,7.85,.52,o,{fit:7.6});
    const cx=5.15,cy=2.2;days.forEach((t,i)=>{const a=PI-(i+.5)/n*PI,hw=PI/n*.36,r=1.55+3.0*sqrt(t/most)*0+3.0*t/most;k.fill([[cx+cos(a-hw)*1.45,cy+sin(a-hw)*1.45],[cx+cos(a-hw)*r,cy+sin(a-hw)*r],[cx+cos(a+hw)*r,cy+sin(a+hw)*r],[cx+cos(a+hw)*1.45,cy+sin(a+hw)*1.45]],o)});
    k.fill(Array.from({length:33},(_,i)=>[cx+cos(i/32*PI)*1.2,cy+sin(i/32*PI)*1.2]),o);k.rect(1.2,cy-.12,7.9,.06,o);k.text(P.last-P.from>330?T.range(P.from,P.last):P.from===P.last?T.date(P.last,{year:'numeric'}):`${T.date(P.from)} to ${T.date(P.last,{year:'numeric'})}`,5.15,1.45,.42,o,{fit:7})});x.setTransform(1,0,0,1,0,0)};
// What a paper engineer leaves lying about: a pencil, scissors, thread and offcuts in the colours of the book.
const deskThings=book=>{const v=[],n=[],c=[],u=[],ix=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),p=new THREE.Vector3(),q=new THREE.Vector3(),one=new THREE.Vector3(1,1,1);
  const add=(g,x,y,z,rx,ry,rz,col,sp=0,gl=20,s=one)=>{const L=T.lin(col),b=v.length/3,P=g.attributes.position,Nn=g.attributes.normal;M.compose(p.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),s);const m=new THREE.Matrix3().getNormalMatrix(M);for(let i=0;i<P.count;i++){p.fromBufferAttribute(P,i).applyMatrix4(M);q.fromBufferAttribute(Nn,i).applyMatrix3(m).normalize();v.push(p.x,p.y,p.z);n.push(q.x,q.y,q.z);c.push(L.r,L.g,L.b);u.push(sp,gl)}if(g.index)for(const i of g.index.array)ix.push(b+i);else for(let i=0;i<P.count;i++)ix.push(b+i);g.dispose()};
  const flat=(poly,y,th=.03)=>{const s=new THREE.Shape(poly.map(a=>new THREE.Vector2(a[0],a[1]))),g=new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:false});return g.rotateX(-PI/2)};
  // Offcuts, scattered round the edges of the lamp light.
  const R=seeded(12),spots=[[-13.2,5.4],[-14.6,3.2],[-12.4,8.1],[13.4,6.2],[14.9,4.4],[12.8,8.4],[-15.2,-2.2],[15.6,-1.0],[-9.4,9.2],[8.9,9.6],[16.4,7.6],[-16.6,7.4],[4.6,9.4],[-5.2,9.8],[-13.6,-6.4],[13.2,-7.6]];
  spots.forEach(([x,z],i)=>{const k=i%4,a=.5+R()*.8,sh=k===0?[[0,0],[a*1.7,0],[a*1.5,a*.5],[a*.2,a*.7]]:k===1?under(-a,a,q=>.35+.2*sin(q*5),.12):k===2?star(0,0,a*.7,a*.32,5,R()*3):ring(0,0,a*.6,20);add(flat(sh),x,.01+i*.002,z,0,R()*6.28,0,inkOf([0,2,3,1,6,5,4,8][i%8]))});
  for(let i=0;i<46;i++){const x=(R()-.5)*34,z=8+R()*4-(R()<.35?18*R():0);if(abs(x)<11&&abs(z)<6.6)continue;add(flat(rect(-.05-R()*.1,-.03,.05+R()*.1,.03)),x,.01,z,0,R()*6,0,['#f6f2e8',INK[i%9]][i%2])}
  // Pencil.
  {const y=.19,a=.32,x=11.9,z=1.6,dx=sin(a),dz=cos(a);const cyl=(r0,r1,l,at,col,sp,gl,seg=6)=>add(new THREE.CylinderGeometry(r0,r1,l,seg).rotateX(PI/2),x+dx*at,y,z+dz*at,0,a,0,col,sp,gl);cyl(.19,.19,5.4,0,'#f0a81c',.35,30);cyl(.03,.19,.75,3.07,'#e6c08c',0,10);cyl(.005,.055,.2,3.52,'#23283a',.2,20);cyl(.2,.2,.42,-2.9,'#b9bec8',1.4,40,14);cyl(.18,.2,.34,-3.26,'#e58a94',0,10,14)}
  // Scissors, open a little.
  {const x=-12.6,z=.4,base=.75;for(const s of [-1,1]){const a=base+s*.17,bl=[[-.02,.0],[.30,.1],[.26,2.0],[.02,3.6],[-.05,3.55]].map(q=>[q[0]*s,q[1]]);add(flat(s>0?bl:bl.reverse(),0,.07),x,.06+(s>0?.07:0),z,0,a,0,'#c3cad4',1.6,34);add(flat([[-.13*s,.2],[.2*s,.2],[.42*s,-1.0],[.10*s,-1.1]].sort(()=>0),0,.09),x,.06+(s>0?.07:0),z,0,a,0,'#c3cad4',1.2,30);add(new THREE.TorusGeometry(.55,.15,8,22).rotateX(PI/2).scale(.85,1,1.25).translate(.5*s,0,1.72),x,.17,z,0,a,0,'#e3402b',.5,30)}add(new THREE.CylinderGeometry(.13,.13,.28,14),x,.16,z,0,0,0,'#8d96a5',1.6,40)}
  // Two reels of thread.
  for(const [x,z,col] of [[13.7,-3.4,'#e3402b'],[14.9,-4.5,'#f5ad17']]){add(new THREE.CylinderGeometry(.62,.62,.13,24),x,.07,z,0,0,0,'#c99a62');add(new THREE.CylinderGeometry(.5,.5,1.05,24),x,.62,z,0,0,0,col,.25,12);add(new THREE.CylinderGeometry(.62,.62,.13,24),x,1.2,z,0,0,0,'#d8ab72')}
  const g=new THREE.BufferGeometry(),F=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s);g.setAttribute('position',F(v,3));g.setAttribute('normal',F(n,3));g.setAttribute('color',F(c,3));g.setAttribute('uv',F(u,2));g.setIndex(v.length/3>65535?new THREE.BufferAttribute(new Uint32Array(ix),1):ix);return g};
/* ---------------------------------------------------------------- world */
// Hiding the names rebuilds the book, so it opens again at the page that was showing.
let carry=null;
WORLDS.push({key:'popup',label:'Pop-up book',bg:'#0d1a33',fg:'#fff6e2',on:'#142647',make(el,P){
  const hid=T.hide,back=carry&&carry.key===P.key&&carry.hide!==T.hide&&performance.now()-carry.at<100&&carry.cur>=0?carry:null;carry=null;
  const dated=P.last-P.from>330?{year:'numeric'}:{},book=planBook(P),PAGES=book.pages,N=PAGES.length,phone=()=>VW<760;let VW=1280,VH=760;
  el.classList.add('popup');
  const S=T.stage(el,{fov:27,shadows:false}),{scene,cam,canvas,r}=S;canvas.style.touchAction='none';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','A pop-up book of token usage');
  T.el('div','shade',null,el);
  const hd=T.el('div','head',null,el),big=T.el('h1','big','',hd),l1=T.el('p','day','',hd),l2=T.el('p','unit','',hd);
  const tools=T.el('div','tools',null,el),idx=T.el('div','leaves',null,tools),more=T.el('div','more',null,tools),tip=T.el('div','tip',null,el);tip.hidden=true;

  /* ----------------------------------------------------------- materials */
  const U=v=>({value:v}),noise=noiseTexture(),LAMP=new THREE.Vector3(-8.5,22,9.5);
  const lampCam=new THREE.PerspectiveCamera(64,1,6,48);lampCam.position.copy(LAMP);lampCam.lookAt(0,1.6,-.6);lampCam.updateMatrixWorld();
  const G={uNoise:U(noise),uDepth:U(null),uShadow:U(new THREE.Matrix4().multiplyMatrices(lampCam.projectionMatrix,lampCam.matrixWorldInverse)),uLamp:U(LAMP),uEye:U(new THREE.Vector3()),uBounce:U(new THREE.Vector3(1,.8,.55)),uNear:U(new THREE.Vector4(6,48,1.5/(2*Math.tan(32*PI/180)),0)),uTime:U(0),uTaps:U(16),uSize:U(new THREE.Vector2(1,1))};
  const depthRT=n=>{const t=new THREE.WebGLRenderTarget(n,n,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter});t.depthTexture=new THREE.DepthTexture(n,n,THREE.UnsignedIntType);t.depthTexture.minFilter=t.depthTexture.magFilter=THREE.NearestFilter;return t};
  const shadowRT=depthRT(min(2048,r.capabilities.maxTextureSize));G.uDepth.value=shadowRT.depthTexture;
  const mat=(v,f,u,o={})=>new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...G,...u},side:THREE.DoubleSide,extensions:{derivatives:true},...o});
  const tex=(c,o={})=>{const t=new THREE.CanvasTexture(c);t.anisotropy=min(8,r.capabilities.getMaxAnisotropy());t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;Object.assign(t,o);return t};
  const casters=[];const cast=(m,depth)=>{m.frustumCulled=false;m.userData.look=m.material;m.userData.depth=depth;casters.push(m);return m};

  /* ------------------------------------------------------------- the desk */
  const desk=new THREE.Mesh(new THREE.PlaneGeometry(160,160).rotateX(-PI/2),mat(SOLID_V,DESK_F,{uBack:U(new THREE.Vector3(...rgb('#0d1a33').map(v=>v/255))),uBook:U(new THREE.Vector4(0,0,10.3,6.05))}));desk.geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(desk.geometry.attributes.position.count*3),3));desk.frustumCulled=false;desk.renderOrder=3;scene.add(desk);   // drawn last: most of it is behind the book, and its shader is not cheap
  const solid=(geo,kind,map,extra={})=>cast(new THREE.Mesh(geo,mat(SOLID_V,SOLID_F,{uKind:U(kind),uLeaves:U(1),uMap:U(map||noise),...extra})),mat(SOLID_V,DEPTH_F,{}));
  const clutter=solid(deskThings(book),0);scene.add(clutter);
  // Cloth boards: the front one carries the title in foil.
  const cc=document.createElement('canvas');cc.width=1024;cc.height=1203;paintCover(cc,P);const coverTex=tex(cc);
  const board=(w,front)=>{const g=new THREE.BoxGeometry(w,BOARD,H+.6).translate(w/2,BOARD/2,0),n=g.attributes.position.count,c=new Float32Array(n*3),u=g.attributes.uv,q=T.lin('#a92f27');for(let i=0;i<n;i++)c.set([q.r,q.g,q.b],i*3);for(let i=0;i<n;i++){const top=g.attributes.normal.getY(i)>.5&&front;if(!top)u.setXY(i,-1,-1);else u.setXY(i,g.attributes.position.getX(i)/w,.5-g.attributes.position.getZ(i)/(H+.6))}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g};
  const coverB=solid(board(10.3,true),2,coverTex),backB=solid(board(10.3,false),2,coverTex),spineB=solid(board(1,false),2,coverTex);scene.add(coverB,backB,spineB);
  const blockGeo=new THREE.BufferGeometry(),BV=new Float32Array(24*3),BN=new Float32Array(24*3),BUv=new Float32Array(24*2);blockGeo.setAttribute('position',new THREE.BufferAttribute(BV,3));blockGeo.setAttribute('normal',new THREE.BufferAttribute(BN,3));blockGeo.setAttribute('uv',new THREE.BufferAttribute(BUv,2));blockGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(72).fill(1),3));blockGeo.setIndex(Array.from({length:6},(_,q)=>[0,1,2,0,2,3].map(i=>i+q*4)).flat());
  const block=solid(blockGeo,1);scene.add(block);

  /* ------------------------------------------------------ building spreads */
  // Pages are cut and printed a little at a time, and only a few are kept, so a phone never holds the whole book.
  const live=new Map(),KEEP=innerWidth<760?3:5;
  const pageGeo=()=>{const nx=36,nz=22,v=[],n=[],u=[],e=[],ix=[];for(const s of [-1,1])for(const lay of [0]){const b=v.length/3;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=s*i/nx*W+(i?0:s*1e-4),z=(j/nz-.5)*H;v.push(x,0,z);n.push(0,1,0);u.push(.5+x/20,.5-z/H);e.push(0)}for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=b+j*(nx+1)+i;ix.push(a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1)}
      const edge=(pts,nn)=>{const b=v.length/3;pts.forEach(p=>{for(const y of [0,-.09]){v.push(p[0],y,p[1]);n.push(...nn);u.push(.5+p[0]/20,.5-p[1]/H);e.push(1)}});for(let i=0;i<pts.length-1;i++){const a=b+i*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}};
      edge(Array.from({length:nz+1},(_,j)=>[s*W,(j/nz-.5)*H]),[1,0,0]);for(const d of [-1,1])edge(Array.from({length:nx+1},(_,i)=>[s*(i/nx*W+1e-4),d*H/2]),[0,0,d])}
    const g=new THREE.BufferGeometry(),A=(a,s)=>new THREE.BufferAttribute(new Float32Array(a),s);g.setAttribute('position',A(v,3));g.setAttribute('normal',A(n,3));g.setAttribute('uv',A(u,2));g.setAttribute('aEdge',A(e,1));g.setIndex(ix);return g};
  const sheetGeo=pageGeo();
  const begin=i=>{if(live.has(i))return live.get(i);const D=(PAGES[i].kind==='sum'?buildSum:buildSet)(P,book,PAGES[i]);
    const nb=D.bones.length,data=new Float32Array(nb*16),bt=new THREE.DataTexture(data,4,nb,THREE.RGBAFormat,THREE.FloatType);bt.minFilter=bt.magFilter=THREE.NearestFilter;
    const V3=()=>new THREE.Vector3(),fold={uBl:U(V3()),uBr:U(V3()),uC:U(V3()),uO:U(V3()),uUl:U(V3()),uUr:U(V3()),uNl:U(V3()),uNr:U(V3()),uCurlL:U(new THREE.Vector4(0,0,4,0)),uCurlR:U(new THREE.Vector4(0,0,4,0))};
    const map=tex(D.canvas),pm=tex(D.page),pick={uPick:U(-1),uHover:U(0),uBones:U(bt),uBoneN:U(nb)},feet=Array.from({length:8},(_,k)=>new THREE.Vector4(...(D.feet[k]||[0,0,0,0])));
    const pop=cast(new THREE.Mesh(D.geo,mat(POP_V,PAPER_F,{...fold,...pick,uMap:U(map),uSize:U(new THREE.Vector2(D.canvas.width,D.canvas.height))})),mat(POP_V,DEPTH_F,{...fold,...pick})),page=cast(new THREE.Mesh(sheetGeo,mat(PAGE_V,PAGE_F,{...fold,uMap:U(pm),uFeet:U(feet),uUp:U(1)})),mat(PAGE_V,DEPTH_F,{...fold}));
    page.renderOrder=1;scene.add(pop,page);const q={i,D,data,bt,fold,pick,pop,page,map,pm,ready:false,at:0,cut:0,want:0,grow:D.marks.map(()=>({y:0,v:0})),tgrow:(D.tiers||[]).map(()=>({y:0,v:0})),up:0,pickK:0,wheel:0,wheelTo:0,pickN:-1,sess:-1,last:performance.now(),geo:D.geo};
    for(let b=0;b<nb;b++)setBone(data,b,D.bones[b]);live.set(i,q);return q};
  const print=(q,budget)=>{const t0=performance.now();while(q.at<q.D.todo.length&&performance.now()-t0<budget)q.D.todo[q.at++]();if(q.at>=q.D.todo.length&&!q.ready){q.ready=true;q.map.needsUpdate=q.pm.needsUpdate=true;q.D.todo.length=0}};
  const need=i=>{const q=begin(i);if(!q.ready)print(q,1e9);q.last=performance.now();return q};
  const drop=q=>{for(const m of [q.pop,q.page]){scene.remove(m);casters.splice(casters.indexOf(m),1);m.userData.look.dispose();m.userData.depth.dispose()}q.geo.dispose();q.map.dispose();q.pm.dispose();q.bt.dispose();q.D.canvas.width=q.D.page.width=1;live.delete(q.i)};
  // Quietly prepares the neighbours, but not while things are still standing up: cutting out a page can cost a frame.
  const ahead=()=>{const now=live.get(cur);if(now&&now.cut<1&&!now.pulled)return;
    for(const i of [cur+1,cur-1,cur+2]){if(i<0||i>=N)continue;const q=live.get(i);if(q?.ready)continue;if(!q){begin(i);return}print(q,5);return}
    if(live.size>KEEP){const l=[...live.values()].filter(q=>q.i!==lo&&q.i!==hi&&abs(q.i-cur)>1).sort((a,b)=>a.last-b.last);if(l[0])drop(l[0])}};

  /* ---------------------------------------------------------- the binding */
  // lo and hi are the two spreads either side of the leaf in the air (-1 is the closed cover); f is how far it has turned.
  let cur=0,lo=-1,hi=0,f=.16,turn=null,goal=1,held=null,lag=0,tilt=0,wobble=0,wobbleV=0,playing=!T.reduced,rest=0,next=null;
  const THICK=BOARD+(N-1)*LEAF,DIR=a=>[cos(a),sin(a)];
  const heights=(i,gut)=>{const yr=BOARD+(N-1-i)*LEAF;return Math.asin(clamp((yr-gut)/W,-.4,.4))};
  const view={lo:null,hi:null,ang:0,gut:0,el:0,er:0};
  const setFold=(q,al,ar,oy,cl,cr)=>{const F=q.fold,UL=DIR(al),UR=DIR(ar),half=(al-ar)/2,m=(al+ar)/2,tau=atan2(cos(half)*Math.tan(VEE),1)+wobble*smooth(2.8,PI,al-ar),sa=sin(VEE),ca=cos(VEE);
    F.uUl.value.set(UL[0],UL[1],0);F.uUr.value.set(UR[0],UR[1],0);F.uNl.value.set(UL[1],-UL[0],0);F.uNr.value.set(-UR[1],UR[0],0);
    F.uC.value.set(cos(tau)*cos(m),cos(tau)*sin(m),sin(tau));F.uBr.value.set(UR[0]*sa,UR[1]*sa,-ca);F.uBl.value.set(-UL[0]*sa,-UL[1]*sa,ca);
    F.uO.value.set(cos(m)*.03,oy+sin(m)*.03,0);F.uCurlL.value.set(cl[0],cl[1],3.2,0);F.uCurlR.value.set(cr[0],cr[1],3.2,0);q.open=(al-ar)/PI;q.page.material.uniforms.uUp.value=smooth(.5,1,q.open)};
  const NOCURL=[0,0],curlA=[0,0],curlB=[0,0];
  const quad=(q,a,b,c,d,z0,z1,n,l0,l1)=>{const P=[[...a,z0],[...b,z1],[...c,z1],[...d,z0]];for(let i=0;i<4;i++){BV.set(P[i],(q*4+i)*3);BN.set(n,(q*4+i)*3);BUv.set([i===0||i===3?0:10,i<2?l0:l1],(q*4+i)*2)}};
  const bind=()=>{
    const closing=lo<0,kf=smooth(0,1,f),gut=closing?mix(BOARD+(N-1-hi)*LEAF,BOARD+(N-1)*LEAF/2,kf):BOARD+(N-1)*LEAF/2,ea=lo<0?0:heights(lo,gut),eb=heights(hi,gut),a=mix(ea,PI+eb,f);
    view.ang=a;view.gut=gut;const still=f<=0||f>=1,bow=still?0:sin(clamp(f)*PI);
    // The free edge trails behind the turn, or leads it when a hand is pulling the corner.
    const k0=clamp(-lag*.052,-.066,.066)*bow+(closing?0:.006*bow),k1=held?.kind==='leaf'?(goal>0?.006:-.006)*bow:0,q=closing?0:1;curlA[0]=k0*q;curlA[1]=k1*q;curlB[0]=-k0*q;curlB[1]=-k1*q;
    const A=lo>=0?live.get(lo):null,B=live.get(hi);for(const q of live.values()){const on=q===A&&f<.995||q===B&&f>.005;q.pop.visible=on&&(q.open??0)>.004;q.page.visible=on;q.on=on}
    if(A)setFold(A,PI+ea,a,gut,NOCURL,curlA);if(B)setFold(B,a,eb,gut,curlB,NOCURL);
    if(A){A.pop.visible=A.on&&A.open>.004}if(B){B.pop.visible=B.on&&B.open>.004;B.page.visible=B.on}
    // Boards, spine and the pages stacked on each side.
    const ca=closing?a:PI,hx=closing?mix(-.12,-.42,kf):-.42,hy=closing?mix(THICK,BOARD,kf):BOARD;coverB.matrixAutoUpdate=false;coverB.matrix.makeRotationZ(ca).setPosition(hx,hy,0);coverB.matrixWorldNeedsUpdate=true;
    backB.position.set(-.06,0,0);{const x0=.02,y0=0,dx=hx-x0,dy=(hy+(closing?BOARD*(1-kf):-BOARD*0))-y0,l=max(hypot(dx,dy),.2);spineB.matrixAutoUpdate=false;const an=atan2(dy,dx);spineB.matrix.makeRotationZ(an).setPosition(x0+sin(an)*BOARD*(1-kf*0),y0-cos(an)*BOARD*0,0);spineB.matrix.scale(new THREE.Vector3(l,1,1));spineB.matrixWorldNeedsUpdate=true;spineB.visible=closing&&f<.92}
    const il=lo<0?hi:lo,z=H/2,O=[0,gut-.03],lift=.02;
    const ly=BOARD+(lo<0?0:lo)*LEAF,ry=BOARD+(N-1-hi)*LEAF;
    let pl,sl,sh;if(closing){const n=[-sin(a),cos(a)],d=DIR(a);pl=[O[0]+d[0]*W+n[0]*lift,O[1]+d[1]*W+n[1]*lift];sh=[hx,hy];sl=[hx+d[0]*(W-.02),hy+d[1]*(W-.02)]}else{pl=[-W,ly-lift];sl=[-W,BOARD-.01];sh=[-.3,BOARD-.01]}
    const nl=closing?max(hi*3,.99):lo*3+.99,nr=(N-1-hi)*3+.99;quad(0,sh,sl,pl,O,z,z,[0,0,1],0,nl);quad(1,sh,sl,pl,O,-z,-z,[0,0,-1],0,nl);quad(2,sl,sl,pl,pl,-z,z,[-1,0,0],0,nl);
    const pr=[W,ry-lift],sr=[W,BOARD-.01],s0=[.02,BOARD-.01];quad(3,s0,sr,pr,O,z,z,[0,0,1],0,nr);quad(4,s0,sr,pr,O,-z,-z,[0,0,-1],0,nr);quad(5,sr,sr,pr,pr,-z,z,[1,0,0],0,nr);
    for(const n of ['position','normal','uv'])blockGeo.attributes[n].needsUpdate=true;
    desk.material.uniforms.uBook.value.set(closing?mix(5.1,0,kf):0,0,closing?mix(5.2,10.4,kf):10.4,6.05)};
  // The turn itself: slow to lift, quick through the middle, and gentle enough at the end to watch everything stand up.
  const EASE=u=>{u=clamp(u);return u<.5?2.6*u*u*(1-.15*u):1-(1-(2.6*.25*(1-.075)))*((1-u)/.5)**2.15};
  const startTurn=(to,quick)=>{if(to<-1||to>=N)return;close();if(turn||held?.kind==='leaf'){next=to;return}if(to===cur)return;if(to>=0)need(to);if(cur>=0)need(cur);
    if(to>cur){lo=cur;hi=to;f=0;goal=1}else{lo=to;hi=cur;f=1;goal=0}const q=live.get(to);if(q){q.cut=0;q.want=0;q.grow.forEach(g=>{g.y=g.v=0});q.tgrow.forEach(g=>{g.y=g.v=0});choose(q,-1)}
    turn={from:f,to:goal,u:0,time:T.reduced?.5:quick||2.3};rest=0;rustle(1);pressed()};
  const landed=()=>{turn=null;f=goal;cur=goal?hi:lo;lag=0;if(cur<0){lo=-1;hi=0;need(0);f=0}else if(goal){lo=cur-1;hi=cur;f=1;if(cur===0)lo=-1}else{lo=cur;hi=min(cur+1,N-1);f=0;if(hi===lo){lo=cur-1;hi=cur;f=1}}
    if(!T.reduced)wobbleV=-.9;rest=0;pressed();thud();if(next!=null){const n=next;next=null;if(n!==cur)startTurn(n)}};
  // While at rest the neighbour is only pretended to be open flat behind the current one, so both cases use the same code.
  const step=dt=>{
    if(held?.kind==='leaf'){const d=held.want-f;lag+=(clamp(d*8,-1.5,1.5)-lag)*(1-exp(-dt*10));f=clamp(f+d*(1-exp(-dt*14)),.0,1);if(abs(d)>.02&&(held.noise=(held.noise||0)-dt)<=0){held.noise=.16;rustle(.35)}}
    else if(turn){const was=f;turn.u+=dt/turn.time;f=mix(turn.from,turn.to,EASE(turn.u));lag+=((f-was)/max(dt,1e-3)*1.1-lag)*(1-exp(-dt*9));if(turn.u>=1)landed()}
    const w=T.reduced?0:1;wobbleV+=(-wobble*260-wobbleV*7.5)*dt*w;wobble=clamp(wobble+wobbleV*dt*w,-.05,.05)};

  /* ------------------------------------------------------- things that move */
  const spring=(g,to,dt,k=95,c=11)=>{g.v+=((to-g.y)*k-g.v*c)*dt;g.y+=g.v*dt};
  const live1=(q,t,dt)=>{const D=q.D,open=q.open,up=smooth(.86,1,open),mv=T.reduced?0:t;
    // How much of the story has been told: tied to the angle of the page while it turns, then to the pull tab.
    const auto=clamp((open-.62)/.33);if(!q.pulled)q.want=auto>=1?1:min(auto,.999)*.75;else q.want=q.pulled.v;
    const rate=T.reduced?9:D.sum?(q.pulled?1.2:.105):q.pulled?1.6:.62;q.cut+=clamp(q.want-q.cut,-dt*max(rate,1),dt*rate);const n=D.marks.length,reach=mix(.40,1,smooth(.70,.985,open));
    if(D.sum){const day=mix(D.pg.from-1,D.pg.to,q.cut),mine=k=>clamp(day-k+1);q.day=floor(day+1e-6);
      let base=.55;D.tiers.forEach((s,i)=>{let sum=0;for(const d of s.part.days)sum+=d.t*mine(d.k);const g=q.tgrow[i];spring(g,sum/D.pg.unit*reach,dt,120,18);g.y=max(g.y,0);const bone=D.bones[s.bone],top=base+g.y,gone=1-smooth(.0,.12,g.y/max(s.h,.02));bone.y=top-(s.y+s.h)-gone*1.7;bone.clip=base-.002;base=top});
      const st=D.bones[D.tiers.star],lastT=D.tiers[D.tiers.length-1],g=q.tgrow[D.tiers.length-1];st.y=base-3*(1-smooth(.0,.2,g.y/max(lastT.h,.02)));st.clip=base-.002;
      D.marks.forEach((m,i)=>{let s=0,p=0;for(const [d,a] of m.cum){s+=(a-p)*mine(d);p=a}const g=q.grow[i],on=s>0;spring(g,s/D.pg.unit*reach,dt);g.a=(g.a||0)+((on?1:0)-(g.a||0))*(1-exp(-dt*5));if(on&&!g.on)chime(i,.6);g.on=on;D.bones[m.bone].y=min(g.y,m.h+.25)-m.h-(1-g.a)*(m.hat+.8)})}
    else D.marks.forEach((m,i)=>{const on=q.cut>=(i+1)/(n+.5)||q.cut>=1,g=q.grow[i],tall=min(1,mix(7/max(m.h,7),1,smooth(.93,1,open)));spring(g,on?reach*tall:0,dt,on?95:60,on?(m.h>5?13:10):13);if(on&&!g.on&&q.on)chime(i,m.h/6);g.on=on;const over=max(g.y-1,0);D.bones[m.bone].y=-(m.h+m.hat+1.1)*(1-min(g.y,1))+min(over*m.h,.35)+(m.hop||0)});
    if(!D.sum){q.day=D.pg.from;D.marks.forEach((m,i)=>{if(q.grow[i].on)q.day=max(q.day,m.k)})}q.count=D.sum?D.pg.days.reduce((a,d)=>a+(d.k<=q.day?d.t:0),0):D.marks.reduce((a,m,i)=>a+(q.grow[i].on?m.t:0),0);if(q.cut>=.9999&&q.want>=1)q.count=D.pg.t;
    const tb=D.bones[D.tab];tb.z=H/2-.62+.72*q.cut;const wb=D.bones[D.wheel];q.wheel+=(q.wheelTo-q.wheel)*(1-exp(-dt*9));wb.ry=q.wheel;
    for(const a of D.anim)a(mv,dt,up,open);for(let b=0;b<D.bones.length;b++)if(D.bones[b])setBone(q.data,b,D.bones[b]);q.bt.needsUpdate=true};
  // The wheel keeps one session in colour and turns every other storey to plain paper.
  const choose=(q,n)=>{const L=q.D.sessions;q.pickN=n;q.pick.uPick.value=n<0?-1:L[n].rank;if(n>=0){const goalA=n/L.length*TAU,d=((goalA-q.wheelTo)%TAU+TAU*1.5)%TAU-PI;q.wheelTo+=d}words(true)};
  const spin=d=>{const q=live.get(cur);if(!q||turn)return;stopPlay();const n=q.D.sessions.length;let k=q.pickN+d;if(k>=n)k=-1;if(k<-1)k=n-1;choose(q,k);tick()};

  /* -------------------------------------------------------------- camera */
  const eye={az:.10,el:.60,zoom:1,taz:.10,tel:.60,tzoom:1,idle:9,x:0,tx:0},pts=[],tmp=new THREE.Vector3();
  const aim=(az,el,d,cx,cy)=>{cam.position.set(cx+sin(az)*cos(el)*d,cy+sin(el)*d,cos(az)*cos(el)*d);cam.up.set(0,1,0);cam.lookAt(cx,cy,0);cam.updateMatrixWorld()};
  const LIFT=BOARD+(N-1)*LEAF/2;
  const measure=(fit,closed)=>{const nar=VW/VH<1.05,x1=closed?10.4:nar?mix(6.6,10.3,clamp((VW/VH-.5)/.55)):10.3,x0=closed?-.2:-x1;pts.length=0;for(const x of [x0,x1])for(const z of [-5.9,5.9])pts.push([x,.4,z]);if(closed)pts.push([9,6,-5.9],[4,5.5,-5.9]);else{pts.push([-1.9,.2,6.9]);for(const p of fit)if(abs(p[0])<=x1)pts.push([p[0]*.974,p[1]+LIFT,p[2]-abs(p[0])*COT+.1])}};
  // Finds the closest distance at which the whole spread, flags and all, sits between the menu and the buttons.
  const solve=(fit,closed)=>{measure(fit,closed);const top=max(...pts.map(p=>p[1])),cx=closed?5.1:0,cy=closed?.8:min(top*.30,3.4),up=VW<760?236:VH<560?62:70,down=VW<760?120:VW<1000?120:70,Y0=-1+2*down/VH,Y1=1-2*up/VH,X1=.975,hx=2*(VW*.026+455)/VW-1,hy=1-2*285/VH;let X0=VW<1000?-.97:-.80;cam.clearViewOffset();cam.aspect=VW/VH;cam.updateProjectionMatrix();let a,b,box;
   for(;;X0+=.07){a=12;b=160;
    for(let i=0;i<16;i++){const d=(a+b)/2;let l=9,h=-9,m=9,n=-9;for(const az of [.28,.06]){aim(az,.61,d,cx,cy);for(const p of pts){tmp.set(p[0],p[1],p[2]).project(cam);l=min(l,tmp.x);h=max(h,tmp.x);m=min(m,tmp.y);n=max(n,tmp.y)}}box=[l,h,m,n];if(h-l>X1-X0||n-m>Y1-Y0)a=d;else b=d}
      // Tall towers and flags keep clear of the headline.
      const ox=(X0+X1)/2-(box[0]+box[1])/2,oy=(Y0+Y1)/2-(box[2]+box[3])/2;if(VW<1000||X0>-.3||!fit.some(p=>{if(p[1]<7.5)return false;tmp.set(p[0]*.974,p[1]+LIFT,p[2]-abs(p[0])*COT).project(cam);return tmp.x+ox<hx&&tmp.y+oy>hy}))break}
    return{d:b,ox:(X0+X1)/2-(box[0]+box[1])/2,oy:(Y0+Y1)/2-(box[2]+box[3])/2,cx,cy}};
  let fits=[];const refit=()=>{fits=[];};// A page that is not built yet gets a rough fit, worked out again once its pieces are known.
  const fitOf=i=>{const had=fits[i+1],D=i<0||live.get(i)?.D;return had&&(!had.rough||!D)?had:fits[i+1]={...solve(D&&D.fit||[],i<0),rough:!D}};
  const look=(t,dt)=>{const A=fitOf(lo),B=fitOf(hi),k=smooth(0,1,f),carded=el.classList.contains('carded')&&VW>=760;
    eye.idle+=dt;const free=eye.idle>5&&!T.reduced?smooth(5,8,eye.idle):0,s=1-exp(-dt*7);
    const sway=T.reduced?0:sin(t*.17)*.13*free,rise=T.reduced?0:sin(t*.13+1)*.045*free;eye.az+=(eye.taz-eye.az)*s;eye.el+=(eye.tel-eye.el)*s;eye.zoom+=(eye.tzoom-eye.zoom)*s;
    const wantX=(VW<760&&!T.reduced&&eye.idle>3&&!turn&&cur>=0?sin(t*.22)*crop:0)+eye.tx;eye.x+=(wantX-eye.x)*(1-exp(-dt*(eye.idle<3?9:1.6)));
    const d=mix(A.d,B.d,k)*eye.zoom*(1+.10*sin(PI*clamp(f))),cx=mix(A.cx,B.cx,k)+eye.x,cy=mix(A.cy,B.cy,k);aim(eye.az+sway,eye.el+rise,d,cx,cy);
    const ox=mix(A.ox,B.ox,k)/max(eye.zoom,.6)-(shiftX+=((carded?.24:0)-shiftX)*s),oy=mix(A.oy,B.oy,k);cam.setViewOffset(VW,VH,-ox*VW/2,oy*VH/2,VW,VH);cam.updateProjectionMatrix();G.uEye.value.copy(cam.position)};
  let shiftX=0,crop=0;

  /* ------------------------------------------------------------- pointing */
  const ray=new THREE.Raycaster(),mouse=new THREE.Vector2(),vA=new THREE.Vector3();
  const rayAt=(x,y)=>{const b=canvas.getBoundingClientRect();mouse.set((x-b.left)/b.width*2-1,1-(y-b.top)/b.height*2);cam.updateMatrixWorld();ray.setFromCamera(mouse,cam);return ray.ray};
  // Solves the pointer's ray against a card at paper depth z (or a deck at height y) on either side of the gutter.
  const m3=new THREE.Matrix3();const hitCard=(F,ry,A,B0,C0)=>{const {origin:o,direction:d}=ry,a=A,b=B0;m3.set(a.x,b.x,-d.x,a.y,b.y,-d.y,a.z,b.z,-d.z).invert();vA.set(o.x-C0.x,o.y-C0.y,o.z-C0.z).applyMatrix3(m3);return vA};
  const vG=new THREE.Vector3(0,0,1),vO=new THREE.Vector3();
  const pickAt=(x,y)=>{const q=live.get(cur);if(!q||turn||held?.kind==='leaf')return null;const ry=rayAt(x,y),F=q.fold;let best=null,bd=1e9;
    const list=[...q.D.marks.map((m,i)=>({m,top:m.r+(q.D.sum?max(0,q.grow[i].y):m.h*min(q.grow[i].y,1))+(q.grow[i].on?min(m.hat,2.6):0),on:q.grow[i].on})),...(q.D.tiers||[]).map((s,i)=>({m:{x0:-s.w/2,x1:s.w/2,r:.55,z1:s.z1,z0:s.z0,tier:s,id:s.id},lo:.55+q.tgrow.slice(0,i).reduce((a,g)=>a+g.y,0),top:.55+q.tgrow.slice(0,i+1).reduce((a,g)=>a+g.y,0),on:true}))];
    for(const e of list){if(!e.on)continue;for(const s of [-1,1]){const Bv=s<0?F.uBl.value:F.uBr.value;vO.copy(F.uO.value);vO.z+=e.m.z1;const h=hitCard(F,ry,Bv,F.uC.value,vO),px=h.x,py=h.y,t=h.z,pad=.08;
        if(t>0&&t<bd&&px*s>=0&&px>e.m.x0-pad&&px<e.m.x1+pad&&py>(e.lo??e.m.r)-.45&&py<e.top){bd=t;best=e.m}
        vO.copy(F.uO.value).addScaledVector(F.uC.value,e.top);const g=hitCard(F,ry,Bv,vG,vO);if(g.z>0&&g.z<bd&&g.x*s>=0&&g.x>e.m.x0&&g.x<e.m.x1&&g.y>e.m.z0&&g.y<e.m.z1){bd=g.z;best=e.m}}}
    if(best)return{kind:'mark',m:best};
    for(const s of [-1,1]){const h=hitCard(F,ry,s<0?F.uUl.value:F.uUr.value,vG,F.uO.value),X=h.x*s,Z=h.y;if(h.z<=0||h.x<0)continue;const [wx,wz,wr]=q.D.wheelAt;
      if(hypot(X-wx,Z-wz)<wr+.15)return{kind:'wheel',a:atan2(X-wx,Z-wz)};if(abs(X+1.9)<.95&&Z>4.4&&Z<7.6)return{kind:'tab',z:Z};
      if(abs(X)<10.6&&abs(Z)<6.2&&abs(X)>7.6)return{kind:'leaf',side:s}}
    return null};
  const leafAt=(x,y)=>{const ry=rayAt(x,y),z=min(4.8,H/2),t=(z-ry.origin.z)/ry.direction.z;const px=ry.origin.x+ry.direction.x*t,py=ry.origin.y+ry.direction.y*t-view.gut;return clamp(atan2(max(py,0),px)/PI)};
  const pointers=new Map();let pinch=0,moved=0,hover=null;
  const grab=c=>{canvas.style.cursor=c};
  const onDown=e=>{canvas.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);eye.idle=0;moved=0;tip.hidden=true;if(pointers.size>1){if(held?.kind==='leaf')onUp(e,true);held=null;const p=[...pointers.values()];pinch=hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])*eye.tzoom;return}
    let h=null;if(cur<0||turn){h=cur<0&&!turn?{kind:'leaf',side:1}:{kind:'orbit'}}else h=pickAt(e.clientX,e.clientY)||{kind:'orbit'};held={...h,x:e.clientX,y:e.clientY,at:performance.now(),az:eye.taz,el:eye.tel,tx:eye.tx,pend:h.kind==='leaf'};if(h.kind==='leaf')held.kind='maybe';if(h.kind==='tab'){stopPlay();const q=live.get(cur);held.from=q.want;held.z0=h.z}if(h.kind==='wheel')held.a0=h.a};
  const onMove=e=>{const was=pointers.get(e.pointerId);if(was)pointers.set(e.pointerId,[e.clientX,e.clientY]);if(pointers.size>1){const p=[...pointers.values()];const w=hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);rest=-5;eye.tzoom=clamp(pinch/max(w,1),.45,1.35);eye.idle=0;return}
    if(!held){if(e.pointerType==='touch')return;hoverAt(e);return}
    const dx=e.clientX-held.x,dy=e.clientY-held.y;moved=max(moved,abs(dx)+abs(dy));eye.idle=0;
    if(held.kind==='maybe'&&moved>6){const to=cur+(held.side>0?1:-1);if(to<-1||to>=N||(held.side>0)!==dx<0){held.kind='orbit'}else{stopPlay();close();if(to>=0)need(to);if(to>cur){lo=cur;hi=to;f=0;goal=1}else{lo=to;hi=cur;f=1;goal=0}const q=live.get(to);if(q){q.cut=0;q.pulled=null;q.grow.forEach(g=>{g.y=g.v=0;g.on=false});q.tgrow.forEach(g=>{g.y=g.v=0});choose(q,-1)}held.kind='leaf';held.want=f;rustle(.7)}}
    if(held.kind==='leaf')held.want=leafAt(e.clientX,e.clientY);
    else if(held.kind==='orbit'||held.kind==='mark'){if(moved>6){held.kind='orbit';rest=-5;const pan=VW<760||eye.tzoom<.9;eye.taz=clamp(held.az-dx*(pan?.0012:.0045),-.85,.85);if(pan){eye.tx=clamp(held.tx-dx*.024*eye.tzoom,-8,8)}else eye.tx=0;eye.tel=clamp(held.el+dy*.0035,.22,1.32);}}
    else if(held.kind==='tab'){const q=live.get(cur),h=pickPage(e.clientX,e.clientY);if(h){q.pulled={v:clamp(held.from+(h[1]-held.z0)/1.1)};}}
    else if(held.kind==='wheel'){const h=pickPage(e.clientX,e.clientY),q=live.get(cur);if(h){const a=atan2(h[0]-q.D.wheelAt[0],h[1]-q.D.wheelAt[1]),n=q.D.sessions.length,st=TAU/n;let d=a-held.a0;d=((d+PI)%TAU+TAU)%TAU-PI;if(abs(d)>st*.8){held.a0=a;spin(d>0?1:-1);held.spun=true}}}};
  const pickPage=(x,y)=>{const q=live.get(cur);if(!q)return null;const ry=rayAt(x,y),F=q.fold;for(const s of [-1,1]){const h=hitCard(F,ry,s<0?F.uUl.value:F.uUr.value,vG,F.uO.value);if(h.z>0&&h.x>=0)return[h.x*s,h.y]}return null};
  const onUp=(e,abort)=>{pointers.delete(e.pointerId);const h=held;held=null;if(!h)return;if(h.kind==='leaf'){const g=goal>0?f>.33:f<.67,to=abort?1-goal:(g?goal:1-goal);goal=to;turn={from:f,to,u:0,time:max(.35,1.5*abs(to-f))};turn.soft=true;return}
    if(moved>8)return;if(h.kind==='maybe'){stopPlay();startTurn(cur+h.side);return}if(h.kind==='wheel'&&!h.spun){spin(1);return}if(h.kind==='tab'){const q=live.get(cur);q.cut=0;q.pulled=null;q.grow.forEach(g=>{g.on=false});return}if(h.kind==='mark'){stopPlay();openMark(h.m)}};
  const hoverAt=e=>{const q=live.get(cur),h=pickAt(e.clientX,e.clientY);hover=h;grab(h?(h.kind==='leaf'?(cur+h.side<-1||cur+h.side>=N?'grab':'pointer'):'pointer'):'grab');if(q)q.pick.uHover.value=h?.kind==='mark'?h.m.id:0;const s=h&&(h.kind==='mark'?markWords(h.m):h.kind==='wheel'?'Turn to pick out one session':h.kind==='tab'?'Pull to raise the days again':null);tip.hidden=!s;if(s){tip.textContent=s;const w=tip.offsetWidth;tip.style.transform=`translate(${clamp(e.clientX-w/2,8,VW-w-8)}px,${max(e.clientY-52,66)}px)`}};
  const onLeave=()=>{tip.hidden=true;const q=live.get(cur);if(q)q.pick.uHover.value=0};
  const onWheel=e=>{e.preventDefault();eye.idle=0;rest=-5;eye.tzoom=clamp(eye.tzoom*exp(e.deltaY*.0011),.45,1.35)};
  canvas.addEventListener('pointerdown',onDown);canvas.addEventListener('pointermove',onMove);canvas.addEventListener('pointerup',e=>onUp(e));canvas.addEventListener('pointercancel',e=>onUp(e,true));canvas.addEventListener('pointerleave',onLeave);canvas.addEventListener('wheel',onWheel,{passive:false});

  /* --------------------------------------------------------------- cards */
  const markWords=m=>m.tier?.part?`${m.tier.part.full||m.tier.part.title}: ${T.tok(m.tier.part.t)} tokens`:m.sess>=0?`${T.name(m.it.k)}: ${T.tok(m.t)} tokens`:`${T.date(m.k,{weekday:'short',...dated})}: ${T.tok(m.t)} tokens`;
  let close=()=>{T.close()};
  const openMark=m=>{const q=live.get(cur);if(!q)return;q.pick.uHover.value=m.id;el.classList.add('carded');const done=()=>{el.classList.remove('carded');q.pick.uHover.value=0};hop=m.bone?{m,t:0}:null;tick();
    if(m.tier?.part){const g=m.tier.part,all=T.sessionItems({rows:g.days.flatMap(d=>d.rows)}),more=all.length>41?all.splice(40):[],sum=k=>more.reduce((a,x)=>a+x[k],0);if(more.length)all.push([T.many(more.length,'smaller session'),sum(1),sum(2)]);T.card({title:g.full||g.title,sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:all,close:done})}
    else if(m.sess>=0)T.sessionCard(book.order[m.sess],done);
    else{const l=q.D.marks,i=l.indexOf(m);T.card({title:T.date(m.k,{weekday:'long',month:'long',...dated}),sub:`${T.tok(m.t)} tokens, ${T.usd(m.it.c)} at API prices`,items:T.sessionItems(m.it),prev:i>0?()=>openMark(l[i-1]):null,next:i<l.length-1?()=>openMark(l[i+1]):null,close:done})}el.classList.add('carded')};
  let hop=null;const hops=dt=>{if(!hop)return;hop.t+=dt;const u=hop.t/.5;hop.m.hop=u<1?sin(u*PI)*.28*(1-u*.4):0;if(u>=1)hop=null};

  /* --------------------------------------------------------------- words */
  const NOUN={wood:'tree',storm:'wave',fair:'tent'},PART={wood:'band',storm:'band',fair:'section'};
  const unitWords=pg=>{if(pg.kind==='sum'){const n=P.key==='week'?'day':P.key==='month'?'week':'month',one=pg.parts.length<2;return`${one?`The tower is one ${n}`:`Every step of the tower is a ${n}`}. ${pg.items.length<2?'The flag is your one session':'The flags are your biggest sessions'}, to the same scale.`}
    const n=NOUN[pg.set]||'building',m=pg.items.reduce((a,i)=>i.t>a.t?i:a);return pg.by==='session'?pg.of<2?`One session, so one ${n}, ${T.tok(m.t)} tokens tall.`:`${pg.of>pg.items.length?`The biggest ${pg.items.length} of ${T.many(pg.of,'session')} each have their own ${n}`:`Every session has its own ${n}`}. The tallest is ${T.tok(m.t)} tokens.`:`Every ${n} is a day, every ${PART[pg.set]||'storey'} a session. The ${pg.days.length<2?'only one':'tallest'} is ${T.date(m.k)}, ${T.tok(m.t)} tokens.`};
  let said='';const words=force=>{let i=turn||held?.kind==='leaf'?(goal?hi:lo):cur;if((turn||held?.kind==='leaf')&&i>=0&&!(live.get(i)?.count>0))i=goal?lo:hi;const q=(turn||held?.kind==='leaf')&&i!==(goal?hi:lo)?null:live.get(i),pg=PAGES[i];let a,b,c;
    if(i<0){a=T.tok(P.tokens);b=`A pop-up book of your ${P.key==='week'?'week':P.key==='month'?'month':'tokens'}, ${T.range(P.from,P.last)}`;c=`${T.usd(P.cost)} at API prices`}
    else{const s=q&&q.pickN>=0?q.D.sessions[q.pickN]:null,full=!q||q.count>=pg.t*.99999;a=T.tok(s?s.t:q?q.count:pg.t);
      const when=pg.kind==='sum'?T.range(P.from,P.last):P.key==='week'?T.date(pg.from,{weekday:'long',month:'long'}):pg.full||pg.title;b=s?T.name(s.s):!full&&(pg.kind==='sum'||P.key!=='week')?`tokens by ${T.date(max(q.day,pg.from),dated)}`:`tokens, ${when}`;
      c=s?`${s.t/pg.t<.01?'Under 1':Math.round(s.t/pg.t*100)}% of all tokens ${pg.kind==='sum'?`since ${T.date(P.from,dated)}`:P.key==='week'?'that day':P.key==='month'?'that week':'that month'}. Everything else turns to plain paper.`:unitWords(pg)}
    const key=a+b+c;if(key===said&&!force)return;said=key;big.textContent=a;l1.textContent=b;l2.textContent=c};
  const leaves=[T.btn('Cover',()=>go(-1),idx),...PAGES.map((p,i)=>T.btn(p.short,()=>go(i),idx))];leaves.forEach((b,i)=>b.setAttribute('aria-label',i?PAGES[i-1].kind==='sum'?'Everything':PAGES[i-1].title:'Cover'));
  // Too many pages for a row of buttons: one list of all of them, with a step back and forward.
  const jump=T.el('div','leaves jump',null,null),at=()=>turn?(goal?hi:lo):cur,prevPage=T.btn('‹',()=>go(max(at()-1,-1)),jump),pageList=T.el('select','',null,jump),nextPage=T.btn('›',()=>go(min(at()+1,N-1)),jump);
  prevPage.setAttribute('aria-label','Previous page');nextPage.setAttribute('aria-label','Next page');pageList.setAttribute('aria-label','Page');
  ['Cover',...PAGES.map(p=>p.kind==='sum'?'Everything':p.brief||p.title)].forEach((t,i)=>{T.el('option','',t,pageList).value=i-1});
  pageList.addEventListener('change',()=>go(+pageList.value));idx.after(jump);
  const foldNav=()=>{jump.hidden=true;idx.hidden=false;const many=N>8&&(phone()?idx.offsetHeight>100||idx.scrollWidth>idx.clientWidth+4||idx.getBoundingClientRect().right>VW:idx.offsetHeight>50||more.offsetTop>idx.offsetTop+20);jump.hidden=!many;idx.hidden=many};
  const go=i=>{stopPlay();startTurn(i)};
  const play=T.btn('',()=>{playing=!playing;rest=9;if(playing)close();pressed()},more),snd=T.btn('Sound on',()=>{if(!A){A=makeSound();on=true}else on=!on;A.ctx.resume?.();A.master.gain.setTargetAtTime(on?.8:0,A.ctx.currentTime,.05);snd.textContent=on?'Sound off':'Sound on'},more);
  const pressed=()=>{const at=turn?(goal?hi:lo):cur;leaves.forEach((b,i)=>b.setAttribute('aria-pressed',i-1===at));play.textContent=playing?'Pause':'Play';pageList.value=at;prevPage.disabled=at<0;nextPage.disabled=at>=N-1};
  const stopPlay=()=>{if(playing){playing=false;pressed()}eye.idle=min(eye.idle,2)};

  /* --------------------------------------------------------------- sound */
  // Paper is short bursts of filtered noise; each thing that stands up plays one music-box note, higher for smaller days.
  let A=null,on=false;const makeSound=()=>{const ctx=new (window.AudioContext||window.webkitAudioContext)(),master=ctx.createGain(),lim=ctx.createDynamicsCompressor(),nb=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),d=nb.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=b*.5+w*.5;d[i]=b*(Math.random()<.02?2.2:1)}
    const echo=ctx.createDelay(1),fb=ctx.createGain(),wet=ctx.createGain();echo.delayTime.value=.27;fb.gain.value=.34;wet.gain.value=.28;echo.connect(fb).connect(echo);echo.connect(wet).connect(master);master.gain.value=0;lim.threshold.value=-12;master.connect(lim).connect(ctx.destination);return{ctx,master,nb,echo}};
  const burst=(f0,f1,q,g,len,when=0)=>{if(!A||!on||T.still)return;const c=A.ctx,t=c.currentTime+when,s=c.createBufferSource(),fl=c.createBiquadFilter(),v=c.createGain();s.buffer=A.nb;s.loop=true;fl.type='bandpass';fl.Q.value=q;fl.frequency.setValueAtTime(f0,t);fl.frequency.linearRampToValueAtTime(f1,t+len);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(g,t+len*.35);v.gain.exponentialRampToValueAtTime(.0001,t+len);s.connect(fl).connect(v).connect(A.master);s.start(t,Math.random()*1.5);s.stop(t+len+.05)};
  const rustle=k=>{burst(900,3400,.7,.22*k,.7);burst(260,180,3,.12*k,.5,.05);for(let i=0;i<5;i++)burst(2400+i*400,1600,1.2,.10*k,.09,.2+i*.16*Math.random())},thud=()=>{burst(150,70,1,.5,.16);burst(1200,500,.8,.12,.12)},tick=()=>burst(3200,2400,3,.14,.05);
  const SCALE=[0,2,4,7,9];const chime=(i,size)=>{if(!A||!on||T.still)return;const c=A.ctx,t=c.currentTime,n=SCALE[i%5]+12*floor((i%15)/5),f0=392*2**((n-(size>.8?12:0))/12),v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.10+.08*clamp(size),t+.004);v.gain.exponentialRampToValueAtTime(.0001,t+1.5);v.connect(A.master);v.connect(A.echo);for(const [m,a] of [[1,1],[3.01,.28],[5.4,.10]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f0*m;g.gain.value=a;o.connect(g).connect(v);o.start(t);o.stop(t+1.6)}burst(5200,4200,2,.03,.03)};

  /* ---------------------------------------------------------------- draw */
  const drawAll=()=>{if(T.still)return;desk.visible=false;for(const m of casters){m.material=m.userData.depth}r.setRenderTarget(shadowRT);r.clear();r.render(scene,lampCam);r.setRenderTarget(null);desk.visible=true;for(const m of casters)m.material=m.userData.look;r.render(scene,cam)};
  r.setClearColor(0x0d1a33,1);
  if(back){playing=back.playing;cur=hi=back.cur;lo=cur-1;f=1;goal=1;Object.assign(need(cur),{cut:1,want:1})}
  else{need(0);if(T.reduced){cur=0;lo=-1;hi=0;f=1}else{cur=-1;lo=-1;hi=0;goal=1;turn={from:.17,to:1,u:.0,time:3.0};f=.17}}
  pressed();let first=true;
  return{get state(){return{cur,lo,hi,f,turn:!!turn,next,live:[...live.keys()],held:held?.kind,playing,az:eye.az,cut:live.get(cur)?.cut,count:live.get(cur)?.count,calls:r.info.render.calls,tris:r.info.render.triangles,fill:[...live.values()].map(q=>[q.i,q.D.canvas.height,+q.D.fill.toFixed(2),q.D.bones.length]),marks:live.get(cur)?.D.marks,geo:r.info.memory}},
    go,live,cam,
    size(w,h){VW=w;VH=h;foldNav();S.size(w,h);refit();crop=max(0,3.7*(1-clamp((w/h-.5)/.55)))},
    key(e,down){if(!down)return;const k=e.key;if(k==='ArrowRight'||k==='PageDown'){e.preventDefault();stopPlay();startTurn(min((next??(turn?(goal?hi:lo):cur))+1,N-1))}else if(k==='ArrowLeft'||k==='PageUp'){e.preventDefault();stopPlay();startTurn(max((next??(turn?(goal?hi:lo):cur))-1,-1))}
      else if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();spin(k==='ArrowUp'?1:-1)}else if(k==='Enter'&&e.target?.tagName!=='BUTTON'){const q=live.get(cur);if(q&&!turn){stopPlay();openMark(q.D.marks.reduce((a,m)=>m.t>a.t?m:a))}}else if(k==='Home')go(-1);else if(k==='End')go(N-1);else if(k>='0'&&k<='9'&&+k<=N)go(+k-1);else if(k===' '&&e.target?.tagName!=='BUTTON'){e.preventDefault();play.click()}},
    frame(dt,t){
      G.uTime.value=t;step(dt);bind();hops(dt);for(const q of live.values())if(q.on)live1(q,t,dt);
      if(playing&&!turn&&!held){const q=live.get(cur);rest+=q&&q.cut<1?0:dt;const hold=cur<0?1.2:PAGES[cur].kind==='sum'?9:4.6;if(rest>hold)startTurn(cur+1<N?cur+1:-1)}
      words();look(t,dt);drawAll();if(!turn&&held?.kind!=='leaf'&&!T.still)ahead();else if(T.still&&!turn&&t%.1<.017)ahead()},
    destroy(){const kept={key:P.key,hide:hid,cur:turn?(goal?hi:lo):cur,playing};el.classList.remove('popup','carded');A?.ctx.close();for(const q of [...live.values()])drop(q);sheetGeo.dispose();shadowRT.depthTexture.dispose();shadowRT.dispose();noise.dispose();coverTex.dispose();for(const m of casters){m.userData.depth.dispose()}S.destroy();carry={...kept,at:performance.now()}}};
}});
}
