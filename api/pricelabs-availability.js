import {publicServiceTarget} from '../scripts/public-service-target.mjs';
import {mapListingPrices} from '../scripts/listing-prices.mjs';

const peterAirbnbId = '1578917498054127140';

async function fetchPrices(listings, apiKey, start, end) {
  if (!listings.length) return [];
  if (!apiKey) throw new Error('missing_pricelabs_key');

  const response = await fetch('https://api.pricelabs.co/v1/listing_prices', {
    method: 'POST',
    headers: {'X-API-Key': apiKey, Accept: 'application/json', 'Content-Type': 'application/json'},
    body: JSON.stringify({listings: listings.map(({id, pms}) => ({id, pms}))}),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) {
    throw Object.assign(new Error('pricelabs_error'), {status: response.status});
  }
  const payload = await response.json();
  const rows = Array.isArray(payload) ? payload : payload?.data;
  if (!Array.isArray(rows)) throw new Error('invalid_pricelabs_response');
  return mapListingPrices(listings, rows, start, end);
}

async function previewFallback(start,end){
  const u='https://chalezinhoville.com.br/api/pricelabs-availability?start='+encodeURIComponent(start)+'&end='+encodeURIComponent(end);
  const r=await fetch(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(8000)});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data?.ok) throw new Error('production_pricelabs_fallback_failed');
  return {...data,source:'production-read-fallback'};
}

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET') return res.status(405).json({ok:false,error:'method_not_allowed'});
  const start=String(req.query.start||''),end=String(req.query.end||'');
  const valid=/^\d{4}-\d{2}-\d{2}$/;
  if(!valid.test(start)||!valid.test(end)||end<=start) return res.status(400).json({ok:false,error:'invalid_dates'});
  const key=process.env.PRICELABS_API_KEY;
  if(!key){
    if(process.env.VERCEL_ENV==='preview'){
      try{return res.status(200).json(await previewFallback(start,end))}
      catch(e){return res.status(502).json({ok:false,error:'preview_pricelabs_fallback_failed'})}
    }
    return res.status(500).json({ok:false,error:'missing_pricelabs_key'});
  }
  try{
    const target=publicServiceTarget(process.env,String(req.headers.host||''));
    const directory=await fetch(target.endpoint.replace(/\/[^/]+$/,'/rental-catalog')+'?action=pricing_sources',{signal:AbortSignal.timeout(8000)});
    const catalog=await directory.json();
    if(!directory.ok||!catalog.ok||!Array.isArray(catalog.listings)||!catalog.listings.length)throw Error('pricing_directory_unavailable');
    const listings=catalog.listings;
    const primary = [];
    const peter = [];
    for (const listing of listings) {
      const group = listing.pms === 'airbnb' && String(listing.id) === peterAirbnbId ? peter : primary;
      group.push(listing);
    }

    const accounts = [
      {listings: primary, apiKey: key},
      {listings: peter, apiKey: process.env.PRICELABS_AIRBNB_1578917498054127140_API_KEY}
    ].filter(account => account.listings.length);
    const responses = await Promise.allSettled(accounts.map(account =>
      fetchPrices(account.listings, account.apiKey, start, end)
    ));
    if (responses.every(response => response.status === 'rejected')) {
      return res.status(responses[0].reason?.status || 502).json({ok:false,error:'pricelabs_error'});
    }
    const pricesByProperty = new Map();
    for (const [index, response] of responses.entries()) {
      const prices = response.status === 'fulfilled'
        ? response.value
        : mapListingPrices(accounts[index].listings, [], start, end);
      for (const price of prices) pricesByProperty.set(price.property_id, price);
    }
    const result = listings.map(listing => pricesByProperty.get(listing.property_id));
    return res.status(200).json({ok:true,start,end,listings:result});
  }catch(e){return res.status(502).json({ok:false,error:e?.name==='TimeoutError'?'pricelabs_timeout':'pricelabs_unreachable'});}
}
