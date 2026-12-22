# Homologação PagBank PJ — preparação e verificação de bloqueio

Data da inspeção: 22/12/2026, America/Sao_Paulo. Ambiente: Supabase DEV `pxfqmnhqodqyaaqeyjgr`, Portal do Desenvolvedor PagBank em **AMBIENTE DE TESTE**. Empresa recebedora: **70.457.082 MERIELEN BARRETO DE SOUZA**, CNPJ **70.457.082/0001-83**, conta `roldneicosta@gmail.com`.

## Resultado

**Atualização da integração em 22/12:** publiquei a versão 4 da função DEV isolada `booking-engine-debito` e a versão 1 de `pagbank-pj-webhook` no projeto `pxfqmnhqodqyaaqeyjgr`. A função de checkout agora procura exclusivamente o segredo `PAGBANK_PJ_SANDBOX_TOKEN` em todas as operações PagBank (Pix, crédito, débito, consulta e estorno); o novo webhook usa o mesmo segredo. O endpoint original `booking-engine`, seu segredo `PAGBANK_SANDBOX_TOKEN` e o webhook original não foram modificados. A função PJ exige a origem exata da prévia de débito, salvo a notificação servidor a servidor do débito. Naquele momento, o segredo PJ ainda não estava configurado e não havia nova transação PJ. A sessão do Portal PagBank havia expirado ao abrir Tokens. O reCAPTCHA permanece ativo.

**Atualização posterior, 22/12 às 09h36 BRT:** o usuário renovou o login; o Portal voltou a identificar a conta empresarial em `AMBIENTE DE TESTE`. Após confirmação específica, salvei a credencial Sandbox dessa conta no segredo `PAGBANK_PJ_SANDBOX_TOKEN` do Supabase DEV. O painel confirmou a criação; não copiei o valor para chat, arquivo ou repositório. `PAGBANK_SANDBOX_TOKEN` permaneceu presente e não foi editado. Reabri a prévia antiga de débito com o hóspede QA autenticado e gerei nova cotação de R$ 123,01 para 15–17/01/2027. O site mostrou Pix e parcelas estimadas de 1 a 12; a consulta de parcelas não exibiu erro ao hóspede. Esta observação ainda não prova que `POST /orders` esteja habilitado para a PJ. O checkout permanece antes do aceite e antes do pagamento.

**Bloqueado antes de criar novas cobranças pelo site.** O portal autenticado identifica a empresa acima. A página **Tokens** apresenta a credencial Sandbox dessa conta. Comparei a credencial em memória, sem reproduzi-la, com o cabeçalho de autorização do log `0b8d5f8a-ede0-4763-bfa2-18f323bbc6e5`: são iguais. O `POST /orders` de 21/12/2026 às 14:15:03 -03, nessa conta, retornou HTTP 403, `ACCESS_DENIED`, `merchant account required`. O portal não lista transações nos sete dias consultados. Esse log é uma tentativa direta de API existente no portal, **não** é um teste novo pelo checkout. O corpo dessa tentativa também contém item de 102 centavos, cobrança de 20.534 centavos e expiração Pix no passado; portanto, ele não substitui uma repetição com payload válido após a habilitação do recebedor.

O log histórico de 09/12/2026 no PR #22 já registrava um pedido Pix coerente de 8.001 centavos com o mesmo erro 403. O relatório de 10/11/2026 do chamado 1476421701 foi lido integralmente; suas aprovações pertencem à **conta CPF anterior** e não são provas para o CNPJ.

Em 22/12, preparei nova tentativa direta com pedido Pix de 8.001 centavos, item e cobrança iguais, vencimento futuro e comprador sintético. A política automática da ferramenta de comandos rejeitou a execução **antes da requisição** e não forneceu motivo mais específico. Após autorização explícita do usuário, a mesma ação foi tentada novamente e bloqueada do mesmo modo. Nenhum HTTP ou ID novo resultou dessas tentativas. A cópia temporária local da credencial, fora do repositório, foi removida após cada tentativa. Esta limitação de execução é separada do HTTP 403 efetivamente registrado pelo PagBank em 09/12 e 21/12.

