// Launch: every token typed on one line, straight up, and a rocket that types it.
// 12-point Courier sets 10 characters to the inch and a token is about 4 characters, so one token is 1.016 cm of line.
// The rocket stays at the middle of its own small world, in metres, and everything else moves past it. The sky, the
// Earth, the Moon and the line are drawn by one shader in true kilometres, so every size and distance out there is real.
// Coastlines are simplified from Natural Earth (public domain). Town positions are from GeoNames (CC BY 4.0).
{
const KM=.4*2.54e-5;              // kilometres of line per token: 4 characters, 10 to the inch
const RE=6371,MOON=384400,MOON_R=1737,TAU=Math.PI*2,D2R=Math.PI/180;
const SITE=[28.6,-80.6];          // the pad: Cape Canaveral, so the first thing to fall away is Florida
const SUN_AZ=117,SUN_EL=2.6;      // sunrise there on December 24 comes up east-south-east
const PALETTE=['#e8431c','#1c5fd4','#f0ae0c','#0f8f78','#c2297e','#6a7480'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=T.mix,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const round=n=>n>=1e4?Math.round(n/100)*100:n>=1e3?Math.round(n/10)*10:Math.round(n);
const kms=n=>n<10?n.toFixed(1):Math.round(n).toLocaleString('en-US');
const dist=n=>n<1?`${Math.round(n*1000)} m`:`${kms(n)} km`;
const about=n=>round(n).toLocaleString('en-US'),long=n=>n<10?dist(n):`${about(n)} km`;
// What a line too short to compare with the way to the Moon is like: height in km, and how to say it
const HEIGHTS=[[.093,'the height of the Statue of Liberty'],[.33,'the height of the Eiffel Tower'],[.828,'the height of the Burj Khalifa'],[8.849,'the height of Mount Everest'],[100,'the way to space'],[400,'the way up to the Space Station']];
const likened=n=>{const [k,w]=[...HEIGHTS].reverse().find(q=>q[0]<=n)||HEIGHTS[0],r=n/k;return r<.95?`About ${Math.max(1,Math.round(r*100))}% of ${w}`:r<1.05?`About ${w}`:`About ${r<9.95?r.toFixed(1):Math.round(r)} times ${w}`};
const compass=(az,el=0)=>{const a=az*D2R,e=el*D2R;return new THREE.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e))};   // x east, z south

// ---- The real Earth, packed: coastlines in twentieths of a degree, towns in tenths, as signed base-64 steps ----
const LAND="gzF/OgE7IuI3IJ9G5D1HvEhC9ByBrETnEoFxBtBkBqD3C/C5BgD9DqB1QvEzDgBcmDlD8GoBFJwF4I8CqGgHwEvBmBsD0COfkB4FftB3DqGvDiCsI,2/EiBmBcLjD,uoCkkDjBQ2CH,miFzDqBpB1DO,ocopCcH1BV,gboiDkEjB/EN,8+BmlD1BhB/CG,6+Bw2CvCHaS,q4Cs7CNQ0BL,6dusBiDL9BPxBM,od2wBwBnBlCiB,irBwsB7BrBdQ,2P4lCdrBjBmBwBQ,qNwlCAXhBM,+D4xBFVdK,hhHu5CiDNrCP4/NFsBc,zpCjgCoBTlCX,n8Cn2BbEO6BaR,trCrgCqBAzBf,l9Cv9BFjBFYjBRaqB,ptCs9BzBG7BaiCJ,tsCu5BKCJNMCSWSPhBPhBECSkBiBAf,r2GyvCuDPpBP,3vGwrCAb1BS,tsG4kCQPpCF,zgDiXkBNGLNDPEFFHCFJXINKLCAGSG,3yCiXUDNRzBACU,l/FooCcJnCjBfY,5jFslCJNbGYY,3oF2nCKvBtBgB,toF2oCkBVVQHpB,3pF6oCgBfhCS,3gFmiCHbVcGM,7lF2jCQDCRWSPlBVD,3kFwiCENNAUJKX3BoB,5vCi6BoCDXRTCAKbDfQQQ,16CozBYCXJfJdFEELAUK,89FtFIvBjChB1CY,q1FhzB+DDJ9CvCR,24DslDYjBhHE,i6DmkDoC1BhIa,0gEijDgDfxHT,ivF6+C6BM6EZ3BVlCaiBfjFNrCsB+BS,4xFs8CyBb3EG,w3Fm+CgFJlDP,y4G3rByDtDiDDjE9E,s4G1zBwBTtElFtFF,w9E0LYzCzBjClC4CnCf,s3EoX4B9Bf3DyCNK1B/E8C,6mFfiCpDwDqCoI/C+HhI9DIjEkD9CbwBXfZ1EsBZmD/HyDsCehCHrB4B,k8EoB9FfShCwDW1CtB8BlDzBPnB0CJ3DlBAf0D6ByE,mmExHwGnByCpCnK4BxBY,04DyG+InGoB1D4BVNtDnFqD3HgK,gyEsIiD3B5CnCuCpDtBEvC9FlHavByF0CF,20Cq/ChInB9FxC1DS2C4B0GuBiIc,klC07CA3B8CxB9ECNevCKoC4B,uyFgkCqBlFkBjChCWUzD9BTT+H,4zFk3ByCdpD5BvDWTtBgC+E,ywF2zBlB3HvEHtB/BnByB7EfoJgE,+nF6qBHpB3CE,gkFgqBgBd1BtCtB6C,o3EocjBqB6BiC,0qEgZlBhC1BG,gkDoMqClDtB1B,+9BzPiBhEhEvL1CfrC+DeoG,x4BxiDiC5BxNXyGsD,z3Cx2CiBnE5Hc+Gc,v2C7hC+EzC1BP5GSgCCLkBMdwBFtBWeWrBGCS,rmD+cYAEFUCMHWDWVWDqBXGAFEEDOJJDEFGEKLuBLEFFNgBDQLOFAHnBLDEHFjBE/BHYWHKjBERMLWZAlBKLKXDHIFHXELIQEHGlBCbVVDHJTHAGPFDCWGAOMKgBM,kaqkD8HPtFb3FY,gV8jD4FvB9F3CtDkB0DQhEG8DYzERjD8B4DEKVaSmChB,iMkzBFnClBJTsCqBQ,8Lw1BN5BbmB,wT4vBV9BrDsB,/hCu3CiBPlCP1BSWY,h/Eq/BkCP4CtC/BKNGOQdLTSZAQKlCUDMSGZFLM,/5C0YICIGYAeLKAIPUDPDAFkBJOPPPXKzBLHGRFRZJEDKPKjBFZERJXOCIgCHSGTSEQdIAGUG,j+BLyBDTtBjCRNkBGa,9DkpCrBlB+CH9BtBaFvBH2CX+B7BIVfEchBgCHzB1BoBL5IvB+DkCjBPrCOuBgBLY8BGFiBdMUUxCJSwBVKbjBW4BnBDuBqC,hJ6kCqBGcdlBVCnC5EbUKfO+BUtBHmBavBICiB8BAMkB,hhHo2C6F1B0B7BOkB8EpB1BblCIP5B3DuB9CCHkBvBJNvB6hOA3BThCU/CR8BI4CXiBzC1CUrIzDtCa5CfEazDZ/BpC0BNE/BzBHA3BzCXDrB/BFPzB3BjBxBqFS8BiBsByI8DU4BwBGpBKrFzCGyBhEJxDrCiBb5ENgBQlDSlBV3HAnJtF+BPFhBmBURfmDcgCnBD5BzBtEnGjGnENrFrEiC5FrDlBEsEvCOPqChEzBc4CjFpC0BvCuEItEnDsD7DpCGqCrBlCbsCRlDzF/DjD3DG/DxDnCgCtClBtBzCgEvEaxDvF/ED4BrGkEflF+EhFoB9E1D+B5D2GZsKjBiBpD5BLqEpEmFPnC9CUzJrIT5G/C5CnFuKXoH9C5B/B6B+BgBlCD/CmD7KCrB8B1Cb7D2B/B+CzCJuDvGgBqBL/ByDJ6C4CKtC+D3C/FzG9NzFjCiG1JoNO8BfpCnC4C6IhS6EhEhBjBgDrBqH+BYhCpEtH5JhJ5BnEoC5FDhGtHrFgBzFrD9BV3DlHtGpKZpIsUyC6I/BiGeK7D8D1B2CYKCcaHbOWsDJgB7BiBCP/BGEPfDb0BnCoBlHrC/CWhEnBnG6DxBmDlCyBMejBHjBaCoB0BApBFtB4BoBoBU2CT6BMkBlBYsD4G6BiCuD8BmB+D+C4BoBqCYEaduDF+D4ByKiBcZeEbZYpBrBrBKTkG3BUnBiEvBqBUE4BgCeuE5B8EduCe8DNwC8GpEf/Be/BbfW5BAcOpBDAoBnBMiBGnB+ByEedS0CF2CkBgCCoEtBqCA6BeNqB/FgDoBKiBcfW6BY/EhBLf+BNHPlDb5BoBsBcnCIeMjBYEXrBFvBjBFjBZE7BlD6B7B7BD1BlBYYlCO3BLIhB1BWc1BhBP8BtBpBGE7BTOJP5B6BeS2BJ1CKAapC2BM4BxEkC7BoCdTbkBnBNGzB2CvCgCPLRmD1BFR5BaTdaftBrBPyC3FgDnB+B7BSrD3BzCWhBRAzBnDvBrB1BWf9CvC7CF1BbxByB3CLIyCdNgBqEVkB8BYkHRkB4CWX/BqCOOnDYRekEETqB6CL2B8BiDSfGiBFyBoC2DGEUwBPjCyCAoBqBEnBCOOwCaflE+BViCS+BffUqFc0BTkCwBEbWoDgBGsBfeMlBuCqIcjCgB9GlB/BgBEoD4EoCdiB7CAjCxCnE3BHpCkCnBvDtBeHZpC3C1B1BA9CuFjDhCnDSgBmBzBREQmCmBrCjBH4BoDGlDAHcoCDhCM2DY3BDgBQqBLCe0CHcWrCJ6KiHyCUJZoDoBaP0BoBWjBgDmBYjBaY0CT3CLkBR8CIuBlB2CK0FvB+BrBzCnBpJoBwDxBO9BgDbX2ByDXCoBgDkBsCVfqDmDHgBbpCTgCZkJ4CXfoHecbuB8BwJ9BaY7CYL+BuDqC0CD0BJnBzBmC3DzCpCnDE6DX6DoD2BGexBkCJ1BGCuB7EMd6CkC2BmB/BiEN3DmB2CAMU4FdAhCSgCtDgBLqB8HOJhBMyC6HmB4GGkBTdcuDDZWgEeqCPrCNiEHrBT8FIuDjB9K7DgHkBVMwDFYzBQmBwFAkFdwCiB2FbIpB/BMiEjCiCwB0GhBMSmCFjBiBiCWyHZjCZyCa6CJXTuEjB4HE2ChD+CuB6FCsDlBDyB4GJ+ElB,s/B26BhFlDyEnFzBrDiGjBxBwEuCanBsBlBnBpDgE2DmBD0B,vT6yCmBGoB3BrGjChFSqBgBhDI2CYpDCoBcoBNTWmCxBmBiByCPHQ,h7CwXAFNEJG,l3C1kCyBDQd,l7C9iCcNbNpBW,p5CzjCKNrBM,n8Cx3BPlBVa,/7C64BRAUK,ihDs6ChBAkBO,xiG4XL0BqBhB,5/B+2CPMaA,v+CisBHDGECS,lqDilBJAOE,5yD8kBJEGC,jhDqeFFGCCDDRHALS,jhDubLGKD,zgDsgBHGGEAQLMTCQAUP,z8CscJADG,j9CieFFAG,r7CwaFJXAAEIEKDIG,58C4bMODGECAJ,7/C8fUPAVHGEACMJITGEE,z+CqdRGCC,z9C0cPKCEHQ,l+CoeJDEENS,thD2bHCCE,nhD8eALNHFINGIAEW,nnD+aRFLGKAHIEGMD,liDuhBYDjBJLIIFII,xkDufJJKOEC,3lDmYKDNA,3sDsZDIKE,jsCkSJDHQ,psC2MlBFQIHSWG,7vC+NDLVE,r7CicMFRC,v6CqbIDJD,7gC7BMgBMEDT,n+BKHLTC,79BFRAOI,j/BGHCKQ,jyDASfPLPGQMVW,jsE2eLKGU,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,/kD+hC1BMkBG,h8C40CvBIyBA,thDqvCOJRHZM,xmD2uCpBfdDJMUS,vjDguCFfZG,/0D69CpBRzCQkCY,/zEw+CrBAmCU,1jEk7CjCY8CE,h9Du8CyDHzBjBqCLDjBpBJdIPX/CkBlCamDC3BY,lqDyxCQIiDhBGbqBEYNhBP7Cc1CrBPY5BFkBWSkCWD,z+Cs1CYHPhB/BFPSYW,vjDi8C+CHsBZ1EDrBe,l6Dy/CN5B9CAsBaxEFqCIjBauCXpBY,rhEkjDyF1BnHOdmB,9yDulDyIrC3EtBzBQWThEK7BYyDO5EDjCiBkDC3CE4CqB,91DkgDoGZ1CFkDfuIQuDnBnDT/BSnBR9IG/BkC5EQ,p4DmiDyBTzCN3BmB,jqE0hDLbpDO,vwE2gDlCrBbUxCnB5DM4EuB,tnEi/CqDFNhBnIfpCMgEWlIAiDSxCD2CiBsHpBK0B,v0D28CwDNtBdhBRvCAaLVTvBARgBUuB,75Di3C4ChB3BRzDSkBaUFHO,lvE46CmCQsBdiCc4C3BT8BmCC0ChCFXoElBIPnDHOTmBMONtBR5CE/BWhBTxCN1EJXcxDKdY+GKvHObQ2DS1EKiD0B6CM,31E08C6CG0CfxGxClDRvDkBuB+CgEI,3iDqmCJPDMNPDMTLWaFPMQ,r1CqrCEMOF,jxC2sCZMaA,rjDo3CXNhBI,pgDu2CPKaA,liE69ChBEgBK,rlCugCZJKNpB7BYUcFbRkBFFRiBSCJiBDVlBqBKhBbIPgBSNZOKGJRjBXDAUZLOWPQNT1BXoBgBhBJXCMMlBLlDEFMoBWhBCSCMUQFJQQEe8BoBW,r/D41CTESE,2T21C9BPkCsB,vlBuoDmFN7HL2IGoETpKbgHP2DOnCzBqEiBoKJ9K7BhC9C6CAuBhBrFJ8DnBAXvDF2DX5DLoChBrCL/DYcPvDPoEK0CVLhB/CmBxCPqCINX+DZSxBnBMlBRzEwByBTlEfiDAhBTqCOiENpF3B1Fb3BQ9CxC9DjBRgBnBhBrBDWJTLrBAkBZZNhBEoBHCRjBdhBGWLLJrBDgBHCdVHTxBjBEgBXjBDCJVEIORLhBIaSbJbGIYpBR3BDSKbAlBYSUfFdSUYZLvBwB0BI7BAoBUcLFKjBUKRxBZbuB6BS7BPjBY2CiB/CfIUoBK1BEFQ0BOsCJPK5BC5BNYakCFKM5CFgBQiCAa0BvCC7CYkCEqCRtDwCNlBjCEiB0B3EyDhGapGLIW7DQiGU7DFrEe4ImBgCmBxDMmI8B6EXrDa8FOoBdWaqERVW0GbhBmBoFAhGM,hhHvpDudjBpWgDwSfyHmBzE0BmL6B1MsD0PP/EuB8RiC+ZgBUtB0DgBHpB8MJnCmC8ECpFkB8RAoIvB4Qe0BwH0M6ElKnF0F9IxL3C5IAuFrB/KH2ElBvHe8KzD+PfkBpCsvBqE7P8BsW4DiK0FkMfgRiC6QnB2I+C6G9BuSsFkD5B4QV7C/GwHqEgOuD2WyBwIrByEsBmBjCoY2B8MhBKnB4TjCgD/BqKP/L/E2HnE5GG9DrCuD1C8WnC";
const TOWNS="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";
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const unpack=s=>{const out=[];let v=0,k=0;for(const c of s){const d=B64.indexOf(c);v|=(d&31)<<k;if(d&32)k+=5;else{out.push(v&1?-(v>>1):v>>1);v=k=0}}return out};
// Red is land, green is town light. The shaders roughen the coast and light the rest.
const earthCanvas=W=>{
  const c=document.createElement('canvas');c.width=W;c.height=W/2;const x=c.getContext('2d'),X=l=>(l+180)/360*W,Y=l=>(90-l)/180*W/2;
  x.fillStyle='#000';x.fillRect(0,0,W,W/2);x.globalCompositeOperation='lighter';x.fillStyle='#f00';x.beginPath();
  for(const r of LAND.split(',')){const n=unpack(r);let a=0,b=0;for(let i=0;i<n.length;i+=2){a+=n[i];b+=n[i+1];x[i?'lineTo':'moveTo'](X(a/20),Y(b/20))}x.closePath()}
  x.fill('evenodd');
  let lon=0;for(let i=0;i<TOWNS.length;){
    const take=()=>{let v=0,k=0,d;do{d=B64.indexOf(TOWNS[i++]);v|=(d&31)<<k;k+=5}while(d&32);return v&1?-(v>>1):v>>1};
    lon+=take();const lat=take()/10,p=B64.indexOf(TOWNS[i++])/63,r=(1.1+p*p*11)*W/4096,cx=X(lon/10),cy=Y(lat),sx=1/Math.cos(lat*D2R);
    x.save();x.translate(cx,cy);x.scale(sx,1);const g=x.createRadialGradient(0,0,0,0,0,r*2.4);
    g.addColorStop(0,`rgba(0,255,0,${.45+.55*p})`);g.addColorStop(.3,`rgba(0,255,0,${.16+.3*p})`);g.addColorStop(1,'rgba(0,255,0,0)');x.fillStyle=g;x.fillRect(-r*3,-r*3,r*6,r*6);x.restore()}
  return c};

// Tiling noise: two soft clouds of values, one puffy, one fine. Made once.
let noiseData=null;
const noise=()=>{if(noiseData)return noiseData;const N=256,o=new Uint8Array(N*N*4),r=rnd(5);
  const layer=(ch,first,oct,puff)=>{const acc=new Float32Array(N*N);let amp=1,sum=0;
    for(let k=0,p=first;k<oct;k++,p*=2,amp*=.55){const g=new Float32Array(p*p);for(let i=0;i<g.length;i++)g[i]=r();sum+=amp;
      for(let y=0;y<N;y++){const fy=y*p/N,iy=fy|0;let ty=fy-iy;ty=ty*ty*(3-2*ty);const a=iy*p,b=(iy+1)%p*p;
        for(let x=0;x<N;x++){const fx=x*p/N,ix=fx|0;let tx=fx-ix;tx=tx*tx*(3-2*tx);const jx=(ix+1)%p;
          let v=(g[a+ix]*(1-tx)+g[a+jx]*tx)*(1-ty)+(g[b+ix]*(1-tx)+g[b+jx]*tx)*ty;if(puff)v=1-Math.abs(2*v-1);acc[y*N+x]+=v*amp}}}
    let lo=9,hi=-9;for(const v of acc){if(v<lo)lo=v;if(v>hi)hi=v}for(let i=0;i<N*N;i++)o[i*4+ch]=(acc[i]-lo)/(hi-lo)*255};
  layer(0,5,6);layer(1,6,6);layer(2,7,5,true);layer(3,48,3);return noiseData=o};

// Smoke puffs. Each is a small block of billowing density; light is walked through it from all six sides, so one flat
// picture can later be lit from anywhere: low sun on one side, engine fire underneath.
let puffData=null;
const puffs=()=>{if(puffData)return puffData;
  const n=84,S=n*2,A=new Uint8Array(S*S*4),B=new Uint8Array(S*S*4),G=32,r=rnd(11),g=new Float32Array(G*G*G);for(let i=0;i<g.length;i++)g[i]=r();
  const at=(x,y,z)=>{const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let a=x-ix,b=y-iy,c=z-iz;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
    const X=ix&31,X1=ix+1&31,Y=(iy&31)<<5,Y1=(iy+1&31)<<5,Z=(iz&31)<<10,Z1=(iz+1&31)<<10;
    const p=(g[X+Y+Z]*(1-a)+g[X1+Y+Z]*a)*(1-b)+(g[X+Y1+Z]*(1-a)+g[X1+Y1+Z]*a)*b,q=(g[X+Y+Z1]*(1-a)+g[X1+Y+Z1]*a)*(1-b)+(g[X+Y1+Z1]*(1-a)+g[X1+Y1+Z1]*a)*b;return p*(1-c)+q*c};
  const d=new Float32Array(n*n*n),L=[0,1,2,3,4,5].map(()=>new Float32Array(n*n*n)),soft=s=>.62*Math.exp(-s)+.38*Math.exp(-s*.22);
  for(let tile=0;tile<4;tile++){const ox=tile*7.3+1,h=n/2;
    for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=(x-h+.5)/h,v=(y-h+.5)/h,w=(z-h+.5)/h,rr=Math.sqrt(u*u+v*v+w*w);let e=0;
      if(rr<1){const f=k=>1-Math.abs(2*at(u*k+ox,v*k+ox*2,w*k+ox*3)-1);
        const q=.60*f(1.7)+.27*f(3.9);e=.98-rr*1.35+(q-.52)*.95;if(e>-.12)e+=(f(8.5)-.5)*.17;e=e>0?Math.min(1,e*3.4):0;if(rr>.86)e*=(1-rr)/.14}
      d[x+n*(y+n*z)]=e}
    const K=9.5/n,run=(o,st0,st1,st2,back)=>{for(let a=0;a<n;a++)for(let b=0;b<n;b++){let s=0;for(let i=0;i<n;i++){const j=a*st1+b*st2+(back?n-1-i:i)*st0;o[j]=soft(s);s+=d[j]*K}}};
    run(L[0],1,n,n*n,true);run(L[1],1,n,n*n,false);run(L[2],n,1,n*n,true);run(L[3],n,1,n*n,false);run(L[4],n*n,1,n,true);run(L[5],n*n,1,n,false);
    const tx=(tile&1)*n,ty=(tile>>1)*n;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){let t=1;const c=[0,0,0,0,0,0];
      for(let z=n-1;z>=0;z--){const j=x+n*(y+n*z),e=d[j];if(!e)continue;const a=1-Math.exp(-e*K*1.25);for(let k=0;k<6;k++)c[k]+=t*a*L[k][j];t*=1-a}
      const al=1-t,j=(tx+x+(ty+y)*S)*4;if(al>.002){for(let k=0;k<3;k++)A[j+k]=c[k]/al*255;for(let k=0;k<3;k++)B[j+k]=c[k+3]/al*255}else for(let k=0;k<3;k++)A[j+k]=B[j+k]=150;A[j+3]=al*255;B[j+3]=255}}
  return puffData={S,A,B}};

