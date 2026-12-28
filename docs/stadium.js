// Stadium: one seat is 100,000 tokens, and somebody is sitting in every one of them. A very small or very large total uses another power of ten.
// After the great card stunts: a whole crowd holds up coloured cards and becomes a picture that wraps the bowl.
{
const STEP=.8,FLIP=.75,GX=256,GY=32;                             // metres a row, seconds a flip, cells of the wave field
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255]};
// Card and shirt colours by session, biggest first. Smaller sessions share a set of softer tints.
const INKS=['#f0402c','#ffc31f','#1a6ff0','#16a862','#ff8424','#8fd6f7','#f2598f','#f7f3e8','#0f8f9c','#b9d432','#5a4fd0','#c98a4b'].map(rgb);
const SOFT=['#c9d6dc','#8fb3bf','#e8d9b8','#7fa58d','#d9a08c','#a9b4d6','#5f8794'].map(rgb);
const say=n=>n.toLocaleString('en-US'),pct=x=>x>=.1?Math.round(x*100)+'%':x>=.01?(x*100).toFixed(1).replace('.0','')+'%':'under 1%';

// ------------------------------------------------------------------ the crowd as data
// People are ordered by session, biggest first, and by date inside a session. Rounding the running total keeps the
// number of people exact: person i stands for tokens i*unit to (i+1)*unit of that order.
const people=P=>{
  const unit=P.tokens<3000?1/10**Math.ceil(Math.log10(3000/P.tokens)):Math.round(T.unit(P.tokens,1e5,8000,12e4)),order=P.sessions.slice().sort((a,b)=>b.t-a.t),N=Math.max(1,Math.round(P.tokens/unit)),row=new Uint16Array(N),num=new Uint32Array(N),rows=[],blocks=[];let sum=0,i=0;
  order.forEach((s,rank)=>{const i0=i;let k=0;for(const r of s.rows.slice().sort((a,b)=>a.d-b.d)){sum+=r.t;const e=Math.min(N,Math.round(sum/unit));rows.push({...r,rank,from:i,to:e});while(i<e){row[i]=rows.length-1;num[i++]=++k}}
    blocks.push({s,rank,from:i0,to:i,ink:rank<12?INKS[rank]:SOFT[rank%SOFT.length]})});
  return {N,unit,row,num,rows,blocks};
};
// ------------------------------------------------------------------ the bowl
// A rounded rectangle pushed outwards row by row. u is the distance round the bowl, measured on the middle row,
// starting at the middle of the far side and running clockwise; d is the distance back from the front row.
const bowl=N=>{
  const f=N/106901,R=Math.round(83*f**.45),R1=Math.round(R*.6),gap=2.4,D=1.2+(R-1)*STEP+gap+1.2,Pm=N/R*.5/.915,rm=.6*Pm/(2*Math.PI),r0=rm-D/2,st=.1*Pm,hx=st*.84,hz=st*.16,Q=Math.PI/2*rm;
  const B={N,f,R,R1,gap,D,Pm,rm,r0,hx,hz,X:hx+r0,Z:hz+r0,Q};
  B.rowD=[];B.rowY=[];let y=2.3;for(let i=0;i<R;i++){B.rowD.push(1.2+i*STEP+(i>=R1?gap:0));B.rowY.push(y);y+=i<R1?.36+.13*i/R1:.58+.06*(i-R1)/(R-R1);if(i===R1-1)y+=2.7}
  B.H=B.rowY[R-1]+.4;B.y1=B.rowY[R1-1];B.y2=B.rowY[R1];B.d1=B.rowD[R1-1]+.45;B.d2=B.rowD[R1]-.45;
  const ends=[hx,hx+Q,hx+Q+2*hz,hx+2*Q+2*hz,3*hx+2*Q+2*hz,3*hx+3*Q+2*hz,3*hx+3*Q+4*hz,3*hx+4*Q+4*hz,Pm];
  // out: x, z, normal x, normal z, how much wider this spot is than the middle row
  B.at=(u,d,o=[])=>{u=((u%Pm)+Pm)%Pm;const r=r0+d;let k=0;while(k<8&&u>ends[k])k++;const t=u-(k?ends[k-1]:0),a=t/rm,s=Math.sin(a),c=Math.cos(a);
    let x,z,nx,nz;
    if(k===0){x=t;z=-hz-r;nx=0;nz=-1}else if(k===1){nx=s;nz=-c;x=hx+r*s;z=-hz-r*c}else if(k===2){x=hx+r;z=-hz+t;nx=1;nz=0}else if(k===3){nx=c;nz=s;x=hx+r*c;z=hz+r*s}
    else if(k===4){x=hx-t;z=hz+r;nx=0;nz=1}else if(k===5){nx=-s;nz=c;x=-hx-r*s;z=hz+r*c}else if(k===6){x=-hx-r;z=hz-t;nx=-1;nz=0}else if(k===7){nx=-c;nz=-s;x=-hx-r*c;z=-hz-r*s}else{x=-hx+t;z=-hz-r;nx=0;nz=-1}
    o[0]=x;o[1]=z;o[2]=nx;o[3]=nz;o[4]=k%2?r/rm:1;return o};
  // and back: which u and d is the point x, z
  B.find=(x,z)=>{const ax=Math.abs(x)-hx,az=Math.abs(z)-hz,d=Math.hypot(Math.max(ax,0),Math.max(az,0))+Math.min(Math.max(ax,az),0)-r0;let u;
    if(ax>0&&az>0){const a=Math.atan2(ax,az)*rm,b=Math.atan2(az,ax)*rm;u=x>0?(z<0?hx+a:ends[2]+b):z>0?ends[4]+a:ends[6]+b}
    else if(ax/ (hx+r0)<=az/(hz+r0)&&ax<=0)u=z<0?(x+Pm)%Pm:ends[3]+hx-x;else u=x>0?ends[1]+z+hz:ends[5]+hz-z;
    return [u,d]};
  B.ground=d=>{if(d<.7)return 0;const i=d<B.d2-.2?Math.min(R1-1,(d-1.2)/STEP):Math.min(R-1,R1+(d-B.rowD[R1])/STEP);if(d>B.D+.5)return B.H;const j=clamp(Math.floor(i),0,R-1),k=Math.min(R-1,j+1);return T.mix(B.rowY[j],j===R1-1?B.rowY[j]:B.rowY[k],clamp(i-j))};
  // seats: a section between two aisles, front row to back. The seat width is solved so that everyone fits exactly.
  const K=B.K=Math.max(20,Math.round(Pm/15)),sw=Pm/K,len=[],o=[];
  for(let k=0;k<K;k++){len.push([]);for(let i=0;i<R;i++){let l=0;for(let q=0;q<12;q++)l+=B.at((k+(q+.5)/12)*sw,B.rowD[i],o)[4]*sw/12;len[k].push(l)}}
  const count=w=>{let n=0;for(let k=0;k<K;k++)for(let i=0;i<R;i++)n+=Math.floor((len[k][i]-1.25)/w);return n};
  let lo=.3,hi=.8;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(count(m)>=N)lo=m;else hi=m}
  const cnt=len.map(l=>l.map(x=>Math.floor((x-1.25)/lo)));let extra=count(lo)-N;for(let i=R-1;extra>0;i--)for(let k=0;k<K&&extra>0;k++){cnt[k][i]--;extra--}
  B.w=lo;B.sw=sw;B.cell=[];const aP=new Float32Array(N*4),aU=new Float32Array(N*4),U=new Float32Array(N),rnd=rng(7);let n=0;
  for(let k=0;k<K;k++){B.cell.push([]);for(let i=0;i<R;i++){B.cell[k].push(n);const c=cnt[k][i],m=.625/len[k][i];
    for(let q=0;q<c;q++,n++){const u=(k+m+(1-2*m)*(q+.5)/c)*sw;B.at(u,B.rowD[i],o);aP[n*4]=o[0];aP[n*4+1]=B.rowY[i];aP[n*4+2]=o[1];aP[n*4+3]=Math.atan2(-o[2],-o[3]);aU[n*4]=u/Pm;aU[n*4+1]=i;aU[n*4+2]=rnd();aU[n*4+3]=n;U[n]=u}}
    B.cell[k].push(n)}
  B.aP=aP;B.aU=aU;B.U=U;return B;
};

