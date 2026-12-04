# Navegação e consultas — 04/12/2026

Base: produção cda828bf46e1191fb6b4398d46a738fc80bc881c.

Causa: access-metrics.js chamava track_access no public-consultation, que rejeita essa operação. O experimento mobile estava desativado e não cobria apartamentos. analytics_events não recebia eventos atuais.

Correção: coletor independente do experimento, com consentimento existente de 180 dias, sessões por aba de 30 minutos, páginas dos chalés/apartamentos/guia/Moments, consultas de datas, preços apresentados, resumo, WhatsApp e saídas para Airbnb/Booking. Origem/campanha permanecem durante a sessão. Sem URL completa, parâmetros de identidade, click IDs, IP ou conteúdo de mensagem. DNT/GPC, exclusão local e perfis internos são respeitados. Envios em lotes de até 20; fila limitada e reenvio com ID estável; relatório deduplica IDs. Sem confirmação de envio no WhatsApp nem de reserva.

Nova função site-journey usa analytics_events existente; nenhum schema ou política de acesso foi alterado. Coleta aceita somente páginas/eventos aprovados e origem do site (DEV aceita localhost/prévia). Relatório exige administrador ativo. GET é saúde do serviço, sem contagens públicas. QA é marcado e excluído do relatório. Falhas da medição não bloqueiam consulta ou navegação.

Painel: /admin.html?view=access. Etapas, páginas, origem/campanha e caminhos agregados; filtro Google e 7/30/90 dias. Não expõe IDs de sessão. Histórico anterior não foi reconstruído. Experimento A/B permanece desativado. Campanhas/lances/orçamentos, preços e pagamentos não foram alterados.

Validação: 57 testes relevantes aprovados, sintaxe e git diff --check, build de desenvolvimento. Fixtures antigas de consulta tiveram relógio e tipo de imóvel explícitos para eliminar falhas pelo avanço da data/filtro já existente. HTTP real no DEV: lote de cinco etapas aceito duas vezes, IDs preservados e relatório com deduplicação coberto; relatório sem login retorna 403. Consulta independente do banco confirmou persistência das cinco etapas de QA. Sem disparar conversões Google ou enviar mensagens reais.

Publicação: backend em DEV validado antes da produção; frontend baseado exatamente na produção atual. Registro da implantação e smoke em produção acrescentados após publicação.

## Produção verificada

- Código publicado: 1a579ea89420c623d5cdd24ed526e0c98d6249c8; árvore 8c6f3ffce3f4c1d1028c30be29f34b1bdae0ab0c, idêntica à árvore testada localmente.
- Vercel: dpl_AxDZQAZmLzjA3PMpSKmrPgk3eozU, READY, domínio chalezinhoville.com.br.
- Supabase PROD: site-journey v1 (hash 892f79e5c04c18aa70ce68019cb4810df83bf91a2bb0a2dec2f40d17767a2af3).
- Home, reserva, apartamento Centro, admin.js e os dois coletores responderam 200 com a versão nova.
- HTTP real: seis etapas aceitas em produção; relatório sem autenticação retornou 403. Consulta independente confirmou as seis etapas com qa=true.
- Execução do coletor em DOM simulado usando transporte HTTP real para produção: dois lotes aceitos (2+4 eventos), fila esvaziada. Testes marcados como QA, sem conversão Google e sem envio de WhatsApp.
- Limite: o navegador visual não foi usado nesta rodada; eventos e painel tiveram testes de DOM, e backend/publicação foram verificados por HTTP e banco.
