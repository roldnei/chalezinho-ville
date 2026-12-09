// Verified against the registration certificate issued on 04/12/2026.
// This is the operator's identity. A guest's tax_id must remain the guest's.
export const businessProfile = Object.freeze({
  brand: 'Chalezinho Ville',
  legalName: '70.457.082 MERIELEN BARRETO DE SOUZA',
  cnpj: '70.457.082/0001-83',
  taxId: '70457082000183',
  legalNature: '213-5 — Empresário (Individual)',
  primaryActivity: '55.90-6-99 — Outros alojamentos não especificados anteriormente',
  street: 'Rua Mario Jorge Assef', number: '110', complement: 'Apt 302',
  neighborhood: 'Itapebussu', city: 'Guarapari', state: 'ES', postcode: '29210-180',
  address: 'Rua Mario Jorge Assef, 110, Apt 302, Itapebussu, Guarapari – ES, CEP 29210-180',
  email: 'atendimento@chalezinhoville.com.br',
  accountEmail: 'roldneicosta@gmail.com',
  phone: '+55 (93) 99159-2266',
});

export function businessIdentification() {
  return `${businessProfile.legalName} · CNPJ ${businessProfile.cnpj}. Endereço de contato: ${businessProfile.address}. Atendimento: ${businessProfile.email} · ${businessProfile.phone}.`;
}

// Apply only when generating a new document. Persisted acceptances and their
// snapshots remain immutable and must never pass through this transformation.
export function currentBusinessDocument(document: {code:string;version:string;title:string;body:string}) {
  let body=document.body.replace(/Roldnei da Costa Candido\. CPF: 111\.271\.437-51\./g,
    `${businessProfile.legalName}. CNPJ: ${businessProfile.cnpj}.`)
    .replace(/Rua Juiz de Fora, 79,\s*Guarapari – ES, CEP 29106-380\./g,businessProfile.address+'.');
  if(!body.includes(businessProfile.cnpj))body=businessIdentification()+'\n\n'+body;
  const version='2026-12-09.1';
  body=body.replace(/Versão \d+(?:\.\d+)* • \d+ de \w+ de \d{4}/g,'Versão '+version+' • 9 de dezembro de 2026')
    .replace(/versão 2026-11-23\.1/g,'versão '+version);
  return {...document,body,version};
}
