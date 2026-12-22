import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import { changePagBankCharge, createPagBankOrder, evaluateRefundPrecheck, extractPagBankWebhookChargeId, getPagBankCharge, getPagBankOrderCharge, pagBankOrder, pagBankInstallmentPlans, tokenizePagBankCard, verifyPagBankNotification, verifyPagBankSignedNotification } from '../supabase/functions/booking-engine/pagbank.ts';
test('refund diagnostics retain only a fixed sandbox hint and never raw provider text',async()=>{
  const logged=[],warn=console.warn;console.warn=x=>logged.push(x);
  try{
    for(const [description,hint] of [['Transaction is not found.','transaction_not_found'],['Private customer details must not leak',null]]){
      await assert.rejects(changePagBankCharge('private-token','CHAR_test','cancel',100,'diagnostic-test-0001',
        async()=>new Response(JSON.stringify({error_messages:[{code:'40008',description}]}),{status:400})),
        error=>error.errorCode==='40008'&&error.errorHint===hint&&!error.message.includes(description));
    }
    assert.equal(JSON.parse(logged[0]).hint,'transaction_not_found');
    assert.equal(JSON.parse(logged[1]).hint,null);
    assert.ok(!JSON.stringify(logged).includes('Private customer'));
    assert.ok(!JSON.stringify(logged).includes('private-token'));
  }finally{console.warn=warn;}
});

const customer={name:'Hospede Teste',email:'teste@example.com',taxId:'12345678909',phone:{area:'27',number:'999999999'}};
const input={referenceId:'1234567890abcdef',amountCents:199250,customer,
  notificationUrl:'https://example.com/functions/v1/pagbank-webhook'};

test('declined Pix preserves its provider identity even when no QR code is issued',async()=>{
 const order=pagBankOrder({...input,method:'pix',expiresAt:new Date(Date.now()+900000)});
 const result=await createPagBankOrder('sandbox','test-token',order,async()=>new Response(JSON.stringify({id:'ORDE_DECLINED',charges:[{
  id:'CHAR_DECLINED',status:'DECLINED',amount:{value:input.amountCents,currency:'BRL'},payment_method:{type:'PIX'}}]}),{status:201}));
 assert.equal(result.status,'DECLINED');assert.equal(result.chargeId,'CHAR_DECLINED');assert.equal(result.pixCode,undefined);
});

test('customer name rejects provider-forbidden symbols but keeps accented and compound names',()=>{
  for(const name of ['[DEV] Finance QA','Nome;teste','Nome@example'])
    assert.throws(()=>pagBankOrder({...input,customer:{...customer,name},method:'card',encryptedCard:'test',installments:1}),/invalid_customer_data/);
  for(const name of ["João D'Ávila",'Ana-Maria Costa'])
    assert.equal(pagBankOrder({...input,customer:{...customer,name},method:'card',encryptedCard:'test',installments:1}).customer.name,name);
});

test('Orders webhook selects the charge rather than the top-level order ID',()=>{
  assert.equal(extractPagBankWebhookChargeId({id:'ORDE_123',charges:[{id:'CHAR_abc-123'}]}),'CHAR_abc-123');
  assert.equal(extractPagBankWebhookChargeId({id:'CHAR_legacy'}),'CHAR_legacy');
  assert.equal(extractPagBankWebhookChargeId({id:'ORDE_123',charges:[]}), '');
});

test('Pix uses exact server amount and 15 minute expiration',()=>{
  const expiry=new Date(Date.now()+15*60000);
  const order=pagBankOrder({...input,method:'pix',expiresAt:expiry});
  assert.equal(order.items[0].unit_amount,199250);
  assert.equal(order.charges[0].amount.value,199250);
  assert.equal(order.charges[0].payment_method.pix.expiration_date,expiry.toISOString());
});

