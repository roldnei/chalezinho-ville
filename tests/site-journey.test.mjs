import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import vm from 'node:vm';
import ts from 'typescript';
import {journeyInput,summarizeJourney,journeyReport} from '../supabase/functions/_shared/site-journey.ts';
const now=new Date('2026-12-04T12:00:00Z');
const event=(overrides={})=>({event_id:crypto.randomUUID(),session_id:'access:'+crypto.randomUUID(),occurred_at:now.toISOString(),event_name:'page_view',page:'/index.html',...overrides});
test('collector only stores the explicit allowlist and valid, recent, consented events',()=>{
 const [r]=journeyInput({consent:true,events:[event({email:'private@example.com',page_url:'https://example/?private=1',gclid:'secret',message:'private',campaign:'cv_search_guarapari',source:'google'})]},now);
 assert.equal(r.metadata.campaign,'cv_search_guarapari');assert.ok(!JSON.stringify(r).includes('private'));assert.ok(!JSON.stringify(r).includes('secret'));
 for(const body of [{events:[event()]},{consent:true,events:[event({page:'/admin.html'})]},{consent:true,events:[event({page:'/index.html?email=x'})]},{consent:true,events:[event({event_name:'booking_confirmed'})]},{consent:true,events:[event({occurred_at:'2026-11-01'})]}])assert.throws(()=>journeyInput(body,now));
 assert.equal(journeyInput({consent:true,events:[event({page:'/imoveis/apartamento-centro-guarapari',property_code:'AP_CENTRO'})]},now)[0].metadata.property_code,'AP_CENTRO');
});
test('report deduplicates retries, excludes QA, separates Google, and retains ordered paths',()=>{
 const sid=event().session_id;const make=(name,page='/index.html',extra={})=>journeyInput({consent:true,events:[event({session_id:sid,event_name:name,page,source:'google',campaign:'cv_search_guarapari',...extra})]},now)[0];
 const a=make('page_view'),b=make('page_view','/reservar.html'),c=make('search_completed','/reservar.html'),d=make('whatsapp_clicked','/reservar.html');
 const direct=journeyInput({consent:true,events:[event({source:'direct'})]},now)[0],qa=journeyInput({consent:true,qa:true,events:[event()]},now)[0];
 const r=summarizeJourney([a,a,b,c,d,d,direct,qa],'google');assert.equal(r.sessions,1);assert.equal(r.page_views,2);assert.equal(r.funnel.find(x=>x.event==='whatsapp_clicked').events,1);assert.equal(r.campaigns[0].whatsapp,1);assert.match(r.paths[0].path,/index.html → \/reservar.html → WhatsApp/);assert.equal(summarizeJourney([a,direct,qa]).sessions,2);
});
test('pagination reads beyond 1000 and failures never become zero traffic',async()=>{
 const data=Array.from({length:1002},()=>journeyInput({consent:true,events:[event()]},now)[0]);const ranges=[];const db={from(){const q={select(){return q},eq(){return q},gte(){return q},lt(){return q},order(){return q},range(a,b){ranges.push(a);return {data:data.slice(a,b+1)}}};return q}};
 assert.equal((await journeyReport(db,7,'all',new Date(now.getTime()+1000))).page_views,1002);assert.deepEqual(ranges,[0,1000]);
 await assert.rejects(()=>journeyReport(db,1,'all'),/invalid_period/);
});
function browser({accepted=true,url='https://chalezinhoville.com.br/?utm_source=google&utm_medium=cpc&utm_campaign=cv_search_guarapari&email=secret',gpc=false,fail=false}={}){
 const dom=new JSDOM('<main></main><a id="wa" href="https://wa.me/5593991592266?text=private">Contato</a>',{url,runScripts:'outside-only'}),w=dom.window,calls=[];
 w.CHALEZINHO_CONFIG={supabaseUrl:'https://dev.example',environment:'development',whatsappNumber:'5593991592266'};if(accepted)w.localStorage.setItem('ville-marketing-consent-v1',JSON.stringify({value:'accepted',at:Date.now()}));
 Object.defineProperty(w.navigator,'globalPrivacyControl',{value:gpc});w.fetch=async(url,opts)=>{calls.push({url,body:JSON.parse(opts.body)});if(fail)throw Error('offline');return {ok:true,json:async()=>({ok:true})}};
 w.eval(readFileSync('access-metrics.js','utf8'));return {dom,w,calls};
}
const settle=()=>new Promise(r=>setTimeout(r,350));
test('browser observes consent, privacy signals, direct-target pages and strips URL/message data',async()=>{
 for(const options of [{accepted:false},{gpc:true}]){const {w,calls}=browser(options);await settle();assert.equal(calls.length,0);w.close();}
 const {w,calls}=browser({url:'https://chalezinhoville.com.br/imoveis/apartamento-centro-guarapari?email=secret&utm_source=google&utm_medium=cpc'});await settle();assert.equal(calls[0].body.events[0].property_code,'AP_CENTRO');assert.equal(calls[0].body.events[0].source,'google');assert.ok(!JSON.stringify(calls).includes('secret'));
 w.VilleJourney.contact(new w.URL('https://wa.me/5593991592266?text=private'));await settle();assert.equal(calls.flatMap(x=>x.body.events).filter(e=>e.event_name==='whatsapp_clicked').length,1);assert.ok(!JSON.stringify(calls).includes('private'));w.close();
});
test('late acceptance starts collection, revocation clears pending events, offline retry keeps IDs',async()=>{
 const {w,calls}=browser({accepted:false});w.localStorage.setItem('ville-marketing-consent-v1',JSON.stringify({value:'accepted',at:Date.now()}));w.dispatchEvent(new w.Event('ville:measurement-consent'));await settle();assert.equal(calls.length,1);
 w.localStorage.setItem('ville-marketing-consent-v1',JSON.stringify({value:'rejected',at:Date.now()}));w.dispatchEvent(new w.Event('ville:measurement-consent'));w.VilleJourney.track('search_started');await settle();assert.equal(calls.length,1);assert.equal(w.sessionStorage.getItem('ville-journey-pending:development'),null);w.close();
 const offline=browser({fail:true});await settle();const first=offline.calls[0].body.events[0].event_id;offline.w.fetch=async(url,opts)=>{offline.calls.push({body:JSON.parse(opts.body)});return {ok:true,json:async()=>({ok:true})}};offline.w.dispatchEvent(new offline.w.Event('online'));await settle();assert.equal(offline.calls.at(-1).body.events[0].event_id,first);offline.w.close();
});
test('public endpoint enforces admin reports, origin and internal-traffic exclusion before inserts',async()=>{
 const code=ts.transpileModule(readFileSync('supabase/functions/site-journey/index.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 async function run({role,operation,origin='https://chalezinhoville.com.br',consent=true}={}){let handler,inserts=0;const db={auth:{getUser:async()=>({data:{user:{id:'test'}}})},from(table){return {select(){return this},eq(){return this},maybeSingle:async()=>({data:{role,pms_access_status:'active'}}),insert:async()=>{inserts++;return {error:null}}}}};
 vm.runInNewContext(code,{exports:{},require:name=>name.startsWith('npm:')?{createClient:()=>db}:{journeyInput,journeyReport},Deno:{env:{get:k=>k==='SUPABASE_URL'?'https://irxsaladqhbzhkoaclxy.supabase.co':'test'},serve:h=>handler=h},URL,Response,Error});
 const r=await handler(new Request('https://example/',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(role?{Authorization:'Bearer fixture'}:{})},body:JSON.stringify({operation,consent,events:[event({occurred_at:new Date().toISOString()})]})}));return {status:r.status,body:await r.json(),inserts};}
 assert.equal((await run({operation:'report'})).status,403);assert.equal((await run({origin:'https://other.example'})).status,403);assert.equal((await run({consent:false})).status,400);
 const internal=await run({role:'admin'});assert.equal(internal.inserts,0);assert.equal(internal.body.excluded,true);assert.equal((await run()).inserts,1);
});
