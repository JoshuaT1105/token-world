// Aquarium: open water. Every session is a sea creature and the volume of its body is its tokens.
{
// ---------- shapes: each animal is a few smooth skins laid over rings of points, about 1 long, nose towards +x ----------
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// A smooth line through [position, value] pairs that never overshoots. round: a blunt start instead of a needle.
const curve=(k,round)=>{const n=k.length,x=k.map(p=>round?Math.sqrt(p[0]):p[0]),y=k.map(p=>p[1]),d=[],m=[];
  for(let i=0;i<n-1;i++)d.push((y[i+1]-y[i])/(x[i+1]-x[i]));
  for(let i=0;i<n;i++)m.push(i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]));
  return v=>{if(round)v=Math.sqrt(Math.max(0,v));if(v<=x[0])return y[0];if(v>=x[n-1])return y[n-1];let i=0;while(v>x[i+1])i++;const h=x[i+1]-x[i],t=(v-x[i])/h,u=t*t,w=u*t;return (2*w-3*u+1)*y[i]+(w-2*u+t)*h*m[i]+(3*u-2*w)*y[i+1]+(w-u)*h*m[i+1]}};
const BODY=.75,FIN=.79;   // the painted sheet: the body uses the first part, fins the last strip (upper side left, under side right)
class Skin{
  constructor(){this.p=[];this.uv=[];this.a=[];this.h=[];this.i=[];this.root=[];this.vol=0}
  // rings: arrays of points. info(r,j) gives [u,v, kind,chord,span,side]; root(r): how much a fin's shading melts into the body
  wrap(rings,info,{hinge=[0,0,0,0],solid=true,root}={}){
    const base=this.p.length/3,M=rings[0].length,tri=[],add=(q,n,w)=>{this.p.push(...q);this.uv.push(n[0],n[1]);this.a.push(n[2],n[3],n[4],n[5]);this.h.push(...hinge);this.root.push(w)};
    rings.forEach((g,r)=>g.forEach((q,j)=>add(q,info(r,j),root?root(r):0)));
    const at=(r,j)=>base+r*(M)+(j%M);
    for(let r=0;r<rings.length-1;r++)for(let j=0;j<M;j++)tri.push(at(r,j),at(r+1,j),at(r+1,j+1),at(r,j),at(r+1,j+1),at(r,j+1));
    for(const [r,f] of [[0,1],[rings.length-1,0]]){const c=this.p.length/3,g=rings[r];add([0,1,2].map(k=>g.reduce((a,q)=>a+q[k],0)/M),info(r,M>>2),root?root(r):0);for(let j=0;j<M;j++)f?tri.push(c,at(r,j),at(r,j+1)):tri.push(c,at(r,j+1),at(r,j))}
    let v=0;const P=k=>[this.p[k*3],this.p[k*3+1],this.p[k*3+2]];
    for(let k=0;k<tri.length;k+=3){const [a,b,c]=[P(tri[k]),P(tri[k+1]),P(tri[k+2])];v+=(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6}
    if(v<0)for(let k=0;k<tri.length;k+=3)[tri[k+1],tri[k+2]]=[tri[k+2],tri[k+1]];
    if(solid)this.vol+=Math.abs(v);for(const t of tri)this.i.push(t);return this}
  // A body: how far it reaches up, down and sideways at each step from nose to tail
  body({n=48,m=24,top,bot,wid,mid=[[0,0],[1,0]],sq=1,x0=.5,len=1,kind=0,main=true}){
    const A=curve(top,1),B=curve(bot,1),W=curve(wid,1),C=curve(mid),S=r=>{const k=r/n;return k*k*(1.7-.7*k)},rings=[];
    if(main)Object.assign(this,{top:s=>C(s)+A(s),bot:s=>C(s)-B(s),side:W,mid:C});
    for(let r=0;r<=n;r++){const s=S(r),g=[];for(let j=0;j<m;j++){const a=j/m*TAU,c=Math.cos(a),q=Math.sin(a),e=v=>Math.sign(v)*Math.abs(v)**sq;g.push([x0-s*len,C(s)+(q>0?A(s):B(s))*e(q),W(s)*e(c)])}rings.push(g)}
    return this.wrap(rings,(r,j)=>{const a=j/m;return [S(r),BODY*Math.min(1,2*Math.min(Math.abs(a-.25),Math.abs(a-1.25))),kind,0,0,0]})}
  // A fin: a thin wing. le and te: its front and back edge along the span. ang turns the span around the body, curl bends it.
  fin({at,span,ang=0,curl=0,le,te,thick=.012,kind=1,n=12,m=10,swing=0,dirx=0,flare=1,side=1}){
    const L=curve(le),R=curve(te),rings=[],st=[],both=Math.abs(Math.sin(ang))>.95;let y=0,z=0,x=0;
    for(let r=0;r<=n;r++){const v=1-(1-r/n)**1.35,p=r?st[r-1].v:0,a=ang+curl*(v+p)/2;y+=Math.sin(a)*(v-p)*span;z+=Math.cos(a)*(v-p)*span;x+=dirx*(v-p)*span;st.push({v,y,z,x,a:ang+curl*v})}
    for(const s of st){const c0=L(s.v)-R(s.v),fl=flare*Math.exp(-s.v*11),f=L(s.v)+c0*.3*fl,b=R(s.v)-c0*.25*fl,c=f-b,g=[],th=thick*Math.sqrt(Math.max(.015,1-s.v**2.4))*(1+2.2*fl);
      for(let j=0;j<m;j++){const t=j/m*TAU,u=(1+Math.cos(t))/2,h=Math.sin(t)*th*(.5+.8*Math.sqrt(u))*Math.min(1,c/.03+.1);g.push([at[0]+s.x+b+c*u,at[1]+s.y+h*Math.cos(s.a),at[2]+s.z-h*Math.sin(s.a)])}
      rings.push(g)}
    return this.wrap(rings,(r,j)=>{const t=j/m*TAU,u=(1+Math.cos(t))/2,up=both||Math.sin(t)*side>=-.01;return [(up?.01:.51)+.48*st[r].v,FIN+.2*u,kind,u,st[r].v,up?1:-1]},{hinge:[...at,swing],root:r=>Math.max(flare,.8)*sm(.2,.02,st[r].v)})}
  pair(o){this.fin(o);const {at,ang=0,curl=0}=o;return this.fin({...o,at:[at[0],at[1],-at[2]],ang:Math.PI-ang,curl:-curl,swing:-(o.swing||0),side:-1})}
  // A fin standing on the back (up=1) or belly (up=-1) from s0 to s1; sweep: how far the tip trails
  crest({s0,s1,h,up=1,sweep=.3,thick=.008,n=16,m=8,kind=3,sink=.01,tone=1}){
    const H=curve(h),rings=[];
    for(let r=0;r<=n;r++){const u=r/n,s=s0+(s1-s0)*u,b=up>0?this.top(s)-sink:this.bot(s)+sink,k=H(u)+sink,g=[];
      for(let j=0;j<m;j++){const a=j/m*TAU,v=(1-Math.cos(a))/2;g.push([.5-s-sweep*k*v,b+up*k*v,Math.sin(a)*thick*(1.15-v+1.4*Math.exp(-v*9))*Math.min(1,k/.02)])}rings.push(g)}
    return this.wrap(rings,(r,j)=>{const v=(1-Math.cos(j/m*TAU))/2;return [.01+.48*v*tone,FIN+.2*(1-r/n),kind,1-r/n,v,1]})}
  ball(c,r,kind,n=8,m=10,sq=[1,1,1]){const rings=[];for(let i=0;i<=n;i++){const a=.02+(Math.PI-.04)*i/n,g=[];for(let j=0;j<m;j++){const b=j/m*TAU;g.push([c[0]+Math.sin(a)*Math.cos(b)*r*sq[0],c[1]+Math.sin(a)*Math.sin(b)*r*sq[1],c[2]+Math.cos(a)*r*sq[2]])}rings.push(g)}
    return this.wrap(rings,(i,j)=>{const a=Math.PI*i/n,b=j/m*TAU;return [Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),kind,0,0,Math.sign(c[2])]},{solid:false})}
  // Lift the tail: everything behind a is laid along a spine that curls up to an angle. A turn, not a stretch, so the volume stays.
  arch(a,angle){const mesh=()=>{let v=0;const p=this.p,t=this.i;for(let k=0;k<t.length;k+=3){const [i,j,l]=[t[k]*3,t[k+1]*3,t[k+2]*3];v+=(p[i]*(p[j+1]*p[l+2]-p[j+2]*p[l+1])-p[i+1]*(p[j]*p[l+2]-p[j+2]*p[l])+p[i+2]*(p[j]*p[l+1]-p[j+1]*p[l]))/6}return v},was=mesh(),N=120,X=[.5-a],Y=[0],at=q=>angle*(q/(1-a))**1.6,h=.8/N;
    for(let i=1;i<=N;i++){const t=at((i-.5)*h);X.push(X[i-1]-Math.cos(t)*h);Y.push(Y[i-1]+Math.sin(t)*h)}
    const lay=(p,i)=>{const q=.5-p[i]-a;if(q<=0)return;const u=Math.min(N-1e-6,q/h),k=Math.floor(u),t=at(q),y=p[i+1];p[i]=X[k]+(X[k+1]-X[k])*(u-k)+Math.sin(t)*y;p[i+1]=Y[k]+(Y[k+1]-Y[k])*(u-k)+Math.cos(t)*y};
    for(let i=0;i<this.p.length;i+=3)lay(this.p,i);for(let i=0;i<this.h.length;i+=4)lay(this.h,i);for(let i=0;i<this.root.length;i++)if(this.p[i*3]<.5-a)this.root[i]=0;
    this.vol*=mesh()/was;return this}
  eyes(x,y,z,r,flat=.5){return this.ball([x,y,z],r,2,8,12,[1,1,flat]).ball([x,y,-z],r,2,8,12,[1,1,flat])}
}
const fork=(k,half,sweep,n=10,m=8,c=.06)=>{for(const s of [1,-1])k.fin({at:[-.475,s*.004,0],span:half,ang:s*Math.PI/2,dirx:-sweep,le:[[0,.02],[.5,.012],[1,-.014]],te:[[0,-c],[.3,-c*.86],[.7,-c*.8],[1,-.022]],thick:.006,kind:4,n,m,flare:.4})};
const SPECIES={
  whale(){const k=new Skin();   // humpback: deep pleated throat, long arms, a slim tail
    k.body({n:88,m:48,top:[[0,0],[.02,.017],[.08,.036],[.18,.062],[.3,.086],[.42,.096],[.56,.086],[.7,.06],[.84,.032],[.94,.018],[1,.003]],bot:[[0,0],[.015,.03],[.06,.07],[.14,.108],[.25,.13],[.38,.122],[.54,.09],[.7,.054],[.84,.029],[.94,.017],[1,.003]],wid:[[0,0],[.015,.036],[.06,.066],[.15,.096],[.28,.116],[.4,.112],[.55,.086],[.7,.052],[.84,.024],[.94,.015],[1,.006]],mid:[[0,-.004],[.2,0],[.6,.004],[1,.01]],sq:.96});
    k.crest({s0:.6,s1:.75,h:[[0,0],[.35,.016],[.62,.036],[.78,.024],[1,0]],sweep:.8,thick:.011,n:22,m:10,tone:.3});
    k.pair({at:[.222,-.034,.07],span:.34,ang:-.95,curl:.5,dirx:-.5,le:[[0,.012],[.09,.046],[.17,.053],[.27,.046],[.38,.047],[.5,.035],[.62,.035],[.75,.02],[.87,.012],[.95,-.004],[1,-.024]],te:[[0,-.014],[.09,-.032],[.17,-.037],[.3,-.034],[.6,-.034],[.85,-.038],[1,-.036]],thick:.0145,n:30,m:16,swing:.4,flare:.22});
    k.pair({at:[-.485,.01,.0],span:.2,ang:.1,curl:-.16,dirx:-.12,le:[[0,.13],[.05,.085],[.13,.06],[.4,.034],[.7,-.004],[.9,-.038],[1,-.072]],te:[[0,-.02],[.08,-.042],[.25,-.064],[.5,-.066],[.8,-.066],[1,-.078]],thick:.0135,kind:4,n:28,m:12,flare:.12});
    k.arch(.42,.8);return k.eyes(.283,-.012,.1075,.0098,.6)},
  whaleshark(){const k=new Skin();
    k.body({n:76,m:40,top:[[0,0],[.01,.024],[.05,.038],[.14,.055],[.3,.076],[.45,.076],[.6,.058],[.78,.032],[.92,.018],[1,.013]],bot:[[0,0],[.01,.024],[.05,.044],[.15,.064],[.3,.077],[.45,.071],[.6,.05],[.78,.027],[.92,.016],[1,.012]],wid:[[0,0],[.006,.06],[.04,.086],[.14,.096],[.3,.094],[.45,.08],[.6,.056],[.78,.029],[.92,.019],[1,.009]],mid:[[0,.004],[1,.01]],sq:.9});
    k.crest({s0:.45,s1:.6,h:[[0,0],[.3,.05],[.55,.088],[.75,.05],[1,0]],sweep:.62,thick:.01,n:20,m:10}).crest({s0:.72,s1:.785,h:[[0,0],[.45,.028],[1,0]],sweep:.7,thick:.006}).crest({s0:.74,s1:.8,h:[[0,0],[.45,.024],[1,0]],up:-1,sweep:.7,thick:.006});
    k.pair({at:[.235,-.042,.07],span:.23,ang:-.36,curl:.22,dirx:-.55,le:[[0,.058],[.5,.038],[.85,.012],[1,-.03]],te:[[0,-.05],[.4,-.034],[.8,-.03],[1,-.036]],thick:.013,n:20,m:12,swing:.13,flare:.3}).pair({at:[-.13,-.042,.04],span:.07,ang:-.7,dirx:-.5,le:[[0,.025],[1,-.02]],te:[[0,-.025],[1,-.026]],thick:.006,n:8});
    k.fin({at:[-.47,.014,0],span:.215,ang:Math.PI/2,dirx:-.74,le:[[0,.045],[.5,.024],[.85,.004],[1,-.022]],te:[[0,-.035],[.3,-.042],[.8,-.026],[1,-.028]],thick:.01,kind:4,n:20}).fin({at:[-.47,.0,0],span:.12,ang:-Math.PI/2,dirx:-.4,le:[[0,.04],[.6,.018],[1,-.02]],te:[[0,-.04],[.4,-.03],[1,-.026]],thick:.009,kind:4,n:14});
    return k.eyes(.45,-.004,.0855,.0078)},
  manta(){const k=new Skin(),n=72,m=28,S=.98,le=curve([[0,.4],[.1,.43],[.17,.41],[.3,.31],[.55,.13],[.8,-.06],[.94,-.19],[1,-.26]]),te=curve([[0,-.5],[.08,-.49],[.18,-.42],[.35,-.3],[.6,-.21],[.85,-.22],[1,-.272]]),th=curve([[0,.125],[.12,.112],[.25,.07],[.5,.034],[.8,.015],[1,.004]]),R=[];
    const V=r=>-Math.cos(r/n*Math.PI);
    for(let r=0;r<=n;r++){const v=V(r),a=Math.abs(v),f=le(a),b=te(a),g=[];for(let j=0;j<m;j++){const t=j/m*TAU,u=(1+Math.cos(t))/2,h=Math.sin(t)*th(a)*(.42+.95*Math.sqrt(u)*(1.25-.55*u));g.push([b+(f-b)*u,h*(h>0?1.15:.85),v*S])}R.push(g)}
    // painted flat: x along the sheet, distance from the middle across, upper side in the first half
    k.wrap(R,(r,j)=>{const t=j/m*TAU,u=(1+Math.cos(t))/2,a=Math.abs(V(r)),x=te(a)+(le(a)-te(a))*u,up=Math.sin(t)>=-.01;return [.5-x,(up?.01:.385)+.355*a,0,u,a,up?1:-1]});
    k.top=()=>.06;k.bot=()=>-.05;k.mid=()=>0;k.side=()=>.2;
    k.pair({at:[.37,-.004,.135],span:.17,ang:-.75,curl:-.3,dirx:1.0,le:[[0,.045],[.6,.03],[1,-.004]],te:[[0,-.05],[.6,-.03],[1,-.02]],thick:.016,n:14,m:10,flare:.3});
    k.body({n:18,m:8,top:[[0,.014],[.3,.008],[1,.0015]],bot:[[0,.012],[.3,.008],[1,.0015]],wid:[[0,.014],[.3,.008],[1,.0015]],mid:[[0,.01],[1,.02]],x0:-.45,len:.8,kind:5,main:false});
    return k.eyes(.345,.016,.17,.0155)},
  sunfish(){const k=new Skin();   // a coin of a fish that ends where the tail should begin
    k.body({n:46,m:36,top:[[0,0],[.02,.055],[.1,.15],[.25,.265],[.45,.35],[.62,.365],[.8,.32],[.93,.255],[1,.18]],bot:[[0,0],[.02,.055],[.1,.155],[.25,.275],[.45,.36],[.62,.37],[.8,.32],[.93,.255],[1,.18]],wid:[[0,0],[.02,.06],[.1,.125],[.25,.19],[.45,.205],[.65,.155],[.85,.075],[.96,.032],[1,.012]],sq:.96});
    for(const s of [1,-1])k.fin({at:[-.25,s*.27,0],span:.5,ang:s*Math.PI/2,dirx:-.34,le:[[0,.15],[.4,.09],[.85,.03],[1,-.024]],te:[[0,-.14],[.4,-.08],[.8,-.055],[1,-.034]],thick:.022,kind:6,n:24,m:12});
    const g=[];for(let r=0;r<=26;r++){const v=r/26*2-1,y=v*.33,e=.06+.045*Math.sqrt(Math.max(0,1-v*v))+.012*Math.cos(v*19),q=[];for(let j=0;j<10;j++){const t=j/10*TAU,u=(1-Math.cos(t))/2;q.push([-.4-(e+.05)*u,y,Math.sin(t)*.018*(1.1-u)])}g.push(q)}
    k.wrap(g,(r,j)=>[.01+.48*(1-Math.cos(j/10*TAU))/2,FIN+.2*(r/26),4,0,(1-Math.cos(j/10*TAU))/2,1]);
    k.pair({at:[.07,-.02,.183],span:.17,ang:-.55,curl:-.35,dirx:-.6,le:[[0,.02],[.5,.05],[1,.0]],te:[[0,-.035],[.5,-.05],[1,-.01]],thick:.008,n:12,swing:.6,flare:.4});
    return k.eyes(.34,.06,.146,.036,.42)},
  turtle(){const k=new Skin();
    k.body({n:44,m:44,top:[[0,0],[.03,.05],[.15,.12],[.35,.172],[.55,.165],[.8,.092],[.95,.032],[1,.006]],bot:[[0,0],[.03,.035],[.15,.062],[.5,.075],[.85,.045],[1,.006]],wid:[[0,0],[.02,.13],[.1,.25],[.3,.35],[.48,.36],[.7,.28],[.88,.145],[.97,.05],[1,.012]],sq:.84,mid:[[0,0],[1,-.01]]});
    k.body({n:24,m:20,top:[[0,0],[.06,.04],[.25,.075],[.45,.074],[.7,.052],[1,.05]],bot:[[0,0],[.06,.034],[.25,.056],[.45,.058],[.7,.05],[1,.05]],wid:[[0,0],[.06,.036],[.25,.066],[.45,.072],[.7,.055],[1,.07]],mid:[[0,.02],[.5,.024],[1,-.01]],x0:.83,len:.42,kind:6,main:false});
    k.pair({at:[.3,-.012,.2],span:.68,ang:-.06,curl:-.24,dirx:-.42,le:[[0,.07],[.2,.1],[.4,.1],[.7,.05],[.92,-.02],[1,-.08]],te:[[0,-.07],[.25,-.055],[.6,-.075],[.9,-.095],[1,-.095]],thick:.026,n:24,m:14,swing:.75,flare:.2});
    k.pair({at:[-.38,-.018,.17],span:.26,ang:-.12,dirx:-.75,le:[[0,.06],[.5,.075],[1,.0]],te:[[0,-.06],[.6,-.07],[1,-.03]],thick:.02,n:12,m:12,swing:.3,flare:.2});
    k.body({n:8,m:8,top:[[0,.03],[1,.002]],bot:[[0,.02],[1,.002]],wid:[[0,.04],[1,.002]],x0:-.46,len:.13,kind:6,main:false});
    return k.eyes(.725,.034,.058,.0185)},
  jelly(){const k=new Skin(),M=48,ring=(r,y,rim)=>{const g=[];for(let j=0;j<M;j++){const a=j/M*TAU,c=Math.cos(a*8);g.push([Math.cos(a)*r*(1+rim*.05*c),y-rim*.035*(1+c),Math.sin(a)*r*(1+rim*.05*c)])}return g},none={solid:false};
    // from the inside out, so the skins show through each other: long thin tentacles, frilled arms, the hollow, the bell
    for(let q=0;q<24;q++){const a=q/24*TAU,l=1.0+.75*Math.abs(Math.sin(q*7.3)),rings=[];for(let r=0;r<=16;r++){const v=r/16,w=.0075*(1-v*.75),g=[];for(let j=0;j<3;j++){const t=j/3*TAU;g.push([Math.cos(a)*.43+Math.cos(t)*w,-.09-v*l,Math.sin(a)*.43+Math.sin(t)*w])}rings.push(g)}k.wrap(rings,(r)=>[0,0,8,q/24,r/16,q],none)}
    for(let q=0;q<4;q++){const a=q/4*TAU+.4,rings=[];for(let r=0;r<=30;r++){const v=r/30,w=(.1+.035*Math.sin(v*15+q))*(1-v*.86),y=.2-v*1.45,f=Math.sin(v*30+q)*.03*(1-v*.5),ox=Math.cos(a)*(.09+.03*v),oz=Math.sin(a)*(.09+.03*v),g=[];for(let j=0;j<6;j++){const t=j/6*TAU,e=Math.cos(t)*w,h=Math.sin(t)*.008;g.push([ox-Math.sin(a)*e+Math.cos(a)*(h+f*Math.cos(t)),y,oz+Math.cos(a)*e+Math.sin(a)*(h+f*Math.cos(t))])}rings.push(g)}k.wrap(rings,(r,j)=>[0,0,7,j/6,r/30,q],none)}
    const inn=[],out=[];for(let i=0;i<=10;i++){const t=i/10*Math.PI/2;inn.push(ring(Math.max(.01,.43*Math.sin(t)),-.07+.3*Math.cos(t),t>1.5?.6:0))}
    for(let i=0;i<=24;i++){const t=i/24*2.02,x=Math.sin(Math.min(t,1.75))**.86;out.push(ring(Math.max(.01,(.5-Math.max(0,t-1.45)*.09)*x),t<1.57?.5-(1-Math.cos(t))*.5:-.09*Math.sin((t-1.57)/.45*1.57),sm(1.35,1.9,t)))}
    k.wrap(inn,(r,j)=>[0,0,9,r/10,j/M,0],none).wrap(out,(r,j)=>[0,0,0,r/24,j/M,0]);return k},
  orca(){const k=new Skin();
    k.body({n:60,m:32,top:[[0,0],[.02,.022],[.08,.05],[.18,.083],[.32,.108],[.46,.107],[.62,.077],[.8,.038],[.93,.02],[1,.012]],bot:[[0,0],[.02,.026],[.08,.056],[.18,.09],[.32,.11],[.46,.102],[.62,.07],[.8,.034],[.93,.018],[1,.012]],wid:[[0,0],[.02,.026],[.08,.053],[.18,.085],[.32,.106],[.46,.1],[.62,.064],[.8,.026],[.93,.012],[1,.009]],mid:[[0,-.006],[1,.006]]});
    k.crest({s0:.38,s1:.52,h:[[0,0],[.25,.07],[.55,.17],[.72,.1],[1,0]],sweep:.42,thick:.011,n:22,m:10});
    k.pair({at:[.2,-.07,.07],span:.19,ang:-.7,curl:.25,dirx:-.5,le:[[0,.045],[.5,.055],[.85,.03],[1,-.02]],te:[[0,-.04],[.5,-.05],[.85,-.045],[1,-.034]],thick:.013,n:16,m:12,swing:.2});
    k.pair({at:[-.482,.006,0],span:.16,ang:.04,dirx:-.3,le:[[0,.045],[.5,.026],[1,-.034]],te:[[0,-.022],[.2,-.038],[1,-.04]],thick:.01,kind:4,n:16,flare:.7});
    return k.eyes(.375,.006,.0685,.008)},
  dolphin(){const k=new Skin();
    k.body({n:44,m:20,top:[[0,0],[.02,.012],[.075,.017],[.1,.036],[.16,.07],[.3,.094],[.45,.096],[.62,.07],[.8,.037],[.93,.02],[1,.012]],bot:[[0,0],[.02,.014],[.075,.02],[.16,.05],[.3,.088],[.45,.092],[.62,.066],[.8,.033],[.93,.018],[1,.012]],wid:[[0,0],[.02,.013],[.075,.02],[.11,.042],[.18,.071],[.3,.088],[.45,.086],[.62,.056],[.8,.023],[.93,.01],[1,.007]],mid:[[0,-.022],[.1,-.018],[.25,0],[1,.004]]});
    k.crest({s0:.42,s1:.57,h:[[0,0],[.3,.05],[.55,.1],[.75,.06],[1,0]],sweep:.8,thick:.01,n:14});
    k.pair({at:[.21,-.055,.062],span:.17,ang:-.75,curl:.2,dirx:-.6,le:[[0,.036],[.5,.026],[1,-.03]],te:[[0,-.034],[.6,-.03],[1,-.034]],thick:.01,n:12,m:8,swing:.18});
    k.pair({at:[-.485,.004,0],span:.165,ang:.03,dirx:-.32,le:[[0,.045],[.5,.026],[1,-.032]],te:[[0,-.022],[.2,-.036],[1,-.036]],thick:.009,kind:4,n:12,m:8,flare:.7});
    return k.eyes(.355,-.004,.061,.0095)},
  shark(){const k=new Skin();
    k.body({n:44,m:20,top:[[0,0],[.03,.02],[.1,.043],[.2,.065],[.35,.084],[.5,.075],[.7,.044],[.88,.022],[1,.014]],bot:[[0,0],[.03,.015],[.1,.036],[.2,.06],[.35,.077],[.5,.068],[.7,.036],[.88,.018],[1,.012]],wid:[[0,0],[.03,.03],[.1,.057],[.2,.073],[.35,.078],[.5,.065],[.7,.036],[.88,.018],[1,.008]],mid:[[0,.004],[1,.008]]});
    k.crest({s0:.35,s1:.49,h:[[0,0],[.3,.05],[.58,.115],[.75,.06],[1,0]],sweep:.62,thick:.009,n:14,m:8}).crest({s0:.74,s1:.8,h:[[0,0],[.45,.03],[1,0]],sweep:.7,thick:.005,n:8}).crest({s0:.74,s1:.8,h:[[0,0],[.45,.028],[1,0]],up:-1,sweep:.7,thick:.005,n:8});
    k.pair({at:[.2,-.04,.055],span:.23,ang:-.42,curl:.1,dirx:-.62,le:[[0,.045],[.6,.018],[1,-.024]],te:[[0,-.045],[.35,-.024],[1,-.028]],thick:.01,n:12,m:8,swing:.1}).pair({at:[-.13,-.04,.03],span:.06,ang:-.8,dirx:-.5,le:[[0,.022],[1,-.015]],te:[[0,-.022],[1,-.02]],thick:.005,n:7});
    k.fin({at:[-.47,.012,0],span:.22,ang:Math.PI/2,dirx:-.85,le:[[0,.04],[.6,.016],[1,-.014]],te:[[0,-.03],[.35,-.034],[1,-.019]],thick:.008,kind:4,n:16}).fin({at:[-.47,0,0],span:.11,ang:-Math.PI/2,dirx:-.5,le:[[0,.036],[1,-.012]],te:[[0,-.034],[.5,-.022],[1,-.017]],thick:.007,kind:4,n:10});
    return k.eyes(.405,.013,.0545,.0095)},
  jack(hi){const k=new Skin(),q=(a,b)=>hi?b:a;   // a quick silver swimmer for the middle sizes
    k.body({n:q(17,44),m:q(12,28),top:[[0,0],[.03,.042],[.12,.11],[.28,.155],[.45,.15],[.7,.072],[.9,.02],[1,.014]],bot:[[0,0],[.03,.04],[.12,.095],[.28,.138],[.45,.142],[.7,.07],[.9,.02],[1,.014]],wid:[[0,0],[.03,.03],[.12,.06],[.28,.08],[.45,.074],[.7,.036],[.9,.014],[1,.01]]});
    for(const up of [1,-1])k.crest({s0:up>0?.38:.48,s1:.92,h:[[0,0],[.12,.1],[.25,.055],[.6,.03],[1,0]],up,sweep:.9,thick:.006,n:q(10,26),m:q(4,10)});
    k.pair({at:[.17,-.03,.066],span:.15,ang:-.5,curl:-.2,dirx:-1.1,le:[[0,.016],[.5,.024],[1,0]],te:[[0,-.02],[.5,-.018],[1,-.008]],thick:.005,n:q(6,14),m:q(4,10),swing:.25,flare:.3});
    fork(k,.24,.9,q(6,16),q(4,10));return k.eyes(.39,.028,.054,.023)},
  fry(hi){const k=new Skin(),q=(a,b)=>hi?b:a;   // the small ones, seen by the hundred
    k.body({n:q(9,44),m:q(8,28),top:[[0,0],[.06,.04],[.2,.085],[.42,.106],[.7,.062],[.92,.024],[1,.022]],bot:[[0,0],[.06,.045],[.2,.095],[.42,.113],[.7,.064],[.92,.024],[1,.022]],wid:[[0,0],[.06,.028],[.2,.05],[.42,.058],[.7,.034],[.92,.012],[1,.008]]});
    k.crest({s0:.38,s1:.62,h:[[0,0],[.3,.085],[1,0]],sweep:.7,thick:.007,n:q(5,22),m:q(4,10)}).crest({s0:.64,s1:.84,h:[[0,0],[.3,.05],[1,0]],up:-1,sweep:.7,thick:.006,n:q(4,18),m:q(4,10)});
    fork(k,.19,.85,q(5,16),q(4,10),.07);return k.ball([.37,.012,.04],.028,2,q(4,8),q(7,20),[1,1,.5]).ball([.37,.012,-.04],.028,2,q(4,8),q(7,20),[1,1,.5])},
  // the same two again, drawn finely, for the one that is looked at close up
  jackfine:()=>SPECIES.jack(1),fryfine:()=>SPECIES.fry(1),
};
// ---------- skins: three plain masks per animal, painted once: how pale, how much dark line, how much light mark ----------
const hash=(x,y,k=0)=>{const n=Math.sin(x*127.1+y*311.7+k*74.7)*43758.5453;return n-Math.floor(n)};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return (hash(i,j)*(1-u)+hash(i+1,j)*u)*(1-v)+(hash(i,j+1)*(1-u)+hash(i+1,j+1)*u)*v};
const dash=(x,w)=>1-sm(w*.45,w,Math.abs(x));                      // a drawn line w wide
const cell=(x,y)=>{let a=9,b=9;const i=Math.floor(x),j=Math.floor(y);for(let p=-1;p<2;p++)for(let q=-1;q<2;q++){const d=Math.hypot(i+p+.2+.6*hash(i+p,j+q)-x,j+q+.2+.6*hash(i+p,j+q,2)-y);if(d<a){b=a;a=d}else if(d<b)b=d}return b-a};
const freckles=(x,y,k)=>{const i=Math.floor(x),j=Math.floor(y),r=hash(i,j,5);return r>k?0:sm(.1+.3*r/k,.02,Math.hypot(x-i-.3-.4*hash(i,j,6),y-j-.3-.4*hash(i,j,7)))};
const line=k=>{const c=curve(k);return s=>c(s)};
// body(s,v): s nose to tail, v 0 on the back to 1 under the belly. fin(l,c,under): l root to tip, c back edge to front edge.
const PAINT={
  whale:{size:[1088,544],body(){const edge=line([[0,.5],[.1,.485],[.19,.505],[.24,.66],[.3,.73],[.37,.66],[.45,.575],[.54,.62],[.66,.77],[.82,.92],[1,.99]]),lip=line([[0,.475],[.06,.455],[.13,.47],[.18,.53],[.2,.6],[1,.6]]);
    return (s,v)=>{const w=.018+.06*sm(.2,.27,s)+.06*sm(.4,.8,s),pale=sm(-w,w,v-edge(s)-.012*Math.sin(s*30)),g=(v-.5)*22,pl=sm(.52,.42,s-.05*Math.sin(v*9))*sm(.015,.05,s)*sm(.545,.6,v)*pale;
      const row=Math.abs(g-Math.round(g)),ink=Math.max(pl*(1-sm(.05,.2,row))*.62,dash(v-lip(s),.012)*sm(.212,.2,s)*1,.3*sm(.05,.0,v-lip(s))*(v>lip(s)?1:0)*sm(.21,.17,s));
      const ey=Math.hypot((s-.217)*3.2,v-.53),lid=dash(ey-.045,.012)*.5*sm(.53,.505,v);
      const sp=freckles(s*34,v*15,.34)*.75*sm(.0,.1,v)*(1-pale)*(.25+.75*sm(.3,.55,noise(s*7+3,v*4))),knob=(freckles(s*52,v*15+.3,.5))*sm(.16,.11,s)*sm(.44,.36,v)*.7;
      return [pale,Math.max(ink,lid),Math.max(sp,knob)]}},
    fin:(l,c,u)=>u?[sm(.06,.5,l),.12*sm(.12,0,c)*sm(.1,.3,l),0]:[sm(.45,1.15,l+.25*c),0,.45*freckles(l*16,c*5,.35)*sm(.1,.4,l)]},
  whaleshark:{size:[1024,340],body(){const edge=line([[0,.52],[.2,.6],[.5,.62],[.8,.72],[1,.9]]);
    return (s,v)=>{const pale=sm(-.05,.05,v-edge(s)),k=s<.17?1.75:1,x=s*30*k,y=v*15,i=Math.floor(y),fx=x+(i%2)*.5,dx=fx-Math.floor(fx)-.5,dy=y-i-.5,r=.17+.12*hash(Math.floor(fx),i,3);
      const spot=1-sm(r-.07,r+.05,Math.hypot(dx*(k>1?.9:1),dy)),bar=dash(s*30-Math.round(s*30),.085)*sm(.17,.22,s)*sm(.86,.76,s)*.55;
      let gill=0;for(let n=0;n<5;n++)gill=Math.max(gill,dash(s-.19-n*.0165-.05*(v-.45)**2,.0045));gill*=sm(.33,.38,v)*sm(.66,.6,v);
      const ridge=(dash(v-.2,.014)+dash(v-.33,.014))*sm(.12,.3,s)*sm(1,.7,s)*.3,mouth=dash(v-.5-.25*s,.03)*sm(.05,.035,s);
      return [pale,Math.max(gill*.9,mouth,ridge),(1-pale)*Math.max(spot,bar)*(1-gill)*sm(1,.9,s)]}},
    fin:(l,c,u)=>{const x=l*9+(Math.floor(c*4)%2)*.5,y=c*4,sp=1-sm(.16,.28,Math.hypot(x-Math.floor(x)-.5,y-Math.floor(y)-.5));return u?[1,0,0]:[0,.2*sm(.2,0,c),sp*.85]}},
  manta:{size:[640,640],sheet:(s,q)=>{const x=.5-s;q*=BODY;   // laid out flat, back first, belly after
    if(q<.375){const a=(q-.01)/.355,sh=sm(.055,.0,Math.abs(x-.225+a*.5+.03*Math.sin(a*14))-.035)*sm(.1,.2,a)*sm(.62,.42,a);return [sh*.95,.0,.22*sm(.88,1,a)+.35*freckles(a*9,s*9,.3)*sm(.2,.5,a)*(1-sh)]}
    const a=(q-.385)/.355;let g=0;for(let i=0;i<5;i++)g=Math.max(g,dash(x-.235+i*.043+a*.22,.009)*sm(.1,.13,a)*sm(.27,.23,a));
    return [1-.75*sm(.5,1,a+.5*sm(-.02,-.35,x)*sm(.1,.4,a)),Math.max(g*.95,.75*freckles(a*13,s*13,.3)*sm(.42,.55,s)*sm(.5,.3,a)),0]},
    fin:(l,c,u)=>[u?.55:.05,.25,0]},
  sunfish:{size:[448,448],body(){return (s,v)=>{const n=noise(s*7,v*6)*.6+noise(s*17,v*15)*.4,m=Math.hypot(s*1.2,(v-.5)*.35);
      return [sm(.2,.72,v+(n-.5)*.25),Math.max(dash(m-.016,.016)*.9,.42*sm(.7,1,s+(n-.5)*.2),.4*sm(.05,.015,Math.hypot((s-.345)*1.4,(v-.52)*.8))*(Math.abs(s-.345)<.02?1:0)),freckles(s*15,v*12,.55)*.6*sm(.75,.5,s)+.3*sm(.075,.045,Math.hypot((s-.16)*1.3,(v-.415)*.75))]}},
    fin:(l,c)=>[.15,.25+.35*l,.35*dash(l*0+c*7-Math.round(c*7),.12)]},
  turtle:{size:[576,576],body(k){return (s,v)=>{const x=.5-s,z=k.side(s)*Math.sin(Math.min(v,.5)*Math.PI)**.84,row=s*5.1+.1,mid=.095+.018*Math.cos(row*TAU),rim=Math.hypot((x+.02)*.735,z);
      const j1=Math.abs(row-Math.round(row)),j2=Math.abs(row+.5-Math.round(row+.5)),e=rim>.3?1:0,ang=Math.atan2(z,(x+.02)*.735)*3.82;
      let d=Math.min(Math.abs(z-mid),(z<mid?j1:j2)*.19);d=e?Math.min(Math.abs(rim-.3),Math.abs(ang-Math.round(ang))*.075):Math.min(d,.3-rim);
      const under=sm(.5,.53,v),seam=sm(.0085,.004,d)*(1-under);return [Math.max(under,seam*.0),0+.55*sm(.05,.0,d)*(1-seam)*(1-under),seam*.95+(1-under)*.4*sm(.02,.09,d)*(1-seam)]}},
    fin:(l,c,u)=>{const d=cell(l*9,c*4.5),seam=sm(.17,.06,d);return u?[.9,0,0]:[seam*.55,.5*(1-seam),seam*.5+.5*sm(.12,0,c)]}},
  orca:{size:[640,384],body(){const edge=line([[0,.5],[.12,.56],[.2,.68],[.36,.74],[.5,.72],[.58,.6],[.68,.47],[.76,.5],[.78,.8],[1,.95]]);
    return (s,v)=>{const pale=sm(-.02,.02,v-edge(s)),eye=1-sm(.85,1.05,Math.hypot((s-.185)/.05,(v-.37-.5*(s-.185))/.055)),sad=sm(.02,-.04,v-.2)*sm(.5,.56,s)*sm(.72,.62,s);return [Math.max(pale,eye),0,.3*sad]}},
    fin:(l,c,u)=>u?[.8,.2*sm(.2,0,c),0]:[0,0,.15*sm(.85,1,c)]},
  dolphin:{size:[384,192],body(){const cape=line([[0,.4],[.12,.36],[.3,.3],[.45,.42],[.6,.3],[.8,.3],[1,.4]]),edge=line([[0,.54],[.15,.6],[.35,.7],[.6,.66],[.8,.75],[1,.95]]);
    return (s,v)=>[sm(-.03,.03,v-edge(s)),.9*dash(v-.47-(.145-s)*.35,.02)*sm(.05,.09,s)*sm(.16,.14,s),.36*sm(-.03,.03,v-cape(s))]},
    fin:(l,c,u)=>u?[.6,0,0]:[0,.15,.2*sm(.8,1,c)]},
  shark:{size:[384,192],body(){const edge=line([[0,.46],[.2,.56],[.5,.6],[.6,.54],[.8,.66],[1,.9]]);
    return (s,v)=>{let g=0;for(let n=0;n<5;n++)g=Math.max(g,dash(s-.2-n*.018,.006));g*=sm(.36,.42,v)*sm(.7,.64,v);return [sm(-.025,.025,v-edge(s)),Math.max(g*.8,dash(v-.6-.4*s,.03)*sm(.09,.06,s)*sm(.01,.03,s)*.8),0]}},
    fin:(l,c,u)=>[u?.85:0,.6*sm(.72,.95,l),0]},
  jack:{size:[256,128],body(){return (s,v)=>[sm(.35,.62,v),.5*sm(.12,.0,v)+.35*dash(s-.27-.1*(v-.5)**2,.02)*sm(.3,.4,v)*sm(.8,.7,v),.5*dash(v-.42,.07)*sm(.25,.4,s)]},
    fin:(l,c)=>[.05,.35*sm(.6,1,l),0]},
  fry:{size:[128,64],body(){return (s,v)=>[sm(.32,.6,v),.3*sm(.15,.0,v),.55*dash(v-.4,.12)*sm(.2,.35,s)]},fin:()=>[.08,0,0]},
};
const made={},animal=name=>{   // built once and kept as plain arrays; each opening of the world wraps them in fresh buffers
  if(made[name])return made[name];const k=SPECIES[name](),g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(k.p,3));g.setIndex(k.i);g.computeVertexNormals();const N=g.attributes.normal.array;
  // The two edges of a closed skin meet without a crease, and the foot of a fin takes on the shading of the body it grows from.
  for(let i=0;i<k.root.length;i++){const w=k.root[i];if(!w)continue;const x=k.p[i*3],s=clamp(.5-x,.02,.98),y=k.p[i*3+1]-k.mid(s),z=k.p[i*3+2],H=(k.top(s)-k.bot(s))/2,W=Math.max(.004,k.side(s));let a=y/H/H,b=z/W/W;const l=Math.hypot(a,b)||1;a/=l;b/=l;
    const n=[N[i*3]*(1-w),N[i*3+1]*(1-w)+a*w,N[i*3+2]*(1-w)+b*w],q=Math.hypot(...n)||1;for(let c=0;c<3;c++)N[i*3+c]=n[c]/q}
  let x0=9,x1=-9,y0=9,y1=-9,z1=0;for(let i=0;i<k.p.length;i+=3){const [x,y,z]=[k.p[i],k.p[i+1],k.p[i+2]];x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z1=Math.max(z1,Math.abs(z))}
  let px=null;const P=PAINT[name];
  if(P){const [w,h]=P.size,body=P.sheet?null:P.body(k),cut=(BODY+FIN)/2;px={w,h,data:new Uint8Array(w*h*4)};
    for(let j=0;j<h;j++){const y=(j+.5)/h;for(let i=0;i<w;i++){const x=(i+.5)/w,c=y>cut?P.fin(clamp(((x<.5?x:x-.5)-.01)/.48,0,1),clamp((y-FIN)/.2,0,1),x>=.5):P.sheet?P.sheet(x,Math.min(1,y/BODY)):body(x,Math.min(1,y/BODY)),o=(j*w+i)*4;for(let q=0;q<3;q++)px.data[o+q]=clamp(c[q],0,1)*255;px.data[o+3]=255}}}
  return made[name]={name,px,p:new Float32Array(k.p),n:new Float32Array(N),uv:new Float32Array(k.uv),a:new Float32Array(k.a),h:new Float32Array(k.h),i:new Uint16Array(k.i),vol:k.vol,x0,x1,y0,y1,z1,tris:k.i.length/3,side:s=>Math.max((k.top(s)-k.bot(s))/2,.02),mid:s=>(k.top(s)+k.bot(s))/2}};
