import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// DOM contract test, not a real browser/WebGL implementation.
test('application automatically acquires on startup; source switch and stop work',async()=>{
 const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
 const ctx=new Proxy({}, {get:(t,k)=> k==='createImageData'?((w,h)=>({data:new Uint8ClampedArray(w*h*4)})):()=>{},set:()=>true});
 class Element{
  constructor(){this.children=[];this.value='';this.textContent='';this.hidden=false;this.clientWidth=100;this.clientHeight=70;this.classList={toggle(){}};this.dataset={};}
  append(...x){this.children.push(...x)} prepend(...x){this.children.unshift(...x)}
  replaceChildren(...x){this.children=x;if(x[0]?.value!==undefined)this.value=x[0].value;}
  querySelector(k){return this[k]??=new Element()}
  addEventListener(){} getContext(k){return k==='2d'?ctx:null;} pause(){} load(){} removeAttribute(){}
  get lastChild(){return {remove:()=>this.children.pop()}} click(){return this.onclick?.()}
 }
 const elements=Object.fromEntries(ids.map(k=>[k,new Element()]));
 Object.entries({fft:'32768',lag:'1',gain:'10',floor:'-80',scale:'auto',fixed:'1'}).forEach(([k,v])=>elements[k].value=v);
 const nav=['earth','sun','space','events'].map(domain=>Object.assign(new Element(),{dataset:{domain}}));
 const saved={};for(const k of ['document','window','devicePixelRatio','Option','requestAnimationFrame','setInterval','fetch','setTimeout','clearTimeout'])saved[k]=globalThis[k];
 const timers=new Set();
 try{
  Object.assign(globalThis,{document:{getElementById:k=>elements[k],createElement:()=>new Element(),createTextNode:t=>t,querySelector:()=>null,querySelectorAll:s=>s==='[data-domain]'?nav:[],addEventListener(){}},window:{addEventListener(){}},devicePixelRatio:1,Option:class{constructor(t,v){this.value=v;}},requestAnimationFrame:()=>{},setInterval:()=>0,setTimeout:(fn,delay)=>{const t=saved.setTimeout(fn,delay);timers.add(t);return t;},clearTimeout:saved.clearTimeout});
  const end=Math.floor(Date.now()/60000)*60000-60000;
  globalThis.fetch=async url=>{
   if(String(url).includes('rtsw_mag'))return new Response(JSON.stringify(Array.from({length:100},(_,i)=>({active:true,source:'test',time_tag:new Date(end-(99-i)*60000).toISOString(),bt:i/10}))));
   if(String(url).includes('geomag.usgs'))return new Response(Array.from({length:80},(_,i)=>new Date(end-(89-i)*60000).toISOString().replace('T',' ').replace('Z','')+' 001 '+(100+i/10)).join('\n'));
   throw Error('Unexpected mocked endpoint');
  };
  await import('../src/app.js');
  const flush=()=>new Promise(r=>setImmediate(r));
  await flush();await flush();
  assert.match(elements.connection.children.join(' '),/NEAR REAL-TIME/);assert.equal(elements.count.textContent,'100');
  nav[0].click();await flush();await flush();
  assert.equal(elements.count.textContent,'80');assert.match(elements.sourceStatus.textContent,/Received 80/);
  elements.stop.click();assert.equal(elements.poll.checked,false);assert.match(elements.sourceStatus.textContent,/NOT LIVE/);
 }finally{for(const t of timers)saved.clearTimeout(t);Object.assign(globalThis,saved);}
});