Nenhum pedido, cobrança, estorno ou pré-autorização novo foi gerado nesta inspeção. Foi criado somente um **hóspede sintético em Auth DEV**, sem reserva. Nenhuma reserva real, integração de calendário ou credencial de produção foi alterada. Não declarar a integração PJ homologada.

## Estado do checkout DEV

- Base de trabalho: PR #22, mais o código de reCAPTCHA e débito 3DS do PR #18, integrados em `codex/pagbank-pj-homolog-20261222`. A branch também incorpora a versão recente do site `fix/whatsapp-stay-20261213`. A função `booking-engine-debito` permanece ativa no Supabase DEV; a prévia anterior de débito continua implantada.
- O checkout e o PMS usam `pxfqmnhqodqyaaqeyjgr`. O endpoint DEV `booking-engine-debito?action=config`, chamado com a origem da prévia antiga, respondeu HTTP 200, `active_provider=pagbank_sandbox`, Pix e cartão habilitados, site key reCAPTCHA presente e débito habilitado.
- Os imóveis sintéticos `QA-DEV-DEBITO-20261110`, `QA-DEV-20261106-RETEST` e `QA-DEV-20261106-E2E` têm preços próprios. Os termos de pagamento dos imóveis registram até 12 parcelas, seis sem juros para o hóspede e juros do hóspede de 7 a 12; a garantia é de 50.000 centavos nos dois últimos. O limite global de uma parcela observado em `payment_settings` pertence a outro fluxo e não substitui os termos da hospedagem.
- Em Auth DEV, criei o hóspede QA `733bbd79-63bb-4e0a-b402-fd1f8c14c52c` por cadastro de teste no backend; o e-mail foi confirmado pela mensagem recebida. Consulta ao banco confirmou usuário, perfil e identidade de hóspede; o login foi concluído **pela prévia do site**. A primeira tentativa de cadastro com um CPF sintético já ocupado retornou HTTP 500, PostgreSQL `23505` (`guest_identities_document_type_issuing_country_document_num_key`), sem criar usuário. O segundo CPF sintético era válido e livre; ambos os documentos e a senha foram omitidos das evidências. Esse cadastro via backend é fixture, não comprova o formulário de cadastro do site.
- Pela prévia DEV de débito e com esse hóspede autenticado, consultei o imóvel `QA-DEV-DEBITO-20261110` para **15–17/01/2027, 2 hóspedes**. O site exibiu uma opção disponível: **R$ 113,01 não reembolsável** ou **R$ 123,01 reembolsável**. Selecionei a tarifa reembolsável, cheguei ao checkout e conferi Pix **R$ 123,01**, cartão **6× de R$ 20,50, total R$ 123,01 sem juros para o hóspede**, cartão **12× de R$ 11,54, total R$ 138,46 com R$ 15,45 de juros para o hóspede**, além da opção débito à vista **R$ 123,01**. As parcelas são **estimativas antes do BIN**; nenhum pagamento foi iniciado, e o arredondamento da parcela exibida não equivale ao valor exato de cada parcela cobrada.
- A prévia antiga mostra `R$ 61,51 por noite` para um total exato de R$ 123,01 em duas noites; multiplicar o valor arredondado dá R$ 123,02. Corrigi na branch deste PR o rótulo para **média por noite**, preservando o total exato em centavos. `node --check booking.js` passou. A prévia antiga ainda não contém essa alteração.
- A prévia antiga direciona pagamentos para `booking-engine-debito`, cujo código lê `PAGBANK_SANDBOX_TOKEN` global. O histórico do PR #22 registra que a credencial PJ **não** substituiu esse segredo. Para não atribuir à PJ uma transação da conta CPF, não avancei do checkout para criar Pix ou cobrança. O teste PJ pelo site requer rota e credencial PJ isoladas, mais a habilitação merchant pelo PagBank.
- A prévia antiga exibiu historicamente `Invalid domain for site key`. A chave Google Cloud **Chalezinho Ville Checkout DEV**, do projeto `chalezinho-ville-dev`, autorizava apenas o domínio da prévia `git-dev-recaptcha`. Em 22/12, cadastrei também `chalezinho-ville-git-feat-dev-debito-3ds-roldneicosta-4140.vercel.app` e confirmei a lista salva com **verificação de domínio ativa**. Reabri o checkout do imóvel sintético `QA-DEV-DEBITO-20261110`: o widget reCAPTCHA carregou e não houve erro de domínio no console. **Ainda não foi obtido nem validado um token real no servidor**; carregar o widget não comprova um assessment aceito. A configuração de origem `RECAPTCHA_ALLOWED_HOSTS` e a checagem de `tokenProperties.hostname` continuam como verificações necessárias para uma nova prévia. Token ausente/inválido passou apenas em teste local.
- A configuração atual do build encaminha débito somente para a branch `feat/dev-debito-3ds`, e o servidor aceita somente a origem exata daquela prévia. A branch integrada ainda precisa de rota e credencial PJ isoladas antes de executar pagamentos. **Não substituir `PAGBANK_SANDBOX_TOKEN` global**, pois ele atende outros fluxos DEV.
- A prévia do PR #32 foi implantada em `https://chalezinho-ville-2rm2fjgtw-roldneicosta-4140.vercel.app/` a partir do SHA `a0aa7695de7d9267ebe7feae8a5ffa588a3ea6db`. Os logs de build indicam `Release profile: whatsapp; target: development`. Portanto, esta versão confirma o alvo DEV, mas **não é ainda um checkout habilitado para pagamento PJ**. O acesso HTTP direto à prévia é protegido pela autenticação Vercel; não foi criado link público de compartilhamento.

