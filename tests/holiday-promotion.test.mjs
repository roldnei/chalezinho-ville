import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
const code=await readFile(new URL('../black-friday.js',import.meta.url),'utf8');
const scope={};vm.runInNewContext(code,scope);const campaign=scope.VilleHolidayPromotion;
const now=Date.parse('2026-11-30T12:00:00-03:00');
const stay=(check_in='2026-12-23',check_out='2027-01-03',property_code='CH1')=>({check_in,check_out,property_code});

test('gift applies only to stays wholly inside the holiday period and to the three chalets',()=>{
 for(const code of ['CH1','CH2','CH3'])assert.equal(campaign.eligible(stay('2026-12-23','2027-01-03',code),now),true);
 for(const s of [stay('2026-12-22','2026-12-26'),stay('2027-01-02','2027-01-04'),stay('2027-01-03','2027-01-03'),stay('2026-12-25','2026-12-24'),stay('2026-02-30','2026-12-26'),stay('2026-12-23','2026-12-26','AP_CENTRO'),stay('2026-12-23','2026-12-26','AP_MORRO'),{...stay(),property_type:'apartment'},null])assert.equal(campaign.eligible(s,now),false);
 assert.equal(campaign.eligible(stay(),Date.parse(campaign.terms.endsAt)),false);
 assert.equal(campaign.message(stay('2026-12-22','2026-12-26'),now),'');
 assert.equal(campaign.badge(stay('2027-01-02','2027-01-04'),'card',now),'');
 assert.match(campaign.message(stay(),now),/experiência romântica completa de presente, sem custo adicional/);
 assert.match(campaign.badge(stay(),'card',now),/holiday-card-promo/);
 assert.match(campaign.badge(stay(),'moments',now),/holiday-moments-promo/);
});

test('expired banner hides the gift without retaining the old promotion',()=>{
 const dom=new JSDOM('<body><a data-holiday-promotion><span data-promotion-active>Presente</span><span data-promotion-ended hidden>Consulte nossas próximas experiências</span></a></body>',{runScripts:'outside-only'}),w=dom.window;
 try{w.Date.now=()=>Date.parse(campaign.terms.endsAt);w.eval(code);w.document.dispatchEvent(new w.Event('DOMContentLoaded'));assert.equal(w.document.querySelector('[data-holiday-promotion]').dataset.promotionState,'ended');assert.equal(w.document.querySelector('[data-promotion-active]').hidden,true);assert.equal(w.document.querySelector('[data-promotion-ended]').hidden,false)}finally{w.close()}
});

test('home advertises the complete gift, links to date selection, and never promises it for apartments',async()=>{
 const home=new JSDOM(await readFile(new URL('../index.html',import.meta.url),'utf8'));
 const banner=home.window.document.querySelector('[data-holiday-promotion]');assert.equal(banner.getAttribute('href'),'reservar.html?mode=stay&promotion=year_end');assert.match(banner.textContent,/Experiência romântica completa de presente/);assert.match(banner.textContent,/23\/12 a 03\/01/);assert.match(home.window.document.querySelector('.home-promotions').textContent,/Signature, Essenza e Amore/);assert.equal(home.window.document.querySelectorAll('.home-promo-card').length,2);assert.doesNotMatch(banner.textContent,/Black Friday|-15%/i);home.window.close();
 for(const name of ['casas-e-apartamentos.html','hospedagem.html']){const page=new JSDOM(await readFile(new URL('../'+name,import.meta.url),'utf8'));assert.equal(page.window.document.querySelector('[data-holiday-promotion]'),null);page.window.close()}
});

