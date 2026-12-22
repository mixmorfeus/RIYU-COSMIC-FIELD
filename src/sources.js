export const SOURCES={
 mag:{name:'Campo magnetico interplanetario',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',fields:{bt:'nT',bx_gsm:'nT',by_gsm:'nT',bz_gsm:'nT'}},
 wind:{name:'Vento solare',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',fields:{proton_speed:'km/s',proton_density:'cm⁻³',proton_temperature:'K'}},
 voyager:{name:'Voyager 1 / 2 · PWS',kind:'archive',provider:'NASA / University of Iowa',url:'https://space.physics.uiowa.edu/plasma-wave/voyager-audio.html',note:'Archivio: scaricare una forma d’onda audio dalla fonte e importarla. Riproduzione dei campioni; possibili lacune, AGC e interferenze della sonda.'},
 pulsar:{name:'Pulsar · Jodrell Bank',kind:'archive',provider:'University of Manchester',url:'https://www.jb.man.ac.uk/pulsar/Education/Sounds/',note:'Registrazioni radio convertite in audio. Scaricare un file dalla fonte e importarlo.'},
 radio:{name:'Radio JOVE · MBO',kind:'live-reference',provider:'MBO Radio Astronomy / Radio JOVE',url:'https://rag.mbo.org.au/jove_audio/',note:'Ricevitore radio pubblico; il sito ufficiale offre audio live. Per analizzare nel motore inserire un URL media HTTPS con CORS autorizzato; non verificato qui. Possibili interferenze terrestri.'}
};
const DAY_MS=86400000;
function utc(s){if(typeof s!=='string')return NaN;let t=s.trim().replace(' ','T');if(!/(Z|[+-]\d\d:?\d\d)$/i.test(t))t+='Z';return Date.parse(t);}
export function normalizeNOAA(rows,sourceKey,field){
  const cfg=SOURCES[sourceKey];if(!cfg?.fields?.[field]||!Array.isArray(rows))throw new Error('Schema RTSW inatteso');
  const valid=rows.filter(r=>r && r.active===true && typeof r.source==='string' && typeof r[field]==='number' && Number.isFinite(r[field]) && Math.abs(r[field])<1e12 && ![-9999,-99999,-999999].includes(r[field])).map(r=>({time:utc(r.time_tag),value:r[field],source:r.source})).filter(r=>Number.isFinite(r.time)).sort((a,b)=>a.time-b.time);
  if(!valid.length)throw new Error('Nessuna misura attiva valida per questo canale');
  // Do not mix spacecraft or bridge gaps; retain the latest contiguous run.
  const tail=valid.at(-1),byTime=new Map();
  for(const r of valid)if(r.source===tail.source&&r.time>=tail.time-DAY_MS)byTime.set(r.time,r);
  const sorted=[...byTime.values()].sort((a,b)=>a.time-b.time);
  let start=sorted.length-1;
  while(start>0 && sorted[start].time-sorted[start-1].time===60000)start--;
  const run=sorted.slice(start);
  return {samples:Float64Array.from(run,r=>r.value),sampleRate:1/60,unit:cfg.fields[field],source:tail.source,firstUTC:new Date(run[0].time).toISOString(),lastUTC:new Date(tail.time).toISOString(),retrievedUTC:new Date().toISOString(),originalCount:rows.length,discarded:rows.length-run.length,provenance:cfg.url,kind:cfg.kind,field};
}
export async function fetchNOAA(key,field,signal){
  const cfg=SOURCES[key];if(!cfg?.fields?.[field])throw new Error('Sorgente non valida');
  const response=await fetch(cfg.url,{cache:'no-store',signal});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const raw=await response.json();return {data:normalizeNOAA(raw,key,field),raw};
}
export function secureMediaURL(input){
  const u=new URL(input);if(u.protocol!=='https:'||u.username||u.password)throw new Error('Usare URL HTTPS pubblico, senza credenziali');
  return u.href;
}
