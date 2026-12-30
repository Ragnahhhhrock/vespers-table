// Plays the game in headless Chrome. Usage: node tests/play.mjs <lessons|practice|memory|race|read|written|shots> <width> <height> <port>
// Set PAGE=vesper.html to play the toy theatre look; `read` and `written` need the main page. Set CHROME to the browser path if it is not /usr/bin/google-chrome.
import puppeteer from 'puppeteer-core';
import http from 'http'; import fs from 'fs';
const [,,mode,W,H,port]=process.argv; const mime={html:'text/html',js:'text/javascript',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',webmanifest:'application/manifest+json',css:'text/css',txt:'text/plain',json:'application/json',woff2:'font/woff2'};
// the site's security headers apply here too, so a blocked script or font shows up as an error
const csp=/Content-Security-Policy: (.*)/.exec(fs.readFileSync('public/_headers','utf8'))[1]; let api={fail:500}, asked=[];
const s=http.createServer((q,r)=>{if(q.url==='/api/read'){let d='';q.on('data',c=>d+=c).on('end',async()=>{const b=JSON.parse(d);asked.push(b);await new Promise(k=>setTimeout(k,api.wait??0));if(api.fail){r.writeHead(api.fail).end('{}');return}r.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify(api.care?{status:'ok',needs_care:true,verdict:'Put the cards down for a moment.'}:{status:'ok',needs_care:false,verdict:'A written verdict.',sections:b.cards.slice(0,api.short?-1:undefined).map(c=>({card:c.name,position:c.position,text:'Written for '+c.name+'.'})),close:'A written question?'}))});return}const f='./public'+(q.url.split(/[?#]/)[0].replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404).end();return}r.writeHead(200,{'content-type':mime[f.split('.').pop()],'content-security-policy':csp});r.end(fs.readFileSync(f))}).listen(+port);
const b=await puppeteer.launch({executablePath:process.env.CHROME??'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const g=await b.newPage(); await g.setViewport({width:+W,height:+H,deviceScaleFactor:mode=='shots'?1:0.5});
if(mode!='shots') await g.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
let errs=0; g.on('pageerror',e=>{errs++;console.log('ERR',e.message)}); g.on('console',m=>{if(m.type()=='error'&&!/api\/read/.test(m.location().url??'')){console.log('console',m.text());errs++}}); g.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/api/read'))console.log(r.status(),r.url())});
if(mode=='shots') fs.mkdirSync('shots',{recursive:true}); const T0=Date.now(), sleep=ms=>new Promise(r=>setTimeout(r,ms));
await g.goto(`http://localhost:${port}/${process.env.PAGE??''}`); await g.waitForFunction(()=>!document.getElementById('b-start').disabled,{timeout:30000});
let n=0; const shot=async t=>{ if(mode=='shots') await g.screenshot({path:`shots/p-${W}-${n++}-${t}.png`}) };
await shot('title'); await g.click('#b-start'); 
const state=()=>g.evaluate(()=>({line:document.getElementById('line').textContent,head:document.getElementById('head').hidden?'':document.getElementById('head').textContent,acts:[...document.querySelectorAll('#acts button')].map(b=>b.textContent),over:document.getElementById('panel').scrollHeight-document.getElementById('panel').clientHeight}));
const click=i=>g.evaluate(i=>document.querySelectorAll('#acts button')[i].click(),i);
const settle=async old=>{ for(let k=0;k<200;k++){ const x=await state(); if(x.acts.length&&(x.line!==old.line||x.head!==old.head||x.acts.join()!==old.acts.join())) return x; await sleep(40);} throw new Error('stuck at '+JSON.stringify(old)) };
await sleep(mode=='shots'?3500:300); let x=await state(), over=0; await shot('menu');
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
   await click(x.acts.findIndex(a=>a.startsWith('Lesson 1'))); x=await settle(x); await g.click('#b-leave'); x=await settle(x); console.log('left:',x.line); await lesson('Lesson 1'); }
 else if(mode=='memory'){
   const find=async(label)=>{const i=x.acts.findIndex(a=>a.startsWith(label)); if(i<0) throw new Error('no '+label+JSON.stringify(x.acts)); const o=x; await click(i); x=await settle(o)};
   await find('Memory game'); await find('Wands'); let miss=0,asked=0;
   for(let k=0;k<60&&!/^\d+ of \d+$/.test(x.head);k++){ over=Math.max(over,x.over);
     if(x.acts.length===4){ asked++; const right=await g.evaluate(()=>tarot.table.cards().at(-1).card.keywords.slice(0,3).join(', ').toLowerCase()); const i=x.acts.findIndex(a=>a.toLowerCase()===right); if(i<0) throw new Error('right answer missing '+right); const o=x; await click(asked%3===1&&miss<3&&x.line.startsWith('Card ')?(miss++,(i+1)%4):i); x=await settle(o); if(!x.acts.length) x=await settle(x); }
     else { const o=x; await click(0); x=await settle(o); } }
   console.log(x.head,'|',x.line,'| asked',asked,'missed',miss,'overflow',over); if(asked!==10+miss) throw new Error('missed cards should come back once'); if(x.head!==`${10-miss} of 10`) throw new Error('score '+x.head);
   console.log(await g.evaluate(()=>localStorage['tarot-trainer'])); await find('Back to the sets'); console.log(x.acts); }
 else if(mode=='read'){
   const names=await g.evaluate(()=>['one-card','three-card','situation-action-outcome','mind-body-spirit','two-path','relationship','horseshoe','celtic-cross'].map(i=>tarot.spreads.find(s=>s.id===i)).map(s=>[s.name,s.positions.length]));
   const tap=async t=>{const i=x.acts.findIndex(a=>a.startsWith(t)); if(i<0) throw new Error('no '+t+JSON.stringify(x)); const o=x; await click(i); x=await settle(o); over=Math.max(over,x.over)};
   await tap('Read my cards');
   for(const [k,[name,n]] of names.entries()){ await tap(k%2?'No question':'What am I'); await tap(name); await tap('Shuffle');
     for(let i=0;i<n;i++){ const o=x; await sleep(60); await g.mouse.click(...await g.evaluate(i=>tarot.table.screen(i),i)); x=await settle(o); }
     for(let i=0;i<n;i++){ await tap('Turn the card'); if(!(await g.evaluate(i=>tarot.table.cards()[i].held,i))) throw new Error('card not held up'); if(i===n-1){ await click(0); await g.waitForFunction(()=>!document.getElementById('sheet').hidden,{timeout:4000}); } else await tap('Next card'); }
     const r=await g.evaluate(()=>({n:document.querySelectorAll('.reading__card').length,verdict:document.querySelector('.reading__verdict').textContent,reversed:document.querySelectorAll('.reading__card img.reversed').length,blank:[...document.querySelectorAll('.reading__card p')].filter(p=>!p.textContent.trim()).length,wide:document.getElementById('sheet').scrollWidth-document.getElementById('sheet').clientWidth}));
     console.log(name,JSON.stringify(r)); if(r.n!==n||r.blank||r.wide>0) errs++; await g.click('#b-again'); x=await state(); if(!(await g.evaluate(()=>document.getElementById('sheet').hidden))) throw new Error('sheet stayed open'); }
   console.log('overflow',over); }
 else if(mode=='written'){
   const tap=async t=>{const i=x.acts.findIndex(a=>a.startsWith(t)); if(i<0) throw new Error('no '+t+JSON.stringify(x)); const o=x; await click(i); x=await settle(o)};
   const sheet=()=>g.evaluate(()=>({verdict:document.querySelector('.reading__verdict').textContent,texts:[...document.querySelectorAll('.reading__card p:not(.where)')].map(p=>p.textContent),close:document.querySelector('#reading .close').textContent,source:document.getElementById('source').textContent}));
   await tap('Read my cards');
   for(const [name,how,check] of [
     ['written',{},r=>r.verdict==='A written verdict.'&&r.texts.length===3&&r.texts.every(t=>t.startsWith('Written for'))&&r.close==='A written question?'&&/not stored/.test(r.source)],
     ['slow',{wait:1500},r=>r.verdict==='A written verdict.'],
     ['skipped',{wait:4000},r=>r.verdict!=='A written verdict.'&&/^This reading is put/.test(r.source)],
     ['one section missing',{short:true},r=>r.verdict==='A written verdict.'&&r.texts.slice(0,2).every(t=>t.startsWith('Written for'))&&r.texts[2]&&!r.texts[2].startsWith('Written')],
     ['limit',{fail:429},r=>/today's written readings/.test(r.source)&&r.texts.length===3],
     ['server down',{fail:500},r=>/did not come through/.test(r.source)&&r.texts.length===3],
     ['care',{care:true},r=>r.verdict.startsWith('Put the cards')&&!r.texts.length&&/13 11 14/.test(r.close)]]){
     api=how; const before=asked.length; await tap('What am I'); await tap('Past, present'); await tap('Shuffle'); await tap('Deal'); if(asked.length!==before) throw new Error('asked before a card was turned'); await tap('Turn the card'); await tap('Next card'); await click(x.acts.indexOf('Turn them all'));
     if(how.wait){ await g.waitForFunction(()=>/^Reading your/.test(document.getElementById('head').textContent),{timeout:4000}); if(name==='skipped') await click(0); }
     await g.waitForFunction(()=>!document.getElementById('sheet').hidden,{timeout:6000}); const r=await sheet(), good=check(r)&&asked.length===before+1; console.log(good?'pass':'WRONG',name,good?'':JSON.stringify(r)); if(!good) errs++; await g.click('#b-again'); x=await state(); }
   console.log('sent:',JSON.stringify(asked[0])); }
 else if(mode=='race'){
   const all=await g.evaluate(()=>tarot.spreads.filter(s=>s.positions.length>1).map(s=>({id:s.id,name:s.name,n:s.positions.length})));
   const only=process.env.ONLY?.split(','); const run=all.filter(s=>!only||only.includes(s.id));
   await g.evaluate(ids=>{localStorage.setItem('tarot-trainer',JSON.stringify({race:Object.fromEntries(ids.map(i=>[i,{outlines:999}]))}))},all.map(s=>s.id));
   await click(x.acts.findIndex(a=>a==='Layout race')); x=await settle(x);
   for(const [k,s] of run.entries()){ const blind=process.env.BLIND==='1'; let o=x; await click(x.acts.findIndex(a=>a.startsWith(s.name))); x=await settle(o); over=Math.max(over,x.over); await sleep(200);
     o=x; await click(blind?1:0); x=await settle(o).catch(()=>state()); await g.waitForFunction(()=>/^\d+ of /.test(document.getElementById('head').textContent),{timeout:8000});
     const box=await g.evaluate(()=>{const r=document.getElementById('c').getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]}); let out=0;
     for(let i=blind?1:0;i<s.n;i++){ const to=await g.evaluate(i=>tarot.table.screen(i),i); if(to[0]<box[0]+4||to[0]>box[2]-4||to[1]<box[1]+4||to[1]>box[3]-4) out++;
       if(k===0&&i===1){ const w=await g.evaluate(i=>tarot.table.screen(i),0); await g.mouse.click(...w); await sleep(60); console.log('  slip:',(await state()).line); }
       if(blind){ const f=await g.evaluate(()=>tarot.table.screen('deck')); await g.mouse.move(...f); await g.mouse.down(); await g.mouse.move((f[0]+to[0])/2,(f[1]+to[1])/2); await g.mouse.move(...to); await g.mouse.up(); } else await g.mouse.click(...to);
       await sleep(60); }
     await g.waitForFunction(()=>/ s$|time/.test(document.getElementById('head').textContent),{timeout:4000}).catch(async()=>{throw new Error(s.id+' did not finish: '+JSON.stringify(await state()))}); x=await state();
     console.log(s.id,x.head,x.keys??'',x.line.slice(0,50),out?'OFFSCREEN '+out:''); if(out||!/ s$/.test(x.head)) errs++; o=x; await click(1); x=await settle(o); }
   // giving up shows the answer
   let o=x; await click(0); x=await settle(o); await click(0); await g.waitForFunction(()=>/^1 of /.test(document.getElementById('head').textContent),{timeout:8000}); await click(0); await sleep(200); x=await state(); console.log('gave up:',x.head,'|',x.line,'overflow',over); if(x.head!=='Out of time') errs++; }
 else { await g.evaluate(()=>localStorage.setItem('tarot-trainer','{"done":["one-card","three-card"]}')); await g.reload(); await g.waitForFunction(()=>!document.getElementById('b-start').disabled); await g.click('#b-start'); await sleep(300); x=await state();
   for(const nm of ['One card','Past, present','Situation','Yes or no','Mind, body']){ await click(x.acts.findIndex(a=>a.startsWith('Practise'))); x=await settle(x); await lesson(nm,0,nm.startsWith('Mind')?{i:0}:null);} }
}catch(e){console.log('FAIL',e.message); errs++}
console.log(mode,'errors',errs); await b.close(); s.close(); process.exit(errs?1:0);