## Matriz de cenários PJ

| Cenário | Reserva | Order | Charge | Valor | Estado nesta rodada |
| --- | --- | --- | --- | --- | --- |
| Pix pago, QR/copia e cola, estorno parcial e integral | — | — | — | A definir na cotação | Bloqueado pelo 403 da credencial PJ; não testado no site |
| Crédito à vista, 6x, recusa, estornos parcial e integral | — | — | — | A definir na cotação | Bloqueado; não testado no site |
| Débito 3DS aprovado, recusado, desafio, abandono, R$ 27,01 e estornos | — | — | — | 2.701 centavos no cenário de referência | Bloqueado; integração da branch ainda sem prévia PJ |
| Validação, armazenamento e reutilização do token | — | — | — | — | Bloqueado; exigência de conta empresarial confirmada no histórico |
| Caução autorizada, cancelada, capturada integral e parcialmente | — | — | — | 50.000 / 18.000 centavos | Bloqueado; não testado na conta PJ |
| Clique duplicado, replay, webhook e timeout | — | — | — | — | Não testado ponta a ponta na conta PJ |
| Cotação e opções de pagamento no site DEV autenticado | — | — | — | 11.301/12.301 centavos; 6× 12.301; 12× 13.846 | Aprovado até o checkout, sem criar pedido; não comprova pagamento PJ |
| Token ausente/inválido no reCAPTCHA | — | — | — | — | Aprovado em teste local de servidor; teste real de DEV pendente |
| `POST /orders` existente de 21/12 com token atual da PJ | — | — | — | Corpo inconsistente: item 102, charge 20.534 centavos | Falhou HTTP 403; evidência de bloqueio, não de checkout |

Matriz CSV e request/response sanitizados: `outputs/homologacao-pj-20261222/`. IDs de reserva, pedido e cobrança vazios representam operações **não criadas**. Não confundir simulações locais nem os IDs de 10/11 da conta CPF com novos testes Sandbox PJ.

## Testes de código e limitações

Passaram 12 testes específicos de identidade empresarial, validação reCAPTCHA e débito 3DS, `pnpm run check`, `pnpm run typecheck` e o teste de datas após alinhar sua fixture ao carregamento atual de preços públicos. A suíte completa foi interrompida após longa execução; não alegar que passou integralmente. Nenhum dos testes locais comprova autorização de recebedor, captura, baixa ou estorno no Sandbox PJ.

