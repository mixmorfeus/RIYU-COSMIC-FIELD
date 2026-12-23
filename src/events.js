export function cometURL(name,now=Date.now()){
 const target=name.trim();if(!target||target.length>60)throw Error('Enter a comet designation');
 const url=new URL('https://ssp.imcce.fr/webservices/miriade/api/ephemcc.php');
 url.search=new URLSearchParams({'-name':'c:'+target,'-ep':new Date(now).toISOString().slice(0,10)+'T00:00:00','-nbd':'90','-step':'1d','-tscale':'UTC','-observer':'500','-mime':'votable','-from':'RIYU-COSMIC-FIELD'});
 return url.href;
}
export async function fetchComet(name,signal){
 const url=cometURL(name),res=await fetch(url,{signal,cache:'no-store'});if(!res.ok)throw Error('HTTP '+res.status);
 const doc=new DOMParser().parseFromString(await res.text(),'application/xml');
 if(doc.querySelector('parsererror'))throw Error('Invalid ephemeris XML');
 const find=(root,tag)=>[...root.getElementsByTagNameNS('*',tag)];
 if(find(doc,'INFO').some(n=>n.getAttribute('value')?.toUpperCase()==='ERROR'))throw Error('Provider prediction error');
 const table=find(doc,'TABLE').find(t=>find(t,'TR').length>0);if(!table)throw Error('No tabular predictions');
 const fields=find(table,'FIELD').map(n=>({name:n.getAttribute('name')||n.getAttribute('ID')||'Value',unit:n.getAttribute('unit')||''}));
 const rows=find(table,'TR').map(r=>find(r,'TD').map(c=>c.textContent.trim())).filter(r=>r.length===fields.length);
 if(!fields.length||!rows.length)throw Error('No prediction rows');
 return {fields,rows,url};
}
