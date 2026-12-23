// Adapt ORFEUS documented JSON websocket messages. No gap interpolation.
export function appendPacket(previous,p,station,now=Date.now(),limit=32768){
 if(!p||p.id?.split('.').slice(0,2).join('.')!==station||typeof p.channel!=='string'||!Number.isFinite(p.start)||!Number.isFinite(p.end)||!Number.isFinite(p.sampleRate)||p.sampleRate<=0||p.sampleRate>100000||!Array.isArray(p.data)||!p.data.length||!p.data.every(Number.isFinite))return null;
 const period=1000/p.sampleRate,expected=p.start+p.data.length*period;
 if(Math.abs(expected-p.end)>Math.max(1,period*.1)||now-p.end>120000||p.end-now>10000)return null;
 if(previous&&p.id!==previous.source)return null; // never combine channels
 const continuous=previous&&p.sampleRate===previous.sampleRate&&Math.abs(previous.endExclusive-p.start)<=Math.max(1,period*.1);
 const arr=continuous?Array.from(previous.samples).concat(p.data):p.data;
 const samples=Float64Array.from(arr.slice(-limit));
 return {samples,sampleRate:p.sampleRate,unit:'counts',kind:'live',source:p.id,field:p.channel,provenance:'wss://orfeus-eu.org/websocket/',firstUTC:new Date(p.end-samples.length*period).toISOString(),lastUTC:new Date(p.end-period).toISOString(),endExclusive:p.end,retrievedUTC:new Date(now).toISOString(),continuous:!!continuous};
}
