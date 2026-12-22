# Homologação PagBank — conta PJ

Empresa: **70.457.082 MERIELEN BARRETO DE SOUZA** — CNPJ **70.457.082/0001-83**.
Endereço cadastral: Rua Mario Jorge Assef, 110, Apt 302, Itapebussu, Guarapari – ES, CEP 29210-180.
Conta PagBank: roldneicosta@gmail.com. Marca do site: Chalezinho Ville.

## Continuidade da tentativa anterior

O chamado 1476421701 foi encerrado em 17/11/2026 e o PagBank exigiu um novo formulário.
Em 10/11/2026 Maurício informou que validação e armazenamento de cartões exigem conta empresarial.
O escopo confirmado era API Order com Pix, crédito, débito à vista 3DS, pré-captura e API de validação/armazenamento de cartões.
Não reutilizar transações da conta PF como prova da conta PJ.

## Requisitos conferidos em 09/12/2026

O formulário de homologação exige:

- Nome do solicitante, loja, CPF/CNPJ e e-mail da conta PagBank.
- Telefone e e-mail do responsável técnico; indicação de contato comercial, quando houver.
- Desenvolvimento próprio e seleção das APIs efetivamente implementadas.
- Instruções de acesso para o analista, descrição da hospedagem, endereço comercial e URL do site.
- Informação verdadeira sobre reCAPTCHA ou proteção adicional.
- **TXT, PDF ou JSON** com request e response efetivamente retornados pelos testes reais em Sandbox.

O fluxo usa Pix pela API Order; não marcar API PIX Bacen, Split, Transferências ou Recorrência sem implementação correspondente.
Não é necessário incluir certificado mTLS só por usar Pix pela API Order.
O prazo público informado para homologação é até quatro dias úteis quando os logs estão corretos.
A liberação de produção depende da aprovação do PagBank.

Validação documental da conta é uma etapa diferente da homologação da API. O app informa o documento empresarial aplicável à natureza jurídica e solicita identificação da titular, documento original/CNH digital válida e selfie. O titular informou em 09/12 que os documentos já foram aprovados e o serviço está habilitado. Não se deve solicitar novamente documentação sem uma exigência concreta do PagBank.

## Resultado real desta rodada

- Sessão do Portal do Desenvolvedor foi observada em **AMBIENTE DE TESTE**, identificando a nova empresa.
- GET /public-keys/card: HTTP 200. Isso, isoladamente, não prova habilitação de recebedor.
- POST https://sandbox.api.pagseguro.com/orders, Pix de R$ 80,01, usando o mesmo adaptador do checkout: **HTTP 403**.
- Retorno literal: `{"error_messages":[{"code":"ACCESS_DENIED","description":"merchant account required"}]}`.
- Nenhum pedido ou cobrança foi criado. Crédito, estorno, garantia e débito 3DS não foram aprovados nem podem ser considerados homologados nesta rodada.
- A conta PJ estar aprovada no aplicativo não elimina esse bloqueio observado no Sandbox. O PagBank precisa verificar o perfil/permissão de recebedor associado à credencial dessa conta no ambiente de teste.

Os logs reais sanitizados estão em `outputs/homologacao-pj-20261209/`. A repetição após a confirmação da titular, às 13h13 de 09/12 (Brasília), retornou o mesmo HTTP 403 e está em `outputs/homologacao-pj-2026-12-09T16-13-19-336Z/`. Não contêm token de autenticação, cartão criptografado, documento ou e-mail do comprador.

## Roteiro a repetir após a habilitação