// The Moon we see from here: its real seas in their real places, then craters.
let moonData=null;
const moon=()=>{if(moonData)return moonData;const W=1024,H=512,alb=new Float32Array(W*H).fill(.74),hgt=new Float32Array(W*H),r=rnd(77),n=noise();
  const seas=[[33,-16,19,15],[28,18,11,9],[8,31,13,10],[17,59,8,6],[-8,51,8,8],[-15,35,6,6],[14,3,6,4],[20,-55,17,22],[-4,-45,18,20],[-10,-23,14,9],[-21,-16,10,9],[-24,-39,7,7],[57,0,34,4]];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const lat=90-(y+.5)/H*180,lon=(x+.5)/W*360-180,i=y*W+x;
    const w=n[((y*2&255)*256+(x*2&255))*4]/255-.5,w2=n[((y*5&255)*256+(x*5&255))*4+1]/255-.5;let m=0;
    for(const [a,b,sx,sy] of seas){const dx=(lon-b)*Math.cos(lat*D2R)/sx,dy=(lat-a)/sy,q=Math.sqrt(dx*dx+dy*dy)+w*.9+w2*.3;m=Math.max(m,ss(1.18,.72,q))}
    alb[i]=lerp(.78+w2*.16,.34+w2*.1,m);hgt[i]=w2*.5-m*.35}
  const hit=(lat,lon,rad,ray)=>{const cl=Math.cos(lat*D2R),rx=Math.min(W/2,rad*(ray?9:1.5)/cl/360*W),ry=rad*(ray?9:1.5)/180*H,cx=(lon+180)/360*W,cy=(90-lat)/180*H,ph=r()*9;
    for(let y=Math.max(0,cy-ry|0);y<Math.min(H,cy+ry);y++)for(let x=cx-rx|0;x<cx+rx;x++){const dx=(x-cx)/W*360*cl/rad,dy=(y-cy)/H*180/rad,q=Math.hypot(dx,dy),i=y*W+(x+W)%W;
      if(q<1.5){hgt[i]+=(q<1?-.9*(1-q*q)+.45*q**6:.45*ss(1.5,1,q))*Math.min(1,rad*.35);alb[i]+=q<1?.03:.05*ss(1.5,1,q)}
      if(ray&&q<9){const a=Math.atan2(dy,dx),s=Math.max(0,Math.sin(a*7+ph)*.5+Math.sin(a*13+ph*2)*.4+Math.sin(a*23)*.3);alb[i]+=.42*ray*(ss(2.6,.8,q)*.7+s*ss(9,1.2,q)*.7)}}};
  for(let i=0;i<900;i++){const rad=.7+r()**7*7;hit(Math.asin(r()*2-1)/D2R,r()*360-180,rad,0)}
  hit(-43,-11,1.7,1);hit(10,-20,1.8,.75);hit(8,-38,1.1,.55);hit(24,-47,1,.6);hit(-9,61,1.8,.35);hit(51,-9,1.9,0);hit(-58,-14,4,0);
  const o=new Uint8Array(W*H*4);for(let i=0;i<W*H;i++){o[i*4]=clamp(alb[i],0,1)*255;o[i*4+1]=clamp(hgt[i]*.35+.5,0,1)*255;o[i*4+3]=255}return moonData={W,H,o}};

// How much sunlight survives the air on the way in, for every height and sun angle. Used by the shader and for the lights.
const AIR={R:[5.8e-3,13.5e-3,33.1e-3],O:[.65e-3,1.88e-3,.085e-3],M:4.4e-3};
const through=(h,mu,steps=40)=>{const r=RE+h,b=r*mu,c=r*r-(RE+110)**2,L=-b+Math.sqrt(Math.max(0,b*b-c)),dt=L/steps;let R=0,M=0,O=0;
  for(let i=0;i<steps;i++){const t=(i+.5)*dt,a=Math.max(0,Math.sqrt(r*r+t*t+2*b*t)-RE);R+=Math.exp(-a/8)*dt;M+=Math.exp(-a/1.2)*dt;O+=Math.max(0,1-Math.abs(a-25)/15)*dt}
  return AIR.R.map((k,i)=>Math.exp(-(k*R+AIR.M*1.1*M+AIR.O[i]*O)))};
const dip=h=>-Math.sqrt(Math.max(0,1-(RE/(RE+h))**2));   // cosine of the horizon, seen from height h
let airData=null;
const air=()=>{if(airData)return airData;const W=96,H=48,o=new Float32Array(W*H*4);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){const h=100*(j/(H-1))**2,m=dip(h),u=i/(W-1),t=through(h,m+(1-m)*u*u+1e-5);o.set([...t,1],(j*W+i)*4)}return airData={W,H,o}};

// The blurred-reflection maker in three.js keeps one shared box for good, and that box keeps every renderer that drew it.
// Catch what it draws and let go of it, or each visit leaves about 10 MB behind.
const reflections=(r,scene,...a)=>{const draw=r.render,seen=[];r.render=(s,c)=>{if(s.isMesh)seen.push(s);draw(s,c)};
  const g=new THREE.PMREMGenerator(r),t=g.fromScene(scene,...a);g.dispose();r.render=draw;for(const m of seen){m.material.dispose();m.geometry.dispose()}return t};

