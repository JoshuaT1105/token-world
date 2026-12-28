// Cash: what the tokens would have cost at API prices, in one-dollar bills, inside a game-show wind machine.
// Every bill is one real dollar of one day and one session. A small total is paid in notes of a cent or so, a huge one in tens,
// and when no price is known the notes count tokens instead. The storm can be stacked: the days play in order and
// each bill flies to its own session, so you watch the sessions begin and grow.
{
const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mix=T.mix,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const R=4,Y0=1.75,Y1=8.1,RIN=R-.14,PW=1.02,PD=.44,BH=.19;      // the glass: radius, floor and rim; then a banded brick: width, depth, height
const AIR=0,SET=1,OUT=2,STK=3,RET=4,HAND=5,HELD=6;                // what a bill is doing
const INKS=['#128a48','#1f55c9','#e2502a','#0e94a0','#b8770a','#b92864','#2b3a66','#5f7f14'],REST='#5d706c';
const num=n=>n.toLocaleString('en-US');
// What one note stands for. Between a hundred and ten thousand of them make a storm that is worth watching and still runs smoothly.
const NOTES={.001:['0.1¢','Tenth of a cent','0.1¢','notes of a tenth of a cent'],.01:['1¢','One cent','1¢','one-cent notes'],.1:['10¢','Ten cents','10¢','ten-cent notes'],1:['1','One dollar','one','one-dollar bills'],10:['10','Ten dollars','ten','ten-dollar notes'],100:['100','One hundred','hundred','hundred-dollar notes']};
// A pile of more than about three thousand would run off the top of the picture, so then a note is worth ten times more.
const scale=P=>{const tok=P.cost<.03,val=tok?r=>r.t:r=>r.c,sizes=P.sessions.map(val).sort((a,b)=>b-a),tall=Math.max(sizes[0],sizes.slice(3).reduce((a,b)=>a+b,0));
  let unit=tok?Math.round(T.unit(P.tokens,1e6,300,9999)):T.unit(P.cost*1000,1000,100,9999)/1000;if(tall/unit>3200)unit=tok||unit>=1?unit*10:+(unit*10).toFixed(2);
  const said=unit>=1e6?unit/1e6+' million':num(unit);
  const [face,word,back,plural]=tok?[T.tok(unit).replace(/\.0+(?=\D|$)/,''),said+(unit===1?' token':' tokens'),'token','notes']:NOTES[unit]||[num(unit),said+' dollars',num(unit),`$${num(unit)} notes`];
  // sums in whole dollars when a note is a dollar or more, and to the cent or the tenth of a cent below that
  const money=v=>tok?T.tok(v):!v?'$0':unit>=1?'$'+num(Math.round(v)):v===P.cost||unit>.005?T.usd(v):'$'+v.toFixed(3).replace(/(\.\d\d)0$/,'$1');
  return {tok,unit,said,face,word,back,plural,money,total:tok?P.tokens:P.cost,val}};

// ------------------------------------------------------------------ bills as data
// Serial numbers run in date order. Each day gets its running total rounded, so the count is exact, and inside a day
// the sessions that are furthest behind their real cost get the next bills, so every session stays within a note.
const mint=(P,{val,unit,total})=>{
  const N=Math.max(1,Math.round(total/unit)),day=new Uint16Array(N),ses=new Uint16Array(N),owed=new Float64Array(P.sessions.length),days=[];let sum=0,at=0;
  P.days.forEach((d,k)=>{sum+=val(d)/unit;const to=k===P.days.length-1?N:Math.min(N,Math.round(sum)),from=at,l=d.rows.slice().sort((a,b)=>val(b)-val(a)).map(r=>({r,j:P.rank.get(r.s)}));for(const o of l)owed[o.j]+=val(o.r)/unit;
    const got=l.map(o=>Math.max(0,Math.floor(owed[o.j])));let left=to-from-got.reduce((a,b)=>a+b,0);
    while(left!==0){let b=-1,v=left>0?-1e9:1e9;got.forEach((g,i)=>{const q=owed[l[i].j]-g;if(left>0?q>v:g>0&&q<v){v=q;b=i}});if(b<0)break;got[b]+=Math.sign(left);left-=Math.sign(left)}
    l.forEach((o,i)=>{owed[o.j]-=got[i];for(let q=0;q<got[i]&&at<N;q++){day[at]=k;ses[at++]=o.j}});days.push({...d,from,to:at,top:l[0].r,n:l.length})});
  return {N,day,ses,days};
};

// ------------------------------------------------------------------ the note
// An original design: woven guilloche borders, a rosette, and the value in the middle. Black on white here; the shader turns it to ink.
const rose=(x,cx,cy,r,a,p,n,lw)=>{x.lineWidth=lw;for(let k=0;k<n;k++){x.beginPath();for(let i=0;i<=360;i++){const t=i/360*TAU,q=r*(1-a+a*Math.cos(p*t+k/n*TAU))*(1+.05*Math.cos(3*p*t));x[i?'lineTo':'moveTo'](cx+Math.cos(t)*q,cy+Math.sin(t)*q)}x.stroke()}};
const weave=(x,x0,y0,x1,y1,amp,waves,n,lw)=>{const L=Math.hypot(x1-x0,y1-y0),ux=(x1-x0)/L,uy=(y1-y0)/L,m=Math.ceil(L/3);x.lineWidth=lw;
  for(let k=0;k<n;k++){x.beginPath();for(let i=0;i<=m;i++){const s=i/m,o=amp*Math.sin(s*waves*TAU+k/n*TAU)*(.62+.38*Math.cos(s*waves*TAU*.5+k*.4));x[i?'lineTo':'moveTo'](x0+ux*L*s-uy*o,y0+uy*L*s+ux*o)}x.stroke()}};
const BIG='"Anybody","Arial Black",sans-serif',SANS='"Instrument Sans",Arial,sans-serif';
const big=(x,s,px,cx,cy,max)=>{x.font=`850 ${px}px ${BIG}`;try{x.fontStretch='extra-expanded'}catch{}x.textAlign='center';x.textBaseline='middle';const w=x.measureText(s).width;x.save();x.translate(cx,cy);if(max&&w>max)x.scale(max/w,1);x.fillText(s,0,0);x.restore();try{x.fontStretch='normal'}catch{}};
const fitText=(x,s,px,w,min,face=SANS,wt=700)=>{let t=s;for(let p=px;;p--){x.font=`${wt} ${p}px ${face}`;if(x.measureText(t).width<=w)return t;if(p<=min)break}while(t.length>1&&x.measureText(t+'…').width>w)t=t.slice(0,-1);return t.trimEnd()+'…'};
// boxes that hold each bill's own words, in 1000 by 424 units: name, date, serial
const BOX={name:[238,338,762,363],date:[66,196,252,222],num:[748,196,934,222]};
const note=(W,H,back,dn,own)=>{
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.scale(W/1000,H/424);x.fillStyle='#fff';x.fillRect(0,0,1000,424);x.strokeStyle=x.fillStyle='#000';x.lineJoin='round';
  const L=own?.8:1.1,wide=dn.face.length>1;
  // border
  x.lineWidth=5;x.strokeRect(20,20,960,384);x.lineWidth=1.5;x.strokeRect(29,29,942,366);x.strokeRect(62,62,876,300);
  for(const y of [45.5,378.5])weave(x,64,y,936,y,14,back?20:26,back?9:7,L);for(const u of [45.5,954.5])weave(x,u,64,u,360,14,back?7:9,back?9:7,L);
  if(back){                                                                                            // back: one solid field with white line work
    x.globalAlpha=.86;x.fillRect(63,63,874,298);x.globalAlpha=1;x.strokeStyle='#fff';
    for(let k=0;k<13;k++)weave(x,64,84+k*21.5,936,84+k*21.5,17,6+k%3,3,1);
    x.fillStyle='#000';x.beginPath();x.ellipse(500,212,206,140,0,0,TAU);x.fill();x.save();x.translate(500,212);x.scale(1.45,1);rose(x,0,0,136,.13,24,9,1.1);rose(x,0,0,112,.4,14,14,.9);x.restore();
    x.fillStyle='#fff';big(x,dn.back,150,500,216,330);x.fillStyle='#fff';for(const u of [142,858]){x.beginPath();x.arc(u,212,58,0,TAU);x.fillStyle='#000';x.fill();x.strokeStyle='#fff';rose(x,u,212,56,.2,16,7,1);x.fillStyle='#fff';big(x,dn.face,wide?50:70,u,214,82)}
  }else{
    x.globalAlpha=.5;for(let k=0;k<9;k++)weave(x,64,78+k*33.5,936,78+k*33.5,26,3.5,5,.8);x.globalAlpha=1;           // pale ground
    x.save();x.fillStyle='#fff';x.beginPath();x.ellipse(500,206,150,122,0,0,TAU);x.fill();x.translate(500,206);x.scale(1.2,1);rose(x,0,0,122,.1,30,8,1.1);rose(x,0,0,106,.34,18,18,1);x.fillStyle='#000';x.beginPath();x.arc(0,0,66,0,TAU);x.fill();x.restore();
    x.strokeStyle='#fff';x.save();x.translate(500,206);x.scale(1.2,1);rose(x,0,0,62,.1,20,5,1);x.restore();x.fillStyle='#fff';big(x,dn.face,wide?82:118,500,210,118);
    for(const [u,v] of [[92,96],[908,96],[92,328],[908,328]]){x.fillStyle='#000';x.beginPath();x.arc(u,v,43,0,TAU);x.fill();x.strokeStyle='#fff';rose(x,u,v,42,.16,14,5,1);x.fillStyle='#fff';big(x,dn.face,wide?36:52,u,v+2,60)}
    x.fillStyle='#fff';x.fillRect(146,70,196,46);x.fillRect(684,70,170,46);x.fillStyle='#000';x.textBaseline='middle';x.textAlign='center';big(x,'Token note',29,244,94,186);big(x,dn.word,29,769,94,160);
    for(const b of Object.values(BOX)){x.fillStyle='#fff';x.fillRect(b[0]-8,b[1]-6,b[2]-b[0]+16,b[3]-b[1]+12);x.strokeStyle='#000';x.lineWidth=1.6;x.strokeRect(b[0]-8,b[1]-6,b[2]-b[0]+16,b[3]-b[1]+12)}
    x.fillStyle='#000';x.font=`600 13px ${SANS}`;x.fillText('Used on',159,181);x.fillText('Number',841,181);
    x.save();x.globalAlpha=.9;for(let k=0;k<2;k++){const u=k?841:159;x.strokeStyle='#000';rose(x,u,278,40,.3,12,9,1)}x.restore();
    x.fillStyle='#fff';x.fillRect(560,120,0,0);
    if(own){x.fillStyle='#000';x.textAlign='center';const put=(s,b,px)=>{const t=fitText(x,s,px,b[2]-b[0],11);x.fillText(t,(b[0]+b[2])/2,(b[1]+b[3])/2+1)};put(own.name,BOX.name,24);put(own.date,BOX.date,24);put(own.num,BOX.num,25)}
  }
  return c;
};
// front in red, back in green, the foil strip in blue
const inkTex=(W,H,dn,own)=>{const a=note(W,H,false,dn,own),b=note(W,H,true,dn,own),x=a.getContext('2d'),A=x.getImageData(0,0,W,H),B=b.getContext('2d').getImageData(0,0,W,H).data,D=A.data;
  for(let i=0,p=0;i<D.length;i+=4,p++){const u=p%W/W,v=(p/W|0)/H,f=u>.655&&u<.673&&v>.158&&v<.765?(Math.abs((v*18)%1-.5)<.42?255:90):0;D[i]=255-D[i];D[i+1]=255-B[i];D[i+2]=f;D[i+3]=255}
  x.putImageData(A,0,0);const t=new THREE.CanvasTexture(a);t.anisotropy=8;return t};

// ------------------------------------------------------------------ shaders
const COMMON=`
uniform float time;uniform sampler2D shMap;uniform mat4 shMat;uniform vec3 keyP,keyC;uniform vec3 beamP[3],beamD[3],beamC[3];uniform float glow;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float unpack(vec4 v){return dot(v,vec4(1./16777216.,1./65536.,1./256.,1.)*(255./256.));}
float shade(vec3 p,vec3 n,float soft){vec4 q=shMat*vec4(p+n*.05,1.);q.xyz/=q.w;if(q.x<.0||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float s=0.,z=q.z-.0006,a=hash(gl_FragCoord.xy)*6.283;vec2 o=vec2(cos(a),sin(a))*soft/2048.;
  s+=step(z,unpack(texture2D(shMap,q.xy+o)));s+=step(z,unpack(texture2D(shMap,q.xy-o)));o=vec2(-o.y,o.x);s+=step(z,unpack(texture2D(shMap,q.xy+o)));s+=step(z,unpack(texture2D(shMap,q.xy-o)));return s*.25;}
vec3 beams(vec3 p){vec3 c=vec3(0.);for(int i=0;i<3;i++){vec3 d=p-beamP[i];c+=beamC[i]*smoothstep(.988,.9975,dot(normalize(d),beamD[i]));}return c;}
`;
const PAPER=`
// light on a sheet of paper: a shadowed key light, light passing through from behind, warm glow from the drum below and the arches behind
vec3 onPaper(vec3 p,vec3 n,float through,float soft){vec3 l=normalize(keyP-p);float d=dot(n,l),s=shade(p,n*sign(d),soft);
  vec3 c=keyC*(max(d,0.)+max(-d,0.)*.42*through)*(.05+.95*s);
  float in_=smoothstep(.4,3.6,length(p.xz))*(1.-smoothstep(4.2,5.,length(p.xz)))+smoothstep(4.2,5.,length(p.xz));c+=mix(vec3(.17,.10,.07),vec3(.27,.27,.25),n.y*.5+.5)*mix(.35,1.,in_);
  float up=exp(-max(p.y-1.7,0.)*.33)*(1.-smoothstep(3.9,6.,length(p.xz)));c+=vec3(.80,.42,.13)*glow*up*(.35+.65*max(-n.y,0.));
  c+=vec3(.55,.17,.06)*max(-n.z,0.)*.8+vec3(.42,.20,.08)*abs(n.x)*.5;
  c+=beams(p)*(.35+.65*abs(n.y));return c;}
`;
const BILL_V=`
attribute vec4 iP,iA,iN,iS;attribute vec3 iC;uniform vec2 size;uniform float time;varying vec3 vW,vN,vC;varying vec2 vUv;varying vec4 vS;varying float vA;
void main(){
  float s=iA.w;vec3 a=iA.xyz,n=iN.xyz,b=cross(n,a);vec2 q=position.xy;float k=iP.w,ph=iN.w*40.;
  float k2=abs(k)<.02?.02:k,th=k2*q.x*2.,X=size.x/(2.*k2)*sin(th),Z=size.x/(2.*k2)*(1.-cos(th));
  float w=.35+min(abs(k),1.);Z+=w*size.x*(.035*sin(q.x*7.+time*(9.+iN.w*7.)+ph)+.10*q.x*q.y*sin(time*(3.+iN.w*3.)+ph));
  float ry=q.x*q.y;
  vec3 t=cos(th)*a+(sin(th)+w*.24*cos(q.x*7.+time*(9.+iN.w*7.)+ph))*n;
  vec3 p=iP.xyz+s*(a*X+b*q.y*size.y+n*Z);
  vN=normalize(cross(t,b));vW=p;vUv=q+.5;vS=iS;vC=iC;vA=iN.w;
  gl_Position=s<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const BILL_F=COMMON+PAPER+`
uniform sampler2D art,words;uniform vec4 atlas;uniform float sel,bright;varying vec3 vW,vN,vC;varying vec2 vUv;varying vec4 vS;varying float vA;
float word(vec2 uv,vec4 b,vec4 cell){vec2 q=(uv-b.xy)/(b.zw-b.xy);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 0.;q=clamp(q,.01,.99);return texture2D(words,vec2(cell.x+q.x*cell.z,1.-(cell.y+q.y*cell.w))).r;}
void main(){
  bool front=gl_FrontFacing;vec3 n=normalize(front?vN:-vN);vec2 uv=front?vUv:vec2(1.-vUv.x,vUv.y);
  vec3 a=texture2D(art,uv).rgb;float ink=front?a.r:a.g;
#ifndef OWN
  if(front){vec2 u=vec2(uv.x,1.-uv.y);
    ink+=word(u,vec4(${BOX.name.map((v,i)=>(v/(i%2?424:1000)).toFixed(4))}),vec4(mod(floor(vS.w+.5),4.)*.25,floor(floor(vS.w+.5)/4.)*atlas.x,.25,atlas.x));
    ink+=word(u,vec4(${BOX.date.map((v,i)=>(v/(i%2?424:1000)).toFixed(4))}),vec4(mod(vS.x,12.)/12.,atlas.y+floor(vS.x/12.)*atlas.x,1./12.,atlas.x));
    vec2 q=(u-vec2(.768,.462))/vec2(.146,.0615);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){float i=floor(q.x*4.),d=floor(mod(vS.z/pow(10.,3.-i)+.0001,10.));ink+=texture2D(words,vec2((d+fract(q.x*4.))*.03125,1.-(atlas.z+q.y*atlas.x))).r;}
  }
#endif
  ink=min(ink,1.);
  vec3 paper=vec3(.55,.76,.47)*(.86+.24*vA),col=mix(paper,vC*(front?.72:.95),ink*(front?.93:.96));
  
#ifdef OWN
  vec3 L=vec3(1.12,1.08,.98)*(.62+.55*max(dot(n,normalize(cameraPosition-vW+vec3(1.,2.,0.))),0.));
#else
  vec3 L=onPaper(vW,n,1.,2.2);
#endif

  vec3 v=normalize(cameraPosition-vW),h=normalize(v+normalize(keyP-vW));float g=pow(max(dot(n,h),0.),26.);
  float dim=sel<-.5?1.:abs(vS.y-sel)<.5?1.35:.26;
  vec3 c=col*L;c=mix(c,vec3(1.,.72,.26)*(L*.5+g*7.+.25*pow(max(dot(reflect(-v,n),vec3(0.,.3,-.95)),0.),6.)),front?a.b*.85:0.);
  c+=vec3(1.,.93,.8)*g*.10;
  gl_FragColor=vec4(c*dim*bright,1.);
}`;
const DEPTH_F=`vec4 pack(float v){vec4 r=vec4(fract(v*vec3(16777216.,65536.,256.)),v);r.yzw-=r.xyz/256.;return r*(256./255.);}void main(){gl_FragColor=pack(gl_FragCoord.z);}`;
const BRICK_V=`
attribute vec4 iP,iH;attribute vec3 iC;varying vec3 vW,vN,vC,vL,vO;varying vec2 vH;
void main(){float c=cos(iP.w),s=sin(iP.w);vec3 q=position*vec3(${PW.toFixed(2)},${BH.toFixed(3)}*iH.x*.97,${PD.toFixed(2)});vL=q;vO=normal;vN=vec3(c*normal.x+s*normal.z,normal.y,-s*normal.x+c*normal.z);
  vec3 p=vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z)+iP.xyz;vW=p;vC=iC;vH=iH.xy;gl_Position=iH.x<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BRICK_F=COMMON+PAPER+`
uniform sampler2D art;uniform float sel;varying vec3 vW,vN,vC,vL,vO;varying vec2 vH;
void main(){vec3 n=normalize(vN),col;float full=step(.995,vH.x),band=full*(1.-smoothstep(.16,.165,abs(vL.x)));
  if(vO.y>.5){vec3 a=texture2D(art,vec2(vL.x/${PW.toFixed(2)}+.5,.5-vL.z/${PD.toFixed(2)})).rgb;col=mix(vec3(.55,.76,.47),vC*.72,a.r*.93);col=mix(col,vec3(1.,.72,.26),a.b*.5);}
  else{float y=vL.y*260.,e=hash(vec2(floor(y),floor(vH.y*7.)));float px=fwidth(y);e=mix(e,.5,clamp(px*.55,0.,1.));col=vec3(.56,.70,.44)*(.50+.62*e);col*=.72+.28*smoothstep(0.,.03,vL.y)*smoothstep(0.,.03,${BH.toFixed(3)}*vH.x-vL.y);}
  if(band>0.){float ed=smoothstep(.135,.14,abs(vL.x));col=mix(vC*1.15,vec3(.95,.90,.78),ed);}
  float dim=sel<-.5?1.:abs(vH.y-sel)<.5?1.25:.35;
  gl_FragColor=vec4(col*onPaper(vW,n,0.,3.)*dim,1.);}`;