// ------------------------------------------------------------------ shaders
const LIT=`
uniform vec4 uMast[4];uniform vec4 uPool[6];uniform vec3 uPoolC[6];uniform vec3 uFlash,uSky;uniform float uFlood,uTime,uExp,uSeed;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// four banks of floodlights, the evening sky, light bounced off the pitch, sweeping spots and fireworks
vec3 lit(vec3 n,vec3 p){
  vec3 L=vec3(0.);
  for(int i=0;i<4;i++){vec3 d=uMast[i].xyz-p;float q=max(0.,dot(n,normalize(d))*.82+.18);L+=(mod(float(i),2.)<.5?vec3(1.05,.98,.86):vec3(.90,.98,1.06))*q*uMast[i].w;}
  float gl=.78+.34*noise(p.xz*.035+3.)-.16*smoothstep(20.,60.,p.y);L*=uFlood*.42*gl;
  L+=uSky*(.6+.4*n.y)+vec3(.05,.10,.055)*uFlood*(.6-.4*n.y);
  for(int i=0;i<6;i++){vec3 d=p-uPool[i].xyz;L+=uPoolC[i]*exp(-dot(d,d)/(uPool[i].w*uPool[i].w));}
  return L+uFlash*(.65+.35*n.y);}
vec3 tone(vec3 c){c*=uExp;float m=max(c.r,max(c.g,c.b)),k=m>.62?1.-.38*exp((.62-m)/.38):m;vec3 e=mix(c,1.-.38*exp((.62-c)/.38),step(vec3(.62),c));return mix(e,c*k/max(m,1e-4),.75);}
vec3 lin(vec3 c){return c*c*(c*.305+.695);}
`,LIGHT=LIT+`vec4 finish(vec3 c,vec3 p){float d=length(p-cameraPosition);c=mix(c,vec3(.040,.105,.130)*(.6+.55*uFlood),1.-exp(-d*.00085));
  c=pow(max(tone(c),0.),vec3(1./2.2));return vec4(c+(hash(gl_FragCoord.xy+uSeed)-.5)/160.,1.);}
`;
// What a person is doing, shared by the detailed people and the small ones far away.
const POSE=`
attribute vec4 aP,aU,aS,aA,aB;attribute float aT;
uniform sampler2D uCrowd;uniform float uT,uR,uSel,uMode,uIdle;uniform vec3 uSelP;
vec3 skin(float s){float k=fract(s*7.13);return k<.3?vec3(.93,.72,.58):k<.52?vec3(.80,.56,.41):k<.72?vec3(.60,.38,.25):k<.88?vec3(.38,.22,.14):vec3(.98,.80,.68);}
vec3 hairs(float s){float k=fract(s*13.7);return k<.38?vec3(.09,.065,.055):k<.62?vec3(.22,.13,.08):k<.78?vec3(.50,.33,.16):k<.9?vec3(.045,.045,.055):k<.96?vec3(.55,.24,.10):vec3(.62,.62,.64);}
float gBack=0.;                                                                                       // 1 when a wave has turned a raised card to its owner's own colour
float excite(){return texture2D(uCrowd,vec2(aU.x,(aU.y+.5)/uR)).r;}
// aS.a says whether somebody is here: 1 yes, 0 not until aT, one half until aT
float here(){return aS.a>.75?1.:aS.a>.25?step(uT,aT):step(aT,uT);}
float fresh(){return aS.a<.25?exp(-max(0.,uT-aT)*2.6)*step(aT,uT):0.;}                                // people who have just arrived are still on their feet
// x: how far the card is up, y: turn of the card, z: 0 shows the old colour, 1 the new one, w: lift while it turns
vec4 card(){float k=clamp((uT-aT)/${FLIP.toFixed(2)},0.,1.),e=k*k*(3.-2.*k),up=mix(aA.a,aB.a,e),both=aA.a*aB.a;
  float a=k<.5?e*3.1416:(e-1.)*3.1416;if(aB.a<.5)up=max(up,step(.3,fract(aU.z*71.3))*smoothstep(.2,.65,excite()));else if(k>=1.){float q=smoothstep(.10,.50,excite());gBack=step(.5,q);return vec4(1.,q*3.1416-gBack*3.1416,1.,sin(q*3.1416));}   // in a wave most people flash their session's card
  return vec4(up,a*both,aA.a<.5?1.:aB.a<.5?step(1.,k):step(.5,k),sin(e*3.1416)*both);}
`;
// Detailed people, only near the camera. Limbs are tubes bent along a curve from joint to joint.
const NEAR_V=`attribute vec3 aK;varying vec3 vP,vN,vC,vL;varying vec4 vK;varying float vAo;
${LIT}${POSE}
vec3 bend(vec3 a,vec3 b,vec3 c,float s){return mix(mix(a,b,s),mix(b,c,s),s);}
void main(){
  float part=aK.x,s=aK.y,side=aK.z,sd=aU.z,ph=uTime*uIdle*(1.6+sd*1.4)+sd*40.;vec3 p=position,n=normal;vec4 col=vec4(aS.rgb,1.);
#ifdef PERF
  float walk=aU.x,e=1.;vec4 cd=vec4(0.);float me=0.;
#else
  float me=1.-step(.5,abs(aU.w-uSel)),near=uSel<-.5?0.:1.-smoothstep(2.2,5.,distance(aP.xyz,uSelP));
  float e=max(excite(),fresh())*(1.-near),walk=0.;vec4 cd=card();cd.x*=(1.-near)*smoothstep(1.5,3.2,distance(aP.xyz+vec3(0.,1.,0.),cameraPosition));e=max(e,me);
#endif
  float hip=mix(.47,.88,e)+(1.-me)*.012*sin(ph),clapping=step(.62,fract(sd*31.7))*(1.-cd.x)*(1.-e),phone=step(.86,fract(sd*17.3))*(1.-cd.x)*(1.-e);
  float lean=.03*sin(ph*.7+sd*9.),big=.93+.14*fract(sd*5.1);
  vec3 S=vec3(side*.185,hip+.46,0.),H=mix(vec3(side*.13,hip+.10,.36),vec3(side*(.03+.09*abs(sin(ph*3.2))),hip+.36,.33),clapping);
  H=mix(H,vec3(side*(.05+.1*step(0.,side)),hip+.52,.36),phone);
  H=mix(H,vec3(side*(.30+.1*fract(sd*3.3)),hip+1.03+.06*sin(ph*4.),.10),e*(1.-me));
  vec3 cc=mix(vec3(0.,hip+.12,.36),vec3(0.,hip+.54+cd.w*.16+e*.36,.34),cd.x);                        // middle of the card
  H=mix(H,cc+vec3(side*.225,-.12,.03),cd.x);
  if(me>.5)H=vec3(side*.46,hip+.20,.40);
#ifdef PERF
  H=mix(vec3(side*.2,hip+.05,.2),vec3(.06*side,hip+.72,.12),step(0.,side)*.999+.001);if(side<0.)H=vec3(-.05,hip+.52,.14);
#endif
  if(part<.5){                                                                                         // legs
    float w=sin(aT*7.+side*1.57)*walk;vec3 a=vec3(side*.09,hip+.02,0.),k=mix(vec3(side*.11,.50,.44),vec3(side*.10,.46,.03+.22*max(w,0.)),e),f=mix(vec3(side*.11,.05,.42),vec3(side*.10,.05+.10*max(w,0.),.02+.30*w),e);
    vec3 q=s<.5?mix(a,k,s*2.):mix(k,f,s*2.-1.),d=normalize(s<.5?k-a:f-k);vec3 x=vec3(1.,0.,0.),y=normalize(cross(d,x));float r=mix(.085,.055,s);n=normalize(x*p.x+y*p.y);p=q+(x*p.x+y*p.y)*r;
    float j=fract(sd*23.);col.rgb=s>.93?vec3(.9):j<.45?vec3(.16,.22,.33):j<.7?vec3(.10,.10,.12):j<.85?vec3(.52,.46,.36):vec3(.30,.33,.36);
#ifdef PERF
    col.rgb=vec3(.93);
#endif
  }else if(part<1.5){p.y+=hip;p.z+=lean*s;if(s<.05)col.rgb*=.8;                                          // body
  }else if(part<2.5){p=p*1.+vec3(0.,hip+.665,.02+lean);col.rgb=skin(sd);                                 // head
  }else if(part<3.5){                                                                                  // arms
    vec3 E=mix(S,H,.5)+vec3(side*.13*(1.-.5*e),-.15*(1.-e),-.05),q=bend(S,E,H,s),d=normalize(mix(E-S,H-E,s)+1e-4),x=normalize(cross(d,vec3(.13,.2,1.))),y=cross(d,x);
    float r=mix(.058,.036,s)+.012*smoothstep(.88,.94,s);if(s>.995)r=.001;n=normalize(x*p.x+y*p.y);p=q+(x*p.x+y*p.y)*r;
    float sleeve=mix(.38,.86,step(.4,fract(sd*9.7)));if(s>sleeve)col.rgb=skin(sd);
  }else if(part<4.5){                                                                                  // hair, some of it long
    float len=fract(sd*19.);if(p.y<.02&&p.z<-.02)p.y-=.17*smoothstep(.55,.6,len);p+=vec3(0.,hip+.665,.02+lean);col.rgb=len<.10?aS.rgb:hairs(sd);
  }else if(part<5.5){                                                                                  // the card
    float c=cos(cd.y),z=sin(cd.y);p.x*=1.-.02*cd.w;p=vec3(p.x,p.y*c,p.y*z);n=vec3(0.,-z,c);float ti=mix(1.45,.62+.05*sin(ph)-e*.15,cd.x),tc=cos(ti),ts=sin(ti);
    p=vec3(p.x,p.y*tc+p.z*ts,-p.y*ts+p.z*tc)+cc;n=vec3(n.x,n.y*tc+n.z*ts,-n.y*ts+n.z*tc);col=mix(mix(aA,aB,cd.z),vec4(aS.rgb,1.),gBack);if(me>.5||cd.x<.02)p=vec3(0.,-3.,0.);
  }else if(part<6.5){col.rgb=vec3(.10,.23,.30);                                                         // the seat
  }else{                                                                                               // umbrella of a performer
    p.y+=hip+1.36;col.rgb=part>7.5?vec3(.8):mix(aA.rgb,aB.rgb,cd.z);if(part<7.5){float g=mod(floor(aK.y*8.+.01),2.);col.rgb=mix(col.rgb,vec3(1.,.98,.94),g*uMode);}}
#ifndef PERF
  if((part<5.5)&&max(here(),me)<.5)p=vec3(0.,-60.,0.);
#endif
  if(part<5.5||part>6.5)p.xz*=part>6.5?1.:big;
  if(part<4.5)p.y=p.y*mix(1.,big,step(.6,p.y));
  float ca=cos(aP.w),sa=sin(aP.w);p=vec3(ca*p.x+sa*p.z,p.y,-sa*p.x+ca*p.z)+aP.xyz;n=vec3(ca*n.x+sa*n.z,n.y,-sa*n.x+ca*n.z);
  vP=p;vN=n;vC=lin(col.rgb);vL=position;vK=vec4(part,s,sd,me);
  vAo=mix(.28,1.,smoothstep(.1,1.15,p.y-aP.y));
#ifdef PERF
  vAo=mix(.5,1.,smoothstep(0.,1.6,p.y-aP.y));
#endif
  if(part>4.5&&part<5.5)vAo=1.+.45*excite();
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const NEAR_F=`varying vec3 vP,vN,vC,vL;varying vec4 vK;varying float vAo;${LIGHT}
void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),c=vC;if(dot(n,v)<0.)n=-n;float ao=vAo;
  if(vK.x>4.5&&vK.x<5.5){vec2 q=abs(vL.xy)/vec2(.235,.42);if(!gl_FrontFacing)c=mix(vec3(.80,.80,.76),c,.72);c*=1.-.45*smoothstep(.95,.99,max(q.x,q.y));c*=.97+.06*noise(vL.xy*9.+vK.z*50.);
    vec3 h=normalize(v+normalize(vec3(0.,1.,0.)));vec3 L=lit(n,vP);if(!gl_FrontFacing)L=max(L,lit(-n,vP)*.55);c*=L*ao;c+=.12*pow(max(0.,dot(n,h)),24.)*uFlood;gl_FragColor=finish(c,vP);return;}
  if(vK.x>1.5&&vK.x<2.5){vec3 h=normalize(vL);                                                           // a face: eyes, brows and a smile
    float w=fwidth(h.x)+.01;vec2 q=vec2(abs(h.x)-.34,h.y-.05);float eye=1.-smoothstep(.085-w,.085+w,length(q*vec2(1.,.72)));
    float brow=(1.-smoothstep(.022,.022+w,abs(q.y-.24+q.x*q.x*1.6)))*step(abs(q.x),.13);float sm=(1.-smoothstep(.025,.025+w,abs(h.y+.50-h.x*h.x*.9)))*step(abs(h.x),.30);
    float f=step(.2,h.z)*(1.-smoothstep(.05,.3,w));c=mix(c,vec3(.02,.015,.015),max(eye,brow*.7)*f);c=mix(c,vec3(.42,.07,.06),sm*f*.85);c*=1.+.10*smoothstep(.3,.0,length(vec2(abs(h.x)-.5,h.y+.25)))*vec3(1.,-.2,-.2);}
  if(vK.x>.5&&vK.x<1.5){float k=fract(vK.z*41.);if(k<.22)c=mix(c,vec3(.85),step(.5,fract(vL.y*9.))*.85);else if(k<.4)c=mix(c,vec3(.03),step(.24,vL.y)*step(vL.y,.34)*.9);}
  float rim=pow(1.-max(0.,dot(n,v)),3.);vec3 L=lit(n,vP);if(vK.x>6.5&&vK.x<7.5)L=max(L,lit(-n,vP)*.62);c=c*L*ao+rim*vec3(.10,.17,.20)*ao*uFlood;gl_FragColor=finish(c,vP);}`;
// Everybody further away: one upright quad with the person drawn on it, and one real card.
const FAR_V=`attribute float aK;varying vec2 vQ;varying vec3 vP,vC,vL,vS,vHr;varying vec4 vK;uniform vec4 uNear;
${LIT}${POSE}
void main(){
  float sd=aU.z,ph=uTime*uIdle*(1.6+sd*1.4)+sd*40.,e=max(excite(),fresh());vec4 cd=card();
  vec3 base=aP.xyz;float gone=max(step(distance(base,uNear.xyz),uNear.w),1.-here());
  vec3 f=vec3(sin(aP.w),0.,cos(aP.w)),r=vec3(f.z,0.,-f.x),p,n;
  vK=vec4(aK,e,sd,cd.x);vS=lin(skin(sd));vHr=lin(hairs(sd));
  if(aK<.5){vec3 d=cameraPosition-base;d.y=0.;vec3 sx=normalize(vec3(d.z,0.,-d.x)+1e-5);float top=mix(1.36,2.25,e);
    vQ=vec2(position.x*.40,position.y*top);p=base+sx*vQ.x+vec3(0.,vQ.y,0.)+f*.06;p.x+=.02*sin(ph);n=normalize(f*.6+vec3(0.,.8,0.));vC=lin(aS.rgb);vL=lit(n,p);
    if(cd.x>.97)p.y-=.12;
  }else{float c=cos(cd.y),z=sin(cd.y),ti=mix(1.45,.62-e*.15+.04*sin(ph),cd.x),tc=cos(ti),ts=sin(ti);vec3 q=position*vec3(.235,.42,1.);q=vec3(q.x,q.y*c,q.y*z);n=vec3(0.,-z,c);
    q=vec3(q.x,q.y*tc+q.z*ts,-q.y*ts+q.z*tc);n=vec3(n.x,n.y*tc+n.z*ts,-n.y*ts+n.z*tc);q+=mix(vec3(0.,.6,.36),vec3(0.,1.01+cd.w*.16+e*.55,.34),cd.x);
    p=base+r*q.x+vec3(0.,q.y,0.)+f*q.z;n=r*n.x+vec3(0.,n.y,0.)+f*n.z;vQ=position.xy;vC=lin(mix(mix(aA,aB,cd.z).rgb,aS.rgb,gBack));
    vec3 v=normalize(cameraPosition-p);float bk=step(dot(n,v),0.);if(bk>.5)n=-n;vC=mix(vC,mix(vec3(.80,.80,.76),vC,.72),bk);
    vL=mix(lit(n,p),max(lit(n,p),lit(-n,p)*.55),bk)*(1.+.45*e)+(.10*pow(max(0.,dot(n,normalize(v+vec3(0.,1.,0.)))),24.)+cd.w*.10)*uFlood;if(cd.x<.02)gone=1.;}
  if(gone>.5)p=vec3(0.,-60.,0.);
  vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FAR_F=`varying vec2 vQ;varying vec3 vP,vC,vL,vS,vHr;varying vec4 vK;${LIGHT}
void main(){
  if(vK.x>.5){gl_FragColor=finish(vC*vL,vP);return;}
  float e=vK.y,hip=mix(.47,.88,e),px=fwidth(vQ.y)+.0005;vec2 q=vQ;vec3 c;
  float hy=hip+.665,hd=length((q-vec2(0.,hy))*vec2(1.12,1.))-.125,wd=mix(.20,.155,smoothstep(hip+.3,hip,q.y));
  float bd=max(abs(q.x)-wd+.05*smoothstep(hip+.40,hip+.53,q.y),q.y-hip-.53);
  float ax=abs(q.x),ad=1.;                                                                               // arms: up when cheering, otherwise in the lap
  if(e>.3&&q.y>hip+.42){float t=clamp((q.y-hip-.44)/.6,0.,1.);ad=abs(ax-mix(.17,.30,t))-.045;if(q.y>hip+1.08)ad=1.;}
  float a=min(min(hd,bd),ad);if(a>px*.6)discard;
  if(hd<bd&&hd<ad){c=q.y>hy+.02-.04*fract(vK.z*3.)?vHr:vS;}
  else if(ad<bd)c=mix(vC,vS,smoothstep(.55,.62,(q.y-hip-.44)/.6));
  else{c=vC;float k=fract(vK.z*41.);if(px<.05){if(k<.22)c=mix(c,vec3(.7),step(.5,fract((q.y-hip)*9.))*.85);c*=1.-.35*smoothstep(.13,.19,ax);c=mix(c,vS,step(abs(ax-.12)+abs(q.y-hip-.12),.07)*(1.-e));if(q.y<hip+.02)c=vec3(.03,.045,.07);}}
  c*=mix(.22,1.,smoothstep(.25,1.05,q.y))*(1.+.9*e);
  gl_FragColor=finish(c*vL,vP);}`;
// Concrete, steps, walls, boards and the pitch. aM says which.
const HULL_V=`attribute vec4 aM;varying vec3 vP,vN;varying vec4 vM;void main(){vP=position;vN=normal;vM=aM;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const HULL_F=`varying vec3 vP,vN;varying vec4 vM;uniform float uK,uPm,uScroll,uReps,uEmpty;uniform vec4 uPitch;uniform sampler2D uBoard;uniform vec3 uTint;${LIGHT}
float line(float d,float w){float f=fwidth(d)*.8+.001;return 1.-smoothstep(w-f,w+f,abs(d));}
void main(){vec3 n=normalize(vN),c,glow=vec3(0.);float k=vM.x;
  if(k<.5){                                                                                              // terrace
    float x=vM.y/uPm*uK,d=(.5-abs(fract(x)-.5))*uPm/uK*vM.z;c=vec3(.10,.125,.14);float a=1.-smoothstep(.5,.6,d);c=mix(c,vec3(.20,.215,.22),a);
    if(n.y>.5)c*=.8+.3*noise(vP.xz*3.);else c=mix(c*.6,vec3(.40,.31,.08),a*step(.6,vM.w));c*=.55+.45*a;c=mix(c,vec3(.10,.26,.33)*(.75+.35*noise(vP.xz*1.3))*(n.y>.5?1.:.7)*mix(1.,.35+.65*smoothstep(.10,.22,abs(fract(vM.y*1.85)-.5)),1.-smoothstep(.2,.7,fwidth(vM.y*1.85))),(1.-a)*uEmpty);
  }else if(k<1.5){                                                                                       // running ribbon and pitch boards
    float t=fract(vM.y*(vM.z>0.?uReps:floor(uReps*1.4+.5))+uScroll*vM.z);vec3 s=texture2D(uBoard,vec2(t,vM.w)).rgb;glow=(vec3(.012,.05,.07)+s*s*1.15)*(.9+.1*step(.5,fract(vP.y*8.)));c=vec3(0.);
  }else if(k<2.5){c=vec3(.13,.17,.19);float x=fract(vM.y*.125);                                           // walls with doorways
    float d=step(abs(x-.5),.09)*step(vM.w,2.1);glow=d*vec3(.95,.62,.28)*.55*(.7+.3*noise(vP.xy*3.));c*=.85+.15*step(.02,fract(vM.y*.5));
  }else if(k<3.5){                                                                                       // outside: tall arches, lit from inside
    float x=vM.y*.16,y=vM.w,cell=fract(x)-.5,tier=y*4.,ty=fract(tier);float ar=step(abs(cell),.33)*step(.12,ty)*step(length(vec2(cell*1.1,max(0.,ty-.62))),.36);
    c=mix(vec3(.34,.30,.27),vec3(.05),ar);glow=ar*mix(vec3(1.,.55,.20),vec3(1.,.78,.46),ty)*(.35+.5*hash(floor(vec2(x,tier))))*.8+vec3(.55,.34,.16)*.32*exp(-y*5.);
  }else if(k<4.5){                                                                                       // pitch: running track round mown grass
    vec2 q=abs(vP.xz)-uPitch.xy;float r=uPitch.z,d=length(max(q,0.))+min(max(q.x,q.y),0.)-r,tw=uPitch.w;       // below 0 is grass
    float st=step(.5,fract(vP.x/11.+.25)),st2=step(.5,fract(vP.z/11.));vec3 g=mix(vec3(.070,.235,.050),vec3(.105,.32,.068),st);g*=1.+.10*(st2-.5);
    g*=.82+.36*noise(vP.xz*2.2)*noise(vP.xz*.31+7.)+.10*noise(vP.xz*23.);
    float inn=max(q.x-r+2.5,q.y-r+2.5);float w=line(inn,.10)+line(vP.x,.10)*step(inn,0.)+line(length(vP.xz)-uPitch.y*.0-r*.32,.10);g=mix(g,vec3(.85),min(1.,w)*.8);
    vec3 t=vec3(.44,.105,.055)*(.9+.2*noise(vP.xz*5.));float ln=abs(fract(d/tw*6.)-.5)*tw/6.;t=mix(t,vec3(.8),(1.-smoothstep(.03,.05+fwidth(d),ln))*.75);
    c=d<0.?g:d<tw?t:vec3(.10,.17,.20);c=mix(c,vec3(.85),line(d,.09)+line(d-tw,.09));
  }else c=vec3(.30,.34,.36);
  gl_FragColor=finish(c*lit(n,vP)+glow,vP);}`;
const SKY_F=`varying vec3 vP;${LIGHT}
void main(){vec3 d=normalize(vP);float h=max(d.y,0.),w=.5+.5*dot(normalize(d.xz+1e-4),normalize(vec2(-.25,-1.)));
  vec3 c=mix(vec3(.016,.092,.118),vec3(.004,.020,.040),smoothstep(.05,.75,h));c=mix(vec3(.020,.120,.150),c,smoothstep(.0,.36,h));
  float g=pow(w,3.);c=mix(c,vec3(.60,.20,.07),g*exp(-h*11.)*.92);c+=vec3(.55,.17,.03)*g*g*exp(-h*30.);c+=vec3(.0,.022,.028)*exp(-h*3.);
  vec2 q=d.xz/(h+.10);float n=noise(q*vec2(1.1,3.2)+uTime*.006)*.6+noise(q*vec2(2.7,8.)+3.)*.3+noise(q*vec2(6.,17.))*.1,cl=smoothstep(.50,.78,n)*smoothstep(.02,.16,h);
  c=mix(c,mix(vec3(.020,.070,.090),vec3(.95,.38,.20),g*exp(-h*4.2)),cl*.62);
  vec2 s=vec2(atan(d.z,d.x)*160.,h*170.);float st=step(.9972,hash(floor(s)))*(1.-smoothstep(.0,.45,length(fract(s)-.5)));c+=st*vec3(.7,.85,1.)*smoothstep(.18,.6,h)*.8*(1.-cl);
  c=pow(max(tone(c),0.),vec3(1./2.2));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+uSeed)-.5)/130.,1.);}`;
// The city outside: streets with moving traffic, a car park, dark parks, all drawn on one sheet.
const LAND_F=`varying vec3 vP;uniform vec2 uOut;${LIGHT}
void main(){vec2 p=vP.xz;float d=length(max(abs(p)-uOut.xx*vec2(.45,.2),0.)),far=length(vP-cameraPosition),px=fwidth(p.x)+fwidth(p.y);vec3 c=vec3(.018,.036,.036)*(.7+.6*noise(p*.03)),g=vec3(0.);
  float park=1.-smoothstep(uOut.y+58.,uOut.y+62.,d);
  if(park>0.){vec2 q=vec2(p.x/2.7,p.y/7.5);vec2 i=floor(q),f=fract(q);float aisle=step(.5,fract(p.y/22.5));float on=step(.25,hash(i))*step(.33,mod(i.y,3.));vec2 r=abs(f-.5)*vec2(2.7,7.5);
    float car=on*step(r.x,.95)*step(r.y,2.2);float h=hash(i+7.);vec3 cc=h<.3?vec3(.45):h<.5?vec3(.03):h<.7?vec3(.10,.18,.30):h<.85?vec3(.38,.05,.03):vec3(.30,.33,.33);
    vec3 a=vec3(.045,.055,.062);a=mix(a,cc*(.6+.6*step(r.y,1.1)),car);vec2 l=abs(fract(p/45.)-.5)*45.;a*=.7+1.8*exp(-dot(l,l)*.012);g+=vec3(1.,.78,.5)*exp(-dot(l,l)*2.5)*1.4+vec3(.30,.22,.12)*exp(-dot(l,l)*.03)*.25;
    a=mix(a,vec3(.20,.17,.14),1.-smoothstep(uOut.y+7.,uOut.y+8.5,d));c=mix(c,a,park);}
  vec2 b=vec2(96.,72.),s=abs(fract(p/b)-.5)*b;vec2 e=b*.5-s;float rd=min(e.x,e.y),road=(1.-smoothstep(5.,6.,rd))*(1.-park);c=mix(c,vec3(.035,.042,.05),road);
  float al=e.x<e.y?p.y:p.x,sg=e.x<e.y?sign(fract(p.x/b.x)-.5):sign(fract(p.y/b.y)-.5),v=al*.045+sg*uTime*.55+hash(floor(p/b+.5))*9.,tr=smoothstep(.93,1.,fract(v))*step(.35,hash(vec2(floor(v),sg+3.)));
  float w=max(1.,px*.7);g+=road*tr*(sg>0.?vec3(1.,.86,.62):vec3(1.,.16,.06))*exp(-pow((rd-2.6)/w,2.)*.8)*1.5;
  vec2 lp=vec2(fract(al/24.)-.5,0.)*24.;g+=road*vec3(1.,.62,.28)*(.05+.34*exp(-lp.x*lp.x*.05));
  float fade=exp(-far*.0011);vec3 o=c*(uSky*4.+.25)+g*(.35+.65*fade);
  vec3 dir=normalize(vP-cameraPosition);float we=pow(.5+.5*dot(normalize(dir.xz),normalize(vec2(-.25,-1.))),3.)*exp(-max(0.,-dir.y-.06)*9.);vec3 hz=mix(vec3(.030,.135,.160),vec3(.46,.21,.085),we*.8);
  o=mix(o,hz,1.-exp(-max(0.,far-250.)*.00095));o=pow(max(tone(o),0.),vec3(1./2.2));gl_FragColor=vec4(o+(hash(gl_FragCoord.xy+uSeed)-.5)/140.,1.);}`;
const TOWN_V=`attribute vec4 aBx;attribute vec3 aBs;varying vec3 vP,vN,vQ;varying float vId;void main(){vec3 p=position*aBs;p.y+=aBs.y*.5;vQ=p;p+=vec3(aBx.x,0.,aBx.z);vP=p;vN=normal;vId=aBx.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const TOWN_F=`varying vec3 vP,vN,vQ;varying float vId;${LIGHT}
void main(){vec3 c=mix(vec3(.030,.055,.070),vec3(.050,.055,.062),fract(vId*3.7)),g=vec3(0.);float far=length(vP-cameraPosition);
  if(abs(vN.y)<.5){vec2 q=vec2(abs(vN.x)>.5?vQ.z:vQ.x,vQ.y)/vec2(3.4,3.6);vec2 i=floor(q),f=fract(q);float w=step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.8),h=hash(i+vId*91.);
    float on=step(.62,h);vec3 l=h>.9?vec3(.75,.9,1.):vec3(1.,.68,.34);float k=clamp(fwidth(q.x)+fwidth(q.y),0.,1.);g=l*mix(w*on,.16,k)*(.35+.6*fract(h*37.));}
  else c*=.6;
  vec3 dir=normalize(vP-cameraPosition);float we=pow(.5+.5*dot(normalize(dir.xz),normalize(vec2(-.25,-1.))),3.)*exp(-max(0.,-dir.y-.06)*9.);
  c=c*(uSky*3.2+.12)*(1.+.5*vN.y)+c*max(0.,dot(vN,normalize(vec3(-.25,.1,-1.))))*vec3(.9,.40,.18)*step(abs(vN.y),.5)+g;
  c=mix(c,mix(vec3(.030,.135,.160),vec3(.17,.105,.075),we*.8),1.-exp(-max(0.,far-200.)*.0008));
  c=pow(max(tone(c),0.),vec3(1./2.2));gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+uSeed)-.5)/150.,1.);}`;
// Solid odds and ends: masts, frames, the blimp. Colour in the corners, glow in aG.
const PROP_V=`attribute vec3 aC;attribute float aG;uniform mat4 uM;varying vec3 vP,vN,vC;varying float vG;varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=aC;vG=aG;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PROP_F=`varying vec3 vP,vN,vC;varying float vG;varying vec2 vUv;uniform float uBlimp,uCut;uniform vec2 uAx;uniform sampler2D map;${LIGHT}
void main(){if(uCut>.0&&dot(normalize(vP.xz/uAx),normalize(cameraPosition.xz/uAx))>.30&&hash(gl_FragCoord.xy)<uCut)discard;vec3 n=normalize(vN),v=normalize(cameraPosition-vP),c=vC;if(dot(n,v)<0.)n=-n;vec3 g=vC*vG;
  if(vG>5.){vec2 q=fract(vUv*vec2(7.,5.))-.5;float l=1.-smoothstep(.28,.44,length(q));c=vec3(.02);g=mix(vec3(.05,.06,.07),vec3(4.2,4.0,3.5)*(.35+.65*uFlood),l);}
  if(uBlimp>.5&&vG<.5){vec4 m=texture2D(map,vUv);c=m.rgb;g=c*.42+c*.35*max(0.,-n.y);}
  if(vG<0.)c=vec3(.2);
  c=c*(lit(n,vP)*(uBlimp>.5?.35:1.))+max(g,0.)+pow(1.-max(0.,dot(n,v)),3.)*vec3(.06,.13,.15);gl_FragColor=finish(c,vP);}`;
const SCREEN_F=`varying vec3 vP;varying vec2 vUv;uniform sampler2D map;uniform vec2 uDots;${LIGHT}
void main(){vec3 c=texture2D(map,vUv).rgb;c=lin(c)*1.25+vec3(.004,.012,.016);vec2 q=vUv*uDots;float k=1.-smoothstep(.25,.7,fwidth(q.x));vec2 f=abs(fract(q)-.5);c*=mix(1.,1.25*(1.-smoothstep(.30,.5,max(f.x,f.y))),k*.8);gl_FragColor=finish(c,vP);}`;
const UV_V=`varying vec3 vP;varying vec2 vUv;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vUv=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
// Light in the air: glows that face the camera, and beams.
const GLOW_V=`uniform float uCut;uniform vec2 uAx;attribute vec4 aAt;attribute vec4 aGc;varying vec2 vQ;varying vec4 vC;void main(){vQ=position.xy*2.;vC=aGc;vec4 m=viewMatrix*vec4(aAt.xyz,1.);float ds=-m.z;vC.a*=smoothstep(70.,190.,ds)*(1.-uCut*step(.30,dot(normalize(aAt.xz/uAx),normalize(cameraPosition.xz/uAx))));m.xy+=position.xy*2.*aAt.w;m.z+=min(2.,aAt.w*.2);gl_Position=projectionMatrix*m;}`;
const GLOW_F=`varying vec2 vQ;varying vec4 vC;uniform float uFlood;void main(){float d=length(vQ);if(d>1.)discard;float k=pow(1.-d,2.6)*.42+exp(-d*d*90.)*1.1+exp(-abs(vQ.y)*46.)*pow(1.-abs(vQ.x),3.)*.34;gl_FragColor=vec4(pow(vC.rgb*k*vC.a*mix(1.,.35+.65*uFlood,1.),vec3(.55)),1.);}`;
const BEAM_V=`attribute vec4 aFrom,aTo;attribute vec3 aBc;varying vec3 vC;varying float vE,vS,vF;void main(){vec3 a=aFrom.xyz,b=aTo.xyz,d=normalize(b-a),v=normalize(cameraPosition-mix(a,b,position.y)),s=normalize(cross(d,v)+1e-4);
  float r=mix(aFrom.w,aTo.w,position.y);vec3 p=mix(a,b,position.y)+s*position.x*r;vE=position.x;vS=position.y;vC=aBc;vF=sqrt(clamp(1.-pow(abs(dot(d,v)),2.),0.,1.))*smoothstep(3.,30.,distance(p,cameraPosition));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BEAM_F=`varying vec3 vC;varying float vE,vS,vF;void main(){float e=1.-vE*vE;float k=e*e*(1.-vS)*(.25+.75*exp(-vS*4.))*vF*smoothstep(0.,.01,vS);gl_FragColor=vec4(vC*k,1.);}`;
// Phones held up and camera flashes, scattered through real seats.
const SPARK_V=`attribute vec3 aAt;attribute float aQ;uniform float uPx,uTime,uPhone,uPop;uniform vec4 uNear;varying vec3 vC;float h1(float n){return fract(sin(n)*43758.5453);}
void main(){vec3 p=aAt;p.y+=1.42;float k=h1(aQ*91.7),on=step(k,uPhone),sl=floor(uTime*7.+k*7.),f=step(1.-uPop*.011,h1(aQ*13.1+sl*.317));p.x+=.12*sin(uTime*1.3+aQ*60.)*on;
  float a=on*(.55+.25*sin(uTime*2.+aQ*99.))+f*2.2;vC=mix(vec3(.75,.9,1.),vec3(1.),f)*a;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uPx*(f>.5?1.5:.42)/-m.z,f>.5?5.:1.6,f>.5?32.:22.);if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}`;
const SPARK_F=`varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC*(exp(-d*d*9.)+.25*pow(1.-d,2.)),1.);}`;
// Fireworks: every star flies out, slows in the air and falls, with a tail drawn from its own recent past.
const FIRE_V=`attribute vec3 aDir;attribute vec3 aI;uniform vec4 uSh[10];uniform vec4 uShC[10];uniform float uPx,uTime;varying vec3 vC;
void main(){int i=int(aI.x+.5);vec4 s=uSh[i],c=uShC[i];float age=uTime-s.w-aI.z*.055*(1.+aI.y*.5),life=1.7+aI.y*.9,k=age/life;vec3 p=s.xyz+aDir*c.w*(1.-exp(-age*2.3))*(.86+.14*aI.y);p.y-=1.9*age*age;
  float on=step(0.,age)*step(k,1.),br=pow(max(0.,1.-k),1.4)*(1.-aI.z*.15)*(k>.6?.55+.45*sin(uTime*50.+aI.y*90.):1.);vC=mix(c.rgb,vec3(1.,.95,.85),exp(-age*7.)*.8)*br*1.6;
  vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(uPx*(2.1-.3*aI.z)/-m.z,1.6,22.);if(on<.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const FALL_V=`attribute vec4 aAt;attribute vec4 aW;uniform float uTime,uT0,uTop;varying vec3 vC,vP;varying float vN;void main(){float t=uTime-uT0-aAt.w,fall=uTop-t*(3.2+aW.w*2.);float a=uTime*(3.+aW.w*5.)+aW.w*50.;
  vec3 p=position*vec3(.30,.16,1.),q=vec3(p.x*cos(a),p.y*cos(a*.7)+p.x*sin(a)*.6,p.y*sin(a*.7)+p.x*sin(a)*.5);p=q+vec3(aAt.x+sin(uTime*.9+aW.w*30.)*2.4,fall+aAt.y,aAt.z+cos(uTime*.7+aW.w*20.)*2.);vC=aW.rgb*aW.rgb;vN=abs(cos(a));vP=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(t<0.||fall+aAt.y<.05)gl_Position=vec4(2.,2.,2.,1.);}`;
const FALL_F=`varying vec3 vC,vP;varying float vN;${LIGHT}void main(){gl_FragColor=finish(vC*(.35+1.1*vN)*(.35+.65*uFlood),vP);}`;
const FLAG_V=`attribute vec4 aAt;attribute vec3 aGc;uniform float uTime;varying vec3 vP,vC;varying float vN;void main(){float x=position.x+.5,w=sin(x*7.-uTime*6.+aAt.w*30.)*x*.32;vec3 p=vec3(x*3.4*.95,position.y*2.1-x*.25,w);vN=cos(x*7.-uTime*6.+aAt.w*30.);p.y+=7.2;p+=aAt.xyz;vP=p;vC=aGc*aGc;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const FLAG_F=`varying vec3 vP,vC;varying float vN;${LIGHT}void main(){gl_FragColor=finish(vC*(lit(vec3(0.,.4,.9),vP)*.8+.1)*(.85+.28*vN),vP);}`;

// ------------------------------------------------------------------ shapes
// One person: aK is part, distance along the limb (or height), and side.
const figure=(fine,umbrella)=>{
  const p=[],n=[],k=[],ix=[],put=(a,b,c)=>{p.push(...a);n.push(...b);k.push(...c);return p.length/3-1};
  const grid=(nu,nv,f)=>{const o=p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)f(i/nu,j/nv);for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=o+j*(nu+1)+i,b=a+1,c=a+nu+1;ix.push(a,c,b,b,c,c+1)}};
  const body=[[0,.17,.12],[.12,.155,.11],[.34,.188,.122],[.46,.185,.10],[.525,.10,.07],[.56,.052,.052],[.64,.05,.05]],a6=fine?14:7;
  grid(a6,body.length-1,(u,v)=>{const [y,x,z]=body[Math.round(v*(body.length-1))],a=u*6.2832,c=Math.sin(a),s=Math.cos(a),q=(c**4+s**4)**-.18;put([c*x*q,y,s*z*q],[c*.8,y>.44&&y<.55?.8:.05,s],[1,v,0])});
  const ball=(part,nu,nv,f)=>grid(nu,nv,(u,v)=>{const a=u*6.2832,b=v*Math.PI,y=Math.cos(b),r=Math.sin(b),h=[Math.sin(a)*r,y,Math.cos(a)*r];put(f(h),h,[part,v,0])});
  ball(2,fine>1?22:fine?14:7,fine>1?16:fine?10:5,h=>[h[0]*.103,h[1]*.132,h[2]*.114]);
  ball(4,fine>1?18:fine?12:7,fine>1?12:fine?8:5,h=>{const on=h[1]>.30+.12*Math.max(0,h[2])||h[2]<-.05&&h[1]>-.62,r=on?1.12:.86;return [h[0]*.103*r,h[1]*.132*r+.004,h[2]*.114*r-.004]});
  for(const side of [-1,1]){
    const arm=fine?[0,.12,.28,.42,.5,.58,.72,.86,.9,.96,1]:[0,.35,.6,.92,1];grid(fine?8:4,arm.length-1,(u,v)=>{const a=u*6.2832;put([Math.cos(a),Math.sin(a),0],[Math.cos(a),Math.sin(a),0],[3,arm[Math.round(v*(arm.length-1))],side])});
    const leg=fine?[0,.2,.42,.5,.58,.8,.94,1]:[0,.5,1];grid(fine?8:4,leg.length-1,(u,v)=>{const a=u*6.2832;put([Math.cos(a),Math.sin(a),0],[Math.cos(a),Math.sin(a),0],[0,leg[Math.round(v*(leg.length-1))],side])});
  }
  const quad=(c,nn,kk)=>{const o=p.length/3;for(const q of c)put(q,nn,kk);ix.push(o,o+1,o+2,o,o+2,o+3)};
  if(!umbrella){quad([[-.235,-.42,0],[.235,-.42,0],[.235,.42,0],[-.235,.42,0]],[0,0,1],[5,0,0]);
    quad([[-.21,.36,-.24],[.21,.36,-.24],[.21,.80,-.30],[-.21,.80,-.30]],[0,.1,1],[6,0,0]);quad([[.21,.36,-.24],[-.21,.36,-.24],[-.21,.80,-.30],[.21,.80,-.30]],[0,.1,-1],[6,0,0]);quad([[-.21,.40,.18],[.21,.40,.18],[.21,.40,-.24],[-.21,.40,-.24]],[0,1,0],[6,0,0])}
  else{const m=16,r=umbrella;for(let j=0;j<m;j++){const a=j/m*6.2832,b=(j+1)/m*6.2832,c=(a+b)/2,o=p.length/3,nn=[Math.sin(c)*.42,.9,Math.cos(c)*.42];put([0,.34*r,0],[0,1,0],[7,j/m,0]);put([Math.sin(a)*r,0,Math.cos(a)*r],nn,[7,j/m,0]);put([Math.sin(b)*r,0,Math.cos(b)*r],nn,[7,j/m,0]);ix.push(o,o+1,o+2)}
    quad([[-.02,-1.0,0],[.02,-1.0,0],[.02,.3*r,0],[-.02,.3*r,0]],[0,0,1],[8,0,0])}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('aK',new THREE.Float32BufferAttribute(k,3));g.setIndex(ix);return g;
};
// Everything built: terraces, walls, boards, rim, outside wall, pitch.
const hull=(B,tw)=>{
  const p=[],n=[],m=[],ix=[],quad=(a,b,c,d,nn,ma,mb,mc,md)=>{const o=p.length/3;p.push(...a,...b,...c,...d);n.push(...nn[0],...nn[1],...nn[1],...nn[0]);m.push(...ma,...mb,...mc,...md);ix.push(o,o+1,o+2,o,o+2,o+3)};
  const us=[0],ends=[B.hx,B.hx+B.Q,B.hx+B.Q+2*B.hz,B.hx+2*B.Q+2*B.hz,3*B.hx+2*B.Q+2*B.hz,3*B.hx+3*B.Q+2*B.hz,3*B.hx+3*B.Q+4*B.hz,3*B.hx+4*B.Q+4*B.hz,B.Pm];
  ends.forEach((e,k)=>{const a=k?ends[k-1]:0,c=k%2?18:2;for(let i=1;i<=c;i++)us.push(a+(e-a)*i/c)});
  const oa=[],ob=[],eps=1e-4;
  // a band round the bowl between (d0,y0) and (d1,y1); flat ones look up, upright ones look in or out
  const band=(kind,d0,y0,d1,y1,dir,mz,w0,w1)=>{for(let i=0;i+1<us.length;i++){const u=us[i]+eps,v=us[i+1]-eps,A=B.at(u,d0,oa).slice(),Bb=B.at(v,d0,ob).slice(),C=B.at(v,d1,ob).slice(),D=B.at(u,d1,oa).slice(),q=(o,s)=>dir==='up'?[0,1,0]:[o[2]*s,0,o[3]*s],s=dir==='out'?1:-1,nn=[q(A,s),q(Bb,s)],z=o=>mz===null?o[4]:mz,uu=kind===1?[us[i]/B.Pm,us[i+1]/B.Pm]:[us[i],us[i+1]];
    quad([A[0],y0,A[1]],[Bb[0],y0,Bb[1]],[C[0],y1,C[1]],[D[0],y1,D[1]],nn,[kind,uu[0],z(A),w0],[kind,uu[1],z(Bb),w0],[kind,uu[1],z(C),w1],[kind,uu[0],z(D),w1])}};
  for(let i=0;i<B.R;i++){const d=B.rowD[i],y=B.rowY[i],y0=i===0||i===B.R1?y-.5:B.rowY[i-1];band(0,d-.4,y0,d-.4,y,'in',null,0,1);band(0,d-.4,y,d+.4,y,'up',null,0,1)}
  const y0=B.rowY[0];
  band(2,.5,0,.5,1.0,'in',0,5,5);band(1,.5,1.0,.5,y0+.65,'in',6,0,1);band(5,.5,y0+.65,.8,y0+.65,'up',0,0,0);
  const yw=B.y1+.42;band(5,B.d1-.05,yw,B.d2,yw,'up',0,0,0);band(2,B.d2,yw,B.d2,B.y2-.75,'in',0,0,B.y2-.75-yw);band(1,B.d2,B.y2-.75,B.d2,B.y2+.55,'in',-9,0,1);band(5,B.d2,B.y2+.55,B.d2+.3,B.y2+.55,'up',0,0,0);
  const top=B.H+1.5,D=B.D;band(5,D-.3,B.rowY[B.R-1],D-.3,top,'in',0,0,0);band(5,D-.3,top,D+3,top,'up',0,0,0);band(3,D+3,top,D+1,0,'out',0,1,0);
  const o=p.length/3,X=B.X+3,Z=B.Z+3;p.push(-X,0,-Z,X,0,-Z,X,0,Z,-X,0,Z);for(let i=0;i<4;i++){n.push(0,1,0);m.push(4,0,0,0)}ix.push(o,o+2,o+1,o,o+3,o+2);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('aM',new THREE.Float32BufferAttribute(m,4));g.setIndex(ix);return g;
};
// Bars between two points and plain boxes, for masts and frames.
const props=()=>{const p=[],n=[],c=[],g=[],uv=[];
  const tri=(a,b,d,nn,col,gl,uu)=>{p.push(...a,...b,...d);for(let i=0;i<3;i++){n.push(...nn);c.push(...col);g.push(gl);uv.push(...(uu?uu[i]:[0,0]))}};
  const face=(a,b,d,e,nn,col,gl=0)=>{tri(a,b,d,nn,col,gl,[[0,0],[1,0],[1,1]]);tri(a,d,e,nn,col,gl,[[0,0],[1,1],[0,1]])};
  const bar=(a,b,r,col,gl=0)=>{const d=V(...b).sub(V(...a)).normalize(),x=V().crossVectors(d,Math.abs(d.y)>.9?V(1,0,0):V(0,1,0)).normalize(),y=V().crossVectors(d,x);
    for(let i=0;i<5;i++){const f=t=>x.clone().multiplyScalar(Math.cos(t*1.2566)).add(y.clone().multiplyScalar(Math.sin(t*1.2566))),q=f(i),s=f(i+1),nn=f(i+.5).toArray(),A=V(...a),E=V(...b);face(A.clone().addScaledVector(q,r).toArray(),A.clone().addScaledVector(s,r).toArray(),E.clone().addScaledVector(s,r).toArray(),E.clone().addScaledVector(q,r).toArray(),nn,col,gl)}};
  const mesh=()=>{const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.Float32BufferAttribute(p,3));q.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));q.setAttribute('aC',new THREE.Float32BufferAttribute(c,3));q.setAttribute('aG',new THREE.Float32BufferAttribute(g,1));q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return q};
  return {face,bar,mesh}};
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const BIG=s=>`850 expanded ${s}px Anybody,"Arial Black",Impact,sans-serif`,SLIM=s=>`850 condensed ${s}px Anybody,"Arial Black",Impact,sans-serif`,SANS=(s,w=700)=>`${w} ${s}px "Instrument Sans",Arial,sans-serif`;
// Writes a line so its capitals are exactly h tall and it is never wider than max. Returns the width used.
const letter=(x,text,cx,base,h,max,o={})=>{
  x.font=(o.font||BIG)(100);x.textAlign='left';x.textBaseline='alphabetic';const cap=x.measureText('H').actualBoundingBoxAscent||72,m=x.measureText(text),w=(m.actualBoundingBoxRight+m.actualBoundingBoxLeft)||m.width,k=h/cap,sx=Math.min(k*(o.wide||1),max/w);
  if(o.min&&sx<k*o.min)return 0;const x0=o.align==='right'?cx-w*sx:o.align==='left'?cx:cx-w*sx/2;x.save();x.translate(x0+m.actualBoundingBoxLeft*sx,base);x.scale(sx,k);x.fillText(text,0,0);x.restore();return w*sx};

// ------------------------------------------------------------------ sound, all made here, only after the button
class Roar{
  constructor(){const A=this.A=new (window.AudioContext||window.webkitAudioContext)(),lim=A.createDynamicsCompressor(),out=this.out=A.createGain();out.gain.value=0;out.connect(lim);lim.threshold.value=-16;lim.ratio.value=6;lim.connect(A.destination);
    const n=A.sampleRate*3,b=this.buf=A.createBuffer(2,n,A.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let s=0;for(let i=0;i<n;i++){s=s*.55+(Math.random()*2-1)*.45;d[i]=s*(1+.25*Math.sin(i/n*6.2832*(5+c)))}}
    // a room in the shape of a bowl: long, soft echoes
    const v=A.createBuffer(2,A.sampleRate*2.6|0,A.sampleRate);for(let c=0;c<2;c++){const d=v.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/A.sampleRate*2.1)*(i<A.sampleRate*.05?.2:1)}this.room=A.createConvolver();this.room.buffer=v;const wet=A.createGain();wet.gain.value=.35;this.room.connect(wet).connect(out);
    this.layer=[[330,.6,.55],[720,.8,.42],[1450,.9,.20],[2900,.7,.07]].map(([f,q,g])=>{const s=A.createBufferSource(),fl=A.createBiquadFilter(),v=A.createGain();s.buffer=b;s.loop=true;s.playbackRate.value=.8+Math.random()*.4;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;v.gain.value=g*.2;s.connect(fl).connect(v).connect(out);s.start(0,Math.random()*2);return {v,g,fl,f}});
    this.level=.2;this.beat=A.currentTime+.6;this.step=0;this.drums=0;this.clapT=0}
  set(x){this.want=x}
  frame(dt){const A=this.A,t=A.currentTime,o=this.out.gain;o.cancelScheduledValues(t);o.setTargetAtTime(.9,t,.25);o.setTargetAtTime(0,t+.7,.2);   // falls silent by itself if the page rests
    this.level+=((this.want??.2)-this.level)*(1-Math.exp(-dt*(this.want>this.level?3.2:.9)));const k=this.level*(1+.08*Math.sin(t*1.7)+.06*Math.sin(t*4.1));
    this.layer.forEach((l,i)=>{l.v.gain.setTargetAtTime(l.g*k*(i>1?.4+k*.8:1),t,.08);l.fl.frequency.setTargetAtTime(l.f*(1+.22*k),t,.15)});
    // a drum line answered by claps
    if(this.beat<t-.5)this.beat=t+.05;while(this.beat<t+.12){const s=this.step++%16,b=this.beat;this.beat+=60/116/4;if(!this.drums)continue;if([0,3,6,8,11].includes(s))this.drum(b,s%8?88:62,s%8?.32:.55);if([4,12].includes(s)||s===14&&this.step%32>16)this.clap(b,.22);if(s%2===0)this.tick(b,.03+.02*(s%4===0))}}
  drum(t,f,v){const A=this.A,o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f*1.9,t);o.frequency.exponentialRampToValueAtTime(f,t+.06);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.42);o.connect(g);g.connect(this.out);g.connect(this.room);o.start(t);o.stop(t+.5)}
  burst(t,f,q,v,len){const A=this.A,s=A.createBufferSource(),fl=A.createBiquadFilter(),g=A.createGain();s.buffer=this.buf;fl.type='bandpass';fl.frequency.value=f;fl.Q.value=q;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+len);s.connect(fl).connect(g);g.connect(this.out);g.connect(this.room);s.start(t,Math.random()*2);s.stop(t+len+.05)}
  clap(t,v){for(let i=0;i<5;i++)this.burst(t+i*.011+Math.random()*.012,1500+Math.random()*900,1.2,v*(.5+Math.random()*.5),.09)}
  tick(t,v){this.burst(t,6500,1,v,.04)}
  flips(len){const t=this.A.currentTime,n=Math.min(160,Math.round(len*40));for(let i=0;i<n;i++)this.burst(t+Math.random()*len,2200+Math.random()*2600,2.5,.05,.035)}   // thousands of cards turning
  boom(){const t=this.A.currentTime;this.burst(t+.12,140,.6,.8,.9);this.burst(t+.5,3800,.8,.05,.8)}
  close(){this.out.gain.cancelScheduledValues(0);this.out.gain.setTargetAtTime(0,this.A.currentTime,.05);setTimeout(()=>this.A.close(),250)}
}

WORLDS.push({key:'stadium',label:'Stadium',bg:'#0a2a34',fg:'#fff',on:'#0a2a34',make(el,P){
  el.classList.add('st');
  const S=T.stage(el,{fov:40,shadows:false}),{r,scene,cam}=S;cam.near=.2;cam.far=3200;r.setClearColor('#0a2a34',1);r.sortObjects=true;
  const trash=[],keep=x=>(trash.push(x),x),calm=T.reduced;
  const C=people(P),B=bowl(C.N),{N,Pm,R}=B,half=Pm/2,UNIT=C.unit,unitT=UNIT===1?'token':`${UNIT===1e6?'million':UNIT>1e6?UNIT/1e6+' million':say(UNIT)} tokens`;
  const each=UNIT<1?`${say(1/UNIT)} for every token`:`one for every ${unitT}`;
  const price=P.cost?`${P.cost<.005?'under $0.01':T.usd(P.cost)} at API prices`:'no known API price',span=T.range(P.from,P.last);
  let w=1,h=1,time=0,small=(el.clientWidth||innerWidth)<700;

  // ---- who sits where: seats sorted clockwise, the biggest session centred on the far side
  const share0=(C.blocks[0].to-C.blocks[0].from)/N,u0=share0>.6?half*.999:((1-share0/2)*Pm)%Pm,owner=new Uint32Array(N),seatOf=new Uint32Array(N);
  {const key=new Float64Array(N);for(let i=0;i<N;i++)key[i]=Math.round(((B.U[i]-u0+Pm)%Pm)/Pm*2**24)*131072+i;key.sort();for(let k=0;k<N;k++){const i=key[k]%131072;owner[i]=k;seatOf[k]=i}}
  const rowOf=i=>C.rows[C.row[owner[i]]],blockOf=i=>C.blocks[rowOf(i).rank];
  const top=P.days.reduce((a,b)=>b.t>a.t?b:a);

  // ---- colours each person carries: shirt, and the card before and after a flip
  const aS=new Uint8Array(N*4),aA=new Uint8Array(N*4),aB=new Uint8Array(N*4),aT=new Float32Array(N),rnd=rng(21);
  for(let i=0;i<N;i++){const k=rnd(),b=blockOf(i).ink,q=.72+rnd()*.4;let c=b;if(k>.66)c=k<.80?[236,234,226]:k<.90?[34,46,66]:k<.95?[120,132,140]:[70,110,120];for(let j=0;j<3;j++)aS[i*4+j]=clamp(c[j]*q,0,255);aS[i*4+3]=255}

  // ---- shared shader inputs
  const crowdD=new Uint8Array(GX*GY*4),crowdT=keep(new THREE.DataTexture(crowdD,GX,GY,THREE.RGBAFormat));crowdT.wrapS=THREE.RepeatWrapping;crowdT.magFilter=crowdT.minFilter=THREE.LinearFilter;
  const v4=(n,f)=>Array.from({length:n},f||(()=>new THREE.Vector4(0,0,0,1))),pool=v4(6),poolC=Array.from({length:6},()=>V()),sh=v4(10,()=>new THREE.Vector4(0,-99,0,-99)),shC=v4(10);
  const out=B.D+3,OX=B.X+out,OZ=B.Z+out,mastY=B.H+B.D*.42+8;
  const U={uMast:{value:[]},uPool:{value:pool},uPoolC:{value:poolC},uFlash:{value:V()},uSky:{value:V(.028,.075,.105)},uFlood:{value:1},uTime:{value:0},uExp:{value:1.0},uSeed:{value:0},
    uCrowd:{value:crowdT},uT:{value:99},uR:{value:GY},uSel:{value:-1},uSelP:{value:V()},uMode:{value:1},uIdle:{value:calm?0:1},uNear:{value:new THREE.Vector4(0,-999,0,0)},uPx:{value:700},uSh:{value:sh},uShC:{value:shC}};
  U.uR.value=R;
  const mat=(vs,fs,u,o)=>keep(new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{...U,...u},extensions:{derivatives:true},...o}));
  const add={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation};
  const place=(g,m,order=0)=>{const q=new THREE.Mesh(keep(g),m);q.frustumCulled=false;q.renderOrder=order;scene.add(q);return q};
  const inst=(a,n,norm)=>new THREE.InstancedBufferAttribute(a,n,norm);

  // ---- sky, city, building
  const sky=place(new THREE.SphereGeometry(2600,48,24),mat(`varying vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,SKY_F,{},{side:THREE.BackSide,depthWrite:false,depthTest:false}),-10);
  {const g=new THREE.PlaneGeometry(5200,5200,1,1);g.rotateX(-Math.PI/2);g.translate(0,-.15,0);place(g,mat(`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,LAND_F,{uOut:{value:new THREE.Vector2(B.hx+B.hz,B.r0+out+4)}}),-9)}
  {const n=620,q=rng(3),bx=new Float32Array(n*4),bs=new Float32Array(n*3),g=new THREE.InstancedBufferGeometry(),b=keep(new THREE.BoxGeometry(1,1,1));let i=0;
    while(i<n){const a=q()*6.2832,dist=OX+130+q()**1.3*1500,x=Math.round(Math.sin(a)*dist/96)*96+(q()-.5)*46,z=Math.round(-Math.cos(a)*dist/72)*72+(q()-.5)*26;if(Math.hypot(x,z)<OX+120)continue;
      const down=Math.exp(-(((x+260)/330)**2+((z+760)/300)**2)),tall=12+q()*24+down*(40+q()**2*190);bx.set([x,0,z,q()],i*4);bs.set([16+q()*20,tall,15+q()*17],i*3);i++}
    g.index=b.index;g.attributes.position=b.attributes.position;g.attributes.normal=b.attributes.normal;g.setAttribute('aBx',inst(bx,4));g.setAttribute('aBs',inst(bs,3));g.instanceCount=n;place(g,mat(TOWN_V,TOWN_F),-8)}
  const tw=Math.min(8.4,B.Z*.18),boardC=canvas(4096,64),boardT=keep(new THREE.CanvasTexture(boardC));boardT.wrapS=THREE.RepeatWrapping;boardT.anisotropy=8;
  const place2=new THREE.Vector4(B.hx,B.hz,B.r0-1.5-tw,tw);
  place(hull(B,tw),mat(HULL_V,HULL_F,{uK:{value:B.K},uPm:{value:Pm},uScroll:{value:0},uEmpty:{value:0},uReps:{value:Math.max(1,Math.round(Pm/84))},uPitch:{value:place2},uBoard:{value:boardT},uTint:{value:V()}},{side:THREE.DoubleSide}));
  const drawBoard=()=>{const x=boardC.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,4096,64);x.font=SANS(50);x.textBaseline='middle';x.textAlign='center';
    const l=[`${say(N)} people`,`${UNIT<1?`${say(1/UNIT)} people are`:'One person is'} ${UNIT<=1?'1 token':UNIT===1e6?'1 million tokens':unitT}`,`${T.tok(P.tokens)} tokens`,T.many(P.sessions.length,'session'),span,price];l.forEach((s,i)=>{x.fillStyle=['#ffffff','#ffd24a','#ffffff','#8fe0ff','#ffffff','#ffd24a'][i];x.fillText(s,(i+.5)*4096/l.length,34,640)});boardT.needsUpdate=true};drawBoard();

  // ---- masts with floodlights, giant screens, flags
  const pr=props(),steel=[.40,.46,.50],glowAt=[],glowC=[],masts=[],oo=[];
  for(let i=0;i<8;i++){const u=(i+.5)/8*Pm+(i%4===0?-1:i%4===3?1:0)*Pm*.012,[x,z,nx,nz]=B.at(u,out-1),lean=B.D*.10,X=x-nx*lean,Z=z-nz*lean,tx=-nz,tz=nx,s=.72+B.f*.6,y=mastY;
    for(const q of [-1,1]){pr.bar([x+tx*q*2.6+nx*5,0,z+tz*q*2.6+nz*5],[X+tx*q*1.6,y,Z+tz*q*1.6],.42*s,steel);for(let j=0;j<9;j++){const a=j/9,b=(j+1)/9,L=(a,q)=>[T.mix(x+tx*q*2.6+nx*5,X+tx*q*1.6,a),y*a,T.mix(z+tz*q*2.6+nz*5,Z+tz*q*1.6,a)];if(q>0)pr.bar(L(a,-1),L(b,1),.14*s,steel);else pr.bar(L(a,1),L(b,-1),.14*s,steel)}}
    // the lamp bank tips down towards the pitch
    const W=7*s,Hh=4.6*s,dn=.55,f=V(-nx,-dn,-nz).normalize(),up=V(-nx*dn,1,-nz*dn).normalize(),c=V(X,y+Hh*.5,Z),P4=(a,b,o)=>c.clone().add(V(tx,0,tz).multiplyScalar(a*W)).addScaledVector(up,b*Hh).addScaledVector(f,o).toArray();
    pr.face(P4(-1,-1,.5),P4(1,-1,.5),P4(1,1,.5),P4(-1,1,.5),f.toArray(),[.02,.02,.02],9);pr.face(P4(-1.05,-1.08,.3),P4(1.05,-1.08,.3),P4(1.05,1.08,.3),P4(-1.05,1.08,.3),f.clone().negate().toArray(),[.10,.12,.13]);
    masts.push(c);glowAt.push(c.x+f.x*1.5,c.y+f.y*1.5,c.z+f.z*1.5,46*s);glowC.push(1,.96,.86,.9)}
  U.uMast.value=[0,2,4,6].map(i=>new THREE.Vector4(masts[i].x,masts[i].y+6,masts[i].z,1));
  const scrC=canvas(1024,512),scrT=keep(new THREE.CanvasTexture(scrC));scrT.anisotropy=8;const scrM=mat(UV_V,SCREEN_F,{map:{value:scrT},uDots:{value:new THREE.Vector2(256,128)}}),sw=22+22*B.f,shh=sw/2;
  for(const u of [Pm*.137,Pm*.637]){const [x,z,nx,nz]=B.at(u,B.D+1.2),y=B.H+3+shh/2,g=new THREE.PlaneGeometry(sw,shh),q=place(g,scrM);q.position.set(x,y,z);q.lookAt(0,B.H*.45,0);q.updateMatrixWorld();
    const L=(a,b,c)=>V(a,b,c).applyMatrix4(q.matrixWorld).toArray(),a=sw/2+.7,b=shh/2+.7,nn=V(0,0,1).transformDirection(q.matrixWorld);pr.face(L(-a,-b,-.2),L(a,-b,-.2),L(a,b,-.2),L(-a,b,-.2),nn.toArray(),[.03,.04,.045]);pr.face(L(a,-b,-1.8),L(-a,-b,-1.8),L(-a,b,-1.8),L(a,b,-1.8),nn.clone().negate().toArray(),[.12,.14,.15]);
    for(const e of [[-a,-b,a,-b],[a,-b,a,b],[a,b,-a,b],[-a,b,-a,-b]]){pr.bar(L(e[0],e[1],-1),L(e[2],e[3],-1),.75,[.16,.19,.21])}for(const e of [-.7,-.25,.25,.7]){pr.bar(L(e*a,-b,-1.4),[x+nx*1.5-nz*e*a,B.H+1,z+nz*1.5+nx*e*a],.35,steel);pr.bar(L(e*a,b*.4,-1.6),[x+nx*7-nz*e*a,B.H-3,z+nz*7+nx*e*a],.22,steel)}}
  const cut={uCut:{value:0},uAx:{value:new THREE.Vector2(OX,OZ)}};
  place(pr.mesh(),mat(PROP_V,PROP_F,{...cut,uBlimp:{value:0},map:{value:null},uM:{value:new THREE.Matrix4()}},{side:THREE.DoubleSide}));
  {const n=Math.round(Pm/11),at=new Float32Array(n*4),co=new Float32Array(n*3),g=new THREE.InstancedBufferGeometry(),b=keep(new THREE.PlaneGeometry(1,1,8,1)),pole=props();
    for(let i=0;i<n;i++){const u=(i+.5)/n*Pm,[x,z]=B.at(u,B.D+1.8);at.set([x,B.H+1.5,z,(i*.37)%1],i*4);const k=INKS[i%8];co.set(k.map(c=>c/255),i*3);pole.bar([x,B.H+1.4,z],[x,B.H+10,z],.09,[.6,.63,.64])}
    g.index=b.index;g.attributes.position=b.attributes.position;g.setAttribute('aAt',inst(at,4));g.setAttribute('aGc',inst(co,3));g.instanceCount=n;place(g,mat(FLAG_V,FLAG_F,{},{side:THREE.DoubleSide}));place(pole.mesh(),mat(PROP_V,PROP_F,{uBlimp:{value:0},map:{value:null}},{side:THREE.DoubleSide}))}

  // ---- the crowd, far: one mesh for each stretch of stand
  const farG=(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0,-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setAttribute('aK',new THREE.Float32BufferAttribute([0,0,0,0,1,1,1,1],1));g.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);return keep(g)})(),farM=mat(FAR_V,FAR_F,{},{side:THREE.DoubleSide}),farParts=[],per=Math.max(2,Math.round(B.K/22));
  for(let k=0;k<B.K;k+=per){const a=B.cell[k][0],e=Math.min(B.K,k+per),b=B.cell[e-1][R],g=new THREE.InstancedBufferGeometry();g.index=farG.index;g.attributes.position=farG.attributes.position;g.attributes.aK=farG.attributes.aK;
    const at={aP:[B.aP,4],aU:[B.aU,4],aS:[aS,4,true],aA:[aA,4,true],aB:[aB,4,true],aT:[aT,1]};for(const q in at)g.setAttribute(q,inst(at[q][0].subarray(a*at[q][1],b*at[q][1]),at[q][1],at[q][2]));g.instanceCount=b-a;
    const m=place(g,farM),p=B.at((k+e)/2*B.sw,B.D/2),far=B.at(k*B.sw,B.D);g.boundingSphere=new THREE.Sphere(V(p[0],B.H/2,p[1]),Math.hypot(far[0]-p[0],far[1]-p[1],B.H/2)+4);m.frustumCulled=true;farParts.push(g)}
  const dirty=seats=>{for(const g of farParts)for(const q of seats?['aA','aB','aT','aS']:['aA','aB','aT'])g.attributes[q].needsUpdate=true;nearAt.set(0,-999,0)};
  // ---- the crowd, near: two small sets of modelled people, refilled as the camera moves
  const nearAt=V(0,-999,0),nearSet=(fine,cap)=>{const g=figure(fine),a={aP:new Float32Array(cap*4),aU:new Float32Array(cap*4),aS:new Uint8Array(cap*4),aA:new Uint8Array(cap*4),aB:new Uint8Array(cap*4),aT:new Float32Array(cap)};for(const q in a)g.setAttribute(q,inst(a[q],q==='aT'?1:4,a[q] instanceof Uint8Array).setUsage(THREE.DynamicDrawUsage));g.instanceCount=0;const m=place(g,nearM);return {g,a,cap,n:0,m}},
    nearM=mat(NEAR_V,NEAR_F,{},{side:THREE.DoubleSide}),mid=nearSet(0,6500),fine=nearSet(2,420),src={aP:B.aP,aU:B.aU,aS,aA,aB};
  const cellAt=[];for(let k=0;k<B.K;k++){cellAt.push([]);for(let i=0;i<R;i+=8){const p=B.at((k+.5)*B.sw,B.rowD[Math.min(R-1,i+4)]);cellAt[k].push(V(p[0],B.rowY[Math.min(R-1,i+4)],p[1]))}}
  const gather=()=>{const reach=(small?20:26)*(.55+.45*T.q),c=cam.position;if(nearAt.distanceToSquared(c)<1.2)return;nearAt.copy(c);U.uNear.value.set(c.x,c.y,c.z,reach);mid.n=fine.n=0;const p=B.aP,r2=reach*reach,f2=small?49:72;
    for(let k=0;k<B.K;k++)for(let q=0;q<cellAt[k].length;q++)if(cellAt[k][q].distanceToSquared(c)<(reach+13)**2){const a=B.cell[k][q*8],b=B.cell[k][Math.min(R,q*8+8)];
      for(let i=a;i<b;i++){const dx=p[i*4]-c.x,dy=p[i*4+1]-c.y,dz=p[i*4+2]-c.z,d=dx*dx+dy*dy+dz*dz;if(d>r2)continue;const s=d<f2&&fine.n<fine.cap?fine:mid;if(s.n>=s.cap)continue;const n=s.n++;for(const q in src){const S=src[q],D=s.a[q];D[n*4]=S[i*4];D[n*4+1]=S[i*4+1];D[n*4+2]=S[i*4+2];D[n*4+3]=S[i*4+3]}s.a.aT[n]=aT[i]}}
    for(const s of [mid,fine]){s.g.instanceCount=s.n;s.m.visible=s.n>0;for(const q in s.a){const t=s.g.attributes[q];t.updateRange.count=s.n*t.itemSize;t.needsUpdate=true}}};

  // ---- performers with umbrellas, who write on the pitch
  const gx=B.hx+(B.r0-1.5-tw)*.80,gz=B.hz+(B.r0-1.5-tw)*.72,M=Math.round(150+290*B.f),gap=Math.sqrt(gx*gz)/19,pg=figure(0,gap*.56),pgF=figure(1,gap*.56),pP=new Float32Array(M*4),pU=new Float32Array(M*4),pS=new Uint8Array(M*4).fill(255),pA=new Uint8Array(M*4),pB=new Uint8Array(M*4),pT=new Float32Array(M),perf=[];
  for(const [q,a,n,f] of [['aP',pP,4],['aU',pU,4],['aS',pS,4,true],['aA',pA,4,true],['aB',pB,4,true],['aT',pT,1]]){const t=inst(a,n,f).setUsage(THREE.DynamicDrawUsage);pg.setAttribute(q,t);pgF.setAttribute(q,t)}pg.instanceCount=pgF.instanceCount=M;
  const perfM=mat(NEAR_V,NEAR_F,{uMode:{value:1}},{side:THREE.DoubleSide,defines:{PERF:1}});const perfN=place(pgF,perfM),perfL=place(pg,perfM);
  {const q=rng(5);for(let i=0;i<M;i++){const a=i/M*6.2832;perf.push({x:Math.cos(a)*gx*.9,z:Math.sin(a)*gz*.9,ax:0,az:0,bx:0,bz:0,t0:0,dur:0,face:0,v:0});pU[i*4+2]=q();pU[i*4+3]=-5-i;const c=INKS[[7,1][i%2]];pA.set([...c,0],i*4);pB.set([...c,0],i*4)}}
  const glyphC=canvas(220,100),glyphs=text=>{const x=glyphC.getContext('2d',{willReadFrequently:true});let best=[];
    for(let g=gap;g<gap*2.2;g*=1.06){const W=Math.floor(2*gx/g),H=Math.floor(2*gz/g);x.clearRect(0,0,220,100);x.fillStyle='#000';const cap=Math.min(H*.86,(small?1:1)*H*.86);letter(x,text,W/2,H/2+cap/2,cap,W*.96,{wide:.9});const d=x.getImageData(0,0,W,H).data,l=[];for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(d[(j*W+i)*4+3]>120)l.push([(i+.5-W/2)*g,(j+.5-H/2)*g]);if(l.length&&l.length<=M){best=l;break}best=l}return best.slice(0,M)};
  let formT=-99,formed='';
  const form=what=>{if(formed===what||time-formT<1.2&&time>1)return;formed=what;formT=time;let l=[];const turn=cam.position.z<0?-1:1;
    if(what[0]==='*'){const k=+what[1];for(let i=0;i<M;i++){if(k===1){const a=i*2.39996,q=Math.sqrt((i+.5)/M);l.push([Math.cos(a)*q*gx*.86,Math.sin(a)*q*gz*.92])}else{const ring=i%5,a=(i/5|0)/Math.ceil(M/5)*6.2832+ring*.1,q=.28+ring*.17;l.push([Math.cos(a)*q*gx,Math.sin(a)*q*gz])}}}
    else{l=glyphs(what).map(p=>[p[0]*turn,p[1]*turn]);for(let i=0,n=M-l.length;l.length<M;i++){const a=(i+.5)/n*6.2832,c=Math.cos(a),s=Math.sin(a),e=1/Math.max(Math.abs(c)/(gx*1.06),Math.abs(s)/(gz*1.14));l.push([c*e,s*e])}}
    // pair people and places column by column, so nobody has to cross the whole pitch
    const cols=Math.max(4,Math.round(Math.sqrt(M))),n=Math.ceil(M/cols),sort=(a,x,z)=>{a.sort((p,q)=>x(p)-x(q));for(let c=0;c<a.length;c+=n){const s=a.slice(c,c+n).sort((p,q)=>z(p)-z(q));s.forEach((v,i)=>a[c+i]=v)}return a};
    const A=sort(perf.slice(),p=>p.x,p=>p.z),Q=sort(l,p=>p[0],p=>p[1]);A.forEach((p,i)=>{p.ax=p.x;p.az=p.z;p.bx=Q[i][0];p.bz=Q[i][1];const d=Math.hypot(p.bx-p.ax,p.bz-p.az);p.t0=time+(i%7)*.05;p.dur=Math.max(.5,Math.min(2.6,d/7))})};
  const march=dt=>{const low=cam.position.y<16;perfN.visible=low;perfL.visible=!low;perf.forEach((p,i)=>{const k=clamp((time-p.t0)/p.dur),e=k*k*(3-2*k);let x=T.mix(p.ax,p.bx,e),z=T.mix(p.az,p.bz,e);const dx=x-p.x,dz=z-p.z,v=Math.hypot(dx,dz)/Math.max(dt,.001);p.v+=(Math.min(1,v*.25)-p.v)*Math.min(1,dt*9);if(v>.4){let a=Math.atan2(dx,dz)-p.face;a=Math.atan2(Math.sin(a),Math.cos(a));p.face+=a*Math.min(1,dt*9)}
      p.x=x;p.z=z;pP[i*4]=x;pP[i*4+1]=.02+(calm?0:Math.abs(Math.sin(time*2.4+(x+z)*.12))*.13);pP[i*4+2]=z;pP[i*4+3]=p.face+Math.sin(time*1.2+i)*.05;pU[i*4]=p.v;pT[i]=time*1.35+i*.21});pg.attributes.aP.needsUpdate=pg.attributes.aU.needsUpdate=pg.attributes.aT.needsUpdate=true};

  // ---- blimp
  const blimp=new THREE.Group();scene.add(blimp);{const c=canvas(1024,256),x=c.getContext('2d'),t=keep(new THREE.CanvasTexture(c));t.anisotropy=8;x.fillStyle='#e9e4d6';x.fillRect(0,0,1024,256);x.fillStyle='#d8452f';x.fillRect(0,150,1024,106);x.fillStyle='#143c4c';for(const q of [.25,.75])letter(x,T.tok(P.tokens),1024*q,140,42,300);x.fillStyle='#fff';for(const q of [.25,.75])letter(x,'tokens',1024*q,190,24,220);
    const L=16+10*B.f,g=new THREE.SphereGeometry(1,40,24);g.rotateX(0);g.scale(L,L*.29,L*.29);const n=g.attributes.position.count;g.setAttribute('aC',new THREE.Float32BufferAttribute(new Float32Array(n*3).fill(1),3));g.setAttribute('aG',new THREE.Float32BufferAttribute(new Float32Array(n),1));
    const m=new THREE.Mesh(keep(g),mat(PROP_V,PROP_F,{uBlimp:{value:1},map:{value:t}},{side:THREE.DoubleSide}));blimp.add(m);const q=props(),y=-L*.29;q.bar([-L*.2,y-.8,0],[L*.2,y-.8,0],1.3,[.75,.72,.66]);q.bar([-L*.14,y-.6,1.05],[L*.14,y-.6,1.05],.5,[1,.8,.45],1.1);q.bar([-L*.14,y-.6,-1.05],[L*.14,y-.6,-1.05],.5,[1,.8,.45],1.1);
    for(const a of [0,1.5708,3.1416,4.7124]){const s=Math.sin(a),k=Math.cos(a),e=L*.36;q.face([-L*.70,s*L*.12,k*L*.12],[-L*1.04,s*L*.06,k*L*.06],[-L*1.12,s*e,k*e],[-L*.86,s*e,k*e],[0,k,-s],[.82,.24,.16])}blimp.add(new THREE.Mesh(keep(q.mesh()),mat(PROP_V,PROP_F,{uBlimp:{value:0},map:{value:null}},{side:THREE.DoubleSide})));blimp.children.forEach(o=>o.frustumCulled=false)}

  // ---- light in the air
  {const g=new THREE.InstancedBufferGeometry(),b=keep(new THREE.PlaneGeometry(1,1));g.index=b.index;g.attributes.position=b.attributes.position;g.setAttribute('aAt',inst(new Float32Array(glowAt),4));g.setAttribute('aGc',inst(new Float32Array(glowC),4));g.instanceCount=8;place(g,mat(GLOW_V,GLOW_F,cut,add),20)}
  const nb=14,bF=new Float32Array(nb*4),bT=new Float32Array(nb*4),bC=new Float32Array(nb*3),bg=new THREE.InstancedBufferGeometry(),beams=[];
  {bg.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));bg.setIndex([0,1,2,0,2,3]);for(let i=0;i<nb;i++){const [x,z]=B.at((i+.5)/nb*Pm,B.D+.5);bF.set([x,B.H+2.2,z,.4],i*4);beams.push({p:V(x,B.H+2.2,z),t:V(0,0,0),i})}
    bg.setAttribute('aFrom',inst(bF,4));bg.setAttribute('aTo',inst(bT,4));bg.setAttribute('aBc',inst(bC,3));bg.instanceCount=nb;place(bg,mat(BEAM_V,BEAM_F,{},{...add,side:THREE.DoubleSide}),19)}
  {const n=Math.min(9000,Math.round(N/9)),at=new Float32Array(n*3),q=new Float32Array(n),x=rng(9),g=new THREE.BufferGeometry();for(let i=0;i<n;i++){const s=Math.floor(x()*N);at.set([B.aP[s*4],B.aP[s*4+1],B.aP[s*4+2]],i*3);q[i]=x()}g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('aAt',new THREE.BufferAttribute(at,3));g.setAttribute('aQ',new THREE.BufferAttribute(q,1));
    const m=new THREE.Points(keep(g),mat(SPARK_V,SPARK_F,{uPhone:{value:0},uPop:{value:0}},add));m.frustumCulled=false;m.renderOrder=18;scene.add(m);var sparkU=m.material.uniforms}
  {const d=[],id=[],x=rng(12);for(let s=0;s<10;s++)for(let i=0;i<130;i++){const y=x()*2-1,a=x()*6.2832,q=Math.sqrt(1-y*y),v=[q*Math.cos(a),y,q*Math.sin(a)],k=x();for(let t=0;t<5;t++){d.push(...v);id.push(s,k,t)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(d,3));g.setAttribute('aDir',new THREE.Float32BufferAttribute(d,3));g.setAttribute('aI',new THREE.Float32BufferAttribute(id,3));const m=new THREE.Points(keep(g),mat(FIRE_V,`varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC*(exp(-d*d*5.)),1.);}`,{},add));m.frustumCulled=false;m.renderOrder=17;scene.add(m);var fire=m;fire.visible=false}
  {const n=small?1200:2600,at=new Float32Array(n*4),co=new Float32Array(n*4),x=rng(31),g=new THREE.InstancedBufferGeometry(),b=keep(new THREE.PlaneGeometry(1,1));for(let i=0;i<n;i++){const u=x()*Pm,d=x()*B.D*1.1-B.r0*.8,p=B.at(u,d);at.set([p[0],x()*22,p[1],x()*7],i*4);co.set([...INKS[Math.floor(x()*8)].map(c=>c/255),x()],i*4)}
    g.index=b.index;g.attributes.position=b.attributes.position;g.setAttribute('aAt',inst(at,4));g.setAttribute('aW',inst(co,4));g.instanceCount=n;var fall=place(g,mat(FALL_V,FALL_F,{uT0:{value:-99},uTop:{value:B.H+22}},{side:THREE.DoubleSide}));fall.visible=false}

  // ---- the pictures. Each one says which card every seat holds and when it turns
  const PX=3,pic=canvas(Math.ceil(Pm*PX),R*PX),px=pic.getContext('2d',{willReadFrequently:true}),next=new Uint8Array(N*4),WHITE=[250,248,240],DARK=[14,26,38],NAVY=[13,44,92],NAVY2=[18,56,112],GOLD=[255,196,34];
  const css=(c,a=1)=>`rgba(${c},${a})`,around=(cx,wide,f)=>{for(const o of [-Pm,0,Pm])if(cx+o+wide/2>0&&cx+o-wide/2<Pm)f(cx+o)};
  const write=(text,cx,row,rows,max,o)=>around(cx,max,x=>letter(px,text,x*PX,(R-row)*PX,rows*PX,max*PX,o));   // row: where the letters stand
  const nd=P.last-P.from+1,CW=half*(nd<40?.80:.75),slot=CW/nd,foot=Math.round(R*(nd<40?.24:.19)),head=nd<8?Math.round(R*.17):Math.round(R*.035),rowStep=Math.max(1,UNIT*10),perRow=Math.ceil(top.t/(R-foot-1-head)/rowStep)*rowStep,rowsOf=t=>Math.max(1,Math.round(t/perRow)),mid0=-half*.10,dayX=(d,c)=>c+mid0-CW/2+(d-P.from)*slot;
  const dayAt=u=>{for(const c of [0,half,Pm]){const k=(u-(c+mid0-CW/2))/slot;if(k>=0&&k<nd)return P.from+Math.floor(k)}return null},days=new Map(P.days.map(d=>[d.k,d]));
  const inkOf=s=>C.blocks.find(b=>b.s.k===s).ink,inkBy=new Map(C.blocks.map(b=>[b.s.k,b.ink]));
  const sweep=calm?.01:nd>40?8.5:nd>8?7:5.5;
  const fill=c=>{px.fillStyle=css(c);px.fillRect(0,0,pic.width,pic.height)},strip=(a,b,c)=>{px.fillStyle=css(c);px.fillRect(0,(R-b)*PX,pic.width,(b-a)*PX)};
  const poster=(bg,bg2,ink,line,big,side)=>{fill(bg);px.fillStyle=css(bg2);const n=Math.round(Pm/11);for(let i=0;i<n;i+=1){const x=i*pic.width/n,q=pic.width/n;px.beginPath();px.moveTo(x,0);px.lineTo(x+q*.5,0);px.lineTo(x+q*.5-R*PX*.35,R*PX);px.lineTo(x-R*PX*.35,R*PX);px.fill()}
    const e=Math.max(2,Math.round(R*.04));strip(0,e,line);strip(R-e,R,line);px.fillStyle=css(ink);const hh=R*.74;for(const c of [0,half]){write(big,c,(R-hh)/2,hh,Pm*(small?.150:.265),small?{font:SLIM,wide:1.2}:{wide:1.02});write(side,c+Pm/4,R*.34,R*.33,Pm*.17)}};
  const cyc=k=>INKS[((k%7)+7)%7];
  const PICS={
    total:{paint(){poster([196,26,44],[214,38,52],WHITE,GOLD,T.tok(P.tokens),'tokens')},delay:(u,row,q)=>Math.min(...[0,half,Pm].map(c=>Math.abs(u-c)))/Pm*7.5+row/R*.35+q*.35},
    days:{paint(){fill(NAVY);px.fillStyle=css(NAVY2);const lab=[];
        for(let d=P.from;d<=P.last;d++){const o=T.date(d,{day:'numeric'}),m=T.date(d,{month:'short',day:undefined});if(nd<8)lab.push([d+.5,T.date(d,{weekday:'short',month:undefined,day:undefined})]);else if(nd<40){if(d===P.from||T.dow(d)===0)lab.push([d+.5,T.date(d)])}else if(T.date(d,{month:undefined})==='1'||d===P.from){let e=d;while(e<P.last&&T.date(e+1,{month:undefined})!=='1')e++;lab.push([(d+e+1)/2,m,d,e])}}
        if(nd<40)for(let d=P.from;d<=P.last;d+=2)around(0,CW*4,()=>{});
        for(const c of [0,half]){lab.forEach((l,i)=>{if(l[2]!==undefined&&i%2)around((dayX(l[2],c)+dayX(l[3]+1,c))/2,(l[3]-l[2]+1)*slot,x=>{const q=(l[3]-l[2]+1)*slot;px.fillStyle=css(NAVY2);px.fillRect((x-q/2)*PX,0,q*PX,pic.height)})});
          px.fillStyle=css(WHITE);around(c+mid0,CW,x=>px.fillRect((x-CW/2)*PX,(R-foot-1)*PX,CW*PX,PX));
          const every=nd<40?1:Math.ceil(lab.length/7);
          for(const [i,l] of lab.entries())if(i%every===0&&(every===1||l[3]-l[2]>13))write(l[1],dayX(l[0],c),R*.04,foot-R*.075,nd<8?slot*.7:nd<40?slot*5.4:every>1?30*slot*every*.8:(l[3]-l[2]+1)*slot*.92,nd<40?{font:SANS,wide:1.15}:{wide:.86});
          for(const d of P.days){let y=foot+1,left=rowsOf(d.t);const l=T.sessionItems?d.rows.slice().sort((a,b)=>P.rank.get(a.s)-P.rank.get(b.s)):0;let sum=0,done=0;
            for(const r of l){sum+=r.t;const e=Math.round(sum/d.t*left),k=e-done;done=e;if(!k)continue;px.fillStyle=css(inkBy.get(r.s));around(dayX(d.k+.5,c),slot,x=>{const g=nd<40?.09:.12,l=Math.ceil((x-slot*(.5-g))*PX);px.fillRect(l,(R-y-k)*PX,Math.max(slot<1?4:0,Math.floor((x+slot*(.5-g))*PX)-l),k*PX)});y+=k}}
          px.fillStyle=css(WHITE);if(nd<8)for(const d of P.days)write(T.tok(d.t),dayX(d.k+.5,c),foot+2+rowsOf(d.t)+R*.02,R*.10,slot*.78,{wide:.9});
          for(const [a,y,k,q] of [[T.tok(top.t),R*.60,R*.22,GOLD],[T.date(top.k),R*.40,R*.13,WHITE]]){px.fillStyle=css(q);write(a,c+mid0+half/2,y,k,(half-CW)*.80,{wide:.95})}}},
      delay:(u,row,q)=>{let k=((u-mid0+CW/2)%half+half)%half/CW;return Math.min(1.02,k)*sweep+q*.22+row/R*.25}},
    sessions:{paint(){px.clearRect(0,0,pic.width,pic.height);
        for(const b of C.blocks){const W=(b.to-b.from)/N*Pm,c=(u0+(b.from+b.to)/2/N*Pm)%Pm,dark=(b.ink[0]*.3+b.ink[1]*.59+b.ink[2]*.11)>150;if(W<R*.16)continue;px.fillStyle=css(dark?DARK:WHITE);
          for(const at of W>half?[0]:[c]){const M=Math.min(W,half);write(pct((b.to-b.from)/N),at,R*.17,Math.min(R*.38,M*.5),M*.78,{wide:.95});write(T.name(b.s.k),at,R*.70,R*.14,Math.min(M*.9,Pm*.36),{font:SANS,wide:1,min:.62})}}},
      color(i,x){const b=blockOf(i),e=px3(x)>128;return e?null:b.ink},delay:(u,row,q)=>((u-u0+Pm)%Pm)/Pm*3.6+q*.3+row/R*.2},
    // everyone goes home, then the days pass and people come in on the day they stand for
    empty:{down:true,delay:(u,row,q)=>q*1.0+Math.min(u,Pm-u)/half*.5},
    grow:{paint(){px.clearRect(0,0,pic.width,pic.height);
        for(const b of C.blocks){const W=(b.to-b.from)/N*Pm,c=(u0+(b.from+b.to)/2/N*Pm)%Pm,M=Math.min(W,half);if(W<R*.3)continue;px.fillStyle=css(lum(b.ink)>150?DARK:WHITE);for(const at of W>half?[half*.999,0]:[c])for(const k of [.36,.27,.20,.14]){let ok=0;around(at,M*.86,x=>{ok=letter(px,T.name(b.s.k),x*PX,(R*(.70+k*.5))*PX,R*k*PX,M*.86*PX,{font:SANS,min:.62})||ok});if(ok)break}}},color(i,x){return PICS.sessions.color(i,x)},delay:(u,row,q,i)=>arrive(i)+q*.35},
    big:{paint(){poster([12,70,150],[16,84,172],WHITE,[250,248,240],T.date(top.k),T.tok(top.t))},gold:true,delay:(u,row,q)=>Math.abs(row/R-.5)*1.6+q*.5+.4*Math.abs(Math.sin(u/Pm*25.13))},
    rings:{k:0,color(i){const u=Math.min(B.U[i],Pm-B.U[i]),y=B.aU[i*4+1]*.93,d=Math.hypot(u,y-R*.2),k=Math.floor(d/(9+7*B.f)-this.k+100);return cyc(k)},delay:(u,row,q)=>Math.hypot(Math.min(u,Pm-u),row-R*.2)/Pm*4.4+q*.15},
    wave:{down:true,delay:(u,row,q)=>q*1.6}};
  // The filling of the stadium. Half the time goes by the calendar and half by the tokens, so busy days are not over in a blink.
  const growS=calm?0:nd>40?26:nd>8?20:15,opens=new Float64Array(nd+1);{let sum=0;for(let d=0;d<=nd;d++){opens[d]=growS*(.5*d/nd+.5*sum/P.tokens);sum+=days.get(P.from+d)?.t||0}}
  const arrive=i=>{const k=owner[i],q=C.rows[C.row[k]],d=q.d-P.from;return T.mix(opens[d],opens[d+1],(k-q.from+.5)/(q.to-q.from))};
  // how far the filling has come after t seconds: the date, the tokens and people so far, and what each session has
  const soFar=t=>{let d=0;while(d<nd-1&&opens[d+1]<=t)d++;const k=growS?clamp((t-opens[d])/(opens[d+1]-opens[d])):1,end=t>=growS;let n=0,tok=0;for(const b of C.blocks)b.now=0;
    for(const q of C.rows){const e=q.d-P.from,f=end||e<d?1:e===d?k:0;if(f){n+=(q.to-q.from)*f;tok+=q.t*f;C.blocks[q.rank].now+=q.t*f}}return {day:P.from+d,n:Math.round(n),t:tok,end}};
  let data=null,W4=0;const px3=j=>data[j+3];
  let now='',t0=0,flipLen=0;
  // letters are drawn with soft edges, but a card is one solid colour: take the nearest one actually painted
  const PALS={total:[[196,26,44],[214,38,52],WHITE],big:[[12,70,150],[16,84,172],WHITE,[250,248,240]],days:[NAVY,NAVY2,WHITE,GOLD]},snapped=new Map(),solid=new Map([GOLD,...INKS,...SOFT].map(c=>[c[0]<<16|c[1]<<8|c[2],c]));
  const snap=(o,pal)=>{const key=data[o]<<16|data[o+1]<<8|data[o+2];let c=snapped.get(key)||solid.get(key);if(!c){let bd=1e9;for(const q of pal){const d=(q[0]-data[o])**2+(q[1]-data[o+1])**2+(q[2]-data[o+2])**2;if(d<bd){bd=d;c=q}}snapped.set(key,c)}return c};
  const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
  const show=(name,early=0)=>{const p=PICS[name],age=time-t0;if(p.paint){p.paint();data=px.getImageData(0,0,pic.width,pic.height).data}W4=pic.width;let end=0;const pal=PALS[name];snapped.clear();
    let moved=false;for(let i=0;i<N;i++){const j=i*4,done=age-aT[i]>FLIP/2,was=aS[j+3],in0=was===255||(was===0?age>=aT[i]:age<aT[i]),flag=name==='empty'?in0?128:0:name==='grow'?0:in0?255:0;if(flag!==was){aS[j+3]=flag;moved=true}if(!in0)aA[j+3]=aB[j+3]=0;if(done){aA[j]=aB[j];aA[j+1]=aB[j+1];aA[j+2]=aB[j+2];aA[j+3]=aB[j+3]}
      const row=B.aU[j+1],q=B.aU[j+2];
      if(p.down){const b=blockOf(i).ink,w=q<.2;aB[j]=w?250:b[0];aB[j+1]=w?246:b[1];aB[j+2]=w?236:b[2];aB[j+3]=0}else{let c0,c1,c2;const o=p.paint?(Math.min(W4-1,Math.floor(B.U[i]*PX))+Math.floor((R-.5-row)*PX)*W4)*4:0;
        if(p.gold&&rowOf(i).d===top.k){const t=data[o]>190;[c0,c1,c2]=t?DARK:GOLD}
        else if(p.color){const c=p.color(i,o);if(c)[c0,c1,c2]=c;else{const t=lum(blockOf(i).ink)>150?DARK:WHITE;[c0,c1,c2]=t}}else [c0,c1,c2]=snap(o,pal);
        if(!aA[j+3]&&!done||!aA[j+3]){aA[j]=c0;aA[j+1]=c1;aA[j+2]=c2}
        aB[j]=c0;aB[j+1]=c1;aB[j+2]=c2;aB[j+3]=255}
      const d=name==='empty'&&!in0?1e9:calm?q*.4:p.delay(B.U[i],row,q,i);aT[i]=d;if(d>end&&d<1e8)end=d}
    now=name;t0=time-early;U.uT.value=early;flipLen=end+FLIP;dirty(moved);sound?.flips(end);cheer=name==='empty'?.22:Math.max(cheer,.85);
    for(const [k,b] of picB)b.setAttribute('aria-pressed',k===(name==='empty'?'grow':name));tell()};

  // ---- interface
  T.el('div','st-shade',null,el);T.el('div','st-top',null,el);
  const hd=T.el('div','head st-head',null,el);const count=T.el('p','big',say(N),hd),what=T.el('p','st-what',`people, ${each}. They would ${N>107601?'more than fill':`fill ${T.pct(N/107601)} of`} Michigan Stadium.`,hd),whatT=what.textContent;const cap=T.el('p','st-now','',hd);cap.setAttribute('aria-live','polite');
  const tip=T.el('div','tip','',el);tip.hidden=true;
  const tools=T.el('div','tools st-tools',null,el),showB=T.btn('Play show',()=>{T.close();auto=true;act=-1;nextAct();view('auto')},tools),picB=[['total','Total'],['days','Days'],['sessions','Sessions'],['grow','Grow'],['wave','Wave']].map(([k,l])=>[k,T.btn(l,()=>choose(k),tools)]);
  const VIEWS=[['auto','auto'],['blimp','blimp'],['cable','cable'],['seats','seats'],['pitch','pitch']],viewB=T.btn('',()=>{T.close();const i=VIEWS.findIndex(v=>v[0]===viewing);view(VIEWS[(i+1)%VIEWS.length][0])},tools,'st-view');
  const soundB=T.btn('Sound on',()=>{if(sound){sound.close();sound=null}else{try{sound=new Roar()}catch{return}cheer=1}soundB.textContent=sound?'Sound off':'Sound on'},tools);
  let sound=null,cheer=.6,auto=!calm,act=0,actT=0,viewing='auto',sel=-1,dayNow=null;
  const choose=k=>{T.close();auto=false;showB.setAttribute('aria-pressed',false);if(k!=='rings')dayNow=null;start(k);if(viewing==='auto')go(CAMS[k]||'hero');light()};
  const CAMS={days:'chase',sessions:'orbit',grow:'fill',empty:'fill',wave:'cable',rings:'low'},start=k=>{show(k==='grow'&&!calm?'empty':k);if(k==='wave'&&!calm){wave(0,1,15);wave(half,1,15)}};
  const click=matchMedia('(pointer:coarse)').matches?'Tap':'Click';
  // While the stadium fills, the headline counts the people in it and every big session wears a name tag with its tokens so far.
  const tags=C.blocks.slice(0,small?6:12).filter(b=>b.to-b.from>N*.004).map(b=>{const e=T.el('div','st-tag',null,el);e.style.background=css(b.ink);e.style.color=css(lum(b.ink)>150?DARK:WHITE);e.style.visibility='hidden';const n=T.el('b','',T.name(b.s.k),e),t=T.el('span','','',e),[x,z]=B.at(u0+(b.from+b.to)/2/N*Pm,(B.d1+B.d2)/2);return {b,e,t,p:V(x,B.y2+3,z),w:0,on:false,txt:''}});
  let prog=null,progT=0;const tp=V(),growing=()=>now==='grow'||now==='empty';
  const counting=dt=>{progT-=dt;if(progT<=0){progT=.1;const was=!!prog;if(growing()){prog=soFar(now==='grow'?Math.max(0,time-t0-.2):0);
        count.textContent=say(prog.n);if(!prog.end||now==='empty'){const l=C.blocks.reduce((a,b)=>b.now>a.now?b:a);what.textContent=`people by ${T.date(prog.day,nd>330?{month:'long',year:'numeric'}:{month:'long'})}, ${each}.`;cap.textContent=prog.t?`Biggest session so far: ${T.name(l.s.k)}, ${T.tok(l.now)} tokens.`:'Everyone comes in on the day they stand for.';dayNow=prog.day}
        else{what.textContent=whatT;dayNow=null;cap.textContent=`Every session, by the day its people came in. The biggest fills ${pct((C.blocks[0].to-C.blocks[0].from)/N)} of the seats. ${click} anyone to meet them.`}drawScreen()}
      else if(was){prog=null;count.textContent=say(N);what.textContent=whatT}}
    const show=(growing()||now==='sessions')&&sel<0,r=[];
    for(const g of tags){let on=show&&(now==='sessions'?g.b.rank>0:g.b.now>0);if(on){tp.copy(g.p).project(cam);const x=(tp.x+1)*w/2,y=(1-tp.y)*h/2;if(tp.z>1||y<72||y>h-(small?150:120)||x<8||x>w-8)on=false;else{const t=T.tok(now==='sessions'?g.b.s.t:g.b.now);if(t!==g.txt){g.t.textContent=g.txt=t;g.w=0}if(!g.w)g.w=g.e.offsetWidth;const l=clamp(x-g.w/2,8,w-g.w-8),q=[l,y-52,l+g.w,y];
          if(q[1]<headB&&q[0]<headR||!card.hidden&&q[2]>w-410&&q[3]>h*.38||r.some(o=>o[0]<q[2]+4&&o[2]>q[0]-4&&o[1]<q[3]+3&&o[3]>q[1]-3))on=false;else{r.push(q);g.e.style.transform=`translate(${l.toFixed(1)}px,${(y-52).toFixed(1)}px)`}}}
      if(on!==g.on){g.on=on;g.e.style.visibility=on?'visible':'hidden'}}};
  let headB=300,headR=500;
  const tell=()=>{const big=C.blocks[0];if(!growing())cap.textContent=
      now==='days'?`Each bar is a day, colored by session. One row of seats is ${perRow>=1e6?perRow/1e6+' million':say(perRow)} tokens, and no bar is under one row. ${click} a bar to open it.`:
      now==='sessions'?`Everyone holds the color of their session. The biggest one fills ${pct((big.to-big.from)/N)} of the seats. ${click} anyone to meet them.`:
      now==='big'?`${T.date(top.k,{weekday:'long',month:'long'})} was the biggest day. Its ${say(goldN)} people hold up gold.`:
      now==='wave'?`Shirts match sessions. Drag across the crowd to start a wave, or ${click.toLowerCase()} anyone to meet them.`:
      now==='rings'?`${T.tok(P.tokens)} tokens, ${price}, ${T.many(P.sessions.length,'session')}.`:
      `${T.tok(P.tokens)} tokens, ${price}. Drag across the crowd to start a wave.`;drawScreen()};
  let goldN=0;for(const x of C.rows)if(x.d===top.k)goldN+=x.to-x.from;
  let shown='';const drawScreen=()=>{const d=dayNow!==null?days.get(dayNow):null,s=growing()&&prog&&!prog.end?[T.date(prog.day,{weekday:'short'}),T.tok(prog.t),'tokens so far']:dayNow!==null?[T.date(dayNow,{weekday:'short'}),d?T.tok(d.t):'0','tokens that day']:now==='big'?[T.date(top.k,{weekday:'short'}),T.tok(top.t),'the biggest day']:now==='sessions'?[T.many(P.sessions.length,'session'),pct((C.blocks[0].to-C.blocks[0].from)/N),'in the biggest one']:now==='days'?['Busiest day',T.tok(top.t),T.date(top.k,{weekday:'short'})]:now==='wave'?['In the seats',say(N),'people']:[span,T.tok(P.tokens),'tokens'];
    const key=s.join();if(key===shown)return;shown=key;const x=scrC.getContext('2d'),g=x.createLinearGradient(0,0,1024,512);g.addColorStop(0,'#07364a');g.addColorStop(1,'#0c5566');x.fillStyle=g;x.fillRect(0,0,1024,512);x.fillStyle='#ffc422';x.fillRect(0,0,1024,14);x.fillRect(0,498,1024,14);
    x.fillStyle='#ffffff';letter(x,s[0],512,124,56,900,{font:SANS});letter(x,s[1],512,350,176,900,{});x.fillStyle='#ffc422';letter(x,s[2],512,452,50,900,{font:SANS});scrT.needsUpdate=true};

  // ---- waves: a small grid of water-like cells that people feel as an urge to stand up
  const hF=new Float32Array(GX*GY),vF=new Float32Array(GX*GY),cu=Pm/GX,cv=R*.93/GY,pulses=[];
  const splat=(u,row,amp,rad)=>{const ci=u/cu,cj=row/R*GY,ri=Math.ceil(rad*1.6/cu),rj=Math.ceil(rad*1.6/cv);for(let j=Math.max(0,Math.floor(cj-rj));j<=Math.min(GY-1,cj+rj);j++)for(let i=Math.floor(ci-ri);i<=ci+ri;i++){const a=(i-ci)*cu/rad,b=(j-cj)*cv/rad,k=((i%GX)+GX)%GX+j*GX;hF[k]=Math.max(hF[k],amp*Math.exp(-a*a-b*b))}};
  
  let excited=0;const ripple=dt=>{
    if(excited>.002||pulses.length){const c=24,kx=(c/cu)**2,ky=(c/cv)**2,sub=2,q=dt/sub,damp=Math.exp(-q*1.5);
      for(let s=0;s<sub;s++){for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const k=j*GX+i,a=hF[k],l=hF[i?k-1:k+GX-1],r=hF[i<GX-1?k+1:k-GX+1],d=j?hF[k-GX]:a,t=j<GY-1?hF[k+GX]:a;vF[k]=(vF[k]+((l+r-2*a)*kx+(d+t-2*a)*ky)*q)*damp}
        for(let k=0;k<GX*GY;k++)hF[k]=(hF[k]+vF[k]*q)*.9985}
      for(let p=pulses.length;p--;){const x=pulses[p];x.age+=dt;x.u+=x.dir*dt*Pm/14;if(x.age>x.life)pulses.splice(p,1)}
      excited=0;for(let i=0;i<GX;i++){let e=0;for(const x of pulses){let d=Math.abs(((i*cu-x.u)%Pm+Pm)%Pm);d=Math.min(d,Pm-d);const s=8+4*B.f;e=Math.max(e,Math.exp(-d*d/(s*s))*Math.min(1,x.age*2)*clamp((x.life-x.age)*1.2))}
        for(let j=0;j<GY;j++){const k=j*GX+i,v=Math.max(0,hF[k])*1.5+e;if(v>excited)excited=v;crowdD[k*4]=v>=1?255:v*255}}
      crowdT.needsUpdate=true}};
  const wave=(u,dir=1,life=14)=>{if(pulses.length>7)pulses.shift();pulses.push({u,dir,life,age:0});excited=1};

  // ---- cameras. Every shot returns a place, a point to look at and a field of view; moving between them is one eased flight
  const fit=(wide,dist)=>{const a=w/h;return clamp(2*Math.atan(wide/2/dist/a)*57.3,30,small?70:58)},spot=(u,d,up)=>{const p=B.at(u,d);return V(p[0],B.ground(d)+up,p[1])};
  const HZ=B.Z+B.D,look={yaw:0,pitch:0,zoom:1},free={az:0,el:.5,dist:300},aim={az:0,el:.5,dist:300};
  const SHOTS={
    hero:t=>{const a=calm?0:Math.sin(t*.11)*.5,z=B.Z+B.D*.86,p=V(a*B.hx*.8,B.H+B.D*.20,z),q=V(a*B.hx*.12,B.H*(small?.62:.70),-B.Z-B.D*.4);return {p,q,f:fit((B.X+B.D*.52)*2*(small?.72:1),z+B.Z+B.D*.45)}},
    chase:t=>{const k=clamp((time-t0)/sweep),e=sm(.86,1.12,(time-t0)/sweep),u=(k-.5)*CW,far=spot(u+mid0,B.D*.45,0),fx=small?spot(dayX(top.k,0),B.D*.45,0).x*.9:0,z=T.mix(B.Z*.55,B.Z+B.D*.80,e),p=V(T.mix(far.x*.45+B.hx*.25,fx*.8,e),T.mix(B.H*.62,B.H+B.D*.17,e),z),q=V(T.mix(far.x,fx,e),T.mix(B.H*.42,B.H*.66,e),T.mix(far.z,-B.Z-B.D*.4,e));return {p,q,f:T.mix(small?58:46,fit((B.X+B.D*.52)*2*(small?.72:1),B.Z*2+B.D*1.25),e)}},
    orbit:t=>{const a=.35+(calm?0:t*.045),d=(OX+OZ)*.5;return {p:V(Math.sin(a)*OX*.98,B.H+B.D*1.35+8,Math.cos(a)*OZ*1.0),q:V(Math.sin(a)*-B.X*.10,B.H*.1,Math.cos(a)*-B.Z*.25),f:fit(OX*(small?1.1:1.9),d*1.35)}},
    // the whole bowl from high up, a little to the right of the headline; a phone looks along it instead of across
    fill:t=>{const a=small?1.42:.16+(calm?0:t*.016),s=Math.sin(a),c=Math.cos(a),up=B.H+B.D*(small?2.1:1.75),k=small?1.5:1.42,p=V(s*OX*k,up,c*OZ*k),o=small?0:OX*.20*clamp((w/h-1)*1.6);return {p,q:V(-c*o-s*OX*.10,0,s*o-c*OZ*(small?.0:.20)),f:small?fit(OZ*1.75,Math.hypot(OX*k,up)):clamp(Math.max(fit(OX*2.35,Math.hypot(OZ*k,up)),2*Math.atan(OZ*1.02/Math.hypot(OZ*k,up))*57.3),30,62)}},
    cable:t=>{const s=calm?0:t*17,u=Pm*.62-s,a=spot(u,B.D*(.30+.10*Math.sin(t*.21)),7.5+2*Math.sin(t*.33)),b=spot(u-Pm*.2,B.D*.42,5);return {p:a,q:b,f:small?66:56}},
    low:t=>{const u=Pm*.5+B.hx*.5-(calm?0:t*.9),i=Math.round(B.R1*.60),p=spot(u,B.rowD[i],2.35),a=.50;return {p,q:V(p.x+Math.sin(a)*50,p.y+(small?4:-1.2),p.z-Math.cos(a)*50),f:small?70:62}},
    seats:t=>{const i=Math.round(B.R1*.62),p=B.at(Pm*.5+B.hx*.45,B.rowD[i]),a=.58;return {p:V(p[0],B.rowY[i]+1.52,p[1]-.1),q:V(p[0]+Math.sin(a)*50,B.rowY[i]-5.5,p[1]-Math.cos(a)*50),f:small?70:60,turn:true}},
    pitch:t=>{const a=calm?0:Math.sin(t*.12)*.35;return {p:V(-B.hx*.42,1.8,B.Z-1.6-tw*1.25),q:V(Math.sin(a+.22)*B.X*1.2,B.H*.52,-B.Z-B.D*.4),f:small?68:58,turn:true}},
    free:()=>{const c=Math.cos(free.el),p=V(Math.sin(free.az)*c*free.dist,Math.sin(free.el)*free.dist+B.H*.2,Math.cos(free.az)*c*free.dist);const d=B.find(p.x,p.z)[1];p.y=Math.max(p.y,d>B.D?T.mix(B.H+12,6,sm(B.D+30,B.D+120,d)):T.mix(B.ground(d)+4,B.H+12,sm(B.D-14,B.D,d)));return {p,q:V(0,B.H*.25,0),f:small?60:44}},
    sel:()=>{const j=sel*4,f=V(Math.sin(B.aP[j+3]),0,Math.cos(B.aP[j+3])),p=V(B.aP[j],B.aP[j+1],B.aP[j+2]);return {p:p.clone().addScaledVector(f,small?3.4:2.7).add(V(f.z*.5,1.85,-f.x*.5)),q:p.clone().add(V(0,1.30,0)),f:small?46:40}}};
  let shot='hero',shotT=0,flyT=9,flyLen=1;const from={way:0,p:V(),q:new THREE.Quaternion(),f:40},m4=new THREE.Matrix4(),qq=new THREE.Quaternion(),UP=V(0,1,0),eul=new THREE.Euler(0,0,0,'YXZ');
  const go=(s,secs)=>{from.p.copy(cam.position);from.q.copy(cam.quaternion);from.f=cam.fov;from.way=0;flyT=0;{const t=SHOTS[s](0);m4.lookAt(t.p,t.q,UP);qq.setFromRotationMatrix(m4);flyLen=calm?.01:secs??clamp(Math.max(cam.position.distanceTo(t.p)/60+1.2,cam.quaternion.angleTo(qq)*1.6),1.4,4.4)}   // long turns take longer, so nobody gets dizzy
    shot=s;shotT=0;el.classList.toggle('st-busy',s!=='hero');if(s!=='free'){look.yaw=look.pitch=0;look.zoom=1}};
  const view=v=>{viewing=v;viewB.textContent=`View: ${v}`;showB.setAttribute('aria-pressed',auto);if(v!=='free')go(v==='auto'?(CAMS[now]||'hero'):v==='blimp'?'orbit':v)};
  const setFree=()=>{const p=cam.position;free.dist=clamp(Math.hypot(p.x,p.y-B.H*.2,p.z),B.Z*.8,OX*3);free.el=Math.asin(clamp((p.y-B.H*.2)/free.dist,.03,.97));free.az=Math.atan2(p.x,p.z);Object.assign(aim,free);view('free');go('free',.9)};
  // Turns from one view to the next. The way round is chosen once: a target that drifts past the half turn must not flip it.
  const turnTo=e=>{const a=from.q;let c=a.dot(qq);if(!from.way)from.way=c<0?-1:1;c=clamp(c*from.way,-1,1);const g=Math.acos(c),s=Math.sin(g);let A=1-e,Q=e;if(s>1e-3){A=Math.sin((1-e)*g)/s;Q=Math.sin(e*g)/s}Q*=from.way;cam.quaternion.set(a.x*A+qq.x*Q,a.y*A+qq.y*Q,a.z*A+qq.z*Q,a.w*A+qq.w*Q).normalize()};
  let off=0,offY=0;
  const camera=dt=>{shotT+=dt;flyT+=dt;{const g=1-Math.exp(-dt*13);for(const k in aim)free[k]+=(aim[k]-free[k])*g}const s=SHOTS[shot](shotT),k=clamp(flyT/flyLen),e=k*k*k*(k*(k*6-15)+10);m4.lookAt(s.p,s.q,UP);qq.setFromRotationMatrix(m4);
    if(look.yaw||look.pitch){eul.setFromQuaternion(qq);eul.y+=look.yaw;eul.x=clamp(eul.x+look.pitch,-1.35,1.35);qq.setFromEuler(eul);if(!s.turn&&!dragging){look.yaw*=Math.exp(-dt*1.2);look.pitch*=Math.exp(-dt*1.2)}}
    const f=clamp(s.f*look.zoom,14,78);if(e<1){cam.position.lerpVectors(from.p,s.p,e);turnTo(e);cam.fov=T.mix(from.f,f,e);const d=B.find(cam.position.x,cam.position.z)[1];if(d<B.D+1&&shot!=='pitch'&&shot!=='seats')cam.position.y=Math.max(cam.position.y,B.ground(d)+1.75*e+.6)}else{cam.position.copy(s.p);cam.quaternion.copy(qq);cam.fov=f}
    const open=sel>=0,tx=open&&w>900?198:0,ty=open&&w<=900?h*.235:0,g=1-Math.exp(-dt*5);off+=(tx-off)*g;offY+=(ty-offY)*g;if(off>.5||offY>.5)cam.setViewOffset(w,h,off,offY,w,h);else if(cam.view)cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld()};

  // ---- the show
  const ACTS=[{pic:'total',secs:11,cam:'hero',form:'*1'},{pic:'grow',secs:growS+7,cam:'fill',form:'*2'},{pic:'days',secs:sweep+7,cam:'chase'},{pic:'big',secs:9,cam:'hero',form:T.date(top.k)},{pic:'rings',secs:15,cam:'low',form:'*1'},{pic:'wave',secs:16,cam:'cable',form:'*2'}];
  const nextAct=()=>{act=(act+1)%ACTS.length;actT=0;const a=ACTS[act];dayNow=null;PICS.rings.k=0;start(a.pic);if(viewing==='auto')go(a.cam);light()};
  let floodTo=1,phoneTo=.0;const light=()=>{floodTo=now==='wave'?.40:now==='rings'?.62:now==='total'?.92:1;phoneTo=now==='wave'?.75:now==='rings'?.35:growing()?0:.05};
  let shell=0,nextShell=1.2,ringT=0;
  const launch=()=>{const i=shell++%10,u=Math.random()*Pm,p=B.at(cam.position.z<0?u:Pm*(-.25+Math.random()*.5),B.D+18+Math.random()*30),q=INKS[[0,1,3,4,5,6,1,7][Math.floor(Math.random()*8)]],s=(.7+Math.random()*.5)*(18+17*B.f);sh[i].set(p[0],B.H+B.D*(.55+Math.random()*.5),p[1],time);shC[i].set((q[0]/255)**2,(q[1]/255)**2,(q[2]/255)**2,s);fire.visible=true;sound?.boom()};

  // ---- the pointer: find the seat under it by walking along the ray until it dips below the heads
  const ray=new THREE.Raycaster(),nd2=new THREE.Vector2(),hit={u:0,row:0,i:-1};
  const under=(x,y)=>{const b=el.getBoundingClientRect();nd2.set((x-b.left)/w*2-1,1-(y-b.top)/h*2);ray.setFromCamera(nd2,cam);const o=ray.ray.origin,d=ray.ray.direction,p=V();
    for(let t=.6,i=0;i<700&&t<900;i++){p.copy(o).addScaledVector(d,t);if(p.y>B.H+4&&d.y>=0)return null;const [u,q]=B.find(p.x,p.z);if(q>B.D+1&&p.y<B.H)return null;const g=q>.7&&q<B.D?B.ground(q)+1.05:q>=B.D?-9:.3,gapY=p.y-g;
      if(gapY<=0){if(q<=.7||q>=B.D)return null;const row=clamp(q<B.d2-.2?Math.min(B.R1-1,Math.round((q-1.2+.3)/STEP)):B.R1+Math.round((q+.3-B.rowD[B.R1])/STEP),0,R-1);hit.u=u;hit.row=row;hit.t=t;const k=Math.min(B.K-1,Math.floor(u/B.sw)),a=B.cell[k][row],e=B.cell[k][row+1];let best=-1,bd=1e9;for(let i=a;i<e;i++){const v=Math.abs(B.U[i]-u);if(v<bd){bd=v;best=i}}hit.i=best;return hit}
      t+=clamp(gapY*.55,.16,14)}return null};
  let down=null,dragging=false,pinch=null,overT=0,hx=0,hy=0,hoverOn=false;const ptr=new Map(),canv=S.canvas;canv.style.touchAction='none';
  const turnBy=(dx,dy)=>{if(shot==='seats'||shot==='pitch'){look.yaw+=dx*.0032*(cam.fov/54);look.pitch=clamp(look.pitch+dy*.0028*(cam.fov/54),-1.2,1.1)}else if(shot==='sel')return;else{if(shot!=='free')setFree();aim.az-=dx*.0045;aim.el=clamp(aim.el+dy*.0035,.05,1.35)}};
  const pd=e=>{if(e.button)return;ptr.set(e.pointerId,[e.clientX,e.clientY]);try{canv.setPointerCapture(e.pointerId)}catch{}if(ptr.size===2){const [a,b]=[...ptr.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);down=null;dragging=true;return}const s=sel<0&&under(e.clientX,e.clientY);down={x:e.clientX,y:e.clientY,moved:0,crowd:!!s&&shot!=='seats'&&!(shot==='pitch'),i:s?s.i:-1,u:s?s.u:0}};
  const pm=e=>{const q=ptr.get(e.pointerId);
    if(!q){if(e.pointerType!=='touch'){hx=e.clientX;hy=e.clientY;hoverOn=true}return}
    const dx=e.clientX-q[0],dy=e.clientY-q[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptr.size===2){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom(pinch/d);pinch=d;turnBy(dx*.5,dy*.5);return}
    if(!down)return;down.moved+=Math.abs(dx)+Math.abs(dy);if(down.moved<7)return;dragging=true;tip.hidden=true;hoverOn=false;
    if(down.crowd){const s=under(e.clientX,e.clientY);if(s){splat(s.u,s.row,1,4+3*B.f+s.t*.012);excited=1;cheer=Math.max(cheer,.7)}}else turnBy(dx,dy)};
  const pu=e=>{ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(ptr.size)return;const d=down;down=null;dragging=false;if(!d||d.moved>=7||e.type==='pointercancel')return;hoverOn=false;tip.hidden=true;
    if(sel>=0){T.close();return}const s=under(e.clientX,e.clientY);if(!s)return;
    if(now==='days'){const k=dayAt(s.u);if(k!==null){openDay(k);return}}if(s.i>=0)meet(s.i)};
  const zoom=k=>{if(shot==='free'||shot==='hero'||shot==='orbit'||shot==='chase'){if(shot!=='free')setFree();aim.dist=clamp(aim.dist*k,B.Z*.7,OX*3.2)}else look.zoom=clamp(look.zoom*k,.35,1.3)};
  const wh=e=>{e.preventDefault();if(sel<0)zoom(Math.exp(clamp(e.deltaY,-120,120)*.0014))},pl=()=>{hoverOn=false;tip.hidden=true};
  canv.addEventListener('pointerdown',pd);canv.addEventListener('pointermove',pm);canv.addEventListener('pointerup',pu);canv.addEventListener('pointercancel',pu);canv.addEventListener('pointerleave',pl);canv.addEventListener('wheel',wh,{passive:false});
  const hover=()=>{if(!hoverOn||sel>=0)return;const s=under(hx,hy);if(!s||s.i<0){tip.hidden=true;canv.style.cursor='grab';return}canv.style.cursor='pointer';if(!calm&&now!=='days'){splat(s.u,s.row,.55,3+2*B.f);excited=Math.max(excited,.3)}
    let t;if(now==='days'){const k=dayAt(s.u);if(k===null){tip.hidden=true;return}const d=days.get(k);t=`${T.date(k,{weekday:'short'})}: ${d?T.tok(d.t)+' tokens':'no tokens'}`}else{const q=rowOf(s.i);t=`${T.date(q.d)}, ${T.name(q.s)}`}
    tip.textContent=t;tip.hidden=false;const tw=tip.offsetWidth;tip.style.transform=`translate(${clamp(hx+16,8,w-tw-8)}px,${clamp(hy-44,64,h-50)}px)`};

  // ---- a day, or one person
  const openDay=k=>{const d=days.get(k),i=d?P.days.indexOf(d):-1,step=j=>P.days[j]?()=>openDay(P.days[j].k):null,l=P.days.filter(x=>x.k<k).length;dayNow=k;drawScreen();
    for(const c of [0,half])for(let r=foot;r<R;r+=3)splat(((dayX(k+.5,c)%Pm)+Pm)%Pm,r,.8,2+slot*.3);excited=1;
    T.card({title:T.date(k,{weekday:'long',month:'long'}),sub:d?`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`:'No tokens that day',items:d?T.sessionItems(d):[],prev:d?step(i-1):step(l-1),next:d?step(i+1):step(l),close:()=>{dayNow=null;drawScreen()}})};
  const bdC=canvas(940,640),bdT=keep(new THREE.CanvasTexture(bdC));bdT.anisotropy=8;const bdG=new THREE.PlaneGeometry(.96,.65),bd=place(bdG,mat(UV_V,`varying vec3 vP;varying vec2 vUv;uniform sampler2D map;${LIGHT}void main(){vec3 c=lin(texture2D(map,vUv).rgb);if(!gl_FrontFacing)c=vec3(.7);gl_FragColor=finish(c*1.0,vP);}`,{map:{value:bdT}},{side:THREE.DoubleSide}));bd.visible=false;
  const meet=i=>{const first=sel<0;if(first)back=viewing==='free'?'free':shot;const k=owner[i],q=C.rows[C.row[k]],b=C.blocks[q.rank],num=C.num[k];
    sel=-2;T.close();sel=i;el.classList.add('st-meet');U.uSel.value=i;const j=i*4;U.uSelP.value.set(B.aP[j],B.aP[j+1],B.aP[j+2]);tip.hidden=true;
    const x=bdC.getContext('2d'),dark=lum(b.ink)>150;x.fillStyle='#fbf8f0';x.fillRect(0,0,940,640);x.fillStyle=css(b.ink);x.fillRect(0,0,940,300);x.fillStyle=css(dark?DARK:WHITE);letter(x,T.date(q.d),470,222,132,820);
    x.fillStyle='#12202b';letter(x,T.name(q.s),470,398,44,850,{font:SANS});letter(x,`Person ${say(num)} of ${say(b.to-b.from)}`,470,494,40,850,{font:s=>SANS(s,600)});x.fillStyle='#45545f';letter(x,UNIT<=1?`token ${say(Math.ceil(num*UNIT))}`:`tokens ${say((num-1)*UNIT+1)} to ${say(num*UNIT)}`,470,574,29,850,{font:s=>SANS(s,500)});bdT.needsUpdate=true;
    bd.position.set(B.aP[j],B.aP[j+1]+1.08,B.aP[j+2]);bd.rotation.set(0,B.aP[j+3],0);bd.translateZ(.43);bd.rotateX(-.10);bd.visible=true;
    const mv=n=>n>=0&&n<N?()=>meet(seatOf[n]):null;
    T.card({title:T.name(q.s),sub:`Person ${say(num)} of ${say(b.to-b.from)} in this session, sitting for ${T.date(q.d,{weekday:'short'})}. The whole session is ${T.tok(b.s.t)} tokens, ${T.usd(b.s.c)}.`,items:b.s.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),prev:mv(k-1),next:mv(k+1),
      close:()=>{if(sel===-2)return;sel=-1;el.classList.remove('st-meet');U.uSel.value=-1;bd.visible=false;if(back==='free')go('free');else go(back)}});
    nearAt.set(0,-999,0);go('sel',first?undefined:.8)};
  let back='hero';

  // ---- one frame
  const step=dt=>{
    time+=dt;U.uTime.value=time;U.uSeed.value=(time*7.1)%5;U.uT.value=time-t0;
    if(auto&&sel<0&&card.hidden){actT+=dt;const a=ACTS[act];if(actT>a.secs)nextAct()}
    const a=ACTS[act];
    if(now==='days'&&sel<0){const k=(time-t0-.1)/sweep;if(k<1.03){const d=clamp(P.from+Math.floor(k*nd),P.from,P.last);if(d!==dayNow){dayNow=d;drawScreen()}
        form(nd>40?T.date(d,{month:'short',day:undefined}):nd<8?T.date(d,{weekday:'short',month:undefined,day:undefined}):T.date(Math.max(P.from,T.monday(d))))}else if(dayNow!==null&&card.hidden){dayNow=null;drawScreen()}}
    else if(growing()&&prog)form(nd>40?T.date(prog.day,{month:'short',day:undefined}):nd<8?T.date(prog.day,{weekday:'short',month:undefined,day:undefined}):T.date(Math.max(P.from,T.monday(prog.day))));
    else form(auto?a.form||formed:({total:'*1',sessions:'*2',wave:'*2',days:'*1'})[now]||'*1');
    if(now==='empty'&&time-t0>1.8)show('grow');counting(dt);cut.uCut.value+=((shot==='fill'&&sel<0&&flyT>flyLen*.4?1:0)-cut.uCut.value)*(1-Math.exp(-dt*4));if(cut.uCut.value<.01)cut.uCut.value=0;hullU.uEmpty.value+=((growing()&&!(prog&&prog.end&&now==='grow')?1:0)-hullU.uEmpty.value)*(1-Math.exp(-dt*2.5));
    if(now==='rings'&&!calm&&(time-t0)>2.9&&PICS.rings.k<4){PICS.rings.k++;show('rings')}
    if(now==='wave'&&!calm&&!pulses.length&&!down){wave(0,1,15);wave(half,1,15)}
    nextShell-=dt;if(!calm&&nextShell<0){if(now==='rings'){launch();nextShell=.35+Math.random()*.55}else if(now==='total'&&time<9){launch();nextShell=.8+Math.random()*.7}else nextShell=.3}
    if(now==='rings'&&!calm&&time-fall.material.uniforms.uT0.value>14){fall.material.uniforms.uT0.value=time;fall.visible=true}if(fall.visible&&time-fall.material.uniforms.uT0.value>24)fall.visible=false;
    const fl=U.uFlash.value.set(0,0,0);if(fire.visible){let on=false;for(let i=0;i<10;i++){const q=time-sh[i].w;if(q>=0&&q<3.6){on=true;const k=Math.exp(-q*2.6)*.22;fl.x+=shC[i].x*k;fl.y+=shC[i].y*k;fl.z+=shC[i].z*k}}fire.visible=on}
    const g=1-Math.exp(-dt*1.6);U.uFlood.value+=(floodTo-U.uFlood.value)*g;sparkU.uPhone.value+=(phoneTo-sparkU.uPhone.value)*g*.7;cheer=Math.max(.22,cheer-dt*.16);sparkU.uPop.value=calm||growing()?0:cheer;
    ripple(dt);
    // beams sweep the stands; the first six leave real pools of light
    const lv=(now==='wave'?1.35:now==='rings'?.9:.5);for(let i=0;i<nb;i++){const b=beams[i],s=time*(calm?0:.32),u=(i+.5)/nb*Pm+half+Math.sin(s+i*1.7)*Pm*.13,d=B.D*(.45+.4*Math.sin(s*1.3+i*2.1)),p=B.at(u,d),y=B.ground(d),c=i%3===0?[1,.80,.48]:i%3===1?[.55,.86,1]:[1,.96,.9],q=lv*.30;
      bT[i*4]=p[0];bT[i*4+1]=y;bT[i*4+2]=p[1];bT[i*4+3]=5+4*B.f;bC[i*3]=c[0]*q;bC[i*3+1]=c[1]*q;bC[i*3+2]=c[2]*q;if(i%2===0&&i<12){const k=i/2;pool[k].set(p[0],y,p[1],7+5*B.f);poolC[k].set(c[0],c[1],c[2]).multiplyScalar(lv*.55)}}
    if(sel>=0){pool[5].set(U.uSelP.value.x,U.uSelP.value.y+1.2,U.uSelP.value.z,1.5);poolC[5].set(.55,.52,.46)}bg.attributes.aTo.needsUpdate=bg.attributes.aBc.needsUpdate=true;
    const ba=time*(calm?0:.022)+(small?3.4:2.58),br=OX*1.12;blimp.position.set(Math.sin(ba)*br,B.H+B.D*.60+Math.sin(time*.3)*1.5,Math.cos(ba)*br*.9);blimp.rotation.y=ba;
    hullU.uScroll.value=calm?0:time*.012;march(dt);camera(dt);
    if(!T.still){gather();overT-=dt;if(overT<=0){overT=.05;hover()}}
    if(sound){sound.set(clamp(cheer*.8+excited*.25));sound.drums=now==='wave'||now==='rings'?1:0;sound.frame(dt)}};
  const card=document.getElementById('card'),hullU=scene.children.find(o=>o.material?.uniforms.uScroll).material.uniforms;
  excited=0;view('auto');show('total',.95);light();
  if(calm){showB.hidden=true}
  form('*1');for(const p of perf){p.x=p.bx;p.z=p.bz;p.dur=.01}
  const pose=SHOTS.hero(0);cam.position.copy(pose.p);cam.lookAt(pose.q);cam.fov=pose.f;flyT=9;
  return {
    size(W,H){w=W;h=H;small=w<700;S.size(w,h);headB=hd.offsetTop+hd.offsetHeight+6;headR=hd.offsetLeft+hd.offsetWidth+6;for(const g of tags)g.w=0;U.uPx.value=h*Math.min(devicePixelRatio,2)*T.q/(2*Math.tan(cam.fov*.00873))},
    frame(dt){step(dt);r.render(scene,cam)},
    key(e,on){if(!on||e.metaKey||e.ctrlKey||e.altKey)return;const k=e.key,n={1:'total',2:'days',3:'sessions',4:'grow',5:'wave'}[k];
      if(n)choose(n);else if(k==='ArrowLeft'||k==='ArrowRight'||k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();turnBy(k==='ArrowLeft'?40:k==='ArrowRight'?-40:0,k==='ArrowUp'?30:k==='ArrowDown'?-30:0)}
      else if(k==='+'||k==='=')zoom(.88);else if(k==='-')zoom(1.14);else if(k===' '&&e.target?.tagName!=='BUTTON'){e.preventDefault();wave(Math.random()*Pm,Math.random()<.5?1:-1,12);cheer=1}else if(k==='v'||k==='V')viewB.click()},
    destroy(){canv.removeEventListener('pointerdown',pd);canv.removeEventListener('pointermove',pm);canv.removeEventListener('pointerup',pu);canv.removeEventListener('pointercancel',pu);canv.removeEventListener('pointerleave',pl);canv.removeEventListener('wheel',wh);sound?.close();sound=null;for(const x of trash)x.dispose();el.classList.remove('st','st-meet','st-busy');S.destroy()}};
}});
}
