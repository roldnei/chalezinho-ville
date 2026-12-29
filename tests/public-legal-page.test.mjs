import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {documentTypes,selectPublicDocument,renderLegalPage,documentText} from '../scripts/public-legal-page.mjs';
const doc={document_type:'privacy_policy',code:'privacy_policy',status:'active',version:'1.1',title:'Título < &',body:'Primeira linha\n<script> & $& </script>',effective_at:'2026-12-09T16:08:55Z'};
const tpl=await readFile(new URL('../documentos.html',import.meta.url),'utf8');
test('renders full current legal text server-side, escaped without replacement syntax corruption',()=>{
 const html=renderLegalPage(tpl,doc);assert.match(html,/<title>Título &lt; &amp; \| Chalezinho Ville<\/title>/);assert.match(html,/Primeira linha\n&lt;script&gt; &amp; \$&amp; &lt;\/script&gt;/);assert.match(html,/Versão 1\.1/);assert.match(html,/download=1/);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<!-- LEGAL_DOCUMENT -->'));
 assert.equal(documentText(doc),`${doc.title}\nVersão ${doc.version}\n\n${doc.body}`);
});
test('accepts only three known public document types and refuses drafts or absent data',()=>{
 assert.equal(documentTypes.size,3);assert.equal(selectPublicDocument({ok:true,documents:[doc]},'privacy_policy'),doc);
 for(const data of [{ok:false},{ok:true,documents:[]},{ok:true,documents:[{...doc,status:'draft'}]}])assert.throws(()=>selectPublicDocument(data,'privacy_policy'));
});
test('handler preserves environment isolation and truthful HTTP error states', async t=>{
 const {default:handler}=await import('../api/legal-document.js');
 const oldEnv=process.env.VERCEL_ENV;process.env.VERCEL_ENV='preview';
 t.after(()=>{if(oldEnv===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=oldEnv});
 let requests=0;
 const mock=t.mock.method(globalThis,'fetch',async url=>{
  requests++;assert.equal(url.hostname,'pxfqmnhqodqyaaqeyjgr.supabase.co');
  assert.equal(url.searchParams.get('action'),'legal_documents');
  return Response.json({ok:true,documents:[doc]});
 });
 const invoke=async url=>{const res={headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},send(body){this.body=body;return this},end(){return this}};await handler({method:'GET',url,headers:{host:'preview.example'}},res);return res};
 assert.equal((await invoke('/documentos.html?type=invalid')).code,404);assert.equal(requests,0);
 const good=await invoke('/documentos.html?type=privacy_policy');assert.equal(good.code,200);
 assert.equal(good.body,renderLegalPage(tpl,doc));
 const dl=await invoke('/documentos.html?type=privacy_policy&download=1&version=1.1');assert.equal(dl.body,documentText(doc));
 assert.equal((await invoke('/documentos.html?type=privacy_policy&download=1&version=1.0')).code,409);
 assert.equal((await invoke('/documentos.html?type=hosting_terms')).code,503);
 mock.mock.mockImplementation(async()=>new Response('',{status:503}));
 assert.equal((await invoke('/documentos.html?type=privacy_policy')).code,503);
});
