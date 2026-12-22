import test from 'node:test';
import assert from 'node:assert/strict';
import {spectrum,embedding,densityPixels,statistics,windowSize,spectralDb} from '../src/signal.js';
import {normalizeNOAA,secureMediaURL} from '../src/sources.js';
test('FFT 32768: resolves known weak sine, amplitude and phase',()=>{
 const n=32768,fs=32768,f=1234,a=0.000001;
 const x=Float64Array.from({length:n},(_,i)=>a*Math.sin(2*Math.PI*f*i/fs));
 const result=spectrum(x,fs,n);
 assert.equal(result.n,n);assert.equal(result.binHz,1);assert.equal(result.peakHz,f);
 assert.ok(Math.abs(result.amplitude[f]-a)<1e-10);
 assert.ok(Math.abs(result.phase[f]+Math.PI/2)<1e-4);
 assert.ok(Math.abs(spectralDb(result.amplitude[f])+120)<.001);
});
test('small series uses real window size, not zero padding',()=>{assert.equal(windowSize(1000),512);assert.equal(windowSize(100),0);assert.equal(spectrum(new Float64Array(100),1/60),null);});
test('silence creates no shape and no fake spectral peak',()=>{const x=new Float64Array(512),f=embedding(x);assert.equal(f.count,0);assert.equal(f.max,0);assert.ok(densityPixels(f).every(i=>i===0));assert.ok(spectrum(x,48000).amplitude.every(i=>i===0));});
test('phase portrait uses deterministic observed pairs, not artificial geometry',()=>{const s=Float64Array.from([0,1,2,1,0,-1,-2,-1]);const f=embedding(s,2,32,4);assert.equal(f.count,6);assert.equal(f.grid.reduce((a,b)=>a+b),6);assert.deepEqual(densityPixels(f),densityPixels(embedding(s,2,32,4)));assert.equal(statistics(s).mean,0);});
test('NOAA minute data: selects newest active spacecraft and contiguous tail without filling gaps',()=>{
 const t=(minute,value,source='A',active=true)=>({time_tag:'2026-12-22T00:'+String(minute).padStart(2,'0')+':00',bt:value,source,active});
 const d=normalizeNOAA([t(0,2),t(2,3),t(3,4),t(3,99,'B',false),t(4,5),t(5,null),t(5,88,'B',false)],'mag','bt');
 assert.deepEqual(Array.from(d.samples),[3,4,5]);assert.equal(d.sampleRate,1/60);assert.equal(d.firstUTC,'2026-12-22T00:02:00.000Z');assert.equal(d.source,'A');assert.equal(d.unit,'nT');
});
test('NOAA rejects missing/invalid active data',()=>assert.throws(()=>normalizeNOAA([{active:false,bt:1}],'mag','bt')));
test('media is HTTPS only, no embedded credentials',()=>{assert.throws(()=>secureMediaURL('http://example.org/a'));assert.throws(()=>secureMediaURL('https://x:y@example.org'));assert.equal(secureMediaURL('https://example.org/a'),'https://example.org/a');});