| Etapa | Evidência necessária | Situação PJ |
| --- | --- | --- |
| Chave pública e criptografia | Chave da conta e SDK oficial | Consulta da chave HTTP 200; criptografia local executada |
| Pix | Criação, consulta PAID, estorno parcial/total e consulta final | Criação bloqueada por HTTP 403 |
| Crédito à vista e parcelado | Criação PAID, recusa, consulta e reenvio idempotente | Pendente da habilitação |
| Estorno de crédito | Parcial, saldo e confirmação dos centavos devolvidos | Pendente da habilitação |
| Validação/armazenamento | Tokenização e reutilização do token na mesma conta | Pendente da habilitação |
| Pré-autorização | AUTHORIZED sem captura, captura parcial e liberação | Pendente da habilitação |
| Débito 3DS | Sessão real SDK, autenticação, PAID/DECLINED e cancelamento do desafio | Pendente da habilitação e do checkout DEV |
| Integração do site | Notificações, valores em centavos, reserva/PMS, reCAPTCHA real | Pendente; teste isolado da API não substitui o ponta a ponta |

No teste de estorno Pix, seguir o retorno de Lucas no chamado 1452322686: até R$ 30,00 simula recusa definitiva; de R$ 30,01 a R$ 60,00 simula falta temporária de saldo; de R$ 60,01 a R$ 100,00 simula sucesso. O script solicita R$ 65,00 para validar sucesso parcial. O saldo restante não pode ser considerado devolvido sem evidência; validar estorno total em outra cobrança na faixa de sucesso.

## Adequação preparada para o site

- Identidade empresarial central em `business-profile.ts`, com os dados do cartão CNPJ.
- Identificação em HTML estático, apartamentos renderizados no servidor e páginas de Ville Moments.
- Novos termos de reserva direta identificam a PJ; o CPF do hóspede continua sendo enviado como documento do comprador.
- Em Supabase DEV, publicados Termos de Hospedagem 1.3 e Política de Privacidade 1.1. Os 211 aceites anteriores foram mantidos. Documentos originais não foram sobrescritos.
- O token PJ não foi gravado no repositório nem substituiu a credencial global do DEV enquanto a API está bloqueada. Não foram alterados recebimentos ou credenciais de produção.
- Validação: 55 testes de identidade, documentos, adaptador e reserva direta passaram; outros 24 testes de páginas de apartamentos, Ville Moments e identidade passaram. Build do perfil WhatsApp concluído apontando para DEV.

## Mensagem pronta para o suporte

Assunto: Conta PJ aprovada — Sandbox bloqueia API Order com merchant account required

Olá, equipe de Integração PagBank.

Estamos retomando a homologação do Chalezinho Ville, anteriormente tratada no chamado 1476421701, agora pela conta empresarial 70.457.082 MERIELEN BARRETO DE SOUZA, CNPJ 70.457.082/0001-83, e-mail roldneicosta@gmail.com.

A titular informa que os documentos da conta PJ já foram aprovados e o serviço foi habilitado no aplicativo. O Portal do Desenvolvedor identifica corretamente a empresa em ambiente de teste. Porém, a criação de um pedido Pix pela API Order retorna HTTP 403, ACCESS_DENIED, descrição merchant account required. A consulta da chave pública retorna HTTP 200. Anexamos os requests e responses reais sanitizados.

Podem verificar e habilitar o perfil de recebedor/merchant e a associação da credencial à conta PJ no Sandbox? Precisamos repetir o mesmo escopo da homologação anterior: Pix e crédito pela API Order, débito à vista com 3DS, pré-autorização/pré-captura e API de Validação e Armazenamento de Cartões.

Por favor, confirmem também se o novo processo deve referenciar o chamado anterior e se há alguma exigência documental específica ainda pendente para a integração. Não estamos solicitando ativação de produção sem homologação.

Obrigado, Roldnei.

## Fontes

- https://developer.pagbank.com.br/docs/solicitar-homologacao
- https://app.pipefy.com/public/form/2e56YZLK
- https://developer.pagbank.com.br/docs/primeiros-passos-pagbank
- https://developer.pagbank.com.br/docs/simulador
- https://developer.pagbank.com.br/docs/cartoes-de-teste
- https://faq.pagbank.com.br/duvida/como-usar/825
- https://faq.pagbank.com.br/duvida/como-enviar-a-documentacao-para-finalizar-o-cadastro-da-conta-pagbank-para-pessoa-juridica/3298
