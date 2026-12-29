import {readFile} from 'node:fs/promises';
import {publicServiceTarget} from '../scripts/public-service-target.mjs';
import {documentTypes, selectPublicDocument, documentText, renderLegalPage} from '../scripts/public-legal-page.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET','HEAD'].includes(req.method)) return res.status(405).end();
  const params = new URL(req.url, 'https://chalezinhoville.com.br').searchParams;
  const type = params.get('type') ?? 'hosting_terms';
  const send = (status, body) => {res.status(status); return req.method === 'HEAD' ? res.end() : res.send(body);};
  if (!documentTypes.has(type)) {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return send(404,'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Documento não encontrado</title><h1>Documento não encontrado</h1><a href="/documentos.html">Termos de Hospedagem</a></html>');
  }
  try {
    const target = publicServiceTarget({...process.env, VILLE_RELEASE_PROFILE: 'whatsapp'}, String(req.headers.host || ''));
    const endpoint = new URL(target.endpoint);
    endpoint.searchParams.set('action','legal_documents');
    const response = await fetch(endpoint, {headers:{'X-Chalezinho-Env': target.environment}, signal:AbortSignal.timeout(10000), cache:'no-store'});
    if (!response.ok) throw Error('legal_documents_unavailable');
    const doc = selectPublicDocument(await response.json(),type);
    if (params.get('download') === '1') {
      if (params.get('version') !== doc.version) {
        res.setHeader('Content-Type','text/plain; charset=utf-8');
        return send(409,'A versão publicada mudou. Reabra o documento para baixar a versão atual.');
      }
      res.setHeader('Content-Type','text/plain; charset=utf-8');
      const name = `${doc.code}-v${doc.version}`.replace(/[^a-zA-Z0-9_.-]/g,'_');
      res.setHeader('Content-Disposition',`attachment; filename="${name}.txt"`);
      return send(200, documentText(doc));
    }
    const template = await readFile(new URL('../documentos.html', import.meta.url),'utf8');
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return send(200, renderLegalPage(template,doc));
  } catch {
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Retry-After','60');
    return send(503,'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Documento temporariamente indisponível</title><h1>Documento temporariamente indisponível</h1><p>Tente novamente em instantes ou fale com atendimento@chalezinhoville.com.br.</p></html>');
  }
}
