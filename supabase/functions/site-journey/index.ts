import {createClient} from 'npm:@supabase/supabase-js@2.57.4';
import {journeyInput,journeyReport} from '../_shared/site-journey.ts';
const project=Deno.env.get('SUPABASE_URL')!,dev=project==='https://pxfqmnhqodqyaaqeyjgr.supabase.co';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-chalezinho-env','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{...cors,'Cache-Control':'no-store'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method==='GET')return json({ok:true,version:1,service:'site-journey'});
 if(req.method!=='POST')return json({ok:false,error:'method_not_allowed'},405);
 try{
  const text=await req.text();if(text.length>24000)return json({ok:false,error:'invalid_measurement_request'},400);
  const body=JSON.parse(text),report=body.operation==='report';
  if(!report){let origin;try{origin=new URL(req.headers.get('origin')||'')}catch{return json({ok:false,error:'origin_required'},403)}
   const allowed=dev?origin.hostname==='localhost'||origin.hostname==='127.0.0.1'||origin.hostname.endsWith('.vercel.app'):['chalezinhoville.com.br','www.chalezinhoville.com.br'].includes(origin.hostname);
   if(!allowed||(!dev&&origin.protocol!=='https:'))return json({ok:false,error:'origin_not_allowed'},403);
  }
  const db=createClient(project,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
  const token=req.headers.get('authorization');let profile:any=null;
  if(token){const user=await db.auth.getUser(token.replace(/^Bearer /i,''));if(user.error)return json({ok:false,error:'invalid_session'},401);const p=await db.from('profiles').select('role,pms_access_status').eq('id',user.data.user!.id).maybeSingle();if(p.error)throw Error('measurement_unavailable');profile=p.data;}
  if(report){if(profile?.role!=='admin'||profile?.pms_access_status!=='active')return json({ok:false,error:'admin_required'},403);return json(await journeyReport(db,Number(body.days),body.source||'all'));}
  if(['admin','host','staff','service_provider'].includes(profile?.role))return json({ok:true,excluded:true});
  const rows=journeyInput(body);const r=await db.from('analytics_events').insert(rows);if(r.error)throw Error('measurement_unavailable');return json({ok:true,accepted:rows.length});
 }catch(e){const error=e instanceof Error?e.message:'measurement_unavailable';return json({ok:false,error:error.startsWith('invalid_')?error:'measurement_unavailable'},error.startsWith('invalid_')?400:503);}
});