test('card sends encrypted payload, no raw card number, and captures 100 percent',()=>{
  const order=pagBankOrder({...input,method:'card',encryptedCard:'encrypted-only',installments:2});
  assert.equal(order.customer.tax_id,customer.taxId);
  assert.equal(order.charges[0].payment_method.card.holder.tax_id,customer.taxId);
  assert.equal(order.charges[0].payment_method.capture,true);
  assert.equal(order.charges[0].payment_method.card.encrypted,'encrypted-only');
  assert.equal(order.charges[0].payment_method.installments,2);
  assert.equal(JSON.stringify(order).includes('4242424242424242'),false);
});

test('vaults a checkout card and uses only its token for a later uncharged guarantee',async()=>{
  const encrypted='encrypted-card-payload';
  const stored=await tokenizePagBankCard('sandbox-token',encrypted,async(url,options)=>{
    assert.equal(url,'https://sandbox.api.pagseguro.com/tokens/cards');
    assert.deepEqual(JSON.parse(options.body),{encrypted});
    return new Response(JSON.stringify({id:'CARD_test-123'}));
  });
  const order=pagBankOrder({...input,method:'card',cardToken:stored,installments:1,preAuthorize:true});
  assert.equal(order.charges[0].payment_method.capture,false);
  assert.equal(order.charges[0].payment_method.card.id,'CARD_test-123');
  assert.equal(JSON.stringify(order).includes(encrypted),false);
  assert.throws(()=>pagBankOrder({...input,method:'card',cardToken:stored,encryptedCard:encrypted,installments:1}));
});

test('checkout card response includes the provider token when storage was requested',async()=>{
  const order=pagBankOrder({...input,method:'card',encryptedCard:'encrypted-only',storeCard:true,installments:1});
  assert.equal(order.charges[0].payment_method.card.store,true);
  const result=await createPagBankOrder('sandbox','sandbox-token',order,async()=>new Response(JSON.stringify({
    id:'ORDE_test',charges:[{id:'CHAR_test',status:'PAID',amount:{value:input.amountCents,currency:'BRL'},
      payment_method:{card:{id:'CARD_test-123'}}}]}),{status:201}));
  assert.equal(result.cardToken,'CARD_test-123');
});

test('one and six installments charge the same booking total without a buyer fee',()=>{
  for(const installments of [1,6]){
    const order=pagBankOrder({...input,method:'card',encryptedCard:'encrypted-only',installments});
    assert.equal(order.charges[0].amount.value,input.amountCents);
    assert.equal(order.items[0].unit_amount,input.amountCents);
    assert.equal(order.charges[0].payment_method.installments,installments);
  }
});

test('buyer interest comes from the provider plan and keeps the item at the base price',()=>{
  const order=pagBankOrder({...input,amountCents:202740,method:'card',encryptedCard:'encrypted-only',
    installments:7,buyerInterest:{total:3490,installments:1}});
  assert.equal(order.items[0].unit_amount,199250);
  assert.equal(order.charges[0].amount.value,202740);
  assert.deepEqual(order.charges[0].amount.fees.buyer.interest,{total:3490,installments:1});
});

test('fees API returns exact buyer total for a card BIN and rejects inconsistent plans',async()=>{
  const fetcher=async(url,options)=>{
    assert.match(url,/max_installments_no_interest=6/);
    assert.match(url,/credit_card_bin=453962/);
    assert.equal(options.headers.Authorization,'Bearer sandbox-token');
    return new Response(JSON.stringify({payment_methods:{credit_card:{visa:{installment_plans:[
      {installments:1,installment_value:10000,interest_free:true,amount:{value:10000}},
      {installments:7,installment_value:1500,interest_free:false,amount:{value:10500,
        fees:{buyer:{interest:{total:500,installments:1}}}}}
    ]}}}}),{status:200});
  };
  const plans=await pagBankInstallmentPlans('sandbox-token',10000,12,6,'453962',fetcher);
  assert.equal(plans[1].total_cents,10500);
  assert.equal(plans[1].buyer_interest_cents,500);
  await assert.rejects(pagBankInstallmentPlans('sandbox-token',10000,12,6,'453962',
    async()=>new Response(JSON.stringify({payment_methods:{credit_card:{visa:{installment_plans:[
      {installments:7,installment_value:1500,interest_free:true,amount:{value:10000}}
    ]}}}}),{status:200})),/invalid/);
});

