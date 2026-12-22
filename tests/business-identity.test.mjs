import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {applyBusinessIdentity} from '../scripts/business-identity.mjs';
import {businessProfile} from '../supabase/functions/_shared/business-profile.ts';
import {directTerms} from '../supabase/functions/_shared/direct-booking-terms.ts';
import {pagBankOrder} from '../supabase/functions/booking-engine/pagbank.ts';

test('built pages identify the operator without changing their form, photos or navigation',()=>{
 const source='<!doctype html><html><body><main><img src="photo.webp"><form><input name="guest_document"></form><a href="/reservar.html">Reservar</a></main></body></html>';
 const html=applyBusinessIdentity(source),dom=new JSDOM(html),d=dom.window.document;
 const identity=d.querySelector('[aria-label="Identificação da empresa"]');
 assert.ok(identity.textContent.includes(businessProfile.cnpj));
 assert.ok(identity.textContent.includes(businessProfile.address));
 assert.equal(d.querySelector('main').outerHTML,new JSDOM(source).window.document.querySelector('main').outerHTML);
 assert.equal(applyBusinessIdentity(html),html);
 dom.window.close();
});
test('new chalet and apartment contracts name the PJ and keep earlier source documents immutable',()=>{
 for(const code of ['CH1','CH2','CH3','APTO_CENTRO','APTO_MORRO']){
  const docs=directTerms({code});
  for(const doc of docs){
   assert.ok(doc.body.includes(businessProfile.cnpj),code+' '+doc.code);
   assert.ok(!doc.body.includes('111.271.437-51'));
   assert.ok(!doc.body.includes('Rua Juiz de Fora'));
   assert.equal(doc.version,'2026-12-09.1');
  }
 }
});
test('operator CNPJ never replaces the paying guest document',()=>{
 const order=pagBankOrder({referenceId:'pj-regression',amountCents:8001,method:'pix',
  customer:{name:'Pessoa Sintetica QA',email:'qa@example.test',taxId:'12345678909',phone:{area:'27',number:'999999999'}},
  expiresAt:new Date(Date.now()+900000),notificationUrl:'https://example.test/webhook'});
 assert.equal(order.customer.tax_id,'12345678909');
 assert.notEqual(order.customer.tax_id,businessProfile.taxId);
});
