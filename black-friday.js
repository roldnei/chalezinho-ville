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
 if(!root.document)return;
 function render(){
  const live=active();
  root.document.querySelectorAll('[data-holiday-promotion]').forEach(banner=>{
   banner.dataset.promotionState=live?'active':'ended';
   banner.querySelectorAll('[data-promotion-active]').forEach(node=>node.hidden=!live);
   banner.querySelectorAll('[data-promotion-ended]').forEach(node=>node.hidden=live);
  });
 }
 function start(){render()}
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start();
 root.addEventListener('pageshow',start);
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)start()});
})(typeof window==='undefined'?globalThis:window);
