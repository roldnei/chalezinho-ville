// Seasonal presentation. Quoted accommodation prices remain unchanged.
(function(root){
 'use strict';
 const terms=Object.freeze({startsAt:'2026-11-30T00:00:00-03:00',endsAt:'2027-01-03T00:00:00-03:00',checkInFrom:'2026-12-23',checkOutThrough:'2027-01-03',propertyCodes:Object.freeze(['CH1','CH2','CH3']),gift:'Experiência romântica completa'});
 const active=(now=Date.now())=>now>=Date.parse(terms.startsAt)&&now<Date.parse(terms.endsAt);
 const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
 function eligible(stay,now=Date.now()){
  const code=stay?.code||stay?.property_code;
  return active(now)&&terms.propertyCodes.includes(code)&&(!stay.property_type||stay.property_type==='chalet')&&validDate(stay.check_in)&&validDate(stay.check_out)&&stay.check_in>=terms.checkInFrom&&stay.check_out<=terms.checkOutThrough&&stay.check_out>stay.check_in;
 }
 const message=(stay,now=Date.now())=>eligible(stay,now)?'Promoção de Natal e Ano Novo: experiência romântica completa de presente, sem custo adicional, para esta estadia. Válida nos chalés Signature, Essenza e Amore, com entrada a partir de 23/12/2026 e saída até 03/01/2027.':'';
 const badge=(stay,kind='card',now=Date.now())=>eligible(stay,now)?'<span class="holiday-'+(kind==='moments'?'moments':'card')+'-promo" title="Natal e Ano Novo: experiência romântica completa de presente"><span>Natal e Ano Novo</span><strong>Presente romântico</strong></span>':'';
 root.VilleHolidayPromotion=Object.freeze({terms,active,eligible,message,badge});
 const honeymoonTerms=Object.freeze({minNights:3,propertyCodes:terms.propertyCodes,gift:'Experiência romântica grátis'});
 function honeymoonDates(stay){
  if(!validDate(stay?.check_in)||!validDate(stay?.check_out)||stay.check_out<=stay.check_in)return false;
  const start=new Date(stay.check_in+'T12:00:00Z'),nights=(Date.parse(stay.check_out+'T12:00:00Z')-start.getTime())/86400000;
  // The whole stay fits between Sunday arrival and Thursday departure.
  return Number.isInteger(nights)&&nights>=honeymoonTerms.minNights&&start.getUTCDay()+nights<=4;
 }
 const honeymoonEligible=stay=>stay?.promotion==='honeymoon'&&honeymoonTerms.propertyCodes.includes(stay.code||stay.property_code)&&(!stay.property_type||stay.property_type==='chalet')&&honeymoonDates(stay);
 function promotionMessage(stay,now=Date.now()){
  if(honeymoonEligible(stay))return 'Super Lua de Mel: viagem de lua de mel com experiência romântica grátis, sem custo adicional. Promoção para estadias a partir de 3 diárias entre domingo e quinta, nos chalés Signature, Essenza e Amore. Datas e presente serão confirmados no atendimento.';
  return message(stay,now);
 }
 root.VillePromotions=Object.freeze({honeymoonTerms,honeymoonDates,honeymoonEligible,message:promotionMessage,refreshBooking:renderBookingPromotion});
 if(!root.document)return;
 function renderBookingPromotion(){
  const node=root.document.querySelector('#booking-promotion');if(!node)return;
  const promotion=new URLSearchParams(root.location.search).get('promotion');
  if(!['honeymoon','year_end'].includes(promotion)){node.hidden=true;return}
  node.hidden=false;
  const honeymoon=promotion==='honeymoon',live=honeymoon||active();
  node.innerHTML='<h2>'+(honeymoon?'Super Lua de Mel':'Natal e Ano Novo')+'</h2><p>'+(honeymoon?'Casou no sábado? Comece a lua de mel com uma experiência romântica grátis. Reserve a partir de 3 diárias, com a estadia entre domingo e quinta.':'Experiência romântica completa de presente para estadias com entrada a partir de 23/12/2026 e saída até 03/01/2027.')+'</p><p>Exclusivo para os chalés Signature, Essenza e Amore.</p><p class="promotion-date-status" role="status"></p>';
  const update=()=>{
   const stay={check_in:root.document.querySelector('#book-in')?.value,check_out:root.document.querySelector('#book-out')?.value};
   const note=node.querySelector('[role=status]');
   if(!live){note.textContent='Esta promoção já encerrou. Você pode consultar outras datas.';return}
   if(!stay.check_in||!stay.check_out){note.textContent='Escolha suas datas para consultar a disponibilidade.';return}
   const matches=honeymoon?honeymoonDates(stay):eligible({...stay,code:'CH1'});
   note.textContent=matches?'Datas dentro da promoção. Consulte a disponibilidade dos chalés.':honeymoon?'Para receber o presente, escolha a partir de 3 diárias entre domingo e quinta, com saída até quinta-feira.':'Para receber o presente, escolha entrada a partir de 23/12 e saída até 03/01.';
  };
  for(const id of ['#book-in','#book-out']){const input=root.document.querySelector(id);if(input&&!input.dataset.promotionBound){input.addEventListener('change',renderBookingPromotion);input.dataset.promotionBound='true'}}
  update();
 }
 function render(){
  const live=active();
  root.document.querySelectorAll('[data-holiday-promotion]').forEach(banner=>{
   banner.dataset.promotionState=live?'active':'ended';
   banner.querySelectorAll('[data-promotion-active]').forEach(node=>node.hidden=!live);
   banner.querySelectorAll('[data-promotion-ended]').forEach(node=>node.hidden=live);
  });
 }
 function start(){render();renderBookingPromotion()}
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 root.addEventListener('pageshow',start);
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)start()});
})(typeof window==='undefined'?globalThis:window);