Evidências visuais: `evidencias-pj-20261222/portal-pj-sandbox.jpg`, `portal-pj-logs.jpg`, `portal-pj-transacoes-7d.jpg`, `recaptcha-dominios-dev.jpg`, `checkout-debito-recaptcha-dev.jpg`, `checkout-autenticado-dev.jpg` e `checkout-cartao-12x-dev.jpg`. O checkout autenticado foi capturado antes do aceite e antes do envio ao provedor; nenhuma reserva ou pagamento PJ foi criada. Não foi capturada tela de PMS com nova transação, pois nenhuma chegou a ser criada. Os prints não contêm a página de token nem o detalhe do log que exibe o cabeçalho Bearer.

## Sequência para desbloquear e homologar

1. Pedir ao PagBank a associação/habilitação do perfil merchant recebedor da credencial Sandbox da conta CNPJ. Anexar o JSON/TXT sanitizado e o ID do log. Não enviar o token.
2. Criar configuração isolada do provedor PJ em DEV, incluindo rotas de reserva, caução, webhook e conciliação, sem substituir o token Sandbox já utilizado. Publicar uma prévia estável da branch integrada.
3. O domínio exato da prévia antiga de débito já foi registrado na chave reCAPTCHA Enterprise de DEV. Para cada nova prévia, cadastrar o respectivo domínio e origem autorizada; testar token real aceito e rejeições de token ausente/inválido sem desativar a proteção.
4. Usar somente hóspede/imóvel sintéticos, calendário externo desabilitado e cartões oficiais de teste. Executar cada cenário pelo checkout/PMS, registrar requests/responses reais, IDs, centavos, status, tela do hóspede, PMS, webhook e consulta do provedor.
5. Para estorno Pix, a orientação de Lucas no chamado 1452322686 descreve até R$ 30,00 como recusa definitiva, R$ 30,01–60,00 como falta temporária de saldo e R$ 60,01–100,00 como sucesso no Sandbox. A documentação pública do simulador descreve o comportamento do pagamento Pix por faixa do valor do pedido; registrar o retorno efetivo de cada estorno e aguardar a sincronização antes de concluir.

## Solicitação objetiva ao PagBank

**Assunto:** Conta PJ no Sandbox: `POST /orders` retorna `merchant account required`

Olá, equipe de Integração PagBank. Estamos retomando a homologação da integração própria Chalezinho Ville, referência histórica 1476421701, agora pela conta empresarial **70.457.082 MERIELEN BARRETO DE SOUZA**, CNPJ **70.457.082/0001-83**, e-mail **roldneicosta@gmail.com**. No Portal do Desenvolvedor em ambiente de teste, a conta é identificada como PJ e o token exibido é o mesmo usado no log `0b8d5f8a-ede0-4763-bfa2-18f323bbc6e5` de 21/12/2026 14:15:03 -03. A criação do pedido pela API Order retornou HTTP 403, `ACCESS_DENIED`, `merchant account required`; não há pedido ou cobrança. A tentativa anterior de 09/12 com Pix de R$ 80,01 teve o mesmo retorno. Anexamos os logs sanitizados. Podem verificar se o perfil recebedor/merchant está habilitado e associado à credencial dessa PJ no Sandbox? Nosso escopo é **API Order com Pix, crédito e débito 3DS, pré-captura e API de Validação e Armazenamento de Cartões**. Solicitamos a liberação do teste em Sandbox, sem ativação de produção. Favor informar o procedimento para novo formulário após o chamado anterior.

## Referências

- Histórico CPF: anexo `Chalezinho-Ville-PagBank-1476421701-Logs-Sandbox-Atualizado.txt` do e-mail de 10/11/2026; mensagem de Maurício de 10/11/2026 sobre conta empresarial.
- PR #22 e `docs/finance/homologacao-pj-20261209.md`; PR #18 e prévia `https://chalezinho-ville-git-feat-dev-debito-3ds-roldneicosta-4140.vercel.app/reservar.html`.
- [Solicitar homologação](https://developer.pagbank.com.br/docs/solicitar-homologacao), [simulador PagBank](https://developer.pagbank.com.br/docs/simulador), [configuração de domínio reCAPTCHA](https://docs.cloud.google.com/recaptcha/docs/create-key-website).

**Aprovação formal:** somente a resposta do PagBank poderá comprová-la. O formulário de homologação permanece em rascunho, sem envio.