// ---- Shaders ----------------------------------------------------------------------------------------------------
const QUAD='varying vec2 uv_;void main(){uv_=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const HASH=`
float h13(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
  return mix(mix(mix(h13(i),h13(i+e.yxx),f.x),mix(h13(i+e.xyx),h13(i+e.yyx),f.x),f.y),mix(mix(h13(i+e.xxy),h13(i+e.yxy),f.x),mix(h13(i+e.xyy),h13(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<8;i++){if(i>=n)break;s+=a*vn(p);p=p*2.03+7.13;a*=.52;}return s;}
float sq(float x){return x*x;}
float sm(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
`;
// The whole Earth painted once as two maps. 0: ground colour and land. 1: cloud field, town lights, shallow water.
const BAKE=HASH+`varying vec2 uv_;uniform sampler2D src;uniform float part,srcW;
vec3 sph(float lat,float lon){lat*=.01745329;lon*=.01745329;return vec3(cos(lat)*cos(lon),sin(lat),cos(lat)*sin(lon));}
float blob(float lat,float lon,float a,float b,float sa,float sb){float d=lon-b;d-=360.*floor(d/360.+.5);vec2 q=vec2((lat-a)/sa,d*cos(lat*.01745)/sb);return exp(-dot(q,q));}
vec3 swirl(vec3 p,float lat,float lon,float rad,float turn){vec3 c=sph(lat,lon);float d=acos(clamp(dot(p,c),-1.,1.))/rad;if(d>4.)return p;float a=turn*exp(-d*d*.8);
  return p*cos(a)+cross(c,p)*sin(a)+c*dot(c,p)*(1.-cos(a));}
void main(){
  float lat=90.-uv_.y*180.;lat=-lat;float lon=uv_.x*360.-180.;vec3 p=sph(lat,lon);
  vec3 wob=vec3(fbm(p*42.,5),fbm(p*42.+31.,5),0.)-.5;
  vec2 q=uv_+wob.xy*vec2(.0021/max(.2,cos(lat*.01745)),.0032);q.y=1.-q.y;
  float land=sm(.36,.62,texture2D(src,q).r),near=0.;
  for(int i=1;i<5;i++)near+=texture2D(src,vec2(uv_.x,1.-uv_.y),float(i)*1.25).r*.25;
  if(part<.5){
    float n=fbm(p*9.,6),n2=fbm(p*38.+5.,5),n3=fbm(p*130.+9.,3);
    float dry=blob(lat,lon,21.,8.,9.,30.)*1.5+blob(lat,lon,24.,46.,9.,12.)*1.4+blob(lat,lon,38.,62.,8.,16.)+blob(lat,lon,42.,98.,7.,18.)+blob(lat,lon,35.,-112.,8.,9.)*1.15+blob(lat,lon,27.,-105.,6.,6.)+blob(lat,lon,-23.,-69.,10.,4.)+blob(lat,lon,-45.,-69.,8.,5.)+blob(lat,lon,-23.,19.,8.,8.)+blob(lat,lon,-25.,131.,9.,17.)*1.3+blob(lat,lon,7.,46.,7.,6.)*.8;
    dry=sm(.3,1.,dry+(n-.5)*1.1);
    float wet=sm(26.,6.,abs(lat)+(n-.5)*16.);
    vec3 c=mix(vec3(.070,.078,.034),vec3(.026,.056,.018),wet);c=mix(c,vec3(.115,.100,.048),sm(.45,.7,n2)*.65);
    c=mix(c,mix(vec3(.36,.235,.125),vec3(.27,.145,.075),n2),dry);
    float hills=1.-abs(2.*fbm(p*24.,6)-1.),high=blob(lat,lon,42.,-112.,15.,9.)+blob(lat,lon,-20.,-68.,30.,4.)+blob(lat,lon,33.,85.,8.,18.)+blob(lat,lon,46.,10.,3.,8.)+.15;
    c*=.72+.5*n3+.25*hills;
    float snow=max(sm(50.,60.,lat+(n-.5)*26.+high*7.*hills),sm(-61.,-65.,lat));snow=max(snow,sm(1.0,1.35,high*hills*1.7+(n2-.5)*.4)*sm(18.,34.,abs(lat)));
    snow=max(snow,sm(.7,1.05,blob(lat,lon,72.,-41.,11.,13.)*2.));
    c=mix(c,vec3(.72,.76,.80)*(.8+.3*n3),snow);
    float shelf=near*(1.-land),bank=blob(lat,lon,24.4,-77.6,2.6,2.2)+blob(lat,lon,26.6,-78.6,.8,1.9)+blob(lat,lon,24.6,-81.6,.6,1.8)+blob(lat,lon,22.2,-79.6,.7,2.6)*.6;
    vec3 sea=mix(vec3(.0035,.014,.040),vec3(.006,.030,.060),fbm(p*5.+2.,4));sea=mix(sea,vec3(.010,.075,.092),sm(.12,.6,shelf)*.8);
    sea=mix(sea,vec3(.035,.24,.25),sm(.35,.8,bank*(.55+.9*n2)));
    gl_FragColor=vec4(sqrt(mix(sea,c,land)),land);
  }else{
    vec3 w=p;w=swirl(w,44.,-52.,.15,3.6);w=swirl(w,38.,-94.,.11,-0.)+0.;w=swirl(w,52.,-24.,.17,4.2);w=swirl(w,47.,-128.,.16,3.8);w=swirl(w,-46.,-38.,.17,-4.);w=swirl(w,-50.,-84.,.17,-3.6);w=swirl(w,-48.,30.,.18,-4.);w=swirl(w,42.,160.,.17,3.8);w=swirl(w,16.,-48.,.045,3.2);
    vec3 st=w*vec3(1.,1.75,1.);
    vec3 warp=vec3(fbm(st*2.6,5),fbm(st*2.6+17.,5),fbm(st*2.6+41.,5))-.5;
    float a=fbm(st*3.4+warp*2.3,7),b=fbm(st*8.5+warp*3.2+9.,7),c2=1.-abs(2.*fbm(w*vec3(15.,24.,15.)+warp*4.,6)-1.);
    float band=.115*exp(-sq((lat-5.)/7.))+.10*exp(-sq((lat-48.)/12.))+.13*exp(-sq((lat+50.)/13.))-.085*exp(-sq((lat-24.)/9.))-.05*exp(-sq((lat+22.)/9.));
    float eye=blob(lat,lon,28.,-81.,5.5,6.);   // Florida is having a clear morning
    float cl=a*.60+b*.30+c2*.14+band-.075*eye;
    float puffy=sm(.50,.72,fbm(p*vec3(70.),4)+.10*b)*sm(34.,16.,abs(lat-10.))*.09;
    cl+=puffy;
    float li=texture2D(src,vec2(uv_.x,1.-uv_.y)).g,far=texture2D(src,vec2(uv_.x,1.-uv_.y),3.).g+texture2D(src,vec2(uv_.x,1.-uv_.y),4.6).g;
    float grain=fbm(p*330.,3);li=li*(.35+1.3*grain)+far*pow(grain,5.)*9.*land;
    gl_FragColor=vec4(clamp((cl-.36)/.42,0.,1.),clamp(li,0.,1.),0.,1.);
  }
}`;
// Everything beyond the pad, in kilometres measured from the pad: air, sea, land, clouds, night towns, stars, Sun, Moon, line.
const SKY=HASH+`varying vec2 uv_;
uniform vec4 lens;uniform mat3 look;uniform vec3 eye,sun;uniform mat3 geo;
uniform sampler2D ground,sky2,noi,airT,moonT,mirror;
uniform float alt,pix,wide,time,line,lineGlow,mapW,starGain,fire,mirrorOn,near,reach,moonGain;uniform vec4 pole;
const float R=6371.;const vec3 BR=vec3(5.8e-3,13.5e-3,33.1e-3),BO=vec3(.65e-3,1.88e-3,.085e-3);const float BM=4.4e-3;
// Where a ray meets the shell at height a. The long way round keeps the figures small, so a wave at your feet stays put.
bool shell(vec3 o,vec3 d,float a,out float t0,out float t1){float b=dot(o,d)+R*d.y,c=dot(o,o)+2.*R*o.y-a*(2.*R+a),q=b*b-c;
  if(reach>.5){vec3 m=vec3(o.x,o.y+R,o.z),k=cross(m,d);q=(R+a)*(R+a)-dot(k,k);}
  if(q<0.)return false;q=sqrt(q);if(b<0.){t1=-b+q;t0=c/t1;}else{t0=-b-q;t1=c/t0;}return t1>0.;}
float high(vec3 p){return (dot(p,p)+2.*R*p.y)/(length(vec3(p.x,p.y+R,p.z))+R);}
vec3 sunAt(float h,float mu){h=max(h,0.);float k=R/(R+h),m=-sqrt(max(0.,1.-k*k)),s=(mu-m)/(1.-m);
  return texture2D(airT,vec2(sqrt(max(0.,s))*(95./96.)+.5/96.,sqrt(min(1.,h/100.))*(47./48.)+.5/48.)).rgb*sm(-.0035,.0045,mu-m);}
// Sunlight scattered by the air between two points on a ray, and what is left of the light from behind it.
vec3 haze(vec3 o,vec3 d,float t0,float t1,float n,float jit,out vec3 keep){
  vec3 sum=vec3(0);keep=vec3(1);float c=dot(d,sun),pr=.0596831*(1.+c*c),g=.76,pm=.1193662*((1.-g*g)*(1.+c*c))/((2.+g*g)*pow(1.+g*g-2.*g*c,1.5)),span=t1-t0,p0=0.;
  float skew=near*1.6+1.;
  for(float i=0.;i<18.;i++){if(i>=n)break;float e=pow((i+1.)/n,skew),dt=(e-p0)*span,t=t0+span*mix(p0,e,jit);p0=e;
    vec3 p=o+d*t;float h=high(p)/wide,r=exp(-max(0.,h)/8.),m=exp(-max(0.,h)/1.2),z=max(0.,1.-abs(h-25.)/15.);
    vec3 up=normalize(vec3(p.x,p.y+R,p.z));float mu=dot(up,sun);
    vec3 s=sunAt(h,mu),ext=(BR*r+BM*1.1*m+BO*z)/wide,tr=exp(-ext*dt);
    vec3 many=sunAt(h+9.,mu+.10)*vec3(.010,.030,.046)*(.35+sm(-.12,.3,mu));   // light that has bounced around more than once
    vec3 src=(s*(BR*r*pr+BM*.55*m*pm)+many*(BR*r+BM*m))/wide;
    sum+=keep*src*(1.-tr)/max(ext,1e-7);keep*=tr;}
  return sum*21.;}
float n0(vec2 k,float size,float fp){return texture2DLodEXT(noi,k/size,log2(max(1e-6,fp*256./size))).r;}
vec4 nz(vec2 k,float size,float fp){return texture2DLodEXT(noi,k/size,log2(max(1e-6,fp*256./size)));}
// Flat map around the pad in kilometres, for detail finer than the globe map.
vec2 flat_(vec3 p){float l=length(p.xz);return l<1e-4?p.xz:p.xz*(atan(l,p.y+R)*R/l);}
vec2 globe(vec3 p){vec3 g=geo*normalize(vec3(p.x,p.y+R,p.z));return vec2(atan(g.z,g.x)/6.2831853+.5,asin(clamp(g.y,-1.,1.))/3.14159265+.5);}
float cloudField(vec3 p,vec2 k,float fp){
  float lod=log2(max(1.,fp*mapW/40000.)),c=texture2DLodEXT(sky2,globe(p),lod).r;
  k+=vec2(time*.004,0.);
  c+=(nz(k,760.,fp).g-.5)*.20+(nz(k+31.,170.,fp).r-.5)*.20+(nz(k+7.,46.,fp).b-.5)*.15+(nz(k-3.,11.,fp).b-.5)*.075;
  if(fp<.2)c+=(nz(k,2.6,fp).b-.5)*.045;
  return c;}
float cover(float c){return sm(.53,.86,c);}
vec4 landHere(vec2 k,float fp,out float wet){   // the cape itself: beach, lagoons, scrub
  float a=nz(k+3.,3.4,fp).r-.5,b=nz(k,.62,fp).g-.5,far=nz(k,34.,fp).r-.5;
  float shore=k.x+k.y*.42-1.25-far*3.5-a*.35+b*.05,ocean=sm(-.012,.012,shore);
  float r=length(k),lag=a*1.6+b*.35+far*1.2+.10;lag+=.75*exp(-pow(length((k-vec2(-.36,-.30))/vec2(.30,.26)),2.))+.35*sm(-3.,-9.,k.x);
  lag-=2.2*sm(.24,.11,r)+sm(-.5,.05,shore)*1.1;lag=sm(.10,.135,lag);
  wet=max(ocean,lag);float sand=sm(-.10,-.02,shore)*(1.-ocean);
  vec3 c=mix(vec3(.050,.056,.022),vec3(.105,.088,.040),sm(-.22,.25,a+b*.8));c*=.7+.9*nz(k,.11,fp).b;
  c=mix(c,vec3(.42,.34,.24),sand);
  float road=sm(.013,.009,abs(k.y+.02-.012*sin(k.x*3.)))*step(k.x,0.)*step(-6.,k.x);c=mix(c,vec3(.24,.22,.19),road);wet*=1.-road;
  return vec4(c,1.);}
vec3 starField(vec3 d){vec3 c=vec3(0);
  for(int k=0;k<3;k++){float n=k==0?8.:k==1?19.:40.;vec3 q=d*n,i=floor(q),r=h33(i+float(k)*91.7);
    vec3 s=normalize(i+.2+.6*r);float m=length(s-d)/(pix*(k==0?1.25:1.));if(m>3.5)continue;
    float g=fract(r.x*91.3+r.y*47.1);g*=g;float b=k==0?2.6*g*g*step(.45,r.z):k==1?1.1*g*g*g*step(.35,r.y):.5*g*g*step(.55,r.y);
    c+=b*exp(-m*m*1.4)*mix(vec3(1.,.74,.5),vec3(.66,.80,1.),sm(.15,.8,fract(r.z*57.7)));}
  vec3 pole=normalize(vec3(.60,.75,.27));float h=dot(d,pole),al=.5-.5*dot(d,normalize(cross(pole,vec3(.2,1.,.1))));
  float g=exp(-h*h/(.014+.05*al*al))*(.2+.8*al*al),cl=fbm(d*5.,5),ln=sm(.44,.62,fbm(d*9.+4.,5))*exp(-h*h/.008);
  return c+g*(.03+2.6*cl*cl*cl)*(1.-.85*ln)*mix(vec3(.50,.66,1.),vec3(.86,.88,.96),al)*.022;}
vec3 seaLight(vec3 d,vec3 n,vec3 up,vec3 light,float rough){vec3 v=normalize(sun-d);float c=max(1e-3,dot(v,n)),t=(1.-c*c)/(c*c),f=.02+.98*pow(1.-max(0.,dot(v,sun)),5.);
  float cap=2.6,s=mix(1.,.006,sm(.15,5.,alt))*(exp(-t/(rough*rough))/(3.1416*rough*rough*c*c*c*c)*f/(4.*max(.06,dot(n,-d))));
  return light*s/(1.+s/cap)*sm(-.02,.03,dot(up,sun));}
void main(){
  vec2 q=(uv_*2.-1.+lens.zw)*lens.xy;vec3 d=normalize(look*vec3(q,-1.));vec3 col=vec3(0),keep=vec3(1);float t0,t1,tg=1e9;
  float jit=.3+.4*h13(vec3(gl_FragCoord.xy,time*61.));
  bool hit=shell(eye,d,0.,t0,t1)&&(t0>0.);if(hit)tg=t0;
  float a0=0.,a1=-1.;bool in_=shell(eye,d,100.*wide,t0,t1);if(in_){a0=max(0.,t0);a1=min(t1,tg);}
  float up=alt;vec4 cloud=vec4(0);float tc=0.;
  // Clouds as a rough landscape near the pad, as a painted shell from far away.
  float farMix=sm(70.,130.,alt);
  if(farMix<1.){
    float hi=5.6,lo=1.3,b0,b1,e0,e1;bool H=shell(eye,d,hi,b0,b1),L=shell(eye,d,lo,e0,e1);float s0=0.,s1=-1.;
    if(alt>hi){if(H&&b0>0.){s0=b0;s1=(L&&e0>0.)?e0:b1;}}
    else if(alt>lo){s0=0.;s1=(L&&e0>0.)?e0:b1;}
    else{s0=e1;s1=min(b1,1e6);if(hit||alt<.5)s1=-1.;}
    s1=min(s1,min(tg,s0+260.));
    if(s1>s0&&s0<1500.){float st=(s1-s0)/16.,T=1.;vec3 acc=vec3(0);
      for(float i=0.;i<16.;i++){float t=s0+st*(i+jit);vec3 p=eye+d*t;float h=high(p),fp=t*pix*1.5+st*.05;vec2 k=flat_(p);
        float c=cloudField(p,k,fp),y=(h-lo)/(hi-lo),shape=sm(0.,.10,y)*(c-.555-.36*y);
        shape*=sm(.05,1.4,t);                       // never a wall right at the lens
        if(shape>0.){float den=min(1.,shape*11.),a=1.-exp(-den*st*2.6*mix(1.,.45,y));vec3 un=normalize(vec3(p.x,p.y+R,p.z));float mu=dot(un,sun);
          float c2=cloudField(p+sun*.9,k+sun.xz*2.2,fp),lit=exp(-max(0.,(c2-.555-.30*y))*7.)*(.35+.65*sm(-.1,.8,y));
          vec3 sl=sunAt(h+1.5,mu+.012);vec3 v=sl*21.*.30*lit*(1.+.9*pow(max(0.,dot(d,sun)),6.))+vec3(.17,.26,.42)*(.30+.7*y)*sm(-.10,.10,mu)*.75;
          acc+=T*a*v;tc+=T*a*t;T*=1.-a;if(T<.02)break;}}
      cloud=vec4(acc,1.-T);if(cloud.a>0.)tc/=cloud.a;cloud*=1.-farMix;}
    // Seen from the ground they are two flat sheets, broken puffs under high wisps, lit pink from below by the low sun
    float under=1.-sm(.5,1.25,alt);
    if(!hit&&alt<9.&&d.y>.004){vec4 low=vec4(0);
      for(int i=0;i<2;i++){float alt=i==0?8.5:2.6;if(i==1&&under<=0.)break;shell(eye,d,alt,e0,e1);vec3 p=eye+d*e1;vec2 k=flat_(p);float fp=e1*pix*1.4/max(.12,d.y),mu=dot(normalize(vec3(p.x,p.y+R,p.z)),sun),a,g;
        if(i==0){vec2 w=mat2(.83,.56,-.56,.83)*k,b=vec2(w.x,w.y*3.6)+(nz(k,110.,fp).rg-.5)*16.;float n=nz(b,88.,fp).r*.6+nz(b+9.,27.,fp).g*.3+nz(b,8.,fp).b*.16;a=sm(.56,.98,n)*.42*sm(.02,.12,d.y)*(1.-sm(5.,8.4,alt));g=.8+n*.5;}
        else{float c=cloudField(p,k*1.6+5.,fp),c2=cloudField(p,(k+sun.xz*1.1)*1.6+5.,fp);a=sm(.545,.76,c)*.9*sm(.004,.05,d.y)*under;g=clamp(.75+(c-c2)*5.,.25,1.7);}
        vec3 v=sunAt(alt,mu+.035)*21.*(.13+.35*pow(max(0.,dot(d,sun)),5.))*g+vec3(.17,.25,.42)*.55;
        low=vec4(mix(low.rgb,v,a),1.-(1.-low.a)*(1.-a));if(i==0)low.rgb=v*a;
      }
      if(low.a>.002){float t=8./max(.05,d.y);tc=mix(t,tc,cloud.a);cloud=vec4(cloud.rgb+(1.-cloud.a)*low.rgb,1.-(1.-cloud.a)*(1.-low.a));}}
  }
  if(hit){
    vec3 p=eye+d*tg,n=normalize(vec3(p.x,p.y+R,p.z));float mu=dot(n,sun),cosv=max(.04,-dot(n,d)),fp=tg*pix/pow(cosv,.6);vec2 k=flat_(p),g=globe(p);
    float lod=log2(max(1.,fp*mapW/40000.));vec4 m=texture2DLodEXT(ground,g,lod);vec3 alb=m.rgb*m.rgb;float wet=1.-m.a,here=sm(75.,22.,length(k));
    alb*=.8+.4*nz(k,120.,fp).b+.25*(nz(k,19.,fp).g-.5);
    if(here>0.){float w;vec4 l=landHere(k,fp,w);alb=mix(alb,l.rgb,here*(1.-w));alb=mix(alb,vec3(.004,.016,.036),here*w);wet=mix(wet,w,here);}
    vec3 S=sunAt(0.,mu)*21.,amb=vec3(.20,.31,.52)*(sm(-.13,.02,mu)*.10+sm(-.02,.45,mu)*.62);
    // The rocket and tower throw their long dawn shadow over the marsh.
    float sh=1.;if(pole.x>0.&&length(k)<4.){vec2 s2=normalize(sun.xz);float al=-dot(k,s2),ac=dot(k,vec2(-s2.y,s2.x));sh=1.-.8*step(0.,al)*step(al,pole.x)*max(sm(pole.y+al*.004,pole.y*.6,abs(ac)),sm(.010+al*.004,.006,abs(ac-pole.z)));}
    float cs=0.;if(farMix<1.||up<4000.){float cf=cloudField(p,k+sun.xz*14.,fp*2.);cs=cover(cf)*.6*sm(.02,.2,mu);}
    vec3 g_=alb*(S*max(0.,mu+.004)*sh*(1.-cs)*.3183+amb);
    // Water: mirror of the sky, sun glitter.
    if(wet>.01){
      vec3 wn=n;float rough=.17;
      if(up<30.){vec2 k2=mat2(.8,.6,-.6,.8)*k,r1=nz(k+time*.0011,.093,fp).rg-.5,r2=nz(k2.yx-time*.0017,.0237,fp).rg-.5,r3=nz(k2+time*.004,.61,fp).rg-.5;float calm=mix(.022,.10,sm(.8,2.2,k.x+k.y*.42))*sm(6.,.2,up);
        vec2 r4=nz(k,5.3,fp).gr-.5;float w1=1.-sm(.0006,.0035,fp),w3=1.-sm(.004,.03,fp);
        vec2 rr=(r1+r2*.7)*w1+r3*.7*w3+r4*.5*sm(.001,.01,fp);wn=normalize(n+vec3(rr.x,0.,rr.y)*calm*1.3);rough=mix(.05,.14,sm(.5,3.,length(k)))+.08*sm(1.,6.,up);}
      vec3 rd=reflect(d,wn);rd.y=max(rd.y,.012);rd=normalize(rd);float fr=.02+.98*pow(1.-max(0.,-dot(wn,d)),5.);fr=min(fr,mix(.92,.55,sm(2.,60.,up)));
      vec3 rs;if(up<6.){float r0,r1_;shell(vec3(p.x,.002,p.z),rd,100.,r0,r1_);vec3 kk;rs=haze(vec3(p.x,.002,p.z),rd,0.,min(r1_,900.),7.,.5,kk);
        rs+=vec3(.9,.55,.35)*sunAt(3.,mu+.03)*cover(cloudField(p,k*.8+rd.xz*9.,.3))*2.2;}
      else rs=mix(vec3(.10,.17,.30),vec3(.26,.38,.56),sm(0.,.5,mu))*sm(-.12,.25,mu)*1.6;
      if(mirrorOn>.5){vec2 mu_=vec2(uv_.x,1.-uv_.y)+vec2((wn.x-n.x),(wn.z-n.z)*2.4)*.55;vec4 mr=texture2D(mirror,mu_);rs=rs*(1.-mr.a)+mr.rgb;}
      vec3 w=alb*(S*max(0.,mu)*.25*(1.-cs)+amb)+rs*fr+seaLight(d,wn,n,S,rough)*(1.-cs);
      g_=mix(g_,w,wet);}
    // Night: town lights, warm, with lightning-blue shallow dusk left to the air above them.
    float dark=sm(.05,-.10,mu),li=texture2DLodEXT(sky2,g,lod).g;float fine=1.;if(fp<8.){fine=.35+2.*pow(nz(k,5.,fp).a,2.)*(.5+nz(k,38.,fp).g);}
    g_+=(vec3(1.,.58,.24)*li*li*2.2+vec3(1.,.82,.55)*pow(li,4.)*1.6)*fine*dark*mix(1.,.0,here*sm(6.,3.,length(k)));
    g_+=vec3(1.,.42,.12)*fire*alb*.6/(1.+dot(k,k)*120.)*step(up,8.);
    col=g_;
    if(farMix>0.){float c=cloudField(p,k,fp),cv=cover(c);if(cv>.004){float c2=cloudField(p+sun*18.,k+sun.xz*mix(9.,46.,sm(.0,.5,mu)),fp),lit=clamp(.80+(c-c2)*3.4,.16,1.35);
        vec3 cl=sunAt(5.,mu+.05)*21.*mix(.185,.125,sm(400.,1500.,alt))*(max(0.,mu)*.92+.10*sm(-.03,.1,mu))*lit+amb*.62;cl+=vec3(1.,.62,.3)*li*.10*dark;col=mix(col,cl,cv*farMix*.96);}}
  }
  else{
    // Stars, Moon and Sun
    col=starField(d)*starGain;
    vec3 m=vec3(0.,${MOON}.,0.)-eye;float b=dot(m,d);if(b>0.){vec3 k=cross(m,d);float dd=dot(k,k),mr=${MOON_R}.;float edge=mr-sqrt(dd),w=b*pix;
      if(edge>-w){float t=b-sqrt(max(0.,mr*mr-dd));vec3 n=normalize(d*t-m);vec2 u=vec2(atan(n.x,-n.y)/6.2831853+.5,.5-asin(clamp(n.z,-1.,1.))/3.14159265);u.y=1.-u.y;
        float l=log2(max(1.,w*1024./(6.28*mr)));vec4 s=texture2DLodEXT(moonT,u,l);vec2 e=vec2(sun.x,-sun.z)*vec2(.0022,.0044);float hd=texture2DLodEXT(moonT,u+e,l).g-s.g;
        float mu=dot(n,sun),lit=max(0.,mu-hd*1.9*sm(.9,.0,mu))*sm(-.03,.03,mu);
        col=mix(col,vec3(1.,.97,.92)*s.r*s.r*(lit*2.6+.006)*moonGain,sm(-w,w,edge));}}
    float ang=length(d-sun);vec3 sc=alt<100.?sunAt(max(0.,alt),sun.y):vec3(1);
    if(!hit)col+=sc*(260.*sm(.0062,.0046,ang)+sm(100.,400.,alt)*(.55*exp(-ang*38.)+.10*exp(-ang*9.)));
  }
  if(a1>a0){vec3 kp;
    if(cloud.a>.003){vec3 kc;vec3 fr=haze(eye,d,a0,min(a1,max(a0+.01,tc)),8.,jit,kc);vec3 all_=haze(eye,d,a0,a1,near>.5?12.:14.,jit,kp);
      col=mix(col*kp+all_,cloud.rgb/cloud.a*kc+fr,cloud.a);}
    else{vec3 s=haze(eye,d,a0,a1,near>.5?14.:16.,jit,kp);col=col*kp+s;}
  }
  // The typed line, all the way home. Thinner than a pixel out here, so it is drawn at least one pixel wide.
  if(line>0.){float xz=dot(d.xz,d.xz),t=-dot(eye.xz,d.xz)/max(xz,1e-9);float y=eye.y+d.y*t;y=clamp(y,0.,line);vec3 c=vec3(0.,y,0.)-eye;t=max(0.,dot(c,d));
    if(t<tg+50.){float w=length(cross(c,d))/(t*pix+1e-6);float e=sm(1.5,.35,w)+.10*exp(-w*.35);col+=vec3(1.,.93,.80)*e*lineGlow;}}
  gl_FragColor=vec4(max(col,0.),1.);
}`;
// Engine fire: a ray walked through a glowing column. Thick air squeezes it into a bright rope with shock diamonds;
// with no air around it, it opens into a wide faint bell.
const FLAME_V='varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
const FLAME_F=HASH+`varying vec3 wp;uniform vec3 at,cam_;uniform float r0,len,rad,power,open,time,floor_;uniform sampler2D noi;
void main(){vec3 d=normalize(wp-cam_),o=cam_-at;
  // Clip the ray to the cylinder of radius rad and length len below the nozzle
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-rad*rad,q=b*b-a*c;if(q<0.)discard;q=sqrt(q);float t0=(-b-q)/a,t1=(-b+q)/a;
  float bot=max(-len,floor_-at.y),y0=(0.-o.y)/d.y,y1=(bot-o.y)/d.y;t0=max(max(t0,min(y0,y1)),0.);t1=min(t1,max(y0,y1));if(t1<=t0)discard;
  float st=(t1-t0)/30.,j=h13(vec3(gl_FragCoord.xy,time*37.));vec3 sum=vec3(0);
  for(float i=0.;i<30.;i++){vec3 p=o+d*(t0+st*(i+j));float y=-p.y/len,yy=-p.y/r0,r=length(p.xz);
    float w=r0*mix(.94+1.5*pow(y,1.25),1.05+(rad/r0-1.2)*pow(y,.62),open);
    float fl=max(0.,1.-(p.y+at.y-floor_)/(r0*2.6));w+=r0*3.5*fl*fl*(1.-open);
    float flow=time*mix(3.2,1.6,open);vec2 n2=vec2(texture2D(noi,vec2(p.x/r0*.11+.3,p.y/r0*.035+flow*.62)).b,texture2D(noi,vec2(p.z/r0*.11,p.y/r0*.033+flow*.7)).b);
    float n=(n2.x+n2.y)*.5,x=r/w+(n-.5)*(.25+1.3*min(1.,y*1.6))*(1.-open*.6);
    float body=exp(-x*x*2.6),core=exp(-pow(r/(r0*mix(.62,.9,open)),2.)*2.2)*exp(-yy*mix(.10,.42,open));
    float dia=pow(.5+.5*cos(6.2832*(yy/2.15-.5+.05*sin(time*9.))),3.)*exp(-yy*.17)*exp(-pow(r/(r0*.46),2.)*1.6)*(1.-open)*step(.6,yy);
    float fade=pow(max(0.,1.-y),mix(1.1,1.9,open))*sm(0.,.012,y);
    vec3 hot=mix(vec3(1.,.36,.075),vec3(1.,.70,.34),core),cold=mix(vec3(.30,.46,1.),vec3(1.,.80,.62),core*.9+.1*exp(-yy*.3));
    float dens=mix((body*(.35+.9*n)*1.15+core*2.6+dia*8.)*fade,(body*.10*(.5+n)*pow(r0/w,1.35)*3.4+core*2.6)*fade*1.7,open);
    sum+=mix(hot,cold,open)*dens;}
  gl_FragColor=vec4(sum*st/r0*power*2.5*mix(1.,.16,pow(abs(d.y),10.)),0.);   // looking straight up it, the whole column would add up to a blank glare
}`;
const SMOKE_V=`attribute vec4 at,look_;uniform vec3 fireAt,sun,cr,cu;varying vec2 u_;varying vec4 v;varying vec3 ls,lf;varying float gy;uniform float flat_;
void main(){float s=sin(look_.x),c=cos(look_.x);vec2 p=position.xy,q=vec2(p.x*c-p.y*s,p.x*s+p.y*c)*at.w;
  vec3 w=at.xyz+cr*q.x+cu*q.y,cz=cross(cr,cu);gy=w.y;
  // Turn the lights into the picture's own frame, because every puff is spun by a different angle
  vec3 a=vec3(dot(sun,cr),dot(sun,cu),dot(sun,cz)),f=fireAt-at.xyz;float fd=length(f);f/=fd;vec3 b=vec3(dot(f,cr),dot(f,cu),dot(f,cz));
  ls=vec3(a.x*c+a.y*s,-a.x*s+a.y*c,a.z);lf=vec3(b.x*c+b.y*s,-b.x*s+b.y*c,b.z);
  v=vec4(look_.y,look_.z,look_.w,fd);float t=floor(look_.y+.5);u_=(p*.5+.5+vec2(mod(t,2.),floor(t/2.)))*.5;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const SMOKE_F=`uniform sampler2D A,B;uniform vec3 sunCol,sky,low;uniform float fire,floor_;uniform vec3 fireCol;varying vec2 u_;varying vec4 v;varying vec3 ls,lf;varying float gy;
void main(){vec4 a=texture2D(A,u_);vec3 b=texture2D(B,u_).rgb;
  if(v.z<0.){vec2 q=fract(u_*2.)*2.-1.;float g=max(0.,exp(-dot(q,q)*4.5)-.012)*(.25+.75*a.a)*v.y;gl_FragColor=vec4((sunCol*.55+sky*2.)*g,g);return;}
 float al=a.a*v.y*smoothstep(0.,5.,gy-floor_);if(al<.004)discard;
  vec3 s2=ls*ls,f2=lf*lf;
  float s=s2.x*(ls.x>0.?a.r:a.g)+s2.y*(ls.y>0.?a.b:b.r)+s2.z*(ls.z>0.?b.b:b.g),f=f2.x*(lf.x>0.?a.r:a.g)+f2.y*(lf.y>0.?a.b:b.r)+f2.z*(lf.z>0.?b.b:b.g);
  vec3 c=sunCol*s*s*1.25*v.z+sky*(.30+.70*a.b)+low*b.r*.5+fireCol*fire*f*f*1.6/(1.+v.w*v.w*.0011);
  gl_FragColor=vec4(c*al,al);}`;
// The typed line: real characters, one per cell, read from a strip of codes and a sheet of letters.
const TAPE_V=`uniform float far_;varying vec2 u_;varying float y_;void main(){vec4 w=modelMatrix*vec4(position,1.);u_=uv;y_=position.y;gl_Position=projectionMatrix*viewMatrix*w;}`;
const TAPE_F=`varying vec2 u_;varying float y_;uniform sampler2D glyphs,codes;uniform float head,step_,n,rows,glow,dim_;uniform vec3 hb;
void main(){float k=head-(-y_)/step_;if(k>head+.02||k<0.)discard;float cell=floor(k),f=k-cell;vec4 c=texture2D(codes,vec2((mod(cell,1024.)+.5)/1024.,(floor(cell/1024.)+.5)/rows));
  float id=floor(c.a*255.+.5);vec2 g=(vec2(mod(id,16.),floor(id/16.))+vec2(clamp(f,.02,.98),clamp(u_.x,.02,.98)))/vec2(16.,8.);
  float w=fwidth(k),a=mix(texture2DGradEXT(glyphs,g,vec2(dFdx(k),dFdx(u_.x))/vec2(16.,8.),vec2(dFdy(k),dFdy(u_.x))/vec2(16.,8.)).r,.30*step(.5,id-32.),smoothstep(.45,1.4,w));
  float dim=dim_*max(smoothstep(hb.x,hb.x+hb.z,gl_FragCoord.x),smoothstep(0.,hb.z,hb.y-gl_FragCoord.y)),fresh=exp(-(head-k)*.35);gl_FragColor=vec4(mix(c.rgb,vec3(1.),fresh)*(glow+fresh*5.)*a*dim,a*dim);}`;
const DOWN=`varying vec2 uv_;uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0);float w=0.;
  for(int i=0;i<4;i++){vec2 o=vec2(i==0||i==2?-1.:1.,i<2?-1.:1.);vec3 s=min(texture2D(t,uv_+o*px).rgb,vec3(400.));if(first>.5){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-1.05)/max(l,1e-4);float k=1./(1.+l*.12);c+=s*k;w+=k;}else{c+=s;w+=1.;}}
  gl_FragColor=vec4(c/w,1.);}`;
const UPS=`varying vec2 uv_;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,uv_).rgb*4.;
  c+=2.*(texture2D(t,uv_+vec2(px.x,0.)).rgb+texture2D(t,uv_-vec2(px.x,0.)).rgb+texture2D(t,uv_+vec2(0.,px.y)).rgb+texture2D(t,uv_-vec2(0.,px.y)).rgb);
  c+=texture2D(t,uv_+px).rgb+texture2D(t,uv_-px).rgb+texture2D(t,uv_+vec2(px.x,-px.y)).rgb+texture2D(t,uv_+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/16.*k,1.);}`;
const FINISH=`varying vec2 uv_;uniform sampler2D t,b;uniform float expo,time,bloom;uniform vec2 res;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=texture2D(t,uv_).rgb+texture2D(b,uv_).rgb*bloom;vec2 q=uv_-.5;c*=1.-dot(q,q)*.38;c*=expo;
  // The ACES film curve (Stephen Hill's fit). It mixes the channels a little, so very bright orange goes pale instead of yellow.
  c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c*1.7;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);
  c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  c+=(h(gl_FragCoord.xy+fract(time)*317.)-.5)*.022;gl_FragColor=vec4(c,1.);}`;

// ---- Building helpers -------------------------------------------------------------------------------------------
// A bag collects many simple coloured shapes into one mesh.
const bag=()=>{const P=[],N=[],C=[],M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V=new THREE.Vector3(),K=new THREE.Vector3(),nm=new THREE.Matrix3(),up=new THREE.Vector3(0,1,0);
  const put=(g,color)=>{const c=T.lin(color),h=g.index?g.toNonIndexed():g;nm.getNormalMatrix(M);const p=h.attributes.position,n=h.attributes.normal;
    for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i).applyMatrix4(M);P.push(V.x,V.y,V.z);V.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();N.push(V.x,V.y,V.z);C.push(c.r,c.g,c.b)}if(h!==g)h.dispose();g.dispose()};
  const o={add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1){M.compose(V.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz)),K.set(s,s,s));put(g,color);return o},
    box(color,w,h,d,x,y,z,ry=0){return o.add(new THREE.BoxGeometry(w,h,d),color,x,y,z,0,ry)},
    // A beam from one point to another
    beam(color,a,b,w,round){const A=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(A),l=d.length();Q.setFromUnitVectors(up,d.clone().normalize());M.compose(A.addScaledVector(d,.5),Q,K.set(1,1,1));
      put(round?new THREE.CylinderGeometry(w/2,w/2,l,round):new THREE.BoxGeometry(w,l,w),color);return o},
    mesh(mat,cast=true){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
      const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=cast;return m}};
  return o};
const lathe=(pts,seg=40)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);

