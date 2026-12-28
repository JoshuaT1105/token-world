// Balloons: a river at sunrise. Every session is a hot-air balloon, and the volume of its envelope is its tokens.
// Left to right is the day a session was last used, told by a few dates along the far bank. Height means nothing.
// The bigger a balloon, the nearer it flies, so on screen too a bigger balloon always means more tokens.
{
const TAU=Math.PI*2,mix=(a,b,k)=>a+(b-a)*k,clamp=(a,b,x)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=clamp(0,1,(x-a)/(b-a));return x*x*(3-2*x)};
const seeded=s=>()=>(s=s*16807%2147483647)/2147483647;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const TAN=.4987,EYE=2.2,BIG=6,SHORE=300,CELL=8;           // screen height at distance 1, eye height, radius of the biggest balloon, distance of the far bank, texels per balloon
// Quiet cloth for all sessions after the top six: dusk colours that none of the six could be taken for.
const quiet=[['#9688cc','#eadcf4'],['#dba262','#fbe9c6'],['#a0a85f','#f0edc4'],['#b9628c','#f8d6dc'],['#6f7fb4','#d8e0f2'],['#c87a55','#f8dfc0'],['#6daab4','#def2ee']];
const cloth={'#f2503b':['#fff0d4','#a81f2c','#fff4dc'],'#ffc533':['#f1622f','#fff3cf','#27395c'],'#2f7de1':['#fff0d4','#17418f','#fff6e2'],'#f7f3e8':['#e9573f','#31508a','#27395c'],'#12a08a':['#ffe3a1','#0a5f5d','#fff6e2'],'#f58fb0':['#fff0e0','#b8365f','#5e1836']};

// One tileable noise picture serves clouds, mist, ripples and cloth.
let grain;const noise=()=>{if(grain)return grain;const N=256,d=new Uint8Array(N*N*4),r=seeded(77);
  for(let ch=0;ch<4;ch++){const sum=new Float32Array(N*N);let a=1,tot=0;for(let f=ch===2?16:4;f<=(ch===3?32:128);f*=2){const g=Float32Array.from({length:f*f},r),st=f/N;tot+=a;
      for(let y=0;y<N;y++){const v=y*st,iy=v|0,ky=v-iy,wy=ky*ky*(3-2*ky),y0=iy*f,y1=(iy+1)%f*f;for(let x=0;x<N;x++){const u=x*st,ix=u|0,kx=u-ix,wx=kx*kx*(3-2*kx),x1=(ix+1)%f,p=g[y0+ix],q=g[y1+ix];sum[y*N+x]+=a*((p+(g[y0+x1]-p)*wx)*(1-wy)+(q+(g[y1+x1]-q)*wx)*wy)}}a*=.5}
    let lo=1e9,hi=-1e9;for(const v of sum){lo=Math.min(lo,v);hi=Math.max(hi,v)}for(let i=0;i<N*N;i++)d[i*4+ch]=255*(sum[i]-lo)/(hi-lo)}
  return grain=d};

// Colours are mixed as painted, in screen space. flip=-1 draws the world upside down for the river to reflect.
const common=`
precision highp float;uniform float time,flip,bank;uniform vec3 sun,eye;uniform sampler2D grain;
vec3 hex(float r,float g,float b){return vec3(r,g,b)/255.;}
vec3 mistAt(vec3 d){float s=max(dot(normalize(d.xz),normalize(sun.xz)),0.);return mix(hex(250.,176.,146.),hex(255.,206.,136.),pow(s,16.));}
vec3 sky(vec3 d){float e=max(d.y,0.),s=max(dot(d,sun),0.),az=max(dot(normalize(d.xz+vec2(1e-5)),normalize(sun.xz)),0.);
  vec3 c=mix(mix(hex(246.,146.,112.),hex(255.,176.,84.),pow(az,12.)),hex(255.,188.,120.),smoothstep(0.,.055,e));
  c=mix(c,hex(255.,208.,160.),smoothstep(.04,.09,e));c=mix(c,hex(246.,206.,190.),smoothstep(.08,.125,e));c=mix(c,hex(150.,186.,206.),smoothstep(.105,.18,e));c=mix(c,hex(66.,138.,180.),smoothstep(.155,.25,e));c=mix(c,hex(24.,88.,146.),smoothstep(.23,.42,e));
  // clouds: long torn bands, dark gold below and light above
  vec2 p=d.xz/(d.y+.045);float far=smoothstep(.02,.07,e)*(1.-smoothstep(.17,.36,e)*.9),t=time*.0007;
  float a=texture2D(grain,p*vec2(.052,.17)+vec2(t,.1)).r*.62+texture2D(grain,p*vec2(.17,.60)+vec2(t*2.,.4)).g*.38,b=texture2D(grain,p*vec2(.052,.17)+vec2(t,.078)).r*.62+.19;
  float cl=smoothstep(.50,.66,a)*far;c=mix(c,mix(hex(240.,150.,126.),hex(255.,238.,208.),clamp(.55+(a-b)*4.+pow(s,24.)*.4,0.,1.)),cl*.68);
  vec2 q=vec2(d.x/-d.z-sun.x/-sun.z,d.y/-d.z-sun.y/-sun.z);q/=length(q)+1e-4;float ray=texture2D(grain,q*.23+time*.0009).r*texture2D(grain,q*.41-time*.0012).g;
  c+=vec3(1.,.66,.26)*(pow(s,26.)*(.10+.52*ray)+pow(s,320.)*.45)+vec3(1.,.93,.70)*smoothstep(.99926,.99945,s);
  return c;}
// Into mist by way of rose, so that dark green and gold never meet as mud.
vec3 sink(vec3 c,vec3 m,float k){return mix(mix(c,mix(m,vec3(.82,.50,.56),.7),k),m,k);}
// Low mist: things sink into it, and on opening it fills the valley to the height of bank.
vec3 misty(vec3 c,vec3 w,float far){vec3 d=w-eye*vec3(1.,flip,1.);float l=length(d);d/=l;
  float n=texture2D(grain,w.xz*.0021+vec2(time*.0016,time*.0004)).r;
  float k=1.-exp(-l*far);k=max(k,smoothstep(bank+7.+n*16.,bank-9.+n*16.,w.y));return sink(c,mistAt(d),clamp(k,0.,1.));}
vec4 paint(vec3 c){c=mix(vec3(dot(c,vec3(.3,.56,.14))),c,1.14);return vec4(c-max(c-.86,0.)*.45,1.);}
`;
const cast=`vec4 show(vec3 w){return projectionMatrix*viewMatrix*vec4(w.x,w.y*flip,w.z,1.);}
`;
const fetch=cast+`uniform sampler2D fleet;uniform float count;attribute float id;
vec4 cell(float k){return texture2D(fleet,vec2((k+.5)/${CELL}.,(id+.5)/count));}
// local shape, whose widest radius is 1, to the world: turn, lean, swell, place
vec3 lean(vec3 p,vec4 m){float c=cos(m.y),s=sin(m.y);p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z);c=cos(m.z);s=sin(m.z);return vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);}
`;

// The outline of an envelope from mouth to crown: a round top and a straight cone below. Points as [radius, height, normal out, normal up].
const outline=(n)=>{const bend=125*Math.PI/180,r0=Math.sin(bend),y0=.96*Math.cos(bend),len=.72,arc=[],F=400;
  const at=q=>{if(q<len){const k=1-q/len;return [r0-(r0-.235)*k,y0-.8*k]}const f=bend*(1-(q-len)/(bend*.98));return [Math.sin(Math.max(0,f)),.96*Math.cos(Math.max(0,f))]};
  const end=len+bend*.98,pts=Array.from({length:F+1},(_,i)=>at(end*i/F));arc[0]=0;for(let i=1;i<=F;i++)arc[i]=arc[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  return Array.from({length:n+1},(_,i)=>{const t=arc[F]*i/n;let j=arc.findIndex(a=>a>=t);j=clamp(1,F-1,j);const a=pts[j-1],b=pts[j+1],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);const p=i===n?pts[F]:pts[j];return [Math.max(0,p[0]),p[1],dy/l,-dx/l]})};
const envelope=(around,up)=>{const g=new THREE.InstancedBufferGeometry(),o=outline(up),pos=[],nor=[],uv=[],ix=[];
  o.forEach((p,j)=>{for(let i=0;i<=around;i++){pos.push(p[0],p[1],0);nor.push(p[2],p[3],0);uv.push(i/around,j/up)}});
  for(let j=0;j<up;j++)for(let i=0;i<around;i++){const a=j*(around+1)+i,b=a+around+1;ix.push(a,a+1,b,a+1,b+1,b)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);return g};
