# Preço público com referência Airbnb — 30/11/2026

O preço à vista das novas consultas públicas usa as diárias da integração PriceLabs vinculada ao anúncio Airbnb de cada imóvel, acrescidas da limpeza desse anúncio e com as regras de desconto verificadas no painel do anfitrião. Busca dos chalés, apartamentos, vitrine e Ville Moments passam pela mesma função de cotação. Nenhum adicional dos planos históricos (10%, 20%, 28%) é aplicado à consulta pública. Reservas e contratos já criados e o checkout financeiro de desenvolvimento não são recalculados.

## Configuração por imóvel

Persistência: `properties.features.channel_pricing.airbnb_reference`. O arquivo `scripts/airbnb-reference-rules-20261130.json` registra a configuração inicial, indexada pelo código do imóvel. Percentuais, limites, promoções e limpeza são dados; não há descontos por ID de imóvel no código. O caminho legado `channel_pricing.last_minute` só é usado quando a referência completa não está habilitada; nunca se aplica uma segunda vez.

| Imóvel | Limpeza | 3+ noites | 7+ | 21+ | 28+ | Antecipação | Última hora | Referência de hóspede |
|---|---:|---:|---:|---:|---:|---|---|---|
| Signature | R$290 | 5% | 10% | 20% | 40% | 10%, 1 mês | 5%, 7 dias | 15% |
| Essenza | R$292 | 5% | 10% | — | 50% | 5%, 1 mês | 5%, 7 dias | 15% |
| Amore | R$290 | 5% | 10% | — | 50% | 5%, 1 mês | 5%, 7 dias | 15% |
| Centro | R$250 | — | 3% | — | 7% | — | 4%, 14 dias | 15% |
| Praia do Morro | R$320 | — | 5% | — | 7% | — | 5%, 14 dias | — |

Centro tem também 8% a partir de 35 noites. Praia do Morro está com a promoção de anúncio novo de 20% ativa. Signature e Essenza têm promoções de 20% nos dias 11 e 18/12/2026; seus preços medianos observados são registrados separadamente, porque essa promoção não usa necessariamente a diária atual.

Nos três chalés e na Praia do Morro a opção não reembolsável do Airbnb está ligada: 10%, mínimo de sete dias até o check-in, checkout em menos de 60 dias e estadia de até 27 noites. No Centro está desligada. Essas condições controlam só a comparação de preço; não alteram a política de cancelamento do site.

**Referência comercial:** a comparação anterior do proprietário usou o preço para hóspedes com ótimas avaliações. `site_guest_discount` reproduz esse desconto na cotação pública do site, sem consultar ou exigir um perfil Airbnb. Assim a referência é explícita e configurável. Cupons pessoais, créditos e benefícios bancados pelo Airbnb não são importados. Não existe uma API de preço final do Airbnb conectada a este site: promoções e sua expiração precisam ser atualizadas nesta configuração quando mudarem no canal; as diárias PriceLabs continuam dinâmicas. Não apresentar a referência como sincronização automática de todo checkout Airbnb.

## Cálculo e auditoria

Uma única promoção principal: anúncio novo > promoção personalizada por data > duração (maior limite de noites atingido) > antecipação > última hora. Os descontos de hóspede e não reembolsável podem ser combinados. A limpeza fica fora dos descontos. Valores são inteiros em centavos; cada etapa por noite trunca resíduos inferiores a um centavo para não cobrar acima por arredondamento. O Airbnb pode distribuir esses resíduos de forma diferente.

Cada cotação registra `contract_snapshot.channel_reference` com a versão, data de conferência, referência de hóspede e composição por noite. Os dados de descontos não vêm do cliente. Preços incompletos ou configuração inválida tornam a cotação indisponível, em vez de oferecer um preço incorreto.

As condições de pagamento permanecem em `property_commercial_payment_terms`: `credit_fee_bps=700`, `installments_count=10`, `cash_price_source=quote` nos cinco imóveis. O formatador existente acrescenta 7% ao total à vista e arredonda as parcelas em centavos. Não se adiciona 7% na função de preços nem se muda a configuração do gateway.

Fontes consultadas: https://www.airbnb.com/help/article/3421 ; https://www.airbnb.com/help/article/3045 ; https://www.airbnb.com/resources/hosting-homes/a/combining-discounts-and-rule-sets-694 . As regras concretas acima foram conferidas na sessão do anfitrião, sem alterar Airbnb ou PriceLabs nesta tarefa.
