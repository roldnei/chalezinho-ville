export const documentTypes = new Set(['hosting_terms', 'property_rules', 'privacy_policy']);
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function selectPublicDocument(data, type) {
  if (!data?.ok || !Array.isArray(data.documents)) throw Error('legal_documents_unavailable');
  const doc = data.documents.find(d => d.document_type === type && d.status === 'active');
  if (!doc || !doc.title || !doc.version || typeof doc.body !== 'string' || !doc.body.trim()) throw Error('active_document_unavailable');
  return doc;
}
export function documentText(doc) { return `${doc.title}\nVersão ${doc.version}\n\n${doc.body}`; }
export function renderLegalPage(template, doc) {
  const title = escapeHtml(doc.title);
  const date = doc.effective_at ? ' · publicada em ' + new Date(doc.effective_at).toLocaleString('pt-BR', {timeZone:'America/Sao_Paulo'}) + ' (Brasília)' : '';
  const content = `<article><h1>${title}</h1><p>${escapeHtml('Versão ' + doc.version + date)}</p><a class="legal-download" href="?type=${encodeURIComponent(doc.document_type)}&amp;download=1&amp;version=${encodeURIComponent(doc.version)}" download>Baixar esta versão</a><p class="legal-body">${escapeHtml(doc.body)}</p></article>`;
  if (!template.includes('<!-- LEGAL_DOCUMENT -->')) throw Error('legal_template_missing');
  return template.replace('<title>Documentos | Chalezinho Ville</title>', () => `<title>${title} | Chalezinho Ville</title>`).replace('<!-- LEGAL_DOCUMENT -->', () => content);
}
