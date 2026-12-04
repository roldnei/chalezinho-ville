// Consented public-site journeys, independent of the retired mobile A/B experiment.
(()=>{
 'use strict';
 const C=window.CHALEZINHO_CONFIG;if(!C?.supabaseUrl||window.VilleJourney)return;
 const path=location.pathname,staticPages=['/','/index.html','/reservar.html','/imovel.html','/chale-premium.html','/chale-com-hidro.html','/chale-romantico.html','/casas-e-apartamentos.html','/hospedagem.html','/guia-guarapari.html'];
 const page=staticPages.includes(path)?path:/^\/momentos\/[a-f0-9-]{36}$/i.test(path)?'/momentos/:publicacao':/^\/galeria\/CH[123]$/.test(path)?path:/^\/imoveis\/apartamento-(centro|praia-do-morro)-guarapari$/.test(path)?path:null;
 if(!page)return;
 const endpoint=C.supabaseUrl+'/functions/v1/site-journey',sessionKey='ville-journey-session:'+C.environment,queueKey='ville-journey-pending:'+C.environment,consentKey='ville-marketing-consent-v1',ttl=30*60000;
 const events=new Set(['page_view','property_viewed','search_started','search_completed','search_failed','price_viewed','consultation_prepared','whatsapp_clicked','external_booking_clicked','view_changed']);
 let active=false,pageRecorded=false,session=null,timer=null,flushing=false,lastContact=0;
 const read=(key,fallback=null)=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')||fallback}catch{return fallback}};
 const put=(key,value)=>{try{sessionStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
 function allowed(){try{const c=JSON.parse(localStorage.getItem(consentKey)||'null');return c?.value==='accepted'&&c.at<=Date.now()&&c.at>Date.now()-180*86400000&&!navigator.webdriver&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1'&&localStorage.getItem('ville-measurement-excluded')!=='true'}catch{return false}}
 function property(){const q=new URLSearchParams(location.search),code=document.querySelector('[data-property-code]')?.dataset.propertyCode||q.get('chalet')||q.get('codigo');return ({'/chale-premium.html':'CH1','/chale-com-hidro.html':'CH2','/chale-romantico.html':'CH3','/imoveis/apartamento-centro-guarapari':'AP_CENTRO','/imoveis/apartamento-praia-do-morro-guarapari':'AP_MORRO'})[page]||(['CH1','CH2','CH3','AP_CENTRO','AP_MORRO'].includes(code)?code:null)}
 function attribution(){const q=new URLSearchParams(location.search),tag=q.get('utm_source')||'',paid=['gclid','gbraid','wbraid'].some(k=>q.has(k))||(tag==='google'&&q.get('utm_medium')==='cpc');let host='';try{host=new URL(document.referrer).hostname}catch{}
  const source=paid?'google':/google/i.test(tag+' '+host)?'google':/instagram/i.test(tag+' '+host)?'instagram':/facebook/i.test(tag+' '+host)?'facebook':/whatsapp|wa\.me/i.test(tag+' '+host)?'whatsapp':!tag&&(!host||host===location.hostname)?'direct':'other';
  const result={source,medium:paid?'cpc':source==='direct'?'direct':source==='google'?'organic':'referral'};
  for(const key of ['campaign','content']){const value=q.get('utm_'+key);if(/^[a-zA-Z0-9_ .|\-]{1,100}$/.test(value||''))result[key]=value;}return result;
 }
 function current(){const now=Date.now();if(!session||session.last>now||session.last<now-ttl){session={id:'access:'+crypto.randomUUID(),last:now,...attribution()};}session.last=now;put(sessionKey,session);return session;}
 function token(){try{const key='sb-'+new URL(C.supabaseUrl).hostname.split('.')[0]+'-auth-token',s=JSON.parse(C.authOptions?.auth?.storage?.getItem(key)||localStorage.getItem(key)||sessionStorage.getItem(key)||'null');return s?.expires_at>Date.now()/1000?s.access_token:null}catch{return null}}
 function pending(){return read(queueKey,[]).filter(e=>Date.parse(e.occurred_at)>Date.now()-86400000).slice(-50)}
 async function flush(){
  clearTimeout(timer);if(flushing||!active||!allowed())return;const batch=pending().slice(0,20);if(!batch.length)return;flushing=true;
  try{const auth=token(),r=await fetch(endpoint,{method:'POST',keepalive:true,signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},body:JSON.stringify({consent:true,events:batch})});const d=await r.json();if(!r.ok||!d.ok)throw Error('measurement_unavailable');
   if(d.excluded){stop();return;}const ids=new Set(batch.map(e=>e.event_id));put(queueKey,pending().filter(e=>!ids.has(e.event_id)));
  }catch{/* Retain events for online/pageshow or the next page; never block navigation. */}finally{flushing=false;}
  if(active&&pending().length&&pending()[0]?.event_id!==batch[0].event_id)timer=setTimeout(flush,300);
 }
 function track(event_name,details={}){
  if(!events.has(event_name)||!active||!allowed())return false;const s=current(),e={event_id:crypto.randomUUID(),session_id:s.id,occurred_at:new Date().toISOString(),event_name,page,source:s.source,medium:s.medium,campaign:s.campaign,content:s.content,property_code:details.property_code||property(),device:/iPad|Tablet/i.test(navigator.userAgent)?'tablet':/iPhone|Android|Mobile/i.test(navigator.userAgent)?'mobile':'desktop',view:details.view==='moments'||window.Villegram?.isHome?.()?'moments':'site'};
  for(const k of ['nights','guests','available_count','destination'])if(details[k]!==undefined)e[k]=details[k];
  put(queueKey,[...pending(),e].slice(-50));clearTimeout(timer);timer=setTimeout(flush,300);return true;
 }
 function contact(url){try{const u=new URL(url.href||url,location.href);if(u.origin!=='https://wa.me'||u.pathname!=='/'+C.whatsappNumber.replace(/\D/g,''))return;const now=Date.now();if(now-lastContact<1500)return;lastContact=now;if(track('whatsapp_clicked'))flush();}catch{}}
 function stop(){active=false;clearTimeout(timer);session=null;pageRecorded=false;try{sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(queueKey)}catch{}}
 function start(){if(!allowed()){stop();return;}active=true;session=read(sessionKey);current();if(!pageRecorded){pageRecorded=true;track('page_view');if(property())track('property_viewed');}flush();}
 window.VilleJourney={track,contact};
 window.addEventListener('ville:measurement-consent',start);
 window.addEventListener('storage',e=>{if(e.key===consentKey||e.key==='ville-measurement-excluded')start();});
 window.addEventListener('online',flush);window.addEventListener('pageshow',start);window.addEventListener('pagehide',flush);
 document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(!a)return;try{const u=new URL(a.href,location.href);contact(u);const host=u.hostname;const destination=/(^|\.)airbnb\.(com|com\.br)$/.test(host)?'airbnb':/(^|\.)booking\.com$/.test(host)?'booking':null;if(destination&&track('external_booking_clicked',{destination}))flush();}catch{}},true);
 start();
})();
