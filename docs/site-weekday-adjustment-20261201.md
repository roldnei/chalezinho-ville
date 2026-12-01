# Reajuste no site — primeiras três semanas de dezembro de 2026

Pedido do proprietário: aumentar as diárias em 20%, de domingo a quinta, de 01/12 a 21/12/2026, nos três chalés. Sextas, sábados e noites fora do intervalo mantêm o cálculo anterior. O desconto/presente da campanha Super Lua de Mel continua independente do valor das diárias.

Persistência por imóvel: `properties.features.channel_pricing.site_adjustments`. A configuração inicial está em `scripts/site-weekday-adjustment-20261201.json`; `adjustment_bps=2000`, dias da semana `0..4` (domingo a quinta), fim inclusivo em 21/12. O motor não contém percentuais nem datas fixos desta operação. Sobreposições de regras ativas para uma mesma noite tornam a cotação indisponível, evitando composição acidental.

Ordem: diárias dinâmicas e descontos da referência Airbnb → aumento de 20% apenas nas noites elegíveis → soma da limpeza sem reajuste → total à vista → formatador existente acrescenta 7% sobre esse novo total para anunciar as 10 parcelas, com o arredondamento em centavos já existente. Não se somam simplesmente 20% e 7% à base antiga.

Cada cotação conserva `site_pricing.reference_total_cents`, a variação em centavos e a composição diária em `channel_reference.days`. Um valor bruto ajustado mantém a identidade `gross_cents - discount_cents = total_cents` e descontos não negativos.

Somente novas consultas do site (busca, vitrine e Ville Moments) usam esse reajuste. Não altera PriceLabs, Airbnb, Booking, reservas/contratos existentes ou o checkout financeiro de desenvolvimento. A regra expira pelas datas, sem tarefa agendada.
