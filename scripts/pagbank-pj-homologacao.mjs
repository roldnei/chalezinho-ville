// Sandbox only. The credential is read on hidden stdin, never stored in a file.
// Run with Node 24. Outputs contain the actual provider responses, sanitized.
import {writeFile, mkdir} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import {pagBankOrder, createPagBankOrder, getPagBankCardPublicKey, tokenizePagBankCard} from '../supabase/functions/booking-engine/pagbank.ts';
const BASE='https://sandbox.api.pagseguro.com';
const outputPath='../outputs/homologacao-pj-'+new Date().toISOString().replace(/[:.]/g,'-')+'/';
const out=new URL(outputPath,import.meta.url);
await mkdir(out,{recursive:true});
if(process.stdin.isTTY)process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
let buffer='';
const input=await new Promise(resolve=>process.stdin.on('data',chunk=>{buffer+=chunk;if(buffer.includes('\n'))resolve(buffer.slice(0,buffer.indexOf('\n')))}));
const {token}=JSON.parse(input);if(typeof token!=='string'||token.length<20)throw Error('sandbox_token_required');
const records=[],checks=[],run='pj-'+Date.now();
const sensitive=new Set(['encrypted','encryptedCard','security_code','number','tax_id','email','public_key','text','session']);
function clean(value,key=''){
 if(sensitive.has(key))return '[omitido]';
 if(key==='id'&&typeof value==='string'&&value.startsWith('CARD_'))return '[token de cartão omitido]';
 if(Array.isArray(value))return value.map(v=>clean(v));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,clean(v,k)]));
 return typeof value==='string'?value.replaceAll(token,'[credencial omitida]'):value;
}
const checkpoint=async()=>{
 await writeFile(new URL('evidencias.json',out),JSON.stringify({company_cnpj:'70.457.082/0001-83',environment:'PagBank Sandbox',run,at:new Date().toISOString(),checks,records},null,2));
 await writeFile(new URL('logs-request-response.txt',out),'CHALEZINHO VILLE — CONTA PJ 70.457.082/0001-83\nPAGBANK SANDBOX — TESTES REAIS, SEM MOVIMENTAÇÃO FINANCEIRA REAL\nCredenciais, cartão criptografado e identificação do comprador foram omitidos.\n\n'+records.map(r=>`${r.name}\n${r.at}\n${r.method} ${r.url}\nRequest\n${JSON.stringify(r.request,null,2)}\nResponse — HTTP ${r.http}\n${JSON.stringify(r.response,null,2)}\n`).join('\n'));
};
async function traced(url,options={}){
 if(![BASE,'https://sandbox.sdk.pagseguro.com'].some(base=>url===base||url.startsWith(base+'/')))throw Error('sandbox_endpoint_required');
 const response=await fetch(url,{...options,signal:AbortSignal.timeout(30000)});
 const text=await response.text();let body;try{body=JSON.parse(text)}catch{body={unparsed_response:text.slice(0,300)}}
 records.push({name:phase,at:new Date().toISOString(),method:options.method||'GET',url,http:response.status,
  request:options.body?clean(JSON.parse(options.body)):null,response:clean(body)});await checkpoint();
 return new Response(text,{status:response.status,headers:response.headers});
}
const request=async(path,method='GET',body,key)=>{
 const r=await traced(BASE+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json',...(key?{'x-idempotency-key':key}:{})},...(body?{body:JSON.stringify(body)}:{})});
 return {http:r.status,body:await r.json().catch(()=>null)};
};
let phase='Chave pública da nova conta PJ';
const publicKey=await getPagBankCardPublicKey(token,traced);
const sdk=await (await fetch('https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js')).text();
const dom=new JSDOM('',{runScripts:'outside-only',url:'https://chalezinhoville.com.br'});dom.window.eval(sdk);
function encrypt(number='4539620659922097'){
 const r=dom.window.PagSeguro.encryptCard({publicKey,holder:'Pessoa Sintetica QA',number,expMonth:'12',expYear:'2030',securityCode:'123'});
 if(r.hasErrors||!r.encryptedCard)throw Error('sandbox_encryption_failed');return r.encryptedCard;
}
const customer={name:'Pessoa Sintetica QA',email:'qa-pj@example.test',taxId:'12345678909',phone:{area:'27',number:'999999999'}};
const build=(label,amount,extra)=>pagBankOrder({referenceId:run+'-'+label,amountCents:amount,customer,notificationUrl:'https://pxfqmnhqodqyaaqeyjgr.supabase.co/functions/v1/pagbank-webhook',...extra});
async function create(label,amount,extra){phase=label;const order=build(label,amount,extra);return {order,result:await createPagBankOrder('sandbox',token,order,traced)}}
const check=(name,pass,details={})=>{checks.push({name,pass,...details});console.log(JSON.stringify({name,pass,...details}));};
async function lookup(result){return request('/orders/'+result.orderId)}
async function change(result,operation,value,label){phase=label;const r=await request('/charges/'+result.chargeId+'/'+operation,'POST',{amount:{value}},run+'-'+label);check(label,[200,201,202].includes(r.http),{http:r.http,status:r.body?.status});return r;}
try{
 const pix=await create('pix-criacao',8001,{method:'pix',expiresAt:new Date(Date.now()+900000)});
 check('Pix criado',pix.result.status==='WAITING',{order:pix.result.orderId,charge:pix.result.chargeId});
 const credit=await create('credito-avista',2701,{method:'card',encryptedCard:encrypt(),installments:1,storeCard:true});
 check('Crédito à vista',credit.result.status==='PAID',{order:credit.result.orderId,charge:credit.result.chargeId});
 const replay=await createPagBankOrder('sandbox',token,credit.order,traced);
 check('Idempotência crédito',replay.orderId===credit.result.orderId&&replay.chargeId===credit.result.chargeId);
 await change(credit.result,'cancel',1000,'credito-estorno-parcial');
 await change(credit.result,'cancel',1701,'credito-estorno-saldo');
 phase='credito-consulta-final';const creditFinal=await lookup(credit.result);
 check('Crédito devolvido integralmente',creditFinal.body?.charges?.[0]?.amount?.summary?.refunded===2701);
 const installment=await create('credito-parcelado',6001,{method:'card',encryptedCard:encrypt(),installments:3});
 check('Crédito parcelado',installment.result.status==='PAID',{order:installment.result.orderId});
 await change(installment.result,'cancel',6001,'credito-parcelado-estorno');
 const declined=await create('credito-recusado',2701,{method:'card',encryptedCard:encrypt('4929291898380766'),installments:1});
 check('Crédito recusado',declined.result.status==='DECLINED',{order:declined.result.orderId});
 phase='cartao-validacao-tokenizacao';const card=await tokenizePagBankCard(token,encrypt(),traced);check('Validação e tokenização',!!card);
 const guarantee=await create('garantia-pre-autorizacao',50000,{method:'card',cardToken:card,installments:1,preAuthorize:true});
 check('Pré-autorização sem captura',guarantee.result.status==='AUTHORIZED',{order:guarantee.result.orderId});
 await change(guarantee.result,'capture',10000,'garantia-captura-parcial');
 await change(guarantee.result,'cancel',10000,'garantia-estorno-capturado');
 const release=await create('garantia-liberacao',50000,{method:'card',cardToken:card,installments:1,preAuthorize:true});
 await change(release.result,'cancel',50000,'garantia-liberar-sem-capturar');
 phase='pix-consulta';let paid;
 for(let i=0;i<6;i++){paid=await lookup(pix.result);if(paid.body?.charges?.[0]?.status==='PAID')break;await new Promise(resolve=>setTimeout(resolve,5000));}
 check('Pix pago pelo simulador',paid.body?.charges?.[0]?.status==='PAID');
 if(paid.body?.charges?.[0]?.status==='PAID'){
  await change(pix.result,'cancel',6500,'pix-estorno-parcial-faixa-sucesso');
  phase='pix-consulta-estorno';const refund=await lookup(pix.result);
  check('Pix parcial confirmado na consulta',refund.body?.charges?.[0]?.amount?.summary?.refunded===6500);
 }
 phase='Sessão de autenticação 3DS da conta PJ';
 const sessionResponse=await traced('https://sandbox.sdk.pagseguro.com/checkout-sdk/sessions',{method:'POST',headers:{authorization:'Bearer '+token,accept:'application/json'}});
 const session=await sessionResponse.json();check('Sessão 3DS',sessionResponse.ok&&typeof session.session==='string');
}catch(e){
 const denied=records.at(-1)?.response?.error_messages?.some(x=>x.code==='ACCESS_DENIED'&&x.description==='merchant account required');
 check('Execução interrompida',false,{error:denied?'pagbank_merchant_account_required':String(e.message).replaceAll(token,'[omitido]')});process.exitCode=1;
}
finally{await checkpoint();dom.window.close();process.stdin.destroy();console.log(JSON.stringify({completed:true,passed:checks.filter(c=>c.pass).length,failed:checks.filter(c=>!c.pass).length,output:outputPath.slice(3)}))}