// Basket, uprights, ropes, burner and people, in envelope radii. part: 0 wicker, 1 rope and steel, 2 people, 3 leather edge.
const gondola=fine=>{const pos=[],nor=[],part=[],box=(x,y,z,w,h,d,p,{taper=1,to}={})=>{const g=new THREE.BoxGeometry(w,h,d),a=g.attributes.position;
    for(let i=0;i<a.count;i++){const up=a.getY(i)>0;let q=[a.getX(i),a.getY(i),a.getZ(i)];if(!up){q[0]*=taper;q[2]*=taper}if(to&&up){q=[to[0]+q[0],to[1],to[2]+q[2]]}else q=[q[0]+x,to?y:q[1]+y,q[2]+z];a.setXYZ(i,...q)}
    g.computeVertexNormals();const f=g.toNonIndexed();pos.push(...f.attributes.position.array);nor.push(...f.attributes.normal.array);for(let i=0;i<f.attributes.position.count;i++)part.push(p);g.dispose();f.dispose()};
  const top=-1.86,w=.17,mouth=-1.34;
  box(0,top-.125,0,w*2,.25,w*2,0,{taper:.86});box(0,top+.005,0,w*2.16,.04,w*2.16,3);
  if(fine){box(0,top-.25,0,w*1.8,.03,w*1.8,3);
    for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])box(a*w*.94,top,b*w*.94,.018,.4,.018,1,{to:[a*.1,-1.52,b*.1]});
    for(let i=0;i<12;i++){const a=(i+.5)/12*TAU;box(Math.cos(a)*.1,-1.52,Math.sin(a)*.1,.007,1,.007,1,{to:[Math.cos(a)*.235,mouth,Math.sin(a)*.235]})}
    box(0,-1.53,0,.23,.025,.23,1);box(-.05,-1.5,0,.05,.07,.05,1);box(.05,-1.5,0,.05,.07,.05,1);
    for(const [x,z,s] of [[-.085,.03,1],[.03,-.04,.93],[.1,.05,.86]]){const h=new THREE.SphereGeometry(.034,8,6).toNonIndexed();h.translate(x,top+.155*s,z);pos.push(...h.attributes.position.array);nor.push(...h.attributes.normal.array);for(let i=0;i<h.attributes.position.count;i++)part.push(2.4);h.dispose();box(x,top+.045,z,.078,.16*s,.055,2+x,{taper:1.15})}
  }else for(const a of [-1,1])box(a*w*.9,top,0,.022,1,.022,1,{to:[a*.2,mouth,0]});
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('part',new THREE.Float32BufferAttribute(part,1));return g};

const clothV=common+fetch+`varying vec2 vUv;varying vec3 vN,vT,vW,vA,vB,vD,vI;varying vec4 vM;varying vec3 vK,vS;
void main(){vec4 a=cell(0.),m=cell(1.),x=cell(5.),A=cell(2.),B=cell(3.),D=cell(4.);vA=A.rgb;vB=B.rgb;vD=D.rgb;vI=cell(6.).rgb;vK=vec3(A.w,B.w,D.w);vM=vec4(m.w,x.xyz);vUv=uv;
  float th=(uv.x-.5)*6.2831853+m.x,s=sin(th),c=cos(th),g=fract(uv.x*B.w)*2.-1.;
  float puff=(1.-g*g)*.045*smoothstep(0.,.25,uv.y)*smoothstep(1.,.8,uv.y);
  float r=position.x*(1.+puff)+.012*x.y*sin(uv.y*16.-time*9.),flap=(1.-smoothstep(0.,.12,uv.y))*.014*sin(th*5.+time*5.+x.w*40.);
  vN=lean(vec3(s*normal.x,normal.y,c*normal.x),m);vT=lean(vec3(c,0.,-s),m);
  vW=lean(vec3(s*(r+flap),position.y*(1.+.03*x.z),c*(r+flap)),m)*a.w+a.xyz;gl_Position=show(vW);
  // Where a name lies: flat across the front, tipped toward the eye, in a gentle arch. No letter is bent by a gore.
  vec3 q=(vW-a.xyz)/a.w,h=vec3(sin(m.x),0.,cos(m.x)),e=eye-a.xyz;float t=atan(e.y,length(e.xz)),ct=cos(t),st=sin(t);
  vS=vec3(q.x*h.z-q.z*h.x,q.y*ct-(dot(q,h)-.98)*st,dot(q,h));vS.y+=.07*vS.x*vS.x;}`;
const clothF=common+`varying vec2 vUv;varying vec3 vN,vT,vW,vA,vB,vD,vI;varying vec4 vM;varying vec3 vK,vS;uniform sampler2D names;uniform float amounts;
float on(float x){float w=fwidth(x)*.75+1e-5;return smoothstep(-w,w,x);}
void main(){
  float n=vK.y,k=vK.x,slot=floor(vK.z+.5),named=step(-.5,slot),u=vUv.x*n,v=vUv.y,g=fract(u)*2.-1.,i=floor(u),fw=min(fwidth(u),.7);
  // Sewn pattern: b in the second cloth, d in the dark one. The belly stays plain where a name is sewn on.
  float b=0.,d=0.,z=abs(fract(u*.5)*2.-1.),row=floor(v*22.),q;
  if(k<.5){b=on(v-.735-.075*z)*on(.80+.075*z-v)+on(.25+.06*z-v)*on(v-.185-.06*z);d=on(v-.83-.075*z)+on(.16+.06*z-v);}
  else if(k<1.5){q=mod(i,4.);float ends=on(v-.72)+on(.27-v);b=(1.-step(.5,abs(q-1.)))*ends;d=(1.-step(.5,abs(q-3.)))*ends;b=max(b,on(v-.70)*on(.72-v)+on(.29-v)*on(v-.27));d*=1.-b;}
  else if(k<2.5){q=fract(vUv.x*6.+v*1.7);float ends=mix(1.,on(v-.72)+on(.27-v),named);b=on(q-.5)*on(1.-q)*ends;d=on(q-.36)*on(.5-q)*ends;}
  else if(k<3.5){q=mod(i+row,2.);b=q*on(v-.7273)*on(.9091-v);d=max(on(v-.9091),(1.-q)*on(.1818-v));}
  else if(k<4.5){b=on(v-.72)*on(.775-v)+on(v-.845)*on(.90-v)+on(v-.21)*on(.265-v);d=on(v-.795)*on(.83-v)+on(v-.92)+on(.19-v);}
  else if(k<5.5){float a=abs(fract(u*.25)*2.-1.),y=abs(v-.80)*8.;d=on(a-.45-y);b=on(a-y)*(1.-d);b=max(b,on(.17+.05*z-v));}
  else{float a=abs(fract(u*.5+.5)*2.-1.);d=on(v-.80-.13*a*a);b=on(v-.70-.16*a*a)*(1.-d);b=max(b,on(.17-v));}
  vec3 A=mix(mix(vA,vB,b),vD,d);
  if(named>.5&&vS.z>0.){vec2 t=vec2(vS.x/1.52+.5,(vS.y+.47)/.95);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float low=step(t.y,.25);
    vec2 at=vec2((mod(slot,2.)+t.x)/2.,(3.-floor(slot/2.)+t.y)/4.);A=mix(A,vI,texture2D(names,at).r*mix(1.,amounts,low));}}
  vec3 V=normalize(eye*vec3(1.,flip,1.)-vW),N=normalize(vN);bool in_=gl_FrontFacing!=(flip>0.);if(dot(N,V)<0.)N=in_?-N:normalize(N-V*dot(N,V));
  vec3 M=normalize(N+vT*g*.62*(1.-smoothstep(.25,.9,fw)));
  float face=clamp(dot(N,V),0.,1.),edge=1.-face,toward=pow(max(dot(-V,sun),0.),24.);
  vec3 side=sun+V*dot(sun,V);side/=length(side)+.02;float lit=dot(M,side);
  // Sunlight comes through the cloth: strongest toward the sun, and in each gore's sunward half.
  float L=.70+.46*lit+.34*toward+.06*M.y;
  vec3 deep=mix(A,A*A,.45)*vec3(.74,.70,.78)+vec3(.01,.02,.05),full=A*vec3(1.10,1.06,.98)+vec3(.09,.055,.01);
  vec3 c=mix(deep,full,smoothstep(-.02,1.02,L));
  c=mix(c,c*c,pow(edge,2.2)*.36);
  float line=(1.-smoothstep(0.,max(.05,fw*1.6),1.-abs(g)))*(1.-smoothstep(.3,.65,fw)),rowf=v*22.,rl=min(fract(rowf),1.-fract(rowf)),rw=fwidth(rowf);
  c*=1.-.30*line-.07*(1.-smoothstep(0.,max(.05,rw*1.4),rl))*(1.-smoothstep(.2,.5,rw));
  c+=vec3(1.,.70,.36)*pow(edge,2.6)*smoothstep(-.05,.85,lit)*.85;
  c+=vec3(.24,.42,.62)*pow(edge,2.)*smoothstep(.2,-.8,lit)*.30+vec3(.10,.15,.2)*smoothstep(.2,1.,M.y)*.6;
  float heat=(.22+vM.x)*exp(-v*2.1)*1.1;vec3 hot=vec3(1.,.74,.36)*(A*.92+.05);
  if(in_)c=deep*.8+hot*(.12+vM.x*.8);else c=1.-(1.-min(c,1.))*(1.-min(hot*heat*(.55+.45*face),1.));
  gl_FragColor=paint(misty(c,vW,.0011));}`;