for(const example of [
 {name:'year-end',promotion:'year_end',start:'2026-12-23',end:'2026-12-26',gift:true},
 {name:'honeymoon Sunday to Wednesday',promotion:'honeymoon',start:'2026-12-06',end:'2026-12-09',gift:true},
 {name:'honeymoon Monday to Thursday',promotion:'honeymoon',start:'2026-12-07',end:'2026-12-10',gift:true},
 {name:'honeymoon four nights Sunday to Thursday',promotion:'honeymoon',start:'2026-12-06',end:'2026-12-10',gift:true},
 {name:'outside weekday window',promotion:'honeymoon',start:'2026-12-10',end:'2026-12-13',gift:false},
 {name:'without honeymoon declaration',promotion:'',start:'2026-12-06',end:'2026-12-09',gift:false}
])test('WhatsApp promotion: '+example.name+'; confirmed price is preserved',async()=>{
 const dom=new JSDOM(await readFile(new URL('../reservar.html',import.meta.url),'utf8'),{url:'https://qa.example/reservar.html?mode=stay&promotion='+example.promotion,runScripts:'outside-only'}),w=dom.window;
 try{
  let clock=Date.parse('2026-11-30T12:00:00-03:00');w.Date.now=()=>clock;
  w.CHALEZINHO_CONFIG={releaseProfile:'whatsapp',bookingEngine:'https://qa.example/engine',supabaseUrl:'https://qa.example',supabaseKey:'fixture',whatsappNumber:'5593991592266',environment:'development'};
  w.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}})}})};w.VilleImages={set:(img,url)=>img.src=url};w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  const property={id:1,code:'CH1',property_type:'chalet',name:'Ville Signature',available:true,features:{},cover_image:'assets/ch1-capa-casal-spa.webp',gallery:[],max_guests:2,from_stay_price:1250},calls=[];
  const terms=[{property_id:1,credit_fee_bps:700,installments_count:10,cash_price_source:'quote'}];
  w.fetch=async(url,options={})=>{
   if(String(url).includes('/rest/v1/'))return {ok:true,json:async()=>terms};
   const input=options.body?JSON.parse(options.body):{},action=new URL(url).searchParams.get('action')||input.action;calls.push(action);
   const quote={ok:true,consultation_pricing:{profile:'lodging-airbnb-reference-v1'},consulted_at:new Date().toISOString(),property,experiences:[],rate_options:[{code:'non_refundable',name:'Escapada',selectable:true,total_amount_cents:125000,contract_snapshot:{property_id:1,property_name:property.name,check_in:input.check_in||example.start,check_out:input.check_out||example.end,guests:2}}]};
   const data=action==='config'?{ok:true,purposes:[],experience_products:[],stay_offers:[]}:action==='property_media'?{ok:true,properties:[property]}:action==='search'?{ok:true,listings:[{...property,quote}]}:quote;
   return {ok:true,status:200,json:async()=>data};
  };
  for(const name of ['site-prices.js','black-friday.js','stay-offers.js','consultation-summary.js'])w.eval(await readFile(new URL('../'+name,import.meta.url),'utf8'));
  w.VillePrices.configure(terms);
  const source=await readFile(new URL('../booking.js',import.meta.url),'utf8'),at=source.lastIndexOf('init();');w.eval(source.slice(0,at)+'window.HolidayTest={init,search,openFlow,continueWhatsApp,state};'+source.slice(at+7));
  await w.HolidayTest.init();w.document.querySelector('#book-in').value=example.start;w.document.querySelector('#book-out').value=example.end;await w.HolidayTest.search();await w.HolidayTest.openFlow(1);await w.HolidayTest.continueWhatsApp();
  assert.equal(/experiência romântica.*(?:grátis|de presente)/i.test(w.document.querySelector('#summary-content').textContent),example.gift);
  const message=()=>new URL(w.document.querySelector('#whatsapp-open').href).searchParams.get('text');
  assert.equal(/experiência romântica.*(?:grátis|de presente)/i.test(message()),example.gift);assert.ok(message().includes(example.start.split('-').reverse().join('/')));assert.equal(w.HolidayTest.state.rate.total_amount_cents,125000);
  if(example.promotion==='year_end'){clock=Date.parse(campaign.terms.endsAt);await w.HolidayTest.continueWhatsApp();assert.doesNotMatch(message(),/experiência romântica completa/);assert.equal(w.HolidayTest.state.rate.total_amount_cents,125000)}
  assert.ok(calls.every(action=>['config','property_media','search','quote'].includes(action)));
 }finally{w.close();}
});


test('honeymoon dates require at least three nights wholly between Sunday and Thursday, and explicit honeymoon intent',()=>{
 const p=scope.VillePromotions;
 for(const [start,end] of [['2026-12-06','2026-12-09'],['2026-12-07','2026-12-10'],['2026-12-06','2026-12-10']]){
  assert.equal(p.honeymoonDates(stay(start,end)),true);
  for(const code of ['CH1','CH2','CH3'])assert.equal(p.honeymoonEligible({...stay(start,end,code),promotion:'honeymoon'}),true);
  assert.equal(p.honeymoonEligible(stay(start,end)),false);
 }
 for(const [start,end] of [['2026-12-06','2026-12-08'],['2026-12-06','2026-12-11'],['2026-12-07','2026-12-11'],['2026-12-10','2026-12-13'],['2026-12-04','2026-12-07'],['2026-12-06','2026-12-17'],['2026-12-09','2026-12-06'],['2026-02-30','2026-03-05']])assert.equal(p.honeymoonDates(stay(start,end)),false);
 for(const code of ['AP_CENTRO','AP_MORRO'])assert.equal(p.honeymoonEligible({...stay('2026-12-06','2026-12-09',code),promotion:'honeymoon'}),false);
 assert.equal(p.honeymoonDates(null),false);
});
