import test from 'node:test';
import assert from 'node:assert/strict';
import {spectrum,embedding,densityPixels,statistics,windowSize,spectralDb,lagCorrelation,contrastGamma} from '../src/signal.js';
import {normalizeNOAA,secureMediaURL,parseGeoCSV,parseIAGA} from '../src/sources.js';
test('FFT 32768: resolves known weak sine, amplitude and phase',()=>{
 const n=32768,fs=32768,f=1234,a=0.000001;
 const x=Float64Array.from({length:n},(_,i)=>a*Math.sin(2*Math.PI*f*i/fs));
 const result=spectrum(x,fs,n);
 assert.equal(result.n,n);assert.equal(result.binHz,1);assert.equal(result.peakHz,f);
 assert.ok(Math.abs(result.amplitude[f]-a)<1e-10);
 assert.ok(Math.abs(result.phase[f]+Math.PI/2)<1e-4);
 assert.ok(Math.abs(spectralDb(result.amplitude[f])+120)<.001);
});
test('small series uses real window size, not zero padding',()=>{assert.equal(windowSize(1000),512);assert.equal(windowSize(100),64);assert.equal(spectrum(new Float64Array(100),1/60).n,64);assert.equal(windowSize(63),0);});
test('silence creates no shape and no fake spectral peak',()=>{const x=new Float64Array(512),f=embedding(x);assert.equal(f.count,0);assert.equal(f.max,0);assert.ok(densityPixels(f).every(i=>i===0));assert.ok(spectrum(x,48000).amplitude.every(i=>i===0));});
test('phase portrait uses deterministic observed pairs, not artificial geometry',()=>{const s=Float64Array.from([0,1,2,1,0,-1,-2,-1]);const f=embedding(s,2,32,4);assert.equal(f.count,6);assert.equal(f.grid.reduce((a,b)=>a+b),6);assert.deepEqual(densityPixels(f),densityPixels(embedding(s,2,32,4)));assert.equal(statistics(s).mean,0);});
test('NOAA minute data: selects newest active spacecraft and contiguous tail without filling gaps',()=>{
 const t=(minute,value,source='A',active=true)=>({time_tag:'2026-12-22T00:'+String(minute).padStart(2,'0')+':00',bt:value,source,active});
 const d=normalizeNOAA([t(0,2),t(2,3),t(3,4),t(3,99,'B',false),t(4,5),t(5,null),t(5,88,'B',false)],'mag','bt');
 assert.deepEqual(Array.from(d.samples),[3,4,5]);assert.equal(d.sampleRate,1/60);assert.equal(d.firstUTC,'2026-12-22T00:02:00.000Z');assert.equal(d.source,'A');assert.equal(d.unit,'nT');
});
test('NOAA rejects missing/invalid active data',()=>assert.throws(()=>normalizeNOAA([{active:false,bt:1}],'mag','bt')));
test('media is HTTPS only, no embedded credentials',()=>{assert.throws(()=>secureMediaURL('http://example.org/a'));assert.throws(()=>secureMediaURL('https://x:y@example.org'));assert.equal(secureMediaURL('https://example.org/a'),'https://example.org/a');});

test('NOAA retains disconnected runs without bridging',()=>{const t=(i)=>({time_tag:'2025-01-01T00:'+String(i).padStart(2,'0')+':00Z',active:true,source:'A',bt:i});const d=normalizeNOAA([t(0),t(1),t(4),t(5)],'mag','bt');assert.equal(d.segments.length,2);assert.equal(d.validCount,4);assert.deepEqual([...d.samples],[4,5]);});
test('lag correlation is quantitative and independent of display',()=>{assert.equal(lagCorrelation([1,2,3,4],1),1);assert.equal(lagCorrelation([1,-1,1,-1],1),-1);assert.equal(lagCorrelation([1,1,1],1),null);assert.equal(lagCorrelation([1,2],2),null);});
test('contrast gamma strictly preserves density ordering',()=>{for(const gain of [0,10,20,40]){const g=contrastGamma(gain);assert.ok(0**g<.1**g&&.1**g<.5**g&&.5**g<1**g);}});
test('IAGA parser retains gaps and rejects missing values',()=>{const d=parseIAGA('2025-01-01 00:00:00.000 001 100.0\n2025-01-01 00:01:00.000 001 99999.0\n2025-01-01 00:02:00.000 001 101.0');assert.equal(d.length,2);assert.equal(d[1].samples[0],101);});
test('GeoCSV parser retains sample rate and dataset boundaries',()=>{const d=parseGeoCSV('# dataset: GeoCSV 2.0\n# sample_rate: 20\nTime,Sample\n2018-11-01T20:12:12.000Z,1\n2018-11-01T20:12:12.050Z,2\n2018-11-01T20:12:12.200Z,3');assert.equal(d.length,2);assert.equal(d[0].sampleRate,20);assert.deepEqual([...d[0].samples],[1,2]);});

