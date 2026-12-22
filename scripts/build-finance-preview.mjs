import './verify-finance-target.mjs';
import {mkdir,readdir,copyFile,cp,readFile,writeFile,rm} from 'node:fs/promises';
import {extname} from 'node:path';
import {applyBusinessIdentity} from './business-identity.mjs';
const root=new URL('../',import.meta.url),out=new URL('../dist/',import.meta.url);
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
// Only browser assets are public. SQL, tests, tools and dependencies stay out.
for(const entry of await readdir(root,{withFileTypes:true})){
 if(entry.isFile()&&['.html','.js','.css','.svg','.xml'].includes(extname(entry.name))||entry.name==='robots.txt')
  if(extname(entry.name)==='.html')await writeFile(new URL(entry.name,out),applyBusinessIdentity(await readFile(new URL(entry.name,root),'utf8')));
  else await copyFile(new URL(entry.name,root),new URL(entry.name,out));
}
await cp(new URL('faxinas/',root),new URL('faxinas/',out),{recursive:true});
for(const entry of await readdir(new URL('faxinas/',out),{withFileTypes:true})){
 if(entry.isFile()&&extname(entry.name)==='.html'){
  const file=new URL('faxinas/'+entry.name,out);
  await writeFile(file,applyBusinessIdentity(await readFile(file,'utf8')));
 }
}
await cp(new URL('assets/',root),new URL('assets/',out),{recursive:true});
const {buildEscapadaExport}=await import('./build-escapada-export.mjs');
await buildEscapadaExport(new URL('assets/escapada-export/',out));
const {buildReceiptOCR}=await import('./build-receipt-ocr.mjs');
await buildReceiptOCR(new URL('assets/receipt-ocr/',out));
console.log('Preview browser assets built in dist.');

import {releaseProfile,releaseFeatures} from './release-profile.mjs';
const release=releaseProfile(process.env);
let config=await readFile(new URL('app-config.js',root),'utf8');
if(release.profile==='whatsapp'){
 config=config.replace('releaseProfile:"checkout-development"','releaseProfile:"whatsapp"').replace('features:{feelings:true,guestPublications:true,social:true}','features:'+JSON.stringify(releaseFeatures(release)));
 config=config.replace(/bookingEngine:"[^"]+"/,`bookingEngine:"https://${release.ref}.supabase.co/functions/v1/public-consultation"`);
}
if(release.environment==='production'){
 config=config.replaceAll('pxfqmnhqodqyaaqeyjgr',release.ref).replace('environment:"development"','environment:"production"');
 config=config.replace(/supabaseKey:"[^"]+"/,'supabaseKey:'+JSON.stringify(process.env.VILLE_PUBLIC_SUPABASE_KEY));
}
// Admin pages use the authenticated engine; the visitor cannot unlock a write
// operation by changing a URL because the public endpoint rejects those actions.
config+='\nif(["admin.html","experiencias-admin.html","estadias-admin.html","pms-operacao.html","villegram-admin.html","meus-imoveis.html","ops-fase1.html"].some(p=>location.pathname.endsWith("/"+p))){window.CHALEZINHO_CONFIG.bookingEngine=window.CHALEZINHO_CONFIG.supabaseUrl+"/functions/v1/booking-engine";}\n';
if(process.env.VILLE_CHECKOUT_RECAPTCHA_PREVIEW==='true'){
 if(release.environment!=='development'||release.profile!=='checkout-development')throw Error('reCAPTCHA preview requires the isolated development checkout');
 config+='\nwindow.CHALEZINHO_CONFIG.checkoutPaymentEngine=window.CHALEZINHO_CONFIG.supabaseUrl+"/functions/v1/booking-engine-recaptcha";\n';
}
if(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='feat/dev-debito-3ds'){
 if(release.environment!=='development'||release.profile!=='checkout-development'||release.ref!=='pxfqmnhqodqyaaqeyjgr')
  throw Error('A prévia de débito exige o projeto Supabase DEV.');
 config+='\nwindow.CHALEZINHO_CONFIG.debitPreview=true;window.CHALEZINHO_CONFIG.checkoutPaymentEngine=window.CHALEZINHO_CONFIG.bookingEngine=window.CHALEZINHO_CONFIG.supabaseUrl+"/functions/v1/booking-engine-debito";\n';
}
if(process.env.VILLE_PJ_CHECKOUT_PREVIEW==='true'){
 if(release.environment!=='development'||release.profile!=='checkout-development'||release.ref!=='pxfqmnhqodqyaaqeyjgr')
  throw Error('A prévia PJ exige o projeto Supabase DEV.');
 config+='\nwindow.CHALEZINHO_CONFIG.debitPreview=true;window.CHALEZINHO_CONFIG.checkoutPaymentEngine=window.CHALEZINHO_CONFIG.bookingEngine=window.CHALEZINHO_CONFIG.refundEngine=window.CHALEZINHO_CONFIG.supabaseUrl+"/functions/v1/booking-engine-debito";window.CHALEZINHO_CONFIG.guaranteeEngine=window.CHALEZINHO_CONFIG.supabaseUrl+"/functions/v1/guarantee-preview-pj";\n';
}
await writeFile(new URL('app-config.js',out),config);
// This page is rendered by api/rental-page from the current public PMS catalog.
// Removing its static copy lets the rewrite serve the same content to crawlers and visitors.
await rm(new URL('casas-e-apartamentos.html',out), { force: true });
if(release.environment==='production')for(const file of ['inspection-mobile-qa.html','launch-qa.html','qa-layout.html','preview-responsive.html','villegram-media-qa.html','villegram-stories-qa.html'])await rm(new URL(file,out),{force:true});
console.log('Release profile: '+release.profile+'; target: '+release.environment);