test('fees API exposes only sanitized error codes for provider diagnostics',async()=>{
  await assert.rejects(pagBankInstallmentPlans('token',10000,12,6,'453962',
    async()=>new Response(JSON.stringify({error_messages:[{code:'40001',message:'sensitive text'}]}),{status:400})),
    error=>error.message==='pagbank_fees_http_400_code_40001');
  await assert.rejects(pagBankInstallmentPlans('token',10000,12,6,'45396206',
    async()=>new Response(JSON.stringify({errors:[{code:'fees_not_configured',message:'private account details'}]}),{status:400})),
    error=>error.message==='pagbank_fees_http_400_code_fees_not_configured');
  await assert.rejects(pagBankInstallmentPlans('token',10000,12,6,'45396206',
    async()=>new Response(JSON.stringify({error_messages:[{error:'credit_card_bin_data_not_found',description:'private details'}]}),{status:400})),
    error=>error.message==='pagbank_fees_http_400_code_credit_card_bin_data_not_found');
});

test('damage authorization is requested without immediate capture',()=>{
  const order=pagBankOrder({...input,method:'card',encryptedCard:'encrypted-only',installments:1,preAuthorize:true});
  assert.equal(order.charges[0].payment_method.capture,false);
  assert.equal(order.charges[0].amount.value,input.amountCents);
});

test('guarantee lookup preserves the provider capture deadline',async()=>{
  const deadline='2026-10-01T15:00:00-03:00';
  const charge=await getPagBankCharge('sandbox-token','CHAR_1234567890',async()=>
    new Response(JSON.stringify({id:'CHAR_1234567890',status:'AUTHORIZED',
      amount:{value:50000,currency:'BRL'},payment_method:{capture_before:deadline}}),{status:200}));
  assert.equal(charge.captureBefore,deadline);
});

test('partial refund and capture preserve amount, sandbox URL and idempotency key',async()=>{
  const calls=[];
  const fetcher=async(url,options)=>{
    calls.push({url,options});
    return new Response(JSON.stringify({id:'CHAR_test',status:'CANCELED',amount:{currency:'BRL',value:2500}}),{status:201});
  };
  for(const op of ['cancel','capture'])
    assert.equal((await changePagBankCharge('sandbox-token','CHAR_test',op,2500,'refund-attempt-0001',fetcher)).chargeId,'CHAR_test');
  assert.equal(calls[0].url,'https://sandbox.api.pagseguro.com/charges/CHAR_test/cancel');
  assert.equal(calls[1].url,'https://sandbox.api.pagseguro.com/charges/CHAR_test/capture');
  for(const call of calls){
    assert.deepEqual(JSON.parse(call.options.body),{amount:{value:2500}});
    assert.equal(call.options.headers['x-idempotency-key'],'refund-attempt-0001');
    assert.equal(call.options.headers.Authorization,'Bearer sandbox-token');
    assert.equal(call.options.headers.Accept,undefined);
  }
});

test('uncertain refund response cannot confirm a refund',async()=>{
  const fetcher=async()=>new Response('{"status":"CANCELED"}',{status:201});
  await assert.rejects(changePagBankCharge('token','CHAR_test','cancel',100,'refund-attempt-0002',fetcher),/uncertain/);
  await assert.rejects(changePagBankCharge('token','CHAR_test','cancel',0,'refund-attempt-0003',fetcher),/invalid/);
  await assert.rejects(changePagBankCharge('token','CHAR_test','cancel',100,'refund-attempt-0005',
    async()=>new Response('{"error":"card details must not be logged"}',{status:422})),
    /pagbank_charge_operation_http_422/);
  await assert.rejects(changePagBankCharge('token','CHAR_test','cancel',100,'refund-attempt-0006',
    async()=>new Response(JSON.stringify({error_messages:[{code:'40007',message:'sensitive-test-value'}]}),
      {status:400})),error=>error.message==='pagbank_charge_operation_http_400_code_40007');
});

