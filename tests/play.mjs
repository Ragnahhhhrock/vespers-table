// Plays the game in headless Chrome. Usage: node tests/play.mjs <lessons|practice|shots> <width> <height> <port>
// Set CHROME to the browser path if it is not /usr/bin/google-chrome.
import puppeteer from 'puppeteer-core';
import http from 'http'; import fs from 'fs';
const [,,mode,W,H,port]=process.argv; const mime={html:'text/html',js:'text/javascript',svg:'image/svg+xml',jpg:'image/jpeg',css:'text/css',json:'application/json',woff2:'font/woff2'};
const s=http.createServer((q,r)=>{const f='./public'+(q.url.split(/[?#]/)[0].replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404).end();return}r.writeHead(200,{'content-type':mime[f.split('.').pop()]});r.end(fs.readFileSync(f))}).listen(+port);
const b=await puppeteer.launch({executablePath:process.env.CHROME??'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const g=await b.newPage(); await g.setViewport({width:+W,height:+H,deviceScaleFactor:mode=='shots'?1:0.5});
if(mode!='shots') await g.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
let errs=0; g.on('pageerror',e=>{errs++;console.log('ERR',e.message)}); g.on('console',m=>{if(m.type()=='error')console.log('console',m.text())}); g.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
if(mode=='shots') fs.mkdirSync('shots',{recursive:true}); const T0=Date.now(), sleep=ms=>new Promise(r=>setTimeout(r,ms));
await g.goto(`http://localhost:${port}/`); await g.waitForFunction(()=>!document.getElementById('b-start').disabled,{timeout:30000});
let n=0; const shot=async t=>{ if(mode=='shots') await g.screenshot({path:`shots/p-${W}-${n++}-${t}.png`}) };
await shot('title'); await g.click('#b-start'); 
const state=()=>g.evaluate(()=>({line:document.getElementById('line').textContent,head:document.getElementById('head').hidden?'':document.getElementById('head').textContent,acts:[...document.querySelectorAll('#acts button')].map(b=>b.textContent),over:document.getElementById('panel').scrollHeight-document.getElementById('panel').clientHeight}));
const click=i=>g.evaluate(i=>document.querySelectorAll('#acts button')[i].click(),i);
const settle=async old=>{ for(let k=0;k<200;k++){ const x=await state(); if(x.acts.length&&(x.line!==old.line||x.head!==old.head||x.acts.join()!==old.acts.join())) return x; await sleep(40);} throw new Error('stuck at '+JSON.stringify(old)) };
await sleep(mode=='shots'?3500:300); let x=await state(); await shot('menu');
async function lesson(label,wrongFirst,drag){ let i=x.acts.findIndex(a=>a.includes(label)); if(i<0) throw new Error('no '+label+JSON.stringify(x.acts)); await click(i); x=await settle(x); let over=0;
  for(let k=0;k<70;k++){ over=Math.max(over,x.over); if(mode!='shots'&&process.env.V) console.log('-',x.head,x.line.slice(0,90),x.acts);
    if(await g.evaluate(()=>document.getElementById('b-leave').hidden)) break;
    if(mode=='shots') { await sleep(900); if(/demo|Second card|mark|No |numbers|Lay the card for the pres|^This place|Look at the pic|Before you|Let us/i.test(x.line)) await shot('s'+k); }
    if(x.acts.length>1){ const q=x.line; let r; for(r=0;r<4;r++){ const o=x; await click(0); x=await settle(o); if(x.acts.length!==o.acts.length-1) break; } continue; }
    if(drag&&x.acts[0]==='Place it for me'){ const idx=drag.i++; const from=await g.evaluate(()=>tarot.table.screen('deck')); if(drag.wrong&&idx===0){ const to=await g.evaluate(()=>tarot.table.screen(2)); const o=x; await g.mouse.move(...from); await g.mouse.down(); await g.mouse.move((from[0]+to[0])/2,(from[1]+to[1])/2); await g.mouse.move(...to); await g.mouse.up(); x=await settle(o); console.log('wrong drop ->',x.line); await sleep(500); }
      const to=await g.evaluate(i=>tarot.table.screen(i),idx); const o=x; await g.mouse.move(...from); await g.mouse.down(); await g.mouse.move((from[0]+to[0])/2,(from[1]+to[1])/2); await g.mouse.move(...to); await g.mouse.up(); x=await settle(o); continue; }
    const o=x; await click(0); x=await settle(o); }
  console.log(label,'ended:',x.line,'| overflow',over,'| ms',Date.now()-T0); }
try{
 if(mode=='shots'){ await lesson(process.env.L??'Lesson 1'); }
 else if(mode=='lessons'){ await lesson('Lesson 1',0,{i:0}); await lesson('Lesson 2',0,{i:0,wrong:true}); console.log(x.acts, await g.evaluate(()=>localStorage['tarot-trainer']));
   // leave midway then restart
   await click(0); x=await settle(x); await g.click('#b-leave'); x=await settle(x); console.log('left:',x.line); await lesson('Lesson 1'); }
 else { await g.evaluate(()=>localStorage.setItem('tarot-trainer','{"done":["one-card","three-card"]}')); await g.reload(); await g.waitForFunction(()=>!document.getElementById('b-start').disabled); await g.click('#b-start'); await sleep(300); x=await state();
   for(const nm of ['One card','Past, present','Situation','Yes or no','Mind, body']){ await click(x.acts.findIndex(a=>a.startsWith('Practise'))); x=await settle(x); await lesson(nm,0,nm.startsWith('Mind')?{i:0}:null);} }
}catch(e){console.log('FAIL',e.message); errs++}
console.log(mode,'errors',errs); await b.close(); s.close(); process.exit(errs?1:0);