const BULB_V=`attribute vec4 iP;attribute vec3 iB;uniform float time,beat,still;varying float vL;varying vec3 vN,vC;
void main(){float g=iB.y,ph=iB.x,s=fract(ph*.3333-time*(g>3.5?1.6:.9)+.01),on=g>4.5?step(.5,iB.z):s<.34?1.:.24;on=mix(on,.72,still*step(g,4.4));on=mix(on,step(.5,fract(time*5.+ph*.5)),beat*step(g,4.4));vL=on*(g>4.5?1.:1.);vN=normalize(normalMatrix*normal);vC=vec3(1.,.70,.30);
  gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+position*iP.w,1.);}`;
const BULB_F=`varying float vL;varying vec3 vN,vC;void main(){float f=max(vN.z,0.);gl_FragColor=vec4(vC*(.25+vL*3.6)*(.55+.6*f)+vec3(1.,.9,.7)*vL*pow(f,3.)*2.2,1.);}`;
const FLOOR_F=COMMON+`
uniform sampler2D mirror;uniform vec2 res;uniform vec3 camP;varying vec3 vW;
void main(){vec2 p=vW.xz;float r=length(p),a=atan(p.x,p.y);
  float k=a/6.2832*40.,st=smoothstep(-.02,.02,abs(fract(k)-.5)-.25),fw=fwidth(k);if(fw<.8)st=smoothstep(-fw,fw,abs(fract(k)-.5)-.25);
  vec3 col=mix(vec3(.50,.020,.016),vec3(.86,.17,.018),st);
  float ring=1.;for(int i=0;i<3;i++){float q=i==0?6.1:i==1?8.6:11.6;ring=min(ring,smoothstep(.05,.075,abs(r-q)));}col=mix(vec3(.95,.55,.13),col,ring);
  vec3 l=keyP-vec3(vW);float s=shade(vW,vec3(0.,1.,0.),5.);
  vec3 L=keyC*.55*max(normalize(l).y,0.)*(.12+.88*s)+vec3(.20,.10,.07)+beams(vW)*.9;L+=vec3(1.,.5,.16)*glow*.8*exp(-max(r-4.4,0.)*.55);
  vec3 v=normalize(camP-vW);float fr=.09+.75*pow(1.-max(v.y,0.),4.);
  vec2 uv=gl_FragCoord.xy/res;vec3 m=texture2D(mirror,uv,1.2).rgb*.5+texture2D(mirror,uv+vec2(0.,.006),2.6).rgb*.3+texture2D(mirror,uv-vec2(0.,.008),3.4).rgb*.2;
  vec3 c=col*L*.8+m*fr*(ring<.5?1.4:1.);
  c*=1.-.6*smoothstep(12.,18.,r);gl_FragColor=vec4(c,1.);}`;
const BACK_F=COMMON+`varying vec3 vW;void main(){vec2 p=vW.xy-vec2(0.,5.2);float r=length(p),a=atan(p.x,p.y);float k=a/6.2832*28.+time*.05,fw=fwidth(k),st=smoothstep(-fw-.01,fw+.01,abs(fract(k)-.5)-.25);
  float t=vW.x*9.+sin(vW.x*3.1)*2.,sh=.5+.5*sin(t+sin(vW.y*.8+time*.7+vW.x)*1.6);sh=sh*sh;                       // a slash curtain that shimmers
  vec3 c=mix(vec3(.20,.006,.010),vec3(.42,.022,.012),st)*(.55+.9*sh);c+=vec3(1.,.34,.06)*.30*exp(-r*r*.02)*(.3+sh)*st;c+=vec3(1.,.42,.10)*.5*glow*exp(-max(vW.y,0.)*.42);gl_FragColor=vec4(c,1.);}`;
const GLASS_F=`uniform float time;varying vec3 vW;void main(){vec3 n=normalize(vec3(vW.x,0.,vW.z)),v=normalize(cameraPosition-vW);float d=dot(n,v),f=pow(1.-min(abs(d),1.),3.2);
  vec3 r=reflect(-v,n*sign(d));float az=atan(r.x,r.z),w=0.;w+=smoothstep(.05,.0,abs(az-.95)-.05)*.8;w+=smoothstep(.05,.0,abs(az+1.25)-.10)*.55;w+=smoothstep(.03,.0,abs(az-1.18)-.02)*.6;w*=smoothstep(1.8,3.2,vW.y)*(1.-smoothstep(7.4,8.6,vW.y));
  w*=smoothstep(5.,11.,length(cameraPosition-vW));float front=step(0.,d);vec3 c=vec3(1.,.80,.58)*f*(front>.5?.42:.16)+vec3(1.,.94,.86)*w*front*.13;gl_FragColor=vec4(c,f*.16);}`;
