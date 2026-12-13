(() => {
  const intro = 'Olá! Vim pelo site do Chalezinho Ville e gostaria de consultar disponibilidade e valores.';
  const formatDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value.split('-').reverse().join('/') : '';

  function message({ property = '', checkIn, checkOut, guests = '' } = {}) {
    return [intro, '', `Chalé ou apartamento: ${property}`, `Data de entrada: ${formatDate(checkIn)}`,
      `Data de saída: ${formatDate(checkOut)}`, `Número de hóspedes: ${guests}`].join('\n').trimEnd();
  }

  let dialog;
  let contactUrl;
  function contactDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'stay-whatsapp-dialog';
    dialog.setAttribute('aria-labelledby', 'stay-whatsapp-title');
    dialog.innerHTML = `
      <button type="button" class="stay-whatsapp-close" aria-label="Fechar">×</button>
      <h2 id="stay-whatsapp-title">Consultar pelo WhatsApp</h2>
      <form>
        <label>Acomodação<select name="property" required>
          <option value="">Selecione uma opção</option>
          <option>Ville Signature</option><option>Ville Essenza</option><option>Ville Amore</option>
          <option>Apartamento do Centro</option><option>Apartamento da Praia do Morro</option>
          <option>Ainda estou escolhendo</option>
        </select></label>
        <div class="stay-whatsapp-dates">
          <label>Entrada<input name="checkIn" type="date" required></label>
          <label>Saída<input name="checkOut" type="date" required></label>
        </div>
        <label>Número de hóspedes <span>(opcional)</span><input name="guests" type="number" min="1" inputmode="numeric"></label>
        <button type="submit" class="stay-whatsapp-submit">Abrir WhatsApp</button>
      </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form');
    const { checkIn, checkOut } = form.elements;
    form.addEventListener('input', () => checkOut.setCustomValidity(''));
    dialog.querySelector('.stay-whatsapp-close').addEventListener('click', () => dialog.close());
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (checkOut.value <= checkIn.value) {
        checkOut.setCustomValidity('A saída precisa ser depois da entrada.');
        checkOut.reportValidity();
        return;
      }
      const url = new URL(contactUrl);
      const text = message(Object.fromEntries(new FormData(form)));
      url.searchParams.set('text', window.VilleMobileMeasurement?.message(text) ?? text);
      window.VilleMobileMeasurement?.track('whatsapp_clicked');
      const destination = window.VilleAds ? window.VilleAds.contact(url) : url;
      if (!window.VilleAds) window.VilleJourney?.contact(url);
      window.open(destination.href, '_blank', 'noopener');
      dialog.close();
    });
    return dialog;
  }

  // Handle these links before the measurement listeners. Opening the form is not a WhatsApp click.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-stay-whatsapp]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return;
    const modal = contactDialog();
    const fields = modal.querySelector('form').elements;
    const search = document.querySelector('#buscar-datas form, #rental-search')?.elements;
    const dates = new URLSearchParams(location.search);
    fields.property.value = link.dataset.stayWhatsapp || fields.property.value;
    fields.checkIn.value = search?.check_in?.value || search?.start?.value || dates.get('check_in') || dates.get('start') || fields.checkIn.value;
    fields.checkOut.value = search?.check_out?.value || search?.end?.value || dates.get('check_out') || dates.get('end') || fields.checkOut.value;
    if (fields.checkIn.value && fields.checkOut.value) fields.guests.value = search?.guests?.value || dates.get('guests') || fields.guests.value;
    fields.checkOut.setCustomValidity('');
    contactUrl = link.href;
    event.preventDefault();
    event.stopImmediatePropagation();
    modal.showModal();
  }, true);
})();
