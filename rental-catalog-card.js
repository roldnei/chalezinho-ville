const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[character]);

const currency = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'});

function quoteLine(property, dates, installment) {
  if (!dates) return '';
  const nights = (Date.parse(dates.end) - Date.parse(dates.start)) / 86400000;
  if (property.available && Number.isSafeInteger(property.total_cents) && property.total_cents > 0) {
    const amount = currency.format(property.total_cents / 100);
    const total = '<p class="catalog-total"><strong>' + amount + '</strong> no Pix pela estadia de ' +
      nights + (nights === 1 ? ' noite' : ' noites') + '</p>';
    return installment ? '<p class="catalog-installment">' + escapeHTML(installment) + '</p>' + total : total;
  }
  const reasons = {
    checking: 'Consultando…', occupied: 'Datas ocupadas',
    minimum_stay: 'Mínimo de ' + Number(property.min_stay) + ' noites',
    capacity: 'Capacidade excedida', rate_unavailable: 'Preço sob consulta',
    calendar_unavailable: 'Disponibilidade sob consulta',
    same_day_approval_required: 'Sob consulta para hoje'
  };
  return '<p class="catalog-availability">' +
    (reasons[property.unavailable_reason] || 'Disponibilidade sob consulta') + '</p>';
}

export function catalogCard(property, href, dates = null, index = 0, installment = '') {
  const {name, listing, max_guests: capacity} = property;
  const photo = property.cover_image || property.gallery?.[0]?.url || property.gallery?.[0];
  const cover = typeof photo === 'string' && photo
    ? '<img src="' + escapeHTML(photo) + '" alt="" decoding="async" ' +
      (index < 2 ? 'loading="eager"' : 'loading="lazy"') + '>'
    : '';
  return '<article class="catalog-card"><a href="' + escapeHTML(href) + '">' +
    '<div class="catalog-cover">' + cover + '</div>' +
    '<h2>' + escapeHTML(name) + '</h2><p class="catalog-location">' +
    escapeHTML(listing.location_label) + '</p><p class="catalog-facts">' +
    Number(capacity) + (Number(capacity) === 1 ? ' hóspede' : ' hóspedes') + ' · ' +
    Number(listing.bedrooms) + (Number(listing.bedrooms) === 1 ? ' quarto' : ' quartos') +
    '</p>' + quoteLine(property, dates, installment) + '</a></article>';
}