test('cancel response keeps only charge receipt and cumulative refund amount',async()=>{
  const result=await changePagBankCharge('token','CHAR_test','cancel',100,
    'refund-attempt-0004',async()=>new Response(JSON.stringify({
      id:'CHAR_test',status:'PAID',amount:{value:2500,currency:'BRL',
        summary:{paid:2500,refunded:100}},payment_method:{card:{number:'sensitive-test-value'}}
    }),{status:201}));
  assert.deepEqual(result,{chargeId:'CHAR_test',status:'PAID',amountCents:2500,httpStatus:201,
    summary:{paid:2500,refunded:100}});
  assert.equal(JSON.stringify(result).includes('sensitive-test-value'),false);
});

test('direct charge consultation omits unsupported Accept header and retains refund summary',async()=>{
  const charge={id:'CHAR_test',status:'PAID',amount:{value:2500,currency:'BRL',summary:{total:2500,paid:2500,refunded:0}}};
  const fetcher=async(_url,options)=>{
    assert.equal(options.headers.Accept,undefined);
    return new Response(JSON.stringify(charge),{status:200});
  };
  const result=await getPagBankCharge('sandbox-token','CHAR_test',fetcher);
  assert.deepEqual(result.summary,charge.amount.summary);
  assert.equal(result.httpStatus,200);
});

test('POST receipt retains the exact cumulative amount even when later GET omits summary',async()=>{
  const receipt=await changePagBankCharge('token','CHAR_test','cancel',100,'refund-attempt-0007',
    async()=>new Response(JSON.stringify({id:'CHAR_test',status:'PAID',amount:{
      value:2500,currency:'BRL',summary:{total:2500,paid:2500,refunded:100}}}),{status:201}));
  const read=await getPagBankCharge('token','CHAR_test',async()=>new Response(JSON.stringify({
    id:'CHAR_test',status:'PAID',amount:{value:2500,currency:'BRL'}}),{status:200}));
  assert.deepEqual(receipt.summary,{total:2500,paid:2500,refunded:100});
  assert.equal(receipt.httpStatus,201);
  assert.equal(read.summary,undefined);
  assert.equal(read.httpStatus,200);
});

test('first refund may be requested without summary but cannot be confirmed from PAID alone',()=>{
  const charge={id:'CHAR_test',status:'PAID',amount:{value:2500,currency:'BRL'}};
  const input={chargeId:'CHAR_test',capturedCents:2500,requestedCents:100,
    confirmedCents:0,otherOpenRefund:false};
  assert.deepEqual(evaluateRefundPrecheck(charge,input),{ready:true,mode:'provider_limit'});
  assert.equal(evaluateRefundPrecheck(charge,{...input,confirmedCents:100}).ready,false);
  assert.equal(evaluateRefundPrecheck(charge,{...input,otherOpenRefund:true}).ready,false);
  assert.equal(evaluateRefundPrecheck(charge,{...input,requestedCents:2501}).ready,false);
  assert.deepEqual(evaluateRefundPrecheck({...charge,summary:{paid:2500,refunded:100}},
    {...input,confirmedCents:100}),{ready:true,mode:'provider_summary'});
});

test('invalid amounts and expired Pix cannot produce an order',()=>{
  assert.throws(()=>pagBankOrder({...input,amountCents:0,method:'pix',expiresAt:new Date(Date.now()+900000)}));
  assert.throws(()=>pagBankOrder({...input,method:'pix',expiresAt:new Date(Date.now()-1000)}));
});

