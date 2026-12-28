// Opens worlds with each made-up history, straight from disk, and reports crashes, broken text, slow opens and network use.
// node tests/worlds.js <sets folder> <set> <worlds, comma separated, or part/parts such as 0/3> [picture folder]
// SIZE=390x844 in front of the command tests a phone.
const {chromium}=require('playwright');const [,,S,set,which='0/1',shots]=process.argv,[i0,n]=which.split('/'),[VW,VH]=(process.env.SIZE||'1280x760').split('x').map(Number);
(async()=>{const release=process.env.SLOT?await require(process.env.SLOT)():()=>{};const b=await chromium.launch({args:['--use-gl=swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:VW,height:VH}});p.setDefaultTimeout(60000);
const bad=[];let at='';p.on('pageerror',e=>bad.push(at+' ERR '+e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&bad.push(at+' CON '+m.text().slice(0,200)));p.on('requestfailed',r=>bad.push('REQ '+r.url()));p.on('request',r=>/^https?:/.test(r.url())&&bad.push('NET '+r.url()));
await p.goto(`file://${require('path').resolve(S)}/${set}/index.html#dive-total`);await p.waitForFunction(()=>window.TW&&TW.now);
await p.addStyleTag({content:'#stage>*{animation:none!important}'});
const keys=await p.evaluate(()=>WORLDS.map(w=>w.key));
for(const k of n?keys.filter((_,j)=>j%+n===+i0):which.split(','))for(const per of ['week','month','total']){at=set+' '+k+' '+per;
const r=await p.evaluate(async([k,per])=>{TW.pause=true;T.still=true;const t0=performance.now();location.hash=k+'-'+per;await new Promise(r=>setTimeout(r,30));const open=performance.now()-t0-30;if(!TW.now)return {dead:1};
const t1=performance.now();let t=0;for(let i=0;i<240;i++)TW.now.frame(1/60,t+=1/60);const f=(performance.now()-t1)/240;T.still=false;const t2=performance.now();TW.now.frame(1/60,t+=1/60);const draw=performance.now()-t2;
const re=/\$\{|undefined|\bNaN|\[object|Infinity/,txt=document.getElementById('stage').innerText;const wide=document.documentElement.scrollWidth>innerWidth;return {open:Math.round(open),f:+f.toFixed(1),draw:Math.round(draw),bad:re.test(txt.replace('${T.press} undefined',''))?txt.match(/.{0,40}(\$\{|undefined|\bNaN|\[object|Infinity).{0,30}/)[0]:0,wide}},[k,per]).catch(e=>({err:e.message.slice(0,200)}));
if(r.dead||r.err||r.bad||r.wide||r.open>2500||r.f>14)bad.push(at+' '+JSON.stringify(r));
if(shots)await p.screenshot({path:`${shots}/${set}-${k}-${per}.png`,timeout:60000}).catch(e=>bad.push(at+' shot '+e.message.slice(0,60)));}
console.log(set,which,bad.length?bad.join('\n'):'ok');await b.close();release();process.exit(bad.length?1:0)})().catch(e=>{console.log(set,which,'FAILED',e.message.slice(0,300));process.exit(1)})
