export const SOURCES={
 geomag:{name:'Ground magnetic field',kind:'archive',provider:'USGS Geomagnetism · BOU',url:'https://www.usgs.gov/tools/web-service-geomagnetism-data',fields:{X:'nT'},note:'Boulder observatory, archived minute data. No automatic polling.'},
 seismic:{name:'Seismic waveform',kind:'archive',provider:'EarthScope · IU.LCO.00.BHZ',url:'https://service.earthscope.org/fdsnws/dataselect/1/',fields:{BHZ:'counts'},note:'One 30-minute archived vertical-channel request, 2018-11-01. Raw digital counts, not calibrated displacement.'},
 schumann:{name:'Schumann resonances',kind:'reference',provider:'Sierra Nevada ELF · Zenodo',url:'https://zenodo.org/records/6348930',note:'Raw ELF archive documented; automated adapter not yet validated. No live signal claimed.'},
 mag:{name:'Interplanetary magnetic field',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json',fields:{bt:'nT',bx_gsm:'nT',by_gsm:'nT',bz_gsm:'nT'}},
 wind:{name:'Solar wind',kind:'near-live',provider:'NOAA / SWPC · RTSW',url:'https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json',fields:{proton_speed:'km/s',proton_density:'cm⁻³',proton_temperature:'K'}},
 voyager:{name:'Voyager 1 / 2 · PWS',kind:'archive',preset:'https://space.physics.uiowa.edu/voyager/V1PWS_Jupiter_1979-03-05T0000-2359.mp3',provider:'NASA / University of Iowa',url:'https://space.physics.uiowa.edu/plasma-wave/voyager-audio.html',note:'Published plasma-wave audio; gaps, AGC and spacecraft interference may affect it.'},
 pulsar:{name:'Pulsar · Jodrell Bank',kind:'archive',provider:'University of Manchester',url:'https://www.jb.man.ac.uk/pulsar/Education/Sounds/',note:'Radio-derived audio recordings. Open the archive or import a recording.'},
 radio:{name:'Radio JOVE · MBO',kind:'live-reference',provider:'MBO Radio Astronomy / Radio JOVE',url:'https://rag.mbo.org.au/jove_audio/',note:'Public receiver reference. Supply a compatible HTTPS media URL with CORS; direct stream not verified. Terrestrial interference is possible.'}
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
 const rows=[];for(const line of text.split(/\r?\n/)){const m=line.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2}(?:\.\d+)?)\s+\d+\s+([+-]?[\d.]+)/);if(m){const value=Number(m[3]);if(Number.isFinite(value)&&Math.abs(value)<99999)rows.push({time:utc(m[1]+'T'+m[2]),value});}}
 if(!rows.length)throw Error('No valid IAGA2002 samples');return splitRuns(rows,60000).map(g=>({...g,sampleRate:1/60}));
}
export async function fetchObservation(key,field,signal){
 if(key==='mag'||key==='wind')return fetchNOAA(key,field,signal);
 const cfg=SOURCES[key];let url,segments;
 if(key==='geomag')url='https://geomag.usgs.gov/ws/data/?id=BOU&elements=X&sampling_period=60&format=iaga2002&starttime=2025-01-01T00:00:00&endtime=2025-01-02T00:00:00';
 else if(key==='seismic')url='https://service.earthscope.org/fdsnws/dataselect/1/query?net=IU&sta=LCO&loc=00&cha=BHZ&start=2018-11-01T20:12:12&end=2018-11-01T20:35:33&format=geocsv.inline&nodata=404';
 else throw Error('No numeric adapter');
 const res=await fetch(url,{signal});if(!res.ok||res.status===204)throw Error('HTTP '+res.status);const payload=await res.text();
 segments=key==='geomag'?parseIAGA(payload):parseGeoCSV(payload);
 const run=segments.reduce((a,b)=>a.samples.length>=b.samples.length?a:b);
 return {raw:payload,data:{...run,segments,source:cfg.provider,unit:cfg.fields[field],kind:'archive',field,provenance:url,retrievedUTC:new Date().toISOString(),validCount:segments.reduce((n,g)=>n+g.samples.length,0)}};
}