const POS_V=`varying vec3 vW;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const BEAM_V=`varying vec3 vW,vN;varying float vT;void main(){vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vT=uv.y;gl_Position=projectionMatrix*viewMatrix*p;}`;
const BEAM_F=`uniform vec3 col;uniform float time;varying vec3 vW,vN;varying float vT;void main(){vec3 v=normalize(cameraPosition-vW);float e=abs(dot(normalize(vN),v));e=e*e*(1.4-.4*e);float n=.75+.25*sin(vW.x*1.3+vW.y*.9+time*.6)*sin(vW.z*1.1-vW.y*.7-time*.4);gl_FragColor=vec4(col*e*n*pow(vT,1.5)*(1.-.75*smoothstep(.8,1.,vT))*.30,1.);}`;
// Split-flap digits: one draw for the date board and every podium.
const FLIP_V=`attribute vec4 iP,iG;attribute float part;uniform float time;varying vec2 vUv;varying float vG,vD;
void main(){float q=clamp((time-iG.z)/.13,0.,1.);q=q*q*(3.-2.*q);float f=q*3.14159,x=position.x,y=position.y,z=0.;vUv.x=x+.5;
  if(part<.5){vG=iG.y;vUv.y=.5+y*.5;vD=.75+.25*q;y=y*.5;}else if(part<1.5){vG=iG.x;vUv.y=.5-y*.5;vD=1.-.3*(1.-abs(q*2.-1.));y=-y*.5;if(q>=1.)vG=iG.y;}
  else{float s=cos(f);vG=s>0.?iG.x:iG.y;vUv.y=.5+.5*y*sign(s);vD=.7+.3*abs(s);z=sin(f)*y*.5+.012;y=y*.5*s;}
  gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(x*iP.w,y*iG.w,z*iG.w),1.);}`;
const FLIP_F=`uniform sampler2D glyphs;varying vec2 vUv;varying float vG,vD;void main(){float a=texture2D(glyphs,vec2((mod(floor(vG+.5),8.)+vUv.x)*.125,1.-(floor((vG+.5)/8.)+1.-vUv.y)*.125)).r;vec2 e=min(vUv,1.-vUv);float gap=smoothstep(.0,.02,abs(vUv.y-.5));
  vec3 c=mix(vec3(.030,.012,.010)*(1.2+.9*vUv.y),vec3(1.5,1.32,1.0),a);c*=vD*(.35+.65*gap)*smoothstep(0.,.03,min(e.x*.7,e.y));gl_FragColor=vec4(c,1.);}`;
const GLYPHS=[' ','$',...'0123456789',...[...'0123456789'].map(d=>d+','),...[...'0123456789'].map(d=>d+'.'),...'JulAgSepOctNovDanFbMryKBT¢<'],GI=new Map();GLYPHS.forEach((g,i)=>{if(!GI.has(g))GI.set(g,i)});
const FULL_V=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const DOWN_F=`uniform sampler2D t;uniform vec2 px;uniform float first;varying vec2 vUv;vec3 g(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.95,2.2,l);}return c;}
void main(){gl_FragColor=vec4((g(vec2(0.))*4.+g(vec2(1.,1.))*2.+g(vec2(-1.,1.))*2.+g(vec2(1.,-1.))*2.+g(vec2(-1.,-1.))*2.+g(vec2(2.,0.))+g(vec2(-2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))/16.,1.);}`;
const UP_F=`uniform sampler2D t;uniform vec2 px;uniform float k;varying vec2 vUv;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=texture2D(t,vUv+vec2(float(i),float(j))*px).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(c/16.*k,1.);}`;
const FIN_F=`uniform sampler2D t,b;uniform float time,bloom,flash;uniform vec2 res;varying vec2 vUv;float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture2D(t,vUv).rgb+texture2D(b,vUv).rgb*bloom;vec2 q=vUv-.5;c*=1.-dot(q,q)*.62;c*=.78+flash*.3;vec3 f=film(c);float m=max(c.r,max(c.g,c.b));f=mix(f,film(vec3(m))*c/max(m,1e-4),.35);
  f=mix(f*12.92,1.055*pow(max(f,1e-5),vec3(1./2.4))-.055,step(.0031308,f));gl_FragColor=vec4(f+(hash(gl_FragCoord.xy+fract(time)*61.)-.5)/140.,1.);}`;

// ------------------------------------------------------------------ set building
// Everything still is merged into a few meshes by material; colour is per vertex.
const Kit=()=>{const lists={};const add=(kind,g,color,m)=>{g=g.index?g.toNonIndexed():g;if(m)g.applyMatrix4(m);const c=T.lin(color),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++){a[i*3]=c.r;a[i*3+1]=c.g;a[i*3+2]=c.b}(lists[kind]||=[]).push([g.attributes.position.array,g.attributes.normal.array,a]);g.dispose()};
  const build=kind=>{const l=lists[kind]||[],n=l.reduce((a,x)=>a+x[0].length,0),o=[0,1,2].map(()=>new Float32Array(n));let k=0;for(const q of l){for(let i=0;i<3;i++)o[i].set(q[i],k);k+=q[0].length}const g=new THREE.BufferGeometry();['position','normal','color'].forEach((s,i)=>g.setAttribute(s,new THREE.BufferAttribute(o[i],3)));return g};return {add,build}};
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),typeof s==='number'?V(s,s,s):s);
const roundRect=(w,h,r)=>{const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
const slab=(w,h,d,r=.06,b=.025)=>{const g=new THREE.ExtrudeGeometry(roundRect(w-2*b,h-2*b,r),{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:5});g.translate(0,0,-d/2+b);return g};
const lathe=(pts,seg=96)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),seg);
const archG=(ri,ro,h,depth)=>{const s=new THREE.Shape();s.moveTo(ro,0);s.lineTo(ro,h);s.absarc(0,h,ro,0,Math.PI,false);s.lineTo(-ro,0);s.lineTo(-ri,0);s.lineTo(-ri,h);s.absarc(0,h,ri,Math.PI,0,true);s.lineTo(ri,0);s.closePath();return new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2,curveSegments:40})};

// The blurred-reflection maker in three.js keeps one shared box for good, and that box keeps every renderer that drew it.
// Catch what it draws and let go of it, or each visit leaves about 10 MB behind.
const reflections=(r,scene,...a)=>{const draw=r.render,seen=[];r.render=(s,c)=>{if(s.isMesh)seen.push(s);draw(s,c)};
  const g=new THREE.PMREMGenerator(r),t=g.fromScene(scene,...a);g.dispose();r.render=draw;for(const m of seen){m.material.dispose();m.geometry.dispose()}return t};
const make=(el,P)=>{
  const Q=scale(P),{tok,unit,money,val}=Q,B=mint(P,Q),{N}=B,rnd=rng(11),reduced=T.reduced,off=[],trash=[],keep=o=>{trash.push(o);return o};
  const S=T.stage(el,{fov:36}),{r,scene,cam,canvas}=S;r.autoClear=false;r.setClearColor(0x000000,1);r.shadowMap.autoUpdate=false;r.shadowMap.type=THREE.PCFSoftShadowMap;
  canvas.style.touchAction='none';
  const BL=.493*Math.pow(8000/Math.max(500,N),.22),BW=BL*.424;                                              // a bill, a little larger when there are fewer
  let W=innerWidth,H=innerHeight,time=0,K=0,pods=[],podOf=new Int8Array(P.sessions.length);
  const U={time:{value:0},shMap:{value:null},shMat:{value:new THREE.Matrix4()},keyP:{value:V(7,17,15)},keyC:{value:new THREE.Color(1.26,1.20,1.05)},beamP:{value:[V(),V(),V()]},beamD:{value:[V(0,-1,0),V(0,-1,0),V(0,-1,0)]},beamC:{value:[V(),V(),V()]},glow:{value:1},sel:{value:-1},beat:{value:0},still:{value:reduced?1:0}};
  const shader=(v,f,u={},o={})=>keep(new THREE.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...U,...u},extensions:{derivatives:true},...o}));

  // ---------------------------------------------------------------- light
  const env=(()=>{const s=new THREE.Scene(),box=new THREE.Mesh(new THREE.BoxGeometry(40,24,40),new THREE.MeshBasicMaterial({color:new THREE.Color(.16,.035,.022),side:THREE.BackSide}));s.add(box);
    const p=(x,y,z,w,h,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(...c),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};
    p(0,11,6,16,5,[7,6,5]);p(-17,4,6,3,14,[8,4.6,1.8]);p(17,4,6,3,14,[8,4.6,1.8]);p(-9,6,17,2,12,[5,4.6,4]);p(10,7,17,5,4,[6,5.4,4.6]);p(0,-11,0,30,30,[.75,.16,.04]);p(0,5,-18,26,3,[4,1.5,.3]);
    const t=reflections(r,s,.02);s.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});return keep(t)})();
  scene.environment=env.texture;
  const key=new THREE.SpotLight(0xffffff,2.1,0,.62,.5,0);key.color.setRGB(1,.92,.8);key.position.copy(U.keyP.value);key.target.position.set(0,3.4,0);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.near=8;key.shadow.camera.far=36;key.shadow.bias=-.0006;key.shadow.normalBias=.03;scene.add(key,key.target);
  const fill=new THREE.PointLight(0xffffff,.5,0,0);fill.color.setRGB(1,.42,.16);fill.position.set(0,2,-3);scene.add(fill);

  // ---------------------------------------------------------------- the set
  const kit=Kit(),bulbs=[];const C={cherry:'#b3121b',deep:'#6d0b12',tang:'#f2590f',gold:'#f0b13c',cream:'#fbe6c0',amber:'#f99a17'};
  const bulb=(x,y,z,s,ph,g,p=0)=>bulbs.push(x,y,z,s,ph,g,p);
  // nested arches, stepping towards the audience
  const AH=3.75,AR=[[6.4,7.5,C.amber,'lac',-6.6],[7.5,8.9,C.cherry,'lac',-6.0],[8.9,10.2,C.tang,'lac',-5.3],[10.2,11.4,C.amber,'lac',-4.6],[11.4,13.2,C.cherry,'lac',-3.8],[13.2,24,C.tang,'lac',-2.9]];
  AR.forEach(([a,b,c,k,z],i)=>{kit.add(k,archG(a,b,AH,.9),c,M4(0,0,z-.9));const rr=a+.22,leg=9,arc=Math.round(rr*Math.PI/.62);if(i===0||i%2===1)for(let q=-leg;q<=arc+leg;q++){let x,y;if(q<0){x=rr;y=AH+q*.6}else if(q>arc){x=-rr;y=AH-(q-arc)*.6}else{const t=q/arc*Math.PI;x=Math.cos(t)*rr;y=AH+Math.sin(t)*rr}if(y>.2)bulb(x,y,z+.1,.085,q+400,i%2)}});
  // dais, drum and the rings of the glass
  kit.add('lac',lathe([[0,.36],[5.55,.36],[5.62,.33],[5.65,.28],[5.65,0]]),C.tang);kit.add('gold',lathe([[5.64,.02],[5.72,.04],[5.72,.09],[5.64,.11]]),C.gold);
  kit.add('lac',lathe([[0,.72],[4.95,.72],[5.02,.69],[5.05,.64],[5.05,.36]]),C.cherry);
  kit.add('gold',lathe([[4.62,.72],[4.62,.80],[4.5,.86],[4.42,.9],[4.36,1.0],[4.34,1.42],[4.40,1.52],[4.46,1.60],[4.46,1.72],[4.36,1.78],[4.12,1.80],[4.10,1.76],[4.10,1.6]]),C.gold);kit.add('dark',new THREE.CircleGeometry(4.12,64),'#1a0304',M4(0,1.66,0,-Math.PI/2));for(let i=1;i<9;i++)kit.add('gold',new THREE.TorusGeometry(i*.5-.1,.018,5,64),C.gold,M4(0,1.7,0,Math.PI/2));for(let i=0;i<18;i++)kit.add('gold',new THREE.BoxGeometry(.03,.03,3.6),C.gold,M4(Math.sin(i/18*TAU)*2.2,1.69,Math.cos(i/18*TAU)*2.2,0,i/18*TAU));
  for(let i=0;i<72;i++){const a=i/72*TAU;kit.add('dark',new THREE.BoxGeometry(.15,.34,.04),'#2a0506',M4(Math.sin(a)*4.36,1.2,Math.cos(a)*4.36,0,a))}   // vents of the wind machine
  for(let i=0;i<64;i++){const a=i/64*TAU;bulb(Math.sin(a)*4.47,1.66,Math.cos(a)*4.47,.062,i,4)}for(let i=0;i<78;i++){const a=i/78*TAU;bulb(Math.sin(a)*5.68,.2,Math.cos(a)*5.68,.06,i,2)}
  const top=Kit(),topB=[];                                                                               // the rim rises with the glass
  top.add('gold',lathe([[4.0,-.12],[4.14,-.16],[4.2,-.05],[4.24,.1],[4.4,.26],[4.62,.36],[4.66,.42],[4.6,.48],[4.36,.42],[4.1,.26],[4.0,.06],[4.0,-.12]]),C.gold);
  // front step for the contestants, the stage lip and a truss
  const podZ=x=>6.7-x*x*.021;
  {const s=new THREE.Shape(),n=24,w=9.6;for(let i=0;i<=n;i++){const x=mix(-w,w,i/n);s[i?'lineTo':'moveTo'](x,-(podZ(x)+.78))}for(let i=n;i>=0;i--){const x=mix(-w,w,i/n);s.lineTo(x,-(podZ(x)-.62))}s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:.42,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:2});g.rotateX(-Math.PI/2);kit.add('lac',g,C.cherry);
    for(let i=0;i<54;i++){const x=mix(-9.4,9.4,i/53);bulb(x,.26,podZ(x)+.85,.06,i,2)}}
  kit.add('lac',lathe([[17,0],[17.12,-.05],[17.12,-.7],[16.8,-.75]],160),C.deep,M4(0,0,-6.4));for(let i=0;i<92;i++){const a=(i/91-.5)*2;bulb(Math.sin(a)*17.14,-.3,Math.cos(a)*17.14-6.4,.075,i,0)}
  for(const z of [3,-1.5]){for(const [y,d] of [[13.6,0],[14.2,0],[13.9,.5]])kit.add('dark',new THREE.CylinderGeometry(.06,.06,30,6),'#2b1512',M4(0,y,z+d,0,0,Math.PI/2));for(let i=0;i<30;i++)kit.add('dark',new THREE.CylinderGeometry(.03,.03,.95,5),'#2b1512',M4(-14.5+i,13.9,z,0,0,i%2?.72:-.72))}
  // two big dollar signs in bulbs
  for(const sx of [-1,1]){const x=sx*9.2,y=4.4,z=-1.7,pts=[];for(let i=0;i<=40;i++){const t=i/40,a=t<.5?mix(.35,Math.PI*1.5,t*2):mix(Math.PI*.5,-Math.PI*.65-.02,t*2-1),cy=t<.5?.68:-.68;pts.push(V(Math.cos(a)*1.0,cy+Math.sin(a)*.70,0))}
    const cv=new THREE.CatmullRomCurve3(pts),g=new THREE.TubeGeometry(cv,90,.30,12);g.scale(1,1,.7);kit.add('gold',g,C.gold,M4(x,y,z,0,-sx*.25,0,1.3));for(const e of [0,1]){const q=cv.getPoint(e);kit.add('gold',new THREE.SphereGeometry(.30,14,10),C.gold,M4(x+q.x*1.3*Math.cos(sx*.25),y+q.y*1.3,z+q.x*1.3*Math.sin(sx*.25),0,0,0,V(1.3,1.3,.9)))}
    kit.add('gold',new THREE.CylinderGeometry(.17,.17,4.9,14),C.gold,M4(x,y,z));for(const e of [-1,1])kit.add('gold',new THREE.SphereGeometry(.17,12,8),C.gold,M4(x,y+e*2.45,z));
    for(let i=0;i<=22;i++){const q=cv.getPointAt(i/22);bulb(x+(q.x*Math.cos(sx*.25))*1.3-sx*.07,y+q.y*1.3,z+q.x*1.3*Math.sin(sx*.25)+.30,.085,i,1)}
    kit.add('lac',lathe([[0,2.02],[1.35,2.02],[1.4,1.96],[1.4,0]],48),C.cherry,M4(x,0,z));kit.add('gold',lathe([[1.42,1.86],[1.48,1.9],[1.48,1.99],[1.4,2.04],[0,2.05]],48),C.gold,M4(x,0,z));kit.add('gold',lathe([[1.4,0],[1.5,.02],[1.5,.16],[1.4,.2]],48),C.gold,M4(x,0,z))}
  // date board
  const BZ=-3.4,BY=10.0;kit.add('gold',slab(5.9,1.72,.5,.3,.06),C.gold,M4(0,BY,BZ));kit.add('lac',slab(5.55,1.38,.5,.2,.04),C.deep,M4(0,BY,BZ+.05));for(const s of [-2.6,2.6])kit.add('gold',new THREE.CylinderGeometry(.05,.05,3,8),C.gold,M4(s,BY+2.2,BZ));
  {const n=54,w=5.72,h=1.54,per=2*(w+h);for(let i=0;i<n;i++){let q=i/n*per,x,y;if(q<w){x=-w/2+q;y=h/2}else if(q<w+h){x=w/2;y=h/2-(q-w)}else if(q<2*w+h){x=w/2-(q-w-h);y=-h/2}else{x=-w/2;y=-h/2+(q-2*w-h)}bulb(x,BY+y,BZ+.29,.06,i,3)}}
  const std=(o)=>keep(new THREE.MeshStandardMaterial({vertexColors:true,...o})),matG=std({metalness:1,roughness:.31,envMapIntensity:.95}),matL=std({metalness:0,roughness:.2,envMapIntensity:.62}),matD=std({metalness:.4,roughness:.6,envMapIntensity:.5});
  const solid=(k,kind,m,to=scene)=>{const o=new THREE.Mesh(k.build(kind),m);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;to.add(o);return o};
  solid(kit,'gold',matG);solid(kit,'lac',matL);solid(kit,'dark',matD);
  const crown=new THREE.Group();scene.add(crown);solid(top,'gold',matG,crown);
  const glassM=shader(POS_V,GLASS_F,{},{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}),glass=new THREE.Mesh(new THREE.CylinderGeometry(4.07,4.07,Y1-Y0,96,1,true).translate(0,(Y1+Y0)/2,0),glassM);glass.renderOrder=5;crown.add(glass);
  const back=new THREE.Mesh(new THREE.PlaneGeometry(16,16),shader(POS_V,BACK_F));back.position.set(0,6,-7.45);scene.add(back);
  const floorU={mirror:{value:null},res:{value:new THREE.Vector2()},camP:{value:cam.position}},floor=new THREE.Mesh(new THREE.CircleGeometry(17.02,128).rotateX(-Math.PI/2),shader(POS_V,FLOOR_F,floorU));floor.position.z=-6.4;scene.add(floor);
  // bulbs
  const inst=(g,n,at)=>{const q=new THREE.InstancedBufferGeometry();q.index=g.index;for(const k of ['position','normal','uv','part'])if(g.attributes[k])q.setAttribute(k,g.attributes[k]);q.instanceCount=n;for(const k in at)q.setAttribute(k,at[k]);return q},IA=(a,n,dyn)=>{const b=new THREE.InstancedBufferAttribute(a,n);if(dyn)b.setUsage(THREE.DynamicDrawUsage);return b};
  const bulbM=shader(BULB_V,BULB_F);let bulbMesh=null,litA=null,podBulb=0;
  // audience, seen from behind
  const crowd=(()=>{const g0=new THREE.SphereGeometry(.23,14,10),g1=new THREE.SphereGeometry(.5,16,10),k=Kit();g0.scale(.92,1.15,.98);g0.translate(0,.56,0);g1.scale(1.02,.62,.6);k.add('a',g0,'#ffffff');k.add('a',g1,'#ffffff');const ne=new THREE.CylinderGeometry(.1,.14,.3,8);ne.translate(0,.5,0);k.add('a',ne,'#ffffff');const bo=new THREE.CylinderGeometry(.42,.42,6,12);bo.scale(1,1,.6);bo.translate(0,-3.1,0);k.add('a',bo,'#ffffff');
    const g=k.build('a'),n=100,a=new Float32Array(n*4);for(let i=0;i<n;i++){const row=i/50|0,q=i%50;a[i*4]=(q-24.5)*1.06+(row%2)*.5+(rnd()-.5)*.35;a[i*4+1]=1.34+(rnd()-.5)*.26;a[i*4+2]=12.6+row*.95;a[i*4+3]=rnd()}
    const m=new THREE.Mesh(inst(g,n,{iP:IA(a,4)}),shader(`attribute vec4 iP;uniform float time,beat,duck;varying vec3 vN,vW;varying float vR;void main(){vR=iP.w;float b=sin(time*(1.2+iP.w)+iP.w*50.)*.02+beat*.16*abs(sin(time*8.+iP.w*9.));float c=cos(iP.w*3.-1.5),s=sin(iP.w*3.-1.5);vec3 p=position*(.92+.2*fract(iP.w*7.));p.x+=p.y*.05*sin(time*.8+iP.w*30.);vW=p+iP.xyz+vec3(0.,b-duck,0.);vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      `varying vec3 vN,vW;varying float vR;uniform float glow;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float f=pow(1.-max(dot(n,v),0.),3.),up=max(n.y,0.);vec3 c=vec3(.030,.006,.007)*(1.+vR)+vec3(1.,.40,.12)*f*(.35+up)*.75*(.6+.4*vR);gl_FragColor=vec4(c,1.);}`));m.frustumCulled=false;scene.add(m);return m})();crowd.material.uniforms.duck={value:0};
  // searchlights
  const cone=new THREE.CylinderGeometry(.12,1.35,18,40,1,true);cone.translate(0,-9,0);cone.rotateX(-Math.PI/2);   // points along +z after lookAt
  const beamCol=[[1.0,.62,.22],[1,.86,.62],[1,.30,.16],[1,.62,.22],[1,.86,.62],[1,.30,.16]],beams=beamCol.map((c,i)=>{const m=new THREE.Mesh(cone,shader(BEAM_V,BEAM_F,{col:{value:V(...c)}},{transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));m.position.set([-10,0,10,-5.5,5.5,2][i],13.5,[-1.5,3,-1.5,3,3,-1.5][i]);m.renderOrder=6;m.frustumCulled=false;scene.add(m);return m}),lampG=[];
  const aim=V(),tmp=V(),tmp2=V();

  // ---------------------------------------------------------------- the bills
  const F=n=>new Float32Array(n),px=F(N),py=F(N),pz=F(N),vx=F(N),vy=F(N),vz=F(N),wx=F(N),wy=F(N),wz=F(N),t0=F(N),dur=F(N),due=F(N),s0=F(N*3),s1=F(N*3),aux=F(N),st=new Uint8Array(N),cell=new Int32Array(N).fill(-1),pod=new Int8Array(N),place=new Uint16Array(N);
  const aP=F(N*4),aA=F(N*4),aN=F(N*4),aS=F(N*4),aC=F(N*3);
  const colorOf=j=>{const p=pods[podOf[j]];return p&&!p.rest?INKS[j]:REST};
  // words that belong to each bill: session names, dates, digits
  const rowsD=Math.min(100,Math.ceil(B.days.length/12)),wordsH=Math.ceil(P.sessions.length/4)+rowsD+1>85?4096:2048,CELL=24/wordsH,rowsN=Math.min(Math.ceil(P.sessions.length/4),(wordsH/24|0)-rowsD-1),named=rowsN*4>=P.sessions.length?P.sessions.length:rowsN*4-1,words=(()=>{const c=document.createElement('canvas');c.width=2048;c.height=wordsH;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,2048,wordsH);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
    // there is room for a few hundred names; notes of the smallest sessions say so, and show the name when they are picked up
    P.sessions.slice(0,named+1).forEach((s,i)=>{const t=fitText(x,i<named?T.name(s.k):'One of the smaller sessions',20,500,14);x.fillText(t,(i%4)*512+256,(i>>2)*24+12.5)});x.font=`700 20px ${SANS}`;B.days.slice(0,rowsD*12).forEach((d,i)=>x.fillText(T.date(d.k,{year:'numeric'}),(i%12+.5)*2048/12,(rowsN+(i/12|0))*24+12.5));
    const r0=rowsN+rowsD;x.font=`700 21px ${SANS}`;for(let d=0;d<10;d++)x.fillText(String(d),d*64+32,r0*24+12.5);const t=keep(new THREE.CanvasTexture(c));t.anisotropy=8;t.r0=r0;return t})();
  const art=keep(inkTex(1024,512,Q)),billU={size:{value:new THREE.Vector2(BL,BW)},art:{value:art},words:{value:words},atlas:{value:new THREE.Vector4(CELL,rowsN*CELL,words.r0*CELL,0)},bright:{value:1}};
  const at={iP:IA(aP,4,1),iA:IA(aA,4,1),iN:IA(aN,4,1),iS:IA(aS,4),iC:IA(aC,3)};
  const fine=new THREE.PlaneGeometry(1,1,9,2),rough=new THREE.PlaneGeometry(1,1,2,1),billM=shader(BILL_V,BILL_F,billU,{side:THREE.DoubleSide});
  const bills=new THREE.Mesh(inst(fine,N,at),billM),billsLo=new THREE.Mesh(inst(rough,N,at),billM);bills.frustumCulled=billsLo.frustumCulled=false;billsLo.castShadow=true;billsLo.customDepthMaterial=shader(BILL_V,DEPTH_F,billU,{side:THREE.DoubleSide});scene.add(bills,billsLo);
  // bricks
  const MAXB=400,bP=F(MAXB*4),bH=F(MAXB*4),bC=F(MAXB*3),bAt={iP:IA(bP,4,1),iH:IA(bH,4,1),iC:IA(bC,3,1)},brickG=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),bricks=new THREE.Mesh(inst(brickG,0,bAt),shader(BRICK_V,BRICK_F,{art:{value:art}}));bricks.frustumCulled=false;bricks.castShadow=true;bricks.customDepthMaterial=shader(BRICK_V,DEPTH_F);scene.add(bricks);

  // ---------------------------------------------------------------- split-flap digits
  const glyphs=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=1536;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,1024,1536);x.fillStyle='#fff';
    GLYPHS.forEach((g,i)=>{const cx=(i%8)*128+64,cy=(i>>3)*192+100;x.save();x.beginPath();x.rect((i%8)*128,(i>>3)*192,128,192);x.clip();x.font=`800 158px ${BIG}`;try{x.fontStretch='condensed'}catch{}x.textAlign='center';x.textBaseline='alphabetic';const d=g[0],w=x.measureText(d).width,k=Math.min(1,(g.length>1?90:112)/w);x.translate(cx-(g.length>1?12:0),cy+54);x.scale(k,1);x.fillText(d,0,0);x.restore();if(g.length>1){x.beginPath();x.arc(cx+46,cy+46,11,0,TAU);x.fill();if(g[1]==='.')return;x.beginPath();x.moveTo(cx+57,cy+46);x.quadraticCurveTo(cx+56,cy+72,cx+36,cy+80);x.quadraticCurveTo(cx+46,cy+66,cx+44,cy+54);x.fill()}});
    const t=keep(new THREE.CanvasTexture(c));t.anisotropy=8;return t})();
  const flipG=(()=>{const p=[],a=[];for(let k=0;k<3;k++)for(const [x,y] of [[-.5,0],[.5,0],[.5,1],[-.5,0],[.5,1],[-.5,1]]){p.push(x,y,0);a.push(k)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('part',new THREE.Float32BufferAttribute(a,1));return g})();
  const MAXF=72,fP=F(MAXF*4),fG=F(MAXF*4),flips=new Uint8Array(MAXF),fAt={iP:IA(fP,4,1),iG:IA(fG,4,1)},flap=new THREE.Mesh(inst(flipG,0,fAt),shader(FLIP_V,FLIP_F,{glyphs:{value:glyphs}},{side:THREE.DoubleSide}));flap.frustumCulled=false;scene.add(flap);let flicks=0;
  const flaps=s=>[...s].reduce((o,q)=>{if(q===','||q==='.')o[o.length-1]+=q;else o.push(q);return o},[]);
  const digits=(v,room)=>{const o=flaps(v>0&&v<.995&&!tok?v<.005&&unit>.005?'<1¢':unit>=1?T.usd(v):money(v):money(v));return o.length>room?flaps((tok?'':'$')+T.tok(v)):o};
  const showCells=(from,count,list,right)=>{for(let i=0;i<count;i++)if(time-fG[(from+i)*4+2]<.15)return;for(let i=0;i<count;i++){const j=right?i-(count-list.length):i,g=GI.get(list[j]??' ')??0,o=(from+i)*4;if(flips[from+i]!==g){fG[o]=fG[o+1];fG[o+1]=g;flips[from+i]=g;fG[o+2]=time;flicks++;fAt.iG.needsUpdate=true}}};

  // ---------------------------------------------------------------- the contestants: top sessions, in the order they began
  let podG=null,cnt=new Int32Array(1),shown=new Float32Array(1),ground=null;const pile=F(108*76);
  const GX=108,GZ=76,GS=.25,cellAt=(x,z)=>clamp((z+7.5)/GS|0,0,GZ-1)*GX+clamp((x+13.5)/GS|0,0,GX-1);
  const wrap=(x,s,w,px,min,lines)=>{for(let p=px;;p-=2){x.font=`700 ${p}px ${SANS}`;const l=[];let q='';for(const word of s.split(/\s+/)){const t=q?q+' '+word:word;if(x.measureText(t).width<=w||!q)q=t;else{l.push(q);q=word}}if(q)l.push(q);if((l.length<=lines&&l.every(t=>x.measureText(t).width<=w))||p<=min){const o=l.slice(0,lines);if(l.length>lines)o[lines-1]+='…';return [o.map(t=>{while(t.length>2&&x.measureText(t).width>w)t=t.slice(0,-2)+'…';return t}),p]}}};
  const layout=k=>{
    K=k;if(podG){scene.remove(podG);podG.traverse(o=>{o.geometry?.dispose();if(o.userData.own){o.material.map?.dispose();o.material.dispose()}})}podG=new THREE.Group();scene.add(podG);
    const ss=P.sessions,more=ss.length-k,best=ss.slice(0,k).map((s,i)=>({s,j:i,first:Math.min(...s.rows.map(q=>q.d))})).sort((a,b)=>a.first-b.first||b.j-a.j);pods=best.map(b=>({...b,c:val(b.s),name:T.name(b.s.k),ink:INKS[b.j]}));
    if(more>0)pods.unshift({rest:true,j:-2,first:P.days[0].k,c:ss.slice(k).reduce((a,s)=>a+val(s),0),name:more===1?T.name(ss[k].k):`${num(more)} other sessions`,ink:REST});
    podOf.fill(0);pods.forEach((p,i)=>{if(!p.rest)podOf[p.j]=i});const n=pods.length,sp=k>=8?1.72:k>=6?1.62:1.34,w=sp-.16,own=Kit();pods.sp=sp;
    const fill=new Int32Array(n);for(let i=0;i<N;i++){const p=pod[i]=podOf[B.ses[i]];place[i]=fill[p]++;const j=B.ses[i],c=T.lin(colorOf(j));aC[i*3]=c.r;aC[i*3+1]=c.g;aC[i*3+2]=c.b;aS[i*4]=B.day[i];aS[i*4+1]=j;aS[i*4+2]=i+1;aS[i*4+3]=Math.min(j,named);rnd()}at.iC.needsUpdate=at.iS.needsUpdate=true;
    const list=bulbs.slice();podBulb=list.length/7;let f=0;const cw=Math.min(.235,(w-.16)/5);
    pods.forEach((p,i)=>{p.full=fill[i];p.x=(i-(n-1)/2)*sp;p.z=podZ(p.x);p.top=1.98;p.lit=1;const h=1.44,y=.5+h/2;
      own.add('lac',slab(w,h,.94,.16,.05),p.ink,M4(p.x,y,p.z));own.add('gold',slab(w+.06,.1,1.02,.03,.03),C.gold,M4(p.x,1.93,p.z));own.add('gold',slab(w+.05,.08,1.0,.02,.02),C.gold,M4(p.x,.55,p.z));
      p.cells=f;for(let q=0;q<5;q++,f++){fP.set([p.x+(q-2)*(cw+.012),1.63,p.z+.505,cw],f*4);fG[f*4+3]=.36}
      const c=document.createElement('canvas');c.width=384;c.height=212;const x=c.getContext('2d');x.fillStyle=p.ink;x.fillRect(0,0,384,212);const gr=x.createLinearGradient(0,0,0,212);gr.addColorStop(0,'#fff3');gr.addColorStop(.5,'#fff0');gr.addColorStop(1,'#0003');x.fillStyle=gr;x.fillRect(0,0,384,212);
      const [l,fs]=wrap(x,p.name,360,54,34,3);x.font=`700 ${fs}px ${SANS}`;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fffaf0';x.shadowColor='#0006';x.shadowBlur=4;l.forEach((t,q)=>x.fillText(t,192,107+(q-(l.length-1)/2)*fs*1.12));
      const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;const m=new THREE.Mesh(new THREE.PlaneGeometry(w-.14,(w-.14)*212/384),new THREE.MeshBasicMaterial({map:t}));m.userData.own=true;m.position.set(p.x,1.39-(w-.14)*212/768,p.z+.476);podG.add(m);p.panel=m.material;
      for(let q=0;q<=6;q++)list.push(p.x-w/2+.06+q*(w-.12)/6,1.93,p.z+.545,.036,q,5,1);});
    for(const kind of ['gold','lac']){const m=new THREE.Mesh(own.build(kind),kind==='gold'?matG:matL);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;podG.add(m)}
    pods.board=f;for(let q=0;q<6;q++,f++){fP.set([(q-2.5)*.88,BY,BZ+.34,.83],f*4);fG[f*4+3]=1.16}flap.geometry.instanceCount=f;flips.fill(0);for(let i=0;i<f;i++){fG[i*4]=fG[i*4+1]=0;fG[i*4+2]=-9}fAt.iP.needsUpdate=fAt.iG.needsUpdate=true;
    const bn=list.length/7,p4=F(bn*4),b3=F(bn*3);for(let i=0;i<bn;i++){p4.set(list.slice(i*7,i*7+4),i*4);b3.set(list.slice(i*7+4,i*7+7),i*3)}litA=IA(b3,3,1);if(bulbMesh){scene.remove(bulbMesh);bulbMesh.geometry.dispose()}bulbMesh=new THREE.Mesh(inst(new THREE.IcosahedronGeometry(1,1),bn,{iP:IA(p4,4),iB:litA}),bulbM);bulbMesh.frustumCulled=false;scene.add(bulbMesh);
    cnt=new Int32Array(n);shown=new Float32Array(n).fill(-1);for(let i=0;i<N;i++)if(st[i]===STK)cnt[pod[i]]++;
    // ground that loose bills can land on
    ground=F(GX*GZ);for(let z=0;z<GZ;z++)for(let x=0;x<GX;x++){const X=(x+.5)*GS-13.5,Z=(z+.5)*GS-7.5,q=Math.hypot(X,Z);let y=Math.hypot(X,Z+6.4)>17?-1.3:0;if(q<5.6)y=.36;if(q<5)y=.72;if(q<4.45)y=Y0-.03;if(Math.abs(X)<9.5&&Z<podZ(X)+.76&&Z>podZ(X)-.6)y=Math.max(y,.5);for(const p of pods)if(Math.abs(X-p.x)<w/2&&Math.abs(Z-p.z)<.5)y=1.98;if(Math.hypot(Math.abs(X)-9.2,Z+1.7)<1.4)y=2.05;ground[z*GX+x]=y}
  };

  // ---------------------------------------------------------------- how a bill flies
  let fan=.7,wind=.7,lift=0,liftTo=0,m=0,goal=0;const G=9.5,ptr={on:false,o:V(),d:V(0,0,-1),v:V(),s:0};
  const tumble=i=>{wx[i]=(rnd()-.5)*12;wy[i]=(rnd()-.5)*8;wz[i]=(rnd()-.5)*12};
  const drop=(i,x,y,z)=>{px[i]=x;py[i]=y;pz[i]=z;st[i]=AIR;aA[i*4+3]=1;tumble(i)};
  const unpile=i=>{if(cell[i]>=0){pile[cell[i]]-=BL*BW*.085/(GS*GS);if(pile[cell[i]]<0)pile[cell[i]]=0;cell[i]=-1}};
  // out of the rim in a fountain and down onto its own session
  const send=i=>{unpile(i);st[i]=OUT;t0[i]=time;due[i]=0;const x=px[i],z=pz[i],o=i*3;s0[o]=Math.hypot(x,z);s0[o+1]=py[i];s0[o+2]=Math.atan2(z,x);const h=clamp((py[i]-Y0)/(Y1-Y0)),A=dur[i]=.45+.55*(1-h)+rnd()*.25,rm=.3+rnd()*1.3;aux[i]=3.6+rnd()*2.6;s1[o]=rm;s1[o+1]=2+rnd()*.8;s1[o+2]=vy[i]*A;tumble(i)};
  const land=i=>{const p=pod[i];st[i]=STK;cnt[p]++;aA[i*4+3]=0;thud+=.02};
  const free=i=>{const p=pods[pod[i]];due[i]=0;if(st[i]===STK){cnt[pod[i]]--;px[i]=p.x+(rnd()-.5)*.3;py[i]=p.top+place[i]/100*BH;pz[i]=p.z+(rnd()-.5)*.1}else if(st[i]===OUT&&time-t0[i]<dur[i]){st[i]=AIR;aA[i*4+3]=1;return}else if(st[i]!==OUT)return;back_(i)};
  const back_=i=>{unpile(i);const o=i*3,a=rnd()*TAU,q=Math.sqrt(rnd())*2.6;st[i]=RET;t0[i]=time;s0[o]=px[i];s0[o+1]=py[i];s0[o+2]=pz[i];s1[o]=Math.cos(a)*q;s1[o+1]=Y1+.1;s1[o+2]=Math.sin(a)*q;const ap=Math.max(py[i],Y1)+1.3+rnd()*1.7;vy[i]=Math.sqrt(26*(ap-py[i]));dur[i]=(vy[i]+Math.sqrt(26*(ap-Y1-.1)))/13;aux[i]=aA[i*4+3]||PW/BL;tumble(i)};
  let thud=0,flyers=0;
  const turn=(i,dt,j)=>{let nx=aN[j],ny=aN[j+1],nz=aN[j+2],ax=aA[j],ay=aA[j+1],az=aA[j+2];const X=wx[i]*dt,Y=wy[i]*dt,Z=wz[i]*dt;
    const a=nx+Y*nz-Z*ny,b=ny+Z*nx-X*nz,c=nz+X*ny-Y*nx;let l=1/Math.sqrt(a*a+b*b+c*c);nx=a*l;ny=b*l;nz=c*l;const d=ax+Y*az-Z*ay,e=ay+Z*ax-X*az,f=az+X*ay-Y*ax,k=d*nx+e*ny+f*nz,p=d-k*nx,q=e-k*ny,s=f-k*nz;l=1/Math.sqrt(p*p+q*q+s*s);
    aN[j]=nx;aN[j+1]=ny;aN[j+2]=nz;aA[j]=p*l;aA[j+1]=q*l;aA[j+2]=s*l};
  const settle=i=>{                                                                                      // lie down on the pile, sliding to a lower neighbour if it is steep
    const inside=lift<.5&&px[i]*px[i]+pz[i]*pz[i]<R*R;let c=cellAt(px[i],pz[i]);
    for(let s=0;s<7;s++){const h=ground[c]+pile[c];let b=c,bh=h-.16;const X=c%GX,Z=c/GX|0;for(let k=0;k<4;k++){const x=X+(k===0)-(k===1),z=Z+(k===2)-(k===3);if(x<0||z<0||x>=GX||z>=GZ)continue;if(inside&&Math.hypot((x+.5)*GS-13.5,(z+.5)*GS-7.5)>RIN-.1)continue;const q=z*GX+x,y=ground[q]+pile[q];if(y<bh){bh=y;b=q}}if(b===c)break;c=b;px[i]=(c%GX+rnd())*GS-13.5;pz[i]=((c/GX|0)+rnd())*GS-7.5}
    cell[i]=c;py[i]=ground[c]+pile[c]+.012;pile[c]+=BL*BW*.085/(GS*GS);st[i]=SET;t0[i]=time;vx[i]=vy[i]=vz[i]=0;
    const o=i*3,q=pile[c]>.25?.62:.2,sg=aN[i*4+1]<0?-1:1;s0[o]=(rnd()-.5)*q*2*sg;s0[o+1]=sg;s0[o+2]=(rnd()-.5)*q*2*sg;aux[i]=(rnd()-.5)*(pile[c]>.25?1.5:.7)};
  const fly=dt=>{
    const S=wind,open=lift>.5,t=time,sw=Math.min(1,dt*60),pu=ptr.on&&ptr.s>.05&&act!=='grab',ox=ptr.o.x,oy=ptr.o.y,oz=ptr.o.z,dx=ptr.d.x,dy=ptr.d.y,dz=ptr.d.z;flyers=0;
    const base=1.1,gr=act==='grab';
    for(let i=0;i<N;i++){const s=st[i],j=i*4;
      if(s===STK){if(due[i]&&t>=due[i])free(i);else continue}
      if(s===SET){const e=t-t0[i];
        if(due[i]&&t>=due[i]){goal>i?send(i):back_(i);continue}
        const r2=px[i]*px[i]+pz[i]*pz[i];if(act!=='flood'&&r2>R*R&&!due[i]&&rnd()<dt*2.2){back_(i);continue}
        if(S>.24&&(r2<20||open&&r2<70&&rnd()<.6)&&!due[i]&&rnd()<dt*(S-.2)*5){unpile(i);st[i]=AIR;vy[i]=2+rnd()*5*S;if(open){const k=(3+rnd()*4)/Math.sqrt(r2+1);vx[i]=-px[i]*k;vz[i]=-pz[i]*k}py[i]+=.05;tumble(i);continue}
        if(e<.45){const k=1-Math.exp(-11*dt),o=i*3;let a=mix(aN[j],s0[o],k),b=mix(aN[j+1],s0[o+1],k),c=mix(aN[j+2],s0[o+2],k),l=1/Math.max(.05,Math.hypot(a,b,c));a*=l;b*=l;c*=l;const q=aA[j]*a+aA[j+1]*b+aA[j+2]*c;let x=aA[j]-q*a,y=aA[j+1]-q*b,z=aA[j+2]-q*c;l=1/Math.max(1e-3,Math.hypot(x,y,z));aN[j]=a;aN[j+1]=b;aN[j+2]=c;aA[j]=x*l;aA[j+1]=y*l;aA[j+2]=z*l;aP[j]=px[i];aP[j+1]=mix(aP[j+1],py[i],k);aP[j+2]=pz[i];aP[j+3]=mix(aP[j+3],aux[i],k)}
        continue}
      if(s===AIR){
        if(due[i]&&t>=due[i]){if(goal>i)send(i);else due[i]=0}
        let x=px[i],y=py[i],z=pz[i];const h=(y-Y0)/(Y1-Y0),bx=.55*Math.sin(t*.8+y*.45),bz=.55*Math.cos(t*.67+y*.4),X=x-bx,Z=z-bz,r=Math.sqrt(X*X+Z*Z)+1e-3,rr=r/R,ix=X/r,iz=Z/r;
        const q1=Math.sin(x*1.1+t*1.9+z*.7),q2=Math.sin(y*.9+t*1.3+x*.8+i),q3=Math.sin(z*1.2-t*1.6+y*.6+i*1.7);let a,b,c;
        if(!open){                                                                                       // inside the glass: round and up along the walls, in at the top, down the middle
          const top=sm(.62,1.0,h),low=Math.exp(-(y-Y0)*1.1),vt=S*7.6*rr*(1.5-.62*rr),up=S*(9.2*rr*rr-1.5)*(1-top)+S*5.5*low-S*top*3.2+S*1.9*Math.sin(ix*2.2+t*1.6+iz*1.7+y*.7),ph=y*1.25-t*(1+2.6*S),hx=2*ix*iz*Math.cos(-ph)-(ix*ix-iz*iz)*Math.sin(-ph),lim=.58+.38*Math.min(1,Math.max(0,h))+.20*hx,vr=S*(-(rr>lim?(rr-lim)*17:0)-4.6*top*rr+1.6*low-1.5*rr+.9*Math.sin(y*1.4-t*1.1)-(rr>.88?(rr-.88)*22:0));
          const w=vt-S*3.4*hx*Math.min(1,rr*1.6);a=-iz*w+ix*vr+S*1.5*q2;b=up+S*1.9*q1;c=ix*w+iz*vr+S*1.5*q3}
        else{                                                                                             // glass up: a fountain that rains on the stage
          const co=Math.exp(-r*r/7),vt=S*5*Math.exp(-(r-4)*(r-4)/18),vr=S*(6.5*sm(4,8.5,y)*Math.exp(-r/11)-3.2*(1-sm(1.6,4.5,y))*sm(1,4,r)*(1-sm(6.5,9,r))),k=S*Math.exp(-r/9)*1.6+.3;
          a=-iz*vt+ix*vr+k*1.4*q2;b=S*17*co*(1-sm(7.5,12,y))+S*2.2*Math.exp(-r/6)+k*q1*.8;c=ix*vt+iz*vr+k*1.4*q3}
        if(pu){const ex=x-ox,ey=y-oy,ez=z-oz,l=ex*dx+ey*dy+ez*dz,fx=ex-l*dx,fy=ey-l*dy,fz=ez-l*dz,d2=fx*fx+fy*fy+fz*fz;if(d2<1.6&&l>0){const g=(1-d2/1.6)*2.2;a+=ptr.v.x*g+fx*ptr.s*1.5;b+=ptr.v.y*g+fy*ptr.s*1.5;c+=ptr.v.z*g+fz*ptr.s*1.5}}
        if(gr){const e=z-hp.z,f=x-hp.x,g=y-hp.y-.15;if(e>-.25&&f*f<1.2&&g<.95&&g>-3){const k=(1-f*f/1.2)*(g>0?1-g/.95:1);a+=(f<0?-9:9)*k;c-=7*k*(e>.6?1:0);b+=g>0?5*k:0}}
        a-=vx[i];b-=vy[i];c-=vz[i];const nx=aN[j],ny=aN[j+1],nz=aN[j+2],un=a*nx+b*ny+c*nz,sp=Math.sqrt(a*a+b*b+c*c),kn=1-Math.exp(-(2.6*sp+.6)*dt),kt=1-Math.exp(-(.34*sp+.25)*dt);
        vx[i]+=(kn-kt)*un*nx+kt*a;vy[i]+=(kn-kt)*un*ny+kt*b-G*dt;vz[i]+=(kn-kt)*un*nz+kt*c;
        // air turns a sheet to face it, late: that is what makes a falling note swing from side to side
        const ku=un*6*dt,cd=Math.exp(-(.55+.22*sp)*dt),jt=(S*16+3)*dt*base;wx[i]=(wx[i]+ku*(ny*c-nz*b)+(rnd()-.5)*jt)*cd;wy[i]=(wy[i]+ku*(nz*a-nx*c)+(rnd()-.5)*jt)*cd;wz[i]=(wz[i]+ku*(nx*b-ny*a)+(rnd()-.5)*jt)*cd;
        const wl=wx[i]*wx[i]+wy[i]*wy[i]+wz[i]*wz[i];if(wl>324){const k=18/Math.sqrt(wl);wx[i]*=k;wy[i]*=k;wz[i]*=k}
        turn(i,dt,j);x+=vx[i]*dt;y+=vy[i]*dt;z+=vz[i]*dt;
        if(!open){const q=x*x+z*z;if(q>RIN*RIN){const l=Math.sqrt(q),e=x/l,f=z/l,o=vx[i]*e+vz[i]*f;if(l>R+.4&&st[i]===AIR){px[i]=x;py[i]=y;pz[i]=z;back_(i);continue}x=e*RIN;z=f*RIN;if(o>0){vx[i]-=1.35*o*e;vz[i]-=1.35*o*f}}}
        else{if(x<-12.6||x>12.6){x=clamp(x,-12.6,12.6);vx[i]*=-.3}if(z<-5.6||z>10.4){z=clamp(z,-5.6,10.4);vz[i]*=-.3}if(y>13.2)vy[i]-=6*dt}
        px[i]=x;py[i]=y;pz[i]=z;
        if(st[i]===AIR&&vy[i]<.5){const q=cellAt(x,z),g=ground[q]+pile[q];if(y<g+.02){if(S>.24&&x*x+z*z<19){py[i]=g+.03;vy[i]=1+rnd()*3*S}else settle(i)}}
        aP[j]=px[i];aP[j+1]=py[i];aP[j+2]=pz[i];const fl=clamp(un*.34,-1.5,1.5);aP[j+3]+=(fl-aP[j+3])*Math.min(1,10*dt);flyers++;continue}
      if(s===OUT){flyers++;const o=i*3,e=t-t0[i],A=dur[i],v=aux[i],ym=Y1+.15;turn(i,dt,j);
        if(e<A){const u=e/A,u2=u*u,u3=u2*u,k=u2*(3-2*u),th=s0[o+2]+s1[o+1]*u2,q=mix(s0[o],s1[o],k);px[i]=Math.cos(th)*q;pz[i]=Math.sin(th)*q;py[i]=(2*u3-3*u2+1)*s0[o+1]+(u3-2*u2+u)*s1[o+2]+(3*u2-2*u3)*ym+(u3-u2)*v*A}
        else{const p=pods[pod[i]],ty=p.top+place[i]/100*BH+.02,tb=(v+Math.sqrt(v*v+2*11*Math.max(.1,ym-ty)))/11,w=e-A,u=w/tb,th=s0[o+2]+s1[o+1],mx=Math.cos(th)*s1[o],mz=Math.sin(th)*s1[o];
          if(u>=1){land(i);aP[j]=p.x;aP[j+1]=ty;aP[j+2]=p.z;continue}
          px[i]=mix(mx,p.x,u);pz[i]=mix(mz,p.z,u);py[i]=ym+v*w-5.5*w*w;aA[j+3]=mix(1,PW/BL,sm(.35,1,u));
          if(u>.74){const k=1-Math.exp(-22*dt*(u-.6)*2.5),sg=aN[j+1]<0?-1:1;let ny=mix(aN[j+1],sg,k),nx=aN[j]*(1-k),nz=aN[j+2]*(1-k),l=1/Math.hypot(nx,ny,nz);nx*=l;ny*=l;nz*=l;const sx=aA[j]<0?-1:1;let ax=mix(aA[j],sx,k),ay=aA[j+1]*(1-k),az=aA[j+2]*(1-k);const q=ax*nx+ay*ny+az*nz;ax-=q*nx;ay-=q*ny;az-=q*nz;l=1/Math.max(1e-3,Math.hypot(ax,ay,az));aN[j]=nx;aN[j+1]=ny;aN[j+2]=nz;aA[j]=ax*l;aA[j+1]=ay*l;aA[j+2]=az*l;wx[i]*=.94;wy[i]*=.94;wz[i]*=.94}}
        aP[j]=px[i];aP[j+1]=py[i];aP[j+2]=pz[i];aP[j+3]+=(.5*Math.sin(t*6+i)-aP[j+3])*Math.min(1,6*dt);continue}
      if(s===RET){flyers++;const o=i*3,e=t-t0[i],u=e/dur[i];turn(i,dt,j);
        if(u>=1){st[i]=AIR;aA[j+3]=1;px[i]=s1[o];py[i]=s1[o+1];pz[i]=s1[o+2];vx[i]=vz[i]=0;vy[i]=-3;if(goal>i)due[i]=t+rnd()*.3}
        else{px[i]=mix(s0[o],s1[o],u);pz[i]=mix(s0[o+2],s1[o+2],u);py[i]=s0[o+1]+vy[i]*e-6.5*e*e;aA[j+3]=mix(aux[i],1,sm(0,.6,u))}
        aP[j]=px[i];aP[j+1]=py[i];aP[j+2]=pz[i];aP[j+3]+=(.9*Math.sin(t*7+i)-aP[j+3])*Math.min(1,8*dt)}
    }
  };
  // Bills below the goal belong on the podiums, the rest belong in the air.
  const reconcile=(dt,quick)=>{const step=Math.max(1,Math.ceil(N*dt/(quick?.35:.9)));let k=0;
    while(m<goal&&k++<step){const i=m++;if(st[i]===AIR||st[i]===SET)due[i]=time+.001+rnd()*(quick?.5:.12);else if(st[i]===HAND||st[i]===HELD){}}
    while(m>goal&&k++<step){const i=--m;if(st[i]===STK||st[i]===OUT)due[i]=0,st[i]===STK?due[i]=time+.001+rnd()*.35:free(i);else due[i]=0}};
  const pour=()=>{for(let i=0;i<N;i++){const a=rnd()*TAU,q=Math.sqrt(rnd())*(R-.3),n=V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),x=V(rnd()-.5,rnd()-.5,rnd()-.5).cross(n).normalize(),j=i*4;aN.set([n.x,n.y,n.z,rnd()],j);aA.set([x.x,x.y,x.z,1],j);drop(i,Math.cos(a)*q,Y0+.3+rnd()*(Y1-Y0-.8),Math.sin(a)*q);const v=3+3*q/R;vx[i]=-Math.sin(a)*v;vz[i]=Math.cos(a)*v;aP.set([px[i],py[i],pz[i],0],j)}};

  // ---------------------------------------------------------------- the glove
  const hand=new THREE.Group();hand.visible=false;scene.add(hand);const fingers=[];
  {const white=keep(new THREE.MeshStandardMaterial({color:T.lin('#fff6e6'),roughness:.62,envMapIntensity:.75})),sleeve=keep(new THREE.MeshStandardMaterial({color:T.lin(C.cherry),roughness:.4,envMapIntensity:.7})),gold=keep(new THREE.MeshStandardMaterial({color:T.lin(C.gold),metalness:1,roughness:.25}));
    const add=(g,m,p,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o},pill=(ra,l)=>{const pts=[];for(let i=0;i<=6;i++){const a=-Math.PI/2+i/6*Math.PI/2;pts.push(new THREE.Vector2(Math.cos(a)*ra,Math.sin(a)*ra))}for(let i=0;i<=6;i++){const a=i/6*Math.PI/2;pts.push(new THREE.Vector2(Math.cos(a)*ra,l+Math.sin(a)*ra))}return new THREE.LatheGeometry(pts,14)};
    const palm=add(new THREE.SphereGeometry(.23,24,18),white,hand);palm.scale.set(1,1.08,.62);for(let i=0;i<3;i++){const s=add(pill(.012,.14),gold,hand,-.09+i*.09,-.02,-.142);s.rotation.x=.12}
    for(let i=0;i<4;i++){const g=new THREE.Group();g.position.set(-.155+i*.103,.17-Math.abs(i-1.4)*.024,0);g.rotation.z=(1.5-i)*.09;hand.add(g);add(pill(.062,.13),white,g);const q=new THREE.Group();q.position.y=.14;g.add(q);add(pill(.058,.12-(i===3?.03:0)),white,q);fingers.push([g,q])}
    const th=new THREE.Group();th.position.set(.19,-.03,.03);th.rotation.z=-.95;hand.add(th);add(pill(.066,.13),white,th);const tq=new THREE.Group();tq.position.y=.14;th.add(tq);add(pill(.06,.09),white,tq);fingers.push([th,tq,1]);
    const cuff=add(new THREE.TorusGeometry(.17,.055,12,28),gold,hand,0,-.27,0);cuff.rotation.x=Math.PI/2;const arm=add(new THREE.CylinderGeometry(.17,.30,1.5,24),sleeve,hand,0,-1.02,0);arm.rotation.x=0}
  let clench=0,haul=[],hp=V(0,5,1.4),hv=V(),hs=0,left=0,best=0;const bunch=F(N*3);
  const holdHand=dt=>{                                                                                  // fold the fingers and fan the bills out of the fist
    for(const [a,b,t] of fingers){const k=clench;if(t){a.rotation.x=.25+k*1.0;a.rotation.y=k*.6;b.rotation.x=k*.9}else{a.rotation.x=.12+k*1.45;b.rotation.x=.18+k*1.6}}
    const e=hand.matrixWorld.elements,n=haul.length;for(let q=0;q<n;q++){const i=haul[q],j=i*4,age=time-t0[i];if(n-q>90&&age>.4){aA[j+3]=0;continue}const o=i*3,k=1-Math.exp(-(10+age*30)*dt);
      const u=bunch[o],l=bunch[o+1],w=bunch[o+2],dirx=Math.sin(u),diry=Math.cos(u),X=dirx*l,Yy=.10+diry*l,Z=.10+w;
      aP[j]=mix(aP[j],e[0]*X+e[4]*Yy+e[8]*Z+e[12],k);aP[j+1]=mix(aP[j+1],e[1]*X+e[5]*Yy+e[9]*Z+e[13],k);aP[j+2]=mix(aP[j+2],e[2]*X+e[6]*Yy+e[10]*Z+e[14],k);aP[j+3]=mix(aP[j+3],.5+w*2,k);
      let ax=e[0]*dirx+e[4]*diry,ay=e[1]*dirx+e[5]*diry,az=e[2]*dirx+e[6]*diry,nx=e[8]+w*2*e[0],ny=e[9]+w*2*e[1],nz=e[10]+w*2*e[2];ax=mix(aA[j],ax,k);ay=mix(aA[j+1],ay,k);az=mix(aA[j+2],az,k);nx=mix(aN[j],nx,k);ny=mix(aN[j+1],ny,k);nz=mix(aN[j+2],nz,k);let s=1/Math.max(.02,Math.hypot(nx,ny,nz));nx*=s;ny*=s;nz*=s;s=ax*nx+ay*ny+az*nz;ax-=s*nx;ay-=s*ny;az-=s*nz;s=1/Math.max(.02,Math.hypot(ax,ay,az));aA[j]=ax*s;aA[j+1]=ay*s;aA[j+2]=az*s;aN[j]=nx;aN[j+1]=ny;aN[j+2]=nz;aA[j+3]=mix(aA[j+3],.62,k)}};
  const snatch=i=>{unpile(i);st[i]=HAND;t0[i]=time;due[i]=0;const o=i*3;bunch[o]=(rnd()-.5)*2.3;bunch[o+1]=.24+rnd()*.12;bunch[o+2]=(rnd()-.5)*.2;haul.push(i)};
  const letGo=()=>{for(const i of haul){st[i]=AIR;aA[i*4+3]=1;px[i]=aP[i*4];py[i]=aP[i*4+1];pz[i]=aP[i*4+2];const q=Math.hypot(px[i],pz[i]);if(q>RIN-.2){px[i]*=(RIN-.3)/q;pz[i]*=(RIN-.3)/q}py[i]=clamp(py[i],Y0+.2,Y1);vx[i]=(rnd()-.5)*5;vy[i]=rnd()*5;vz[i]=-rnd()*4;tumble(i)}haul.length=0;hand.visible=false};

  // ---------------------------------------------------------------- a bill held up to the light
  const own={art:{value:null},bright:{value:1.0},size:{value:new THREE.Vector2(1,.424)},sel:{value:-1}},holdA={iP:IA(F(4),4,1),iA:IA(F(4),4,1),iN:IA(F(4),4,1),iS:IA(F(4),4,1),iC:IA(F(3),3,1)},holdM=shader(BILL_V,BILL_F,own,{side:THREE.DoubleSide,defines:{OWN:1}}),hold=new THREE.Mesh(inst(new THREE.PlaneGeometry(1,1,24,6),1,holdA),holdM);hold.frustumCulled=false;hold.visible=false;scene.add(hold);let held=null;
  const release=()=>{if(!held)return;const i=held.i;held=null;hold.visible=false;el.classList.remove('ca-held');U.sel.value=-1;if(st[i]===HELD){st[i]=AIR;aA[i*4+3]=1;px[i]=clamp(aP[i*4],-2,2);py[i]=5;pz[i]=2;if(m>i)due[i]=time+.1}};
  const pickUp=i=>{T.close();release();const s=P.sessions[B.ses[i]],d=B.days[B.day[i]];own.art.value?.dispose();own.art.value=inkTex(1600,678,Q,{name:T.name(s.k),date:T.date(d.k,{year:'numeric'}),num:String(i+1).padStart(4,'0')});holdA.iC.array.set(aC.subarray(i*3,i*3+3));holdA.iC.needsUpdate=true;
    unpile(i);st[i]=HELD;due[i]=0;aA[i*4+3]=0;held={i,t:0,p:V(aP[i*4],aP[i*4+1],aP[i*4+2]),n:V(aN[i*4],aN[i*4+1],aN[i*4+2]),a:V(aA[i*4],aA[i*4+1],aA[i*4+2])};hold.visible=true;el.classList.add('ca-held');U.sel.value=s&&podOf[B.ses[i]]>=0?B.ses[i]:-1;
    T.sessionCard(s,release);paper()};
  const pickPod=p=>{release();U.sel.value=p.j;const close=()=>{if(!held)U.sel.value=-1};if(p.rest){U.sel.value=-1;const l=P.sessions.slice(K);T.card({title:p.name,sub:`${T.tok(l.reduce((a,s)=>a+s.t,0))} tokens, ${priced(l.reduce((a,s)=>a+s.c,0))}`,items:l.map(s=>[T.name(s.k),s.t,s.c]),close})}else T.sessionCard(p.s,close)};
  const poseHeld=dt=>{if(!held)return;held.t+=dt;const u=T.ease(held.t/1.1),wide=W>760,dist=2.6,hh=Math.tan(cam.fov*Math.PI/360)*dist,hw=hh*cam.aspect,room=wide?Math.max(hw*.8,hw*2*(1-430/W)):hw*2,size=Math.min(room*(wide?.84:.92),hh*2.2),cx=wide?-hw+room*.5:0,cy=wide?hh*.12:hh*.30;
    tmp.set(cx,cy,-dist).applyMatrix4(cam.matrixWorld);const e=cam.matrixWorld.elements,yaw=reduced?.0:Math.sin(held.t*.7)*.22+(1-u)*5.5,tilt=.10*Math.sin(held.t*.9);
    const a=V(e[0],e[1],e[2]),b=V(e[4],e[5],e[6]),n=V(e[8],e[9],e[10]),A=a.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(n,-Math.sin(yaw)),Nn=n.clone().multiplyScalar(Math.cos(yaw)).addScaledVector(a,Math.sin(yaw)).addScaledVector(b,tilt).normalize();A.lerpVectors(held.a,A,u).addScaledVector(Nn,0);Nn.lerpVectors(held.n,Nn,u).normalize();A.addScaledVector(Nn,-A.dot(Nn)).normalize();
    holdA.iP.array.set([mix(held.p.x,tmp.x,u),mix(held.p.y,tmp.y,u),mix(held.p.z,tmp.z,u),.16+.08*Math.sin(held.t*1.1)]);holdA.iA.array.set([A.x,A.y,A.z,mix(BL,size,u)]);holdA.iN.array.set([Nn.x,Nn.y,Nn.z,.03]);holdA.iP.needsUpdate=holdA.iA.needsUpdate=holdA.iN.needsUpdate=true};

  // ---------------------------------------------------------------- sound, made here, only after a click
  let ac=null,snd=null;const paper=()=>{if(snd)snd.puff(.35,2600,.18)},startSound=()=>{
    const A=ac=new (window.AudioContext||window.webkitAudioContext)(),out=A.createGain(),lim=A.createDynamicsCompressor();out.gain.value=.7;out.connect(lim);lim.connect(A.destination);const nb=A.createBuffer(1,A.sampleRate*3,A.sampleRate),d=nb.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l=l*.6+w*.4;d[i]=l}
    const loop=(f,q,type='bandpass')=>{const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain();s.buffer=nb;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b);b.connect(g);g.connect(out);s.start(0,Math.random()*2);return [b,g]};const low=loop(240,.7),mid=loop(700,1.2),hiss=loop(3800,.6);
    const puff=(v,f,t,at=A.currentTime)=>{const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain();s.buffer=nb;b.type='bandpass';b.frequency.value=f;b.Q.value=.9;s.connect(b);b.connect(g);g.connect(out);g.gain.setValueAtTime(v,at);g.gain.exponentialRampToValueAtTime(.001,at+t);s.start(at,Math.random()*2.5,t+.05)};
    const tick=(f=1900,v=.05)=>{const t=A.currentTime,o=A.createOscillator(),g=A.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+.045);o.connect(g);g.connect(out);o.start(t);o.stop(t+.06)};
    const brass=(big)=>{const t0=A.currentTime+.02,seq=big?[[0,.13,[0,4,7]],[.17,.13,[0,4,7]],[.34,.13,[0,4,7]],[.51,.32,[5,9,12]],[.86,1.5,[7,12,16,19]]]:[[0,.12,[0,4,7]],[.15,.8,[5,9,12,17]]];for(const [at,len,ch] of seq)for(const n of ch)for(const dt of [-6,5]){const t=t0+at,o=A.createOscillator(),f=A.createBiquadFilter(),g=A.createGain();o.type='sawtooth';o.frequency.value=233.1*2**(n/12);o.detune.setValueAtTime(dt-40,t);o.detune.linearRampToValueAtTime(dt,t+.05);f.type='lowpass';f.Q.value=1.5;f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(3400,t+.06);f.frequency.exponentialRampToValueAtTime(1100,t+len);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.025);g.gain.setValueAtTime(.045,t+len*.7);g.gain.exponentialRampToValueAtTime(.0005,t+len+.12);o.connect(f);f.connect(g);g.connect(out);o.start(t);o.stop(t+len+.2)}for(let i=0;i<(big?26:10);i++)puff(.05+Math.random()*.08,1300+Math.random()*900,.05,t0+(big?1.1:.4)+Math.random()*1.6)};
    let nt=0;snd={puff,tick,brass,frame(dt){const w=wind,k=flyers/N,t=A.currentTime;low[1].gain.setTargetAtTime(w*.55,t,.15);low[0].frequency.setTargetAtTime(150+w*260+40*Math.sin(time*1.7),t,.1);mid[1].gain.setTargetAtTime(w*w*.20,t,.15);mid[0].frequency.setTargetAtTime(500+w*600+180*Math.sin(time*.9),t,.1);hiss[1].gain.setTargetAtTime(k*(.05+w*.13)*(.8+.2*Math.sin(time*11)),t,.05);nt-=dt;if(nt<0&&k>.02){nt=.02+Math.random()*.07;puff(.05+.10*Math.random()*k,1800+Math.random()*3500,.03+Math.random()*.05)}
      if(flicks){tick(1500+Math.random()*900,Math.min(.05,.012*flicks));flicks=0}}}};

  // ---------------------------------------------------------------- interface
  T.el('div','ca-shade',null,el);T.el('div','ca-top',null,el);T.el('div','ca-foot',null,el);const head=T.el('div','head ca-head',null,el),bigT=T.el('p','big','',head),l1=T.btn('',()=>{if(act==='stack'){playing=false;auto=false;goDay(di);dayCard(di)}},head,'ca-one'),l2=T.el('p','ca-two','',head);
  const tools=T.el('div','tools ca-tools',null,el),bGrab=T.btn('Grab some',()=>act==='grab'?(left>0?finish():setAct('storm')):setAct('grab'),tools),bStack=T.btn('Stack by session',()=>setAct(act==='stack'?'storm':'stack'),tools),bOpen=T.btn('Lift the glass',()=>setAct(act==='flood'?'storm':'flood'),tools),bSound=T.btn('Sound on',()=>{if(!ac)startSound();else (ac.state==='running'?ac.suspend():ac.resume()).catch(()=>{});const on=bSound.textContent==='Sound on';bSound.textContent=on?'Sound off':'Sound on';bSound.setAttribute('aria-pressed',on)},tools);bSound.setAttribute('aria-pressed','false');
  const fanL=T.el('label','ca-fan','Fan',tools),fanI=T.el('input','',null,fanL);fanI.type='range';fanI.min=0;fanI.max=100;fanI.value=70;fanI.addEventListener('input',()=>{fan=fanI.value/100;auto=false;if(act==='stack')setAct('storm')});
  const strip=T.el('div','ca-strip',null,el),sc=T.el('canvas','',null,strip),sx=sc.getContext('2d');sc.setAttribute('role','slider');sc.tabIndex=0;sc.setAttribute('aria-label','Day');
  const tip=T.el('div','tip',null,el);tip.hidden=true;const reel=T.el('div','ca-clock',null,el),reelN=T.el('b','big','20',reel);T.el('span','','seconds left',reel);reel.hidden=true;
  let act='storm',auto=!reduced,actT=0,pt=0,playing=false,di=B.days.length-1,said='',done=false;
  const D=B.days,DN=D.length,Tm=Math.min(38,16+DN*.35),dT=[0];D.forEach(d=>dT.push(dT[dT.length-1]+Tm*(.42/DN+.58*val(d)/Q.total)));
  const span=T.range(P.from,P.last),noun=unit===1&&!tok?'bills':'notes',priced=c=>c?`${c<.005?'under $0.01':T.usd(c)} at API prices`:'no known API price';
  // The same money in real coins or bills: how many there are, the grams and the inches of one.
  const [coins,what,gram,thick]=unit>=1?[Math.round(P.cost),'one-dollar bill',1,.0043]:unit===.1?[N,'dime',2.27,.053]:[Math.round(P.cost*100),'penny',2.5,.06],kg=coins*gram,inch=Math.round(coins*thick),
    real=`would weigh about ${kg>=1000?(kg/1000).toFixed(1)+' kg':T.many(Math.round(kg),'gram')} and stack ${inch?`about ${T.many(inch,'inch','inches')}`:'under an inch'} high`,
    about=tok?`${P.cost?'That is too little to print as money, so each':'Each'} note stands for ${Q.word.toLowerCase()} instead of a dollar.`:unit===1?`${num(N)} real bills ${real}.`:`${num(coins)} real ${what==='penny'?coins===1?'penny':'pennies':what+'s'} ${real}.`;
  const say=(a,b,c)=>{const k=a+'|'+b+'|'+c;if(k===said)return;said=k;if(bigT.textContent!==a){bigT.textContent=a;bigT.style.fontSize=a.length>7?'clamp(38px,5vw,76px)':''}l1.textContent=b;l1.disabled=act!=='stack';l1.title=act==='stack'?'Show this day':'';l2.textContent=c};
  const setAct=(a,byAuto)=>{if(!byAuto)auto=false;if(act==='grab'&&a!=='grab'){letGo();reel.hidden=true}T.close();
    if(a==='stack'&&act!=='stack'){pt=0;playing=true;done=false;di=0}else if(a!=='stack'){goal=0;playing=false;di=DN-1}
    if(a==='flood'){fan=Math.max(fan,.75);if(snd)snd.brass(false)}if(a==='storm'&&fan<.3){fan=.7}reel.hidden=a!=='grab';if(a==='grab'){letGo();left=20;hand.visible=true;clench=0;hp.set(0,4.6,3);done=false;fan=.8;actT=0}
    fanI.value=Math.round(fan*100);act=a;actT=0;liftTo=a==='flood'?1:0;yaw.to=0;pitch.to=0;zoom.to=1;
    label();for(const [b,k] of [[bGrab,'grab'],[bStack,'stack'],[bOpen,'flood']])b.setAttribute('aria-pressed',a===k);el.classList.toggle('ca-grab',a==='grab');drawStrip()};
  let narrow=false;const label=()=>{bStack.textContent=act==='stack'?'Let them fly':narrow?'Stack them':'Stack by session';bOpen.textContent=act==='flood'?(narrow?'Lower glass':'Lower the glass'):narrow?'Lift glass':'Lift the glass';bGrab.textContent=act==='grab'?(done?(narrow?'Put back':'Put them back'):'Stop'):narrow?'Grab':'Grab some'};
  const finish=()=>{left=0;done=true;reel.hidden=true;actT=0;best=Math.max(best,haul.length);label();if(snd)snd.brass(haul.length>40);U.beat.value=reduced?0:1};
  // What the handful would really have paid for: the dearest whole day and the dearest whole session it covers.
  const worth=h=>{const d=P.days.filter(d=>val(d)<=h&&val(d)>=unit).sort((a,b)=>val(b)-val(a))[0],s=P.sessions.find(s=>val(s)<=h&&val(s)>=unit),t=P.days.reduce((a,b)=>val(b)>val(a)?b:a);if(!d&&!s)return `The biggest day, ${T.date(t.k)}, ${tok?'used':'cost'} ${sum(val(t))}.`;
    const a=d&&`all of ${T.date(d.k)} (${sum(val(d))})`,b=s&&`all of ${T.name(s.k)} (${sum(val(s))})`;return `That ${tok?'covers':'pays for'} ${a&&b?a+', or '+b:a||b}.`};
  const goDay=k=>{k=clamp(k|0,0,DN-1);if(act!=='stack')setAct('stack');auto=false;playing=false;di=k;pt=dT[k+1];goal=D[k].to;done=k===DN-1;drawStrip()};
  const dayCard=k=>{const d=D[k];T.card({title:T.date(d.k,{weekday:'long'}),sub:`${T.tok(d.t)} tokens, ${priced(d.c)}`,items:T.sessionItems(d),prev:k?()=>{goDay(k-1);dayCard(k-1)}:null,next:k<DN-1?()=>{goDay(k+1);dayCard(k+1)}:null})};
  const words_=()=>{
    if(act==='grab'){const h=haul.length;if(!done){say(money(h*unit),`out of the real ${sum(Q.total)}`,`Sweep through the storm to snatch ${noun}. Faster catches more.`);const c=String(Math.ceil(left));if(reelN.textContent!==c)reelN.textContent=c}else say(money(h*unit),h?`${h/N<.01?'Under 1%':(h/N*100).toFixed(h/N<.1?1:0)+'%'} of the real ${sum(Q.total)}. ${worth(h*unit)}`:'Your hand is empty. Sweep faster next time.',best>h?`Your best so far is ${sum(best*unit)}.`:'');return}
    if(act==='stack'){const d=D[di],top=d.top,share=val(top)/Math.max(val(d),1e-9);say(money(goal>=N?Q.total:goal*unit),`${T.date(d.k,{weekday:'short'})}: ${!tok&&val(d)<Math.min(1,unit)?val(d)?`under ${unit>=1?'$1':'$0.01'}`:'no known price':sum(val(d))}${d.n>1?`, ${share>.5?'mostly':'led by'} ${T.name(top.s)}`:` on ${T.name(top.s)}`}`,`Each band holds 100 ${tok?`notes of ${Q.word.toLowerCase()}`:Q.plural}. ${P.sessions.length>1?'Sessions stand in the order they began.':''}`);return}
    if(act==='flood'){say(money(Q.total),tok?'tokens, all over the stage.':'All over the stage.','Drag to look around, or turn the fan down to let them settle.');return}
    if(tok)say(money(Q.total),(P.cost?`tokens for ${priced(P.cost)}, ${span}.`:`tokens, ${span}. These models have no known API price.`)+(narrow?` Each note is ${Q.word.toLowerCase()}.`:''),`${about} ${T.press} one to read it.`);
    else say(money(P.cost),`${span} at API prices, in ${Q.plural}.`,`${about} ${T.press} one to read it.`)};
  const sum=v=>money(v)+(tok?' tokens':'');
  let SW=0,SH=0;const drawStrip=()=>{if(!SW)return;const dp=Math.min(devicePixelRatio,2),x=sx;if(sc.width!==Math.round(SW*dp)){sc.width=Math.round(SW*dp);sc.height=Math.round(SH*dp)}x.setTransform(dp,0,0,dp,0,0);x.clearRect(0,0,SW,SH);const n=DN<10?DN:P.last-P.from+1,w=SW/n,mx=Math.max(...D.map(val)),h=SH-22;
    D.forEach((d,i)=>{const X=(DN<10?i:d.k-P.from)*w,y=Math.max(1.5,val(d)/mx*h),on=act!=='stack'||i<=di;x.fillStyle=on?(act==='stack'&&i===di?'#fff':'#ffc14a'):'#ffdca055';x.fillRect(X+Math.min(1,w*.12),h-y,Math.max(1.2,w-Math.min(2,w*.24)),y)});
    x.fillStyle='#ffe9c8';x.font=`500 13px ${SANS}`;x.textBaseline='alphabetic';if(DN<10)D.forEach((d,i)=>{x.textAlign='left';x.fillText(T.date(d.k),i*w+1,SH-5)});else{const lab=[];let last=-1e9;for(let k=P.from;k<=P.last;k++){const dt=new Date(k*864e5);if(dt.getUTCDate()===1||(P.last-P.from<40&&T.dow(k)===0)){const X=(k-P.from)*w;if(X-last>46&&X<SW-44){x.textAlign='left';x.fillText(P.last-P.from<40?T.date(k):dt.toLocaleDateString('en-US',{timeZone:'UTC',month:'short'}),X,SH-5);last=X}}}}
    sc.setAttribute('aria-valuemin',0);sc.setAttribute('aria-valuemax',DN-1);sc.setAttribute('aria-valuenow',di);sc.setAttribute('aria-valuetext',`${T.date(D[di].k)}, ${sum(val(D[di]))}`)};
  const stripDay=e=>{const b=sc.getBoundingClientRect(),u=clamp((e.clientX-b.left)/b.width,0,.9999);if(DN<10)return Math.floor(u*DN);const k=P.from+u*(P.last-P.from+1)-.5;let q=0;D.forEach((d,i)=>{if(Math.abs(d.k-k)<Math.abs(D[q].k-k))q=i});return q};
  let sd=false;sc.addEventListener('pointerdown',e=>{sd=true;sc.setPointerCapture(e.pointerId);T.close();goDay(stripDay(e))});sc.addEventListener('pointermove',e=>{if(sd){const k=stripDay(e);if(k!==di)goDay(k)}else{const d=D[stripDay(e)],b=strip.getBoundingClientRect(),o=el.getBoundingClientRect();tip.hidden=false;tip.textContent=`${T.date(d.k)}: ${tok?sum(d.t):T.usd(d.c)}`;tip.style.transform=`translate(${clamp(e.clientX-o.left-tip.offsetWidth/2,8,W-tip.offsetWidth-8)}px,${b.top-o.top-42}px)`}});const su=()=>{sd=false};sc.addEventListener('pointerup',su);sc.addEventListener('pointercancel',su);sc.addEventListener('pointerleave',()=>{tip.hidden=true});

  // ---------------------------------------------------------------- pointer and camera
  const spring=v=>({v,to:v}),yaw=spring(0),pitch=spring(0),zoom=spring(1),ndc=new THREE.Vector2(),ray=new THREE.Raycaster(),pts=new Map();let moved=0,pinch=0,lastRay=V();
  const pose={x:0,y:5,d:21,tx:0,fov:36};let first=true;
  const where=e=>{const b=canvas.getBoundingClientRect();ndc.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(ndc,cam)};
  const podAt=()=>{let hit=null,bd=1e9;const box=new THREE.Box3();pods.forEach((p,i)=>{const h=p.top+cnt[i]/100*BH;box.min.set(p.x-pods.sp*.46,.5,p.z-.5);box.max.set(p.x+pods.sp*.46,Math.max(2,h),p.z+.5);if(ray.ray.intersectBox(box,tmp)){const d=tmp.distanceTo(cam.position);if(d<bd){bd=d;hit=p}}});return hit};
  const billAt=()=>{const e=tmp2,X=ndc.x*W/2,Y=ndc.y*H/2;let b=-1,bs=1e9;for(let i=0;i<N;i++){if(st[i]===STK||st[i]===HELD||st[i]===HAND)continue;e.set(aP[i*4],aP[i*4+1],aP[i*4+2]);const dz=e.distanceTo(cam.position);e.project(cam);if(e.z>1)continue;const d=Math.hypot(e.x*W/2-X,e.y*H/2-Y);const size=BL*H/dz;if(d<Math.max(16,size*.55)){const s=dz+d*.05;if(s<bs){bs=s;b=i}}}return b};
  const on=(o,k,f,q)=>{o.addEventListener(k,f,q);off.push(()=>o.removeEventListener(k,f,q))};
  on(canvas,'pointerdown',e=>{keys.used=false;pts.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture?.(e.pointerId);moved=0;where(e);ptr.on=true;if(pts.size===2){const [a,b]=[...pts.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1])}});
  on(canvas,'pointermove',e=>{where(e);ptr.on=true;if(e.movementX||e.movementY)keys.used=false;const p=pts.get(e.pointerId);if(p){const dx=e.clientX-p[0],dy=e.clientY-p[1];moved+=Math.abs(dx)+Math.abs(dy);p[0]=e.clientX;p[1]=e.clientY;
      if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom.to=clamp(zoom.to*pinch/d,.42,1.35);pinch=d}else if(act!=='grab'&&moved>5){yaw.to=clamp(yaw.to-dx*.0042,-1.15,1.15);pitch.to=clamp(pitch.to+dy*.0032,-.16,.62)}}
    if(!p&&act!=='grab'&&e.pointerType!=='touch'){const h=podAt();canvas.style.cursor=h?'pointer':'';if(h){const o=el.getBoundingClientRect();tip.hidden=false;tip.textContent=`${h.name}: ${tok?sum(h.c):T.usd(h.c)}`;tip.style.transform=`translate(${clamp(e.clientX-o.left-tip.offsetWidth/2,8,W-tip.offsetWidth-8)}px,${clamp(e.clientY-o.top-50,64,H)}px)`}else tip.hidden=true}});
  const up=e=>{if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(e.type==='pointerup'&&moved<8&&act!=='grab'){where(e);const p=podAt(),bd=act==='stack'&&ray.ray.intersectPlane(new THREE.Plane(V(0,0,1),-BZ),tmp)&&Math.abs(tmp.x)<2.9&&Math.abs(tmp.y-BY)<.85;if(p)pickPod(p);else if(bd){goDay(di);dayCard(di)}else{const i=billAt();if(i>=0)pickUp(i);else T.close()}}if(e.pointerType==='touch'&&act!=='grab')ptr.on=false};
  on(canvas,'pointerup',up);on(canvas,'pointercancel',up);on(canvas,'pointerleave',()=>{if(!pts.size){ptr.on=false;tip.hidden=true}});
  on(canvas,'wheel',e=>{e.preventDefault();zoom.to=clamp(zoom.to*Math.exp(e.deltaY*.0011),.42,1.35)},{passive:false});
  const keys={};on(window,'blur',()=>{for(const k in keys)keys[k]=false;pts.clear();ptr.on=false});
  const placeCam=(dt,snap)=>{const a=W/H,tan=Math.tan(18*Math.PI/180),half=(pods.length*pods.sp)/2+(a<1.25&&a>.8?.45:.12),dw=half/(tan*a)+6.9;
    let d=Math.max(a<.8?19.5:20.4,dw*(a>1.25?1.035:1)),y=a<.8?5.6:5.05,tx=0,lookY=y,fov=36;
    if(act==='stack'){d=Math.max(dw*(a<1.25?1.02:.975),a<.8?21:18.9);y=4.9+(a<.8?.6:0);lookY=y-.05;if(!reduced)tx=Math.sin(actT*.13)*.9}
    if(act!=='grab'){if(a>1.25&&pods.length<7)d+=act==='stack'?2.9:1.7;else if(a<.8&&pods.length<4)d+=act==='stack'?4.6:5.2}                                        // a short row stands nearer in the middle, so step back until it clears the buttons
    if(act==='flood'){d+=1.2;y+=.6;lookY=4.6}
    if(a<1.25)tx*=.3;if(act==='grab'){d=7.0;y=5.0;lookY=4.95;fov=a<.8?64:52}
    if(reduced){}else if(act==='storm'){tx=Math.sin(time*.11)*(a<.8?.35:1.1)}
    const k=snap?1:1-Math.exp(-dt*(act==='grab'||done?2.6:1.55));const intro=reduced||opened>4.4?0:1-sm(.35,4.4,opened);if(act!=='storm'||pts.size)opened=Math.max(opened,4.4*(1-intro));
    pose.d=mix(pose.d,d,k);pose.y=mix(pose.y,y,k);pose.x=mix(pose.x,tx,k);pose.look=mix(pose.look??lookY,lookY,k);pose.fov=mix(pose.fov,fov,k);
    for(const s of [yaw,pitch,zoom])s.v+=(s.to-s.v)*Math.min(1,dt*7);const D_=mix(pose.d*zoom.v,7.6,intro*(act==='storm'?1:0)),ya=yaw.v+pose.x*.045+intro*-.32,pi=pitch.v+intro*.02;
    const Y=pose.y,hz=Math.cos(pi)*D_;cam.position.set(Math.sin(ya)*hz+pose.x*.3,Math.max(.7,Y+Math.sin(pi)*D_),Math.cos(ya)*hz);
    cam.fov=pose.fov;const off_=a>1.05?-.03*(1-intro):0;cam.lookAt(pose.x*.15,mix(pose.look,5.3,intro),0);cam.updateProjectionMatrix();cam.projectionMatrix.elements[9]-=(act==='grab'?0:(W>1150?Math.max(118,H*.165):W>560?170:215)/H)*(1-intro);cam.projectionMatrix.elements[8]+=off_*2*(act==='storm'?1:act==='flood'?.6:0);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();// the front row always just peeps over the bottom edge
    tmp.set(0,-1+2*(W>1150?(act==='stack'?26:44):act==='stack'?96:112)/H,.5).unproject(cam).sub(cam.position);const zc=cam.position.z-13;crowd.material.uniforms.duck.value=clamp(2.2-(cam.position.y+tmp.y/Math.max(.1,-tmp.z)*zc),-1.5,4)+clamp((17.6-cam.position.z)*1.6,0,6)};
  let opened=0;

  // ---------------------------------------------------------------- drawing
  const gl2=r.capabilities.isWebGL2,hf={type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter},RT=(o={})=>keep(new THREE.WebGLRenderTarget(4,4,{...hf,depthBuffer:false,...o}));
  const main=gl2?keep(new THREE.WebGLMultisampleRenderTarget(4,4,hf)):RT({depthBuffer:true});if(gl2)main.samples=4;const mirrorRT=RT({depthBuffer:true,minFilter:gl2?THREE.LinearMipmapLinearFilter:THREE.LinearFilter,generateMipmaps:gl2}),mips=[0,1,2,3,4].map(()=>RT());
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),flat=new THREE.Scene(),fc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);quad.frustumCulled=false;flat.add(quad);
  const fsm=(f,u,o={})=>keep(new THREE.ShaderMaterial({vertexShader:FULL_V,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,...o})),downM=fsm(DOWN_F,{t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}}),upM=fsm(UP_F,{t:{value:null},px:{value:new THREE.Vector2()},k:{value:.8}},{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}),finM=fsm(FIN_F,{t:{value:main.texture},b:{value:mips[0].texture},time:U.time,bloom:{value:.30},flash:{value:0},res:{value:new THREE.Vector2()}});
  const pass=(mt,to)=>{quad.material=mt;r.setRenderTarget(to);r.render(flat,fc)},mcam=new THREE.PerspectiveCamera(),hideInMirror=[floor,glass,crowd,...beams];let drawn=false;
  const draw=()=>{if(T.still)return;
    for(const k in at)if(k!=='iS'&&k!=='iC')at[k].needsUpdate=true;
    mcam.copy(cam,false);mcam.position.set(cam.position.x,-cam.position.y,cam.position.z);const e=cam.matrixWorld.elements;tmp.set(cam.position.x-e[8],-(cam.position.y-e[9]),cam.position.z-e[10]);mcam.up.set(0,1,0);mcam.lookAt(tmp);mcam.projectionMatrix.copy(cam.projectionMatrix);mcam.projectionMatrix.elements[9]*=-1;mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();mcam.updateMatrixWorld();
    // reflected picture first; it also draws the shadows. The picture is upside down, so the floor reads it back flipped.
    r.shadowMap.needsUpdate=true;floorU.res.value.set(main.width,main.height);for(const o of hideInMirror)o.visible=false;const hv_=hold.visible;hold.visible=false;bills.visible=false;billsLo.visible=true;
    for(let q=drawn?1:0;q<2;q++){r.setRenderTarget(mirrorRT);r.clear();r.render(scene,mcam);U.shMap.value=key.shadow.map?.texture||null;U.shMat.value.copy(key.shadow.matrix)}drawn=true;
    for(const o of hideInMirror)o.visible=true;hold.visible=hv_;bills.visible=true;billsLo.visible=false;floorU.mirror.value=mirrorRT.texture;
    r.setRenderTarget(main);r.clear();r.render(scene,cam);floorU.mirror.value=null;
    let src=main;downM.uniforms.first.value=1;for(const q of mips){downM.uniforms.t.value=src.texture;downM.uniforms.px.value.set(1/src.width,1/src.height);pass(downM,q);src=q;downM.uniforms.first.value=0}for(let i=mips.length-1;i>0;i--){upM.uniforms.t.value=mips[i].texture;upM.uniforms.px.value.set(1/mips[i].width,1/mips[i].height);pass(upM,mips[i-1])}
    pass(finM,null)};

  // ---------------------------------------------------------------- every frame
  let brickSum='';const stackBricks=()=>{let sum=0;for(let i=0;i<cnt.length;i++)sum=(sum*31+cnt[i])%1e9;if(sum+K*1e9===brickSum)return;brickSum=sum+K*1e9;let c=0;pods.forEach((p,i)=>{const n=cnt[i],col=T.lin(p.ink);for(let k=0;k*100<n&&c<MAXB;k++,c++){const f=Math.min(1,(n-k*100)/100),h=Math.sin(k*127.1+i*31.7)*43758.5,q=h-Math.floor(h);bP.set([p.x+(q-.5)*.05,p.top+k*BH,p.z+(q*7%1-.5)*.03,(q*13%1-.5)*.07],c*4);bH.set([f,p.j,0,0],c*4);bC.set([col.r,col.g,col.b],c*3)}});bricks.geometry.instanceCount=c;for(const k in bAt)bAt[k].needsUpdate=true};
  const frame=(dt,t)=>{
    dt=Math.min(dt,.05);time+=dt;opened+=dt;actT+=dt;U.time.value=time%1000;U.beat.value=Math.max(0,U.beat.value-dt*.4);
    if(auto&&(held||pts.size||!document.getElementById('card').hidden))actT=Math.min(actT,done?6:5);
    if(auto&&!document.hidden){if(act==='storm'&&actT>(cycles?11:8.5))setAct('stack',true);else if(act==='stack'&&done&&actT>9){cycles++;setAct('storm',true)}}
    if(act==='stack'&&playing){pt=Math.min(dT[DN],pt+dt);while(di<DN-1&&pt>=dT[di+1]){di++;drawStrip()}const d=D[di];goal=Math.round(mix(d.from,d.to,clamp((pt-dT[di])/(dT[di+1]-dT[di]))));if(pt>=dT[DN]){playing=false;goal=N;done=true;actT=0;if(!reduced)U.beat.value=1;if(snd)snd.brass(true)}}
    reconcile(dt,!playing);
    lift+=clamp(liftTo-lift,-dt/1.5,dt/1.5);const le=lift*lift*(3-2*lift);crown.position.y=le*9.5;
    const want=fan*(reduced?.78:1)*(act==='stack'?.8:1)*(done&&act==='grab'?.7:1);wind+=(want-wind)*Math.min(1,dt*1.8);U.glow.value=.35+wind*.95;
    // pointer: a line through the storm that stirs it
    if(ptr.on){ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction,k=(cam.position.length()-2.4);tmp.copy(o).addScaledVector(d,k);if(lastRay.lengthSq()&&dt>0){tmp2.copy(tmp).sub(lastRay).divideScalar(dt);tmp2.clampLength(0,14);ptr.v.lerp(tmp2,Math.min(1,dt*14))}lastRay.copy(tmp);ptr.s=ptr.v.length();ptr.o.copy(o);ptr.d.copy(d)}else{lastRay.set(0,0,0);ptr.s=0;ptr.v.set(0,0,0)}
    if(dt>1/40){fly(dt/2);time+=0;fly(dt/2)}else fly(dt);
    placeCam(dt);
    if(act==='grab'){
      const z=3.0,kx=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0),ky=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);if(kx||ky){keys.used=true;hv.x+=(kx*9-hv.x)*Math.min(1,dt*9);hv.y+=(ky*7-hv.y)*Math.min(1,dt*9)}else if(keys.used)hv.multiplyScalar(Math.exp(-6*dt));
      const hh=Math.tan(cam.fov*Math.PI/360)*(cam.position.z-z),hw=Math.min(3.2,hh*cam.aspect);tmp.copy(hp);if(done){}else if(keys.used){hp.x+=hv.x*dt;hp.y+=hv.y*dt}else if(ptr.on){const q=(cam.position.z-z)/Math.max(.05,-ray.ray.direction.z);tmp2.copy(ray.ray.origin).addScaledVector(ray.ray.direction,q);hp.lerp(tmp2,1-Math.exp(-22*dt))}else{hp.x+=(Math.sin(time*.9)*hw*.4-hp.x)*dt*1.2;hp.y+=(cam.position.y-hh*.25+Math.sin(time*1.3)*hh*.12-hp.y)*dt*1.2}
      if(done)hp.lerp(tmp2.set(W>760?hw*.34:0,cam.position.y-hh*(W>760?.30:.34),z+.5),1-Math.exp(-5*dt));hp.x=clamp(hp.x,-hw,hw);hp.y=clamp(hp.y,cam.position.y-hh*1.0,cam.position.y+hh*.85);hp.z=done?hp.z:z;
      const sx_=(hp.x-tmp.x)/dt,sy=(hp.y-tmp.y)/dt,sp=dt>0?Math.hypot(sx_,sy):0;hs+=(sp-hs)*Math.min(1,dt*12);hand.position.copy(hp);hand.rotation.set(-.25+clamp(-sy*.02,-.3,.3),clamp(sx_*.03,-.5,.5),clamp(-sx_*.06,-.8,.8)+Math.sin(time*3)*.03);hand.scale.setScalar(done?1.55:1.15);hand.updateMatrixWorld();
      if(!done&&actT>.7){left=Math.max(0,left-dt);let got=0;if(hs>1.1){const rad=.27,x0=tmp.x,y0=tmp.y,lx=hp.x-x0,ly=hp.y-y0,ll=lx*lx+ly*ly+1e-6,cz=cam.position.z,cap=1+Math.floor(hs*dt*60*.12);for(let i=0;i<N&&got<cap;i++){if(st[i]!==AIR)continue;const zz=pz[i];if(zz<z-1||zz>z+.9)continue;const k=(cz-z)/(cz-zz),X=px[i]*k,Yy=cam.position.y+(py[i]-cam.position.y)*k,u=clamp(((X-x0)*lx+(Yy-y0)*ly)/ll),ex=X-x0-lx*u,ey=Yy+.02-y0-ly*u;if(ex*ex+ey*ey<rad*rad){snatch(i);got++}}}
        clench+=((got||hs<1.1&&haul.length?1:.15)-clench)*Math.min(1,dt*(got?16:4));if(got&&snd){snd.puff(.10+.03*got,2200+Math.random()*1500,.07);snd.tick(500+Math.min(1400,haul.length*2.2),.03)}if(left<=0)finish()}
      if(done)clench+=(1-clench)*Math.min(1,dt*6);holdHand(dt)}
    poseHeld(dt);stackBricks();
    // boards and lamps
    pods.forEach((p,i)=>{const live=act!=='stack'||D[di].k>=p.first&&goal>0||cnt[i]>0;p.lit+=((live?1:.12)-p.lit)*Math.min(1,dt*5);const v=(act==='stack'||cnt[i]>0&&act!=='flood')?(cnt[i]>=p.full?p.c:Math.min(cnt[i]*unit,p.c)):p.c;showCells(p.cells,5,digits(v,5),false);const g=.16+.80*p.lit*(U.sel.value<-.5||U.sel.value===p.j?1:.4);p.panel.color.setRGB(g,g,g);for(let q=0;q<7;q++)litA.array[(podBulb+i*7+q)*3+2]=p.lit>.5?1:0});litA.needsUpdate=true;
    showCells(pods.board,6,act==='grab'?digits(haul.length*unit,6):[...T.date(D[di].k).padEnd(6)],act==='grab');
    beams.forEach((b,i)=>{const s=reduced?i:time*(.35+i*.05)+i*1.9;aim.set(Math.sin(s)*(act==='stack'?6:4.5)+[-2,0,2,-1,1,0][i],act==='stack'?1:2.5,Math.cos(s*.8)*3+(i<3?0:2));if(act==='stack'&&i<3&&!done){const q=pods[podOf[P.rank.get(D[di].top.s)]];aim.set(q.x+Math.sin(time*2+i*2)*.4,3,q.z)}(b.userData.a||=aim.clone()).lerp(aim,Math.min(1,dt*2.2));b.lookAt(b.userData.a);if(i<3){U.beamP.value[i].copy(b.position);U.beamD.value[i].copy(b.userData.a).sub(b.position).normalize();const c=beamCol[i];U.beamC.value[i].set(c[0],c[1],c[2]).multiplyScalar(act==='stack'?.55:1.1)}});
    finM.uniforms.flash.value+=((U.beat.value>.3?.45:0)-finM.uniforms.flash.value)*Math.min(1,dt*4);
    words_();if(snd&&ac.state==='running')snd.frame(dt);else flicks=0;
    draw();
  };
  let cycles=0;
  const size=(w,h)=>{W=w;H=h;const a=w/h,k=Math.min(P.sessions.length,a<.8?3:a<1.25?6:8);if(k!==K)layout(Math.max(1,k));const d=Math.min(devicePixelRatio,2,Math.sqrt(3.2e6/(w*h)))*T.q;S.size(w,h);r.setPixelRatio(d);r.setSize(w,h);const x=Math.max(2,Math.round(w*d)),y=Math.max(2,Math.round(h*d));flap.geometry.instanceCount=a<.8?pods.board:pods.board+6;narrow=w<560;label();main.setSize(x,y);const e=Math.min(.5,900/x);mirrorRT.setSize(Math.round(x*e),Math.round(y*e));mips.forEach((q,i)=>q.setSize(Math.max(2,x>>i+1),Math.max(2,y>>i+1)));
    const b=strip.getBoundingClientRect();SW=b.width;SH=b.height;if(first){first=false;placeCam(.016,true)}drawStrip()};
  layout(W/H<.8?3:W/H<1.25?6:8>P.sessions.length?Math.min(8,P.sessions.length):8);pour();for(let i=0;i<70;i++){time+=1/60;fly(1/60)}setAct('storm',true);
  return {size,frame,...(window.CASH_DBG?{dbg:{hand,hp,st,py,px,pz,N,cnt:()=>cnt,pods:()=>pods,act:()=>act,setAct,fan:v=>{fan=v},cam,vx,vy,vz,aP,aN,aA,goal:()=>goal,m:()=>m,pile,haul,B}}:{}),
    key(e,down){const k=e.key;if(k.startsWith('Arrow')&&act==='grab'){keys[k]=down;e.preventDefault();return}if(!down){keys[k]=false;return}if(e.target?.tagName==='BUTTON'&&(k===' '||k==='Enter'))return;
      if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();goDay((act==='stack'?di:k==='ArrowLeft'?DN:-1)+(k==='ArrowRight'?1:-1))}
      else if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();fan=clamp(fan+(k==='ArrowUp'?.1:-.1));fanI.value=Math.round(fan*100);auto=false;if(act==='stack')setAct('storm')}
      else if(k===' '){e.preventDefault();if(e.repeat)return;setAct(act==='stack'?'storm':'stack')}else if(k==='g'||k==='G'){e.preventDefault();if(!e.repeat)setAct('grab')}},
    destroy(){for(const f of off)f();if(ac)ac.close().catch(()=>{});own.art.value?.dispose();for(const o of trash)o.dispose?.();quad.geometry.dispose();key.shadow.map?.dispose();S.destroy()}};
};
WORLDS.push({key:'cash',label:'Cash',bg:'#5a0a10',fg:'#fff4de',on:'#5a0a10',make});
}
