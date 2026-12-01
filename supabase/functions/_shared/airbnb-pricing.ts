import {shiftDate} from './availability.ts';
type Row=Record<string,any>;
const unavailable=():never=>{throw Error('launch_price_unavailable')};
function integer(value:any,min=0,max=10000){if(!Number.isSafeInteger(value)||value<min||value>max)unavailable();return value as number}
const bps=(value:any)=>integer(value,0,10000);
const date=(value:any)=>{if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T12:00:00Z'))||new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value)unavailable();return value as string};
const reduce=(cents:number,discount:number)=>Number(BigInt(cents)*BigInt(10000-discount)/10000n);
const adjust=(cents:number,change:number)=>Number((BigInt(cents)*BigInt(10000+change)+5000n)/10000n);
function monthsAfter(today:string,months:number){
 const d=new Date(today+'T12:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);
}
/** Channel rules are property data, not global price multipliers. No Airbnb
 * credentials or browser scraping are involved in a public quotation. */
export function airbnbReferencePrice(property:Row,baseCents:number,cleaningCents:number,today:string){
 const rules=property.features?.channel_pricing?.airbnb_reference;
 if(!rules?.enabled)return null;
 if(rules.version!==1)unavailable();date(today);integer(baseCents,0,Number.MAX_SAFE_INTEGER);integer(cleaningCents,0,Number.MAX_SAFE_INTEGER);
 const days=property.pricing_days;if(!Array.isArray(days)||!days.length||days.length>365)unavailable();
 const amounts=days.map((d:Row)=>({date:date(d.date),cents:integer(Math.round(Number(d.price)*100),0,Number.MAX_SAFE_INTEGER)}));
 if(amounts.some((d:Row,i:number)=>d.date!==shiftDate(amounts[0].date,i))||amounts.reduce((s:number,d:Row)=>s+d.cents,0)!==baseCents)unavailable();
 const start=amounts[0].date,end=shiftDate(start,amounts.length),nights=amounts.length;
 if(start<today)unavailable();
 const cleaning=rules.cleaning_fee_cents===undefined?cleaningCents:integer(rules.cleaning_fee_cents,0,100000000);
 const durations=rules.length_of_stay||[];if(!Array.isArray(durations)||durations.length>30)unavailable();
 const duration=durations.map((d:Row)=>({min_nights:integer(d.min_nights,1,365),discount_bps:bps(d.discount_bps)})).filter((d:Row)=>nights>=d.min_nights).sort((a:Row,b:Row)=>b.min_nights-a.min_nights)[0];
 const early=rules.early_bird,last=rules.last_minute,nr=rules.non_refundable,quality=rules.site_guest_discount;
 if(early){integer(early.months,1,24);bps(early.discount_bps)}
 if(last){integer(last.horizon_days,0,365);bps(last.discount_bps)}
 if(nr){bps(nr.discount_bps);integer(nr.min_lead_days,0,365);integer(nr.checkout_before_days,1,366);integer(nr.max_nights,1,365)}
 if(quality){bps(quality.discount_bps);if(!Array.isArray(quality.excluded_dates)||quality.excluded_dates.some((d:any)=>!date(d)))unavailable()}
 const newListing=rules.new_listing;if(newListing)bps(newListing.discount_bps);
 const promotions=rules.custom_promotions||[];if(!Array.isArray(promotions)||promotions.length>366)unavailable();
 const seen=new Set();for(const p of promotions){date(p.date);bps(p.discount_bps);integer(p.reference_nightly_cents,0,100000000);if(seen.has(p.date))unavailable();seen.add(p.date)}
 const rawAdjustments=property.features?.channel_pricing?.site_adjustments||[];
 if(!Array.isArray(rawAdjustments)||rawAdjustments.length>100)unavailable();
 const adjustments=rawAdjustments.filter((r:Row)=>r?.enabled===true),codes=new Set();
 for(const r of adjustments){
  if(typeof r.code!=='string'||!/^[-a-z0-9_]{1,80}$/.test(r.code)||codes.has(r.code))unavailable();codes.add(r.code);
  date(r.start_date);date(r.end_date);if(r.start_date>r.end_date)unavailable();integer(r.adjustment_bps,-10000,10000);
  if(!Array.isArray(r.weekdays)||!r.weekdays.length||r.weekdays.length>7||new Set(r.weekdays).size!==r.weekdays.length)unavailable();
  r.weekdays.forEach((d:any)=>integer(d,0,6));
 }
 const ordinary=duration?.discount_bps??(early&&start>=monthsAfter(today,early.months)?early.discount_bps:last&&start<=shiftDate(today,last.horizon_days)?last.discount_bps:0);
 const nonRefundable=nr&&start>=shiftDate(today,nr.min_lead_days)&&end<shiftDate(today,nr.checkout_before_days)&&nights<=nr.max_nights?nr.discount_bps:0;
 let gross=0,net=0,referenceNet=0,siteChange=0;const applied:Row[]=[];
 for(const day of amounts){
  const custom=promotions.find((p:Row)=>p.date===day.date),isNew=newListing?.enabled===true;
  const reference=!isNew&&custom?custom.reference_nightly_cents:day.cents;
  const main=isNew?newListing.discount_bps:custom?custom.discount_bps:ordinary;
  const guest=quality&&!quality.excluded_dates.includes(day.date)?quality.discount_bps:0;
  // Airbnb rounds each night's discounted amounts independently. Keep cents
  // throughout, conservatively truncating residual fractions of a cent.
  const afterNonRefundable=reduce(reference,nonRefundable),afterGuest=reduce(afterNonRefundable,guest),total=reduce(afterGuest,main);
  const matches=adjustments.filter((r:Row)=>day.date>=r.start_date&&day.date<=r.end_date&&r.weekdays.includes(new Date(day.date+'T12:00:00Z').getUTCDay()));
  if(matches.length>1)unavailable(); // Never accidentally compound overlapping site overrides.
  const rule=matches[0],change=rule?.adjustment_bps||0,final=adjust(total,change),delta=final-total;
  gross+=reference+Math.max(0,delta);net+=final;referenceNet+=total;siteChange+=delta;
  applied.push({date:day.date,reference_cents:reference,non_refundable_bps:nonRefundable,guest_discount_bps:guest,stay_discount_bps:main,...(rule?{airbnb_net_cents:total,site_adjustment_code:rule.code,site_adjustment_bps:change,site_adjustment_cents:delta}:{}),net_cents:final});
 }
 if(!Number.isSafeInteger(gross+cleaning)||!Number.isSafeInteger(net+cleaning))unavailable();
 return {gross_cents:gross+cleaning,discount_cents:gross-net,total_cents:net+cleaning,
  ...(adjustments.length?{site_pricing:{reference_accommodation_cents:referenceNet,accommodation_adjustment_cents:siteChange,cleaning_cents:cleaning,reference_total_cents:referenceNet+cleaning}}:{}),
  lines:[{key:'accommodation',gross_cents:gross,included:true,discount_cents:gross-net,net_cents:net},{key:'cleaning',gross_cents:cleaning,included:false,discount_cents:0,net_cents:cleaning}],
  channel_reference:{provider:'airbnb',rules_version:rules.version,verified_at:rules.verified_at||null,guest_reference:rules.guest_reference||'standard',days:applied}};
}
