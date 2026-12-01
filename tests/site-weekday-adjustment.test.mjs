import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {lodgingLaunchPrice} from '../supabase/functions/_shared/lodging-launch.ts';
import {shiftDate} from '../supabase/functions/_shared/availability.ts';
const rule=JSON.parse(readFileSync(new URL('../scripts/site-weekday-adjustment-20261201.json',import.meta.url)));
const configs=JSON.parse(readFileSync(new URL('../scripts/airbnb-reference-rules-20261130.json',import.meta.url)));
function price(start,values,{adjustments=[rule],reference={enabled:true,version:1},today='2026-11-30'}={}){
 const p={features:{channel_pricing:{airbnb_reference:reference,site_adjustments:adjustments}},pricing_days:values.map((price,i)=>({date:shiftDate(start,i),price}))};
 return lodgingLaunchPrice(p,values.reduce((s,n)=>s+Math.round(n*100),0),29000,today);
}
test('each Sunday-through-Thursday night is increased 20%, including a Thursday; Friday and Saturday stay unchanged',()=>{
 const r=price('2026-12-06',Array(7).fill(100));
 assert.deepEqual(r.channel_reference.days.map(d=>d.net_cents),[12000,12000,12000,12000,12000,10000,10000]);
 assert.equal(r.total_cents,109000);assert.equal(r.lines[1].net_cents,29000);assert.equal(r.gross_cents-r.discount_cents,r.total_cents);
});
test('date limits apply to each occupied night, stop after December 21, and never include the checkout night',()=>{
 assert.equal(price('2026-11-30',[100]).total_cents,39000);
 assert.equal(price('2026-12-01',[100]).total_cents,41000);
 assert.equal(price('2026-12-21',[100]).total_cents,41000);
 assert.equal(price('2026-12-22',[100]).total_cents,39000);
 assert.equal(price('2026-12-20',[100,100,100]).total_cents,63000);
 assert.equal(price('2026-12-18',[100,100]).total_cents,49000);
 assert.equal(price('2026-12-25',[100,100,100]).total_cents,59000);
 assert.equal(price('2026-12-20',[100]).site_pricing.accommodation_adjustment_cents,2000);
});
test('the three chalets increase their discounted accommodation amounts, retaining individual cleaning and accounting identities',()=>{
 for(const code of ['CH1','CH2','CH3']){
  const reference=configs[code],values=[600,625.33,799.12],baseline=price('2026-12-13',values,{reference,adjustments:[]}),result=price('2026-12-13',values,{reference});
  const expected=baseline.channel_reference.days.reduce((sum,d)=>sum+Math.round(d.net_cents*1.2),reference.cleaning_fee_cents);
  assert.equal(result.total_cents,expected,code);assert.equal(result.lines[1].net_cents,reference.cleaning_fee_cents);
  assert.equal(result.site_pricing.reference_total_cents,baseline.total_cents);
  assert.equal(result.gross_cents-result.discount_cents,result.total_cents);assert.ok(result.discount_cents>=0);
  assert.ok(result.channel_reference.days.every((d,i)=>d.airbnb_net_cents===baseline.channel_reference.days[i].net_cents&&d.site_adjustment_bps===2000));
 }
});
test('7% card fee is applied after the 20% increase and unchanged cleaning, using persisted payment terms',()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(readFileSync(new URL('../site-prices.js',import.meta.url),'utf8'),ctx);
 ctx.VillePrices.configure([{property_id:3,credit_fee_bps:700,installments_count:10,cash_price_source:'quote'}]);
 const cash=price('2026-12-13',[1000]).total_cents;assert.equal(cash,149000);
 const card=ctx.VillePrices.installment(cash,3);assert.equal(card.total_cents,159430);assert.equal(card.value_cents,15943);
 const zeroCleaning=price('2026-12-13',[1000],{reference:{enabled:true,version:1,cleaning_fee_cents:0}}).total_cents;
 assert.equal(zeroCleaning,120000);assert.equal(ctx.VillePrices.installment(zeroCleaning,3).total_cents,128400);
});
test('no configured adjustment leaves apartment prices unchanged; overlaps and malformed settings fail closed',()=>{
 for(const code of ['AP_CENTRO','AP_MORRO']){const result=price('2026-12-13',[400,400,400],{reference:configs[code],adjustments:[]});assert.equal(result.site_pricing,undefined);assert.ok(result.channel_reference.days.every(d=>d.site_adjustment_bps===undefined))}
 for(const bad of [{...rule,weekdays:[7]},{...rule,weekdays:[0,0]},{...rule,start_date:'2026-12-22'},{...rule,adjustment_bps:10001}])assert.throws(()=>price('2026-12-13',[100],{adjustments:[bad]}),/launch_price_unavailable/);
 assert.throws(()=>price('2026-12-13',[100],{adjustments:[rule,{...rule,code:'overlap'}]}),/launch_price_unavailable/);
 const original=structuredClone(rule);price('2026-12-13',[100],{adjustments:[original]});assert.deepEqual(original,rule);
 assert.equal(price('2026-12-13',[100],{adjustments:[{...rule,enabled:false}]}).total_cents,39000);
});
