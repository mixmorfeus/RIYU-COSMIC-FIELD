const hapi='https://imag-data.bgs.ac.uk/GIN_V1/hapi';
const station=(code,name)=>({name,kind:'near-live',provider:'INTERMAGNET / BGS · '+code.toUpperCase(),station:code,url:hapi,fields:{X:'nT',Y:'nT',Z:'nT',F:'nT'},interval:300000,maxAge:30,note:'Best available minute data; provisional values may be revised.'});
export const SOURCES={
 geomag:{name:'Ground magnetic field',kind:'near-live',provider:'USGS Geomagnetism · BOU',url:'https://geomag.usgs.gov/ws/data/',fields:{X:'nT'},interval:300000,maxAge:30,note:'Recent minute measurements, refreshed every five minutes.'},
 ars:station('ars','Arti · Russia'),aqu:station('aqu',"L’Aquila · Italy"),dur:station('dur','Duronia · Italy'),ngk:station('ngk','Niemegk · Germany'),abg:station('abg','Alibag · India'),bmt:station('bmt','Beijing · China'),kak:station('kak','Kakioka · Japan'),aae:station('aae','Addis Ababa · Ethiopia'),
 mag:{name:'Interplanetary magnetic field',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',fields:{bt:'nT',bx_gsm:'nT',by_gsm:'nT',bz_gsm:'nT'},interval:60000,maxAge:15},
 wind:{name:'Solar wind',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',fields:{proton_speed:'km/s',proton_density:'cm⁻³',proton_temperature:'K'},interval:60000,maxAge:15},
 seismic:{name:'Seismic waveform · Belgium',kind:'websocket',provider:'ORFEUS · BE.ANSA',url:'wss://orfeus-eu.org/websocket/',page:'https://orfeus-eu.org/data/odc/realtime/',station:'BE.ANSA',interval:60000,note:'SeedLink public live waveform; raw digital counts, not calibrated displacement.'},
 radio:{name:'Radio JOVE · MBO',kind:'candidate-stream',provider:'MBO Radio Astronomy',url:'https://raps.mbo.org.au:8000/jove.ogg',page:'https://rag.mbo.org.au/jove/',interval:60000,note:'Provider publishes HTTP audio; HTTPS variant failed validation. Retrying HTTPS only; no insecure fallback.'},
 callisto:{name:'Solar radio spectrum',kind:'pending',provider:'e-CALLISTO',url:'https://www.e-callisto.org/Data/data.html',note:'No validated continuous browser-compatible data adapter.'},
 vlfItaly:{name:'Natural radio · Cumiana',kind:'candidate-stream',provider:'Renato Romero / Openlab · Italy',url:'https://abelian.vvsindia.com/vlf/live-stream.php?stream=vlf15',interval:60000,note:'Provider play link; must return CORS-enabled audio. Natural and terrestrial interference possible.'},
 vlfUK:{name:'Natural radio · Todmorden',kind:'candidate-stream',provider:'Paul Nicholson · UK',url:'https://abelian.vvsindia.com/vlf/live-stream.php?stream=vlf1',interval:60000,note:'Provider play link; must return CORS-enabled audio.'},
 vlfPL:{name:'Natural radio · Warsaw',kind:'candidate-stream',provider:'Jacek Lipkowski · Poland',url:'https://abelian.vvsindia.com/vlf/live-stream.php?stream=vlf38',interval:60000,note:'Provider play link; must return CORS-enabled audio.'}
};
const DAY_MS=86400000;
function utc(s){if(typeof s!=='string')return NaN;let t=s.trim().replace(' ','T');if(!/(Z|[+-]\d\d:?\d\d)$/i.test(t))t+='Z';return Date.parse(t);}
export function normalizeNOAA(rows,sourceKey,field){
  const cfg=SOURCES[sourceKey];if(!cfg?.fields?.[field]||!Array.isArray(rows))throw new Error('Unexpected RTSW schema');
  const valid=rows.filter(r=>r && r.active===true && typeof r.source==='string' && typeof r[field]==='number' && Number.isFinite(r[field]) && Math.abs(r[field])<1e12 && ![-9999,-99999,-999999].includes(r[field])).map(r=>({time:utc(r.time_tag),value:r[field],source:r.source})).filter(r=>Number.isFinite(r.time)).sort((a,b)=>a.time-b.time);
  if(!valid.length)throw new Error('No valid active measurement for this channel');
  // Do not mix spacecraft or bridge gaps; retain the latest contiguous run.
  const tail=valid.at(-1),byTime=new Map();
  for(const r of valid)if(r.source===tail.source&&r.time>=tail.time-DAY_MS)byTime.set(r.time,r);
  const sorted=[...byTime.values()].sort((a,b)=>a.time-b.time);
  const segments=splitRuns(sorted,60000);
  const run=segments.at(-1);
  const base={sampleRate:1/60,unit:cfg.fields[field],source:tail.source,retrievedUTC:new Date().toISOString(),originalCount:rows.length,discarded:rows.length-run.length,validCount:sorted.length,invalidRows:rows.length-valid.length,otherRows:valid.length-sorted.length,provenance:cfg.url,kind:cfg.kind,field};
  return {...base,...run,segments};
}
export async function fetchNOAA(key,field,signal){
  const cfg=SOURCES[key];if(!cfg?.fields?.[field])throw new Error('Invalid source');
  const response=await fetch(cfg.url,{cache:'no-store',signal});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const raw=await response.json();return {data:normalizeNOAA(raw,key,field),raw};
}
export function secureMediaURL(input){
  const u=new URL(input);if(u.protocol!=='https:'||u.username||u.password)throw new Error('Use a public HTTPS URL without credentials');
  return u.href;
}

// Keep gaps explicit; never fabricate samples or concatenate disconnected runs.
export function splitRuns(rows,step,tolerance=0){
 const groups=[];let group=[];
 for(const r of rows){if(group.length&&Math.abs(r.time-group.at(-1).time-step)>tolerance){groups.push(group);group=[];}group.push(r);}
 if(group.length)groups.push(group);
 return groups.map(g=>({samples:Float64Array.from(g,r=>r.value),firstUTC:new Date(g[0].time).toISOString(),lastUTC:new Date(g.at(-1).time).toISOString()}));
}
export function parseGeoCSV(text){
 const groups=[];let rows=[],rate=0,delimiter=',';
 function flush(){if(rows.length&&rate>0)groups.push(...splitRuns(rows,1000/rate,1).map(g=>({...g,sampleRate:rate})));rows=[];}
 for(const line of text.split(/\r?\n/)){
  if(/^#\s*dataset:/i.test(line)){flush();rate=0;delimiter=',';}
  else if(/^#\s*sample_rate:/i.test(line))rate=Number(line.split(':')[1]);
  else if(/^#\s*delimiter:/i.test(line))delimiter=line.split(':')[1].trim();
  else if(/^\d{4}-/.test(line)){const [t,v]=line.split(delimiter),time=utc(t),value=Number(v);if(Number.isFinite(time)&&v?.trim()&&Number.isFinite(value))rows.push({time,value});}
 }
 flush();if(!groups.length)throw Error('No supported GeoCSV samples or sample-rate metadata');return groups;
}
export function parseIAGA(text){
 const rows=[];for(const line of text.split(/\r?\n/)){const m=line.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2}(?:\.\d+)?)\s+\d+\s+([+-]?[\d.]+)/);if(m){const value=Number(m[3]);const time=utc(m[1]+'T'+m[2]);if(Number.isFinite(time)&&Number.isFinite(value)&&Math.abs(value)<99999)rows.push({time,value});}}
 if(!rows.length)throw Error('No valid IAGA2002 samples');return splitRuns(rows,60000).map(g=>({...g,sampleRate:1/60}));
}
export function recentRange(now=Date.now(),hours=2){
 const end=Math.floor((now-10*60000)/60000)*60000;
 return {start:new Date(end-hours*3600000).toISOString(),end:new Date(end).toISOString()};
}
export function observationURL(key,now=Date.now()){
 const cfg=SOURCES[key];if(!cfg?.fields)throw Error('No validated numeric adapter');
 const {start,end}=recentRange(now);
 if(cfg.station){const u=new URL(hapi+'/data');u.search=new URLSearchParams({id:cfg.station+'/best-avail/PT1M/xyzf','time.min':start,'time.max':end,format:'json'});return u.href;}
 if(key==='geomag'){const u=new URL(cfg.url);u.search=new URLSearchParams({id:'BOU',elements:'X',sampling_period:'60',format:'iaga2002',starttime:start.slice(0,19),endtime:end.slice(0,19)});return u.href;}
 return cfg.url;
}
export function parseHAPI(payload,field){
 if(payload?.status?.code!==1200||!Array.isArray(payload.data))throw Error('HAPI '+(payload?.status?.code??'invalid')+': '+(payload?.status?.message??'unexpected payload'));
 const index=['X','Y','Z'].indexOf(field);if(index<0&&field!=='F')throw Error('Invalid HAPI component');
 const rows=new Map();for(const r of payload.data){if(!Array.isArray(r)||!Array.isArray(r[1])||r[1].length!==3)continue;const time=utc(r[0]),value=index<0?r[2]:r[1][index];if(Number.isFinite(time)&&Number.isFinite(value)&&Math.abs(value)<99999)rows.set(time,{time,value});}
 if(!rows.size)throw Error('No valid samples for '+field);
 return splitRuns([...rows.values()].sort((a,b)=>a.time-b.time),60000).map(g=>({...g,sampleRate:1/60}));
}
export function retryDelay(interval,failures){return Math.max(interval,Math.min(900000,60000*2**Math.max(0,Math.min(4,failures-1))));}
export function ageMinutes(data,now=Date.now()){return (now-Date.parse(data.lastUTC))/60000;}
export function isFresh(data,key,now=Date.now()){const age=ageMinutes(data,now);return Number.isFinite(age)&&age>=-2&&age<=(SOURCES[key]?.maxAge??15);}
export async function fetchObservation(key,field,signal){
 if(key==='mag'||key==='wind')return fetchNOAA(key,field,signal);
 const cfg=SOURCES[key];if(!cfg?.fields?.[field])throw Error('Invalid source/channel');
 const url=observationURL(key),res=await fetch(url,{signal,cache:'no-store'});if(!res.ok||res.status===204)throw Error('HTTP '+res.status);
 const payload=cfg.station?await res.json():await res.text();
 const segments=cfg.station?parseHAPI(payload,field):parseIAGA(payload);
 const run=segments.at(-1);
 return {raw:payload,data:{...run,segments,source:cfg.provider,unit:cfg.fields[field],kind:'near-live',field,provenance:url,retrievedUTC:new Date().toISOString(),validCount:segments.reduce((n,g)=>n+g.samples.length,0)}};
}
export async function probeAudio(url,signal){
 const res=await fetch(secureMediaURL(url),{mode:'cors',signal,cache:'no-store'});
 try{if(!res.ok)throw Error('HTTP '+res.status);const type=res.headers.get('content-type')||'';if(!/^(audio\/|application\/ogg)/i.test(type))throw Error('Not a direct audio stream: '+type);return secureMediaURL(res.url||url);}
 finally{await res.body?.cancel();}
}
