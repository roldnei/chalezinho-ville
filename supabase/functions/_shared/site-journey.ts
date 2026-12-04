// First-party, consented journey events. No raw URLs, click IDs, IPs or guest data.
export const journeyEvents = new Set(['page_view','property_viewed','search_started','search_completed','search_failed','price_viewed','consultation_prepared','whatsapp_clicked','external_booking_clicked','view_changed']);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const pages=new Set(['/','/index.html','/reservar.html','/imovel.html','/chale-premium.html','/chale-com-hidro.html','/chale-romantico.html','/casas-e-apartamentos.html','/hospedagem.html','/guia-guarapari.html','/momentos/:publicacao','/galeria/CH1','/galeria/CH2','/galeria/CH3','/imoveis/apartamento-centro-guarapari','/imoveis/apartamento-praia-do-morro-guarapari']);
const codes=new Set(['CH1','CH2','CH3','AP_CENTRO','AP_MORRO']);
export function journeyInput(body:any,now=new Date()){
 if(body?.consent!==true||!Array.isArray(body.events)||!body.events.length||body.events.length>20)throw Error('invalid_measurement_request');
 return body.events.map((e:any)=>{
  if(!uuid.test(e?.event_id||'')||!/^access:[a-f0-9-]{36}$/i.test(e.session_id||'')||!journeyEvents.has(e.event_name)||!pages.has(e.page))throw Error('invalid_measurement_event');
  const at=Date.parse(e.occurred_at);if(!Number.isFinite(at)||at>now.getTime()+60000||at<now.getTime()-86400000)throw Error('invalid_measurement_time');
  const metadata:any={version:1,event_id:e.event_id,event:e.event_name,page:e.page,qa:body.qa===true};
  if(codes.has(e.property_code))metadata.property_code=e.property_code;
  for(const key of ['nights','guests','available_count'])if(Number.isInteger(e[key])&&e[key]>=0&&e[key]<=1000)metadata[key]=e[key];
  if(['site','moments'].includes(e.view))metadata.view=e.view;
  if(['mobile','tablet','desktop'].includes(e.device))metadata.device=e.device;
  if(['google','instagram','facebook','whatsapp','direct','other'].includes(e.source))metadata.source=e.source;
  for(const key of ['campaign','content'])if(typeof e[key]==='string'&&/^[a-zA-Z0-9_ .|\-]{1,100}$/.test(e[key]))metadata[key]=e[key];
  if(['cpc','organic','referral','direct','other'].includes(e.medium))metadata.medium=e.medium;
  if(['airbnb','booking'].includes(e.destination))metadata.destination=e.destination;
  return {event_name:'site_journey',anonymous_id:e.session_id,occurred_at:new Date(Math.min(at,now.getTime())).toISOString(),metadata};
 });
}
export function summarizeJourney(rows:any[],source='all'){
 const seen=new Set(),events=rows.filter(r=>{const m=r.metadata||{};if(m.qa||!m.event_id||seen.has(m.event_id))return false;seen.add(m.event_id);return source==='all'||m.source===source;}).sort((a,b)=>a.occurred_at.localeCompare(b.occurred_at));
 const sessions=new Map<string,any[]>(),pages=new Map<string,any>(),campaigns=new Map<string,any>();
 for(const r of events){const m=r.metadata;const session=sessions.get(r.anonymous_id)||[];session.push(r);sessions.set(r.anonymous_id,session);
  if(m.event==='page_view'){const key=m.page==='/'?'/index.html':m.page,p=pages.get(key)||{page:key,views:0,sessions:new Set()};p.views++;p.sessions.add(r.anonymous_id);pages.set(key,p);}
  const key=(m.source||'direct')+' / '+(m.campaign||'sem campanha'),c=campaigns.get(key)||{campaign:key,sessions:new Set(),whatsapp:new Set()};c.sessions.add(r.anonymous_id);if(m.event==='whatsapp_clicked')c.whatsapp.add(r.anonymous_id);campaigns.set(key,c);
 }
 const funnel=[['page_view','Entrada no site'],['property_viewed','Imóvel visitado'],['search_started','Consulta de datas iniciada'],['search_completed','Consulta concluída'],['search_failed','Falha na consulta'],['price_viewed','Preço apresentado'],['consultation_prepared','Resumo preparado'],['whatsapp_clicked','Abertura do WhatsApp'],['external_booking_clicked','Saída para Airbnb/Booking']].map(([event,label])=>({event,label,sessions:[...sessions.values()].filter(rs=>rs.some(r=>r.metadata.event===event)).length,events:events.filter(r=>r.metadata.event===event).length}));
 const paths=new Map<string,number>();for(const rs of sessions.values()){const steps:string[]=[];for(const r of rs){const m=r.metadata,label=m.event==='page_view'?(m.page==='/'?'/index.html':m.page):m.event==='whatsapp_clicked'?'WhatsApp':m.event==='external_booking_clicked'?m.destination:null;if(label&&label!==steps.at(-1)&&steps.length<12)steps.push(label);}if(steps.length){const key=steps.join(' → ');paths.set(key,(paths.get(key)||0)+1);}}
 return {sessions:sessions.size,page_views:events.filter(r=>r.metadata.event==='page_view').length,last_event_at:events.at(-1)?.occurred_at||null,funnel,pages:[...pages.values()].map(p=>({...p,sessions:p.sessions.size})).sort((a,b)=>b.views-a.views),campaigns:[...campaigns.values()].map(c=>({...c,sessions:c.sessions.size,whatsapp:c.whatsapp.size})).sort((a,b)=>b.sessions-a.sessions),paths:[...paths].map(([path,sessions])=>({path,sessions})).sort((a,b)=>b.sessions-a.sessions).slice(0,20)};
}
export async function journeyReport(db:any,days:number,source:string,now=new Date()){
 if(![7,30,90].includes(days)||!['all','google'].includes(source))throw Error('invalid_period');
 const end=now.toISOString(),start=new Date(now.getTime()-days*86400000).toISOString(),rows:any[]=[];
 for(let offset=0;offset<=100000;offset+=1000){const r=await db.from('analytics_events').select('anonymous_id,occurred_at,metadata').eq('event_name','site_journey').gte('occurred_at',start).lt('occurred_at',end).order('id',{ascending:true}).range(offset,offset+999);if(r.error)throw Error('measurement_unavailable');if(offset===100000&&r.data?.length)throw Error('measurement_volume_limit');rows.push(...r.data||[]);if((r.data||[]).length<1000)break;}
 return {ok:true,days,start,end,...summarizeJourney(rows,source)};
}