const basketV=common+fetch+`attribute float part;varying vec3 vN,vW,vP;varying float vQ,vH;
void main(){vec4 a=cell(0.),m=cell(1.),x=cell(5.);vec3 p=position;float c=cos(m.x),s=sin(m.x);
  // The people wave when the balloon is looked at.
  if(part>1.5)p.y+=.03*x.y*abs(sin(time*6.+part*30.));
  p=vec3(p.x*c+p.z*s,p.y*(1.+.012*x.z),p.z*c-p.x*s);vN=lean(vec3(normal.x*c+normal.z*s,normal.y,normal.z*c-normal.x*s),m);vP=position;vQ=part;vH=m.w;
  vW=lean(p,m)*a.w+a.xyz;gl_Position=show(vW);}`;
const basketF=common+`varying vec3 vN,vW,vP;varying float vQ,vH;void main(){vec3 N=normalize(vN),V=normalize(eye*vec3(1.,flip,1.)-vW);
  vec3 side=sun+V*dot(sun,V);side/=length(side)+.02;float lit=dot(N,side)*.5+.5;vec3 c;
  if(vQ<.5){float a=(abs(vN.x)>.7?vP.z:vP.x)*70.,y=vP.y*64.,w=sin(a+floor(y)*3.14159)*.5+.5;float f=1.-smoothstep(.3,1.2,fwidth(a));c=mix(vec3(.50,.29,.15),vec3(.66,.42,.22),mix(.5,w*.8+.2*abs(sin(y*3.14159)),f));}
  else if(vQ<1.5)c=vec3(.22,.17,.18);else if(vQ>2.35&&vQ<2.5)c=vec3(.62,.36,.26);else if(vQ>2.9)c=vec3(.33,.17,.10);else c=mix(vec3(.16,.27,.42),vec3(.72,.28,.22),step(2.,vQ));
  c*=.42+.75*lit*lit;c+=vec3(1.,.6,.25)*vH*smoothstep(-2.2,-1.5,vP.y)*.4;gl_FragColor=paint(misty(c,vW,.0011));}`;
// One soft square per burner: flame in the middle, its glow around it.
const fireV=common+fetch+`varying vec2 vP;varying float vH,vS;void main(){vec4 a=cell(0.),m=cell(1.);vP=position.xy;vH=m.w;vS=cell(5.).w;
  vec3 w=lean(vec3(0.,-1.36,0.),m)*a.w+a.xyz,r=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]);
  gl_Position=show(w+(normalize(r)*vP.x+vec3(0.,vP.y,0.))*a.w*step(.02,m.w));}`;
const fireF=common+`varying vec2 vP;varying float vH,vS;void main(){float y=(vP.y+.16)/(.52*(.6+.4*vH)),f=sin(time*31.+vS*90.)*.5+sin(time*47.+vS*40.)*.5;
  float w=.062*smoothstep(-.02,.22,y)*(1.-y*.92)+.004,x=abs(vP.x+.012*f*y),core=smoothstep(w,w*.35,x)*smoothstep(0.,.06,y)*smoothstep(1.,.75,y);
  vec3 c=mix(vec3(.35,.55,1.),mix(vec3(1.,.93,.62),vec3(1.,.55,.16),clamp(y,0.,1.)),smoothstep(0.,.22,y))*core*(.85+.15*f);
  float h=max(0.,1.-length(vP*vec2(1.,.9))/.9);c+=vec3(1.,.60,.24)*h*h*h*.55;gl_FragColor=vec4(c*vH,1.);}`;
const skyV=common+cast+`varying vec3 vD;void main(){vD=position;gl_Position=show(position*600.+eye*vec3(1.,flip,1.));gl_Position.z=gl_Position.w*.99999;}`;
const skyF=common+`varying vec3 vD;void main(){vec3 d=normalize(vD),c=sky(d);float up=(bank+4.)*.0065,n=texture2D(grain,vec2(d.x*.7+time*.001,.3)).r*.1;
  c=mix(c,mistAt(d),max(smoothstep(up+.03+n,up-.08+n,d.y),exp(-max(d.y,0.)*46.)*.55));gl_FragColor=paint(c);}`;