// One stage's painted skin: white tank panels, weld lines, frost, soot, a colour band and its session's name.
const skin=(st,i,first)=>{const W=1024,H=Math.max(256,Math.min(1024,Math.round(W*st.len/(TAU*st.r)))),c=document.createElement('canvas'),x=c.getContext('2d'),r=rnd(i*31+7),m=W/(TAU*st.r);c.width=W;c.height=H;   // m is pixels per metre
  const b=document.createElement('canvas'),y=b.getContext('2d');b.width=W;b.height=H;y.fillStyle='#808080';y.fillRect(0,0,W,H);
  x.fillStyle='#e9e9e4';x.fillRect(0,0,W,H);
  const rows=Math.max(2,Math.round(st.len/2.9));
  for(let k=0;k<rows;k++)for(let j=0;j<16;j++){x.fillStyle=`rgba(${r()<.5?'70,80,92':'255,255,250'},${r()*.075})`;x.fillRect(j*W/16,k*H/rows,W/16,H/rows)}
  x.fillStyle='rgba(60,68,78,.42)';y.fillStyle='#4a4a4a';
  for(let k=1;k<rows;k++){x.fillRect(0,k*H/rows-.8,W,1.6);y.fillRect(0,k*H/rows-1.5,W,3)}
  for(let k=0;k<rows;k++)for(let j=0;j<8;j++){const a=(j+(k&1)*.5)*W/8;x.fillRect(a,k*H/rows,1.3,H/rows);y.fillRect(a-1,k*H/rows,2.5,H/rows)}
  x.fillStyle='rgba(50,56,66,.4)';for(let k=1;k<rows;k++)for(let a=0;a<W;a+=9)x.fillRect(a,k*H/rows-4.5,1.4,1.4),x.fillRect(a,k*H/rows+3.5,1.4,1.4);
  const bandH=clamp(H*.13,1.3*m,2.6*m),bandY=H*.16;
  // Black markings a camera can read the roll from
  x.fillStyle='#15171a';if(first){x.fillRect(0,H-3.0*m,W,3.0*m);for(let j=0;j<4;j++)if(j%2)x.fillRect(j*W/4,H-3.0*m-H*.15,W/4,H*.15+2)}else{x.fillRect(0,H-1.1*m,W,1.1*m);x.fillRect(W*(i%2?.5:0),bandY-bandH*.62,W/2,bandH*.62)}
  x.fillStyle=st.color;x.fillRect(0,bandY,W,bandH);x.fillStyle='#15171a';x.fillRect(0,bandY+bandH,W,.22*m);
  // Name, reading up the side, three times round so one always faces you
  const room=H-bandY-bandH-(first?3*m+H*.15:1.1*m)-.8*m,name=T.name(st.s.k);
  for(let j=0;j<4;j++){x.save();x.translate((j+.5)*W/4,H-(first?3*m+H*.15:1.1*m)-.4*m);x.rotate(-Math.PI/2);x.textBaseline='middle';
    const big=j%2===0,txt=big?T.tok(st.s.t):name;let size=big?W*.135:W*.062;x.font=big?`850 ${size}px Anybody,"Arial Black",sans-serif`:`700 ${size}px "Instrument Sans",Arial,sans-serif`;
    const w=x.measureText(txt).width;if(w>room){size*=room/w;x.font=big?`850 ${size}px Anybody,"Arial Black",sans-serif`:`700 ${size}px "Instrument Sans",Arial,sans-serif`}
    x.fillStyle=big?st.color:'#1b1f25';x.fillText(txt,0,0);x.restore()}
  // Frost where the cold tank is, streaks of soot low down
  const n=noise(),im=x.getImageData(0,0,W,H),d=im.data;for(let q=0;q<H;q++){const v=q/H,cold=ss(.30,.42,v)*ss(.86,.74,v)*.62;for(let p=0;p<W;p++){const a=n[((q>>1&255)*256+(p>>1&255))*4]/255,f=n[((q*2&255)*256+(p*2&255))*4+3]/255,s=n[((q>>4&255)*256+(p&255))*4+1]/255;
      const k=(q*W+p)*4,fr=cold*ss(.42,.72,a*.75+f*.25),so=ss(.62,1.05,v+s*.35)*(first?.42:.16)*s;
      for(let e=0;e<3;e++)d[k+e]=(d[k+e]*(1-fr)+[238,245,252][e]*fr)*(1-so)}}x.putImageData(im,0,0);
  const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;t.wrapS=THREE.RepeatWrapping;const u=new THREE.CanvasTexture(b);u.wrapS=THREE.RepeatWrapping;return {map:t,bump:u}};

// ---- The flight plan ----------------------------------------------------------------------------------------------
// Height is always the running total. Only the pace of telling changes: each doubling of height takes about the same
// time, plus time for every day by its tokens, so the first kilometre is as watchable as the last thirty thousand.
const plan=P=>{
  const max=Math.max(...P.days.map(d=>d.t)),TT=[0],KK=[0],DD=[0],segs=[];let k=0,t=0;const n=P.days.length,spare=34/n;
  P.days.forEach((d,i)=>{
    const gap=i?d.k-P.days[i-1].k-1:0;if(gap>0){const g=Math.min(.7,.10+gap*.07);segs.push({off:true,from:P.days[i-1].k+1,n:gap,t0:t,t1:t+g,day:i});t+=g;TT.push(t);KK.push(k);DD.push(-i)}
    const L=d.t*KM,N=i?Math.max(6,Math.ceil(L/900)):900,own=.10+Math.min(1.1,spare*.10)+(n<8?7.5:n<40?3.3:2.15)*(d.t/max)**.62,t0=t,k0=k;
    for(let j=1;j<=N;j++){const f=i?j/N:(j/N)**4,k1=k0+L*f,dk=k1-k,q=.034;
      t+=2.75*Math.log((k1+q)/(k+q))+Math.sqrt(2/22)*(Math.sqrt(Math.min(k1,.25)*1e3)-Math.sqrt(Math.min(k,.25)*1e3))+own*dk/L;k=k1;TT.push(t);KK.push(k);DD.push(i)}
    segs.push({off:false,t0,t1:t,day:i,k0,k1:k})});
  const find=x=>{let a=0,b=TT.length-1;while(b-a>1){const m=a+b>>1;if(TT[m]<=x)a=m;else b=m}return a};
  return {end:t,total:k,segs,max,
    height(x){if(x<=0)return 0;if(x>=t)return k;const a=find(x);return lerp(KK[a],KK[a+1],(x-TT[a])/(TT[a+1]-TT[a]))},
    seg(x){x=clamp(x,0,t);let a=0,b=segs.length-1;while(a<b){const m=a+b>>1;if(segs[m].t1<x)a=m+1;else b=m}return segs[a]},
    when(h){if(h<=0)return 0;let a=0,b=KK.length-1;while(b-a>1){const m=a+b>>1;if(KK[m]<=h)a=m;else b=m}return KK[b]>KK[a]?lerp(TT[a],TT[b],clamp((h-KK[a])/(KK[b]-KK[a]),0,1)):TT[a]}}};
const MARKS=[{km:11,name:'Passenger jets',short:'Jets',kind:'jet'},{km:100,name:'Edge of space',short:'Space'},{km:400,name:'Space Station',short:'Space Station',kind:'iss'},
  {km:20200,name:'GPS satellites',short:'GPS',kind:'gps'},{km:35800,name:'Geostationary satellites',short:'Geostationary',kind:'geo'},{km:40075,name:'Once around the Earth',short:'Around the Earth'}];

WORLDS.push({key:'launch',label:'Launch',bg:'#070b16',fg:'#fff',on:'#0b1226',make(el,P){
const S=T.stage(el,{fov:40}),{r,scene,cam,canvas}=S;
if(!r.capabilities.isWebGL2){S.destroy();throw new Error('needs WebGL 2')}
const trash=[],keep=o=>{trash.push(o);return o};
const root=T.el('div','launch',null,el);
const F=plan(P),TOTAL=F.total,END=F.end;
const soft=/swiftshader|llvmpipe|software/i.test((()=>{const g=r.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):''})());

// ---- Stages: the biggest sessions, stacked in the order they ended ----
const big=P.sessions.slice(0,Math.min(5,P.key==='week'?4:5)).map((s,i)=>({s,color:PALETTE[i],lastDay:Math.max(...s.rows.map(x=>x.d))})).sort((a,b)=>a.lastDay-b.lastDay||a.s.t-b.s.t);
{const w=big.map(b=>5.5+Math.sqrt(b.s.t)),sum=w.reduce((a,b)=>a+b),n=big.length,free=88-9.5*n;const q=big.map(b=>Math.sqrt(b.s.t)),qs=q.reduce((a,b)=>a+b);
  let y=0;big.forEach((b,i)=>{b.i=i;b.len=9.5+free*q[i]/qs;b.y=y;y+=b.len;b.r=[5.3,5.3,4.5,4.5,3.9].slice(-Math.max(n,1))[i]??4;b.dt=null});
  // It drops off when its last day ends. Two that end on the same day go a few seconds apart.
  for(let i=n-1,next=1e9;i>=0;i--){const b=big[i],di=P.days.findIndex(d=>d.k===b.lastDay),sg=F.segs.find(s=>!s.off&&s.day===di);b.sep=i===n-1?1e9:Math.min(sg.t1,next-3.4);if(i<n-1)next=b.sep}}
const TOP=big.reduce((a,b)=>a+b.len,0),TIP=TOP+16.5,NB=big.length;

// ---- Textures ----
const tex=(data,w,h,type=THREE.UnsignedByteType)=>{const t=keep(new THREE.DataTexture(data,w,h,THREE.RGBAFormat,type));t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t};
const noiT=tex(noise(),256,256),pf=puffs(),pA=tex(pf.A,pf.S,pf.S),pB=tex(pf.B,pf.S,pf.S),mo=moon(),moonT=tex(mo.o,mo.W,mo.H);
const ar=air(),arh=new Uint16Array(ar.o.length);ar.o.forEach((v,i)=>arh[i]=THREE.DataUtils.toHalfFloat(v));
const airT=keep(new THREE.DataTexture(arh,ar.W,ar.H,THREE.RGBAFormat,THREE.HalfFloatType));airT.magFilter=airT.minFilter=THREE.LinearFilter;airT.needsUpdate=true;
const quad=keep(new THREE.PlaneGeometry(2,2)),flatCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),passes=new THREE.Scene(),screen=new THREE.Mesh(quad);screen.frustumCulled=false;passes.add(screen);
const pass=(mat,target)=>{screen.material=mat;r.setRenderTarget(target);r.render(passes,flatCam)};
const shader=(f,uniforms,o)=>keep(new THREE.ShaderMaterial({vertexShader:QUAD,fragmentShader:f,uniforms,depthTest:false,depthWrite:false,...o}));
const MAPW=soft?2048:4096;
const bakeRT=()=>{const t=keep(new THREE.WebGLRenderTarget(MAPW,MAPW/2,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false}));t.texture.wrapS=THREE.RepeatWrapping;t.texture.anisotropy=4;return t};
const landRT=bakeRT(),cloudRT=bakeRT();
// Land on the first frame and clouds on the second, so that the world opens at once
let baked=0,earth=null;
const bake=()=>{const was=T.still;T.still=false;if(!earth){const src=new THREE.CanvasTexture(earthCanvas(MAPW));src.flipY=false;src.wrapS=THREE.RepeatWrapping;earth=shader(BAKE,{src:{value:src},part:{value:0},srcW:{value:MAPW}})}
  earth.uniforms.part.value=baked;pass(earth,baked?cloudRT:landRT);if(++baked>1){earth.uniforms.src.value.dispose();earth=null}r.setRenderTarget(null);T.still=was};
const back=()=>{baked=0;earth=null};canvas.addEventListener('webglcontextrestored',back);

// ---- Sky ----
const sun=compass(SUN_AZ,SUN_EL),[la,lo]=SITE.map(x=>x*D2R);
const geo=new THREE.Matrix3().set(-Math.sin(lo),Math.cos(la)*Math.cos(lo),Math.sin(la)*Math.cos(lo),0,Math.sin(la),-Math.cos(la),Math.cos(lo),Math.cos(la)*Math.sin(lo),Math.sin(la)*Math.sin(lo));
const U={lens:{value:new THREE.Vector4()},look:{value:new THREE.Matrix3()},eye:{value:new THREE.Vector3()},sun:{value:sun},geo:{value:geo},ground:{value:landRT.texture},sky2:{value:cloudRT.texture},noi:{value:noiT},airT:{value:airT},moonT:{value:moonT},mirror:{value:null},
  alt:{value:0},pix:{value:1},wide:{value:1},time:{value:0},line:{value:0},lineGlow:{value:0},mapW:{value:MAPW},starGain:{value:1},fire:{value:0},mirrorOn:{value:0},near:{value:1},reach:{value:0},moonGain:{value:1},pole:{value:new THREE.Vector4(1.8,.0055,.02,0)}};
const skyMat=shader(SKY,U);const sky=new THREE.Mesh(quad,skyMat);sky.frustumCulled=false;sky.renderOrder=-10;

