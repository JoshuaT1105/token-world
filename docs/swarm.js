// Swarm: one dot is a million tokens for most people, ten times less or more when the total is very small or huge.
// The same dots fly between a number, bars and sessions.
WORLDS.push({key:'swarm',label:'Swarm',bg:'#1b34d6',fg:'#fff',on:'#1b34d6',make(el,P){
  const S=T.stage(el,{shadows:false}),{scene}=S,cam=new THREE.OrthographicCamera(0,1,0,-1,-2000,2000);
  const unit=Math.round(T.unit(P.tokens,1e6,1000,30000)),words=n=>n>=1e6?(n===1e6?'a':n/1e6)+' million':n.toLocaleString('en-US'),worth=`${words(unit)} ${unit===1?'token':'tokens'}`;
  const price=P.cost?`${P.cost<.005?'under $0.01':T.usd(P.cost)} at API prices`:'no known API price';
  // Running rounding, so the dots always add up to the period's total.
  const rows=[];let acc=0,put=0;for(const r of P.rows){acc+=r.t/unit;const n=Math.round(acc)-put;put+=n;rows.push({...r,n})}
  const N=put,pal=['#ffd21f','#ff6b57','#7ff0d2','#ffa6d4','#ff9e2c','#b9c6ff'].map(c=>new THREE.Color(c)),white=new THREE.Color('#eef1ff');
  const day=new Int32Array(N),ses=new Int32Array(N),pos=new Float32Array(N*3),vel=new Float32Array(N*3),to=new Float32Array(N*3),col=new Float32Array(N*3),lag=new Float32Array(N),alpha=new Float32Array(N).fill(1);
  let i=0;for(const r of rows)for(let j=0;j<r.n;j++,i++){day[i]=r.d;ses[i]=r.s;const c=pal[P.rank.get(r.s)]||white;col.set([c.r,c.g,c.b],i*3);lag[i]=Math.random()}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setAttribute('a',new THREE.BufferAttribute(alpha,1));
  const mat=new THREE.ShaderMaterial({transparent:true,depthTest:false,uniforms:{size:{value:4}},
    vertexShader:'attribute vec3 color;attribute float a;varying vec4 c;uniform float size;void main(){c=vec4(color,a);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*(1.+position.z*.0016);}',
    fragmentShader:'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.4,d));}'});
  const cloud=new THREE.Points(geo,mat);cloud.frustumCulled=false;scene.add(cloud);
  const note=T.el('div','head',null,el),ttl=T.el('p','','',note);
  const labs=T.el('div','',null,el),tip=T.el('div','tip',null,el);tip.hidden=true;
  const tools=T.el('div','tools',null,el);tools.setAttribute('role','group');
  let w=0,h=0,mode='number',focus=null,since=0,spots=[],mouse=null,ready=false,quick=0;
  const modes=[['number','Number'],['days','Days'],['weeks','Weeks'],['sessions','Sessions']].map(([k,l])=>[k,T.btn(l,()=>go(k),tools)]);
  const lab=(x,y,a,b)=>{const e=T.el('div','lab',null,labs);T.el('b','',a,e);if(b)T.el('span','',b,e);const half=e.offsetWidth/2+4;e.style.transform=`translate(calc(${Math.min(w-half,Math.max(half,x))}px - 50%),calc(${y}px - 50%))`;return e};
  const area=()=>w<700?{x:14,y:190,w:w-28,h:h-300}:{x:w*.05,y:150,w:w*.9,h:h-270};
  const layout=()=>{
    labs.replaceChildren();spots=[];alpha.fill(1);geo.attributes.a.needsUpdate=true;
    const A=area();let size=4;
    if(mode==='number'){
      const c=document.createElement('canvas'),g=c.getContext('2d');c.width=Math.ceil(w);c.height=Math.ceil(h);
      const txt=T.tok(P.tokens),font=s=>`900 ${s}px Anybody,"Arial Black",Impact,sans-serif`;if('fontStretch' in g)g.fontStretch='expanded';
      g.font=font(100);const fs=Math.min(A.w/g.measureText(txt).width*100,A.h*1.05);g.font=font(fs);g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,A.y+A.h/2);
      const im=g.getImageData(0,0,c.width,c.height).data;let area1=0;for(let q=3;q<im.length;q+=16)if(im[q]>128)area1+=4;
      // Tighten the grid until there is a place for every dot, with almost none left over
      let step=Math.sqrt(area1/N),pts;for(let q=0;q<9;q++){pts=[];for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step)if(im[((y|0)*c.width+(x|0))*4+3]>128)pts.push(x,y);const n=pts.length/2;if(n>=N&&n<N*1.002)break;step*=n<N?Math.sqrt(Math.max(n,1)/N)*.9995:Math.sqrt(n/N)*.9998}
      // Trim any extra places from the edges of the letters, so no holes show inside
      let n=pts.length/2;if(n>N){const out=(x,y)=>!(im[((y|0)*c.width+(x|0))*4+3]>128),edge=[];for(let q=0;q<n;q++){const x=pts[q*2],y=pts[q*2+1];if(out(x-step,y)||out(x+step,y)||out(x,y-step)||out(x,y+step))edge.push(q)}
        const cut=new Set(),ex=n-N;for(let q=0;q<ex;q++)cut.add(edge[Math.floor(q*edge.length/ex)]);pts=pts.filter((_,q)=>!cut.has(q>>1));n=pts.length/2}
      for(let k=0;k<N;k++){const q=k%n;to[k*3]=pts[q*2]+(n<N&&k>=n?step/2:0);to[k*3+1]=pts[q*2+1];to[k*3+2]=0}
      size=step*.9;ttl.textContent=`One dot is ${worth}. ${T.many(N,'dot')}, ${price}. Drag through them.`;
    }else if(mode==='sessions'||focus!==null){
      const src=focus===null?P.sessions:(()=>{const m=new Map();for(const r of focus.rows){const s=m.get(r.s)||m.set(r.s,{k:r.s,t:0,c:0,rows:P.sessions.find(z=>z.k===r.s).rows}).get(r.s);s.t+=r.t;s.c+=r.c}return [...m.values()].sort((a,b)=>b.t-a.t)})();
      const big=[...src].sort((a,b)=>b.t-a.t),cnt=new Map(),inF=k=>focus===null||(mode==='weeks'?T.monday(day[k]):day[k])===focus.k;
      for(let k=0;k<N;k++)if(inF(k))cnt.set(ses[k],(cnt.get(ses[k])||0)+1);
      // Pack circles along a spiral, largest first, then scale the lot to fit.
      const cs=big.filter(s=>cnt.get(s.k)).map(s=>({s,r:Math.sqrt(cnt.get(s.k))*.56+1.1}));const done=[],sq=Math.max(1,Math.min(2.2,A.w/A.h));let a1=0,rad1=0;
      // With hundreds of circles the small ones carry on along one tighter spiral, which stays quick and leaves no gaps.
      const clear=c=>!done.some(d=>(d.x-c.x)**2+(d.y-c.y)**2<(d.r+c.r)**2);
      for(const [i,c] of cs.entries()){if(cs.length>200&&i>40){for(;;){c.x=Math.cos(a1)*rad1*sq;c.y=Math.sin(a1)*rad1;if(clear(c))break;const s=Math.min(.35,c.r*.8/Math.max(1,rad1));a1+=s;rad1+=s*c.r*.3}done.push(c);continue}
        let a=0,rad=0;for(;;){c.x=Math.cos(a)*rad*sq;c.y=Math.sin(a)*rad;if(clear(c))break;a+=.35;rad+=.06+c.r*.004}done.push(c)}
      const x0=Math.min(...done.map(c=>c.x-c.r),0),x1=Math.max(...done.map(c=>c.x+c.r),1),y0=Math.min(...done.map(c=>c.y-c.r),0),y1=Math.max(...done.map(c=>c.y+c.r),1);
      const u=Math.min(A.w/(x1-x0),A.h/(y1-y0),focus?11:16),ox=A.x+A.w/2-(x0+x1)/2*u,oy=A.y+A.h/2-(y0+y1)/2*u,by=new Map(done.map(c=>[c.s.k,c])),at=new Map();
      for(let k=0;k<N;k++){const c=inF(k)&&by.get(ses[k]);
        if(!c){const an=lag[k]*6.283,R=Math.hypot(w,h)*.62;to[k*3]=w/2+Math.cos(an)*R;to[k*3+1]=h/2+Math.sin(an)*R;to[k*3+2]=0;continue}
        const j=at.get(ses[k])||0;at.set(ses[k],j+1);const rr=Math.sqrt(j+.5)*.56*u,an=j*2.39996;to[k*3]=ox+c.x*u+Math.cos(an)*rr;to[k*3+1]=oy+c.y*u+Math.sin(an)*rr;to[k*3+2]=0}
      size=u*.86;for(const c of done){const X=ox+c.x*u,Y=oy+c.y*u,R=c.r*u;spots.push({x:X,y:Y,r:R,s:c.s});}
      done.slice(0,w<700?3:6).forEach(c=>{const R=c.r*u;if(R<34)return;const e=lab(ox+c.x*u,oy+c.y*u,T.name(c.s.k),T.tok(c.s.t));e.style.background='#1b34d6';e.style.padding='4px 8px';e.style.borderRadius='6px';e.style.maxWidth=Math.max(110,R*2)+'px';e.firstChild.style.cssText='overflow:hidden;text-overflow:ellipsis';const hw=e.offsetWidth/2+4;e.style.transform=`translate(calc(${Math.min(w-hw,Math.max(hw,ox+c.x*u))}px - 50%),calc(${oy+c.y*u}px - 50%))`});
      const few=src.length-done.length,rest=few?` ${few.toLocaleString('en-US')} had too few tokens for a dot.`:'';
      ttl.textContent=focus===null?`${T.many(src.length,'session')}.${rest} ${T.press} ${done.length===1?'it':'a cluster'} to see ${done.length===1?'the':'its'} days.`:`${mode==='weeks'?'Week of '+T.date(focus.k):T.date(focus.k,{weekday:'long'})}: ${T.tok(focus.t)} tokens, ${T.usd(focus.c)}. Press ${mode==='weeks'?'Weeks':'Days'} to go back.`;
    }else{
      const wk=mode==='weeks',g=wk?P.weeks:P.days,a=wk?T.monday(P.from):P.from,step=wk?7:1,n=(P.last-a)/step+1|0,bw=Math.min(A.w/n,150),x0=A.x+(A.w-bw*n)/2,cnt=new Map();
      const key=k=>wk?T.monday(day[k]):day[k];for(let k=0;k<N;k++)cnt.set(key(k),(cnt.get(key(k))||0)+1);
      const max=Math.max(...cnt.values()),H=A.h-26,iw=bw*(bw>12?.84:.92),d=Math.sqrt(iw*H/max),per=Math.max(1,Math.floor(iw/d)),dy=Math.min(H/Math.ceil(max/per),d*2.2),seen=new Map(),base=A.y+H;
      for(let k=0;k<N;k++){const q=key(k),j=seen.get(q)||0;seen.set(q,j+1);to[k*3]=x0+(q-a)/step*bw+(bw-iw)/2+(j%per+.5)*iw/per;to[k*3+1]=base-(Math.floor(j/per)+.5)*dy;to[k*3+2]=0}
      size=Math.min(iw/per,dy)*1.02;if(size<2)size=2;
      for(const q of g){const hh=Math.ceil((cnt.get(q.k)||0)/per)*dy;spots.push({bar:1,x:x0+(q.k-a)/step*bw,w:bw,top:base-hh,g:q,dots:hh>0})}
      const e=Math.max(1,Math.ceil(n/(w<700?4:9)));for(let q=0;q<n;q+=e)lab(x0+(q+.5)*bw,base+16,T.date(a+q*step,P.last-P.from>330?{day:undefined,year:'numeric'}:{}));
      const top=[...g].sort((p,q)=>q.t-p.t)[0],ts=spots.find(s=>s.g===top);lab(ts.x+bw/2,ts.top-24,T.tok(top.t),T.date(top.k));
      ttl.textContent=`Tokens per ${wk?'week':'day'}. ${T.press} a bar to break it into sessions.`;
    }
    mat.uniforms.size.value=Math.max(1.6,size)*S.r.getPixelRatio();
    for(const [k,b] of modes)b.setAttribute('aria-pressed',k===mode);
  };
  const kick=()=>{since=0;quick=focus!==null||mode!=='number'?1:0;for(let k=0;k<N;k++){const a=lag[k]*6.283;vel[k*3]+=Math.cos(a)*160;vel[k*3+1]+=Math.sin(a)*160;vel[k*3+2]=(lag[k]-.5)*900}};
  const go=m=>{mode=m;focus=null;T.close();tip.hidden=true;layout();kick()};
  // Bars can be thinner than a fingertip, so the nearest one counts when nothing is right under the pointer.
  const hit=(x,y)=>{const A=area();if(!spots[0]?.bar)return spots.find(s=>(x-s.x)**2+(y-s.y)**2<Math.max(s.r,9)**2);if(y<A.y-20||y>A.y+A.h)return;
    const off=s=>Math.abs(x-s.x-s.w/2)-s.w/2;let b=null;for(const s of spots){const d=off(s);if(d<9&&(s.w<18||d<0)&&(!b||d<off(b)))b=s}return b};
  const xy=e=>{const b=S.canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
  S.canvas.style.touchAction='none';
  const move=e=>{const [x,y]=xy(e);mouse={x,y};const s=hit(x,y);S.canvas.style.cursor=s?'pointer':'default';tip.hidden=!s;
    if(s){tip.textContent=s.bar?`${mode==='weeks'?'Week of ':''}${T.date(s.g.k)}: ${T.tok(s.g.t)} tokens, ${T.usd(s.g.c)}`:`${T.name(s.s.k)}: ${T.tok(s.s.t)} tokens, ${T.usd(s.s.c)}`;tip.style.transform=`translate(${Math.max(8,Math.min(x+14,w-tip.offsetWidth-8))}px,${y-46}px)`}};
  S.canvas.addEventListener('pointermove',move);S.canvas.addEventListener('pointerdown',move);
  S.canvas.addEventListener('pointerleave',()=>{mouse=null;tip.hidden=true});
  S.canvas.addEventListener('pointerup',e=>{const s=hit(...xy(e));if(e.pointerType!=='mouse')mouse=null;if(!s)return T.close();tip.hidden=true;
    // A bar without a single dot has nothing to break up, so its sessions are listed instead.
    if(s.bar&&!s.dots)T.card({title:mode==='weeks'?'Week of '+T.date(s.g.k):T.date(s.g.k,{weekday:'long'}),sub:`${T.many(s.g.t,'token')}, ${T.usd(s.g.c)} at API prices`,items:T.sessionItems(s.g)});
    else if(s.bar){T.close();focus=s.g;layout();kick()}else T.sessionCard(P.sessions.find(z=>z.k===s.s.k))});
  return {
    size(W,H){w=W;h=H;S.r.setSize(w,h);cam.right=w;cam.bottom=-h;cam.updateProjectionMatrix();cloud.scale.y=-1;layout();
      if(!ready){ready=true;for(let k=0;k<N;k++){const a=lag[k]*6.283,r=Math.hypot(w,h)*(.55+Math.random()*.3);pos[k*3]=w/2+Math.cos(a)*r;pos[k*3+1]=h/2+Math.sin(a)*r}}if(T.reduced)pos.set(to)},
    key(e,d){if(!d)return;const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(s){e.preventDefault();const k=modes.findIndex(m=>m[0]===mode);go(modes[(k+s+4)%4][0])}},
    frame(dt){
      since+=dt;if(T.reduced){pos.set(to)}else{
        const damp=Math.exp(-dt*6.5),R=w<700?46:80;
        for(let k=0;k<N;k++){const j=k*3,on=since>lag[k]*(quick?.35:.7)?1:.12;
          for(let q=0;q<3;q++){vel[j+q]=(vel[j+q]+(to[j+q]-pos[j+q])*(q===2?30:52)*on*dt)*damp}
          if(mouse&&mode==='number'){const dx=pos[j]-mouse.x,dy=pos[j+1]-mouse.y,d2=dx*dx+dy*dy;if(d2<R*R){const d=Math.sqrt(d2)||1,f=(1-d/R)*5200*dt;vel[j]+=dx/d*f;vel[j+1]+=dy/d*f;vel[j+2]+=f}}
          pos[j]+=vel[j]*dt;pos[j+1]+=vel[j+1]*dt;pos[j+2]+=vel[j+2]*dt}
      }
      geo.attributes.position.needsUpdate=true;S.r.render(scene,cam);
    },destroy(){S.destroy()}};
}});
