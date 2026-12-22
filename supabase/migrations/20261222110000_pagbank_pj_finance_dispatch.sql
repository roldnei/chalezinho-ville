-- The existing DEV cron calls this function every five minutes. Route the
-- separate PJ guarantee lifecycle without changing the legacy schedule.
create or replace function public.dispatch_finance_lifecycle() returns bigint
language plpgsql security definer set search_path='' as $$
declare target text; secret text; request_id bigint; pj_request_id bigint;
begin
 select decrypted_secret into target from vault.decrypted_secrets where name='finance_project_url';
 select decrypted_secret into secret from vault.decrypted_secrets where name='guarantee_dispatch_secret';
 if target <> 'https://pxfqmnhqodqyaaqeyjgr.supabase.co' or length(secret)<32 then
   raise exception 'isolated_finance_dispatch_not_configured';
 end if;
 select net.http_post(url:=target||'/functions/v1/guarantee-preview',
   headers:=jsonb_build_object('Content-Type','application/json','x-chalezinho-env','development','x-guarantee-dispatch-secret',secret),
   body:='{}'::jsonb,timeout_milliseconds:=60000) into request_id;
 select net.http_post(url:=target||'/functions/v1/guarantee-preview-pj',
   headers:=jsonb_build_object('Content-Type','application/json','x-chalezinho-env','development','x-guarantee-dispatch-secret',secret),
   body:='{}'::jsonb,timeout_milliseconds:=60000) into pj_request_id;
 return request_id;
end $$;