import {parseHAPI,observationURL,isFresh,retryDelay,probeAudio,fetchObservation} from '../src/sources.js';
import {cometURL} from '../src/events.js';
// Exact first three rows from the owner's actual ARS response, 23 Dec 2026.
const realARS={status:{code:1200},data:[
 ['2026-12-23T11:04Z',[15441.2800,3866.6600,54798.8800],99999.0000],
 ['2026-12-23T11:05Z',[15441.3500,3866.7700,54798.9100],99999.0000],
 ['2026-12-23T11:06Z',[15441.4200,3866.5500,54798.8300],99999.0000]
]};
test('HAPI actual ARS rows: X Y Z valid despite missing F',()=>{
 assert.deepEqual([...parseHAPI(realARS,'X')[0].samples],[15441.28,15441.35,15441.42]);
 assert.deepEqual([...parseHAPI(realARS,'Y')[0].samples],[3866.66,3866.77,3866.55]);
 assert.deepEqual([...parseHAPI(realARS,'Z')[0].samples],[54798.88,54798.91,54798.83]);
 assert.throws(()=>parseHAPI(realARS,'F'),/No valid samples/);
});
test('HAPI error 1405, missing samples and non-contiguous timestamps',()=>{
 assert.throws(()=>parseHAPI({status:{code:1405,message:'time outside valid range'}},'X'),/1405/);
 const copy=structuredClone(realARS);copy.data[1][1][0]=99999;
 assert.equal(parseHAPI(copy,'X').length,2);
});
test('rolling request uses current UTC and correct station ID',()=>{
 const u=new URL(observationURL('ars',Date.parse('2026-12-23T13:03:36Z')));
 assert.equal(u.searchParams.get('id'),'ars/best-avail/PT1M/xyzf');
 assert.equal(u.searchParams.get('time.max'),'2026-12-23T12:53:00.000Z');
 assert.equal(u.searchParams.get('time.min'),'2026-12-23T10:53:00.000Z');
});
test('stale and future samples cannot be marked fresh; retry bounded',()=>{
 const now=Date.parse('2026-12-23T13:00:00Z');
 assert.ok(isFresh({lastUTC:'2026-12-23T12:53:00Z'},'ars',now));
 assert.ok(!isFresh({lastUTC:'2026-12-23T12:00:00Z'},'ars',now));
 assert.ok(!isFresh({lastUTC:'2026-12-23T14:00:00Z'},'ars',now));
 assert.equal(retryDelay(60000,1),60000);assert.equal(retryDelay(60000,3),240000);assert.equal(retryDelay(300000,30),900000);
});
test('fetch adapter accepts real HAPI schema and rejects provider failure',async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async()=>new Response(JSON.stringify(realARS),{status:200});const r=await fetchObservation('ars','X');assert.equal(r.data.samples.length,3);assert.equal(r.data.kind,'near-live');globalThis.fetch=async()=>new Response('{}',{status:400});await assert.rejects(fetchObservation('ars','X'),/HTTP 400/);}
 finally{globalThis.fetch=original;}
});
test('audio probe rejects HTML and accepts audio MIME (fixture only)',async()=>{
 const original=globalThis.fetch;try{globalThis.fetch=async()=>new Response('<html>404</html>',{headers:{'content-type':'text/html'}});await assert.rejects(probeAudio('https://example.org/live'),/Not a direct audio/);globalThis.fetch=async()=>new Response('ogg',{headers:{'content-type':'audio/ogg'}});assert.equal(await probeAudio('https://example.org/live'),'https://example.org/live');}finally{globalThis.fetch=original;}
});
test('comet predictions use UTC, daily epochs, geocentric observer',()=>{
 const u=new URL(cometURL('2P',Date.parse('2026-12-23T13:00:00Z')));assert.equal(u.searchParams.get('-name'),'c:2P');assert.equal(u.searchParams.get('-nbd'),'90');assert.equal(u.searchParams.get('-observer'),'500');assert.equal(u.searchParams.get('-ep'),'2026-12-23T00:00:00');
});
import {appendPacket} from '../src/seismic.js';
test('ORFEUS packet shape from real capture: retain channel, counts, timing and gaps',()=>{
 const p={id:'BE.ANSA..HNE',channel:'HNE',sampleRate:200,start:1798031497580,end:1798031497605,data:[-97463,-97472,-97471,-97468,-97464]};
 const a=appendPacket(null,p,'BE.ANSA',p.end);assert.equal(a.samples.length,5);assert.equal(a.unit,'counts');
 const b=appendPacket(a,{...p,start:p.end,end:p.end+25},'BE.ANSA',p.end+25);assert.equal(b.samples.length,10);
 assert.equal(appendPacket(b,{...p,id:'BE.ANSA..HNZ'},'BE.ANSA',p.end),null);
 const c=appendPacket(b,{...p,start:p.end+100,end:p.end+125},'BE.ANSA',p.end+125);assert.equal(c.samples.length,5);assert.equal(c.continuous,false);
 assert.equal(appendPacket(null,p,'BE.ANSA',p.end+121000),null);
});