// ---- Lights and reflections ----
const sunL=new THREE.DirectionalLight(0xffffff,3);sunL.castShadow=true;sunL.shadow.mapSize.set(2048,2048);sunL.shadow.bias=-.0006;sunL.shadow.normalBias=.12;scene.add(sunL,sunL.target);
{const c=sunL.shadow.camera;c.left=-75;c.right=75;c.top=80;c.bottom=-80;c.near=10;c.far=700}
const hemi=new THREE.HemisphereLight(0xffffff,0xffffff,1),fireL=new THREE.PointLight(0xff8a3a,0,190,2.4),flood=new THREE.DirectionalLight(0xffffff,0);scene.add(hemi,fireL,flood,flood.target);
const envs=[0,1].map(space=>{const s=new THREE.Scene(),g=new THREE.SphereGeometry(50,48,32),m=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{sun:{value:sun},space:{value:space}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 sun;uniform float space;void main(){vec3 n=normalize(d);float s=max(0.,dot(n,sun)),h=n.y;vec3 a=mix(vec3(1.15,.62,.36),vec3(.16,.26,.46),smoothstep(-.02,.42,h));a+=vec3(1.6,.75,.28)*pow(s,5.)+vec3(9.,4.6,1.7)*pow(s,120.);a=mix(a,vec3(.07,.075,.08)+vec3(.3,.15,.07)*pow(s,3.),1.-smoothstep(-.04,.01,h));
  float e=n.x*.89+n.z*.45;vec3 b=vec3(.004,.006,.012)+vec3(30.)*pow(s,900.)+(1.-smoothstep(-.5,.05,h))*mix(vec3(.015,.02,.04),vec3(.34,.48,.72),smoothstep(-.35,.7,e))+vec3(.10,.2,.5)*exp(-(h+.12)*(h+.12)*81.)*smoothstep(-.6,.5,e);gl_FragColor=linearToOutputTexel(vec4(mix(a,b,space),1.));}`});
  s.add(new THREE.Mesh(g,m));const was=T.still;T.still=false;const t=keep(reflections(r,s,0,.1,100));T.still=was;g.dispose();m.dispose();return t});
const std=o=>keep(new THREE.MeshStandardMaterial(o));
const paint=std({vertexColors:true,roughness:.62,metalness:.12}),metal=std({vertexColors:true,roughness:.34,metalness:.85}),matt=std({vertexColors:true,roughness:.92,metalness:0});

// ---- The rocket ----
const ship=new THREE.Group();scene.add(ship);
const bellPts=(a,h)=>[[a*.26,h*.02],[a*.24,-h*.08],[a*.40,-h*.24],[a*.63,-h*.46],[a*.82,-h*.72],[a,-h],[a*.95,-h],[a*.77,-h*.72],[a*.57,-h*.46],[a*.34,-h*.24],[a*.17,-h*.1]];
const hotMat=keep(new THREE.MeshBasicMaterial({color:0xffffff}));
const bodies=[];
big.forEach((b,i)=>{const g=b.g=new THREE.Group();g.position.y=b.y;ship.add(g);const first=i===0,last=i===NB-1,ring=last?0:4.6,next=big[i+1];
  const s=skin({...b,len:b.len-ring},i,first);keep(s.map);keep(s.bump);
  const mat=std({map:s.map,bumpMap:s.bump,bumpScale:.035,roughness:.42,metalness:.08});b.mat=mat;
  const body=new THREE.Mesh(new THREE.CylinderGeometry(b.r,b.r,b.len-ring,72,1,true),mat);body.position.y=(b.len-ring)/2;body.castShadow=body.receiveShadow=true;body.userData.stage=b;g.add(body);bodies.push(body);
  const q=bag(),R=b.r;
  q.add(new THREE.CylinderGeometry(R*.98,R*.98,.5,60),'#2a2d31',0,.05,0);
  if(ring){const top=next.r,y=b.len-ring;q.add(new THREE.CylinderGeometry(top+.03,R+.03,ring-.25,72,1,true),'#202327',0,y+ring/2,0);
    for(let k=0;k<44;k++){const a=k/44*TAU;q.beam('#33373d',[Math.sin(a)*(R+.08),y+.2,Math.cos(a)*(R+.08)],[Math.sin(a)*(top+.08),y+ring-.4,Math.cos(a)*(top+.08)],.16)}
    q.add(new THREE.TorusGeometry(R+.05,.13,8,72),'#c9ccd0',0,y+.1,0,Math.PI/2);q.add(new THREE.TorusGeometry(top+.05,.10,8,72),'#9da1a6',0,b.len-.25,0,Math.PI/2)}
  // Cable trunks, feed lines, thruster blocks, sensor bumps
  for(const [a,w] of [[.5,.62],[3.7,.4],[2.2,.3]]){const x=Math.sin(a)*(R+.12),z=Math.cos(a)*(R+.12);q.box('#d3d4d0',w,b.len-ring-1.6,.42,x,(b.len-ring)/2,z,a)}
  for(let k=0;k<4;k++){const a=k*TAU/4+.9,x=Math.sin(a)*(R+.2),z=Math.cos(a)*(R+.2);q.box('#3b4046',1.1,.8,.55,x,b.len-ring-1.1,z,a);q.box('#b9bcbf',.5,.35,.8,x,1.6,z,a)}
  if(first){ // Swept fins at the foot, folded grid fins at the shoulder
    for(let k=0;k<4;k++){const a=k*TAU/4+.45,sh=new THREE.Shape();sh.moveTo(0,0);sh.lineTo(4.6,-2.2);sh.lineTo(4.6,.6);sh.lineTo(0,8.2);q.add(new THREE.ExtrudeGeometry(sh,{depth:.34,bevelEnabled:true,bevelSize:.1,bevelThickness:.08,bevelSegments:1}),'#24272b',Math.sin(a)*(R-.1),0,Math.cos(a)*(R-.1),0,a-Math.PI/2,0)}
    q.add(new THREE.CylinderGeometry(R+.05,R*.93,1.1,60,1,true),'#1d2023',0,-.5,0)}
  g.add(q.mesh(paint));
  if(!last&&(first||i===1)){b.fins=[];const f=bag();f.box('#8d9197',3.4,.3,.3,0,3.9,0);f.box('#8d9197',3.4,.3,.3,0,.2,0);f.box('#8d9197',.25,3.9,.3,-1.6,2,0);f.box('#8d9197',.25,3.9,.3,1.6,2,0);
    for(let k=1;k<6;k++){f.beam('#7d8187',[-1.6,.2+k*.62,0],[1.6,.2+(6-k)*.62,0],.12);f.beam('#7d8187',[-1.6+k*.53,.2,0],[-1.6+k*.53,3.9,0],.1);f.beam('#7d8187',[-1.6,.2+k*.62,0],[1.6,.2+k*.62,0],.1)}
    const fm=f.mesh(metal);for(let k=0;k<4;k++){const a=k*TAU/4+.45,h=new THREE.Group(),m=k?fm.clone():fm;h.position.set(Math.sin(a)*(R+.35),b.len-ring-6.4,Math.cos(a)*(R+.35));h.rotation.order='YXZ';h.rotation.y=a;h.add(m);g.add(h);b.fins.push(h)}}
  // Engine bells
  const e=bag();const bells=first?[[0,0,1.02],...Array.from({length:8},(_,k)=>[Math.sin(k*TAU/8)*3.45,Math.cos(k*TAU/8)*3.45,1.02])]:last?[[0,0,1.9]]:[0,1,2].map(k=>[Math.sin(k*TAU/3)*R*.46,Math.cos(k*TAU/3)*R*.46,1.35]);
  b.exit=first?-3.1:-3.6;for(const [x,z,a] of bells){const h=first?2.5:3.5;e.add(lathe(bellPts(a,h)),'#7f7568',x,first?-.55:0,z);for(let k=1;k<6;k++)e.add(new THREE.TorusGeometry(a*(.36+.13*k),.035,6,28),'#a79a87',x,(first?-.55:0)-h*(.12+.15*k),z,Math.PI/2);e.add(new THREE.CylinderGeometry(a*.35,a*.35,.8,14),'#4a4d52',x,.1,z)}
  const eng=e.mesh(metal);eng.material=metal;g.add(eng);b.bells=bells;
  b.hot=new THREE.Group();const hg=keep(new THREE.CircleGeometry(1,24));for(const [x,z,a] of bells){const m=new THREE.Mesh(hg,b.hotMat??=keep(new THREE.MeshBasicMaterial({color:0x000000,side:THREE.DoubleSide})));m.rotation.x=Math.PI/2;m.scale.setScalar(a*.8);m.position.set(x,b.exit+.5,z);b.hot.add(m)}g.add(b.hot);
});
{const b=big[NB-1],R=b.r,q=bag(),y=b.len,sh=[[R+.02,0],[R+.42,1.5],[R+.42,5.2],[R+.22,7.6],[R*.80,10.6],[R*.48,13.6],[R*.22,15.6],[.12,16.4],[0,16.5]];
  q.add(lathe(sh,64),'#ecebe6',0,y,0);q.add(new THREE.TorusGeometry(R+.42,.07,6,64),'#9a9ea4',0,y+1.5,0,Math.PI/2);q.add(new THREE.TorusGeometry(R+.42,.07,6,64),'#9a9ea4',0,y+5.2,0,Math.PI/2);
  q.add(lathe([[R*.50,13.42],[R*.235,15.6],[.15,16.45],[0,16.6]],48),'#17191c',0,y,0);
  for(const a of [0,Math.PI])q.box('#a9adb2',.22,9,.2,Math.sin(a)*(R+.42),y+4.6,Math.cos(a)*(R+.42),a);
  b.g.add(q.mesh(paint))}

// ---- Engine fire ----
const flameGeo=keep(new THREE.CylinderGeometry(1,1,1,28,1,false));flameGeo.translate(0,-.5,0);
const flame=(o={})=>{const u={at:{value:new THREE.Vector3()},cam_:{value:new THREE.Vector3()},r0:{value:4},len:{value:70},rad:{value:14},power:{value:1},open:{value:0},time:U.time,floor_:{value:-1e6},noi:{value:noiT}};
  const m=new THREE.Mesh(flameGeo,keep(new THREE.ShaderMaterial({vertexShader:FLAME_V,fragmentShader:FLAME_F,uniforms:u,side:THREE.BackSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor})));m.renderOrder=6;m.frustumCulled=false;scene.add(m);return {m,u}};
const fl=flame();

// ---- The pad: a concrete mound among dawn lagoons, a steel tower, lights, tanks ----
const GY=-15,WY=-22;                // top of the mound and the water, in metres below the rocket's foot
const pad=new THREE.Group(),still=new THREE.Group();scene.add(pad);pad.add(still);
const towerAz=236,armUp=[];
{
  const q=bag(),hy=GY-WY+3;
  {const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d'),rr=rnd(3),n=noise();x.fillStyle='#8b8880';x.fillRect(0,0,1024,1024);
    for(let i=0;i<64;i++)for(let j=0;j<64;j++){x.fillStyle=`rgba(${rr()<.5?'40,40,40':'235,225,205'},${rr()*.10})`;x.fillRect(i*16,j*16,16,16)}
    x.strokeStyle='rgba(40,40,42,.5)';x.lineWidth=1;for(let i=0;i<=64;i+=2){x.beginPath();x.moveTo(i*16,0);x.lineTo(i*16,1024);x.moveTo(0,i*16);x.lineTo(1024,i*16);x.stroke()}
    x.strokeStyle='#e2b01c';x.lineWidth=5;x.beginPath();x.arc(512,512,190,0,TAU);x.stroke();x.lineWidth=3;x.strokeStyle='#d8d8d2';x.beginPath();x.arc(512,512,400,0,TAU);x.stroke();
    const g=x.createRadialGradient(512,512,40,512,512,330);g.addColorStop(0,'rgba(14,12,11,.92)');g.addColorStop(.4,'rgba(20,18,16,.55)');g.addColorStop(1,'rgba(20,18,16,0)');x.fillStyle=g;x.fillRect(0,0,1024,1024);
    for(let i=0;i<60;i++){const a=rr()*TAU,l=160+rr()*300;x.strokeStyle=`rgba(20,18,16,${rr()*.12})`;x.lineWidth=6+rr()*30;x.beginPath();x.moveTo(512+Math.cos(a)*90,512+Math.sin(a)*90);x.lineTo(512+Math.cos(a)*l,512+Math.sin(a)*l);x.stroke()}
    const t=keep(new THREE.CanvasTexture(c));t.encoding=THREE.sRGBEncoding;t.anisotropy=8;
    const top=new THREE.Mesh(new THREE.CircleGeometry(84,8),std({map:t,roughness:.75,metalness:0}));top.rotation.x=-Math.PI/2;top.rotation.z=Math.PI/8;top.position.y=GY;top.receiveShadow=true;still.add(top)}
  {const g=new THREE.CylinderGeometry(84,128,hy,96,7,true).toNonIndexed(),p=g.attributes.position,c=[],n=noise(),oct=a=>{const k=((a%(TAU/8))+TAU/8)%(TAU/8)-TAU/16;return Math.cos(TAU/16)/Math.cos(k)};
    for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),d=Math.hypot(p.getX(i),p.getZ(i)),t=.5-p.getY(i)/hy,u=n[((Math.round(d*3)&255)*256+(Math.round(a*140)&255))*4]/255,k=(oct(a-Math.PI/8)*d)*(1+(t>.02?.10*t*(u-.5):0));p.setX(i,Math.cos(a)*k);p.setZ(i,Math.sin(a)*k);if(t>.02)p.setY(i,p.getY(i)+(u-.5)*1.6*t)}
    g.computeVertexNormals();for(let i=0;i<p.count;i++){const u=n[((Math.round(p.getX(i)*2.3)&255)*256+(Math.round(p.getZ(i)*2.3)&255))*4+1]/255,k=T.lin(u>.6?'#6e6a38':'#474c26').multiplyScalar(.6+u*.7);c.push(k.r,k.g,k.b)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));const m=new THREE.Mesh(g,matt);m.position.y=GY-hy/2;m.receiveShadow=true;still.add(m)}
  // Flame trench, cut across the view
  const tr=(towerAz-14)*D2R,tx=Math.sin(tr),tz=-Math.cos(tr);
  const g=new THREE.Group();g.rotation.y=-tr+Math.PI/2;still.add(g);const k=bag();
  k.box('#0c0b0b',150,.12,13,0,GY+.03,0);for(const s of [-1,1]){k.box('#77746c',150,1.4,1.2,0,GY+.6,s*7.2);for(let i=-72;i<=72;i+=6){k.box('#d9b32c',.12,1.1,.12,i,GY+1.8,s*7.2)}k.box('#d9b32c',150,.1,.1,0,GY+2.3,s*7.2);k.box('#2b2724',16,9,13.5,s*76,GY-3.6,0)}
  g.add(k.mesh(matt));
  // Launch table with a square hole, hold-down clamps and water pipes
  const steel='#5d6470',dark='#363b43',ta=bag();
  for(const [w,d,x,z] of [[30,9,0,-10.5],[30,9,0,10.5],[9,12,-10.5,0],[9,12,10.5,0]])ta.box(steel,w,3.4,d,x,GY+5.5,z);
  for(const x of [-13,13])for(const z of [-13,13]){ta.box(dark,3,4,3,x,GY+2,z);ta.beam('#7a818c',[x,GY+.4,z],[x*.4,GY+3.9,z],.6)}
  for(let a=0;a<4;a++){const c=Math.cos(a*TAU/4+.78),s=Math.sin(a*TAU/4+.78);ta.beam('#b8452c',[c*10,GY+7,s*10],[c*6.3,GY+15.4,s*6.3],1.1);ta.beam('#7a818c',[c*11.4,GY+7,s*11.4],[c*8.2,GY+11.2,s*8.2],.6);ta.box('#23272d',3,2.4,3,c*10.4,GY+8.2,s*10.4)}
  for(let i=-3;i<=3;i++){ta.beam('#8c949e',[i*4,GY+7.2,-15.4],[i*4,GY+9.2,-12.4],.55,10);ta.beam('#8c949e',[i*4,GY+7.2,15.4],[i*4,GY+9.2,12.4],.55,10)}
  for(const z of [-15.2,15.2]){ta.beam('#d9b32c',[-15,GY+8.4,z],[15,GY+8.4,z],.12);ta.beam('#d9b32c',[z,GY+8.4,-15],[z,GY+8.4,15],.12);for(let i=-15;i<=15;i+=3){ta.beam('#d9b32c',[i,GY+7.2,z],[i,GY+8.4,z],.12);ta.beam('#d9b32c',[z,GY+7.2,i],[z,GY+8.4,i],.12)}}
  const tm=ta.mesh(paint);tm.rotation.y=-tr+Math.PI/2;still.add(tm);
  // The tower: four legs, floors, crossed braces, stairs, a lift shaft, pipes, a crane and a lightning mast
  const w=bag(),red='#8e3322',grey='#59616c',H=GY+128,n=15,st=(H-GY)/n,hw=6.5;
  for(const x of [-hw,hw])for(const z of [-hw,hw])w.beam(red,[x,GY,z],[x,H,z],1.15);
  for(let i=1;i<=n;i++){const y=GY+i*st,yb=y-st;w.box(grey,hw*2+3,.32,hw*2+3,0,y,0);
    for(const s of [-1,1]){w.beam(red,[-hw,y-.5,s*hw],[hw,y-.5,s*hw],.7);w.beam(red,[s*hw,y-.5,-hw],[s*hw,y-.5,hw],.7);
      w.beam(red,[-hw,yb,s*hw],[0,y-.6,s*hw],.42);w.beam(red,[hw,yb,s*hw],[0,y-.6,s*hw],.42);w.beam(red,[s*hw,yb,-hw],[s*hw,y-.6,0],.42);w.beam(red,[s*hw,yb,hw],[s*hw,y-.6,0],.42);
      w.beam('#d9b32c',[-hw-1.4,y+1.2,s*(hw+1.4)],[hw+1.4,y+1.2,s*(hw+1.4)],.1);w.beam('#d9b32c',[s*(hw+1.4),y+1.2,-hw-1.4],[s*(hw+1.4),y+1.2,hw+1.4],.1);for(let j=-2;j<=2;j++){w.beam('#d9b32c',[j*3.9,y,s*(hw+1.4)],[j*3.9,y+1.2,s*(hw+1.4)],.1);w.beam('#d9b32c',[s*(hw+1.4),y,j*3.9],[s*(hw+1.4),y+1.2,j*3.9],.1)}}
    w.beam(grey,[-2,yb,3.6],[3.4,yb+st/2,3.6],.5);w.beam(grey,[3.4,yb+st/2,4.6],[-2,y,4.6],.5)}
  w.box('#474e58',4.2,H-GY-2,4.2,1.5,(H+GY)/2,-2.6);for(const [x,z,c] of [[-5.2,-4,'#d8dadb'],[-5.2,-2.6,'#d8dadb'],[-5.2,-1.4,'#4f86b8'],[-5.2,0,'#c98a2c']])w.beam(c,[x,GY,z],[x,H-5,z],.7,8);
  w.box(grey,9,5,9,0,H+2.5,0);w.beam(red,[0,H+5,0],[0,H+13,0],2.4);w.beam('#d0a21f',[-20,H+12.5,0],[13,H+12.5,0],1.3);w.beam('#d0a21f',[-20,H+12.8,0],[0,H+17,0],.4);w.beam('#d0a21f',[12,H+12.8,0],[0,H+17,0],.4);w.box('#30353c',5,3,3,12,H+11.4,0);
  w.beam('#e8e6e0',[0,H+13,0],[0,H+36,0],.8,8);
  const tw=w.mesh(paint),tg=new THREE.Group(),a=towerAz*D2R;tg.position.set(Math.sin(a)*24,0,-Math.cos(a)*24);
  tg.add(tw);still.add(tg);
  tg.rotation.y=Math.atan2(Math.cos(a),Math.sin(a));   // its -x side faces the rocket
  // Swing arms carry fuel lines; they fold back as the engines light
  [[.18,1],[.42,1],[.66,1.2],[.9,1.6]].forEach(([f,s],i)=>{const y=4+f*TOP,g=new THREE.Group(),b=bag(),L=24-hw-4.8;g.position.set(-hw,y,-hw+1);
    for(const z of [0,2.2])for(const v of [0,2.4])b.beam(grey,[0,v,z],[-L,v,z],.34);for(let k=0;k<6;k++){const x=-k*L/6,X=-(k+1)*L/6;for(const z of [0,2.2])b.beam(grey,[x,k%2?2.4:0,z],[X,k%2?0:2.4,z],.22)}
    b.box('#d7d9da',2.6*s,3.4*s,3.4*s,-L+.6,1.2,1.1);b.beam('#23272d',[0,2.9,1.1],[-L,2.9,1.1],.55,8);b.beam('#c98a2c',[0,-.4,1.1],[-L,-.4,1.1],.35,8);g.add(b.mesh(paint));tg.add(g);armUp.push(g)});
  // Around the mound: water tower, round fuel tanks, lightning masts, sheds
  q.beam('#d9dbd8',[-58,GY,74],[-58,GY+52,74],3.2,14);q.add(new THREE.SphereGeometry(9,28,18),'#e4e5e1',-58,GY+58,74);q.add(new THREE.CylinderGeometry(9.05,9.05,1.6,28,1,true),'#1c5fd4',-58,GY+58,74);
  for(const [x,z] of [[62,-52],[84,-30]]){q.add(new THREE.SphereGeometry(8,26,16),'#e8e8e4',x,GY+4,z);for(let k=0;k<6;k++)q.beam('#a9adb2',[x+Math.sin(k)*6.5,GY-7,z+Math.cos(k)*6.5],[x+Math.sin(k)*6.5,GY+3,z+Math.cos(k)*6.5],.6)}
  const tops=[];for(const [az,d] of [[20,66],[140,70],[262,72]]){const x=Math.sin(az*D2R)*d,z=-Math.cos(az*D2R)*d,h=GY+142;tops.push([x,h,z]);
    for(const [i,j] of [[0,3],[2.6,-1.5],[-2.6,-1.5]])q.beam('#c4c8cc',[x+i,GY,z+j],[x+i*.12,h,z+j*.12],.34);for(let k=0;k<17;k++){const y=GY+k*8,f=1-.88*k/17.7,f2=1-.88*(k+1)/17.7;q.beam('#aeb3b8',[x,y,z+3*f],[x+2.6*f2,y+8,z-1.5*f2],.18);q.beam('#aeb3b8',[x+2.6*f,y,z-1.5*f],[x-2.6*f2,y+8,z-1.5*f2],.18)}
    q.beam('#e8431c',[x,h,z],[x,h+7,z],.3)}
  tops.forEach((a,i)=>{const b=tops[(i+1)%3];let p=a;for(let k=1;k<=10;k++){const f=k/10,n=[lerp(a[0],b[0],f),lerp(a[1],b[1],f)-14*Math.sin(f*Math.PI),lerp(a[2],b[2],f)];q.beam('#3a3f46',p,n,.09);p=n}});
  q.box('#9aa0a6',12,5,8,52,GY+2.5,-64,.5);q.box('#cfd1cd',9,4,7,70,GY+2,30,.9);q.box('#b8452c',5,3,2.6,40,GY+1.5,54,.4);q.box('#e4e5e1',6,3,2.6,49,GY+1.5,50,.7);
  still.add(q.mesh(paint));
}
// Floodlights with a soft glow, and the lamps on the tower
const glowT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);for(let i=0;i<=16;i++){const q=i/16;g.addColorStop(q,`rgba(255,${250-q*20|0},${240-q*40|0},${((Math.exp(-q*q*160)+.13*Math.exp(-q*6)-.13*Math.exp(-6))*(1-q)).toFixed(4)})`)}x.fillStyle=g;x.fillRect(0,0,128,128);return keep(new THREE.CanvasTexture(c))})();
const lampAt=[],lamps=(()=>{const p=[],q=bag();for(const [az,d] of [[288,86],[336,80],[30,84],[196,88]]){const x=Math.sin(az*D2R)*d,z=-Math.cos(az*D2R)*d;for(const s of [-1,1])q.beam('#7a818c',[x+s,GY,z],[x,GY+27,z],.4);q.box('#2b2f35',5.4,3.4,.8,x,GY+28,z,-az*D2R);for(let i=-1;i<=1;i++)p.push(x+i*1.6*Math.cos(az*D2R),GY+28,z+i*1.6*Math.sin(az*D2R))}
  still.add(q.mesh(paint,false));for(const p0 of p)lampAt.push(p0);const a=towerAz*D2R;for(let i=1;i<15;i+=2)p.push(Math.sin(a)*16.5+(i%4>1?5:-5)*Math.cos(a),GY+i*8.5,-Math.cos(a)*16.5+(i%4>1?5:-5)*Math.sin(a));
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));const m=keep(new THREE.PointsMaterial({map:glowT,size:30,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:new THREE.Color(2.6,2.5,2.2)}));const o=new THREE.Points(g,m);still.add(o);return m})();
// Reeds in front of the first camera
{const n=1100,rr=rnd(9),g=new THREE.BufferGeometry(),p=[],c=[];const A=310*D2R,fx=-Math.sin(A),fz=Math.cos(A),rx=-fz,rz=fx,D=338;
  for(let i=0;i<n;i++){const left=rr()<.62,ahead=11+rr()*rr()*30,clump=Math.round(rr()*7)/7,s=(left?-1:1)*(ahead*(left?.12+(clump*.8+rr()*.2)*.62:.40+(clump*.8+rr()*.2)*.4)),x=-fx*D+fx*ahead+rx*s,z=-fz*D+fz*ahead+rz*s,h=.9+rr()*(left?2.3:1.5),b=(rr()-.5)*1.3,w=.022+rr()*.02,k=.4+rr()*.6,y=WY-.1;
    const v=[[-w,0],[w,0],[b*.35+w*.8,h*.6],[b*.35-w*.8,h*.6],[b,h]],P3=j=>[x+rx*v[j][0],y+v[j][1],z+rz*v[j][0]];
    for(const j of [0,1,2,0,2,3,3,2,4]){p.push(...P3(j));const t=v[j][1]/h;c.push(.030*k+.05*t*k,.030*k+.036*t*k,.012*k+.012*t*k)}}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));const m=new THREE.Mesh(g,keep(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));still.add(m)}
// Birds that leave when the engines light
const birds=(()=>{const n=34,rr=rnd(21),g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.5,0,0,.5,1.25,0,0, 0,0,-.5,0,0,.5,-1.25,0,0],3));
  const a=new Float32Array(n*4),b=new Float32Array(n*4);for(let i=0;i<n;i++){a.set([-190+rr()*120,WY+1+rr()*4,-150+rr()*90,rr()*6.28],i*4);b.set([-9+rr()*7,4+rr()*4.5,-13+rr()*9,rr()],i*4)}
  g.setAttribute('a',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('b',new THREE.InstancedBufferAttribute(b,4));g.instanceCount=n;
  const u={x:{value:0},time:U.time},m=new THREE.Mesh(g,keep(new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,vertexShader:`attribute vec4 a,b;uniform float x,time;void main(){float t=max(0.,x-b.w*1.1);vec3 v=normalize(vec3(b.x,0.,b.z)),s=vec3(-v.z,0.,v.x);float f=sin(time*(11.+b.w*5.)+a.w);
    vec3 p=a.xyz+b.xyz*t+vec3(0.,sin(t+a.w)*1.5,0.);p+=s*position.x*1.3+v*position.z*1.4+vec3(0.,abs(position.x)*f*.75,0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.)*step(.001,t);}`,fragmentShader:'void main(){gl_FragColor=vec4(.016,.017,.022,1.);}'})));m.frustumCulled=false;still.add(m);return u})();

// ---- Smoke and steam ----
const NS=soft?300:360,sm={n:0,p:new Float32Array(NS*3),v:new Float32Array(NS*3),a:new Float32Array(NS),life:new Float32Array(NS),s0:new Float32Array(NS),s1:new Float32Array(NS),rot:new Float32Array(NS),spin:new Float32Array(NS),tile:new Float32Array(NS),den:new Float32Array(NS),kind:new Uint8Array(NS),ord:new Uint16Array(NS),key:new Float32Array(NS),next:0};
for(let i=0;i<NS;i++)sm.ord[i]=i;
const smG=keep(new THREE.InstancedBufferGeometry());smG.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));smG.setIndex([0,1,2,0,2,3]);
const smA=new THREE.InstancedBufferAttribute(new Float32Array(NS*4),4).setUsage(THREE.DynamicDrawUsage),smB=new THREE.InstancedBufferAttribute(new Float32Array(NS*4),4).setUsage(THREE.DynamicDrawUsage);smG.setAttribute('at',smA);smG.setAttribute('look_',smB);
const smU={A:{value:pA},B:{value:pB},fireAt:{value:new THREE.Vector3()},sun:{value:sun},cr:{value:new THREE.Vector3()},cu:{value:new THREE.Vector3()},sunCol:{value:new THREE.Vector3()},sky:{value:new THREE.Vector3()},low:{value:new THREE.Vector3()},fire:{value:0},fireCol:{value:new THREE.Vector3(1,.43,.13)},floor_:{value:-1e6},flat_:{value:0}};
const smM=new THREE.Mesh(smG,keep(new THREE.ShaderMaterial({vertexShader:SMOKE_V,fragmentShader:SMOKE_F,uniforms:smU,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor})));smM.frustumCulled=false;smM.renderOrder=5;scene.add(smM);
const R_=rnd(42);
const puff=(kind,x,y,z,vx,vy,vz,s0,s1,life,den)=>{const i=sm.next;sm.next=(i+1)%NS;sm.n=Math.min(NS,sm.n+1);sm.p[i*3]=x;sm.p[i*3+1]=y;sm.p[i*3+2]=z;sm.v[i*3]=vx;sm.v[i*3+1]=vy;sm.v[i*3+2]=vz;sm.a[i]=0;sm.life[i]=life;sm.s0[i]=s0;sm.s1[i]=s1;sm.rot[i]=R_()*TAU;sm.spin[i]=(R_()-.5)*.25;sm.tile[i]=R_()*4|0;sm.den[i]=den;sm.kind[i]=kind};
const clearSmoke=()=>{sm.life.fill(0);sm.n=0;sm.next=0};

// ---- Ice and dust streaming past ----
const NF=170,fkA=new THREE.InstancedBufferAttribute(new Float32Array(NF*4),4).setUsage(THREE.DynamicDrawUsage),fk={x:new Float32Array(NF),y:new Float32Array(NF),z:new Float32Array(NF),s:new Float32Array(NF)};
{const rr=rnd(8);for(let i=0;i<NF;i++){const a=rr()*TAU,d=i<60?6+rr()*3:10+rr()*rr()*90;fk.x[i]=Math.sin(a)*d;fk.z[i]=Math.cos(a)*d;fk.y[i]=rr()*260-130;fk.s[i]=.4+rr()*rr()*1.1}}
const fkG=keep(new THREE.InstancedBufferGeometry());fkG.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));fkG.setIndex([0,1,2,0,2,3]);fkG.setAttribute('at',fkA);
const fkU={len:{value:1},right:{value:new THREE.Vector3()},col:{value:new THREE.Vector3()},cam_:{value:new THREE.Vector3()},pw:{value:.001}},fkM=new THREE.Mesh(fkG,keep(new THREE.ShaderMaterial({uniforms:fkU,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:'attribute vec4 at;uniform float len,pw;uniform vec3 right,cam_;varying float y;varying float k;void main(){float d=distance(cam_,at.xyz),w=max(.07*at.w,d*pw);k=.07*at.w/w;y=position.y;vec3 p=at.xyz+right*position.x*w+vec3(0.,position.y*(len*at.w+.14*at.w),0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader:'uniform vec3 col;varying float y,k;void main(){gl_FragColor=vec4(col*k*(1.-y*.8),1.);}'})));fkM.frustumCulled=false;fkM.renderOrder=7;scene.add(fkM);

// ---- The typed line beside the rocket ----
const STEP=2.05,TAPE=3.4,LEAD=Math.ceil((TIP-WY)/STEP);
const clean=s=>s.normalize('NFKD').replace(/[^\x20-\x7e]/g,'').replace(/\s+/g,' ');
const headT=[],HD=.05;{let v=LEAD;for(let x=0;x<=END+HD;x+=HD){headT.push(v);const s=F.segs.length?F.seg(x):null,p=s.off?0:Math.sqrt(P.days[s.day].t/F.max),sp=(F.height(x+HD)-F.height(x))*1e3/HD/STEP;v+=HD*Math.min(sp>0?sp:3,8+27*p)}}
const headAt=x=>{if(x<=0)return LEAD;const f=Math.min(x/HD,headT.length-1.001),i=f|0;return lerp(headT[i],headT[i+1],f-i)};
const tape=(()=>{const total=Math.ceil(headT[headT.length-1])+2,rows=Math.ceil(total/1024),d=new Uint8Array(rows*1024*4),white=[235,232,222],col=new Map(big.map(b=>[b.s.k,T.lin(b.color).lerp(new THREE.Color(1,1,1),.28).toArray().map(v=>v*255)]));
  const put=(i,ch,c)=>{if(i>=0&&i<total){d[i*4]=c[0];d[i*4+1]=c[1];d[i*4+2]=c[2];d[i*4+3]=ch}};
  for(let i=0;i<total;i++)put(i,32,white);
  const lead=`${P.tokens.toLocaleString('en-US')} tokens, ${T.range(P.from,P.last)} `.padStart(LEAD,' ');for(let i=0;i<LEAD;i++)put(i,lead.charCodeAt(i),white);
  for(const s of F.segs){if(s.off)continue;const day=P.days[s.day],a=Math.round(headAt(s.t0)),b=Math.round(headAt(s.t1))-1;let i=a;
    const small=[`${T.date(day.k)} ${T.tok(day.t)}`,T.date(day.k)];if(b-a<small[0].length+9){const t=small.find(t=>t.length<=b-a);if(t)for(const ch of t)put(i++,ch.charCodeAt(0),white);continue}const list=T.sessionItems(day),ids=[...new Map(day.rows.map(r=>[r.s,0])).keys()].sort((p,q)=>day.rows.filter(r=>r.s===q).reduce((u,r)=>u+r.c,0)-day.rows.filter(r=>r.s===p).reduce((u,r)=>u+r.c,0));
    const say=(t,c)=>{for(const ch of clean(t)){if(i>=b)return;put(i++,ch.charCodeAt(0),c)}};
    for(let g=0;g<30&&i<b;g++){say(`${T.date(day.k)} ${T.tok(day.t)}  `,white);list.forEach((l,j)=>say(`${l[0]} ${T.tok(l[1])}  `,col.get(ids[j])||[150,165,190]))}}
  const codes=keep(new THREE.DataTexture(d,1024,rows,THREE.RGBAFormat));codes.magFilter=codes.minFilter=THREE.NearestFilter;codes.needsUpdate=true;
  const c=document.createElement('canvas'),cw=64,chh=104;c.width=cw*16;c.height=chh*8;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.font='700 88px "Courier New",Courier,"Liberation Mono","Nimbus Mono PS",monospace';x.textAlign='center';x.textBaseline='alphabetic';
  for(let i=33;i<127;i++)x.fillText(String.fromCharCode(i),(i%16+.5)*cw,(i>>4)*chh+76,cw*.98);
  const gl=keep(new THREE.CanvasTexture(c));gl.flipY=false;gl.anisotropy=8;
  const ys=[0];for(let y=4;y<16000;y*=1.35)ys.push(-y);const p=[],uv=[],ix=[];ys.forEach((y,i)=>{p.push(-TAPE/2,y,0,TAPE/2,y,0);uv.push(0,0,1,0);if(i){const a=i*2;ix.push(a-2,a,a-1,a-1,a,a+1)}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);
  const u={glyphs:{value:gl},codes:{value:codes},head:{value:0},step_:{value:STEP},n:{value:total},rows:{value:rows},glow:{value:1},dim_:{value:1},hb:{value:new THREE.Vector3()},far_:{value:0}};
  const m=new THREE.Mesh(g,keep(new THREE.ShaderMaterial({vertexShader:TAPE_V,fragmentShader:TAPE_F,uniforms:u,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,extensions:{derivatives:true}})));m.frustumCulled=false;m.renderOrder=4;scene.add(m);return {m,u}})();

// ---- Things you pass, at their true sizes ----
const models={
  jet(){const q=bag(),w='#eceeee';q.beam(w,[0,0,-30],[0,0,24],6,18);q.add(new THREE.SphereGeometry(3,18,12),w,0,0,-30);q.add(new THREE.ConeGeometry(3,13,18),w,0,.6,30.5,Math.PI/2);
    const wing=(a,b,c,d,h,y,m)=>{for(const s of [-1,1]){const sh=new THREE.Shape();sh.moveTo(0,a);sh.lineTo(s*h,b);sh.lineTo(s*h,c);sh.lineTo(0,d);q.add(new THREE.ExtrudeGeometry(sh,{depth:m,bevelEnabled:false}),'#c9ced4',0,y,0,Math.PI/2)}};wing(-9,9,12,5,30,-1.4,.9);wing(24,31,33.5,31,10,1.4,.5);
    const f=new THREE.Shape();f.moveTo(0,0);f.lineTo(9,11);f.lineTo(12,11);f.lineTo(11,0);q.add(new THREE.ExtrudeGeometry(f,{depth:.6,bevelEnabled:false}),'#1c5fd4',.3,2,22,0,-Math.PI/2);
    for(const s of [-1,1])q.beam('#9aa1a9',[s*10,-3.6,-5],[s*10,-3.6,2],3.4,14);const g=new THREE.Group();g.add(q.mesh(paint));
    const cg=new THREE.PlaneGeometry(3.4,900,1,30);cg.translate(0,-470,0);cg.rotateX(-Math.PI/2);const cm=keep(new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{noi:{value:noiT}},vertexShader:'varying vec2 u_;void main(){u_=uv;vec3 p=position;p.x*=1.+4.*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform sampler2D noi;varying vec2 u_;void main(){float a=(1.-pow(abs(u_.x*2.-1.),2.))*u_.y*(.35+texture2D(noi,vec2(u_.x*.12,u_.y*6.)).b)*.7;gl_FragColor=vec4(vec3(1.5,1.2,1.0),a);}'}));
    for(const s of [-1,1]){const m=new THREE.Mesh(cg,cm);m.position.set(s*10,-3.6,0);g.add(m)}return g},
  iss(){const q=bag(),t='#d6d8da';for(const y of [-1.2,1.2])for(const z of [-1.2,1.2])q.beam(t,[-47,y,z],[47,y,z],.3);for(let x=-46;x<47;x+=3.1){q.beam('#aab0b6',[x,-1.2,-1.2],[x+3,1.2,-1.2],.18);q.beam('#aab0b6',[x,1.2,1.2],[x+3,-1.2,1.2],.18)}
    for(const x of [-46,-31,31,46])for(const s of [-1,1]){for(const o of [-2.9,2.9]){q.box('#3a2410',4.9,.08,33,x+o,0,s*20);for(let k=0;k<11;k++)q.box('#b8732c',4.9,.12,.18,x+o,.02,s*(4.6+k*3.1));q.box('#b8732c',.14,.12,33,x+o,.02,s*20)}q.beam('#c9cdd1',[x,0,s*3],[x,0,s*37],.3)}
    const cyl=(x,y,z,l,d,ax,c='#e6e6e2')=>{const e=ax==='z'?[[x,y,z-l/2],[x,y,z+l/2]]:ax==='x'?[[x-l/2,y,z],[x+l/2,y,z]]:[[x,y-l/2,z],[x,y+l/2,z]];q.beam(c,e[0],e[1],d,20)};
    cyl(0,-4,0,8.5,4.3,'z');cyl(0,-4,-9,7,4.4,'z','#dcdcd4');cyl(0,-4,9,13,4.1,'z','#d2cdbf');cyl(0,-4,20,9,3,'z','#cfc7b4');cyl(-7,-4,-10,7,4.2,'x');cyl(8,-4,-10,11,4.3,'x');cyl(0,-9,2,6,3,'y','#d2cdbf');cyl(0,-9,-9,6,4.2,'y');
    for(const s of [-1,1])for(let k=0;k<3;k++)q.box('#eef0f0',3,.12,21,s*(9+k*3.3),2.4,s*-12);const g=new THREE.Group();g.add(q.mesh(paint));return g},
  gps(){const q=bag();q.box('#c79a3a',2.4,3.6,2.4,0,0,0);q.box('#24272c',2.2,.2,2.2,0,-1.9,0);for(let i=0;i<12;i++)q.add(new THREE.CylinderGeometry(.18,.18,.9,8),'#e6e6e2',Math.sin(i*TAU/8)*(i<8?.85:.35),-2.3,Math.cos(i*TAU/8)*(i<8?.85:.35));
    for(const s of [-1,1]){q.beam('#aab0b6',[s*1.2,0,0],[s*8.8,0,0],.14);for(let k=0;k<3;k++){q.box('#14284e',2.15,3.2,.08,s*(3.1+k*2.35),0,0);for(let j=0;j<5;j++)q.box('#6f86b0',2.15,.04,.1,s*(3.1+k*2.35),-1.3+j*.65,0)}}const g=new THREE.Group(),m=q.mesh(paint);m.scale.setScalar(2.1);g.add(m);return g},
  geo(){const q=bag();q.box('#b88a34',3,5,3,0,0,0);q.add(lathe([[0,0],[1.4,.12],[2.4,.45],[3.1,1]],32),'#e9e9e4',3.1,-1.4,0,0,0,-1.9);q.add(lathe([[0,0],[1.4,.12],[2.4,.45],[3.1,1]],32),'#e9e9e4',-3.1,-1.4,0,0,0,1.9);q.beam('#aab0b6',[0,-2.5,0],[0,-4,0],1.2,14);
    for(const s of [-1,1]){q.beam('#aab0b6',[0,0,s*1.5],[0,0,s*20],.2);for(let k=0;k<5;k++){q.box('#101f40',.1,3.4,3.1,0,0,s*(4.6+k*3.3));for(let j=0;j<4;j++)q.box('#4c6596',.13,.05,3.1,0,-1.2+j*.8,s*(4.6+k*3.3))}}const g=new THREE.Group(),m=q.mesh(paint);m.scale.setScalar(1.35);g.add(m);return g}};
const marks=MARKS.filter(m=>m.km<TOTAL).map(m=>({...m,at:F.when(m.km)}));
for(const m of marks)if(m.kind){m.obj=models[m.kind]();m.obj.traverse(o=>{o.castShadow=o.receiveShadow=false});m.obj.visible=false;scene.add(m.obj)}

// ---- Words and controls ----
const shade=T.el('div','shade',null,root),far=T.el('div','far',null,root),head=T.el('div','head',null,root),bigT=T.el('h1','big','3',head),dayB=T.btn('',()=>openDay(cur.day),head,'day'),info=T.el('p','info','',head),unit=T.el('p','unit',`All ${T.tok(P.tokens)} tokens typed on one line, 10 characters an inch and about 4 to a token, run about ${long(TOTAL)}.`,head);
T.el('span','credit',' Town lights from GeoNames, CC BY 4.0.',unit);
const lead=T.el('p','lead',null,head),leadDot=T.el('i','',null,lead),leadN=T.el('b','','',lead),leadK=T.el('span','','',lead);head.insertBefore(lead,unit);lead.style.visibility='hidden';
const headBox={r:0,b:0,key:''};
// Every session's running total by day, so a name can be followed as it grows. The stages keep their own colour.
const grown=(()=>{const n=P.days.length,run=new Map(),of=q=>run.get(q)||run.set(q,new Float64Array(n+1)).get(q),top=[],was=new Float64Array(n),add=new Float64Array(n);
  P.days.forEach((d,i)=>{for(const r of d.rows)of(r.s)[i+1]+=r.t});for(const a of run.values())for(let i=1;i<=n;i++)a[i]+=a[i-1];
  P.days.forEach((d,i)=>{let b=null,v=-1;for(const r of d.rows){const a=run.get(r.s),t=a[i+1]-a[i];if(t>v){v=t;b=r.s}}top.push(b);was[i]=run.get(b)[i];add[i]=v});
  const col=new Map(big.map(b=>[b.s.k,b.color])),rest=new Float64Array(n+1);for(const [q,a] of run)if(!col.has(q))for(let i=0;i<=n;i++)rest[i]+=a[i];
  const rows=big.map(b=>({b,color:b.color,name:T.name(b.s.k),run:run.get(b.s.k)})).sort((a,b)=>b.run[n]-a.run[n]),m=P.sessions.length-NB;
  if(m>0)rows.push({b:null,color:'#c9d2e2',name:m===1?T.name(P.sessions[NB].k):`${m.toLocaleString('en-US')} other sessions`,run:rest});return {top,was,add,col,rows,most:Math.max(...rows.map(q=>q.run[n]))}})();
// The closing picture: the whole line cut up by session, each length growing day by day.
const cutUp=T.el('div','cutup',null,root),cutH=T.el('p','',null,cutUp);T.el('b','','The same line, cut up by session',cutH);const cutD=T.el('span','','',cutH);
for(const q of grown.rows){const b=q.el=T.btn('',()=>q.b?openStage(q.b):openRest(),cutUp);T.el('b','',q.name,b).title=q.name;const w=T.el('i','',null,b);q.bar=T.el('i','',null,w);q.bar.style.background=q.color;q.km=T.el('span','','',b);q.was=''}
const openRest=()=>{const l=P.sessions.slice(NB);T.card({title:l.length===1?T.name(l[0].k):`${l.length.toLocaleString('en-US')} other sessions`,sub:`${T.tok(l.reduce((a,q)=>a+q.t,0))} tokens, ${T.usd(l.reduce((a,q)=>a+q.c,0))} at API prices`,items:l.slice().sort((a,b)=>b.t-a.t).map(q=>[T.name(q.k),q.t,q.c]),close:closed});holdCard()};
let cutOn=false,cutT=0,cutWas=-1;
const grow=(dt,on)=>{if(on!==cutOn){cutOn=on;cutUp.classList.toggle('on',on);cutT=T.reduced?99:0;cutWas=-1}if(!on)return;cutT+=dt;
  const n=P.days.length,long=n<8?6:9,x=n*clamp((cutT-.5)/long,0,1);if(x===cutWas)return;cutWas=x;const i=Math.min(n-1,x|0),f=x-i;
  cutD.textContent=T.date(P.days[i].k,{month:'long'});
  for(const q of grown.rows){const t=lerp(q.run[i],q.run[i+1],f);q.bar.style.transform=`scaleX(${(t/grown.most).toFixed(4)})`;const k=t<=0?'':long(t*KM);if(k!==q.was){q.was=k;q.km.textContent=k}q.el.classList.toggle('none',t<=0)}};
const tag=(cls,fn)=>{const e=fn?T.btn('',fn,far,'tag '+cls):T.el('div','tag '+cls,null,far),b=T.el('b','','',e),s=T.el('span','','',e);e.style.visibility='hidden';let shown=false,tx='',w=0,h=0;
  return {e,text(a,c){if(tx!==a+c){tx=a+c;b.textContent=a;s.textContent=c;w=0}},at(x,y,on=true){if(on!==shown){shown=on;e.style.visibility=on?'visible':'hidden'}if(!on)return;if(!w){w=e.offsetWidth;h=e.offsetHeight}x=clamp(x,8,Math.max(8,vw-w-8));if(cls!=='pt'&&x<headBox.r+10&&y-h/2<headBox.b+8)y=headBox.b+8+h/2;e.style.transform=`translate(${clamp(x,8,Math.max(8,vw-w-8)).toFixed(1)}px,${(y-h/2).toFixed(1)}px)`},get w(){return w}}};
const markTag=tag('mark'),stageTag=tag('stage',()=>stageTag.s&&openStage(stageTag.s)),farTags=[tag('pt'),tag('pt'),tag('pt'),tag('pt')],gapL=T.el('div','gap',null,far),tip=T.el('div','tip','',root);tip.hidden=true;
const tools=T.el('div','tools',null,root),views=['Auto','Tower','Onboard','Chase','Earth'],vb=views.map(v=>[v.toLowerCase(),T.btn(v,()=>setView(v.toLowerCase()),tools)]);
const burn=T.btn('Hold to burn',()=>{},tools,'burn'),again=T.btn('Launch again',()=>{T.close();launch()},tools),snd=T.btn('Sound on',()=>sound(),tools);
const ruler=T.el('div','ruler',null,root),rc=T.el('canvas','',null,ruler),ptr=T.el('div','ptr',null,ruler),ptrT=T.el('b','','',ptr);ruler.tabIndex=0;ruler.setAttribute('role','slider');ruler.setAttribute('aria-label','Flight progress. Each bar is one day of tokens.');ruler.setAttribute('aria-valuemin','0');ruler.setAttribute('aria-valuemax',String(Math.round(TOTAL)));

// ---- Flight state ----
const st={x:-3.4,rate:1,run:true,over:false,overT:0,pow:0,burn:false,slow:false,cy:TOP/2,ch:TIP,shake:0,dust:0};
const cur={day:0,off:false,h:0,seg:F.segs[0]};
let vw=1280,vh=760,view='auto',carded=false,gone=false;
const userCam={az:0,el:0,z:0,idle:9};
const holdCard=()=>{carded=true;root.classList.add('carded')};
const closed=()=>{carded=false;root.classList.remove('carded')};
const openDay=i=>{const d=P.days[i];if(!d)return;const go=j=>()=>openDay(j);T.card({title:T.date(d.k,{weekday:'long',month:'long'}),sub:`${T.tok(d.t)} tokens, ${T.usd(d.c)} at API prices. About ${dist(d.t*KM)} of line.`,items:T.sessionItems(d),prev:i>0?go(i-1):null,next:i<P.days.length-1?go(i+1):null,close:closed});holdCard()};
const openStage=b=>{T.sessionCard(b.s,closed);holdCard()};
const pace=t=>{const v=t*KM/24;return v<.001?`${Math.max(1,Math.round(v*1e5))} cm an hour`:v<.05?`${Math.round(v*1e3)} m an hour`:`${v<10?v.toFixed(1):Math.round(v).toLocaleString('en-US')} km/h`};
const launch=(x=-3.4)=>{st.x=x;st.over=false;st.overT=0;st.run=true;clearSmoke();st.pow=x>0?powerAt(x):0;st.vent=0;userCam.az=userCam.el=userCam.z=0;if(view==='earth'||view==='free')setView('auto');cutTo=true;settle()};
const jump=x=>{x=clamp(x,-3.4,END);clearSmoke();st.x=x;st.over=x>=END-.01;st.overT=0;st.run=st.run||!T.reduced;st.pow=powerAt(x);cutTo=true;settle()};
const powerAt=x=>{if(x<-1.75||x>=END)return 0;if(x<0)return ss(-1.75,-.5,x)*.75;const s=F.seg(x),h=F.height(x),low=1-ss(60,160,h);let p=s.off?0:clamp(Math.sqrt(P.days[s.day].t/F.max)*1.08-.05,0,1);p=Math.max(p,low);
  for(const b of big){const d=x-b.sep;if(d>-.25&&d<.75)p=0}return p};
const lowest=x=>{let i=0;while(i<NB-1&&x>=big[i].sep)i++;return i};
const settle=()=>{const b=big[lowest(st.x)];st.cy=(b.y+TIP)/2;st.ch=TIP-b.y};

// ---- Cameras. Every shot is an angle, a distance and a point to look at, so any two can be blended and any can be dragged. ----
const G={az:0,el:0,d:100,x:0,y:0,z:0,fov:40,roll:0},A={...G},B={...G},V={...G};let blend=1,blendT=1,cutTo=true,shotI=-1,tall=false;
const orb=(o,az,el,d,y,fov,off=0,roll=0)=>{const a=az*D2R;o.az=az;o.el=el;o.d=d;o.x=Math.sin(a)*off;o.z=-Math.cos(a)*off;o.y=y;o.fov=fov;o.roll=roll;return o};
// A camera standing on the ground at compass az, distance d and height y, looking at height ly above the rocket's foot
const ground=(o,az,d,y,ly,fov,lx=0,lz=0)=>{const a=az*D2R,px=Math.sin(a)*d-lx,py=y-cur.h*1e3-ly,pz=-Math.cos(a)*d-lz,l=Math.hypot(px,py,pz);o.az=Math.atan2(px,-pz)/D2R;o.el=Math.asin(py/l)/D2R;o.d=l;o.x=lx;o.y=ly;o.z=lz;o.fov=fov;o.roll=0;return o};
const homeEl=h=>clamp(Math.acos(RE/(RE+h))/D2R*.83+3,7,72);
const dolly=()=>tall?1.2:1;
const seen=h=>(h+2*RE)*1e3;       // metres from the far side of the Earth to the rocket
const earthCam=(o,az,full)=>{const h=Math.max(cur.h,1),fov=30,span=seen(h)*(tall?2.25:1.35),side=full,ext=side?MOON/(vw>760?.70:.86)*1e3/(vw/vh):span;
  orb(o,az,4,Math.max(ext,7.5e6)/2/Math.tan(fov*D2R/2)*1.02,full?MOON*1e3*(vw>760?.62:.5)-cur.h*1e3:-seen(h)/2+(tall?span*.045:0),fov,0,side?90:0);return o};
const LIB={
  wide:(o,u)=>ground(o,310,352-u*5,WY+3.2,tall?22:7,tall?48:34),
  bells:(o,u)=>ground(o,292,33-u*1.5,-3.2,-3.6,46),
  low:(o,u)=>ground(o,322,118,GY+1.6,lerp(26,46,ss(0,5,u)),tall?74:62),
  tower:(o,u)=>ground(o,300,92,GY+104,lerp(TOP*.50,-6,ss(0,6,u)),tall?74:62),
  rise:(o,u)=>orb(o,352-u*2.6,lerp(4,15,ss(0,9,u)),225*dolly(),TOP*.30,46),
  board:(o,u)=>{const b=big[Math.max(lowest(st.x),0)];return orb(o,118+u*1.2,84,TIP-b.y-2,b.y-6,tall?88:76,b.r+3.2+1.6)},
  drop:(o,u)=>{const i=Math.min(NB-1,lowest(st.x+1.6)),b=big[Math.max(1,i)];return orb(o,126+u*1.5,83,Math.min(46,TIP-b.y-4),b.y-9,tall?84:72,b.r+4.4)},
  limb:(o,u)=>orb(o,206+u*1.6,Math.min(24,homeEl(cur.h)*.8),2.15*st.ch*dolly(),st.cy-st.ch*.12,46),
  home:(o,u)=>orb(o,42-u*1.8,homeEl(cur.h),2.0*st.ch*dolly(),st.cy-st.ch*.16,51),
  glare:(o,u)=>orb(o,295+u*1.7,1.2,1.95*st.ch*dolly(),st.cy-st.ch*.12,46),
  bright:(o,u)=>orb(o,150+u*2,8,1.8*st.ch*dolly(),st.cy-st.ch*.10,44),
  moon:(o,u)=>orb(o,200-u*.35,-87.3,760*dolly(),st.cy,lerp(tall?13:9,tall?10:7.4,ss(0,6,u))),
  below:(o,u)=>orb(o,214+u*1.5,-38,1.9*st.ch*dolly(),st.cy-st.ch*.30,54)};
// The broadcast: cuts are pinned to what is happening, then filled with a turn through the other angles.
const cuts=[];{const add=(t,n)=>cuts.push({t,n});add(-9,'wide');add(-1.55,'bells');add(.15,'low');const t1=F.when(.045),t2=F.when(.33),t3=F.when(26),t4=F.when(105);add(t1,'tower');add(t2,'rise');add(t3,'board');add(t4,'limb');
  const ev=[];for(const m of marks)if(m.at>t4+2&&m.kind)ev.push([m.at-1.9,m.kind==='iss'?'limb':'home',4.2]);big.forEach((b,i)=>{if(b.sep<1e8&&b.sep>t4)ev.push([b.sep-1.3,i%2?'drop':'home',i%2?4.4:4.8])});
  ev.push([END-5.2,'moon',5.4]);ev.sort((a,b)=>a[0]-b[0]);const turn=['home','bright','below','limb','glare','board'];let t=t4,k=0;
  for(const [a,n,l] of ev){let s=Math.max(t4+5.5,t);if(t===t4&&a>t+4)t=Math.min(a,t4+5.5);while(a-t>3.4){add(t,turn[k++%turn.length]);t+=a-t>11?6:(a-t)/Math.max(1,Math.round((a-t)/5.5))+1e-3}add(Math.max(t,a),n);t=Math.max(t,a)+l}
  cuts.sort((a,b)=>a.t-b.t)}
const shotAt=x=>{let i=cuts.length-1;while(i>0&&cuts[i].t>x)i--;return i};
const free={...G};
const aim=(o,dt)=>{const x=st.x,u=Math.max(0,T.reduced?1.5:x);
  if(st.over&&view==='auto')return earthCam(o,204+Math.min(20,st.overT*.25),true);
  if(view==='auto'){const i=shotAt(x);if(i!==shotI){shotI=i;cutTo=true}return LIB[cuts[i].n](o,T.reduced?1.5:x-cuts[i].t)}
  if(view==='tower'){if(cur.h<.045)return x<0?LIB.wide(o,0):LIB.low(o,x);if(cur.h<3){LIB.tower(o,x-F.when(.045));o.fov=Math.min(o.fov,2*Math.atan(150/o.d)/D2R);return o}return orb(o,268,-72,lerp(300,700,ss(3,60,cur.h)),st.cy,lerp(34,15,ss(3,60,cur.h)))}
  if(view==='onboard')return LIB.board(o,0);
  if(view==='earth')return earthCam(o,206+(T.reduced?0:Math.sin(clock*.05)*4),false);
  if(view==='free'){Object.assign(o,free);o.y+=st.cy;return o}
  if(cur.h<.35)return orb(o,322,5+cur.h*20,240*dolly(),TOP*.32,46);
  return orb(o,206+(T.reduced?0:Math.sin(clock*.11)*16),Math.min(homeEl(cur.h),66),2.1*st.ch*dolly(),st.cy-st.ch*.14,46)};
const setView=(v,quick)=>{Object.assign(A,G);const far_=G.d>3e5;view=v;userCam.az=userCam.el=userCam.z=0;shotI=-1;const big_=v==='earth'||far_;blendT=big_?2.6:1.1;blend=quick||T.reduced?1:0;cutTo=false;for(const [k,b] of vb)b.setAttribute('aria-pressed',k===(v==='free'?'chase':v))};
let clock=0;
const eyeP=new THREE.Vector3(),look=new THREE.Vector3(),upV=new THREE.Vector3(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3();
const spot=(o,out)=>{const a=o.az*D2R,e=o.el*D2R,c=Math.cos(e)*o.d;return out.set(o.x+Math.sin(a)*c,o.y+Math.sin(e)*o.d,o.z-Math.cos(a)*c)};
const near180=(a,b)=>{let d=(b-a)%360;if(d>180)d-=360;if(d<-180)d+=360;return a+d};
const camera=dt=>{
  aim(B,dt);if(cutTo){blend=1;cutTo=false;if(view==='auto'&&!st.over)userCam.az=userCam.el=userCam.z=0}
  if(blend<1){blend=Math.min(1,blend+dt/blendT);const k=ss(0,1,blend),e=k;// Most of a huge pull-back is empty space, so hurry through that part and take the time at the far end
    const far_=Math.log(B.d/A.d),ed=far_>5?1-(1-blend)**2.8:far_<-5?blend**2.8:e;const fd=Math.exp(lerp(Math.log(A.d),Math.log(B.d),ed)),q=Math.abs(B.d-A.d)>1e5?clamp((fd-A.d)/(B.d-A.d),0,1)**(far_>5?1.7:1):e;
    G.az=lerp(A.az,near180(A.az,B.az),ed);G.el=lerp(A.el,B.el,ed);G.d=fd;G.x=lerp(A.x,B.x,q);G.y=lerp(A.y,B.y,q);G.z=lerp(A.z,B.z,q);G.fov=lerp(A.fov,B.fov,e);G.roll=lerp(A.roll,B.roll,ed)}else Object.assign(G,B);
  Object.assign(V,G);V.az+=userCam.az;V.el=clamp(V.el+userCam.el,-88,87);V.d*=Math.exp(userCam.z);
  spot(V,eyeP);look.set(V.x,V.y,V.z);
  const minY=WY+1.4-cur.h*1e3;if(eyeP.y<minY&&V.d<2e4)eyeP.y=minY;
  if(st.shake>0&&!T.reduced&&V.d<2000){const k=st.shake*V.d*.0035;tmp.set(Math.sin(clock*31)+Math.sin(clock*47.3),Math.sin(clock*37.7)+Math.sin(clock*53.1),Math.sin(clock*41.9)).multiplyScalar(k*.35);eyeP.add(tmp);look.addScaledVector(tmp,.6)}
  const zoom=1+(T.reduced?0:st.dust*.10),fov=Math.min(110,V.fov*(V.d<2e4?zoom:1));
  cam.fov=fov;cam.aspect=vw/vh;cam.near=Math.max(.4,Math.min(V.d*.02,30));cam.far=4e4;cam.up.set(0,1,0);cam.position.copy(eyeP);cam.lookAt(look);if(V.roll)cam.rotateZ(V.roll*D2R);cam.updateProjectionMatrix();
  // Shift the picture so the rocket stands clear of the words
  const f=1-ss(2e5,3e6,V.d),sx=tall?.04:.17,sy=tall?-.24:-.02;const end=st.over&&view==='auto'?ss(.1,.8,blend)*(1-f):0,ey=1-2*Math.max(headBox.b+82,vh*(vh>900?.42:.34))/vh;   // the closing line lies just under the words
  cam.projectionMatrix.elements[8]-=tall?lerp(-.42*(1-end),sx,f):sx*(view==='earth'?1:f);cam.projectionMatrix.elements[9]-=sy*f+ey*end;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld()};
const project=(v,out)=>{out.copy(v).project(cam);const ok=tmp2.copy(v).sub(cam.position).dot(tmp3.set(0,0,-1).applyQuaternion(cam.quaternion))>0;out.x=(out.x*.5+.5)*vw;out.y=(.5-out.y*.5)*vh;return ok},tmp3=new THREE.Vector3(),pj=new THREE.Vector3();

// ---- Smoke, ice and passing things, stepped each frame ----
let emitT=0,emitP=0,emitV=0;
const trA=(towerAz-14)*D2R,trX=Math.sin(trA),trZ=-Math.cos(trA);
const smoke=(dt,dh,scroll)=>{
  const x=st.x,h=cur.h,floor=GY-h*1e3,rr=R_,b=big[lowest(x)],fy=b.y+b.exit;
  if(dt>0){
    if(x>-2.7&&h<.5){const q=ss(-2.7,-1.4,x)*(1-ss(.12,.5,h));emitT+=dt*q*46;while(emitT>1){emitT--;const s=rr()<.5?-1:1,hot=x>-1.7,v=(hot?30:13)*(.55+rr()*.8),d=hot?18+rr()*60:12+rr()*20,sp=(rr()-.5)*(hot?1.1:.8);
        puff(0,trX*s*d-trZ*sp*8,floor+1+rr()*4,trZ*s*d+trX*sp*8,trX*s*v-trZ*sp*v*.8,1.5+rr()*(hot?6:3),trZ*s*v+trX*sp*v*.8,3.5+rr()*3,(hot?17:10)+rr()*15,13+rr()*9,.8+rr()*.2)}
      if(x>-1.6&&h<.12){emitP+=dt*13;while(emitP>1){emitP--;const a=rr()*TAU,v=16+rr()*22;puff(0,Math.sin(a)*13,floor+2+rr()*3,Math.cos(a)*13,Math.sin(a)*v,2+rr()*5,Math.cos(a)*v,3.5,13+rr()*11,11+rr()*7,.75)}}}
    // The column it climbs on
    if(x>0&&h>.03&&h<45){const thin=1-ss(16,45,h);emitP+=dt*(h<1?30:24);while(emitP>1){emitP--;const a=rr()*TAU,s=2.5+rr()*2;puff(1,Math.sin(a)*s,fy-46-rr()*Math.max(8,scroll*dt*2),Math.cos(a)*s,Math.sin(a)*(3+rr()*4),-26-rr()*18,Math.cos(a)*(3+rr()*4),5+rr()*2,(15+rr()*12)*(1+ss(2,30,h)*1.4),7+rr()*4,.62*thin)}}
    if(x<.6){emitV+=dt*9;while(emitV>1){emitV--;const a=rr()*TAU,k=rr(),y=TOP*(.2+.7*k),R=5.2;puff(2,Math.sin(a)*R,y,Math.cos(a)*R,Math.sin(a)*2+1.2,-1.6-rr()*2,Math.cos(a)*2+.6,.7,3+rr()*2.4,1.8+rr()*1.4,.16)}}}
  const near0=x<-1.7;
  let n=0;for(let i=0;i<NS;i++){if(!(sm.a[i]<sm.life[i])||!sm.life[i])continue;const j=i*3,k=sm.kind[i];sm.a[i]+=dt;const a=sm.a[i],drag=Math.exp(-dt*(k===3?.25:.55));
    sm.v[j]*=drag;sm.v[j+2]*=drag;sm.v[j+1]=sm.v[j+1]*drag+(k===0?1.9:k===1?1.2:0)*dt;
    sm.p[j]+=sm.v[j]*dt;sm.p[j+2]+=sm.v[j+2]*dt;sm.p[j+1]+=sm.v[j+1]*dt-(k===3?0:k===1?scroll*dt:dh*1e3);
    const s=lerp(sm.s0[i],sm.s1[i],1-Math.exp(-a*(k===3?1.6:.5)));if(k===0&&sm.p[j+1]<floor+s*.42)sm.p[j+1]+=(floor+s*.42-sm.p[j+1])*Math.min(1,dt*4);
    if(k<2&&sm.p[j+1]<-5200){sm.life[i]=0;continue}
    n++;sm.rot[i]+=sm.spin[i]*dt;sm.key[i]=(sm.p[j]-eyeP.x)**2+(sm.p[j+1]-eyeP.y)**2+(sm.p[j+2]-eyeP.z)**2}
  // Far puffs first. The order barely changes between frames, so an insertion sort is quick.
  const o=sm.ord;for(let i=1;i<NS;i++){const v=o[i],kv=sm.life[v]?sm.key[v]:-1;let j=i-1;while(j>=0&&(sm.life[o[j]]?sm.key[o[j]]:-1)<kv){o[j+1]=o[j];j--}o[j+1]=v}
  let c=0;const A_=smA.array,B_=smB.array;for(let q=0;q<NS;q++){const i=o[q],a=sm.a[i],l=sm.life[i];if(!l||a>=l)continue;const j=i*3,k=sm.kind[i],s=lerp(sm.s0[i],sm.s1[i],1-Math.exp(-a*(k===3?1.6:.5))),al=sm.den[i]*ss(0,k===3?.05:.25,a)*(1-ss(l*.45,l,a))*ss(2,14+s*.5,Math.sqrt(sm.key[i])-s*.55);if(al<.004)continue;
    const w=c*4;A_[w]=sm.p[j];A_[w+1]=sm.p[j+1];A_[w+2]=sm.p[j+2];A_[w+3]=s;B_[w]=sm.rot[i];B_[w+1]=sm.tile[i];B_[w+2]=al;
    B_[w+3]=k===3?-1:k===0?.45+.55*ss(-.9,.9,(sm.p[j]*sun.x+sm.p[j+2]*sun.z)/70+(sm.p[j+1]-floor)/60-.4):1;c++}
  smG.instanceCount=c;smM.visible=c>0;smA.needsUpdate=smB.needsUpdate=true;
  smA.updateRange.count=smB.updateRange.count=Math.max(4,c*4)};
const burst=(y,r0,n=22)=>{for(let i=0;i<n;i++){const a=R_()*TAU,v=14+R_()*34;puff(3,Math.sin(a)*r0,y+(R_()-.5)*2,Math.cos(a)*r0,Math.sin(a)*v,(R_()-.6)*9,Math.cos(a)*v,.8,12+R_()*10,.35+R_()*.45,.05)}};

// ---- Drawing: everything into one bright-light picture, then a glow, then a film-like finish ----
const mkRT=(o={})=>keep(new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,...o}));
const main=keep(new THREE.WebGLMultisampleRenderTarget(4,4,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}));main.samples=4;
const mirrorRT=mkRT({depthBuffer:true}),mips=[0,1,2,3,4,5].map(()=>mkRT()),rises=[0,1,2,3,4].map(()=>mkRT());U.mirror.value=mirrorRT.texture;
const downM=shader(DOWN,{t:{value:null},px:{value:new THREE.Vector2()},first:{value:0}}),upM=shader(UPS,{t:{value:null},px:{value:new THREE.Vector2()},k:{value:1}},{blending:THREE.CustomBlending,transparent:true,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}),
  finM=shader(FINISH,{t:{value:main.texture},b:{value:mips[0].texture},expo:{value:1},time:U.time,bloom:{value:.5},res:{value:new THREE.Vector2()}});
r.autoClear=false;r.setClearColor(0,0);
const mcam=new THREE.PerspectiveCamera();
const draw=()=>{
  if(T.still)return;
  const e=cam.projectionMatrix.elements,P0=e[0],P5=e[5];U.lens.value.set(1/P0,1/P5,e[8],e[9]);U.look.value.setFromMatrix4(cam.matrixWorld);
  U.eye.value.set(eyeP.x/1e3,cur.h+(eyeP.y-WY)/1e3,eyeP.z/1e3);{const e=U.eye.value;U.alt.value=(e.x*e.x+e.y*e.y+e.z*e.z+2*RE*e.y)/(Math.hypot(e.x,e.y+RE,e.z)+RE)}U.pix.value=2/P5/main.height;
  const local=V.d<4e4,low=cur.h<.25&&eyeP.y-WY+cur.h*1e3<160&&local;U.mirrorOn.value=low?1:0;
  if(low){const yw=WY-cur.h*1e3;mcam.copy(cam);mcam.position.set(eyeP.x,2*yw-eyeP.y,eyeP.z);mcam.up.set(0,1,0);tmp.set(look.x,2*yw-look.y,look.z);mcam.lookAt(tmp);mcam.projectionMatrix.copy(cam.projectionMatrix);mcam.projectionMatrix.elements[9]*=-1;mcam.projectionMatrixInverse.copy(mcam.projectionMatrix).invert();mcam.updateMatrixWorld();
    fl.u.cam_.value.copy(mcam.position);basis(mcam);r.setRenderTarget(mirrorRT);r.clear();r.render(scene,mcam);r.shadowMap.autoUpdate=false}
  fl.u.cam_.value.copy(eyeP);basis(cam);
  screen.material=skyMat;r.setRenderTarget(main);r.clear();r.render(passes,flatCam);
  if(local)r.render(scene,cam);r.shadowMap.autoUpdate=true;
  downM.uniforms.t.value=main.texture;downM.uniforms.first.value=1;downM.uniforms.px.value.set(1/main.width,1/main.height);pass(downM,mips[0]);downM.uniforms.first.value=0;
  for(let i=1;i<mips.length;i++){downM.uniforms.t.value=mips[i-1].texture;downM.uniforms.px.value.set(1/mips[i-1].width,1/mips[i-1].height);pass(downM,mips[i])}
  for(let i=mips.length-1;i>0;i--){upM.uniforms.t.value=mips[i].texture;upM.uniforms.px.value.set(1/mips[i].width,1/mips[i].height);upM.uniforms.k.value=[0,.75,.85,.9,.9,.8][i];pass(upM,mips[i-1])}
  pass(finM,null)};
const basis=c=>{smU.cr.value.setFromMatrixColumn(c.matrixWorld,0);smU.cu.value.setFromMatrixColumn(c.matrixWorld,1);fkU.right.value.copy(smU.cr.value);fkU.cam_.value.copy(c.position)};

// ---- Each frame ----
const sunCol=new THREE.Color(),X3=new THREE.Vector3(),prevSep=big.map(()=>false);let lastHead='',dayN=-1;
const world=dt=>{
  const x=st.x,h=cur.h,H=h*1e3,s=cur.seg;
  // Light changes on the way up: orange through all that dawn air, then white
  const t=through(Math.max(.02,h),sun.y+Math.min(.05,h*.004),24),up=ss(1,60,h);
  sunCol.setRGB(t[0],t[1],t[2]);sunL.color.copy(sunCol);sunL.intensity=lerp(7.5,1.75,ss(.4,16,h));sunL.position.copy(sun).multiplyScalar(300).y+=TOP*.4;sunL.target.position.set(0,TOP*.4,0);
  hemi.color.setRGB(lerp(.30,.012,up),lerp(.42,.016,up),lerp(.66,.028,up));hemi.groundColor.setRGB(lerp(.22,.10,up),lerp(.17,.15,up),lerp(.15,.24,up));hemi.intensity=lerp(1.25,1.1,up)*lerp(1,.5,ss(3e3,6e4,h));
  scene.environment=envs[h>30?1:0].texture;const ei=h>30?lerp(.4,.9,ss(30,90,h))*lerp(1,.6,ss(3e3,6e4,h)):lerp(.75,.4,ss(5,30,h));for(const m of [paint,metal,matt,...big.map(b=>b.mat)])m.envMapIntensity=ei*(m===matt?.5:1);
  const fk_=1-ss(.02,.6,h);if(h<2){flood.intensity=1.15*fk_;flood.color.setRGB(1,.96,.88);flood.position.set(-60,30,-70)}else{flood.intensity=.30*ss(30,120,h);flood.color.setRGB(.55,.72,1);flood.position.copy(eyeP).normalize().multiplyScalar(100).y+=50}flood.target.position.set(0,50,0);   // lamps on the pad, then blue Earthlight
  lamps.opacity=fk_;
  // Pad falls away
  pad.visible=h<9;pad.position.y=-H;for(let i=0;i<armUp.length;i++)armUp[i].rotation.y=-1.75*ss(-1.2+i*.12,.7+i*.12,x);
  birds.x.value=Math.max(0,x+1.7);birds.x.value=x<-1.7?0:x+1.7;
  // Stages
  const low=lowest(x);big.forEach((b,i)=>{const q=x-b.sep;b.g.visible=q<13;if(q<=0){b.g.position.set(0,b.y,0);b.g.rotation.set(0,0,0);if(b.fins)for(const f of b.fins)f.rotation.x=0}
    else{const e=Math.max(0,q-.25);b.g.position.set(.22*e*e,b.y-(2.2*q+3.4*q*q+.55*q*q*q),.12*e*e);b.g.rotation.set(.018*e*e+.02*e,.05*e,-.034*e*e-.02*e);if(b.fins)for(const f of b.fins)f.rotation.x=ss(.7,2,q)*1.45}
    if(q>0&&!prevSep[i]&&q<.5&&dt>0){burst(b.y+b.len,big[i+1].r);clunk()}prevSep[i]=q>0});
  const b=big[low],lit=st.pow;
  b.hotMat.color.setRGB(9*lit,3.6*lit,1.1*lit);for(const o of big)if(o!==b)o.hotMat.color.setRGB(.10*Math.max(0,1-(x-o.sep)*.4),.02,0);
  // Fire
  const open=ss(6,110,h),r0=low===0?4.4:low===NB-1?1.9:b.r*.62,pw=clamp(lit,0,1.45);fl.m.visible=pw>.02;
  const len=lerp(lerp(26,84,Math.min(1.2,pw)),lerp(60,(tall?200:230),Math.min(1.2,pw)),open),rad=lerp(r0*4.6,r0*(low===0?6.5:9.5),open)*lerp(.6,1,Math.min(1,pw));
  fl.u.at.value.set(0,b.y+b.exit+.3,0);fl.u.r0.value=r0;fl.u.len.value=len;fl.u.rad.value=rad;fl.u.open.value=open;fl.u.power.value=lerp(.35,1.25,Math.min(1,pw))*(1+.07*Math.sin(clock*43)*Math.sin(clock*29))*lerp(1,.8,open);fl.u.floor_.value=GY-H;
  fl.m.position.copy(fl.u.at.value);fl.m.scale.set(rad,len,rad);
  fireL.position.set(0,b.y+b.exit-lerp(16,4,open),0);fireL.intensity=pw*lerp(16,3,open)*(1+.12*Math.sin(clock*51));fireL.color.setRGB(1,lerp(.44,.62,open),lerp(.14,.42,open));
  smU.fireAt.value.set(0,b.y+b.exit-lerp(18,6,open),0);smU.fire.value=pw*lerp(13,1.2,open);smU.floor_.value=GY-H;
  smU.sunCol.value.set(t[0],t[1],t[2]).multiplyScalar(lerp(7.5,2.2,ss(.4,20,h)));smU.sky.value.set(.20,.29,.46).multiplyScalar(lerp(1.05,.12,up));smU.low.value.set(.16,.13,.12).multiplyScalar(lerp(1,.3,up));
  // The typed line keeps to the left of the rocket, always turned to you
  const az=V.az*D2R,flat_=Math.abs(V.el)>60;const lx=Math.cos(az),lz=Math.sin(az),off=b.r+5.4;tape.m.position.set(lx*off,TIP-1,lz*off);tape.m.rotation.y=Math.atan2(Math.sin(az),-Math.cos(az));tape.u.head.value=headAt(x);tape.u.dim_.value=V.el<-60?0:.94;{const q=r.getPixelRatio();tape.u.hb.value.set((headBox.r+14)*q,(vh-headBox.b-8)*q,46*q)}tape.u.glow.value=lerp(2.6,1.15,up);tape.m.visible=V.d<4e4;
  // Specks
  const sp=st.scroll,fa=fkA.array;fkU.len.value=T.reduced?0:sp*.055;const icy=1-ss(4,20,h),kq=x<-1.6?0:1;for(let i=0;i<NF;i++){const ice=i<60;fk.y[i]-=(ice?sp+30*icy:sp*1.25)*dt;if(fk.y[i]<-130)fk.y[i]+=260;fa[i*4]=fk.x[i];fa[i*4+1]=fk.y[i]+(ice?TOP*.4:st.cy);fa[i*4+2]=fk.z[i];fa[i*4+3]=ice?fk.s[i]*lerp(0,1,icy)*kq*(x<9?1:ss(16,9,x)):fk.s[i]*ss(20,120,h)}
  fkA.needsUpdate=true;fkU.pw.value=1.1/(vh*Math.min(2,devicePixelRatio))/cam.projectionMatrix.elements[5]*1.6;const fc=lerp(1.3,.8,up);fkU.col.value.set(fc*lerp(t[0]*3,1,up),fc*lerp(t[1]*3,.95,up),fc*lerp(t[2]*4,.9,up));
  // Passing things
  let shown=null;for(const m of marks){const q=x-m.at,win=m.kind?3.6:2.2;if(m.obj){m.obj.visible=q>-4&&q<(m.kind==='jet'?2.6:4.5)&&Math.abs(V.el)<(m.kind==='jet'?50:80)&&V.d<4e4;if(m.obj.visible){m.obj.scale.setScalar(ss(-2.6,-.7,q)+1e-3);const a=(V.az-userCam.az)*D2R,rx=-Math.cos(a),rz=-Math.sin(a),bx=-Math.sin(a),bz=Math.cos(a),k=m.kind,side=tall?(k==='iss'?-46:-24):(k==='iss'?-84:k==='jet'?-90:-52),dep=k==='iss'?120:k==='jet'?150:20;
        m.obj.position.set(rx*side+bx*dep,st.cy+(k==='iss'?-26:k==='jet'?-40:tall?10:-14)-q*(k==='iss'?26:k==='jet'?7:24),rz*side+bz*dep);if(k==='jet'){m.obj.rotation.set(0,-a+1.15,0);m.obj.position.x+=rx*q*85;m.obj.position.z+=rz*q*85}else m.obj.rotation.set(.35+q*.03,-a+(k==='iss'?.5:.9)+q*.07,k==='iss'?.18:.5)}}
    if(q>-1.7&&q<win-.6&&!shown&&(!m.obj||m.obj.visible))shown=m}
  const sepi=big.find(b=>x>b.sep-.3&&x<b.sep+4);
  if(shown&&V.d<4e4&&!st.over&&!(sepi&&!shown.obj)){markTag.text(shown.name,`${shown.km.toLocaleString('en-US')} km`);if(shown.obj){const ok=project(shown.obj.position,pj);markTag.at(tall?Math.min(pj.x-markTag.w/2,vw*.405-markTag.w):pj.x-markTag.w/2,pj.y+(shown.kind==='iss'?74:58)*(vh/760),ok&&pj.y>(tall?250:190)&&pj.y<vh-120)}else{X3.set(0,st.cy-(x-shown.at)*34,0);const ok=project(X3,pj);markTag.at(pj.x-(tall?vw*.34:210)-markTag.w*.5,pj.y,ok&&pj.y>(tall?270:200)&&pj.y<vh-130)}}else markTag.at(0,0,false);
  if(sepi&&V.d<4e4){stageTag.s=sepi;stageTag.text(T.name(sepi.s.k),`${T.tok(sepi.s.t)} tokens, last used ${T.date(sepi.lastDay,{month:'long'})}`);X3.set(0,(sepi.len-4)/2,0).applyMatrix4(sepi.g.matrixWorld);const ok=project(X3,pj);const right=vw-(tall?16:300),lx=pj.x+(tall?26:70);stageTag.at(lx+stageTag.w>right?pj.x-stageTag.w-(tall?20:120):lx,tall?vh-182:clamp(pj.y,150,vh-130),ok)}else stageTag.at(0,0,false);
  // Seen from afar: name the dots
  const farK=ss(3e6,2.4e7,V.d);if(farK>.5&&!(st.over&&view==='auto'&&blend<.8)){const lab=(i,y,a,c,dy=0)=>{X3.set(0,y*1e3-H,0);const ok=project(X3,pj);farTags[i].text(a,c);const side=V.roll>45;farTags[i].at(side?pj.x-farTags[i].w/2:pj.x+22,side?pj.y+dy:pj.y,ok&&pj.y>60&&pj.y<vh-60)};const full=st.over&&view==='auto';
      lab(0,-RE,'Earth','',34);if(RE*1e3/V.d/Math.tan(V.fov*D2R/2)*vh/2>44)farTags[0].at(0,0,false);lab(1,h,full?'Your line ends here':T.date(P.days[cur.day].k),full?long(h):'',-34);if(full)lab(2,MOON,'The Moon',`${MOON.toLocaleString('en-US')} km`,40);else farTags[2].at(0,0,false);
      // What is left between your line and the Moon
      gapL.hidden=!full;if(full){X3.set(0,0,0);project(X3,pj);const x0=pj.x,y0=pj.y;X3.set(0,(MOON-MOON_R*2-h)*1e3,0);project(X3,pj);const dx=pj.x-x0,dy=pj.y-y0,l=Math.hypot(dx,dy);gapL.style.width=Math.max(0,l-10).toFixed(1)+'px';gapL.style.transform=`translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px) rotate(${Math.atan2(dy,dx).toFixed(4)}rad) translate(8px,0)`;
        farTags[3].text(`${about(MOON-h)} km`,'still to go');farTags[3].at(V.roll>45?Math.max((x0+pj.x)/2-farTags[3].w/2,Math.max(8,x0-farTags[1].w/2)+farTags[1].w+18):x0+22,V.roll>45?y0-34:(y0+pj.y)/2)}else farTags[3].at(0,0,false)}
  else{gapL.hidden=true;for(const f of farTags)f.at(0,0,false)}
  grow(dt,farK>.9&&st.over&&view==='auto'&&blend>.8);
  // Sky settings
  U.time.value=clock%600;U.wide.value=clamp(V.d/1e3/6e4+h/6e4,0,1.4)+1;U.near.value=(eyeP.y/1e3+h)<60?1:0;U.reach.value=(V.d>1e7||h>9000)?1:0;U.line.value=x>0?Math.max(0,V.d>2e4?h:h-14):0;U.lineGlow.value=V.d>2e4?2.6:.55;U.starGain.value=lerp(.25,1.15,ss(20,90,h))*lerp(1,1.7,farK);U.fire.value=h<.4?pw*3:0;U.pole.value.x=h<.9?(TIP-GY)/1e3/Math.tan(SUN_EL*D2R):0;U.moonGain.value=1.5;
  finM.uniforms.expo.value=lerp(.60,.86,up);finM.uniforms.bloom.value=lerp(.16,.26,up)};
const frame=(dt,t)=>{
  if(gone)return;clock+=dt;if(baked<2)bake();
  const want=!st.run?0:st.x<0?1:st.burn?3.1:st.slow?.3:1;st.rate+=(want-st.rate)*Math.min(1,dt*5);const step_=dt*st.rate;
  const h0=F.height(st.x);if(!st.over){st.x=Math.min(END,st.x+step_);if(st.x>=END){st.over=true;st.overT=0;Object.assign(A,G);if(view==='auto'){blend=T.reduced?1:0;blendT=4.4;shotI=-1}}}else st.overT+=dt;
  const h=cur.h=F.height(st.x),dh=h-h0;cur.seg=F.seg(st.x);cur.day=cur.seg.day;cur.off=cur.seg.off&&st.x>0;
  const pw=st.over?0:powerAt(st.x)+(st.burn&&st.x>0?.35:0);st.pow+=(pw-st.pow)*Math.min(1,step_*(pw>st.pow?7:4.5)+(dt?1e-9:0));
  const v=dt>0?dh*1e3/Math.max(dt,1e-4):0;st.scroll=st.x<=0?0:Math.min(Math.max(v,0),lerp(170,46+120*st.pow,ss(60,160,h))*(st.over?0:1))+(st.over?6:0);
  if(h>60)st.scroll=st.over?5:(10+120*st.pow)*Math.max(.15,st.rate);
  const b=big[lowest(st.x)];st.cy+=((b.y+TIP)/2-st.cy)*Math.min(1,step_*1.3);st.ch+=(TIP-b.y-st.ch)*Math.min(1,step_*1.3);
  st.shake=st.pow*lerp(1,.16,ss(2,60,h))*(st.x<-1.5?0:1);st.dust+=((st.burn?1:0)-st.dust)*Math.min(1,dt*3);
  userCam.idle+=dt;
  camera(dt);world(dt);smoke(step_,dh,st.scroll);draw();words();if(audio)hum()};

let leadD=-1,leadS='';
const words=()=>{
  const x=st.x,h=cur.h;let a,d='',i='';
  if(x<0){a=String(Math.min(3,Math.ceil(-x)));d='';i=`Day one is ${T.date(P.days[0].k,{month:'long'})}.`}
  else if(st.over){a=long(TOTAL);const m=TOTAL/MOON,e=TOTAL/40075;i=TOTAL<2000?`${likened(TOTAL)}. This view is to scale, ${TOTAL<700?'so your line is too short to see':'so your line is hard to see'}.`:m>=1?`${m.toFixed(1)} times as far as the Moon, and ${e.toFixed(1)} times around the Earth. This view is to scale.`:`About ${Math.round(m*100)}% of the way to the Moon, or ${e<1?`${Math.round(e*100)}% of the way`:`${e.toFixed(1)} times`} around the Earth. This view is to scale.`}
  else{a=dist(h);const g=cur.seg;if(cur.off){d=T.date(Math.min(g.from+Math.floor((x-g.t0)/(g.t1-g.t0)*g.n),g.from+g.n-1),{weekday:'long',month:'long'});i='No tokens, so it coasts.'}else{const y=P.days[cur.day];d=T.date(y.k,{weekday:'long',month:'long'});i=`${T.tok(y.t)} tokens, typed at ${pace(y.t)} all day.`}}
  const who=x>0&&!st.over&&!cur.off;lead.hidden=st.over||x<0;lead.style.visibility=who?'visible':'hidden';
  if(who){const i=cur.day,g=cur.seg,q=grown.top[i],f=clamp((h-g.k0)/(g.k1-g.k0),0,1);if(leadD!==i){leadD=i;leadN.textContent=T.name(q);leadDot.style.background=grown.col.get(q)||'#d6dcec'}const k=`${dist((grown.was[i]+grown.add[i]*f)*KM)} so far`;if(k!==leadS){leadS=k;leadK.textContent=k}}
  if(burn.disabled!==st.over)burn.disabled=st.over;
  root.classList.toggle('space',h>90);root.classList.toggle('fly',x>=0&&!st.over);root.classList.toggle('count',x<0);root.classList.toggle("over",st.over&&view==="auto");const key=a+d+i;if(key===lastHead)return;lastHead=key;bigT.textContent=a;dayB.textContent=d;dayB.hidden=!d;info.textContent=i;
  const hk=d+i+a.length+(h>90)+vw;if(hk!==headBox.key){headBox.key=hk;const b=head.getBoundingClientRect();headBox.b=b.bottom-canvas.getBoundingClientRect().top;headBox.r=b.left+Math.max(bigT.scrollWidth,b.width)}
  const n=Math.round(h);if(dayN!==cur.day||x<=0||st.over){dayN=cur.day;ruler.setAttribute('aria-valuenow',n);ruler.setAttribute('aria-valuetext',`${a} ${d}`)}
};
// The ruler: height up the side, one bar a day, longer for more tokens.
let rw=0,rh=0,barX=0;
const yOf=x=>rh-10-(rh-20)*clamp(x/END,0,1);
const drawRuler=()=>{rw=ruler.clientWidth;rh=ruler.clientHeight;const k=Math.min(2,devicePixelRatio||1);rc.width=rw*k;rc.height=rh*k;const c=rc.getContext('2d');c.scale(k,k);c.clearRect(0,0,rw,rh);const small=rw<160;barX=rw-6;const wmax=small?26:64;
  c.fillStyle='rgba(255,255,255,.75)';c.fillRect(barX,yOf(END),1.5,yOf(0)-yOf(END));
  for(const s of F.segs){if(s.off)continue;const d=P.days[s.day],y0=yOf(s.t1),y1=yOf(s.t0),hh=Math.max(1,y1-y0-(y1-y0>4?1.5:.4));let w=Math.max(1.5,Math.sqrt(d.t/F.max)*wmax);const m=new Map();for(const r of d.rows)m.set(r.s,(m.get(r.s)||0)+r.t);
    // Each bar is cut up by session: the stages in their colours, everyone else pale
    let bx=barX-2,left=d.t;for(const b of big){const v=m.get(b.s.k);if(!v)continue;left-=v;const q=w*v/d.t;c.fillStyle=b.color;c.fillRect(bx-q,y0,q,hh);bx-=q}if(left>0){const q=w*left/d.t;c.fillStyle='rgba(214,222,236,.85)';c.fillRect(bx-q,y0,q,hh)}}
  c.font=`600 ${small?12:13}px "Instrument Sans",Arial,sans-serif`;c.textAlign='right';c.textBaseline='middle';let last=1e9;
  const put=(y,a)=>{if(Math.abs(last-y)<16)return;last=y;const tx=barX-wmax-(small?8:16);c.fillStyle='rgba(255,255,255,.5)';c.fillRect(barX-wmax-(small?5:12),y-.5,wmax+(small?5:12),1);c.shadowColor='rgba(4,8,20,.9)';c.shadowBlur=6;c.fillStyle='#fff';if(!small||a.length<14){c.fillText(a,tx,y);c.fillText(a,tx,y)}c.shadowBlur=0};
  for(const m of marks)put(yOf(m.at),small?m.short:`${m.short} ${m.km.toLocaleString('en-US')} km`)};
const movePtr=()=>{ptr.style.transform=`translate(0,${yOf(Math.max(0,st.x)).toFixed(1)}px)`};

// ---- Sound: a rumble and crackle that thin out with the air ----
let audio=null;
const sound=()=>{if(audio){audio.ctx.close();audio=null;snd.textContent='Sound on';snd.setAttribute('aria-pressed','false');return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),N=ctx.sampleRate*4,nb=ctx.createBuffer(1,N,ctx.sampleRate),d=nb.getChannelData(0),cb=ctx.createBuffer(1,N,ctx.sampleRate),e=cb.getChannelData(0);let b=0;
  for(let i=0;i<N;i++){const w=Math.random()*2-1;b=(b+.02*w)/1.02;d[i]=b*3.2}
  // Crackle: sharp-fronted shocks at random moments
  for(let k=0;k<900;k++){const at=Math.random()*N|0,l=60+Math.random()*420,g=Math.random()**2;for(let i=0;i<l;i++)e[(at+i)%N]+=g*(1-i/l*2.2)*Math.exp(-i/l*3)}
  const play=(buf,type,f,q)=>{const s=ctx.createBufferSource(),fi=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=buf;s.loop=true;fi.type=type;fi.frequency.value=f;fi.Q.value=q;g.gain.value=0;s.connect(fi).connect(g).connect(out);s.start();return {f:fi,g,s}};
  const out=ctx.createDynamicsCompressor(),ms=ctx.createGain();ms.gain.value=.8;out.connect(ms).connect(ctx.destination);
  audio={ctx,out,low:play(nb,'lowpass',90,.6),mid:play(nb,'bandpass',420,.5),crk:play(cb,'lowpass',2600,.4),beep:9};
  const hum_=ctx.createOscillator(),h2=ctx.createOscillator(),hg=ctx.createGain();hum_.frequency.value=55;h2.frequency.value=82.6;hum_.type=h2.type='sine';hg.gain.value=0;hum_.connect(hg);h2.connect(hg);hg.connect(out);hum_.start();h2.start();audio.hum=hg;
  snd.textContent='Sound off';snd.setAttribute('aria-pressed','true')};
const tone=(f,l,v)=>{if(!audio)return;const c=audio.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.setTargetAtTime(0,t+l,.04);o.connect(g).connect(audio.out);o.start(t);o.stop(t+l+.4)};
const clunk=()=>{if(!audio)return;const c=audio.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(34,t+.3);g.gain.setValueAtTime(.9,t);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g).connect(audio.out);o.start(t);o.stop(t+.8)};
const hum=()=>{const c=audio.ctx,t=c.currentTime,h=cur.h,p=st.pow,airy=1-ss(8,80,h),set=(q,v)=>q.setTargetAtTime(v,t,.09),near=1/(1+Math.max(0,V.d-60)/500);
  set(audio.low.g.gain,p*(.30+1.25*airy)*(.6+.4*near));set(audio.low.f.frequency,70+90*p+60*airy);set(audio.mid.g.gain,p*airy*.55*near);set(audio.crk.g.gain,p*airy*.8*near);set(audio.hum.gain,ss(60,300,h)*.035);
  const n=st.x<0?Math.ceil(-st.x):0;if(n!==audio.beep){if(n<4&&st.x<.3)tone(n?660:990,n?.09:.5,.16);audio.beep=n}};

// ---- Hands ----
const pts=new Map();let moved=0,downAt=0,pinch=0;const ray=new THREE.Raycaster(),mp=new THREE.Vector2();
const stageAt=(x,y)=>{if(V.d>3000)return null;const b=canvas.getBoundingClientRect();const on=bodies.filter(m=>m.parent.visible);
  // The nearest stage within a fingertip counts
  for(const [n,q] of [[1,0],[6,11],[8,22]])for(let i=0;i<n;i++){const a=i/n*TAU;mp.set((x+Math.cos(a)*q-b.left)/b.width*2-1,1-(y+Math.sin(a)*q-b.top)/b.height*2);ray.setFromCamera(mp,cam);const h=ray.intersectObjects(on)[0];if(h)return h.object.userData.stage}
  return null};
const toFree=()=>{if(view!=='auto'&&view!=='tower')return;if(st.over)return;Object.assign(free,V);free.y-=st.cy;if(cur.h<.35&&view==='tower'){free.y=0}userCam.az=userCam.el=userCam.z=0;view='free';blend=1;for(const [k,b] of vb)b.setAttribute('aria-pressed',k==='chase')};
const down=e=>{canvas.setPointerCapture?.(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);if(pts.size===1){moved=0;downAt=performance.now()}pinch=0};
const move=e=>{const p=pts.get(e.pointerId);if(!p){if(e.pointerType==='mouse'){const s=stageAt(e.clientX,e.clientY);canvas.style.cursor=s?'pointer':'grab';tip.hidden=!s;if(s){tip.textContent=`${T.name(s.s.k)}, ${T.tok(s.s.t)} tokens`;tip.style.transform=`translate(${Math.min(e.clientX+14,vw-tip.offsetWidth-8)}px,${Math.max(70,e.clientY-38)}px)`}}return}
  const dx=e.clientX-p[0],dy=e.clientY-p[1];p[0]=e.clientX;p[1]=e.clientY;moved+=Math.abs(dx)+Math.abs(dy);tip.hidden=true;
  if(pts.size===2){const [a,b]=[...pts.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch&&!(st.over&&view==='auto')){toFree();userCam.z=clamp(userCam.z-Math.log(d/pinch),-1.6,1.7)}pinch=d;return}
  if(moved>5){toFree();userCam.az-=dx*.28;if(!(st.over&&view==='auto'))userCam.el=clamp(userCam.el+dy*.22,-150,150);userCam.idle=0;canvas.style.cursor='grabbing'}};
const upP=e=>{if(!pts.delete(e.pointerId))return;pinch=0;canvas.style.cursor='grab';if(e.type==='pointerup'&&moved<6&&!pts.size){const s=stageAt(e.clientX,e.clientY);if(s)openStage(s)}};
const wheel=e=>{e.preventDefault();if(st.over&&view==='auto')return;toFree();userCam.z=clamp(userCam.z+clamp(e.deltaY,-80,80)*.0016,-1.6,1.7)};
canvas.style.touchAction='none';canvas.style.cursor='grab';
canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',upP);canvas.addEventListener('pointercancel',upP);canvas.addEventListener('pointerleave',()=>{tip.hidden=true});canvas.addEventListener('wheel',wheel,{passive:false});
let held=false;
const hold=v=>{if(v&&!st.burn)held=T.reduced&&!st.run;if(!v&&st.burn&&held)st.run=false;st.burn=v&&!st.over;burn.classList.toggle('on',st.burn);if(st.burn)st.run=true;if(v&&st.x<0)st.x=Math.max(st.x,-1.75)};
burn.addEventListener('pointerdown',e=>{burn.setPointerCapture?.(e.pointerId);hold(true)});for(const n of ['pointerup','pointercancel','lostpointercapture','blur'])burn.addEventListener(n,()=>hold(false));
burn.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();hold(true)}});burn.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')hold(false)});burn.addEventListener('contextmenu',e=>e.preventDefault());
const blurAll=()=>{hold(false);st.slow=false;pts.clear()};addEventListener('blur',blurAll);
const scrubTo=e=>{const b=ruler.getBoundingClientRect(),f=clamp((b.bottom-10-e.clientY)/(b.height-20),0,1);if(f<.012)launch();else jump(f*END)};let scrubbing=false;
ruler.addEventListener('pointerdown',e=>{scrubbing=true;ruler.setPointerCapture?.(e.pointerId);scrubTo(e)});const nameDay=e=>{if(e.pointerType!=='mouse')return;const b=ruler.getBoundingClientRect(),x=clamp((b.bottom-10-e.clientY)/(b.height-20),0,1)*END,s=F.segs.find(q=>!q.off&&x>=q.t0&&x<q.t1);tip.hidden=!s;if(s){const d=P.days[s.day];tip.textContent=`${T.date(d.k,{month:'long'})}, ${T.tok(d.t)} tokens`;tip.style.transform=`translate(${Math.min(e.clientX+14,vw-tip.offsetWidth-8)}px,${Math.max(70,e.clientY-42)}px)`}};
ruler.addEventListener('pointermove',e=>{nameDay(e);if(scrubbing)scrubTo(e)});ruler.addEventListener('pointerleave',()=>{tip.hidden=true});for(const n of ['pointerup','pointercancel'])ruler.addEventListener(n,()=>{scrubbing=false});
const stepDay=d=>{if(st.over&&d<0){jump(F.segs[F.segs.length-1].t0+.02);return}const on=F.segs.filter(s=>!s.off),i=st.x<=0?-1:on.findIndex(s=>s.day===cur.day),n=clamp(i+d,0,on.length-1);if(d<0&&i<=0){launch();return}if(i+d>=on.length){jump(END);return}jump(on[n].t0+.02)};

for(const [k,b] of vb)b.setAttribute('aria-pressed',k==='auto');settle();
if(T.reduced){st.x=F.when(Math.min(TOTAL*.5,402));st.run=false;st.rate=0;st.pow=powerAt(st.x);settle();again.textContent='Start'}
if(window.LAUNCH_TEST)window.LAUNCH_TEST={st,cur,F,big,cuts,V,G,jump,setView,sm,marks,U,launch,cam,scene,project,headT,r,main,mirrorRT,envs,sunL,hemi,fireL,flood};
return {
  size(w,h){vw=w;vh=h;tall=w/h<1;root.classList.toggle('tall',tall);S.size(w,h);
    const pr=Math.min(devicePixelRatio,2,Math.sqrt(2.4e6/(w*h)))*T.q;r.setPixelRatio(pr);r.setSize(w,h);const W=Math.max(2,Math.round(w*pr)),H=Math.max(2,Math.round(h*pr));
    main.setSize(W,H);mirrorRT.setSize(W>>1||1,H>>1||1);let a=W,b=H;for(const m of mips){a=Math.max(2,a>>1);b=Math.max(2,b>>1);m.setSize(a,b)}
    drawRuler()},
  frame(dt,t){frame(dt,t);movePtr()},
  key(e,dn){const k=e.key,btn=e.target?.tagName==='BUTTON';
    if(k==='ArrowUp'||k==='w'||k==='W'||(k===' '&&!btn)){e.preventDefault();if(!e.repeat)hold(dn);return}
    if(k==='ArrowDown'||k==='s'||k==='S'){e.preventDefault();st.slow=dn;return}
    if(!dn)return;if(k==='ArrowRight'||k==='d'||k==='D'){e.preventDefault();stepDay(1)}else if(k==='ArrowLeft'||k==='a'||k==='A'){e.preventDefault();stepDay(-1)}
    else if(k>='1'&&k<='5')setView(views[k-1].toLowerCase());else if(k==='l'||k==='L')launch()},
  destroy(){gone=true;removeEventListener('blur',blurAll);canvas.removeEventListener('webglcontextrestored',back);if(audio){audio.ctx.close();audio=null}for(const o of trash)o.dispose?.();S.destroy();root.remove()}};
}});
}