test('provider request carries the bearer token and stable idempotency key',async()=>{
  let captured;
  const fetcher=async(url,options)=>{
    captured={url,options};
    return new Response(JSON.stringify({id:'ORDE_test',charges:[{id:'CHAR_test',status:'WAITING',amount:{value:input.amountCents,currency:'BRL'},qr_code:{text:'pix-test'}}]}),{status:201});
  };
  const order=pagBankOrder({...input,method:'pix',expiresAt:new Date(Date.now()+900000)});
  const result=await createPagBankOrder('sandbox','test-token',order,fetcher);
  assert.equal(result.pixCode,'pix-test');
  assert.equal(captured.url,'https://sandbox.api.pagseguro.com/orders');
  assert.equal(captured.options.headers['x-idempotency-key'],input.referenceId);
  assert.equal(captured.options.headers.Authorization,'Bearer test-token');
});

test('a definitive rejected order is distinct from an uncertain provider result',async()=>{
  const order=pagBankOrder({...input,method:'card',encryptedCard:'encrypted-only',installments:1});
  await assert.rejects(createPagBankOrder('sandbox','test-token',order,
    async()=>new Response(JSON.stringify({error_messages:[{error:'ENCRYPTED CARD ALREADY USED'}]}),{status:400})),
    /pagbank_order_rejected/);
  await assert.rejects(createPagBankOrder('sandbox','test-token',order,
    async()=>new Response('{}',{status:503})),/pagbank_order_failed/);
  for(const code of ['40004','40005','40008','unknown_error']){
    await assert.rejects(createPagBankOrder('sandbox','test-token',order,
      async()=>new Response(JSON.stringify({error_messages:[{code}]}),{status:400})),/pagbank_order_failed/);
  }
  await assert.rejects(createPagBankOrder('sandbox','test-token',order,
    async()=>new Response('{}',{status:422})),/pagbank_order_failed/);
});

test('provider denial exposes only safe status and codes for diagnostics',async()=>{
  const order=pagBankOrder({...input,method:'pix',expiresAt:new Date(Date.now()+900000)});
  await assert.rejects(createPagBankOrder('sandbox','test-token',order,
    async()=>new Response(JSON.stringify({error_messages:[{
      code:'ACCESS_DENIED',description:'merchant account required',detail:'sensitive detail'
    }]}),{status:403})),error=>{
      assert.equal(error.message,'pagbank_order_failed');
      assert.equal(error.providerHttpStatus,403);
      assert.deepEqual(error.providerCodes,['ACCESS_DENIED']);
      assert.equal(JSON.stringify(error).includes('sensitive detail'),false);
      return true;
    });
});

test('webhook rejects modified payload or signature',async()=>{
  const token='test-token',raw='{"id":"CHAR_1","status":"PAID"}';
  const signature=createHash('sha256').update(token+'-'+raw).digest('hex');
  assert.equal(await verifyPagBankNotification(token,raw,signature),true);
  assert.equal(await verifyPagBankNotification(token,raw+' ',signature),false);
  assert.equal(await verifyPagBankNotification(token,raw,'bad'),false);
});

test('order lookup requires the exact charge and reads nested refund amount',async()=>{
  const fetcher=async()=>new Response(JSON.stringify({charges:[{id:'CHAR_test',status:'PAID',amount:{value:100,currency:'BRL',summary:{paid:100,refunded:20}}}]}));
  const result=await getPagBankOrderCharge('token','ORDE_test','CHAR_test',fetcher);
  assert.equal(result.status,'PAID');
  assert.deepEqual(result.summary,{paid:100,refunded:20});
  await assert.rejects(getPagBankOrderCharge('token','ORDE_test','CHAR_other',fetcher));
});

test('new webhook signature accepts only matching ECDSA payload',async()=>{
  const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const public_key=publicKey.export({type:'spki',format:'der'}).toString('base64');
  const fetcher=async()=>new Response(JSON.stringify({public_key}));
  const raw='{"id":"CHAR_test","status":"PAID"}';
  const signature=sign('sha256',Buffer.from(raw),privateKey).toString('base64');
  assert.equal(await verifyPagBankSignedNotification('token',raw,signature,fetcher),true);
  assert.equal(await verifyPagBankSignedNotification('token',raw+' ',signature,fetcher),false);
});
