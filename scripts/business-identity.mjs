import {businessProfile} from '../supabase/functions/_shared/business-profile.ts';
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function businessIdentityMarkup(){
 return `<section data-ville-business-identity aria-label="Identificação da empresa" style="box-sizing:border-box;max-width:1120px;margin:24px auto;padding:20px clamp(16px,4vw,32px);font:400 .875rem/1.6 system-ui,sans-serif;overflow-wrap:anywhere;border-top:1px solid currentColor"><p style="margin:0 0 4px"><strong>${escape(businessProfile.brand)}</strong> · ${escape(businessProfile.legalName)} · CNPJ ${escape(businessProfile.cnpj)}</p><p style="margin:0 0 4px">Endereço de contato: ${escape(businessProfile.address)}</p><p style="margin:0"><a href="mailto:${escape(businessProfile.email)}">${escape(businessProfile.email)}</a> · ${escape(businessProfile.phone)} · <a href="/documentos.html?type=hosting_terms">Termos de Hospedagem</a> · <a href="/documentos.html?type=privacy_policy">Privacidade</a></p></section>`;
}
export function applyBusinessIdentity(html){
 if(!html||html.includes('data-ville-business-identity'))return html;
 return html.replace(/<\/body\s*>/i,businessIdentityMarkup()+'</body>');
}
