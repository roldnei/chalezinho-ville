import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lodgingLaunchPrice} from '../supabase/functions/_shared/lodging-launch.ts';
import {shiftDate} from '../supabase/functions/_shared/availability.ts';
const configs=JSON.parse(readFileSync(new URL('../scripts/airbnb-reference-rules-20261130.json',import.meta.url)));
const price=(code,values,start='2026-12-25',today='2026-11-30',rules=configs[code])=>lodgingLaunchPrice({features:{channel_pricing:{airbnb_reference:rules}},pricing_days:values.map((price,i)=>({date:shiftDate(start,i),price}))},values.reduce((s,n)=>s+Math.round(n*100),0),29000,today);
test('all five properties price the same nine-night reference stay using their own Airbnb rules and cleaning',()=>{
 const cases=[['CH1',[1197,1387,1245,1264,1322,1512,1413,1611,1793],906417],['CH2',[1105,1180,1102,993,1134,1450,1177,1462,1621],801966],['CH3',[1000,1100,900,1050,1150,1400,1500,1450,1241],771958],['AP_CENTRO',[516,653,618,672,776,1015,1173,1166,1286],674289],['AP_MORRO',[1233,1105,1146,1154,1367,2159,2743,2716,2370],1183496]];
 for(const [code,days,total] of cases){const result=price(code,days);assert.equal(result.total_cents,total,code);assert.equal(result.lines[1].net_cents,configs[code].cleaning_fee_cents);assert.equal(result.lines.reduce((s,l)=>s+l.net_cents,0),total);assert.equal(result.gross_cents-result.discount_cents,total)}
 // Live Airbnb observations: Amore R$7,719.58; Essenza R$8,019.71.
 // Airbnb's undisclosed allocation may differ by residual cents per night.
 assert.ok(Math.abs(price('CH2',cases[1][1]).total_cents-801971)<=9);
});
test('length of stay takes precedence over lead-time discounts; longest threshold applies without stacking',()=>{
 for(const [nights,bps] of [[3,500],[7,1000],[21,2000],[28,4000]]){const r=price('CH1',Array(nights).fill(100),'2027-02-01');assert.ok(r.channel_reference.days.every(d=>d.stay_discount_bps===bps&&d.non_refundable_bps===0))}
 assert.equal(price('AP_CENTRO',Array(35).fill(100),'2027-02-01').channel_reference.days[0].stay_discount_bps,800);
});
test('late booking applies to the entire stay based on check-in and not only the first eligible nights',()=>{
 const rules={version:1,enabled:true,last_minute:{horizon_days:7,discount_bps:500}};
 assert.equal(price('CH3',[100,100],'2026-12-07','2026-11-30',rules).total_cents,48000);
 assert.equal(price('CH3',[100,100],'2026-12-08','2026-11-30',rules).total_cents,49000);
});
test('non-refundable lead time, sixty-day checkout exclusion, long stays and disabled apartment option',()=>{
 assert.equal(price('CH2',[100,100],'2026-12-06').channel_reference.days[0].non_refundable_bps,0);
 assert.equal(price('CH2',[100,100],'2026-12-07').channel_reference.days[0].non_refundable_bps,1000);
 assert.equal(price('CH2',[100,100],'2027-01-27').channel_reference.days[0].non_refundable_bps,0);
 assert.equal(price('CH2',Array(28).fill(100),'2026-12-07').channel_reference.days[0].non_refundable_bps,0);
 assert.equal(price('AP_CENTRO',[100,100]).channel_reference.days[0].non_refundable_bps,0);
});
test('new listing beats duration; custom promotion uses its recorded median only on the selected date',()=>{
 assert.equal(price('AP_MORRO',Array(28).fill(100),'2027-02-01').channel_reference.days[0].stay_discount_bps,2000);
 const result=price('CH2',[650,650],'2026-12-11');assert.equal(result.channel_reference.days[0].reference_cents,63100);assert.equal(result.channel_reference.days[0].stay_discount_bps,2000);assert.equal(result.channel_reference.days[1].reference_cents,65000);assert.equal(result.channel_reference.days[1].stay_discount_bps,0);
});
test('configuration is not mutated, excluded guest nights are respected, and malformed prices fail closed',()=>{
 const rules=structuredClone(configs.CH3);rules.site_guest_discount.excluded_dates=['2026-12-25'];const before=structuredClone(rules);
 const r=price('CH3',[100,100],'2026-12-25','2026-11-30',rules);assert.equal(r.channel_reference.days[0].guest_discount_bps,0);assert.equal(r.channel_reference.days[1].guest_discount_bps,1500);assert.deepEqual(rules,before);
 for(const rule of [{...rules,version:2},{...rules,last_minute:{horizon_days:7,discount_bps:10001}},{...rules,cleaning_fee_cents:-1}])assert.throws(()=>price('CH3',[100,100],'2026-12-25','2026-11-30',rule),/launch_price_unavailable/);
 assert.throws(()=>lodgingLaunchPrice({features:{channel_pricing:{airbnb_reference:rules}},pricing_days:[{date:'2026-12-25',price:100},{date:'2026-12-27',price:100}]},20000,29000,'2026-11-30'),/launch_price_unavailable/);
 assert.throws(()=>lodgingLaunchPrice({features:{channel_pricing:{airbnb_reference:rules}},pricing_days:[{date:'2026-12-25',price:100}]},20000,29000,'2026-11-30'),/launch_price_unavailable/);
});