// The net of light that ripples throw on whatever is below, as one small tile. After Dave Hoskins.
let netData=null;const net=()=>{if(netData)return netData;const n=256,d=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const px=x/n*TAU-250,py=y/n*TAU-250;let i=px,j=py,c=1;for(let k=0;k<4;k++){const t=23*(1-3.5/(k+1)),a=px+Math.cos(t-i)+Math.sin(t+j),b=py+Math.sin(t-j)+Math.cos(t+i);i=a;j=b;c+=1/Math.hypot(px/(Math.sin(i+t)/.005),py/(Math.cos(j+t)/.005))}
    c=1.17-(c/4)**1.4;d.fill(clamp(Math.abs(c)**8,0,1)*255,(y*n+x)*4,(y*n+x)*4+4)}
  return netData=d};
// ---------- shaders: colours are mixed as a painter would, straight in screen colour ----------
const WATER=`
precision highp float;uniform float time,lamp,haze;uniform vec3 eye,sun,sx,sy;uniform sampler2D net;
float ss(float a,float b,float x){return smoothstep(a,b,x);}
// Open water seen along d: a bright place under the sun, turquoise round it, dark blue below
vec3 water(vec3 d){float a=acos(clamp(dot(d,sun),-1.,1.)),e=d.y;
  vec3 c=mix(vec3(.012,.085,.185),vec3(.018,.225,.36),ss(-.62,-.12,e));c=mix(c,vec3(.045,.45,.56),ss(-.22,.34,e-a*.09+.05));
  c=mix(c,vec3(.17,.74,.77),ss(1.05,.12,a)*.9);c=mix(c,vec3(.84,1.,.90),ss(.46,.0,a)*.9);
  return mix(vec3(.004,.03,.07),c,lamp);}
// Slanting beams that fan out from the sun
float beams(vec3 d){float x=dot(d,sx),y=dot(d,sy),f=atan(y,x),a=acos(clamp(dot(d,sun),-1.,1.));
  float b=.5+.5*sin(f*17.+time*.11+1.7*sin(f*6.-time*.07));b*=.55+.45*sin(f*41.-time*.17+2.*sin(f*9.+time*.05));
  return max(b,0.)*ss(1.35,.25,a)*ss(.02,.3,a)*lamp;}
float ripple(vec2 p){return min(texture2D(net,p+vec2(time*.013,time*.009)).r,texture2D(net,p*1.27+vec2(-time*.011,time*.014)+.4).r);}
float grain(){return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/160.;}
`;
// How far a body swings at the nose, along it and at the tail; k: waves along the body
const MOVE={whale:{up:[.006,-.006,.075],k:3},orca:{up:[.006,-.006,.085],k:3.3},dolphin:{up:[.006,-.006,.09],k:3.4},whaleshark:{side:[.004,0,.085],k:4.2},shark:{side:[.006,0,.09],k:5},jack:{side:[.004,0,.075],k:5},fry:{side:[.01,0,.09],k:5.5},sunfish:{side:[0,0,.014],k:2}};
const vec=a=>`vec3(${a.map(x=>x.toFixed(4)).join()})`;
const VERT=name=>{const m=MOVE[name]||{},z=[0,0,0];return `
attribute vec4 part,hinge,move,tint;attribute vec3 more;varying vec3 vN,vW;varying vec4 vA,vC;varying vec2 vU;varying vec3 vG;uniform float time;
#define ${name.toUpperCase()}
vec2 swing(float q,float ph,float am){vec3 s=${vec(m.side||z)},u=${vec(m.up||z)};float w=sin(${(m.k||1).toFixed(2)}*q-ph)*am;q=clamp(q,-.4,1.5);vec3 e=vec3(1.,q,q*q);
  return vec2(dot(s,e)*w+.5*move.z*(q-.42)*(q-.42),dot(u,e)*w+.5*more.x*(q-.42)*(q-.42));}
void main(){
  vec3 p=position,n=normal;float ph=move.x,am=move.y;vA=part;vC=tint;vU=uv;vG=vec3(more.y,more.z,0.);
#ifdef JELLY
  float beat=pow(.5+.5*sin(ph),2.2),low=clamp((.5-p.y)/.6,0.,1.);
  if(part.x<.5||part.x>8.5){float k=1.+.10*sin(ph+1.2)*low-.20*beat*low*low;p.xz*=k;p.y+=.05*beat*(1.-low)-.02*beat*low;}
  else{float v=part.z,k=part.x>7.5?(1.+.10*sin(ph+1.2)-.20*beat):1.;p.xz*=mix(k,.8,v*.5);
    p.x+=v*(.11*sin(v*5.-ph*.55+part.w*.3)+.05*sin(v*9.-ph*.8+part.w))-v*v*.42;p.z+=v*(.11*cos(v*4.6-ph*.5+part.w*.35)+.04*sin(v*8.-ph*.7+part.w*2.));p.y+=v*.05*beat;}
#else
  if(abs(hinge.w)>0.){float a=hinge.w*am*sin(ph*${name==='whale'?'.5':'1.'}-part.z*1.1)*(.4+.6*part.z),c=cos(a),s=sin(a);vec3 d=p-hinge.xyz;d.yz=vec2(d.y*c+d.z*s,d.z*c-d.y*s);p=hinge.xyz+d;n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);
  #ifdef TURTLE
    p.x+=abs(hinge.w)*am*cos(ph-part.z*1.1)*part.z*.26;
  #endif
  }
  #ifdef MANTA
  {float r=abs(p.z),e=ph-r*1.5+p.x*1.2,s=sin(e),w=pow(r,1.75)*.46*am,dy=(1.75*pow(max(r,.001),.75)*s-pow(r,1.75)*1.5*cos(e))*.46*am;p.y+=w*s+w*.18;float a=atan(dy)*sign(p.z);n.yz=vec2(n.y*cos(a)-n.z*sin(a),n.z*cos(a)+n.y*sin(a));p.z*=1.-.10*r*abs(s)*am;}
  if(part.x>4.5&&part.x<5.5)p.y+=.05*part.y*sin(ph*.7-part.y*3.);
  #endif
  if(part.x>9.5)p.z+=part.z*part.z*.17*am*sin(ph-part.z*.7);
  float q=.5-p.x;vec2 d=swing(q,ph,am),e=(swing(q+.01,ph,am)-swing(q-.01,ph,am))/.02;
  float a=atan(e.x),c=cos(a),s=sin(a);p.x=.5-q+s*p.z;p.z=d.x+c*p.z;n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);   // the body follows its own bent spine
  a=atan(e.y);c=cos(a);s=sin(a);p.x+=s*p.y;p.y=d.y+c*p.y;n.xy=vec2(c*n.x+s*n.y,c*n.y-s*n.x);
#endif
  vec4 w=instanceMatrix*vec4(p,1.);vW=w.xyz;vN=mat3(instanceMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;
}`};
const FRAG=name=>WATER+`
varying vec3 vN,vW,vG;varying vec4 vA,vC;varying vec2 vU;uniform sampler2D sheet;
#define ${name.toUpperCase()}
void main(){
  vec3 V=eye-vW;float dist=length(V);V/=dist;vec3 N=normalize(vN);float kind=vA.x;
  if(vC.w<.996&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>vC.w)discard;
  vec3 col=vC.rgb,far=water(-V);float fog=1.-exp(-dist*haze*vG.y),ndv=dot(N,V);
#ifdef JELLY
  if(kind<.5&&!gl_FrontFacing)discard;if(!gl_FrontFacing)N=-N;ndv=abs(ndv);float rim=pow(1.-ndv,1.6),al;vec3 c;vec3 hot=mix(col,vec3(1.,.97,.9),.6);
  if(kind<.5){float t=vA.y,st=pow(abs(cos(vA.z*3.14159*8.)),18.);c=mix(hot,col,ss(.0,.75,t));c=mix(c,col*vec3(.72,.35,.55),st*.55*ss(.2,.5,t));c+=ss(.05,.9,N.y)*.28;c=mix(c,vec3(1.),rim*.45);al=.42+.5*rim+.22*st+.25*ss(.86,.97,t);}
  else if(kind>8.5){c=mix(hot,col,.35)*1.02;al=.38;}
  else if(kind>7.5){c=mix(hot,col,.3);al=.62*(1.-vA.z*.85);}
  else{c=mix(vec3(1.,.95,.92),col,.25+.5*vA.z);al=(.72+.2*rim)*(1.-vA.z*.8);}
  c*=mix(vec3(.55,.72,.86),vec3(1.05),ss(-.6,.6,N.y+.2));c+=vG.x*.12;c=mix(c,far,fog*.85);gl_FragColor=vec4(c+grain(),clamp(al,0.,1.)*vC.w*(1.-fog*.35));
#else
  col=mix(col,col*col*1.2,.35);float dull=ss(.55,.2,max(col.r,max(col.g,col.b))-min(col.r,min(col.g,col.b)));vec3 b,deep=mix(col*vec3(.44,.30,.42)+vec3(.0,.015,.06),col*vec3(.36,.52,.62),dull),pale=mix(vec3(1.,.975,.915),col,.07);float wet=1.;
  if(kind>1.5&&kind<2.5){   // the eye: dark, with a spark of daylight
    b=vec3(.03,.04,.07);float r=length(vU);b=mix(b,mix(col,vec3(1.),.35)*.55,ss(.84,.95,r));vec3 h=normalize(V*1.35+vec3(.3,.95,.2));b+=ss(.93,.96,dot(N,h))+.35*ss(.972,.985,dot(N,normalize(V*1.6-vec3(.35,.7,.1))));gl_FragColor=vec4(mix(b,far,fog)+grain(),1.);return;}
  vec3 m=texture2D(sheet,vU).rgb;
  #ifdef TURTLE
  if(kind>5.5&&kind<6.5)m.r=max(m.r,ss(.5,.72,vA.z));
  #endif
  if(kind>4.5&&kind<5.5)m=vec3(.1,.5,0.);
  float spine=kind<.5?ss(.44,.02,vU.y/${BODY.toFixed(2)}):.35;
  #ifdef MANTA
  spine=vA.w>0.?.55-.45*vA.z:0.;
  #endif
  b=mix(mix(col,deep,spine*.5),pale,m.r);b=mix(b,mix(col,vec3(1.,.985,.94),.72),m.b);b=mix(b,mix(deep*.55,col*.45,m.r*.45),m.g);
  // One big light from the surface, blue shade below, and light coming back up from the depths
  float up=N.y*.5+.5,lit=ss(.14,.82,up);vec3 cool=mix(vec3(.20,.38,.58),vec3(.32,.57,.70),ss(.5,.0,up)*.5+.25);
  vec3 c=b*mix(cool,vec3(1.06,1.05,.98),lit);c+=b*vec3(.10,.03,.0)*lit*(1.-lit)*2.;
  float dap=ripple(vW.xz*.085+vW.y*.03);c+=(b*.65+vec3(.05,.10,.09))*dap*ss(.45,.95,up)*1.7*exp(-dist*haze*.7);
  float rim=pow(1.-clamp(ndv,0.,1.),2.6);
  #if defined(FRY)||defined(JACK)
  if(kind>.5){rim*=.25;c*=.72;}
  #endif
  #ifdef MANTA
  rim*=.35;
  #endif
  c+=vec3(.55,.92,.86)*rim*ss(.42,.95,up)*.85;c=mix(c,far*1.15+.02,rim*ss(.55,.1,up)*.5);
  vec3 H=normalize(V+normalize(vec3(.15,1.,.25)));c+=vec3(.8,1.,.95)*pow(max(dot(N,H),0.),46.)*.22;
  #if defined(FRY)||defined(JACK)
  c+=vec3(.75,.95,.95)*ss(.90,.99,dot(N,normalize(V+vec3(.5*sin(time*.55+vW.x*.55),.55+.2*sin(time*.4+vW.x*.3),0.))))*.42;   // the glint that runs through a turning school
  #endif
  c+=vG.x*(.10*b+vec3(.05,.09,.08)*rim*3.);
  c=mix(c,far,fog);c+=vec3(.55,.85,.78)*beams(-V)*fog*.20;gl_FragColor=vec4(mix(vec3(.004,.03,.07),c,.12+.88*lamp)+grain(),1.);
#endif
}`;
// ---------- where everybody swims ----------
// Places are given in the opening view: across and up (-1 to 1, edge to edge), how far away, then heading, climb and lean.
// school: the centre, reach and lean of the loop a school streams along, l how much of the loop it fills, t how thick it is.
const POD=[[.05,.66,36],[.19,.55,33],[.31,.71,37],[.43,.57,34],[.55,.69,38],[.14,.77,41],[.66,.55,37],[.44,.8,42],[-.1,.74,41],[.3,.45,42],[.58,.43,43],[.76,.76,43],[0,.5,44],[.72,.36,45],[.43,.35,46],[.88,.7,45]];
const SCENES={
  wide:{tilt:.16,sun:[.1,.62,-.78],haze:.0185,
    total:{st:[[.06,-.04,12,-.95,.1,.1],[-.13,.415,24,-.5,.06,0],[.71,-.55,24,-.7,.04,0],[-.8,-.37,19.5,-.4,.14,.3],[.8,.56,27,-.6,.14,.95],[-.82,.13,27,-.4,.05,0],[.9,.02,27,0,0,0]],
      jack:{c:[-.5,-6.9,-36],r:[14,2.7,8],p:.35,w:.3,u:.1,v:.045,l:2.3,t:2.9},fry:{c:[-2.2,-2.5,-22.5],r:[9.6,.4,6.8],p:2.36,w:.1,u:.15,v:.05,l:2,t:1.4}},
    month:{st:[[.05,-.04,12.2,-.98,.1,.1],[-.4,.33,22,-.55,.06,0],[-.7,-.44,13.5,-.45,.12,.3],[.78,-.52,16.5,-.75,.04,0],[.78,.5,17,-.6,.14,.95],[.9,.02,16,0,0,0],[-.05,.68,24,-.5,.05,0],[.16,.6,26,-.5,.05,0]],
      jack:{c:[3,-6.4,-27],r:[10.5,2.6,6],p:.35,w:.25,u:.8,v:.05,l:1.1,t:2},fry:{c:[-2,-1.85,-18],r:[8,.35,5.4],p:2.36,w:.1,u:.35,v:.05,l:1.7,t:1.05}},
    week:{st:[[.03,.02,10.9,-.95,.1,.1],[.8,.54,13.4,-.6,.14,.95],[-.76,.0,13,-.6,.08,0],[.68,-.54,13,-.75,.04,0],[.9,-.02,11.5,0,0,0],[.16,-.66,10.5,-.6,.1,.35],[-.8,-.34,12.4,-.6,.08,0],[-.62,-.6,12.5,-.6,.08,0],[-.78,-.62,11.5,-.6,.08,0]]}},
  tall:{tilt:.1,sun:[.04,.62,-.78],haze:.0165,
    total:{st:[[-.03,-.02,21,-1.05,.12,.1],[-.22,.35,37,-.55,.06,0],[.46,-.48,30,-.8,.04,0],[-.45,-.43,25,-.5,.14,.3],[.6,.36,38,-.65,.14,.95],[-.6,.17,42,-.5,.05,0],[.74,-.16,36,0,0,0]],
      jack:{c:[.5,-8.8,-42],r:[5.6,1.4,7],p:0,w:.2,u:.3,v:.05,l:2,t:1.9},fry:{c:[0,-5.6,-28],r:[3.6,1.1,6],p:0,w:.1,u:.2,v:.05,l:2.3,t:1.15}},
    month:{st:[[-.03,-.02,20.6,-1.05,.12,.1],[-.2,.35,33,-.6,.06,0],[-.45,-.42,20,-.5,.12,.3],[.5,-.46,22,-.8,.04,0],[.6,.35,26,-.65,.14,.95],[.74,-.14,26,0,0,0],[-.5,.2,42,-.5,.05,0],[.1,.42,44,-.5,.05,0]],
      jack:{c:[.5,-7.5,-36],r:[4.8,1.25,6],p:0,w:.2,u:.8,v:.05,l:1.6,t:1.7},fry:{c:[0,-4.9,-24],r:[3.1,1,5],p:0,w:.1,u:.4,v:.05,l:1.8,t:1}},
    week:{st:[[-.03,-.01,20,-1.05,.12,.1],[.55,.37,23,-.65,.14,.95],[-.42,.33,20,-.6,.08,0],[.52,-.46,20,-.75,.04,0],[.74,-.13,17,0,0,0],[.0,-.42,17,-.6,.1,.35],[-.6,-.38,18,-.6,.08,0],[-.45,-.5,19,-.6,.08,0],[-.66,-.52,17,-.6,.08,0]]}},
};
for(const s of [SCENES.wide,SCENES.tall])Object.assign(s.week,{jack:s.month.jack,fry:s.month.fry});
const QUIET=['#a4d2dc','#8fc0d2','#b5dcda','#a2c6da','#c6e2e0','#97ccd0'];   // the many small ones: silver water colours, never one of the six
const COAT={orca:'#3f7690',dolphin:'#7fb0c4',shark:'#86a9ba'};
const STAR=['whale','whaleshark','manta','sunfish','turtle','jelly'];          // by colour: red, yellow, blue, cream, green, pink
const ROOM=5,LEN=10,FOV=38,TAN=Math.tan(FOV/2*Math.PI/180);                         // the biggest session is LEN long; everyone else follows from volume
const glide=x=>{x=clamp(x,0,1);return x*x*x*(x*(6*x-15)+10)},land=x=>{x=clamp(x,0,1)-1;return 1+2.1*x*x*x+1.1*x*x};
let last={};   // so that hiding names does not play the arrival again, or move anybody
WORLDS.push({key:'aquarium',label:'Aquarium',bg:'#06405f',fg:'#fff',on:'#063650',make(el,P){
  el.classList.add('aquarium');
  const S=T.stage(el,{fov:FOV,shadows:false}),{scene,cam,canvas}=S,v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),bin=[];cam.near=.25;cam.far=400;
  const Q0=new THREE.Quaternion(),c0=v3(),c1=v3(),c2=v3(),c3=v3();
  // ---- who is who ----
  const maxOf=k=>Math.max(...P.sessions.map(s=>s[k])),priced=P.cost>0,top={tokens:maxOf('t'),cost:priced?maxOf('c'):maxOf('t')},of=by=>by==='cost'&&priced?'c':'t';   // without prices the sizes stay those of the tokens
  const order=[...P.sessions].sort((a,b)=>b.t-a.t),wh=animal('whale'),kinds=new Map(P.sessions.slice(0,6).map((s,i)=>[s.k,STAR[i]]));
  if(kinds.get(order[0].k)!=='whale'){kinds.set(P.sessions[0].k,kinds.get(order[0].k)||'orca');kinds.set(order[0].k,'whale')}
  let pods=0;for(const s of order)if(!kinds.has(s.k)){const r=s.t/top.tokens;kinds.set(s.k,r>.12&&kinds.size<24?'orca':r>.0155?(pods++%4===1?'shark':'dolphin'):r>.0028?'jack':'fry')}
  const VOL=LEN**3*wh.vol/(wh.x1-wh.x0)**3,many=k=>order.filter(s=>kinds.get(s.k)===k).length>5;
  const fish=order.map((s,i)=>{const kind=kinds.get(s.k),a=animal(kind),r=P.rank.get(s.k);
    return {s,i,a,kind,color:new THREE.Color(r<6?T.palette[r]:COAT[kind]||QUIET[Math.floor(hash(i,4)*QUIET.length)]),star:r<6,small:(kind==='jack'||kind==='fry')&&many(kind),big:kind==='whale',
      value:0,size:0,goal:0,come:1,delay:0,ph:hash(i,31)*TAU,beat:1,r1:hash(i,3),r2:hash(i,9),st:v3(),pos:v3(),vel:v3(),q:new THREE.Quaternion(),yaw:0,pitch:0,roll:0,look:0,lookV:0,want:0,kick:0,push:v3(),row:v3(),rowQ:new THREE.Quaternion(),line:0,alpha:1,x:0,y:0,px:0,d:9}});
  const byKey=new Map(fish.map(f=>[f.s.k,f])),bigs=fish.filter(f=>!f.small);
  // When many sessions are near the size of the biggest, the whole sea is drawn from farther off, all by the same factor.
  const crowd=bigs.reduce((a,f)=>a+(f.s.t/top.tokens)**(2/3),-1),zoomed=clamp(Math.sqrt(ROOM/Math.max(crowd,.01)),.3,1);
  const schools=['jack','fry'].map(kind=>{const l=fish.filter(f=>f.kind===kind&&f.small);
    l.forEach((f,i)=>{f.lag=(i*.6180339+.11)%1;const r=Math.sqrt((i*.7548777+.3)%1)*Math.sin(Math.PI*(.1+.82*f.lag))**.6,a=i*2.39996;f.ox=r*Math.cos(a);f.oy=r*Math.sin(a)});return {kind,l,clock:0,rate:1}}).filter(s=>s.l.length);
  // ---- light and water ----
  const U={time:{value:0},lamp:{value:1},haze:{value:.02},eye:{value:cam.position},sun:{value:v3()},sx:{value:v3()},sy:{value:v3()},net:{value:null}};
  const data=(d,w,h)=>{const t=new THREE.DataTexture(d,w,h);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;bin.push(t);return t};
  U.net.value=data(net(),256,256);U.net.value.wrapS=U.net.value.wrapT=THREE.RepeatWrapping;
  const sunAt=(x,y,z)=>{const s=U.sun.value.set(x,y,z).normalize();U.sx.value.crossVectors(s,v3(0,1,0)).normalize();U.sy.value.crossVectors(U.sx.value,s)};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(300,24,16),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,depthTest:false,vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader:WATER+`varying vec3 vP;void main(){vec3 d=normalize(vP),c=water(d);
    if(d.y>.04){float t=14./d.y;vec2 p=eye.xz+d.xz*t;c+=vec3(.55,.95,.85)*pow(ripple(p*.012)*1.5,1.3)*exp(-t*.026)*.8*lamp;}   // the surface, from below
    c+=vec3(.55,.9,.82)*beams(d)*.24;gl_FragColor=vec4(c+grain(),1.);}`}));sky.renderOrder=-9;sky.frustumCulled=false;scene.add(sky);
  // ---- one drawing per species ----
  const herds=[...new Set(fish.map(f=>f.kind))].map(kind=>{const list=fish.filter(f=>f.kind===kind),a=animal(kind),g=new THREE.BufferGeometry(),n=list.length,soft=kind==='jelly',at=(k,w)=>g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(n*w),w).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(a.i,1));for(const [k,q,w] of [['position',a.p,3],['normal',a.n,3],['uv',a.uv,2],['part',a.a,4],['hinge',a.h,4]])g.setAttribute(k,new THREE.BufferAttribute(q,w));
    at('move',4);at('tint',4);at('more',3);
    const m=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({uniforms:{...U,sheet:{value:a.px&&data(a.px.data,a.px.w,a.px.h)}},vertexShader:VERT(kind),fragmentShader:FRAG(kind),transparent:soft,depthWrite:!soft,side:soft?THREE.DoubleSide:THREE.FrontSide}),n);
    m.frustumCulled=false;m.renderOrder=soft?5:0;scene.add(m);const A=g.attributes;
    list.forEach((f,j)=>{Object.assign(f,{j,mesh:m,move:A.move.array,tint:A.tint.array,more:A.more.array});f.tint.set([f.color.r,f.color.g,f.color.b,1],j*4)});return {m,list,live:[m.instanceMatrix,A.move,A.tint,A.more]}});
  // the small ones are drawn simply; the chosen one is swapped for a finer drawing of the same volume while the camera is near
  const fine={};for(const h of herds){const kind=h.list[0].kind;if(kind!=='jack'&&kind!=='fry')continue;const a=animal(kind+'fine'),g=new THREE.BufferGeometry();g.setIndex(new THREE.BufferAttribute(a.i,1));
    for(const [k,q,w] of [['position',a.p,3],['normal',a.n,3],['uv',a.uv,2],['part',a.a,4],['hinge',a.h,4]])g.setAttribute(k,new THREE.BufferAttribute(q,w));
    for(const [k,w] of [['move',4],['tint',4],['more',3]])g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(w),w).setUsage(THREE.DynamicDrawUsage));
    const m=new THREE.InstancedMesh(g,h.m.material,1);m.frustumCulled=false;m.visible=false;scene.add(m);fine[kind]={m,g,f:null,k:Math.cbrt(animal(kind).vol/a.vol)}}
  // ---- rock and kelp, only at the lower corners, to frame the water ----
  const reef=new THREE.Group();scene.add(reef);{
    const g=new THREE.SphereGeometry(1,44,30),p=g.attributes.position;for(let i=0;i<p.count;i++){c0.fromBufferAttribute(p,i);const n=.72+.5*noise(c0.x*1.7+9,c0.y*1.7+c0.z*2.3)+.16*noise(c0.x*5+c0.z*4,c0.y*5+3)+.05*noise(c0.x*14,c0.y*14+c0.z*12);p.setXYZ(i,c0.x*n,c0.y*n,c0.z*n)}g.computeVertexNormals();
    const stone=new THREE.InstancedMesh(g,new THREE.ShaderMaterial({uniforms:U,vertexShader:'varying vec3 vN,vW;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:WATER+'varying vec3 vN,vW;void main(){vec3 V=eye-vW,N=normalize(vN);float d=length(V);V/=d;float u=N.y*.5+.5;vec3 c=mix(vec3(.010,.060,.105),vec3(.03,.20,.27),ss(.35,1.,u));c+=vec3(.10,.30,.28)*ripple(vW.xz*.11+vW.y*.04)*ss(.6,1.,u);c+=vec3(.10,.34,.36)*pow(1.-clamp(dot(N,V),0.,1.),3.)*ss(.4,.9,u);c=mix(c,water(-V),1.-exp(-d*haze*1.3));gl_FragColor=vec4(c*lamp+grain(),1.);}'}),7);
    // one strand: a stem with long leaves, bending further the higher it goes
    const q=[],ix=[],leaf=(y,s,l,k)=>{const b=q.length/4;for(let i=0;i<=5;i++){const t=i/5,w=.021*l/.2*Math.sin(Math.PI*Math.min(1,t*.93+.06)),x=s*(Math.sin(t*1.5)*l*.9),yy=y+l*.75*t*t+.01*t;q.push(x,yy+w,.02*Math.sin(t*5+k),t,x,yy-w,.02*Math.sin(t*5+k),t);if(i)ix.push(b+i*2-2,b+i*2-1,b+i*2,b+i*2,b+i*2-1,b+i*2+1)}};
    for(let i=0;i<14;i++){const b=i/14,c=(i+1)/14,n=q.length/4,w=.0045;q.push(-w,b,0,0,w,b,0,0,-w,c,0,0,w,c,0,0);ix.push(n,n+1,n+2,n+2,n+1,n+3)}for(let i=0;i<44;i++)leaf(.03+i*.0218,i%2?1:-1,.14+.06*hash(i,1)-.06*i/44,i);
    const kg=new THREE.BufferGeometry(),pos=[],lf=[];for(let i=0;i<q.length;i+=4){pos.push(q[i],q[i+1],q[i+2]);lf.push(q[i+3])}kg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));kg.setAttribute('leaf',new THREE.Float32BufferAttribute(lf,1));kg.setIndex(ix);
    const kelp=new THREE.InstancedMesh(kg,new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:`attribute float leaf;uniform float time;varying vec3 vW;varying vec2 vL;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);vec3 p=(instanceMatrix*vec4(position,1.)).xyz;float y=position.y,h=length(instanceMatrix[1].xyz),k=o.x*1.7+o.z;
      p.x+=-y*y*h*(.20+.10*sin(time*.42+k-y*1.6))+leaf*.10*sin(time*.9+y*9.+k);p.z+=y*y*h*.10*sin(time*.33+k*2.-y*2.);p.y-=y*y*h*.05;vL=vec2(y,leaf);vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:WATER+'varying vec3 vW;varying vec2 vL;void main(){vec3 V=eye-vW;float d=length(V);vec3 c=mix(vec3(.010,.075,.10),vec3(.09,.36,.30),vL.x*vL.x);c+=vec3(.16,.34,.18)*vL.y*vL.x;c=mix(c,water(-V/d),1.-exp(-d*haze*1.3));gl_FragColor=vec4(c*lamp+grain(),1.);}'}),12);
    for(const m of [stone,kelp]){m.frustumCulled=false;reef.add(m)}
    // corners of the view at each distance: [side, how far in, how low, distance, size...]
    reef.lay=()=>{const wide=W/H>=.95,o=new THREE.Object3D();[[-1,-.04,-1.12,30,7,5],[-1,.16,-1.22,36,8,5],[1,-.06,-1.05,31,6.5,6.4],[1,.12,-1.2,36,7,5],[1,.34,-1.24,44,10,4.4],[-1,.44,-1.26,46,11,4],[1,-.02,-.98,46,8,9]].forEach((r,i)=>{at(r[0]*(1-r[1]),r[2],r[3],o.position);o.rotation.set(0,i*2.1,0);o.scale.set(r[4]*(wide?1:.55),r[5]*(wide?1:.8),r[4]*.9);o.updateMatrix();stone.setMatrixAt(i,o.matrix)});
      for(let i=0;i<12;i++){const s=i%2?1:-1,d=[29,30,33,35,38,42][i>>1];at(s*(1-[.0,.07,.03,.13,.06,.18][i>>1]),-1.1,d,o.position);o.rotation.set(0,hash(i,2)*.8-.4,0);const h=(s<0?7.5:11)*(.7+.6*hash(i,3))*(wide?1:.8);o.scale.set(h*.9,h,h*.9);o.updateMatrix();kelp.setMatrixAt(i,o.matrix)}stone.instanceMatrix.needsUpdate=kelp.instanceMatrix.needsUpdate=true}}
  // ---- specks in the water, and bubbles ----
  const dots=(n,frag,extra={})=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('s',new THREE.BufferAttribute(new Float32Array(n),1).setUsage(THREE.DynamicDrawUsage));
    const m=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:{...U,px:{value:1},...extra},transparent:true,depthWrite:false,vertexShader:extra.vert.value,fragmentShader:frag}));m.frustumCulled=false;scene.add(m);return m};
  const motes=dots(260,WATER+`varying float vO,vF;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(.45,.85,.85),vec3(.85,1.,.95),lamp),ss(1.,mix(.0,.75,vF),r)*vO*lamp);}`,{vert:{value:`attribute float s;varying float vO,vF;uniform float time,px;uniform vec3 eye;
    void main(){vec3 b=vec3(34.,20.,26.),p=position*b+vec3(-time*(.22+s*.2),time*.05+.3*sin(time*.3+s*40.),0.);p=mod(p-eye+b*.5,b)-b*.5+eye+vec3(0.,0.,-b.z*.5);vec4 v=viewMatrix*vec4(p,1.);float d=-v.z;vF=smoothstep(4.,1.5,d);gl_Position=projectionMatrix*v;gl_PointSize=clamp(px*(.03+.035*s)/max(d,.4),1.,px*.028)*(1.+vF*.8);vO=mix(.42,.10,vF)*smoothstep(.5,1.4,d)*smoothstep(26.,14.,d);}`}});
  for(let i=0;i<260;i++){motes.geometry.attributes.position.array.set([hash(i,1),hash(i,2),hash(i,3)],i*3);motes.geometry.attributes.s.array[i]=hash(i,5)}motes.renderOrder=7;
  const BN=60,foam=dots(BN,`precision highp float;varying float vS;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.||vS<=0.)discard;float e=smoothstep(.62,.95,r)*smoothstep(1.,.96,r),h=smoothstep(.2,.05,length(q-vec2(-.17,-.18)));gl_FragColor=vec4(.85,1.,.97,.08+.7*e+.85*h);}`,{vert:{value:`attribute float s;varying float vS;uniform float px;void main(){vS=s;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=s*px/max(.3,-v.z);}`}});
  foam.renderOrder=8;const bub=Array.from({length:BN},()=>({p:v3(),v:v3(),s:0,t:9}));let bubN=0,foamy=0;
  const burst=(p,r,n)=>{if(T.reduced)return;for(let i=0;i<n;i++){const b=bub[bubN++%BN];b.p.set(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(r).add(p);b.v.set((Math.random()-.5)*r*.8,(.5+Math.random())*(.5+r*.35),(Math.random()-.5)*r*.8);b.s=r*(.03+.07*Math.random()**2);b.t=-Math.random()*.25}foamy=3};
  // ---- interface ----
  let W=1,H=1,mode='swim',hover=null,sel=null,lit=null,age=T.reduced?9:0;
  const again=last.hide!==undefined&&last.hide!==T.hide&&last.key===P.key;const kept=again?last:null;if(kept){age=9;U.time.value=kept.time;schools.forEach((s,i)=>{s.clock=kept.clocks[i]});fish.forEach((f,i)=>{f.beat=kept.beats[i]})}last={key:P.key,hide:T.hide,time:0,mode:'swim',by:'tokens',clocks:[0,0],beats:new Float32Array(fish.length)};const keep=last;
  const ui=T.calm(el,P,{say:by=>by==='cost'&&!priced?`No prices here, so size still means tokens. ${T.press} one.`:`Bigger fish ${by==='cost'?'cost more':'used more tokens'}. ${T.press} one.`,
    pairs:[['Arrangement',[['swim','Swim'],['row','Line up']],'swim',k=>{T.close();mode=k;if(k==='row')rows();stir();hush=T.reduced?0:1.55;think=0}]],
    change(){T.close();measure();if(mode==='row')rows();stir()},show(){if(sel)T.close();measure();if(mode==='row')rows();stir()},
    day(){const k=of(ui.by);dayCard(P.days.reduce((a,b)=>b[k]>a[k]?b:a))},session(){pick([...fish].sort((a,b)=>b.value-a.value)[0])}});
  const shade=T.el('div','shade');el.insertBefore(shade,ui.head);
  const names=T.el('div','names');el.insertBefore(names,ui.head);const tip=T.el('div','tip',null,el);tip.hidden=true;
  const dayCard=d=>{const i=P.days.indexOf(d);sel=null;T.card({title:T.date(d.k,{weekday:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices`,items:T.sessionItems(d),prev:i?()=>dayCard(P.days[i-1]):null,next:i<P.days.length-1?()=>dayCard(P.days[i+1]):null,close(){lit=null}});lit=new Set(d.rows.map(r=>r.s));fly()};
  // How much each session has used by the day shown, and so how big its animal should be
  const measure=()=>{const k=of(ui.by),now=ui.now===P?null:new Map(ui.now.sessions.map(s=>[s.k,s]));
    for(const f of fish){const g=now?now.get(f.s.k):f.s,was=f.value;f.now=g;f.value=g?g[k]:0;f.goal=g?Math.cbrt(f.value/top[ui.by]*VOL/f.a.vol)*zoomed:0;if(f.value&&!was&&age>3&&!opening)f.come=T.reduced?1:0}
    if(T.reduced)for(const f of fish)f.size=f.goal;ranked=[...fish].filter(f=>f.value).sort((a,b)=>b.value-a.value)};
  let ranked=[];
  // ---- the opening view ----
  const home={tilt:.1,dist:14,piv:v3(),q:new THREE.Quaternion(),pos:v3()};let sc=null,pl=null;
  const at=(x,y,d,o)=>o.set(x*TAN*W/H*d,y*TAN*d,-d).applyQuaternion(home.q);
  const place=()=>{const A=W/H;sc=A<.95?SCENES.tall:SCENES.wide;pl=sc[P.key==='week'&&crowd<1.1&&(fish.length<2||fish.length>4)?'week':P.key!=='year'&&P.key!=='total'&&crowd<2.4?'month':'total'];home.tilt=sc.tilt;home.q.setFromAxisAngle(v3(1,0,0),sc.tilt);const near=A<.95?T.mix(1,.76,clamp((A-.5)/.4,0,1)):1;home.dist=pl.st[0][2]*near+1.5;at(0,0,home.dist,home.piv);
    sunAt(...sc.sun);U.haze.value=sc.haze;let q=0;
    bigs.forEach((f,i)=>{let c=pl.st[i];if(!c&&bigs.length>pl.st.length+POD.length){const k=q++,x=((k*.6180339+.4)%1)*1.7-.85,y=((k*.7548777+.2)%1)*1.35-.62;c=[x,x<-.2&&y>.2?y-.62:y,30+((k*.5698403)%1)*18,-.45,.04,0]}
      if(!c){const o=POD[q++%POD.length];c=[A<.95?o[0]*1.5-.6:o[0],A<.95?o[1]*.4+.13:o[1],o[2]*(A<.95?1.25:1),-.45,.04,0]}const low=A<.95&&c[1]>-.3?.08*clamp((A-.6)/.3,0,1):0;const out=A<.95&&i?1+.32*clamp((A-.6)/.3,0,1):1;at(clamp(c[0]*out,-.86,.86),c[1]*(c[1]>.1?1-low*2:1)-low,c[2]*near,f.st);[f.yaw,f.pitch,f.roll]=[c[3],c[4],c[5]||0];f.delay=.15+i*.1});reef.lay()};
  // ---- line up: everybody side on at one distance, biggest first, so the sizes can be compared like a chart ----
  const POSE={manta:[-.25,.0,1.05],turtle:[-.25,0,.75],jelly:[0,0,0]},box={},E=new THREE.Euler();E.order='YZX';
  const poseBox=kind=>{if(box[kind])return box[kind];const [y,p,r]=POSE[kind]||[-.25,0,0],a=animal(kind);E.set(r,y,p);Q0.setFromEuler(E);const b={x0:9,x1:-9,y0:9,y1:-9,z:0,q:Q0.clone()};for(let i=0;i<a.p.length;i+=9){c0.set(a.p[i],a.p[i+1],a.p[i+2]).applyQuaternion(Q0);b.x0=Math.min(b.x0,c0.x);b.x1=Math.max(b.x1,c0.x);b.y0=Math.min(b.y0,c0.y);b.y1=Math.max(b.y1,c0.y);b.z=Math.max(b.z,c0.z)}return box[kind]=b};
  // the few that get a name: the largest, and never one name twice
  const named=()=>{const l=new Set(),used=new Set(),n=nameCount();for(const f of ranked){if(l.size>=n)break;const t=T.name(f.s.k);if(!used.has(t)){used.add(t);l.add(f)}}return l};
  const rows=()=>{const hd=ui.head.getBoundingClientRect(),o=el.getBoundingClientRect(),tl=ui.tools.getBoundingClientRect(),small=W<760,mx=small?14:W*.03,y0=(small?100:72),yHead=hd.bottom-o.top+14,xHead=hd.right-o.left+30,yEnd=tl.top-o.top-14,tags=named();
    const lay=(s,put)=>{let y=small?yHead:y0,i=0;while(i<ranked.length){const x0=y<yHead?Math.max(mx,xHead):mx,room=W-mx-x0,line=[];let w=0,up=0,h=0;const gap=small?6:tags.has(ranked[i])?28:clamp(s*.28,7,26);
        while(i<ranked.length){const f=ranked[i],b=poseBox(f.kind),near=s/Math.max(.4,1-b.z*f.goal*s*2*TAN/H),fw=(b.x1-b.x0)*f.goal*near,fh=(b.y1-b.y0)*f.goal*near,slot=Math.max(fw,tags.has(f)?(small?84:118):0);if(line.length&&w+slot+gap>room)break;if(slot>room+1)return 1e6;line.push([f,b,fw,fh,slot]);w+=slot+gap;h=Math.max(h,fh);if(tags.has(f))up=small?50:56;i++}
        const extra=i<ranked.length||line.length>2?(room-w+gap)/line.length:0,step=extra<room/line.length*.5?extra:gap;let x=x0+(step===gap?0:step/2);
        if(put)for(const [f,b,fw,fh,slot] of line){put(f,b,x+slot/2,y+h/2,y+h/2+fh/2,slot+step);x+=slot+gap+step-(step===gap?gap:0)}
        y+=h+up+(small?5:9)}return y-9};
    let lo=1,hi=400;for(let i=0;i<24;i++){const m=(lo+hi)/2;lay(m)>yEnd?hi=m:lo=m}const d=H/(2*TAN*lo);home.row=d;
    const slack=Math.max(0,yEnd-lay(lo))/2;
    lay(lo,(f,b,cx,cy,foot,slot)=>{cy+=slack;foot+=slack;const u=1/lo;c0.set((cx-W/2)*u-(b.x0+b.x1)/2*f.goal,(H/2-cy)*u-(b.y0+b.y1)/2*f.goal,-d);f.row.copy(c0).applyQuaternion(home.q);f.rowQ.copy(home.q).multiply(b.q);f.foot=[cx,foot,slot]})};
  // ---- camera: an orbit round a point, flown from shot to shot ----
  const eye={piv:v3(),dist:14,yaw:0,pitch:0,shiftX:0,shiftY:0},from={piv:v3(),dist:1,yaw:0,pitch:0,shiftX:0,shiftY:0},to={piv:v3(),dist:1,yaw:0,pitch:0,shiftX:0,shiftY:0};let flight=9;
  const spin={yaw:0,pitch:0,vy:0,vp:0,zoom:1,z:1},lean={x:0,y:0};
  const fly=()=>{for(const k of ['dist','yaw','pitch','shiftX','shiftY'])from[k]=eye[k];from.piv.copy(eye.piv);flight=T.reduced?9:0;spin.yaw=spin.pitch=spin.vy=spin.vp=0;spin.zoom=spin.z=1;tip.hidden=true};
  const aim=()=>{to.yaw=0;to.pitch=-home.tilt;to.shiftX=to.shiftY=0;to.piv.copy(home.piv);to.dist=home.dist;
    if(sel){const f=sel,wide=W>760,free=wide?W-400:W,b=f.a,len=Math.max(b.x1-b.x0,(b.y1-b.y0)*1.15,b.z1*1.5)*f.size;c0.set(f.big?.17:(b.x0+b.x1)/2,(b.y0+b.y1)/2*(f.kind==='jelly'?.8:.5),0).multiplyScalar(f.size).applyQuaternion(f.q);
      to.piv.copy(f.pos).add(c0);const w=f.big?.92:.6,fh=wide?H*.62:H*.36;to.dist=Math.max(.9,len*H/(2*TAN)/Math.min(free*w,fh*1.75)*(f.big?(wide?.6:.56):1));to.yaw=f.line>.5?0:.12;to.pitch=f.line>.5?-home.tilt:-home.tilt*.5;to.shiftX=wide?200:0;to.shiftY=wide?-10:H*.17}
    else if(lit&&W>760)to.shiftX=120};
  const see=(dt)=>{aim();flight+=dt/.95;const k=glide(flight),hop=Math.sin(Math.PI*clamp(k,0,1));
    if(flight>=1){for(const q of ['dist','yaw','pitch','shiftX','shiftY'])eye[q]=to[q];eye.piv.copy(to.piv)}
    else{for(const q of ['yaw','pitch','shiftX','shiftY'])eye[q]=T.mix(from[q],to[q],k);eye.dist=Math.exp(T.mix(Math.log(from.dist),Math.log(to.dist),k))+hop*.07*from.piv.distanceTo(to.piv);eye.piv.lerpVectors(from.piv,to.piv,k)}
    if(!drag){spin.yaw+=spin.vy*dt;spin.pitch+=spin.vp*dt;const e=Math.exp(-dt*(Math.abs(spin.yaw)>.8&&spin.yaw*spin.vy>0?9:3.2));spin.vy*=e;spin.vp*=e}
    spin.yaw=clamp(spin.yaw,-1.15,1.15);spin.pitch=clamp(spin.pitch,-.75,.7);spin.z=T.reduced?spin.zoom:T.mix(spin.z,spin.zoom,1-Math.exp(-dt*7));
    const t=U.time.value,calm=T.reduced?0:mode==='row'?.25:1,s=sel?.3:1;lean.x=T.mix(lean.x,(ptr.on?ptr.x/W-.5:0),1-Math.exp(-dt*2));lean.y=T.mix(lean.y,(ptr.on?ptr.y/H-.5:0),1-Math.exp(-dt*2));
    const yaw=eye.yaw+spin.yaw+(Math.sin(t*.13)*.035+lean.x*.07)*calm*s,pit=eye.pitch+spin.pitch+(Math.sin(t*.17+1)*.012+lean.y*.03)*calm*s,d=eye.dist*spin.z,c=Math.cos(pit);
    cam.position.set(eye.piv.x+Math.sin(yaw)*c*d,eye.piv.y+Math.sin(pit)*d,eye.piv.z+Math.cos(yaw)*c*d);cam.lookAt(eye.piv);
    if(eye.shiftX||eye.shiftY)cam.setViewOffset(W,H,eye.shiftX,eye.shiftY,W,H);else if(cam.view)cam.clearViewOffset();cam.updateMatrixWorld()};
  // ---- swimming ----
  const loop=(u,o,k)=>o.set(k.c[0]+k.r[0]*Math.cos(u),k.c[1]+k.r[1]*Math.sin(u+k.p)+k.w*Math.sin(2*u+1),k.c[2]+k.r[2]*Math.sin(u));
  const M=new THREE.Matrix4(),one=v3(1,1,1),Y=v3(0,1,0),scale=v3(),turn=a=>a-TAU*Math.round(a/TAU);let moving=9;
  const stir=()=>{moving=9};
  const swim=(dt,real)=>{const t=U.time.value,soft=k=>real>0?1-Math.exp(-real*k):1;
    for(const s of schools){const held=s.l.some(f=>f===hover||f===sel);s.rate=T.mix(s.rate,held?.12:1,soft(4));s.clock+=dt*s.rate}
    for(const f of fish){
      const ready=age>=8?1:land((age-f.delay)/1.75);
      f.size=Math.abs(f.goal-f.size)<1e-4?f.goal:T.mix(f.size,f.goal,T.reduced?1:soft(5));if(f.come<1)f.come=Math.min(1,f.come+dt/1.5);
      // hovering is a spring, so the turn starts at once and settles softly
      const want=f===sel?.55:f===hover?1:lit?(lit.has(f.s.k)?.35:0):0;
      if(T.reduced)f.look=want;else{f.lookV+=((want-f.look)*70-f.lookV*13)*real;f.look+=f.lookV*real}
      f.kick*=Math.exp(-real*1.8);
      let yaw,pit,roll,bend=0,n=f.big?.55:.8;
      if(f.small){const s=f.kind==='fry'?schools[schools.length-1]:schools[0],k=pl[f.kind],u=k.u+s.clock*k.v+f.lag*k.l;loop(u,c1,k);loop(u+.03,c2,k);c2.sub(c1).normalize();c3.set(-c2.z,0,c2.x).normalize();
        const br=1+.16*Math.sin(t*.35+f.lag*5);c1.addScaledVector(c3,f.ox*k.t*br+.12*Math.sin(t*.9+f.ph)).addScaledVector(c3.cross(c2),f.oy*k.t*.85*br+.1*Math.sin(t*.7+f.ph*2));
        c1.applyQuaternion(home.q);yaw=Math.atan2(-c2.z,c2.x)+.14*Math.sin(t*1.1+f.ph)*f.r1;pit=Math.asin(clamp(c2.y,-.7,.7));roll=.25*Math.sin(u*2+f.ph*.1);n=1}
      else{const w=f.big?.6:1,a=((f.big?.32:.26)+f.goal*.02)*(W/H<.95?.6:1);c1.copy(f.st);c1.x+=a*Math.sin(t*.21*w+f.ph);c1.y+=a*.7*Math.sin(t*.33*w+f.ph*1.7);c1.z+=a*Math.sin(t*.17*w+f.ph*2.3);
        yaw=f.yaw+.09*Math.sin(t*.19*w+f.ph*1.3);pit=f.pitch+.05*Math.sin(t*.33*w+f.ph*1.7+1.2);roll=f.roll+.06*Math.sin(t*.27*w+f.ph);bend=.18*Math.sin(t*.19*w+f.ph*1.3)}
      const off=(1-ready)*1+(1-glide(f.come))*.8;if(off){c1.x-=off*(f.small?5:9);c1.y-=off*(f.small?3:5);c1.z-=off*(f.small?16:24)}
      // into the row and out of it, the biggest first
      f.line=T.reduced?+(mode==='row'):clamp(f.line+(mode==='row'?1:-1)*real/1.15,-Math.min(.35,f.i*.03),1+Math.min(.35,f.i*.03));const g=glide(clamp(f.line,0,1));
      E.set(roll,yaw,pit);f.q.setFromEuler(E);
      if(g>0){c2.copy(f.row);c2.y+=.03*Math.sin(t*.8+f.ph)*f.goal;c1.lerp(c2,g);c1.y+=Math.sin(Math.PI*g)*(f.r2-.5)*2;f.q.slerp(f.rowQ,g);bend*=1-g}
      // a look at you: the nose comes round towards the eye, and the body bends into the turn
      const l=clamp(f.look,-.2,1.3);
      if(Math.abs(l)>.002){c2.copy(cam.position).sub(c1);const now=Math.atan2(-(c3.set(1,0,0).applyQuaternion(f.q)).z,c3.x),d=turn(Math.atan2(-c2.z,c2.x)-now),a=clamp(d,-1.5,1.5)*(f.kind==='jelly'?0:f.big?.34:f===sel?.5:.62)*l;Q0.setFromAxisAngle(Y,a);f.q.premultiply(Q0);bend+=clamp(a,-1,1)*1.1*(1-l*.55);
        if(f.kind==='jelly'){Q0.setFromAxisAngle(c3.set(0,0,1),-.35*l);f.q.premultiply(Q0);Q0.setFromAxisAngle(c3.set(1,0,0),.3*l);f.q.premultiply(Q0)}}
      // small fish make way for the pointer, and dart when something splashes
      if(f.small){let px=0,py=0;if(!T.reduced&&ptr.on&&!sel&&!drag&&f!==hover&&f!==sel&&mode==='swim'){const dx=f.x-ptr.x,dy=f.y-ptr.y,d=Math.hypot(dx,dy)||1,R=70;if(d<R){const p=(1-d/R)**2*46*f.d/(H/(2*TAN));px=dx/d*p;py=-dy/d*p}}
        let pz=0;if(sel&&f!==sel&&(sel.small||f.small)){c2.copy(cam.position).sub(sel.pos).normalize();c3.copy(c1).sub(sel.pos);const a=c3.dot(c2),L=sel.size*(sel.a.x1-sel.a.x0),R=L*(a>0?.85:.7)+f.size*.62;if(a>-L){c3.addScaledVector(c2,-a);const d=c3.length()||1e-3;if(d<R*1.6){const p=(R*1.6-d)*.72/d;px=c3.x*p;py=c3.y*p;pz=c3.z*p}}}
        const e=soft(5);f.push.x=T.mix(f.push.x,px,e);f.push.y=T.mix(f.push.y,py,e);f.push.z=T.mix(f.push.z,pz,e);c1.addScaledVector(f.push,1-g)}
      if(f.kick>.01){c2.set(1,0,0).applyQuaternion(f.q);c1.addScaledVector(c2,Math.sin(Math.min(1,(1-f.kick)*2.2)*Math.PI)*f.kick*f.size*.12)}
      f.pos.copy(c1);
      f.ph+=0;f.beat+=dt*(f.big?.95:f.small?5.2:f.kind==='manta'||f.kind==='turtle'?1.25:f.kind==='jelly'?1.7:f.kind==='sunfish'?1.6:2.3)*(1+f.look*(f.small?1.1:.7)+f.kick*2.5);
      // whoever swims between the eye and the chosen one turns to glass
      let al=1;if(sel&&f!==sel&&flight>.35){const r=(f.a.x1-f.a.x0)*.5*f.size;c2.copy(to.piv).sub(cam.position);const D=c2.length();c2.divideScalar(D);c3.copy(c1).sub(cam.position);const along=c3.dot(c2);if(along<D-.2*r&&along>-r&&Math.sqrt(Math.max(0,c3.lengthSq()-along*along))<r*.75+D*.16)al=.0}
      f.alpha=Math.abs(al-f.alpha)<.01?al:T.mix(f.alpha,al,soft(11));
      scale.setScalar(Math.max(f.size,1e-5));M.compose(c1,f.q,scale);f.mesh.setMatrixAt(f.j,M);
      let i=f.j*4;f.move[i]=f.beat+f.ph;f.move[i+1]=n*(1+f.look*.35+f.kick*.7);f.move[i+2]=bend;f.tint[i+3]=f.alpha;
      i=f.j*3;f.more[i]=f.big?(.05+.1*Math.sin(t*.12))*(1-g):0;f.more[i+1]=clamp(f.look,0,1.2)+f.kick*.5;f.dim=T.mix(f.dim||0,sel&&f!==sel?(sel.small?7:.9):0,soft(4));f.more[i+2]=T.mix(f.star?.48:1,.2,g)*(1+f.dim)}
    for(const kind in fine){const o=fine[kind],A=o.g.attributes;if(sel&&sel.kind===kind)o.f=sel;else if(flight>=1)o.f=null;const f=o.f;o.m.visible=!!f;if(!f)continue;
      scale.setScalar(f.size*o.k);M.compose(f.pos,f.q,scale);o.m.setMatrixAt(0,M);o.m.instanceMatrix.needsUpdate=true;
      for(let i=0;i<4;i++){A.move.array[i]=f.move[f.j*4+i];A.tint.array[i]=f.tint[f.j*4+i]}for(let i=0;i<3;i++)A.more.array[i]=f.more[f.j*3+i];A.move.needsUpdate=A.tint.needsUpdate=A.more.needsUpdate=true;f.tint[f.j*4+3]=-1}
    for(const h of herds)for(const a of h.live)a.needsUpdate=true};
  const project=()=>{for(const f of fish){c0.copy(f.pos);f.d=c0.distanceTo(cam.position);c0.project(cam);f.x=(c0.x*.5+.5)*W;f.y=(.5-c0.y*.5)*H;f.front=c0.z<1;f.px=f.size*H/(2*TAN*f.d)}};
  // ---- names: beside the few largest, always in open water ----
  const nameCount=()=>W<560?3:W<1000?4:mode==='row'?7:P.key==='week'?5:6;
  const labels=Array.from({length:8},()=>{const n=T.el('div','',null,names);n.hidden=true;return {n,b:T.el('b','',null,n),v:T.el('span','',null,n),f:null,x:0,y:0,dx:0,dy:0,o:0,w:0,h:0}});let think=0,hush=0;
  const cloud={},spread=kind=>{if(cloud[kind])return cloud[kind];const p=animal(kind).p,seen=new Set(),k=[];for(let i=0;i<p.length;i+=3){const key=Math.round(p[i]/.05)+','+Math.round(p[i+1]/.05)+','+Math.round(p[i+2]/.05);if(!seen.has(key)&&p[i+1]>-.75){seen.add(key);const h=animal(kind).h,q=i/3*4;k.push([p[i],p[i+1],p[i+2],h[q],h[q+1],h[q+2],h[q+3],animal(kind).a[q+2]])}}return cloud[kind]=k};
  const trace=f=>{const p=[];for(const c of spread(f.kind)){c0.set(c[0],c[1],c[2]);if(c[6]){const i=f.j*4,a=c[6]*f.move[i+1]*Math.sin(f.move[i]*(f.big?.5:1)-c[7]*1.1)*(.4+.6*c[7]),y=c0.y-c[4],z=c0.z-c[5];c0.y=c[4]+y*Math.cos(a)+z*Math.sin(a);c0.z=c[5]+z*Math.cos(a)-y*Math.sin(a)}   // arms where they are in the stroke
    c0.multiplyScalar(f.size).applyQuaternion(f.q).add(f.pos).project(cam);p.push([(c0.x*.5+.5)*W,(.5-c0.y*.5)*H,c[6]])}return p};
  const settle=()=>{   // which names to show, and where: tried above and below each animal, the emptiest water wins
    const list=[...named()].filter(f=>f.front&&f.come>=1&&(mode==='row'||!f.small&&(f.a.x1-f.a.x0)*f.px>44&&f.x>-20&&f.x<W+20));
    const show=!sel&&age>2.1&&!lit&&hush<=0;for(const l of labels)if(l.f&&(!show||!list.includes(l.f)||l.f===hover))l.o=0;
    if(!show)return;
    const pts=[];for(const f of bigs)if(f.value&&f.front){f.pts=f.i<24||list.includes(f)?trace(f):[[f.x,f.y,0]];for(const p of f.pts)pts.push(p)}for(const s of schools)for(const f of s.l)if(f.value)pts.push([f.x,f.y]);
    const o=el.getBoundingClientRect(),ban=[ui.head,ui.tools].map(e=>{const b=e.getBoundingClientRect();return [b.left-o.left-14,b.top-o.top-10,b.right-o.left+14,b.bottom-o.top+10]});ban.push([0,0,W,W<760?98:62]);if(W>760)ban[1][2]=Math.max(ban[1][2],560);
    const done=[];
    for(const f of list){if(f===hover)continue;let l=labels.find(l=>l.f===f)||labels.find(l=>l.o===0&&l.now<.02||!l.f);if(!l)continue;
      const fresh=l.f!==f;if(fresh){l.f=f;l.now=0}const text=T.name(f.s.k),val=T.fmt(ui.by,ui.by==='cost'?f.now.c:f.now.t);if(l.t!==text+val+mode){l.t=text+val+mode;l.b.textContent=text;l.v.textContent=val;l.up=f.kind==='jelly';l.n.hidden=false;l.n.classList.toggle('first',f===ranked[0]);l.n.style.maxWidth=mode==='row'?Math.max(76,Math.min(230,f.foot[2]-10))+'px':'';l.w=l.n.offsetWidth;l.h=l.n.offsetHeight}
      let best=1e9,bx=0,by=0;const ts=mode==='row'?[[f.foot[0],f.foot[1]+5+l.h/2,0]]:[];
      if(mode!=='row'){let x0=1e9,x1=-1e9;for(const p of f.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0])}for(let i=0;i<7;i++){const x=T.mix(x0,x1,.08+i*.14);let a=1e9,b=-1e9;for(const p of f.pts)if(Math.abs(p[0]-x)<l.w/2+4&&!(f.big&&p[2])){a=Math.min(a,p[1]);b=Math.max(b,p[1])}if(b>-1e8){ts.push([x,b+l.h/2+(f.kind==='manta'?20:9),(f.big?Math.abs(i-4)*7:Math.abs(i-3)*2)+(l.up?60:0)]);ts.push([x,a-l.h/2-9,(f.big?45:5)+Math.abs(i-3)*2])}}}
      for(const [x0,y,c] of ts){const x=clamp(x0,l.w/2+16,W-l.w/2-16);let s=c+Math.abs(x-x0)*.1+(mode==='row'?0:34*Math.max(0,1-y/H/.3))+(mode==='row'||f.big?0:Math.hypot(x-f.x,y-f.y)*.09);const m=l.f.big&&mode!=='row'?20:7,a=[x-l.w/2-m,y-l.h/2-4,x+l.w/2+m,y+l.h/2+4];if(a[0]<8||a[2]>W-8||a[1]<60||a[3]>H-8)s+=900;for(const b of ban)if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])s+=900;for(const b of done)if(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1])s+=900;
        if(mode!=='row')for(const p of pts)if(p[0]>a[0]&&p[0]<a[2]&&p[1]>a[1]&&p[1]<a[3])s+=9;if(!fresh&&mode!=='row')s+=Math.min(26,Math.hypot(x-f.x-l.dx,y-f.y-l.dy)*.16);if(s<best){best=s;bx=x;by=y}}
      l.bad=best>=(f===ranked[0]?700:W<560?125:62);l.o=l.bad?0:1;l.dx=bx-f.x;l.dy=by-f.y;if(fresh||l.now<.02){l.x=l.dx;l.y=l.dy}if(!l.bad)done.push([bx-l.w/2-7,by-l.h/2-4,bx+l.w/2+7,by+l.h/2+4])}
  };
  const letter=(dt)=>{think-=dt;hush-=dt;if(think<=0){think=.3;settle()}const e=T.reduced?1:1-Math.exp(-dt*3.5),q=T.reduced?1:1-Math.exp(-dt*9);
    for(const l of labels){if(!l.f)continue;l.now=(l.now||0)+(l.o-(l.now||0))*q;if(l.now<.02&&!l.o){if(!l.n.hidden){l.n.hidden=true;l.t='';l.f=null}continue}l.x=T.mix(l.x,l.dx,e);l.y=T.mix(l.y,l.dy,e);l.n.style.opacity=l.now.toFixed(3);l.n.style.transform=`translate(${(l.f.x+l.x).toFixed(1)}px,${(l.f.y+l.y).toFixed(1)}px) translate(-50%,-50%)`}};
  // ---- touch, click, keys ----
  const ptr={on:false,x:0,y:0,touch:false},ray=new THREE.Raycaster(),v2=new THREE.Vector2(),probe=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));probe.matrixAutoUpdate=false;const hits=[];
  const under=(x,y,slack)=>{v2.set(x/W*2-1,1-y/H*2);ray.setFromCamera(v2,cam);let best=null,bd=1e9;
    for(const f of fish){if(!f.value||f.alpha<.5||!f.front)continue;const d=Math.hypot(f.x-x,f.y-y),R=f.px*Math.max(f.a.x1,-f.a.x0,f.a.y1,-f.a.y0,f.a.z1);if(d>R+slack)continue;
      if(f.small||f.px<60){const r=Math.max(slack,f.px*.36);if(d<r&&f.d+d*.02<bd){bd=f.d+d*.02;best=f}continue}
      probe.geometry=f.mesh.geometry;f.mesh.getMatrixAt(f.j,probe.matrixWorld);hits.length=0;probe.raycast(ray,hits);for(const h of hits)if(h.distance<bd){bd=h.distance;best=f}}
    return best};
  const point=()=>{if(ptr.held&&Math.hypot(ptr.x-ptr.held[0],ptr.y-ptr.held[1])>8)ptr.held=null;const f=ptr.on&&!ptr.touch&&!ptr.held&&!drag&&age>1?under(ptr.x,ptr.y,hover?.small?24:15):null;if(f!==hover){hover=f;stir();think=Math.min(think,.05)}canvas.style.cursor=f?'pointer':'grab';
    const show=f&&f!==sel;tip.hidden=!show;if(show){if(tip.f!==f||tip.v!==f.value){tip.f=f;tip.v=f.value;tip.replaceChildren();T.el('b','',T.full(f.s.k),tip);tip.append(T.el('br'),`${T.tok(f.now.t)} tokens, ${T.usd(f.now.c)}`);tip.w=tip.offsetWidth;tip.h=tip.offsetHeight}
      let x=ptr.x+18,y=ptr.y-tip.h-14;
      if(!f.small){let a=1e9,b=-1e9;x=ptr.x-tip.w/2;for(const p of trace(f))if(Math.abs(p[0]-ptr.x)<tip.w/2+6){a=Math.min(a,p[1]);b=Math.max(b,p[1])}y=a-tip.h-10;if(y<66)y=b+12;if(b<0||y>H-tip.h-90||y<66)y=clamp(ptr.y-tip.h-30,66,H)}else if(y<66)y=ptr.y+22;
      tip.style.transform=`translate(${clamp(x,8,W-tip.w-8)}px,${y}px)`}};
  const pick=f=>{if(!f?.now)return;const i=ranked.indexOf(f),was=sel;sel=f;lit=null;if(was!==f){fly();ptr.held=[ptr.x,ptr.y];f.kick=1;burst(f.pos,f.size*.8,f.small?10:22)}hover=null;stir();
    const g=f.now;T.card({title:T.full(g.k),sub:`${T.tok(g.t)} tokens, ${T.usd(g.c)} at API prices`,items:g.rows.map(r=>[T.date(r.d,{weekday:'short'}),r.t,r.c]),prev:i>0?()=>pick(ranked[i-1]):null,next:i<ranked.length-1?()=>pick(ranked[i+1]):null,close(){sel=null;fly();think=.4}})};
  let drag=null;const pts=new Map(),local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};canvas.style.touchAction='none';canvas.style.cursor='grab';
  canvas.addEventListener('pointerdown',e=>{const [x,y]=local(e);pts.set(e.pointerId,[x,y]);try{canvas.setPointerCapture(e.pointerId)}catch{}ptr.touch=e.pointerType==='touch';Object.assign(ptr,{x,y,on:true});if(age<2.9){age=9;stir()}drag={x,y,yaw:spin.yaw,pitch:spin.pitch,moved:0,zoom:spin.zoom,span:0,lx:x,ly:y,lt:performance.now()};spin.vy=spin.vp=0});
  canvas.addEventListener('pointermove',e=>{const [x,y]=local(e);Object.assign(ptr,{x,y,on:true,touch:e.pointerType==='touch',fresh:true});if(!drag||!pts.has(e.pointerId))return;pts.set(e.pointerId,[x,y]);
    if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a[0]-b[0],a[1]-b[1])||1;drag.span=drag.span||s;spin.zoom=clamp(drag.zoom*drag.span/s,.45,1.6);drag.moved=99;return}
    const dx=x-drag.x,dy=y-drag.y;drag.moved=Math.max(drag.moved,Math.hypot(dx,dy));if(drag.moved<5)return;spin.yaw=drag.yaw-dx*.0032;spin.pitch=drag.pitch+dy*.0026;const n=performance.now(),s=Math.max(8,n-drag.lt)/1000;spin.vy=T.mix(spin.vy,clamp(-(x-drag.lx)*.0032/s,-1.5,1.5),.5);spin.vp=T.mix(spin.vp,clamp((y-drag.ly)*.0026/s,-1,1),.5);drag.lx=x;drag.ly=y;drag.lt=n});
  const up=e=>{pts.delete(e.pointerId);const d=drag;if(!pts.size)drag=null;if(e.pointerType==='touch')ptr.on=false;if(!d||e.type!=='pointerup')return;if(performance.now()-d.lt>90||T.reduced)spin.vy=spin.vp=0;if(d.moved>=6)return;
    const [x,y]=local(e),f=under(x,y,e.pointerType==='touch'?26:15);if(f)pick(f);else{T.close();v2.set(x/W*2-1,1-y/H*2);ray.setFromCamera(v2,cam);burst(c0.copy(ray.ray.direction).multiplyScalar(9).add(ray.ray.origin),.9,12);for(const q of fish)if(q.small&&Math.hypot(q.x-x,q.y-y)<220)q.kick=.8+.2*q.r1}};
  canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('pointerleave',()=>{ptr.on=false});
  canvas.addEventListener('wheel',e=>{e.preventDefault();spin.zoom=clamp(spin.zoom*Math.exp(e.deltaY*.001),.45,1.6)},{passive:false});
  let peek=0,opening=true;
  return {get debug(){return {S,fish,bigs,labels,home,ui,ranked,sel,hover,cam,schools,spin,get mode(){return mode}}},
    size(w,h){W=w;H=h;S.size(w,h);for(const m of [motes,foam])m.material.uniforms.px.value=h*S.r.getPixelRatio()/(2*TAN);place();measure();if(opening){opening=false;if(kept)for(const b of ui.tools.querySelectorAll('button'))if((kept.by==='cost'&&b.textContent==='Cost')||(kept.mode==='row'&&b.textContent==='Line up'))b.click();for(const f of fish){f.size=f.goal;if(kept&&mode==='row')f.line=1+Math.min(.35,f.i*.03)}hush=0;aim();Object.assign(eye,{...to,piv:to.piv.clone()})}if(mode==='row')rows();stir();think=0},
    key(e,down){if(!down)return;if(age<2.9){age=9;stir()}if(ui.key(e))return;const s={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(s&&ranked.length){e.preventDefault();const i=ranked.indexOf(sel);pick(ranked[i<0?(s>0?0:ranked.length-1):clamp(i+s,0,ranked.length-1)])}},
    frame(dt){ui.frame(dt);age+=dt;const flow=T.reduced?0:dt;U.time.value+=flow;keep.time=U.time.value;keep.mode=mode;keep.by=ui.by;for(let i=0;i<schools.length;i++)keep.clocks[i]=schools[i].clock;for(let i=0;i<fish.length;i++)keep.beats[i]=fish[i].beat;U.lamp.value=age>2?1:sm(.0,1.5,age);
      if((peek-=dt)<=0||ptr.fresh){peek=.1;ptr.fresh=false;point()}
      if(!T.reduced||moving>0){swim(flow,dt);moving--}
      see(dt);project();letter(dt);
      if(foamy>0){foamy-=dt;const p=foam.geometry.attributes.position,s=foam.geometry.attributes.s;bub.forEach((b,i)=>{b.t+=dt;const on=b.t>0&&b.t<2.4;if(on){const e=Math.exp(-dt*1.8);b.v.x*=e;b.v.z*=e;b.p.addScaledVector(b.v,dt);b.p.x+=Math.sin(b.t*7+i)*dt*b.s*2}p.setXYZ(i,b.p.x,b.p.y,b.p.z);s.setX(i,on?b.s*sm(0,.2,b.t)*sm(2.4,1.6,b.t):0)});p.needsUpdate=s.needsUpdate=true}
      reef.sink=T.mix(reef.sink||0,mode==='row'?1:0,T.reduced?1:1-Math.exp(-dt*3));reef.position.y=-16*reef.sink;reef.visible=reef.sink<.98;
      foam.visible=foamy>0;sky.position.copy(cam.position);S.r.render(scene,cam)},
    destroy(){ui.destroy();for(const t of bin)t.dispose();probe.material.dispose();S.destroy();el.classList.remove('aquarium')}};
}});
}
