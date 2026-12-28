// Planets: every session is a world around one sun, first ones nearest to it. Volume is tokens.
// Skins are painted once by shaders into cube maps, then lit live, so close-ups are sharp and the whole system stays cheap.
{
let shut={key:'',at:0,hide:false};   // the world closed last, so switching Hide names does not play the opening again
WORLDS.push({key:'planets',label:'Planets',bg:'#04070d',fg:'#f4f1ea',on:'#0b111b',make(el,P){
  el.classList.add('planets');
  const FOV=28,S=T.stage(el,{fov:FOV,shadows:false}),{scene,cam,r}=S;r.sortObjects=true;
  const TAU=Math.PI*2,mix=T.mix,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
  const smooth=(x,a=0,b=1)=>{const k=clamp((x-a)/(b-a),0,1);return k*k*(3-2*k)},back=x=>{const k=clamp(x,0,1)-1;return 1+k*k*(2.1*k+1.1)};
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const span=P.last-P.from+1,FAR=40;   // FAR: how far the camera stands from the biggest planet
  let W=1,H=1,F=1,BIG=1;               // F: pixels per unit at distance 1. BIG: radius of the biggest planet, in world units

  // ---------- shaders ----------
  const NOISE=`
    #define sq(x) ((x)*(x))
    vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
    float gd(vec3 i,vec3 f,vec3 a){return dot(h33(i+a)*2.-1.,f-a);}
    float gn(vec3 p){vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);vec2 e=vec2(0,1);
      return 1.25*mix(mix(mix(gd(i,f,e.xxx),gd(i,f,e.yxx),u.x),mix(gd(i,f,e.xyx),gd(i,f,e.yyx),u.x),u.y),mix(mix(gd(i,f,e.xxy),gd(i,f,e.yxy),u.x),mix(gd(i,f,e.xyy),gd(i,f,e.yyy),u.x),u.y),u.z);}
    float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<9;i++){if(i>=n)break;s+=a*gn(p);p=p*2.03+vec3(7.1,3.7,5.3);a*=.5;}return s;}
    float ridge(vec3 p,int n){float a=.5,s=0.,w=1.;for(int i=0;i<8;i++){if(i>=n)break;float v=1.-abs(gn(p));v*=v*w;w=clamp(v*1.6,0.,1.);s+=a*v;p=p*2.07+vec3(3.1,8.7,1.3);a*=.5;}return s;}
    vec3 turn(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}`;
  // The outline of a rock: a lumpy, stretched ball whose average size is still its true size
  const ROCK=`float lump(vec3 d,vec3 s){return 1.+.30*gn(d*1.2+s)+.13*gn(d*2.6+s.zxy)+.045*gn(d*5.7+s);}
    vec3 rockAt(vec3 d,vec3 s){vec3 k=.78+.5*h33(s*3.7+1.3);k/=pow(k.x*k.y*k.z,.3333);return d*k*lump(d,s);}`;
  const OUTC=`vec3 film(vec3 c){c*=1.12;c=mix(c,1.-exp(-max(c-.55,0.)*1.7)*.45,step(.55,c));return pow(clamp(c,0.,1.),vec3(1./2.2));}
    float dith(){return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`;
  const FULL='varying vec2 u_;void main(){u_=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
  const FACE=`uniform float face;vec3 dirOf(vec2 u){return normalize(face<.5?vec3(1.,-u.y,-u.x):face<1.5?vec3(-1.,-u.y,u.x):face<2.5?vec3(u.x,1.,u.y):face<3.5?vec3(u.x,-1.,-u.y):face<4.5?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.));}`;
  const PAINT=`precision highp float;varying vec2 u_;uniform vec3 seed;uniform float kind,calm;uniform vec3 c[5];${NOISE}${FACE}
    vec3 ramp(float x){x=clamp(x,0.,1.)*4.;vec3 a=mix(c[0],c[1],smoothstep(0.,1.,x));a=mix(a,c[2],smoothstep(1.,2.,x));a=mix(a,c[3],smoothstep(2.,3.,x));return mix(a,c[4],smoothstep(3.,4.,x));}
    // Bowls with raised rims, at one size. Returns height, and how fresh and bright the dust thrown around them is.
    vec2 bowls(vec3 p,float many){vec3 g=floor(p);vec2 o=vec2(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 q=g+vec3(x,y,z),h=h33(q+seed);if(h.x>many)continue;
        vec3 v=p-q-.5-(h33(q+seed+9.)-.5)*.7;float R=.16+.34*h.y*h.y,d=length(v)/R;float s=smoothstep(1.02,.55,d);
        float w=1.;o.x+=w*R*(-1.15*s+.55*exp(-sq((d-1.05)*4.6))+.18*exp(-d*1.3)*step(1.,d)+(h.z>.55?.45*exp(-d*d*34.):0.));
        float ray=.5+.5*gn(normalize(v)*5.+h*20.);o.y+=(h.z>.8?1.:.18)*exp(-max(d-.9,0.)*(.7+1.1*ray))*step(.2,h.y);}return o;}
    vec4 gas(vec3 p){
      vec3 q=p;float spot=0.,pale=0.;
      for(int i=0;i<10;i++){vec3 h=h33(seed+float(i)*3.1),k=h33(seed+float(i)*5.7+2.);float big=i==0?1.:0.;
        float lat=big>.5?-.36:(i%2==0?-1.:1.)*(.22+.55*h.x),a=h.y*6.2832+(big>.5?0.:0.);vec3 at=vec3(cos(a)*sqrt(1.-lat*lat),lat,sin(a)*sqrt(1.-lat*lat));
        float R=big>.5?.2:mix(.035,.085,k.x*k.x);vec3 v=q-at;v.y*=1.75;float d=length(v)/R;if(d>3.)continue;
        float w=exp(-d*d*.9);q=turn(q,at,(lat<0.?1.:-1.)*w*(big>.5?5.2:3.4)*(1.-.35*calm));spot+=(big>.5?1.:0.)*smoothstep(1.25,.55,d);pale+=(big>.5?0.:.9)*smoothstep(1.1,.3,d);}
      float jets=sin(q.y*17.+seed.x*6.)+.5*sin(q.y*31.+seed.y*6.);
      float amp=.052*(1.-.72*calm);vec3 f=vec3(1.,2.3,1.);
      for(int i=0;i<6;i++){float k=2.6*pow(1.75,float(i));vec3 w=vec3(gn(q*f*k+seed),gn(q*f*k+seed+17.)*.55,gn(q*f*k+seed+31.));q+=amp*w;q=normalize(q);q=turn(q,vec3(0,1,0),jets*amp*.8);amp*=.62;}
      float y=q.y,b=.5+.27*sin(y*15.+seed.x*9.+.9*sin(y*5.))+.17*gn(vec3(1.7,y*13.,seed.y*9.))+.2*gn(vec3(4.1,y*31.,seed.z*9.));
      float st=fbm(vec3(q.x*2.2,q.y*34.,q.z*2.2)+seed,5)+.55*fbm(vec3(q.x*7.,q.y*60.,q.z*7.)+seed,3);
      float x=b+st*(.34-.14*calm);x=mix(x,.52,smoothstep(.72,.97,abs(p.y))*.55);
      vec3 col=ramp(x);col=mix(col,ramp(.06+.25*st+.12),spot*.85);col=mix(col,c[4],clamp(pale,0.,1.)*.75);
      col*=1.-.26*smoothstep(.62,1.,abs(p.y));
      return vec4(col,.5+.32*(x-.5)+.12*spot);}
    vec4 haze(vec3 p){
      vec3 q=p;float amp=.12;for(int i=0;i<4;i++){float k=1.6*pow(1.9,float(i));q+=amp*vec3(gn(q*k+seed),gn(q*k+seed+17.)*.4,gn(q*k+seed+31.));amp*=.5;}
      q=normalize(q);float y=q.y,x=.5+.2*sin(y*7.+seed.x*9.)+.12*sin(y*17.+seed.y*7.)+.1*fbm(vec3(q.x*2.,q.y*16.,q.z*2.)+seed,4);
      float a=seed.z*6.28;vec3 at=vec3(cos(a)*.93,-.37,sin(a)*.93),v=q-at;v.y*=1.8;float d=length(v)/.2;vec3 col=ramp(x*.72+.12);
      col=mix(col,c[0]*1.2+c[1]*.3,.72*smoothstep(1.1,.35,d));
      float w=smoothstep(.18,.62,fbm(vec3(q.x*3.,q.y*22.,q.z*3.)+seed*2.,5)*1.6+.18*sin(y*9.+seed.y*20.));w+=.7*exp(-sq((d-1.25)*3.))*step(v.y,0.);
      return vec4(mix(col,c[4],w*.6),.5+.2*w);}
    vec4 ocean(vec3 p){
      vec3 w=p+.35*vec3(gn(p*1.7+seed),gn(p*1.7+seed+5.),gn(p*1.7+seed+11.));float h=fbm(w*1.55+seed,9)*1.25+.06;float land=smoothstep(.10,.112,h);
      float up=clamp((h-.1)*3.4,0.,1.),m=ridge(p*5.+seed,6);up*=.55+.9*m;float dry=.5+.9*fbm(p*2.6+seed+40.,5)-.5*abs(p.y);
      vec3 sea=mix(c[0]*.9,c[1],smoothstep(-.42,.02,h));sea=mix(sea,c[2]*1.05+vec3(.0,.05,.05),smoothstep(-.03,.108,h)*.85);
      vec3 low=mix(vec3(.10,.15,.07),vec3(.42,.32,.18),smoothstep(.25,.75,dry)),ground=mix(low,vec3(.33,.27,.22),smoothstep(.25,.8,up));ground=mix(ground,vec3(.86,.89,.92),smoothstep(.72,.98,up));
      vec3 col=mix(sea,ground,land);float ice=smoothstep(.80,.835,abs(p.y)+.07*fbm(p*6.+seed,5));col=mix(col,vec3(.88,.93,.97),ice);
      return vec4(col,mix(.25,.42+.5*up,max(land,ice*.4)));}
    vec4 ice(vec3 p){
      vec3 w=p+.16*vec3(gn(p*2.1+seed),gn(p*2.1+seed+5.),gn(p*2.1+seed+11.));float cr=0.,hh=0.;
      for(int i=0;i<7;i++){float k=1.1*pow(1.46,float(i));vec3 a=normalize(h33(seed+float(i)*4.3)-.5);float n=abs(gn(w*k+a*9.+seed)+.12*gn(w*k*5.+seed));float t=.022/(1.+float(i)*.18);
        float l=smoothstep(t*2.6,t*.4,n);float on=smoothstep(-.12,.2,gn(p*1.4+a*20.));cr=max(cr,l*on*(1.-float(i)*.085));hh+=(.6*exp(-sq((n-t*2.6)/(t*1.6)))-l)*on*(1.-float(i)*.1);}
      float n=fbm(p*3.+seed,8),big=fbm(p*1.3+seed+20.,4);vec2 b=bowls(p*5.+seed,.12);
      vec3 col=mix(c[3],c[4],smoothstep(-.3,.35,n+.6*big));col=mix(col,vec3(.60,.72,.80),smoothstep(.02,.42,big)*.5);col=mix(col,vec3(.36,.15,.07),cr*.86);col=mix(col,vec3(.56,.34,.22),smoothstep(.05,.5,fbm(p*2.2+seed+60.,7)+.05)*.42);col=mix(col,vec3(.42,.62,.76),smoothstep(.12,.55,-fbm(p*1.7+seed+90.,7)*1.3)*.45);
      col=mix(col,vec3(.95,.97,1.),clamp(b.y,0.,1.)*.4);return vec4(col,.5+.17*n+.12*hh+.35*b.x);}
    vec4 desert(vec3 p){
      vec3 w=p+.22*vec3(gn(p*1.9+seed),gn(p*1.9+seed+5.),gn(p*1.9+seed+11.));float h=fbm(w*1.7+seed,9),r=ridge(w*2.3+seed,7);
      float can=smoothstep(.075,.0,abs(gn(w*1.15+seed+70.)+.10*gn(p*7.+seed)+.05*gn(p*17.+seed)))*smoothstep(-.1,.25,gn(p*.9+seed+33.));
      vec2 b=bowls(p*3.2+seed,.3)+.5*bowls(p*7.5+seed,.35);
      float dun=smoothstep(.02,-.25,h)*(.5+.5*sin(dot(w,vec3(60.,95.,40.))+8.*gn(p*6.+seed)));
      float x=.46+.95*h+.18*(r-.5);x-=can*.42;float lay=.5+.5*sin((h+.12*fbm(p*9.,4))*46.);x+=(lay-.5)*.13;
      vec3 col=ramp(x);col=mix(col,c[4],clamp(b.y,0.,1.)*.22);float dust=smoothstep(.05,.4,fbm(p*1.2+seed+90.,5)+.05);col=mix(col,c[3],dust*.45);
      float cap=smoothstep(.86,.9,abs(p.y)+.06*fbm(p*5.+seed,5));col=mix(col,vec3(.93,.92,.92),cap*.9);
      return vec4(col,.5+.42*h+.09*r-.36*can+.42*b.x+.018*dun+.05*cap);}
    vec4 moon(vec3 p,float rough){
      vec3 w=p+.12*vec3(gn(p*3.+seed),gn(p*3.+seed+5.),gn(p*3.+seed+11.));float mare=smoothstep(.02,.24,fbm(w*1.25+seed,5)+.02),n=fbm(p*5.+seed,8);
      vec2 b=bowls(p*1.9+seed,.34)+.62*bowls(p*4.3+seed+3.,.42)+.36*bowls(p*9.7+seed+6.,.5)+.2*bowls(p*21.+seed+8.,.5);
      float x=.6+.55*n-.36*mare;vec3 col=ramp(x);col=mix(col,c[4],clamp(b.y,0.,1.4)*.36);col*=1.+.35*b.x;
      return vec4(col,.5+.24*n*(1.-.6*mare)+(.62-.2*mare)*b.x+rough*.1*ridge(p*4.+seed,6));}
    vec4 lava(vec3 p){
      vec3 w=p+.2*vec3(gn(p*2.3+seed),gn(p*2.3+seed+5.),gn(p*2.3+seed+11.));float n=fbm(p*4.+seed,8);
      float a=abs(gn(w*2.+seed)+.16*gn(p*9.+seed)),b=abs(gn(w*4.6+seed+9.)+.2*gn(p*19.+seed));float hot=smoothstep(-.05,.34,fbm(p*1.1+seed+50.,3));
      float cr=max(smoothstep(.05,.0,a),.75*smoothstep(.06,.0,b))*hot;float pool=smoothstep(.27,.33,fbm(w*1.5+seed+80.,6)*1.3)*.9;float e=max(cr,pool*(.55+.45*smoothstep(.0,.2,abs(gn(p*12.+seed)))));
      vec3 col=ramp(.16+.55*n+.3*smoothstep(.3,.0,a));return vec4(col*(1.-.8*e),e>.03?.02+.22*(1.-e):.55+.3*n+.12*smoothstep(.2,.03,a));}
    void main(){vec3 p=dirOf(u_);vec4 o=kind<.5?gas(p):kind<1.5?haze(p):kind<2.5?ocean(p):kind<3.5?ice(p):kind<4.5?desert(p):kind<5.5?moon(p,0.):kind<6.5?lava(p):moon(p,1.);
      gl_FragColor=vec4(sqrt(clamp(o.rgb,0.,1.)),clamp(o.a,0.,1.));}`;
  // Clouds, and the milky way
  const CLOUD=`precision highp float;varying vec2 u_;${NOISE}${FACE}
    float deck(vec3 p,vec3 s,float cover){vec3 q=p;for(int i=0;i<9;i++){vec3 h=h33(s+float(i)*3.3);float lat=(h.x*2.-1.)*.8,a=h.y*6.28;vec3 at=vec3(cos(a)*sqrt(1.-lat*lat),lat,sin(a)*sqrt(1.-lat*lat));float d=distance(q,at)/(.09+.15*h.z);if(d<3.)q=turn(q,at,(lat<0.?1.:-1.)*2.5*exp(-d*d*1.1));}
      float amp=.13;for(int i=0;i<4;i++){float k=1.7*pow(1.9,float(i));q+=amp*vec3(gn(q*k+s),gn(q*k+s+17.)*.5,gn(q*k+s+31.));amp*=.5;}
      float n=fbm(q*vec3(2.1,3.,2.1)+s,8),f=fbm(q*vec3(8.,11.,8.)+s,7),g=ridge(q*vec3(4.5,6.,4.5)+s,7)-.45;n+=.10*cos(p.y*9.);return smoothstep(cover,cover+.42,n+.7*f+.55*g-.02);}
    void main(){vec3 p=dirOf(u_);gl_FragColor=vec4(deck(p,vec3(29.),.12));}`;
  const MILKY_N=new THREE.Vector3(-.369,.922,-.111).normalize();
  // The half of the sky the camera can ever turn to, unrolled: across is around, up is up
  const MILKY=`precision highp float;varying vec2 u_;${NOISE}
    void main(){float lo=u_.x*1.6,la=u_.y*1.15;vec3 p=vec3(sin(lo)*cos(la),sin(la),-cos(lo)*cos(la)),n=normalize(vec3(-.369,.922,-.111));float core=smoothstep(.55,1.,dot(p,normalize(vec3(.08,-.09,-1.))));
      vec3 w=p+.045*vec3(gn(p*5.),gn(p*5.+9.),gn(p*5.+19.))+.012*vec3(gn(p*19.),gn(p*19.+9.),gn(p*19.+19.));float h=dot(w,n);
      float wide=.035+.030*core,band=exp(-sq(h/wide))+.22*exp(-sq(h/(wide*2.8))),cloud=clamp(.30+1.7*fbm(w*13.+3.,8),0.,2.);
      float fil=ridge(w*19.+4.,7),lane=smoothstep(.08,.50,fbm(w*11.+vec3(8.),8)*1.2+.45*fil+.10-abs(h+.006)*6.);
      float v=band*(.45+.55*cloud)*(1.-.60*lane)*(.22+.78*core);vec3 c=mix(vec3(.38,.56,.95),vec3(.86,.82,.80),clamp(core*band*.75,0.,1.))*v;
      gl_FragColor=vec4(sqrt(clamp(c*.62,0.,1.)),1.);}`;
  const sq=x=>x*x;const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),null);quad.frustumCulled=false;const flat=new THREE.Scene();flat.add(quad);const flatCam=new THREE.Camera(),trash=[quad.geometry];
  const shader=o=>{const m=new THREE.ShaderMaterial({extensions:{derivatives:true},...o});trash.push(m);return m};
  const paintMat=shader({vertexShader:FULL,fragmentShader:PAINT,depthTest:false,depthWrite:false,uniforms:{face:{value:0},seed:{value:V()},kind:{value:0},calm:{value:0},c:{value:[0,1,2,3,4].map(()=>V())}}});
  const cloudMat=shader({vertexShader:FULL,fragmentShader:CLOUD,depthTest:false,depthWrite:false,uniforms:{face:{value:0}}});
  const milkyMat=shader({vertexShader:FULL,fragmentShader:MILKY,depthTest:false,depthWrite:false,uniforms:{}});
  const cube=(size,mips=true)=>{const t=new THREE.WebGLCubeRenderTarget(size,{format:THREE.RGBAFormat,minFilter:mips?THREE.LinearMipmapLinearFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,depthBuffer:false});t.mips=mips;t.texture.anisotropy=4;trash.push(t);return t};
  const drop=t=>{t.dispose();const i=trash.indexOf(t);if(i>=0)trash.splice(i,1)};
  // Draw one face, or a strip of one, of a cube map
  const bake=(m,t,face,a=0,b=1,lastOne=face===5&&b===1)=>{if(r.getContext().isContextLost())return;const still=T.still,old=r.getRenderTarget(),auto=r.autoClear;T.still=false;r.autoClear=false;quad.material=m;if(m.uniforms.face)m.uniforms.face.value=face;
    t.scissorTest=true;t.scissor.set(0,Math.floor(a*t.height),t.width,Math.ceil((b-a)*t.height));t.texture.generateMipmaps=lastOne&&t.mips;r.setRenderTarget(t,face);r.render(flat,flatCam);r.setRenderTarget(old);r.autoClear=auto;T.still=still};
  const skin=(look,kind=look.kind)=>{const u=paintMat.uniforms;u.seed.value.copy(look.seed);u.kind.value=kind;u.calm.value=look.calm;look.ramp.forEach((c,i)=>u.c.value[i].set(c.r,c.g,c.b));return paintMat};

  // ---------- how each session looks ----------
  const hsl=(c,h,s,l)=>{const k=new THREE.Color(c),o={};k.getHSL(o);return new THREE.Color().setHSL((o.h+h+1)%1,clamp(o.s*s,0,1),clamp(o.l*l,0,1))};
  const blend=(a,b,k)=>new THREE.Color(a).lerp(new THREE.Color(b),k),lin=c=>c.convertSRGBToLinear();
  // The six named colours, then quiet stone, sand, moss and slate for everyone else
  const QUIET=['#8f8172','#6f8496','#a08a6a','#7d8f86','#957a6c','#8a93a0','#a39a86','#76808f'],TURN=[4,3,5,0,5,4,6,3,1,5,4,0,5,3,5,4,6,5,1,5];
  const styleOf=(s,i)=>{   // i: place by cost, which also picks the session's colour
    seed=(s.k+3)*7919%2147483647||1;for(let n=0;n<4;n++)rnd();const own=i<6,base=own?T.color(P,s.k):QUIET[(i*5+s.k)%QUIET.length],kind=own?[0,0,2,3,1,4][i]:TURN[(i-6)%TURN.length];
    const ramp={0:own&&i===1?['#8a5a1c','#cf9a35','#ffc84a','#ffe08f','#fff6dc']:[hsl(base,-.012,1.05,.42),hsl(base,-.006,.95,.74),new THREE.Color(base),blend(base,'#ffd9b0',.55),blend(base,'#fff3e0',.88)],
      1:[hsl(base,.02,1,.34),hsl(base,.01,1,.7),hsl(base,0,1,1.04),blend(base,'#dff7ee',.4),blend(base,'#ffffff',.86)],2:['#04163f','#0f4aa6','#2f7de1','#8fc4e8','#ffffff'],3:['#5d6a72','#9fb0b8','#cfd9dc',own?'#ece9de':blend(base,'#dfe7ea',.6),'#ffffff'],
      4:[hsl(base,-.03,1.15,.42),hsl(base,-.02,.9,.72),new THREE.Color(base),blend(base,'#ffe9dc',.45),blend(base,'#fff6ee',.82)],5:[hsl(base,0,1.1,.36),hsl(base,0,1,.62),hsl(base,0,1,.92),blend(base,'#f2efe8',.4),blend(base,'#ffffff',.8)],6:['#17181b','#2c2d31','#4a4a4e','#7b7977','#a7a29b']}[kind].map(c=>lin(new THREE.Color(c)));
    const air={0:blend(base,'#ffd9b8',.45),1:blend(base,'#bfeaff',.4),2:'#79b8ff',3:'#bcd8ee',4:blend(base,'#ffd0c0',.4),5:base,6:'#ff9a5c'}[kind];
    return {kind,ramp,calm:i===1?.85:kind===0&&!own?.4:0,seed:V(rnd()*40+1,rnd()*40+1,rnd()*40+1),air:lin(new THREE.Color(air)),thick:[.9,1.15,1.25,.45,.7,.06,.35][kind],
      tilt:i===1?.40:(rnd()*.4+.1)*(rnd()<.5?-1:1),lean:i===1?-.42:rnd()*TAU,turn:(.035+rnd()*.05)*(rnd()<.12?-1:1),ring:i===1,bump:[.5,.35,1.4,.6,1.6,1.9,1.5][kind]}};
  // The biggest sessions by tokens or by cost are planets, the many small ones are the belt
  const KEEP=span<7?40:span<40?14:10,top=k=>new Set([...P.sessions].sort((a,b)=>b[k]-a[k]).slice(0,KEEP).map(s=>s.k)),topT=top('t'),topC=top('c');
  const bodies=P.sessions.map((s,i)=>{const m=new Map();for(const q of s.rows){const o=m.get(q.d)||m.set(q.d,{d:q.d,t:0,c:0}).get(q.d);o.t+=q.t;o.c+=q.c}const days=[...m.values()].sort((a,b)=>a.d-b.d);
    return {i,s,days,first:days[0].d,big:topT.has(s.k)||topC.has(s.k),look:styleOf(s,i),pos:V(),base:V(),from:V(),spots:{orbit:V(),row:V()},hub:V(),u:V(1,0,0),v:V(0,0,1),far:1,tw:1,wait:0,rad:0,vel:0,goal:0,spin:rnd()*TAU,fast:0,hot:0,mo:0,sx:0,sy:0,pr:0,dep:1,late:0,L:V(1,0,0),flash:0}});
  const byId=new Map(bodies.map(b=>[b.s.k,b])),planets=bodies.filter(b=>b.big),stones=bodies.filter(b=>!b.big);
  let by='tokens',mode='orbit';const val=o=>o[by==='cost'&&priced?'c':'t'],money=o=>o[by==='cost'?'c':'t'],priced=P.cost>0,most={tokens:Math.max(...P.sessions.map(s=>s.t)),cost:Math.max(...P.sessions.map(s=>s.c))};if(!priced)most.cost=most.tokens;
  const share=(b,k=by)=>Math.cbrt((k==='cost'&&priced?b.s.c:b.s.t)/most[k]);   // a planet's radius against the biggest: volume is exact

  // ---------- the objects ----------
  const time={value:0},deck={value:null},far={value:null};
  // Saturn's rings: brightness and thickness by distance, kept in a small strip
  const ringMap=(()=>{const n=1024,d=new Uint8Array(n*4);seed=982;const wav=Array.from({length:26},()=>[rnd()*TAU,3+rnd()*150,rnd()]);
    for(let i=0;i<n;i++){const x=i/(n-1);let v=0;for(const [p,f,a] of wav)v+=Math.sin(x*f+p)*a/(1+f*.012);v=.62+.2*v/3;let a=x<.2?.12+.5*x:x<.62?.86+.12*Math.sin(x*60):x<.68?.03:x<.93?.7:x<.945?.08:.5;a*=clamp(x*30,0,1)*clamp((1-x)*40,0,1)*clamp(.72+v*.4,0,1);
      [1,.84+.06*v,.60+.12*v].forEach((c,k)=>{d[i*4+k]=255*clamp((.45+.62*v)*c,0,1)});d[i*4+3]=255*clamp(a,0,1)}
    const t=new THREE.DataTexture(d,n,1,THREE.RGBAFormat);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;t.needsUpdate=true;trash.push(t);return t})();
  const RING=[1.28,2.05];
  const planetVert=`${NOISE}${ROCK}uniform vec3 seed;uniform float rocky;varying vec3 vN,vW,vD;void main(){vec3 d=normalize(position),p=d,n=d;
      if(rocky>.5){p=rockAt(d,seed);vec3 a=normalize(cross(d,vec3(.31,.9,.2))),b=cross(d,a);n=normalize(cross(rockAt(normalize(d+a*.03),seed)-p,rockAt(normalize(d+b*.03),seed)-p));n*=sign(dot(n,d));}
      vD=d;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const planetFrag=`precision highp float;uniform samplerCube map,deck;uniform float cloudy;uniform vec3 L,air,axis;uniform float kind,rocky,thick,bump,time,R,lum,hot,texel,flow;uniform vec2 ring;uniform sampler2D rings;uniform vec3 at;varying vec3 vN,vW,vD;
    ${NOISE}${OUTC}uniform mat3 toObj;
    vec4 tex(vec3 d){return textureCube(map,d);}
    void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW),d=normalize(vD),l=L;vec4 m;float ndl=dot(N,l);
      if(kind<1.5&&rocky<.5&&flow>0.){   // bands slide past each other: two copies, each reset while the other is on show
        float j=sin(d.y*15.)*.6+sin(d.y*6.+1.)*.4,a=fract(time*.011),b=fract(a+.5),w=abs(a*2.-1.);m=mix(tex(turn(d,vec3(0,1,0),j*(a-.5)*.34)),tex(turn(d,vec3(0,1,0),j*(b-.5)*.34)),w);
      }else m=tex(d);
      vec3 col=m.rgb*m.rgb;float h=m.a,sea=kind>1.5&&kind<2.5?smoothstep(.40,.27,h):0.;
      // Relief: how the painted height changes across the ground, never finer than a pixel
      float e=max(texel,length(fwidth(d))*.75);vec3 t1=normalize(cross(d,vec3(.13,.98,.17))),t2=cross(d,t1);
      float gx=(tex(normalize(d+t1*e)).a-tex(normalize(d-t1*e)).a)/(2.*e),gy=(tex(normalize(d+t2*e)).a-tex(normalize(d-t2*e)).a)/(2.*e);
      vec3 g=(t1*gx+t2*gy)*toObj;vec3 n=normalize(N-bump*.115*(1.-sea)*g);
      float soft=thick>.5?.07:.03,raw=dot(n,l),lit=clamp((raw+soft)/(1.+soft),0.,1.);lit*=smoothstep(-soft*1.2,.06+soft*1.6,ndl);lit=pow(lit,thick<.5?1.05:1.28);
      float nv=clamp(dot(N,E),0.,1.);float cl=0.;
      if(cloudy>0.){vec3 cd=turn(d,vec3(0,1,0),-time*.006);cl=textureCube(deck,cd).r;float sh=textureCube(deck,normalize(cd+.018*turn(toObj*l,vec3(0,1,0),-time*.006))).r;col*=1.-.55*sh*(1.-cl);}
      float shade=1.;if(ring.x>0.){float t=-dot(vW-at,axis)/dot(l,axis);if(t>0.){float q=length(vW-at+l*t)/R;shade=1.-.82*texture2D(rings,vec2((q-ring.x)/(ring.y-ring.x),.5)).a*step(ring.x,q)*step(q,ring.y);}}
      vec3 sunc=vec3(1.62,1.46,1.25)*lum,c=col*lit*shade*sunc;
      if(sea>0.){vec3 h2=normalize(l+E);float gl=pow(max(dot(N,h2),0.),90.);c+=sunc*sea*(1.-cl)*(gl*.75+.10*pow(max(dot(N,h2),0.),14.))*step(0.,ndl);}
      c=mix(c,vec3(.93,.95,.98)*sunc*pow(clamp((ndl+.1)/1.1,0.,1.),.8)*shade,cl*.94);
      if(kind>5.5&&rocky<.5){float glow=smoothstep(.24,.03,h);c+=glow*mix(vec3(.9,.10,.015),vec3(1.5,.62,.16),glow*glow)*(.75+.25*sin(time*.35+gn(d*5.)*6.))*1.05;}
      if(thick>.5)c*=.34+.66*pow(nv,.5);
      c*=mix(vec3(1.),vec3(1.22,.80,.56),exp(-sq((ndl-.05)*5.5))*min(thick,1.)*.8);   // the ground itself warms where day ends
      // Air: a bright rim on the day side
      float day=smoothstep(-.22,.38,ndl)*lum,rim=pow(1.-nv,kind>1.5?3.4:5.);c=mix(c,air*day*1.25,rim*min(thick,1.)*(kind>1.5?.74:.5));
      // Night: a breath of cold starlight, so the dark side is still a ball
      c+=col*vec3(.010,.014,.024)+vec3(.05,.085,.15)*(.10*pow(1.-nv,3.));
      c+=(air*.6+.25)*hot*(.9*pow(1.-nv,2.6)+.012);
      gl_FragColor=vec4(film(c)+dith(),1.);}`;
  const balls=[[112,72],[56,36],[32,22]].map(([a,b])=>{const g=new THREE.SphereGeometry(1,a,b);trash.push(g);return g});
  const ringGeo=new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2);trash.push(ringGeo);
  const newPlanet=(b,size)=>{
    const u={map:{value:null},deck,cloudy:{value:0},L:{value:b.L},air:{value:V()},axis:{value:V(0,1,0)},kind:{value:0},rocky:{value:0},thick:{value:0},bump:{value:1},time,R:{value:1},lum:{value:1},hot:{value:0},texel:{value:.01},flow:{value:T.reduced?0:1},ring:{value:new THREE.Vector2()},rings:{value:ringMap},at:{value:V()},toObj:{value:new THREE.Matrix3()},seed:{value:V()}};
    const mesh=new THREE.Mesh(balls[size],shader({vertexShader:planetVert,fragmentShader:planetFrag,uniforms:u}));mesh.frustumCulled=false;scene.add(mesh);const o={mesh,u};dress(o,b);return o};
  const dress=(o,b)=>{const k=b.look,u=o.u;u.L.value=b.L;u.air.value.set(k.air.r,k.air.g,k.air.b);u.kind.value=k.kind;u.thick.value=k.thick;u.bump.value=k.bump;u.seed.value.copy(k.seed);u.cloudy.value=k.kind===2?1:0;u.ring.value.set(k.ring?RING[0]:0,RING[1])};
  for(const b of planets){const m=Math.max(share(b,'tokens'),share(b,'cost'));b.fine=m>.66?0:m>.3?1:2;b.p=newPlanet(b,b.fine);b.map=cube(32);b.need=32;
    if(b.look.ring){b.hoop=new THREE.Mesh(ringGeo,shader({transparent:true,depthWrite:false,side:THREE.DoubleSide,vertexShader:'varying vec3 vP,vW;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`precision highp float;uniform sampler2D rings;uniform vec2 ring;uniform vec3 L,at,axis;uniform float R,lum;varying vec3 vP,vW;${NOISE}${OUTC}void main(){float q=length(vP.xz)*ring.y,x=(q-ring.x)/(ring.y-ring.x);if(x<0.||x>1.)discard;vec4 t=texture2D(rings,vec2(x,.5));
        vec3 v=(vW-at)/R,E=normalize(cameraPosition-vW);float s=dot(v,L),far=length(v-L*s);float sh=s<0.?smoothstep(.955,1.02,far):1.;float side=dot(L,axis)*dot(E,axis)>0.?1.:.5,thru=pow(max(dot(-E,L),0.),6.);
        vec3 c=t.rgb*vec3(1.16,1.05,.94)*(side*.95+thru*.6)*sh*lum+t.rgb*.012;gl_FragColor=vec4(film(c)+dith(),t.a*.94);}`,
      uniforms:{rings:{value:ringMap},ring:{value:new THREE.Vector2(...RING)},L:{value:b.L},at:b.p.u.at,axis:b.p.u.axis,R:b.p.u.R,lum:b.p.u.lum}}));b.hoop.frustumCulled=false;b.hoop.renderOrder=3;scene.add(b.hoop)}}
  const rockUp=newPlanet(bodies[bodies.length-1],0);rockUp.mesh.visible=false;rockUp.u.rocky.value=1;rockUp.mesh.geometry=new THREE.SphereGeometry(1,180,120);trash.push(rockUp.mesh.geometry);   // the one rock seen up close

  const instanced=(geo,n,attrs,mat)=>{const g=new THREE.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.instanceCount=n;const a={};for(const [k,s] of Object.entries(attrs)){a[k]=new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1,n)*s),s);a[k].setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a[k])}
    const m=new THREE.Mesh(g,mat);m.frustumCulled=false;scene.add(m);trash.push(g,geo);return {m,a,g}};
  const ADD={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor};
  // Thin air around every planet, drawn as one set of shells
  const airs=instanced(new THREE.PlaneGeometry(2,2),planets.length,{at:4,tint:4,sun:4},shader({...ADD,
    vertexShader:'attribute vec4 at,tint,sun;varying vec3 vW,vC,vL;varying vec4 vT;varying float vR,vH;void main(){vR=at.w;vC=at.xyz;vT=tint;vL=sun.xyz;vH=sun.w;vec3 E=normalize(cameraPosition-at.xyz),x=normalize(cross(vec3(0,1,0),E)),y=cross(E,x);vec3 w=at.xyz+(x*position.x+y*position.y)*at.w*1.5;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:`precision highp float;varying vec3 vW,vC,vL;varying vec4 vT;varying float vR,vH;${NOISE}${OUTC}void main(){vec3 d=normalize(vW-cameraPosition),o=cameraPosition-vC;float t=-dot(o,d);vec3 p=o+d*t;float b=length(p)/vR;if(b<.985)discard;vec3 n=p/max(length(p),1e-4);float h=(b-1.);
      float a=exp(-h*110.)*.30+exp(-h*34.)*.028;a*=smoothstep(.5,.25,h);float s=dot(n,vL);float day=smoothstep(-.45,.6,s)+.35*pow(max(dot(d,vL),0.),8.);
      vec3 c=vT.rgb*a*day*vT.a+(vT.rgb*.7+.2)*vH*(exp(-h*30.)*.55+exp(-h*8.)*.16)*smoothstep(.48,.2,h);gl_FragColor=vec4(film(c)*smoothstep(.985,1.004,b)+dith()*.5,0.);}`}));airs.m.renderOrder=4;
  // Rocks and moons are lit lumps and balls, each kind drawn in one go, never smaller than a pixel or so
  const POINT='uniform float pix;float atLeast(float r,vec3 p){return max(r,pix*length(cameraPosition-p));}';
  const rocks=instanced(new THREE.IcosahedronGeometry(1,3),stones.length,{at:4,tint:4,sun:3,sd:3},shader({uniforms:{time,pix:{value:0}},
    vertexShader:`${NOISE}${ROCK}${POINT}attribute vec4 at,tint;attribute vec3 sun,sd;varying vec3 vN,vD,vL,vS,vE;varying vec4 vT;uniform float time;void main(){vec3 d=normalize(position),p=rockAt(d,sd),a=normalize(cross(d,vec3(.31,.9,.2))),b=cross(d,a),n=normalize(cross(rockAt(normalize(d+a*.12),sd)-p,rockAt(normalize(d+b*.12),sd)-p));n*=sign(dot(n,d));
      vec3 k=normalize(h33(sd)-.5);float w=time*(.12+.3*fract(sd.x*7.))+sd.y;p=turn(p,k,w);n=turn(n,k,w);vN=n;vD=d;vL=sun;vT=tint;vS=sd;vE=normalize(cameraPosition-at.xyz);float R=at.w>0.?atLeast(at.w,at.xyz):0.;gl_Position=projectionMatrix*viewMatrix*vec4(at.xyz+p*R,1.);}`,
    fragmentShader:`precision highp float;varying vec3 vN,vD,vL,vS,vE;varying vec4 vT;${NOISE}${OUTC}void main(){vec3 n=normalize(vN);float g=fbm(vD*4.+vS,4);n=normalize(n+.22*vec3(gn(vD*5.+vS),gn(vD*5.+vS+7.),gn(vD*5.+vS+13.)));float l=max(dot(n,vL),0.);vec3 c=vT.rgb*(.55+.6*g)*(pow(l,.8)*vec3(1.75,1.55,1.3)+vec3(.02,.03,.05));
      c+=vec3(1.,.9,.72)*pow(max(dot(n,normalize(vL+vE)),0.),24.)*.5;c+=vT.a*(.12+vec3(.9,.95,1.)*pow(max(0.,1.-max(dot(n,vE),0.)),2.));gl_FragColor=vec4(film(c),1.);}`}));
  const MOONS=64,moons=instanced(new THREE.SphereGeometry(1,24,16),MOONS,{at:4,tint:4,sun:3,sd:3},shader({uniforms:{pix:{value:0}},
    vertexShader:`${POINT}attribute vec4 at,tint;attribute vec3 sun,sd;varying vec3 vN,vL,vS;varying vec4 vT;void main(){vN=normalize(position);vL=sun;vT=tint;vS=sd;float R=at.w>0.?atLeast(at.w,at.xyz):0.;gl_Position=projectionMatrix*viewMatrix*vec4(at.xyz+position*R,1.);}`,
    fragmentShader:`precision highp float;varying vec3 vN,vL,vS;varying vec4 vT;${NOISE}${OUTC}float pits(vec3 p){vec3 g=floor(p);float o=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 q=g+vec3(x,y,z),h=h33(q+vS*7.);float R=.18+.3*h.y*h.y,d=length(p-q-.5-(h-.5)*.6)/R;o+=R*(.5*exp(-sq((d-1.)*4.))-smoothstep(1.,.5,d));}return o;}
      void main(){vec3 d=normalize(vN),p=d*2.2+vS*9.,t=normalize(cross(d,vec3(.1,.9,.3))),b=cross(d,t);float e=.03,h=pits(p),g=fbm(p*1.3,5);vec3 n=normalize(d-(t*(pits(p+t*e)-h)+b*(pits(p+b*e)-h))/e*.5+.16*vec3(gn(p*4.),gn(p*4.+5.),gn(p*4.+9.)));
      float l=max(dot(n,vL),0.)*smoothstep(-.03,.12,dot(d,vL));vec3 c=vec3(.80,.76,.70)*(.72+.7*g+.5*h)*(pow(l,.85)*vT.x*1.3*vec3(1.1,1.,.88)+vec3(.010,.013,.020));gl_FragColor=vec4(film(c),1.);}`}));

  // The sun: a white-hot disc with a golden edge, and the light around it, which cools to blue as it thins
  const sunU={time,on:{value:1},spark:{value:0}},sun=new THREE.Mesh(new THREE.SphereGeometry(1,96,64),shader({uniforms:sunU,vertexShader:'varying vec3 vD,vW;void main(){vD=normalize(position);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`precision highp float;uniform float time,on;varying vec3 vD,vW;${NOISE}${OUTC}void main(){vec3 d=normalize(vD),E=normalize(cameraPosition-vW);float nv=clamp(dot(d,E),0.,1.);
      vec3 q=d+.10*vec3(gn(d*3.+time*.016),gn(d*3.+9.-time*.016),gn(d*3.+19.));float big=fbm(q*2.3+time*.01,4),g=ridge(q*7.+vec3(0.,time*.022,0.),5),gr=gn(q*46.+time*.05);
      float x=clamp(.40+.52*pow(nv,.6)+.15*big+.24*(g-.5)+.10*gr,0.,1.);vec3 c=mix(vec3(.80,.20,.03),vec3(1.,.55,.14),smoothstep(0.,.45,x));c=mix(c,vec3(1.,.84,.50),smoothstep(.4,.78,x));c=mix(c,vec3(1.,.97,.88),smoothstep(.75,1.,x));
      c*=mix(vec3(1.,.80,.56),vec3(1.),smoothstep(0.,.5,nv));// the glow spills in over the rim, so the disc has no hard edge
      float in_=1.-sqrt(1.-nv*nv);vec3 g2=vec3(1.,.74,.40)*exp(-in_*22.)*.75+vec3(1.,.55,.20)*exp(-in_*5.)*.42+vec3(1.,.46,.15)*exp(-in_*2.2)*.28;
      vec3 o=1.-(1.-clamp(pow(c,vec3(1./1.9)),0.,1.))*(1.-clamp(g2,0.,1.));gl_FragColor=vec4(o*on+dith(),1.);}`}));trash.push(sun.geometry);scene.add(sun);
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader({...ADD,uniforms:{...sunU,R:{value:1}},
    vertexShader:`uniform float R;varying vec2 u_;void main(){u_=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*R*8.;gl_Position=projectionMatrix*m;}`,
    fragmentShader:`precision highp float;uniform float time,on,spark;varying vec2 u_;${NOISE}${OUTC}void main(){float q=length(u_)*8.;if(q<.985||q>8.)discard;vec2 a=u_/length(u_);float h=q-1.;
      float ray=.80+.55*fbm(vec3(a*1.6,time*.015+h*.06),3)+.22*gn(vec3(a*7.,time*.03+h*.2+4.));
      vec3 c=vec3(1.,.74,.40)*exp(-h*22.)*.75+vec3(1.,.55,.20)*exp(-h*5.)*.42+vec3(1.,.46,.15)*exp(-h*2.2)*.34*ray+vec3(.40,.24,.20)*exp(-h*1.25)*.13*ray+vec3(.07,.15,.32)*exp(-h*.7)*.10;
      c*=1.+spark*1.6*exp(-h*.8);c*=smoothstep(8.,4.,q)*on*smoothstep(.985,1.004,q);gl_FragColor=vec4(c+dith(),1.);}`}));trash.push(glow.geometry);glow.frustumCulled=false;glow.renderOrder=5;scene.add(glow);

  // The belt: fine glittering dust between the rocks, turning slowly. Only the rocks are sessions.
  const DUST=14000,beltU={time,show:{value:1},sweep:{value:9},px:{value:1},wide:{value:.07},grain:{value:1},lum:{value:1}},belt=new THREE.Group();scene.add(belt);
  {const p=new Float32Array(DUST*3),q=new Float32Array(DUST*2);seed=313;for(let i=0;i<DUST;i++){const g=(rnd()+rnd()+rnd()+rnd()-2)/2;p.set([rnd()*TAU,g,(rnd()+rnd()-1)*(1-Math.abs(g)*.6)],i*3);q.set([Math.pow(rnd(),5),rnd()],i*2)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('q',new THREE.BufferAttribute(q,2));trash.push(geo);
    const m=new THREE.Points(geo,shader({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,uniforms:beltU,
      vertexShader:`attribute vec2 q;uniform float time,px,wide,sweep,show,grain;varying vec4 vC;void main(){float a=position.x+time*.0035*(1.-position.y*.6),R=1.+position.y*wide;vec4 w=modelViewMatrix*vec4(cos(a)*R,position.z*wide*.22,sin(a)*R,1.);gl_Position=projectionMatrix*w;
        float s=px*(.00042+.0021*q.x)*grain/-w.z,near=min(1.,.35+s/1.6);gl_PointSize=clamp(s,1.2,4.5);float glint=pow(.5+.5*sin(time*(.5+q.y*1.7)+q.y*630.),30.);
        float on=smoothstep(0.,.5,sweep-mod(position.x+.6,6.2831853));vC=vec4(mix(vec3(.74,.66,.56),vec3(1.,.93,.82),q.y)*(1.+2.2*glint),(.20+.55*q.x+.7*glint)*near*show*on);}`,
      fragmentShader:'precision highp float;varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.55,d));}'}));m.frustumCulled=false;m.renderOrder=2;belt.add(m);
    // a soft sheet of finer dust under it
    const n=240,sp=new Float32Array((n+1)*6),ix=[];for(let i=0;i<=n;i++){const a=i/n*TAU;sp.set([a,-1,0,a,1,0],i*6);if(i<n)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));sg.setIndex(ix);trash.push(sg);
    const sheet=new THREE.Mesh(sg,shader({...ADD,side:THREE.DoubleSide,uniforms:beltU,vertexShader:'uniform float wide;varying vec2 u_;void main(){u_=position.xy;float R=1.+position.y*wide*1.1;gl_Position=projectionMatrix*modelViewMatrix*vec4(cos(position.x)*R,0.,sin(position.x)*R,1.);}',
      fragmentShader:`precision highp float;uniform float time,show,sweep;varying vec2 u_;${NOISE}${OUTC}void main(){float y=u_.y,a=u_.x-time*.0035;float g=.55+.6*gn(vec3(cos(a)*3.,sin(a)*3.,y*9.))+.35*gn(vec3(cos(a)*9.,sin(a)*9.,y*24.));float d=exp(-y*y*3.6)*smoothstep(1.,.7,abs(y));
        gl_FragColor=vec4(vec3(.46,.42,.40)*d*g*.30*show*smoothstep(0.,.5,sweep-mod(u_.x+.6,6.2831853))+dith(),1.);}`}));sheet.frustumCulled=false;sheet.renderOrder=1;belt.add(sheet)}

  // Orbits of the named planets: a fine line that brightens toward the planet and fades behind it
  const NAMED=7,SEG=200,orbitP=new Float32Array(NAMED*SEG*6),orbitA=new Float32Array(NAMED*SEG*2),orbitU={show:{value:1}},orbits=new THREE.LineSegments(new THREE.BufferGeometry(),shader({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:orbitU,vertexShader:'attribute float a;varying float vA;void main(){vA=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.9999;}',fragmentShader:'precision highp float;varying float vA;uniform float show;void main(){gl_FragColor=vec4(vec3(.62,.76,.95)*vA*show,1.);}'}));
  orbits.geometry.setAttribute('position',new THREE.BufferAttribute(orbitP,3));orbits.geometry.setAttribute('a',new THREE.BufferAttribute(orbitA,1));trash.push(orbits.geometry);orbits.frustumCulled=false;orbits.renderOrder=1;scene.add(orbits);

  // The sky: a quiet milky way behind, crisp stars of every size in front of it
  const sky=new THREE.Mesh(new THREE.BoxGeometry(2,2,2),shader({side:THREE.BackSide,depthTest:false,depthWrite:false,uniforms:{map:far},vertexShader:'varying vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`precision highp float;uniform sampler2D map;varying vec3 vP;${NOISE}${OUTC}void main(){vec3 p=normalize(vP),c=texture2D(map,clamp(vec2(atan(p.x,-p.z)/3.2,asin(p.y)/2.3)+.5,.002,.998)).rgb;c*=c;gl_FragColor=vec4(film(c*vec3(.013,.019,.034)+vec3(.0002,.0006,.0019))+dith(),1.);}`}));sky.frustumCulled=false;sky.renderOrder=-10;trash.push(sky.geometry);scene.add(sky);
  const starU={time,dpr:{value:1}};
  {const n=44000,p=new Float32Array(n*3),q=new Float32Array(n*4);seed=77;const N=MILKY_N,g=()=>rnd()+rnd()+rnd()-1.5;
    for(let i=0;i<n;i++){const v=V(g(),g(),g()).normalize(),band=i%8<5;if(band){v.addScaledVector(N,-v.dot(N)*(.80+.19*rnd())).normalize()}if(v.z>.25)v.z=-v.z;v.toArray(p,i*3);const m=Math.pow(rnd(),band?34:11),t=rnd();q.set([...(t<.16?[1,.80,.62]:t<.55?[1,.96,.90]:t<.88?[.86,.92,1]:[.70,.82,1]),m],i*4)}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('q',new THREE.BufferAttribute(q,4));trash.push(geo);
    const m=new THREE.Points(geo,shader({depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,uniforms:starU,vertexShader:'attribute vec4 q;varying vec4 vC;varying float vB;uniform float time,dpr;void main(){float m=q.w,tw=1.+.25*sin(time*(.6+fract(q.w*91.)*1.4)+q.w*700.);gl_PointSize=(1.25+7.*m)*dpr;vB=m;vC=vec4(q.rgb,(.16+.42*fract(q.w*313.)+.9*m)*tw);gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
      fragmentShader:'precision highp float;varying vec4 vC;varying float vB;void main(){float d=length(gl_PointCoord-.5)*2.;float core=exp(-d*d*(4.+26.*vB)),halo=exp(-d*3.2)*vB*.7*smoothstep(1.,.6,d);gl_FragColor=vec4(mix(vC.rgb,vec3(1.),core*.5),(core*smoothstep(1.,.8,d)+halo)*vC.a);}'}));m.frustumCulled=false;m.renderOrder=-9;scene.add(m)}

  // ---------- painting the skins, a little each frame ----------
  const jobs=[];let hi=null,hiFor=null;
  {const t=cube(32);for(let f=0;f<6;f++)bake(cloudMat,t,f);deck.value=t.texture;jobs.push({m:cloudMat,slot:deck,size:512,f:0,part:0,old:t})}
  const sheet2=w=>{const t=new THREE.WebGLRenderTarget(w,w/2,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});trash.push(t);return t},rough=sheet2(128);bake(milkyMat,rough,0,0,1,true);far.value=rough.texture;jobs.unshift({m:milkyMat,slot:far,size:2048,f:5,part:0,old:rough,parts:12});
  for(const b of planets){for(let f=0;f<6;f++)bake(skin(b.look),b.map,f);b.p.u.map.value=b.map.texture;b.p.u.texel.value=1.6/32}
  // Sizes follow how large a planet is drawn. Work is queued and never holds up the picture.
  const wantMap=(b,size)=>{if(size<=b.need)return;b.need=size;jobs.push({b,size,f:0,part:0})};
  const paintSome=()=>{const j=jobs[0];if(!j)return 9e9;const parts=j.parts||(j.size>=1024?4:j.size>=512?2:1);if(!j.t){if(j.hi&&hiFor!==j.b||!j.hi&&!j.slot&&j.size<j.b.need){jobs.shift();return 0}j.t=j.hi?hi:j.parts?sheet2(j.size):cube(j.size)}
    bake(j.m||skin(j.b.look,j.rock?7:undefined),j.t,j.f,j.part/parts,(j.part+1)/parts);const cost=j.t.width*j.t.height/parts;if(++j.part>=parts){j.part=0;j.f++}if(j.f<6)return cost;jobs.shift();
    if(j.slot){j.slot.value=j.t.texture;drop(j.old);return cost}
    if(j.hi){const p=j.rock?rockUp:j.b.p;p.u.map.value=hi.texture;p.u.texel.value=1.5/j.size}else{const old=j.b.map;j.b.map=j.t;if(j.b.p.u.map.value===old.texture){j.b.p.u.map.value=j.t.texture;j.b.p.u.texel.value=1.5/j.size}drop(old)}return cost};
  const closeUp=b=>{if(hiFor?.p){hiFor.p.u.map.value=hiFor.map.texture;hiFor.p.u.texel.value=1.5/hiFor.map.width;hiFor.p.mesh.geometry=balls[hiFor.fine]}for(let i=jobs.length;i--;)if(jobs[i].hi)jobs.splice(i,1);hiFor=b;rockUp.of=null;
    if(!b)return;const size=Math.min(W,H)*Math.min(devicePixelRatio,2)*T.q>900?1024:512;if(!hi||hi.width<size){if(hi)drop(hi);hi=cube(size)}
    if(b.p){b.p.mesh.geometry=balls[0];if(b.map.width>=size)return}
    else{dress(rockUp,b);rockUp.of=b;const u=rockUp.u;u.kind.value=5;u.thick.value=0;u.bump.value=1.5;u.cloudy.value=0;u.ring.value.set(0,0);const small=rockUp.small||(rockUp.small=cube(64));for(let f=0;f<6;f++)bake(skin(b.look,7),small,f);u.map.value=small.texture;u.texel.value=1.5/64}
    jobs.unshift({b,rock:!b.p,size:hi.width,f:0,part:0,hi:true})};

  // ---------- words ----------
  const veil=T.el('div','veil',null,el),labels=T.el('div','names',null,el),pool=[],tags=T.el('div','names',null,el),tagPool=[];
  for(let i=0;i<NAMED;i++){const d=T.el('div','',null,labels);d.style.opacity=0;pool.push({d,n:T.el('b','','',d),v:T.el('span','','',d),b:null,rank:9,cx:0,cy:0,on:0,was:-1,w:0,h:0})}
  for(let i=0;i<8;i++){const d=T.el('div','',null,tags);d.style.opacity=0;tagPool.push({d,k:-1,was:0,w:0})}
  const ruler=T.el('div','',null,labels);T.el('b','','',ruler);T.el('span','','0',ruler);ruler.style.visibility='hidden';
  const ui=T.calm(el,P,{say:by=>by==='cost'&&!priced?`No prices here, so size still means tokens. ${T.press} one.`:by==='cost'?`Bigger planets cost more. ${T.press} one.`:`Bigger planets used more tokens. ${T.press} one.`,
    pairs:[['Arrange',[['orbit','Orbits'],['row','Line up']],'orbit',k=>{T.close();mode=k;arrange(true)}]],
    change(k){by=k;T.close();sizes();arrange(true)},show(){T.close();sizes();name(bodies.filter(b=>b.goal>0).sort((a,b)=>b.goal-a.goal))},
    day(){const d=(by==='cost'&&priced?T.stats(P).bigDayCost:T.stats(P).bigDay).k,on=P.sessions.map(s=>[s,s.rows.reduce((a,r)=>a+(r.d===d?val(r):0),0)]).sort((a,b)=>b[1]-a[1])[0][0];visit(byId.get(on.k))},
    session(){visit(biggest()[0])}});
  const tip=T.el('div','tip',null,el);tip.hidden=true;
  const total=b=>{let t=0,c=0;for(const d of b.days)if(d.d<=ui.until){t+=d.t;c+=d.c}return {t,c}},biggest=()=>[...bodies].sort((a,b)=>val(b.s)-val(a.s));
  const sizes=()=>{const m=most[by];for(const b of bodies){b.now=total(b);const g=Math.cbrt(val(b.now)/m);if(ui.playing&&g>b.goal+1e-5&&b.big)b.flash=1;b.goal=g}for(const l of pool)if(l.b)l.v.textContent=T.fmt(by,money(l.b.now))};

  // ---------- composing the picture ----------
  // Places are chosen on screen and in depth together, so the frame is always filled on purpose; sizes in the world stay exact.
  const TILT=V(-.16,.93,.34).normalize(),place=(x,y,d,o)=>o.set((x-W/2)/F*d,(H/2-y)/F*d,FAR-d),sunAt=V(),sunTo=V(),a1=V(),a2=V(),a3=V();let sunR=1,sunRTo=1,beltR=1,order=[];
  // An orbit is a circle around the sun through the planet, tipped as little as that allows
  const orbitOf=b=>{b.hub.copy(sunTo);if(b.big){const d=b.dep0,k=d/(FAR-sunTo.z);b.hub.set(sunTo.x*k,sunTo.y*k,FAR-d)}b.u.copy(b.spots.orbit).sub(b.hub);b.far=b.u.length();b.u.divideScalar(b.far);b.v.copy(TILT).addScaledVector(b.u,-TILT.dot(b.u)).normalize().cross(b.u).normalize()};
  const box=()=>{const q=el.getBoundingClientRect();let R=0,B=0;for(const e of ui.head.children){const rg=document.createRange();rg.selectNodeContents(e);const k=rg.getBoundingClientRect();R=Math.max(R,k.right-q.left);B=Math.max(B,k.bottom-q.top)}const t=ui.tools.getBoundingClientRect();let tr=0;for(const c of ui.tools.children)if(!c.hidden)tr=Math.max(tr,c.getBoundingClientRect().right-q.left);return {r:R+22,b:B+18,tt:t.top-q.top-12,tr:tr+14}};
  let words={r:0,b:0,tt:0,tr:0};
  const arrange=move=>{
    F=H/2/Math.tan(FOV*Math.PI/360);words=box();const tall=W/H<.95,l=biggest();order=l;
    if(mode==='orbit')compose(tall,l);else lineUp(tall,l);
    name(l);for(const b of bodies)b.when=clamp((b.first-P.from)/Math.max(1,span-1),0,1);l.forEach((b,i)=>{b.from.copy(b.base);b.tw=move&&!T.reduced?0:1;b.wait=Math.min(.35,i*.006)});
    if(!move||T.reduced){sunAt.copy(sunTo);sunR=sunRTo;for(const b of bodies){b.base.copy(b.spots[mode]);b.rad=b.goal;b.vel=0}}
    for(const b of planets){const px=share(b)*BIG*(mode==='row'?rowK:1)/Math.max(1,mode==='row'?FAR:b.dep0||FAR)*F*Math.min(devicePixelRatio,2)*T.q;wantMap(b,px>300?1024:px>110?512:px>45?256:128)}
    jobs.sort((a,b)=>(b.slot||b.hi?9e9:share(b.b))-(a.slot||a.hi?9e9:share(a.b)))};
  let rowK=1,dots=[];
  const compose=(tall,l)=>{
    const m=Math.min(W,H*1.6),big=span<7?.30:span<40?.255:.225,deep=span<7?.12:span<40?.45:.6;let S0=tall?Math.min(W*(span<7?.31:span<40?.265:.235),H*(span<40?.17:.15)):Math.min(H*big,W*big*.62);
    // A belt of rocks nearly as big as the biggest planet would fill the sky, so then everybody is drawn smaller together
    S0*=Math.min(1,Math.sqrt(12/stones.reduce((a,b)=>a+share(b)**2,.01)));
    const C=tall?{sun:[-.02,.80,.30*W],path:span<7?[[.30,.62],[.62,.62],[.86,.40],[.62,.30],[.24,.34]]:[[.30,.60],[.62,.66],[.88,.58],[.80,.42],[.34,.42]],belt:1.55}:{sun:[-.015,span<40?.655:.695,.27*H],path:span<7?[[.20,.44],[.46,.44],[.66,.16],[.82,.22],[.91,.46],[.80,.68],[.66,.80]]:span<40?[[.20,.47],[.33,.32],[.50,.22],[.68,.22],[.84,.38],[.80,.62]]:[[.18,.47],[.33,.40],[.50,.27],[.68,.24],[.85,.36],[.81,.62]],belt:1.12};
    const Ds=span<40?88:150,[X,Y,SR]=C.sun;place(X*W,Y*H,Ds,sunTo);sunRTo=SR/F*Ds;const sx=X*W,sy=Y*H;
    // along the arc in the order they began, then eased apart
    const path=new THREE.CatmullRomCurve3(C.path.map(([x,y])=>V(x*W,y*H,0)),false,'centripetal'),line=[...planets].sort((a,b)=>a.first-b.first||val(b.s)-val(a.s));let sum=0;
    const called=new Set(),once=new Set();for(const b of l){const nm=T.name(b.s.k);if(called.size>=named()||once.has(nm))continue;once.add(nm);called.add(b)}
    // If two planets still cover each other, try another arrangement, then a slightly smaller one, and keep the cleanest
    let it,kept=null;const full=S0;for(let go=0;go<22&&(go<10||kept.bad>3);go++){S0=full*Math.pow(.955,go>>1)*(go<10?1:Math.pow(.93,go-9));seed=span+29+go*31;sum=0;
    it=line.map(b=>{const k=share(b),s=S0*Math.pow(k,1+deep)*(b.look.ring?1.5:1),wd=Math.pow(k,1.2)+.03;const o={b,s,tag:called.has(b),at:sum+wd/2,ty:0,tx:0,x:0,y:0};sum+=wd;return o});
    for(const o of it){const u=o.at/sum;path.getPoint(u,a1);path.getTangent(u,a2);const j=o.s<S0*.35?(rnd()-.5)*Math.min(W,H)*.34:0;o.x=o.tx=a1.x-a2.y*j;o.y=o.ty=a1.y+a2.x*j}
    const rect=(o,x0,y0,x1,y1)=>{const nx=clamp(o.x,x0,x1),ny=clamp(o.y,y0,y1),dx=o.x-nx,dy=o.y-ny,d=Math.hypot(dx,dy),need=o.s+8;if(d>=need)return;if(d>.01){o.x+=dx/d*(need-d);o.y+=dy/d*(need-d)}else{const dr=x1+need-o.x,db=y0>H/2?o.y-y0+need:y1+need-o.y;if(dr<db)o.x+=dr;else o.y+=y0>H/2?-db:db}};
    for(let n=0;n<520;n++){const pull=n<360?.02:.004;for(const o of it){o.x+=(o.tx-o.x)*pull*(o.s>S0*.5?2:1);o.y+=(o.ty-o.y)*pull*(o.s>S0*.5?2:1)}
      for(let i=0;i<it.length;i++)for(let j=0;j<i;j++){const a=it[i],b=it[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||.01,need=a.s+b.s+9+Math.min(a.s,b.s)*.28;if(d<need){const f=(need-d)/d*.5,wa=b.s*b.s/(a.s*a.s+b.s*b.s);a.x+=dx*f*wa*2*.8;a.y+=dy*f*wa*2*.8;b.x-=dx*f*(1-wa)*2*.8;b.y-=dy*f*(1-wa)*2*.8}}
      for(const a of it)if(a.tag)for(const b of it){if(a===b)continue;const lw=a.s>120?132:W<=700?50:78,cx=clamp(b.x,a.x-lw,a.x+lw),cy=a.y+a.s*(a.b.look.ring?.67:1)+26,dx=b.x-cx,dy=b.y-cy,d=Math.hypot(dx,dy)||.01,need=b.s+27;if(d<need){const f=(need-d)/d*.5;b.x+=dx*f*(b.s<a.s?1.6:.5);b.y+=dy*f*(b.s<a.s?1.6:.5);a.x-=dx*f*(b.s<a.s?.3:1.2);a.y-=dy*f*(b.s<a.s?.3:1.2)}}
      // nobody hides behind a ringed planet's rings, a long flat oval
      for(const a of it)if(a.b.look.ring)for(const b of it){if(a===b)continue;const R=a.s/1.5,rb=b.s+7,ca=Math.cos(.17),sa=Math.sin(.17),dx=b.x-a.x,dy=b.y-a.y,ux=(dx*ca+dy*sa)/(R*2.1+rb),uy=(dy*ca-dx*sa)/(R*1.02+rb),q=Math.hypot(ux,uy)||.01;if(q<1){const f=Math.min(.5,(1-q)/q*.6),mx=dx*f*.4,my=(dy||1)*f*1.3,w=b.s<a.s?.85:.35;b.x+=mx*w;b.y+=my*w;a.x-=mx*(1-w);a.y-=my*(1-w)}}
      for(const o of it){const d=Math.hypot(o.x-sx,o.y-sy),need=SR*1.1+o.s;if(d<need){o.x+=(o.x-sx)/d*(need-d);o.y+=(o.y-sy)/d*(need-d)}
        if(o.tag){const lx=o.x-sx,ly=o.y+o.s+24-sy,ld=Math.hypot(lx,ly)||1,ln=SR+(W<=700?52:74);if(ld<ln){o.x+=lx/ld*(ln-ld);o.y+=ly/ld*(ln-ld)}}   // nor does its name lie on the sun
        rect(o,-50,0,words.r,words.b);rect(o,-50,words.tt,words.tr,H+50);const ex=o.s*(o.b.look.ring?1.36:1);o.x=clamp(o.x,ex+12,W-ex-(W>700?34:9));o.y=clamp(o.y,o.s+72,H-o.s-(o.tag?62:26))}}
    let bad=0;for(let i=0;i<it.length;i++)for(let j=0;j<i;j++){const a=it[i],b=it[j],ra=a.s/(a.b.look.ring?1.5:1),rb=b.s/(b.b.look.ring?1.5:1);bad+=Math.max(0,ra+rb+2-Math.hypot(a.x-b.x,a.y-b.y))}
    for(const a of it)if(a.b.look.ring)for(const b of it)if(a!==b){const R=a.s/1.5,dx=b.x-a.x,dy=b.y-a.y,q=Math.hypot((dx*.986+dy*.169)/(R*2.05+b.s),(dy*.986-dx*.169)/(R*1.0+b.s));if(q<1)bad+=(1-q)*b.s*.6}
    if(!kept||bad<kept.bad-.5)kept={bad,it,S0};if(bad<.5)break}
    it=kept.it;S0=kept.S0;BIG=S0/F*FAR;
    for(const o of it){const k=share(o.b);o.b.dep0=FAR*Math.pow(Math.max(k,.02),-deep);place(o.x,o.y,o.b.dep0,o.b.spots.orbit);orbitOf(o.b)}
    // The belt around the sun, and the rocks where it can be seen: the bigger ones farther off
    beltR=C.belt*W*.62/F*Ds;beltU.grain.value=beltR;const n=1440,seen=[];let px=0,py=0,run=0;a1.set(1,0,0).addScaledVector(TILT,-TILT.x).normalize();a2.crossVectors(a1,TILT).normalize();
    for(let i=0;i<n;i++){const q=i/n*TAU;a3.copy(sunTo).addScaledVector(a1,Math.cos(q)*beltR).addScaledVector(a2,Math.sin(q)*beltR);const d=FAR-a3.z;if(d<6)continue;const x=W/2+a3.x/d*F,y=H/2-a3.y/d*F;
      if(x<30||x>W-30||y<82||y>H-32||x<words.r&&y<words.b||x<words.tr&&y>words.tt||it.some(o=>o.s>14&&o.b.dep0<d&&Math.hypot(o.x-x,o.y-y)<o.s+4||o.tag&&Math.abs(o.x-x)<(W<=700?56:92)&&y>o.y+o.s-2&&y<o.y+o.s+46))continue;const w=Math.hypot(x-px,y-py);px=x;py=y;seen.push([q,d,run+=Math.min(w,14),x,y])}dots=seen.filter((z,i)=>i%6===0);
    const free=[],N=stones.length;if(!seen.length)seen.push([0,60,0]);for(let i=0;i<Math.max(N,24);i++){const want=(i+rnd()*.9)/Math.max(N,24)*run;let s=seen.find(z=>z[2]>=want)||seen[0];free.push([s[0]+(rnd()-.5)*.012,s[1]])}
    for(const b of [...stones].sort((a,b)=>share(b)-share(a))){let best=0;for(let k=0;k<7;k++){const i=Math.floor(rnd()*free.length);if(k===0||free[i][1]>free[best][1])best=i}const [q]=free.splice(best,1)[0],g=(rnd()+rnd()+rnd()-1.5)*.5,R=beltR*(1+g*beltU.wide.value);
      b.spots.orbit.copy(sunTo).addScaledVector(a1,Math.cos(q)*R).addScaledVector(a2,Math.sin(q)*R).addScaledVector(TILT,(rnd()-.5)*beltR*.012);b.dep0=FAR-b.spots.orbit.z;orbitOf(b)}
  };
  // Everyone by size at one distance, so sizes can be compared exactly
  const lineUp=(tall,l)=>{
    const x0=tall?14:Math.max(30,W*.026),x1=W-x0,y0=words.r>W*.5?words.b:78,y1=words.tt-12,gap=d=>d>120?22:d>40?14:d>14?8:5;
    const lay=D=>{const rows=[];let y=y0,row=null;for(const b of l){const d=Math.max(2.4,D*share(b)),w=d*(b.look.ring&&b.big?1.75:1)+gap(d);
        if(!row||row.w+w>row.x1-row.x0){if(row){row.y=y;y+=row.h+(row.text?46:gap(row.h)+3)}const start=y<words.b?words.r+10:x0;row={x0:start,x1,w:0,h:d,it:[],text:rows.length<(tall?3:2)&&d>(tall?46:70)};rows.push(row)}row.it.push([b,d,w]);row.w+=w}
      row.y=y;y+=row.h+(row.text?46:0);return {rows,b:y,ok:y<=y1}};
    let a=10,b=Math.min(W*.8,H*.62);for(let i=0;i<24;i++){const m=(a+b)/2;if(lay(m).ok)a=m;else b=m}
    let {rows,b:end}=lay(a),slack=Math.max(0,y1-end)/2;
    if(!tall&&l.length<=12){const one=D=>{const it=l.map(b=>{const d=Math.max(2.4,D*share(b));return [b,d,d*(b.look.ring&&b.big?1.75:1)+30]});return {it,w:it.reduce((q,z)=>q+z[2],0)}};a=10;b=Math.min(y1-words.b-60,H*.66);for(let i=0;i<24;i++){const m=(a+b)/2;if(one(m).w<=x1-x0)a=m;else b=m}const o=one(a);rows=[{...o,x0:x0+(x1-x0-o.w)/2,x1,y:words.b,h:y1-words.b-50}];slack=0}rowK=a/2/F*FAR/BIG;
    rows.forEach((q,ri)=>{const n=q.it.length,room=q.x1-q.x0-q.w,ex=ri<rows.length-1&&n>1?Math.min(room/(n-1),q.h*.5+8):0;let x=q.x0+(ri<rows.length-1&&n>1&&room>ex*(n-1)?(room-ex*(n-1))/2:0);for(const [b,,w] of q.it){place(x+w/2,q.y+q.h/2+slack,FAR,b.spots.row);b.cell=w+ex;x+=w+ex}});
    place(-W*.16,H*.5,95,sunTo);sunRTo=(tall?.16:.168)*W/F*95;
  };
  // Names go on the biggest few, each once, where they cover nothing
  const named=()=>W<=700?4:W<1100||span<7?5:NAMED;
  const put=(p,f)=>{Object.assign(p,f);p.d.classList.toggle('large',f.large);p.n.textContent=f.nm;p.v.textContent=T.fmt(by,money(f.b.now))};
  const sizeOf=new Map(),measure=(nm,large)=>{const k=nm+large+(W<=700);if(!sizeOf.has(k)){ruler.className=large?'large':'';ruler.firstChild.textContent=nm;sizeOf.set(k,[ruler.offsetWidth,ruler.offsetHeight])}return sizeOf.get(k)};
  const name=l=>{const n=named(),used=new Set(),taken=[],found=[],discs=planets.map(b=>{const p=b.spots[mode],d=FAR-p.z;return {b,x:W/2+p.x/d*F,y:H/2-p.y/d*F,r:share(b)*BIG*(mode==='row'?rowK:1)/d*F}});
    const sp=sunTo,sd=FAR-sp.z,sun0={x:W/2+sp.x/sd*F,y:H/2-sp.y/sd*F,r:sunRTo/sd*F};
    for(const d of [...discs])if(d.b.look.ring)for(const s of [-1.62,1.62])discs.push({x:d.x+s*d.r*.98,y:d.y+s*d.r*.17,r:d.r*.24});   // no name lies on the rings either
    let i=0;for(const b of l){if(i>=n)break;const nm=T.name(b.s.k),me=discs.find(d=>d.b===b);if(!me||used.has(nm)||me.r<(W<=700?13:20))continue;const [w,h]=measure(nm,me.r>120);
      const rx=me.r*(b.look.ring?1.75:1),opts=[];for(const side of [1,-1])for(let q=0;q<25;q++){const ox=(q%2?1:-1)*Math.ceil(q/2)/12*(me.r+w/2)*.96,in0=Math.max(0,Math.abs(ox)-w/2);opts.push([ox,side*(Math.sqrt(Math.max(0,sq(me.r+7)-in0*in0))+h/2),(side<0?5:0)+Math.abs(ox)/(me.r+w/2)*70+(ox?6:0)])}
      for(const side of [1,-1])opts.push([side*(rx+9+w/2),0,14]);let best=null;
      for(const [ox,oy,c0] of opts){if(mode==='row'&&ox)continue;const x=clamp(me.x+ox,w/2+8,W-w/2-8),y=me.y+oy,L=x-w/2,R=x+w/2,t=y-h/2,B=y+h/2;let v=c0*(i===0?14:1)+(L<8||R>W-8||t<62||B>H-8?1e4:0)+(L<words.r&&t<words.b?1e4:0)+(B>words.tt&&L<words.tr?1e4:0);
        for(const o of taken)if(L<o.R+8&&o.L<R+8&&t<o.B+4&&o.t<B+4)v+=1e4;for(const o of [...discs,sun0]){if(o===me)continue;{const mx=Math.max(0,Math.abs(me.x-x)-w/2),my=Math.max(0,Math.abs(me.y-y)-h/2);const over=me.r+1-Math.hypot(mx,my);if(over>0)v+=3+over*6}const dx=Math.max(0,Math.abs(o.x-x)-w/2),dy=Math.max(0,Math.abs(o.y-y)-h/2),gap=o.r+5-Math.hypot(dx,dy);if(o.r>14&&Math.abs(o.x-x)<o.r*.9&&y-h/2>o.y&&y-h/2-o.y-o.r<34)v+=70;if(gap>0)v+=o.r>14?50+gap*14:20+gap*2}
        if(mode!=='row')for(const [,,,bx,by] of dots)if(bx>L&&bx<R&&by>t-4&&by<B+4)v+=6;if(!best||v<best.v)best={v,x,y,L,R,t,B}}
      if(!best||best.v>(i===0?5000:150))continue;used.add(nm);taken.push(best);found.push({b,nm,large:me.r>120,ox:best.x-me.x,oy:best.y-me.y,r:me.r,w,h,rank:i});i++}
    // a name that stays keeps its place in the page, so it does not blink
    for(const p of pool){const f=found.findIndex(f=>f.b===p.b);if(f<0){p.b=null;continue}put(p,found.splice(f,1)[0])}
    for(const f of found)put(pool.find(p=>!p.b),f);
    // orbit lines follow the same few
    let k=0;for(const p of pool){const b=p.b;for(let j=0;j<SEG;j++)for(let e=0;e<2;e++,k++){const q=-(j+e)/SEG*TAU;if(!b||mode==='row'){orbitA[k]=0;continue}a3.copy(b.hub).addScaledVector(b.u,Math.cos(q)*b.far).addScaledVector(b.v,Math.sin(q)*b.far).toArray(orbitP,k*3);const f=(j+e)/SEG;orbitA[k]=p.rank<5?.05+.26*Math.pow(1-f,4):0}}
    if(mode!=='row'){orbits.geometry.attributes.position.needsUpdate=orbits.geometry.attributes.a.needsUpdate=true}};

  // ---------- the camera ----------
  const view={x:0,y:0,z:0,dist:FAR,yaw:0,pitch:0,ox:0,oy:0},start={...view},spin={yaw:0,pitch:0,vy:0,vp:0};let zoom=1,sel=null,over=null,fly=1,arc=1,touched=false,drag=null;
  const cardRoom=()=>{const c=document.getElementById('card');return W<=700?[W/2,(96+H-Math.min(c.offsetHeight||H*.46,H*.5)-18)/2+8,Math.min(W,H*.5-90)]:[(W-410)/2+10,H/2+18,Math.min(W-430,H-120)]};
  const order2=()=>order.filter(b=>b.goal>0);
  const visit=b=>{if(!b||!(b.goal>0))return;born=9;tip.hidden=true;over=null;sel=b;b.flash=1;b.fast=Math.max(b.fast,6);zoom=1;spin.yaw=spin.pitch=spin.vy=spin.vp=0;take();const l=order2(),i=l.indexOf(b),n=b.now,s={k:b.s.k,t:n.t,c:n.c,rows:b.s.rows.filter(q=>q.d<=ui.until)};
    const days=b.days.filter(d=>d.d<=ui.until);
    T.card({title:T.full(s.k),sub:`${T.tok(s.t)} tokens, ${T.usd(s.c)} at API prices`,items:days.map(d=>[T.date(d.d,{weekday:'short'}),d.t,d.c]),prev:i>0?()=>visit(l[i-1]):null,next:i<l.length-1?()=>visit(l[i+1]):null,close(){sel=null;zoom=1;spin.yaw=spin.pitch=spin.vy=spin.vp=0;closeUp(null);take();el.classList.remove('near')}});
    el.classList.add('near');closeUp(b)};
  const take=()=>{Object.assign(start,view);fly=T.reduced?1:0;arc=-arc};
  const goal={...view},aim=()=>{const g=goal;if(sel){const [cx,cy,room]=cardRoom(),R=Math.max(sel.rad*(mode==='row'?rowK:1)*BIG,1e-4)*(sel.look.ring?1.45:1);g.x=sel.pos.x;g.y=sel.pos.y;g.z=sel.pos.z;g.dist=R*F/(room*(W<=700?.36:.385))*zoom+R*.2;g.yaw=spin.yaw+.0;g.pitch=.10+spin.pitch;g.ox=W/2-cx;g.oy=H/2-cy}
    else{g.x=g.y=g.z=g.ox=g.oy=0;g.dist=FAR*zoom;g.yaw=spin.yaw+(T.reduced||mode==='row'?0:Math.sin(time.value*.11)*.018*Math.min(1,W/1500));g.pitch=spin.pitch+(T.reduced||mode==='row'?0:Math.sin(time.value*.083+1)*.010*Math.min(1,W/1500))}};

  // ---------- pointer ----------
  const at=(x,y,reach)=>{let best=null,bs=0;for(const b of bodies){if(b.pr<=0)continue;const dx=x-b.sx,dy=y-b.sy,d=Math.hypot(dx,dy),rr=Math.max(b.pr*1.04,Math.min(reach,b.pr+reach*.8)),hoop=b.hoop&&Math.hypot((dx*.986+dy*.169)/2.05,(dy*.986-dx*.169)/.72)<b.pr;if(d>rr&&!hoop)continue;const s=(d<=b.pr*1.04?1e5:hoop?5e4:0)-b.dep-d*.5;if(!best||s>bs){best=b;bs=s}}return best};
  const cv=S.canvas,pts=new Map();cv.style.touchAction='none';const where=e=>{const q=cv.getBoundingClientRect();return [e.clientX-q.left,e.clientY-q.top]};
  const hover=(b,x,y)=>{if(b===sel)b=null;if(b!==over){over=b;cv.style.cursor=b?'pointer':'grab';tip.hidden=!b;if(b){const n=b.days.filter(d=>d.d<=ui.until).length;tip.replaceChildren();T.el('b','',T.full(b.s.k),tip);T.el('br','',null,tip);tip.append(`${T.tok(b.now.t)}, ${T.usd(b.now.c)}, ${n===1?T.date(b.first):`${n} days from ${T.date(b.first)}`}`);tip.w=tip.offsetWidth;tip.h=tip.offsetHeight}}
    if(!b)return;const big=b.pr>16,p=pool.find(p=>p.b===b&&p.on);let X=x+16,Y=y-tip.h-12;   // clear of a planet's face, where its name was
    if(p){X=p.cx-tip.w/2;Y=p.cy-tip.h/2}else if(big){X=b.sx-tip.w/2;Y=b.sy+b.pr+10;if(Y>H-tip.h-70)Y=b.sy-b.pr-tip.h-10}
    tip.style.transform=`translate(${clamp(X,8,Math.max(8,W-tip.w-8)).toFixed(1)}px,${clamp(Y,64,Math.max(64,H-tip.h-8)).toFixed(1)}px)`};
  cv.addEventListener('pointerdown',e=>{born=9;const [x,y]=where(e);pts.set(e.pointerId,[x,y]);try{cv.setPointerCapture(e.pointerId)}catch{}drag={x,y,lx:x,ly:y,moved:0,zoom,span:0};spin.vy=spin.vp=0;touched=true});
  cv.addEventListener('pointermove',e=>{const [x,y]=where(e);
    if(drag&&pts.has(e.pointerId)){pts.set(e.pointerId,[x,y]);if(pts.size>1){const [a,b]=[...pts.values()],s=Math.hypot(a[0]-b[0],a[1]-b[1]);drag.span=drag.span||s;zoom=clamp(drag.zoom*drag.span/Math.max(1,s),.45,1.7);drag.moved=99;return}
      const dx=x-drag.lx,dy=y-drag.ly;drag.lx=x;drag.ly=y;drag.moved=Math.max(drag.moved,Math.hypot(x-drag.x,y-drag.y));if(drag.moved>5){spin.vy=-dx*.0032;spin.vp=dy*.0026;push();hover(null)}return}
    if(e.pointerType!=='touch')hover(at(x,y,12),x,y)});
  const push=()=>{spin.yaw=clamp(spin.yaw+spin.vy,-.95,.95);spin.pitch=clamp(spin.pitch+spin.vp,-.5,.8)};
  const up=e=>{const had=pts.delete(e.pointerId);if(drag&&had&&drag.moved<=5&&e.type==='pointerup'){const [x,y]=where(e),b=at(x,y,e.pointerType==='touch'?22:12);if(b&&b!==sel)visit(b);else if(!b)T.close()}if(!pts.size)drag=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>hover(null));
  cv.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.0011),.45,1.7)},{passive:false});

  // ---------- every frame ----------
  const hid=T.hide,again=shut.key===P.key&&shut.hide!==T.hide&&performance.now()-shut.at<3000;
  let born=T.reduced||again?9:0,flat01=0,ready=false,t0=0;const inv=new THREE.Matrix4(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),UP=V(0,1,0),E=V(),m3=new THREE.Matrix3(),m4=new THREE.Matrix4();
  const paint=(dt)=>{
    aim();
    if(fly<1){fly=Math.min(1,fly+dt/.95);const e=fly<.5?4*fly**3:1-(2-2*fly)**3/2,b=Math.sin(Math.PI*e)*arc;for(const k of ['x','y','z','yaw','pitch','ox','oy'])view[k]=mix(start[k],goal[k],e);view.dist=Math.exp(mix(Math.log(start.dist),Math.log(goal.dist),e));view.yaw+=b*.16;view.pitch+=Math.abs(b)*.07}
    else{const k=T.reduced?1:1-Math.exp(-dt*9);for(const n of ['yaw','pitch','ox','oy'])view[n]=mix(view[n],goal[n],k);view.dist=mix(view.dist,goal.dist,k);view.x=goal.x;view.y=goal.y;view.z=goal.z}
    const c=Math.cos(view.pitch);cam.position.set(view.x+Math.sin(view.yaw)*c*view.dist,view.y+Math.sin(view.pitch)*view.dist,view.z+Math.cos(view.yaw)*c*view.dist);cam.near=Math.max(.01,view.dist*.02);cam.far=600;cam.lookAt(view.x,view.y,view.z);cam.setViewOffset(W,H,view.ox,view.oy,W,H);cam.updateMatrixWorld()};
  const light=b=>{   // from the sun's side of the picture, always turned a little toward us, so every world shows a day and a night
    E.copy(cam.position).sub(b.pos).normalize();const L=b.L.copy(sunAt).sub(b.pos).normalize(),al=L.dot(E);L.addScaledVector(E,-al).normalize();const s=clamp(al,.32,.52);L.multiplyScalar(Math.sqrt(1-s*s)).addScaledVector(E,s)};
  const set=(a,i,x,y,z,w)=>{const A=a.array,k=i*a.itemSize;A[k]=x;A[k+1]=y;A[k+2]=z;if(a.itemSize>3)A[k+3]=w};
  {const w=stones;w.forEach((b,i)=>{b.ri=i;const c=lin(new THREE.Color(b.i<6?T.color(P,b.s.k):blend(QUIET[(b.i*5+b.s.k)%QUIET.length],'#d9cdbb',.28)));b.tint=c;set(rocks.a.sd,i,b.look.seed.x,b.look.seed.y,b.look.seed.z)})}
  return {
    size(w,h){W=w;H=h;S.size(w,h);F=H/2/Math.tan(FOV*Math.PI/360);starU.dpr.value=r.getPixelRatio();rocks.m.material.uniforms.pix.value=1.05/F;moons.m.material.uniforms.pix.value=1.1/F;beltU.px.value=F*r.getPixelRatio();sizes();arrange(false);if(sel)closeUp(sel);ready=true},
    key(e,down){if(!down||ui.key(e))return;const s={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!s)return;e.preventDefault();const l=order2();if(!l.length)return;visit(sel?l[clamp(l.indexOf(sel)+s,0,l.length-1)]:l[s>0?0:l.length-1])},
    frame(dt){
      if(!ready)return;if(!T.reduced){time.value+=dt;born+=dt}const t=time.value;ui.frame(dt);
      if(!drag&&(spin.vy||spin.vp)&&!T.reduced){push();const k=Math.exp(-dt*3.6);spin.vy=Math.abs(spin.vy)<1e-5?0:spin.vy*k;spin.vp=Math.abs(spin.vp)<1e-5?0:spin.vp*k}
      flat01=T.reduced?+(mode==='row'):mix(flat01,+(mode==='row'),1-Math.exp(-dt*3.5));
      const k=T.reduced?1:1-Math.exp(-dt*3.5);sunAt.lerp(sunTo,k);sunR=mix(sunR,sunRTo,k);
      const wake=smooth(born,0,.9);sunU.on.value=wake;sunU.spark.value=born<3?Math.exp(-sq(born-.75)*7):0;
      sun.position.copy(sunAt);sun.scale.setScalar(sunR*(born<3?.55+.45*back(born/1.1):1));sun.rotation.y=t*.012;glow.position.copy(sunAt);glow.material.uniforms.R.value=sun.scale.x;
      const unit=BIG*mix(1,rowK,mode==='row'?1:0);
      for(const b of bodies){
        if(b.tw<1){if(b.wait>0)b.wait-=dt;else b.tw=Math.min(1,b.tw+dt/1.15)}
        const e=b.tw<1?(b.tw<.5?4*b.tw**3:1-(2-2*b.tw)**3/2):1;b.base.lerpVectors(b.from,b.spots[mode],e);
        // sizes spring to their value, so growth has a little life in it
        const goalR=b.goal*unit/BIG;if(T.reduced)b.rad=goalR;else{const n=Math.max(1,Math.ceil(dt*60));for(let i=0;i<n;i++){b.vel+=((goalR-b.rad)*90-b.vel*13)*dt/n;b.rad+=b.vel*dt/n}if(b.rad<0){b.rad=0;b.vel=0}}
        const wait=.35+(b.big?.85*(b.when||0):.5+.9*(b.when||0)),a=born<4?clamp((born-wait)/1.15,0,1):1,ar=a<1?back(a):1;
        const th=((a<1?-(1-ar)*1.1:0)+(T.reduced?0:.012*Math.sin(t*.06+(b.big?b.i*1.7:0))*(b.big?1:1.6)))*(1-flat01);
        b.pos.copy(b.base);if(th)b.pos.addScaledVector(b.u,(Math.cos(th)-1)*b.far).addScaledVector(b.v,Math.sin(th)*b.far);
        b.show=b.rad*BIG*ar*(b.goal>0||b.rad>.002?1:0);b.lum=a<1?smooth(a):1;
       b.hot=mix(b.hot,b===over?1:0,1-Math.exp(-dt*14));b.flash=Math.max(0,b.flash-dt*1.1);b.fast=mix(b.fast,b===over?9:0,1-Math.exp(-dt*(b===over?10:1.6)));b.mo=mix(b.mo,b===over||b===sel?1:0,T.reduced?1:1-Math.exp(-dt*(b===over||b===sel?5:7)));if(b.mo<.004)b.mo=0;
        if(!T.reduced)b.spin+=dt*b.look.turn*(1+b.fast)}
      paint(dt);inv.copy(cam.matrixWorldInverse);
      let moon=0;const tagsFor=sel;
      for(const [i,b] of bodies.entries()){E.copy(b.pos).applyMatrix4(inv);b.dep=-E.z;const seen=b.dep>cam.near&&b.show>0;b.sx=seen?W/2+E.x/b.dep*F-view.ox:-1e4;b.sy=seen?H/2-E.y/b.dep*F-view.oy:-1e4;b.pr=seen?b.show/b.dep*F:0;light(b)}
      planets.forEach((b,i)=>{const m=b.p.mesh,u=b.p.u,x=b.pr*2.2,on=b.pr>0&&b.sx>-x&&b.sx<W+x&&b.sy>-x&&b.sy<H+x;m.visible=on;if(b.hoop)b.hoop.visible=on;const hot=Math.max(b.hot*.55,b.flash*b.flash*.7);
        if(on){m.position.copy(b.pos);m.scale.setScalar(b.show);q1.setFromAxisAngle(a1.set(Math.cos(b.look.lean),0,Math.sin(b.look.lean)),b.look.tilt+(b.look.ring?.12*b.hot:0));q2.setFromAxisAngle(UP,b.spin);
          u.axis.value.copy(UP).applyQuaternion(q1);if(b.hoop){b.hoop.position.copy(b.pos);b.hoop.scale.setScalar(b.show*RING[1]);b.hoop.quaternion.copy(q1)}
          m.quaternion.copy(q1).multiply(q2);u.at.value.copy(b.pos);u.R.value=b.show;u.lum.value=b.lum;u.hot.value=hot;u.toObj.value.setFromMatrix4(m4.makeRotationFromQuaternion(m.quaternion)).transpose()}
        const c=b.look.air;set(airs.a.at,i,b.pos.x,b.pos.y,b.pos.z,on?b.show:0);set(airs.a.tint,i,c.r,c.g,c.b,Math.min(1,b.look.thick)*b.lum);set(airs.a.sun,i,b.L.x,b.L.y,b.L.z,hot)});
      stones.forEach((b,i)=>{const up=rockUp.of===b;set(rocks.a.at,i,b.pos.x,b.pos.y,b.pos.z,up?0:b.show*(1+.35*b.hot));set(rocks.a.tint,i,b.tint.r,b.tint.g,b.tint.b,Math.max(b.hot,b.flash*.6));set(rocks.a.sun,i,b.L.x,b.L.y,b.L.z);
        if(up){const m=rockUp.mesh,u=rockUp.u;m.visible=b.show>0;m.position.copy(b.pos);m.scale.setScalar(b.show);q2.setFromAxisAngle(a1.set(.3,.9,.2).normalize(),b.spin);m.quaternion.copy(q2);u.at.value.copy(b.pos);u.R.value=b.show;u.hot.value=b.flash*.3;u.toObj.value.setFromMatrix4(m4.makeRotationFromQuaternion(q2)).transpose()}});if(!rockUp.of)rockUp.mesh.visible=false;
      // Moons, one for each day used, only around the planet you look at
      let tg=0;for(const b of bodies){if(!b.mo||!b.show)continue;let n=0,top=0;for(const d of b.days)if(d.d<=ui.until){n++;top=Math.max(top,val(d))}
        const R=b.show*(b.look.ring?2.45:n>14?1.95:1.72)*mix(.6,1,back(b.mo));q1.setFromAxisAngle(a1.set(1,0,.25).normalize(),.27);let j=0;
        for(const d of b.days){if(d.d>ui.until||moon>=MOONS)continue;const q=j/n*TAU+t*.07+(1-b.mo)*2.2-2.2,sz=b.show*Math.max(.03,(n>14?.10:.15)*Math.cbrt(val(d)/top))*b.mo;j++;a2.set(Math.cos(q)*R,0,-Math.sin(q)*R).applyQuaternion(q1).add(b.pos);
          a3.copy(a2).sub(b.pos);const s=a3.dot(b.L),off=a3.addScaledVector(b.L,-s).length(),lit=s<0?mix(.2,1,smooth(off/b.show,.9,1.05)):1;   // a moon in the planet's shadow stays dimly visible
          set(moons.a.at,moon,a2.x,a2.y,a2.z,sz);set(moons.a.tint,moon,lit,0,0,0);set(moons.a.sun,moon,b.L.x,b.L.y,b.L.z);set(moons.a.sd,moon,(d.d*.37)%1,(d.d*.71)%1,(d.d*.13)%1);moon++;
          if(b===sel&&n<=8&&b.mo>.6&&tg<8){const w=E.copy(a2).applyMatrix4(inv),dp=-w.z,x=W/2+w.x/dp*F-view.ox,y=H/2-w.y/dp*F-view.oy,mr=sz/dp*F,g=tagPool[tg++];if(g.k!==d.d){g.k=d.d;g.d.textContent=T.date(d.d);g.w=g.d.offsetWidth}
            const hid=Math.hypot(x-b.sx,y+mr+14-b.sy)<b.pr+(b.look.ring?0:14)||W<=700&&y>H*.5||x>W-430&&W>700||y<80||y+mr>words.tt-24&&x<words.tr||x<30;g.d.style.opacity=hid?0:fly<1?fly:1;g.d.style.transform=`translate(${(x-g.w/2).toFixed(1)}px,${(y+mr+5).toFixed(1)}px)`}}}
      for(;tg<8;tg++)tagPool[tg].d.style.opacity=0;
      moons.g.instanceCount=moon;moons.m.visible=moon>0;
      for(const o of [airs,rocks,moons])for(const n of ['at','tint','sun'])o.a[n].needsUpdate=true;if(moon)moons.a.sd.needsUpdate=true;
      // The belt and the orbit lines belong to the orbits
      const show=(1-flat01)*(sel?.8:1);belt.visible=orbits.visible=show>.01&&stones.length>5;orbits.visible=show>.01;beltU.show.value=show;beltU.sweep.value=born<4?smooth(born,.4,2.4)*6.9:9;belt.position.copy(sunAt);belt.scale.setScalar(beltR);belt.quaternion.setFromUnitVectors(UP,TILT);orbitU.show.value=show*smooth(born,1.6,2.8);
      // Names follow their planets, and step aside for each other when the view turns
      const quiet=sel||born<2.1&&born<9;for(let i=0;i<NAMED;i++){const p=pool[i],b=p.b;let on=0;if(b&&!quiet&&b.goal>0&&b.tw>=1&&b.pr>7){const s=b.pr/p.r,x=b.sx+p.ox*mix(1,s,.9),y=b.sy+p.oy*mix(1,s,.9);p.cx=x;p.cy=y;on=x-p.w/2>4&&x+p.w/2<W-4&&y-p.h/2>58&&y+p.h/2<H-4&&!(x-p.w/2<words.r-18&&y-p.h/2<words.b-14)&&!(x-p.w/2<words.tr-14&&y+p.h/2>words.tt+10)?1:0;
          for(let j=0;j<NAMED&&on;j++){const o=pool[j];if(o.b&&o.on&&o.rank<p.rank&&Math.abs(o.cx-x)<(o.w+p.w)/2+4&&Math.abs(o.cy-y)<(o.h+p.h)/2+2)on=0}p.d.style.transform=`translate(${(x-p.w/2).toFixed(1)}px,${(y-p.h/2).toFixed(1)}px)`}
        p.on=on;if(p.was!==on){p.was=on;p.d.style.opacity=on}}
      for(let left=130000;jobs.length&&left>0;)left-=paintSome();   // the same small amount of painting each frame
      if(over&&over.pr<=0)hover(null);
      r.render(scene,cam)},
    probe:()=>({W,H,mode,by,BIG,rowK,view:{...view},words,born,jobs:jobs.length,sel:sel?.s.k,bodies:bodies.map(b=>({s:b.s.k,x:b.sx,y:b.sy,pr:b.pr,dep:b.dep,r:b.show,goal:b.goal,big:b.big,first:b.first})),labels:pool.filter(p=>p.b).map(p=>[p.n.textContent,p.on])}),
    destroy(){shut={key:P.key,at:performance.now(),hide:hid};ui.destroy();el.classList.remove('planets','near');for(const t of trash)t.dispose();S.destroy()}};
}});
}
