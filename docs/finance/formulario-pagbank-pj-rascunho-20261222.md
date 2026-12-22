# Formulário de homologação PagBank — rascunho para revisão

**Estado:** não enviado. Preencher campos pendentes apenas com dados confirmados pela titular. Os anexos atuais documentam um bloqueio de credencial; ainda não constituem o conjunto de logs de cenários aprovados exigido para homologação formal.

| Campo | Valor proposto |
| --- | --- |
| Solicitante | Roldnei (confirmar nome completo no formulário) |
| Loja/site | Chalezinho Ville |
| Conta PagBank | 70.457.082 MERIELEN BARRETO DE SOUZA |
| CNPJ | 70.457.082/0001-83 |
| E-mail da conta | roldneicosta@gmail.com |
| Tipo de integração | Desenvolvimento próprio / motor de reservas próprio |
| Descrição | Reserva direta de hospedagens; hóspede consulta preço, aceita termos e paga no checkout; PMS concilia cobranças e estornos |
| Escopo | API Order: Pix, crédito, débito à vista com 3DS e pré-captura; API de Validação e Armazenamento de Cartões |
| Pix | Pela API Order; não selecionar API PIX Bacen |
| Segurança | reCAPTCHA Enterprise no checkout com avaliação no servidor; validar domínio da prévia antes do envio |
| URL do site | `https://chalezinho-ville-2rm2fjgtw-roldneicosta-4140.vercel.app/` (prévia DEV protegida, perfil WhatsApp; checkout PJ ainda não habilitado) |
| Acesso do analista | Fornecer conta sintética DEV e instruções em canal seguro após a prévia estar funcional; não anexar senha ou token |
| Responsável técnico: e-mail e telefone | Confirmar com a titular |
| Contato comercial | Confirmar se aplicável |
| Referência anterior | Chamado 1476421701, conta CPF; novas provas precisam pertencer à PJ |

## Anexos preparados

- `docs/finance/homologacao-pj-20261222.md`: relatório de inspeção, limitações e pedido de habilitação.
- `outputs/homologacao-pj-20261222/request-response-sanitizado.json`: log real preexistente da conta PJ, com credencial e comprador omitidos.
- `outputs/homologacao-pj-20261222/matriz.csv`: cenários previstos e bloqueios.
- `docs/finance/evidencias-pj-20261222/`: capturas do Portal DEV com identidade empresarial, lista de logs e ausência de transações nos sete dias consultados.

**Próximo contato recomendado:** encaminhar a solicitação de habilitação do merchant no Sandbox com o ID do log. Após a resposta, executar os testes reais pelo site, acrescentar requests/responses e telas do checkout/PMS, e só então revisar o formulário de homologação. A [página oficial](https://developer.pagbank.com.br/docs/solicitar-homologacao) informa que o processo exige validação dos testes no Sandbox.