// The river: the upside-down picture, stirred by ripples, a little darker, with a path of sparks under the sun.
const riverV=common+`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const riverF=common+`varying vec3 vW;uniform sampler2D mirror;uniform vec2 res;void main(){vec3 d=vW-eye;float l=length(d);d/=l;
  vec2 p=vW.xz;float near=1.-smoothstep(20.,230.,l);
  vec2 a=texture2D(grain,p*vec2(.010,.034)+vec2(time*.004,time*.006)).bg-.5,b=texture2D(grain,p*vec2(.027,.085)-vec2(time*.006,time*.004)).gb-.5;
  vec2 r=a*.75+b*.5;vec2 at=gl_FragCoord.xy/res;
  // Smeared up and down, more so near us: still water never shows a hard edge.
  vec2 o=at+vec2(r.x*.012,r.y*.060)*(.22+.78*near);float h=(.004+.017*near);vec3 c=vec3(0.);
  for(int i=0;i<7;i++){float k=float(i)-3.;c+=texture2D(mirror,clamp(o+vec2(sin(k*2.+p.y*.9)*.0022*near,k*h/3.),.001,.999)).rgb*(4.-abs(k));}c/=16.;
  // Deep and blue at our feet, a clear mirror farther out.
  float f=smoothstep(.02,.26,-d.y);c=mix(c*vec3(.97,.95,.96),c*c*vec3(.60,.70,.76)+c*vec3(.20,.24,.30)+vec3(0.,.035,.075),f*.85);
  float az=max(dot(normalize(d.xz),normalize(sun.xz)),0.),g=smoothstep(.06,.30,r.y+r.x*.4);
  c+=vec3(1.,.66,.30)*(pow(az,240.)*(g*.62+.10)+pow(az,3000.)*(.22+.35*g))*(1.-.35*f);
  float veil=smoothstep(66.,150.,l)*(.72+.5*(texture2D(grain,vec2(p.x*.0045+time*.0014,.23)).r-.5));c=sink(c,mistAt(d)*.7+vec3(.29,.27,.25),clamp(veil,0.,1.));
  gl_FragColor=paint(misty(c,vW,.0003));}`;
// The land: flat painted layers, each sinking into mist at its foot. tone runs from the near bank (0) to the last ridge (1).
const landV=common+cast+`attribute vec2 look;varying vec3 vW;varying vec2 vL;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vL=look;gl_Position=show(vW);}`;
const landF=common+`varying vec3 vW;varying vec2 vL;void main(){vec3 e=eye*vec3(1.,flip,1.),d=normalize(vW-e);float t=vL.y,az=pow(max(dot(normalize(d.xz),normalize(sun.xz)),0.),18.);
  vec3 c=mix(vec3(.05,.21,.29),vec3(.20,.40,.52),smoothstep(0.,.4,t));c=mix(c,vec3(.62,.55,.64),smoothstep(.36,.8,t));c=mix(c,vec3(.93,.64,.58),smoothstep(.75,1.,t));c=mix(c,vec3(1.,.72,.42),az*(.10+.5*t));
  c+=vec3(.95,.52,.22)*smoothstep(.72,1.,vL.x)*(.10+.34*az)*(1.-t*.7);
  float n=texture2D(grain,vec2(atan(d.x,-d.z)*1.6+t*3.7+time*.0009,t*2.3+vL.x*.12)).r;
  c=sink(c,mistAt(d),smoothstep(.75,.0,vL.x-(n-.5)*.6)*(.25+.7*smoothstep(.06,.25,t)));gl_FragColor=paint(misty(c,vW,.00012));}`;
const mistV=common+cast+`attribute float layer;varying vec3 vW;varying vec2 vUv;varying float vL;void main(){vUv=uv;vL=layer;vW=position;gl_Position=show(vW);}`;
const mistF=common+`varying vec3 vW;varying vec2 vUv;varying float vL;void main(){vec3 d=normalize(vW-eye*vec3(1.,flip,1.));
  float n=texture2D(grain,vec2(vUv.x*2.6+vL*.37+time*.0026,vUv.y*.16+vL*.21)).r*.6+texture2D(grain,vec2(vUv.x*5.-time*.003,vUv.y*.5+vL*.4)).g*.4;
  float a=smoothstep(0.,.35,vUv.y)*smoothstep(1.,.3,vUv.y)*smoothstep(.36,.70,n);gl_FragColor=vec4(paint(mistAt(d)*.55+vec3(.45,.415,.385)).rgb,a*(.30+.09*vL));}`;

const land=()=>{const pos=[],look=[],ix=[],r=seeded(4242),wave=(x,s)=>{let v=0,a=1;for(let o=0;o<6;o++){v+=a*Math.sin(x*s+o*o*1.7+s);s*=2.03;a*=.5}return v/1.6};
  const ridge=(dist,h,rough,s,tone,n=1000)=>{const at=pos.length/3;for(let i=0;i<=n;i++){const a=(i/n-.5)*3.8,x=Math.sin(a)*dist,z=-Math.cos(a)*dist,up=k=>h*(k+Math.sqrt(k*k+.04))/2,k=.62+rough*wave(a*3+s*5,s)+.16*Math.abs(wave(a*7+s,s*1.7)),y=up(k+.05*wave(a*13+s,s*2.3));pos.push(x,-4,z,x,y,z);look.push(0,tone,y/mix(up(k),h*.75,.5),tone);if(i<n){const q=at+i*2;ix.push(q,q+2,q+1,q+1,q+2,q+3)}}};
  // the floor of the valley, seen when the camera is high
  {const at=pos.length/3,n=120,rows=[[SHORE,.3,0],[SHORE+60,1,.25],[SHORE+220,2,.6],[1500,3,1]];for(const [q,y,t] of rows)for(let i=0;i<=n;i++){const a=(i/n-.5)*3.9,w=q+(q===SHORE?10*wave(a*7,2)-26*Math.exp(-(((a-.32)*7)**2))+0:0);pos.push(Math.sin(a)*w,y,-Math.cos(a)*w);look.push(.34,t)}
    for(let k=0;k<rows.length-1;k++)for(let i=0;i<n;i++){const q=at+k*(n+1)+i;ix.push(q,q+1,q+n+1,q+1,q+n+2,q+n+1)}}
  ridge(1350,128,.55,2.9,1);ridge(1120,84,.62,4.1,.8);ridge(880,56,.6,5.3,.58);ridge(660,31,.55,6.7,.36);ridge(480,13,.5,8.3,.17);
  // Trees along the banks: round crowns and poplars as flat cut-outs.
  const tree=(a,dist,h,wide,tone,pointed)=>{const at=pos.length/3,x=Math.sin(a)*dist,z=-Math.cos(a)*dist,cx=Math.cos(a),cz=Math.sin(a),n=26,lift=pointed?.06:.16;pos.push(x,h*.5,z);look.push(.62,tone);
    for(let i=0;i<=n;i++){const t=i/n*TAU,w=pointed?.8+.2*Math.cos(t):1+.07*Math.sin(t*5+a*90)+.045*Math.sin(t*9+a*170)+.02*Math.sin(t*14+a*50),u=Math.sin(t)*wide*w*(pointed?1-.35*Math.max(0,-Math.cos(t)):1),y=h*(lift+(1-lift)*(.5-.5*Math.cos(t)));pos.push(x+cx*u,y,z+cz*u);look.push(.5+.5*(y/h),tone);if(i<n)ix.push(at,at+1+i,at+2+i)}
    const b=pos.length/3,w=wide*.09;pos.push(x-cx*w,-.5,z-cz*w,x+cx*w,-.5,z+cz*w,x+cx*w,h*.4,z+cz*w,x-cx*w,h*.4,z-cz*w);for(let i=0;i<4;i++)look.push(i<2?.1:.4,tone);ix.push(b,b+1,b+2,b,b+2,b+3)};
  for(let i=0;i<1400;i++){const a=(r()-.5)*3.5,clump=.5+.5*Math.sin(a*23)+.5*Math.sin(a*61+2);if(r()>clump+.12)continue;const k=r(),d=SHORE+6+k*150,p=r()<.2,h=(p?9:5.2)*(.55+r()*.8);tree(a,d,h,h*(p?.13:.46+.12*r()),.02+k*.2,p)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('look',new THREE.Float32BufferAttribute(look,2));g.setIndex(ix);return g};
// Banks of mist between the ridges, on the same curves, so none cuts through a hill.
const mists=()=>{const pos=[],uv=[],la=[],ix=[],n=40;[[SHORE+2,4,1],[472,15,2],[650,34,3],[868,62,4],[1105,96,5],[1335,130,6]].forEach(([d,h,l],k)=>{for(let i=0;i<=n;i++){const a=(i/n-.5)*3.8,x=Math.sin(a)*d,z=-Math.cos(a)*d,q=k*(n+1)*2+i*2;pos.push(x,-h*.2,z,x,h,z);uv.push(i/n,0,i/n,1);la.push(l,l);if(i<n)ix.push(q,q+2,q+1,q+1,q+2,q+3)}});
  // far banks are drawn first
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('layer',new THREE.Float32BufferAttribute(la,1));const per=n*6;g.setIndex([5,4,3,2,1,0].flatMap(k=>ix.slice(k*per,(k+1)*per)));return g};

// Somebody in a rowing boat, looking up. Only scenery, and a measure of how large it all is.
const boat=()=>{const pos=[],look=[],ix=[],shape=(pts,l)=>{const at=pos.length/3;for(const [x,y] of pts){pos.push(x,y,0);look.push(l,.0)}for(let i=1;i<pts.length-1;i++)ix.push(at,at+i,at+i+1)};
  const ring=(x,y,a,b,n=14)=>Array.from({length:n},(_,i)=>[x+a*Math.cos(i/n*TAU),y+b*Math.sin(i/n*TAU)]);
  shape([[-1.75,.50],[-1.62,.30],[-1.3,-.03],[1.2,-.03],[1.6,.28],[1.78,.56],[1.35,.36],[.6,.28],[-.6,.27],[-1.35,.35]],.70);
  // one rows, one points up
  shape([[.12,.26],[.16,.82],[.26,.96],[.48,.97],[.58,.84],[.62,.26]],.66);shape(ring(.36,1.16,.125,.15),.66);shape([[.10,1.20],[.24,1.33],[.48,1.33],[.64,1.19]],.66);shape([[.22,.86],[-.22,.52],[-.24,.60],[.2,.94]],.66);shape([[-.62,.66],[-.58,.72],[.95,-.05],[.92,-.10]],.66);
  shape([[-1.0,.27],[-.98,.72],[-.9,.86],[-.72,.86],[-.62,.72],[-.58,.27]],.66);shape(ring(-.80,1.03,.11,.135),.66);shape([[-.72,.84],[-.42,1.22],[-.36,1.19],[-.62,.70]],.66);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('look',new THREE.Float32BufferAttribute(look,2));g.setIndex(ix);return g};

// Names are sewn on: eight squares in one picture, name above and amount below.
const lettering=()=>{const c=document.createElement('canvas');c.width=2048;c.height=2560;const x=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.format=THREE.LuminanceFormat;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;
  const font=s=>`800 semi-condensed ${s}px Anybody,"Arial Black",sans-serif`;
  // Try every way to break a name into lines and keep the one with the largest letters.
  const fit=name=>{const words=name.split(/\s+/),ways=[];let best=null;const go=(k,l)=>{if(k===words.length){ways.push(l);return}if(l.length<4)for(let j=k+1;j<=words.length;j++)go(j,[...l,words.slice(k,j).join(' ')])};go(0,[]);
    x.font=font(100);for(const l of ways){const s=Math.min(93000/Math.max(...l.map(s=>x.measureText(s).width)),430/(l.length*.96),215);if(!best||s>best.s+3)best={s,l}}return best};
  return {t,fit,write(list){x.fillStyle='#000';x.fillRect(0,0,2048,2560);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';
    list.forEach(([{s,l},amount],i)=>{const ox=(i%2)*1024+512,oy=(i>>1)*640,lh=s*.96,top=oy+230-(l.length-1)*lh/2;x.font=font(s);l.forEach((w,j)=>x.fillText(w,ox,top+j*lh,1000));x.font=font(150);x.fillText(amount,ox,oy+552,1000)});t.needsUpdate=true}}};

WORLDS.push({key:'balloons',label:'Balloons',bg:'#2b5f8c',fg:'#ffffff',on:'#17395a',make(el,P){
  el.classList.add('balloons');const hid=T.hide,again=was.hide===!hid&&performance.now()-was.at<60;
  const S=T.stage(el,{shadows:false}),{scene,cam,canvas,r:gl}=S;
  const N=P.sessions.length,data=new Float32Array(N*CELL*4),fleetT=new THREE.DataTexture(data,CELL,N,THREE.RGBAFormat,THREE.FloatType),grainT=new THREE.DataTexture(noise(),256,256);
  grainT.wrapS=grainT.wrapT=THREE.RepeatWrapping;grainT.magFilter=THREE.LinearFilter;grainT.minFilter=THREE.LinearMipmapLinearFilter;grainT.generateMipmaps=true;grainT.needsUpdate=true;
  const names=lettering(),RT=new THREE.WebGLRenderTarget(4,4,{depthBuffer:true});
  const U={time:{value:0},flip:{value:1},bank:{value:-30},sun:{value:new THREE.Vector3(.08,.066,-1).normalize()},eye:{value:new THREE.Vector3()},grain:{value:grainT},fleet:{value:fleetT},count:{value:N},names:{value:names.t},amounts:{value:1},mirror:{value:RT.texture},res:{value:new THREE.Vector2(1,1)}};
  const M=(v,f,o)=>new THREE.ShaderMaterial({uniforms:U,vertexShader:v,fragmentShader:f,extensions:{derivatives:true},...o});
  const add=(g,m,order=0)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=order;scene.add(o);return o};
  const many=(g,m,order)=>{g.setAttribute('id',new THREE.InstancedBufferAttribute(Float32Array.from({length:N},(_,i)=>i),1));g.instanceCount=N;return add(g,m,order)};
  const clothM=M(clothV,clothF,{side:THREE.DoubleSide}),basketM=M(basketV,basketF,{side:THREE.DoubleSide});
  const big=many(envelope(120,34),clothM),mid=many(envelope(36,16),clothM),low=many(envelope(14,9),clothM),far=many(envelope(12,9),clothM);
  const baskets=many(gondola(true),basketM),bits=many(gondola(false),basketM),fire=many(new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1.8,1.8)),M(fireV,fireF,{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),5);
  const dome=add(new THREE.SphereGeometry(1,32,16),M(skyV,skyF,{side:THREE.DoubleSide,depthWrite:false}),2);
  const landM=M(landV,landF,{side:THREE.DoubleSide}),ground=add(land(),landM),row=add(boat(),landM);
  const river=add(new THREE.PlaneGeometry(1600,520).rotateX(-Math.PI/2).translate(0,0,-SHORE+140),M(riverV,riverF),1);
  const fog=add(mists(),M(mistV,mistF,{transparent:true,depthWrite:false,side:THREE.DoubleSide}),3);

  // One balloon per session.
  const r0=seeded(913),fleet=P.sessions.map((s,i)=>{const c=T.color(P,s.k),top=i<6,q=quiet[(s.k*7+(s.k>>2))%quiet.length],A=top?c:q[0],w=top?cloth[c]:[q[1],q[0],q[1]];
    const f={s,i,k:s.k,top,seed:r0(),x:0,y:-30,z:-90,r:.01,vx:0,vy:0,vz:0,vr:0,yaw:0,burn:0,fire:0,next:1+r0()*9,wait:0,hover:0,pop:0,slot:-1,px:0,py:0,pr:0,row:s.rows};
    const put=(k,v)=>data.set(v,(i*CELL+k)*4),dark=rgb(w[1]);if(!top)for(let j=0;j<3;j++)dark[j]*=.66;
    put(2,[...rgb(A),top?[0,2,5,3,1,6][i]:Math.floor(r0()*7)]);put(3,[...rgb(w[0]),top?[24,24,20,24,20,20][i]:12]);put(4,[...dark,-1]);put(6,[...rgb(top?w[2]:['#dba262','#a0a85f','#6daab4'].includes(A)?'#24304a':w[2]),0]);return f});
  const byK=new Map(fleet.map(f=>[f.k,f]));let order=[],until=P.last,W=1,H=1,hz=.745,first=true,born=0,sel=null,over=null;
  const priced=P.cost>0,val=q=>ui.by==='cost'&&priced?q.c:q.t,money=q=>T.fmt(ui.by,ui.by==='cost'?q.c:q.t);
  const say=by=>by==='cost'&&!priced?`No prices here, so size still means tokens. ${T.press} one.`:by==='cost'?`Bigger balloons cost more. ${T.press} one.`:`Bigger balloons hold more tokens. ${T.press} one.`;
  const ui=T.calm(el,P,{say,change(){layout();goals()},show(d){until=d;goals()},
    day(){const d=T.stats(P)[ui.by==='cost'&&priced?'bigDayCost':'bigDay'];back();const on=new Set(d.rows.map(r=>r.s));lit=on;T.card({title:T.date(d.k,{weekday:'long',month:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`,items:T.sessionItems(d),close(){lit=null}})},
    session(){visit(ui.by==='cost'&&priced?fleet[0]:byK.get(T.stats(P).bigSession.k))}});
  let lit=null;const veil=T.el('div','veil',null,el),dates=T.el('div','dates',null,el),tags=T.el('div','tags',null,el),tip=T.el('div','tip',null,el);tip.hidden=true;

  // Where everybody flies. Days take neighbouring strips of the sky, as wide as their balloons need, so left to right is always the last day used.
  // Heights are free: the big ones find open sky first, then the small ones fill in around them. All in screen pixels at rest.
  let strips=new Map(),z0=80,gain=.7,K=300,top=1;
  const reach=[[0,0,1.03],[0,.95,.52],[0,1.95,.3]];
  // Balloons that would cover the words at the top are drawn smaller, all by the same factor. The rest of a very large flock flies as one long band, clear of the sun.
  const FLOCK=P.sessions.length>600;
  const layout=()=>{let k=1,over=arrange(k);while(over>30&&k>.45)over=arrange(k*=.92);ui.head.classList.toggle('over',over>2);sew();note();mark()};
  const arrange=shrink=>{const area=[W*.03,W*.97],phone=W<760,roof=phone?100:66,ground=H*hz,q=seeded(31+P.sessions.length),hr=ui.head.getBoundingClientRect(),box=[hr.left-10,0,Math.min(hr.right,hr.left+(phone?330:400))+14,hr.bottom+16];
    order=[...fleet].sort((a,b)=>val(b.s)-val(a.s));top=val(order[0].s);gain=N<20?.25:N<100?.6:.8;
    let sum=0;for(const f of order){f.v=Math.cbrt(val(f.s)/top);f.d=f.v/(1+gain*(1-f.v));sum+=f.d*f.d*1.25}
    K=Math.min(Math.sqrt((phone?.44:FLOCK?.5:.6)*W*(ground-roof)/sum),H*.47,W*.52)*shrink;z0=2*BIG*H/(K*TAN);
    const need=new Map(P.days.map(d=>[d.k,0]));for(const f of order){f.last=f.s.rows[f.s.rows.length-1].d;f.D=Math.max(5,f.d*K);need.set(f.last,need.get(f.last)+f.D**1.45)}
    let all=0;for(const v of need.values())all+=v;const floor=all*.12/need.size;all+=floor*need.size;const wide=P.days.map(d=>(need.get(d.k)+floor)/all),span=area[1]-area[0];
    // the biggest needs room to its side of the window's edge, or its neighbours in time would hide behind it
    {const i=P.days.findIndex(d=>d.k===order[0].last),least=Math.min(.62,order[0].D*(phone?.8:1.2)/span);if(wide[i]<least){const k=(1-least)/(1-wide[i]);wide.forEach((_,j)=>wide[j]*=k);wide[i]=least}}
    let x=area[0];strips=new Map();P.days.forEach((d,i)=>{const w=wide[i]*span;strips.set(d.k,[x,x+w]);x+=w});
    const put=[];let sunX=-999,sunY=0;const place=(f,n)=>{const R=f.D/2,[a0,b0]=strips.get(f.last),large=f.D>46;let a=a0+2,b=b0-2;if(b<a)a=b=(a0+b0)/2;const lo=clamp(a,b,R+10),hi=clamp(a,b,W-R-10);
      const cols=large?13:1,band=FLOCK&&f.D<16,rows=large?22:band?5:44,y0=roof+R*1.02,sink=n<1?(ground+H*.075):ground-R*(n<9?.0:.5)-6,y1=Math.max(y0+1,sink-R*2.25);let best=null;
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const x=cols>1?mix(Math.min(lo,hi),Math.max(lo,hi),(i+q()*.6)/cols):mix(Math.min(lo,hi),Math.max(lo,hi),q()),y=band?clamp(y0,y1,ground*(.60+.10*Math.sin(x/W*7+1)+(q()+q()+q()-1.5)*.36*(.2+.8*Math.min(1,Math.max(0,Math.min(x-area[0],area[1]-x))/W/.16)**.7))):mix(y0,y1,large?(j+.5*q())/rows:q());let c=0;
        if(band)c+=9*Math.max(0,1-Math.hypot(x-sunX,y-sunY)/76);
        for(const p of put){const side=Math.abs(x-p.lx),rise=y-p.ly;if(side>R+p.D/2+8||rise>R*1.1+p.D*1.2||rise<-R*2.4-p.D*.6)continue;if(!large&&p.D<16){const dd=Math.hypot(x-p.lx,y-p.ly),m=(p.D+f.D)*.9;if(dd<m)c+=(band?.12:.5)*(1-dd/m);continue}
          for(let g=0;g<3;g++)for(let q=0;q<3;q++){const h1=reach[g][1],r1=reach[g][2],h2=reach[q][1],r2=reach[q][2],dx=x-p.lx,dy=y+h1*R-p.ly-h2*p.D/2,m=r1*R+r2*p.D/2+(large?7:3),s=dx*dx+dy*dy;if(!large&&!h1&&s<(r2*p.D/2-R*.1)**2)c+=20;if(s<m*m){const o=(m-Math.sqrt(s))/(2*Math.min(r1*R,r2*p.D/2)+7);c+=(n<10&&p.n<10?30:10)*Math.min(1.3,o)**2+o}}}
        for(const [,h1,r1] of reach){const yy=y+h1*R,ex=Math.max(box[0]-x,0,x-box[2]),ey=Math.max(yy-box[3],0),d=Math.hypot(ex,ey),m=r1*R+6;if(d<m)c+=25*(m-d)/m+4}
        // the biggest sits a little low and off to one side; the rest prefer an easy arc
        if(n===0)c+=((x/W-(N<20?.70:.82))*4)**2+((y/H-.40)*3)**2;else if(large)c+=.5*Math.abs(y/ground-(.40+.3*Math.sin(n*2.4)))*(n<9?1:.5);else c+=2.2*Math.abs(y/ground-(.64+.13*Math.sin(x/W*7+1)))**1.3+7*Math.max(0,.27-y/ground);
        if(!best||c<best.c)best={c,x,y}}
      f.lx=best.x;f.ly=best.y;f.lf=(best.x-a0)/(b0-a0);f.n=n;put.push(f)};
    order.forEach((f,n)=>{if(FLOCK&&f.D<16&&sunX<0)sunrise();place(f,n);
      // once the big ones are up, each looks again for a better place among the others
      if(n===Math.min(13,order.length-1))for(let k=0;k<3;k++)for(let i=1;i<=n;i++){put.splice(put.indexOf(order[i]),1);place(order[i],i)}});
    // The sun comes up where the sky above the hills is open, and not behind the highest peak, so that it can be seen.
    function sunrise(){let best=1e9,bx=W/2,sy=ground-H*.2;for(let x=W*(phone?.2:.3);x<W*(phone?.8:.945);x+=W*.01){let c=Math.abs(x/W-.56)*.6+.8*Math.exp(-((((x-W/2)/H-.24)/.09)**2));for(const f of order){if(f.D<16)break;for(const [,h,rr] of reach){const d=Math.hypot(x-f.lx,sy-f.ly-h*f.D/2)-rr*f.D/2;if(d<58)c+=Math.min(1.5,(58-d)/60)*(rr<.6?.5:1)*Math.min(1,(f.D/70)**2)}}if(c<best){best=c;bx=x}}
      sunX=bx;sunY=sy;U.sun.value.set((bx-W/2)/H*TAN,.2*TAN,-1).normalize()}
    if(sunX<0)sunrise();
    let over=0;for(const f of order){if(f.D<40)break;for(const [,h,rr] of reach){const x=f.lx,y=f.ly+h*f.D/2;over=Math.max(over,rr*f.D/2-Math.hypot(Math.max(box[0]+10-x,0,x-box[2]+14),Math.max(y-box[3]+16,0)))}}return over};
  // Screen place at a depth to the world, in the resting view.
  const depth=v=>z0*(1+gain*(1-v)),wx=(px,z)=>(px-W/2)/H*TAN*z,wy=(py,z)=>EYE+(H*hz-py)/H*TAN*z;
  const goals=()=>{const now=until>=P.last;for(const f of fleet){let v=0,l=null;for(const q of f.s.rows){if(q.d>until)break;v+=val(q);l=q.d}
      f.live=l!==null;f.ax=f.ay=f.az=0;if(!f.live){f.gr=.001;f.gy=-16;f.gx??=0;f.gz??=-z0;f.gx=wx(f.lx,-f.gz);continue}
      const rel=Math.cbrt(v/top),z=depth(rel),[a,b]=strips.get(l),px=now?f.lx:clamp(f.D*.3,W-f.D*.3,mix(a,b,f.lf));f.day=l;f.sum=v;
      f.gz=-z;f.gx=wx(px,z);f.gy=Math.max(wy(f.ly,z),rel*BIG*2.12+.5);f.gr=Math.max(rel*BIG,2.5*z*TAN/H)}
    U.amounts.value=now?1:0};
  // Names go on the biggest balloons, as far as the letters come out large enough to read. A second balloon of the same name goes without.
  let sewn=[];const sew=()=>{const seen=new Set(),list=[],most=W<760?4:7;sewn=[];
    for(const f of order){f.slot=-1;const n=T.name(f.k),R=f.D/2;if(sewn.length>=most||R<(W<760?25:34)||seen.has(n))continue;
      // a name half hidden behind a nearer balloon is not worth sewing
      if(order.some(o=>o.n<f.n&&[-.62,0,.62].some(u=>Math.hypot(f.lx+u*R-o.lx,f.ly-R*.1-o.ly)<o.D*.49)))continue;
      const way=names.fit(n);if(way.s*R*.00164<(W<760?8.6:11))continue;seen.add(n);f.slot=sewn.length;sewn.push(f);list.push([way,money(f.s)])}
    names.write(list);for(const f of fleet)data[(f.i*CELL+4)*4+3]=f.slot};
  // Where few names could be sewn on, the next biggest carry theirs in small print under the basket.
  let notes=[];const note=()=>{tags.replaceChildren();notes=[];const want=W<760?3:4,boxes=[],hr=ui.head.getBoundingClientRect();
    for(const f of order.slice(0,want)){const n=T.name(f.k);if(f.slot>=0||f.D<26||sewn.some(o=>T.name(o.k)===n)||notes.some(o=>T.name(o.f.k)===n))continue;
      const e=T.el('div','',null,tags);T.el('b','',n,e);T.el('span','',money(f.s),e);const w=e.offsetWidth+8,h=e.offsetHeight,x=clamp(w/2+4,W-w/2-4,f.lx);
      const free=y=>y>hr.bottom+4&&y+h<H*hz-4&&!boxes.some(b=>Math.abs(b[0]-x)<(b[2]+w)/2&&Math.abs(b[1]-y)<h+4)&&!order.some(o=>o!==f&&Math.abs(o.lx-x)<w/2+o.D*.42&&y<o.ly+o.D*1.12&&y+h>o.ly-o.D*.5),low=f.D*1.13,high=-f.D*.56-h,dy=[low,high].find(d=>free(f.ly+d));
      if(dy===undefined){e.remove();continue}boxes.push([x,f.ly+dy,w]);e.classList.toggle('up',f.ly+dy<H*.34);notes.push({f,e,x,dy})}};
  // A few dates along the far bank.
  let marks=[];const yearOf=k=>T.date(k,{year:'numeric'}).slice(-4),mark=()=>{dates.replaceChildren();marks=[];const few=W<760?4:6,seen=[],days=[...P.days].filter(d=>order.some(f=>f.last===d.k)),gap=days.length<5?62:W<760?70:100,mid=d=>order.find(f=>f.last===d.k).lx;
    const offer=d=>{if(seen.length>=few)return;const edge=P.last-P.from>330?46:34;let x=clamp(edge,W-edge,mid(d));
      for(const f of order){if(f.D<60)break;const w=f.D*.115+27;if(f.ly+f.D*1.14>H*hz&&Math.abs(f.lx-x)<w)x=f.lx+w<W-34?f.lx+w:f.lx-w}
      if(seen.some(y=>Math.abs(y-x)<gap))return;seen.push(x);const e=T.el('span','',T.date(d.k,P.last-P.from>330&&!marks.some(m=>m.year===yearOf(d.k))?{year:'numeric'}:{}),dates);marks.push({e,x,year:yearOf(d.k)})};
    if(days.length)offer(days[days.length-1]);offer(days[0]);for(const d of [...days].sort((a,b)=>(strips.get(b.k)[1]-strips.get(b.k)[0])-(strips.get(a.k)[1]-strips.get(a.k)[0])))offer(d)};

  // The camera looks level, with the picture shifted instead of tilted, so balloons stay upright. zoom and px,py: a closer look at rest.
  const view={x:0,y:EYE,z:0,yaw:0,sx:0,sy:0},from={...view},goal={...view};let fly=1,zoom=1,zoomTo=1,ox=0,oy=0,oxTo=0,oyTo=0,swing=0,rise=0,vs=0,vr=0,arc=0,idle=0;
  const free=()=>{const phone=W<760,c=document.getElementById('card'),on=!c.hidden,h=on?c.offsetHeight:0;return phone?{x:.5,y:(96+(H-h-26))/2/H,h:Math.max(170,H-h-26-96),w:W}:{x:!on?.5:W>=1100?.44:(W-Math.min(380,W-32)-40)/2/W,y:.47,h:H-170,w:on?W-440:W}};
  const aim=()=>{if(sel){const a=free(),R=sel.gr,fit=Math.min(a.h*.80/3.25,a.w*.86/2.1),d=R*H/(TAN*fit),yaw=(sel.turn||0)+swing;
      goal.x=sel.gx+Math.sin(yaw)*d;goal.z=sel.gz+Math.cos(yaw)*d;goal.y=Math.max(2.2,sel.gy-R*1.25+rise*R*1.6);goal.yaw=yaw;
      goal.sx=a.x*2-1;const mid=(sel.gy-R*.58-goal.y)/d/TAN*2;goal.sy=1-2*a.y-mid;
    }else{const piv=z0*1.25;goal.x=swing*piv*.55;goal.z=piv-Math.sqrt(piv*piv-goal.x*goal.x);goal.yaw=Math.asin(goal.x/piv);goal.y=EYE+rise*14;goal.sx=0;goal.sy=1-2*hz}};
  const camera=dt=>{aim();if(fly<1){fly=Math.min(1,fly+dt/.9);const k=fly<.5?4*fly**3:1-(2-2*fly)**3/2;for(const q in view)view[q]=mix(from[q],goal[q],k);view.y+=arc*Math.sin(Math.PI*k)}else for(const q in view)view[q]=goal[q];
    const e=1-Math.exp(-dt*9);zoom=mix(zoom,zoomTo,e);ox=mix(ox,oxTo,e);oy=mix(oy,oyTo,e);
    cam.position.set(view.x,view.y,view.z);cam.rotation.set(0,view.yaw,0);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const p=cam.projectionMatrix.elements,f=2/TAN*zoom,near=.5,far=3200;p.fill(0);p[0]=f*H/W;p[5]=f;p[8]=-(view.sx*zoom+ox);p[9]=-(view.sy*zoom+oy);p[10]=-(far+near)/(far-near);p[11]=-1;p[14]=-2*far*near/(far-near);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();U.eye.value.copy(cam.position)};
  cam.updateProjectionMatrix=()=>{};
  // Where a point of the world falls on the window, in pixels, and its distance.
  const spot=(x,y,z)=>{const c=Math.cos(view.yaw),s=Math.sin(view.yaw),dx=x-view.x,dz=z-view.z,X=dx*c-dz*s,Z=-(dx*s+dz*c),f=2/TAN*zoom;return [W/2*(1+f*H/W*X/Z+view.sx*zoom+ox),H/2*(1-f*(y-view.y)/Z-view.sy*zoom-oy),Z]};
  const home=()=>{zoomTo=1;oxTo=oyTo=0};
  const leave=()=>{Object.assign(from,view);fly=T.reduced?1:0};
  const visit=f=>{if(!f?.live)return;const was=sel;sel=f;f.fire=1.5;f.pop=1;f.vy+=f.r*.6;swing=rise=vs=vr=0;zoomTo=1;oxTo=oyTo=0;hush();
    // Come in from the side where the sun peeks past the cloth and nothing stands in the way.
    let best=1e9;for(const t of [.10,-.13,.2,-.24,.02,.32,-.36]){const d=f.gr*7.2,cx=f.gx+Math.sin(t)*d,cz=f.gz+Math.cos(t)*d;let c=Math.abs(t);for(const o of fleet)if(o!==f&&o.live){const ax=f.gx-cx,az=f.gz-cz,k=clamp(0,1,((o.gx-cx)*ax+(o.gz-cz)*az)/(ax*ax+az*az)),gap=Math.hypot(o.gx-cx-ax*k,o.gz-cz-az*k,(o.gy-f.gy)*.7)-o.gr-f.gr*.75*k-.4;if(gap<0)c+=2+Math.min(3,-gap/f.gr)}if(c<best){best=c;f.turn=t}}
    room(f);const l=order.filter(q=>q.live),i=l.indexOf(f);card(f,l[i-1],l[i+1]);leave();arc=was?f.gr*.5:Math.min(5,f.gr*.8);};
  // Whoever floats between us and the one we visit drifts aside, so that a near one does not fill the window.
  const room=f=>{for(const o of fleet)o.ax=o.ay=o.az=0;if(!f)return;const d=f.gr*7.2,tx=-Math.sin(f.turn),tz=-Math.cos(f.turn);
    for(const o of fleet){if(o===f||!o.live)continue;const dx=o.gx-f.gx,dy=o.gy-f.gy,dz=o.gz-f.gz,k=1+(dx*tx+dz*tz)/d,far=dx*tz*-1+dz*tx;if(k<-.25||k>1.35)continue;const need=o.gr*1.08+f.gr*(.5+(o.gr>f.gr*1.3&&k<1.05?3.4:1.35)*Math.max(0,k)),now=Math.hypot(far,dy);if(now>=need||Math.abs(far)>=need)continue;
      const push=(Math.sqrt(Math.max(0,need*need-Math.min(need,Math.abs(dy))**2*.5))-Math.abs(far))*(far<0?-1:1);if(push*far<0)continue;o.ax=-tz*push;o.az=tx*push}};
  const card=(f,p,n)=>{const q=ui.now.sessions.find(s=>s.k===f.k)||f.s;let mine=true;const go=o=>o&&(()=>{mine=false;visit(o)});T.card({title:T.full(f.k),sub:`${T.tok(q.t)} tokens, ${T.usd(q.c)} at API prices`,items:q.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),prev:go(p)||null,next:go(n)||null,close(){if(sel===f)back()}})};
  const back=()=>{if(!sel)return;sel=null;room();swing=rise=vs=vr=0;leave();arc=0;};
  const hush=()=>{over=null;tip.hidden=true;canvas.style.cursor=''};

  const pick=(x,y)=>{let best=null,d=1e9;for(const f of fleet){if(!f.live||f.pr<=0)continue;const pad=Math.max(0,11-f.pr),R=f.pr+pad,dx=x-f.px,dy=y-f.py,in_=dx*dx+dy*dy<R*R||Math.abs(dx)<R*mix(.8,.22,clamp(0,1,(dy/f.pr-.6)/1))&&dy>0&&dy<f.pr*2.2;if(!in_)continue;const z=f.pz+(pad?Math.hypot(dx,dy)/f.pr*2:0);if(z<d){d=z;best=f}}return best};
  const hover=(x,y)=>{const f=pick(x,y);if(f!==over){over=f;canvas.style.cursor=f?'pointer':'';if(f){f.fire=Math.max(f.fire,.5);tip.replaceChildren();T.el('b','',T.full(f.k),tip);T.el('span','',`${ui.by==='cost'?priced?T.usd(f.sum):T.usd(0):T.tok(f.sum)+' tokens'}, last used ${T.date(f.day)}`,tip)}}
    tip.hidden=!f||f===sel;if(!tip.hidden){tip.w=tip.offsetWidth;tip.h=tip.offsetHeight;hang()}};
  // The tip hangs under the basket and goes along with it.
  const hang=()=>{if(tip.hidden)return;const f=over,R=f.pr,y=f.py+R*2.24+8;tip.style.transform=`translate(${clamp(8,W-tip.w-8,f.px-tip.w/2).toFixed(1)}px,${(y+tip.h>H-8?Math.max(64,f.py-R-tip.h-10):y).toFixed(1)}px)`};
  const touches=new Map();let drag=null,pinch=null;
  const zoomAt=(k,x,y)=>{const nx=x/W*2-1,ny=1-y/H*2,z=clamp(1,7,zoomTo*k),q=z/zoomTo;if(sel)return;
    // keep what is under the pointer where it is: screen = zoom*(world+shift)+pan
    oxTo=nx-(nx-oxTo)*q;oyTo=ny-(ny-oyTo)*q;zoomTo=z;const m=z-1;oxTo=clamp(-m,m,oxTo);oyTo=clamp(-m,m,oyTo);if(z===1)oxTo=oyTo=0};
  const on=(t,f,o)=>canvas.addEventListener(t,f,o);
  on('pointerdown',e=>{skip();try{canvas.setPointerCapture(e.pointerId)}catch{}touches.set(e.pointerId,[e.clientX,e.clientY]);drag={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,far:0};if(touches.size===2){const [a,b]=[...touches.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);drag.far=99}vs=vr=0});
  on('pointermove',e=>{const x=e.clientX,y=e.clientY;if(!drag||!touches.has(e.pointerId)){if(e.pointerType!=='touch')hover(x,y);return}
    touches.set(e.pointerId,[x,y]);if(touches.size===2){const [a,b]=[...touches.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>5)zoomAt(d/pinch,(a[0]+b[0])/2,(a[1]+b[1])/2);pinch=d;return}
    const dx=x-drag.x,dy=y-drag.y;drag.x=x;drag.y=y;drag.far=Math.max(drag.far,Math.hypot(x-drag.x0,y-drag.y0));if(drag.far<6)return;hush();canvas.style.cursor='grabbing';turn(dx,dy)});
  const turn=(dx,dy)=>{if(zoomTo>1.02&&!sel){const m=zoomTo-1;oxTo=clamp(-m,m,oxTo+dx/W*2);oyTo=clamp(-m,m,oyTo-dy/H*2);return}
    const k=sel?2.6/W:1.5/W;vs=-dx*k*60*.5+vs*.5;vr=dy/H*1.6*60*.5+vr*.5;swing-=dx*k;rise+=dy/H*1.6;limit()};
  const limit=()=>{const m=sel?.95:.62,a=sel?-.35:-.3,b=sel?.8:1;if(swing<-m||swing>m)vs=0;if(rise<a||rise>b)vr=0;swing=clamp(-m,m,swing);rise=clamp(a,b,rise)};
  const up=e=>{const d=drag;touches.delete(e.pointerId);if(touches.size)return;drag=pinch=null;canvas.style.cursor='';if(!d||e.type==='pointercancel')return;if(d.far<6){vs=vr=0;const f=pick(e.clientX,e.clientY);if(f&&f!==sel)visit(f);else if(f)f.fire=1.5;else if(sel)T.close();else home()}};
  on('pointerup',up);on('pointercancel',up);on('pointerleave',()=>{if(!drag)hush()});on('wheel',e=>{e.preventDefault();hush();zoomAt(Math.exp(-e.deltaY*.0016),e.clientX,e.clientY)},{passive:false});
  // Opening: mist fills the valley, the balloons rise out of it on the far bank and come to us while it sinks. Any press shows the finished picture.
  const skip=()=>{if(born<3){born=3;for(const f of fleet)f.wait=0}};
  const start=()=>{first=false;for(const f of fleet){const R=f.gr;f.x=f.gx;f.z=f.gz;f.r=f.gr;f.y=f.gy;f.vx=f.vy=f.vz=f.vr=0}
    if(T.reduced||again){born=3;return}for(const f of fleet){const far=(SHORE-12-f.seed*70)/-f.gz;f.x*=far;f.z*=far;f.y=f.gr*(1.2+f.seed*.5);f.wait=.1+.6*(f.lx/W)+f.seed*.3;f.fire=1.1+f.wait}};
  const step=dt=>{const t=U.time.value,calm=T.reduced;
    for(const f of fleet){f.wait-=dt;const hot=f===over||lit?.has(f.k);f.hover=mix(f.hover,hot?1:0,1-Math.exp(-dt*(hot?16:4)));f.pop*=Math.exp(-dt*3);
      if(calm){f.x=f.gx+f.ax;f.y=f.gy;f.z=f.gz+f.az;f.r=f.gr;f.burn=mix(f.burn,hot?1:.0,.3)}
      else{if(f.wait<=0){const w=3.1+.5*f.seed,k=w*w,c=2*w*(born<4?.8:.9);f.vx+=((f.gx+f.ax-f.x)*k-f.vx*c)*dt;f.vy+=((f.gy+f.hover*Math.min(f.gr*.42,-f.z*TAN*.036)-f.y)*k-f.vy*c)*dt;f.vz+=((f.gz+f.az-f.z)*k-f.vz*2.*w)*dt;f.vr+=((f.gr-f.r)*k*2-f.vr*c*1.4)*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.r=Math.max(.001,f.r+f.vr*dt)}
        f.next-=dt;if(f.next<0){f.next=5+f.seed*7+4*Math.sin(t+f.seed*9);f.fire=.55+f.seed*.7}
        f.fire-=dt;const go=f.fire>0||hot;f.burn=mix(f.burn,go?(hot?1:.85):0,1-Math.exp(-dt*(go?16:4.5)))}
      const o=f.i*CELL*4,s=f.seed*50,m=calm?0:1,bob=m*Math.sin(t*(.45+.2*f.seed)+s)*.07*f.r;
      const b=f===sel&&!calm?0:1;f.wy=f.y+bob*b;data[o]=f.x+m*Math.sin(t*.23+s*2)*.06*f.r*b;data[o+1]=f.wy;data[o+2]=f.z;data[o+3]=f.r;
      const face=Math.atan2(view.x-f.x,view.z-f.z);data[o+4]=f.slot>=0||f===sel?face+m*Math.sin(t*.21+s)*.10:s+m*t*.05*(f.seed-.5);data[o+5]=m*(Math.sin(t*.6+s)*.018+f.hover*.03*Math.sin(t*5));data[o+6]=m*Math.cos(t*.47+s)*.018;data[o+7]=f.burn;data[o+20]=0;data[o+21]=f.hover;data[o+22]=f.pop*Math.sin(f.pop*9);data[o+23]=f.seed}
    fleetT.needsUpdate=true;const sx=U.sun.value;row.position.set(-sx.x/sx.z*30+(W<760?-.4:sx.x>.3?-1.4:1.2),.02*Math.sin(t*.8)*(calm?0:1),-30);row.scale.setScalar(.62);row.rotation.z=calm?0:.015*Math.sin(t*.7)};
  // Near balloons get fine cloth and full rigging, the far flock a simple shape.
  const sort=()=>{const L=[big,mid,low,far,baskets,bits,fire],n=[0,0,0,0,0,0,0],ids=L.map(m=>m.geometry.attributes.id.array);const give=(k,i)=>{ids[k][n[k]++]=i};
    for(const f of fleet){if(f.r<.002){f.pr=0;continue}const [x,y,z]=spot(f.x,f.wy,f.z);f.px=x;f.py=y;f.pz=z;const R=f.pr=z>.6?f.r/z/TAN*zoom*H:0;if(R<=0||x<-R*1.3||x>W+R*1.3||y>H+R*3||y<-R*1.3){if(R<=0)continue;if(f.wy<EYE+f.r*2.4+f.pz*.16)give(3,f.i);continue}
      give(R>70&&n[0]<9?0:R>17?1:2,f.i);give(R>48&&n[4]<12?4:5,f.i);give(3,f.i);if(f.burn>.02)give(6,f.i)}
    L.forEach((m,k)=>{m.geometry.instanceCount=n[k];m.visible=n[k]>0;m.geometry.attributes.id.needsUpdate=true})};
  const captions=()=>{const show=!sel&&zoom<1.02&&Math.abs(swing)<.12&&rise<.25&&rise>-.2,busy=sel||zoomTo>1.05||Math.abs(swing)>.22||rise>.35;
    ui.head.classList.toggle('away',!!busy);veil.classList.toggle('on',!!(sel||zoomTo>1.05));const calm=show&&until>=P.last&&Math.abs(swing)<.02&&Math.abs(rise)<.02;dates.classList.toggle('away',!show);tags.classList.toggle('away',!calm||born<2.6&&!T.reduced);if(!show)return;for(const {f,e,x,dy} of notes)e.style.transform=`translate(${(x+f.px-f.lx).toFixed(1)}px,${(f.py+dy).toFixed(1)}px) translate(-50%,0)`;for(const m of marks){const z=SHORE,[x,yy]=spot(wx(m.x,z),0,-z);m.e.style.transform=`translate(${x.toFixed(1)}px,${(yy+5).toFixed(1)}px) translate(-50%,0)`}};
  const draw=()=>{far.visible=true;big.visible=mid.visible=low.visible=false;const B=big.geometry.instanceCount,Mi=mid.geometry.instanceCount,Lo=low.geometry.instanceCount,h=spot(view.x-Math.sin(view.yaw)*900,0,view.z-Math.cos(view.yaw)*900)[1];
    const top=clamp(0,1,1-h/H+.03);if(top>.01){river.visible=fog.visible=false;U.flip.value=-1;RT.scissorTest=true;RT.scissor.set(0,0,RT.width,Math.ceil(RT.height*top));gl.setRenderTarget(RT);gl.render(scene,cam);gl.setRenderTarget(null);U.flip.value=1;river.visible=fog.visible=true}
    far.visible=false;big.visible=B>0;mid.visible=Mi>0;low.visible=Lo>0;gl.render(scene,cam)};
  gl.setClearColor(0x2b5f8c,1);
  return {size(w,h){const same=w===W&&h===H;W=w;H=h;hz=w<760?.76:.745;S.size(w,h);gl.getDrawingBufferSize(U.res.value);const k=.6;RT.setSize(Math.ceil(U.res.value.x*k),Math.ceil(U.res.value.y*k));if(same)return;layout();goals();if(!first&&born>=3)for(const f of fleet){f.x=f.gx;f.y=f.gy;f.z=f.gz;f.r=f.gr;f.vx=f.vy=f.vz=f.vr=0}},
    key(e,down){if(!down)return;skip();if(ui.key(e))return;const s={ArrowLeft:-1,ArrowRight:1}[e.key];if(s){e.preventDefault();const l=order.filter(q=>q.live),i=sel?l.indexOf(sel)+s:s>0?0:l.length-1;visit(l[clamp(0,l.length-1,i)])}
      else if(!sel&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();rise+=e.key==='ArrowUp'?.15:-.15;limit()}else if(e.key==='Escape')home()},
    frame(dt){if(first)start();U.time.value+=T.reduced?0:dt;born+=dt;U.bank.value=mix(26,-34,1-(1-clamp(0,1,(born-.15)/2.7))**2.4);ui.frame(dt);
      if(!drag){swing+=vs*dt;rise+=vr*dt;const k=Math.exp(-dt*3.2);vs*=k;vr*=k;limit();
        // left alone for a while, the view floats back to where it began
        idle+=dt;if(!sel&&idle>4){const b=Math.exp(-dt*1.1);swing*=b;rise*=b}}else idle=0;
      camera(dt);step(dt);sort();hang();captions();draw()},
    probe:()=>fleet.map(f=>({k:f.k,t:f.s.t,c:f.s.c,last:f.last,x:f.x,y:f.y,z:f.z,r:f.r,px:f.px,py:f.py,pr:f.pr,live:f.live?1:0,seen:pick(f.px,f.py)===f||[0,1,2,3,4,5,6,7].some(i=>pick(f.px+Math.cos(i*.785)*f.pr*.8,f.py+Math.sin(i*.785)*f.pr*.8)===f)?1:0,name:f.slot>=0?1:0})),
    destroy(){was={hide:hid,at:performance.now()};ui.destroy();el.classList.remove('balloons');for(const t of [fleetT,grainT,names.t,RT])t.dispose();S.destroy()}};
}});
let was={};   // when this world was last closed, and whether names were hidden then: the arrival is not repeated for that switch
}
