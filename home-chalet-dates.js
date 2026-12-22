(() => {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
  const valid = (start, end, guests) => validDay(start) && start >= today &&
    validDay(end) && end > start && ['1', '2'].includes(guests);
  const incoming = new URLSearchParams(location.search);
  const fields = ['check_in', 'check_out', 'guests'];
  const incomingValues = fields.map(key => incoming.get(key) || (key === 'guests' ? '2' : ''));
  function datedLink(anchor, params, keys = fields) {
    const url = new URL(anchor.href);
    fields.forEach((key,i) => {
      if (params) url.searchParams.set(keys[i],params.get(key));
      else url.searchParams.delete(keys[i]);
    });
    anchor.href = url.href;
  }
  const detailForm = document.querySelector('#chalet-detail-search');
  const form = detailForm || document.querySelector('#home-chalet-search');
  if (!form) {
    if (!valid(...incomingValues)) return;
    function preserveDetails() {
      document.querySelectorAll('a[href*="reservar.html"],a.back-home,a[data-related-property-code]').forEach(a => {
        if (a.origin === location.origin) datedLink(a, incoming);
      });
    }
    document.addEventListener('DOMContentLoaded',preserveDetails);
    // Stay offers and mobile navigation can also arrive after the first paint.
    document.addEventListener('click',event => {
      const a = event.target.closest('a[href*="reservar.html"]');
      if (a && a.origin === location.origin) datedLink(a,incoming);
    },true);
    return;
  }

  const cards = detailForm ? [form.closest('[data-chalet]')] : [...document.querySelectorAll('.chalet-index-grid article')];
  const bookLink = detailForm && document.querySelector('.quote-book');
  const apartments = document.querySelector('.home-collection-switch a[href*="casas-e-apartamentos"]');
  const picker = form.closest('details');
  const period = document.querySelector('#chalet-period');
  const clear = document.querySelector('#clear-chalet-dates');
  const start = form.elements.check_in, end = form.elements.check_out, guests = form.elements.guests;
  const currency = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const shortDay = s => s.slice(8)+'/'+s.slice(5,7);
  let sequence = 0, activeKey = '', controller;
  function selection(params) {
    const url = new URL(location.href);
    for (const key of fields) {
      if (params) url.searchParams.set(key,params.get(key));
      else url.searchParams.delete(key);
    }
    if (url.href !== location.href) history.replaceState(history.state,'',url.href);
    if (detailForm) {
      const selector = 'a[href*="reservar.html"],a.back-home,a[data-related-property-code],.chalet-related a';
      document.querySelectorAll(selector).forEach(a => { if (a.origin === location.origin) datedLink(a,params); });
    } else {
      cards.forEach(card => datedLink(card.querySelector('a'),params));
    datedLink(apartments,params,['start','end','guests']);
    clear.hidden = !start.value && !end.value;
    }
    picker.querySelector('summary').textContent = params ?
      shortDay(start.value)+' – '+shortDay(end.value)+' · '+guests.value+(guests.value==='1'?' hóspede':' hóspedes') : detailForm ? 'Escolher datas e ver preço' : 'Escolher datas';
  }
  function clearResults() {
    ++sequence;
    controller?.abort();
    activeKey = '';
    cards.forEach(card => { card.querySelector('.chalet-quote').textContent = ''; });
    period.textContent = '';
    if (bookLink) bookLink.hidden = true;
    selection(null);
  }
  function setMinimum() {
    end.min = validDay(start.value) ? new Date(Date.parse(start.value)+86400000).toISOString().slice(0,10) : today;
  }
  function showQuote(node, property, nights) {
    const rate = property?.quote?.rate_options?.filter(r => r.selectable)
      .sort((a,b) => a.total_amount_cents - b.total_amount_cents)[0];
    const cents = rate?.total_amount_cents ?? Math.round(Number(property?.from_stay_price)*100);
    if (property?.available && Number.isSafeInteger(cents) && cents > 0) {
      const total = document.createElement('strong');
      total.textContent = currency.format(cents/100)+' no Pix';
      node.replaceChildren(total, document.createTextNode(' por '+nights+(nights===1?' noite':' noites')));
      if (window.VillePrices.terms(property)) {
        node.append(document.createElement('br'),window.VillePrices.text(cents,property));
      }
      return;
    }
    const reasons = {occupied:'Datas ocupadas', minimum_stay:'Estadia mínima de '+property?.min_stay+' noites',
      availability_window:'Fora do período disponível', checkin_day:'Entrada indisponível nesse dia',
      checkout_day:'Saída indisponível nesse dia', same_day_cutoff:'Horário de entrada encerrado'};
    node.textContent = property?.requestable ? 'Sujeito à aprovação' : reasons[property?.unavailable_reason] || 'Disponibilidade sob consulta';
  }
  async function search() {
    if (!valid(start.value,end.value,guests.value)) return;
    const params = new URLSearchParams(fields.map(key => [key,form.elements[key].value]));
    if (activeKey === params.toString()) return;
    activeKey = params.toString();
    const token = ++sequence;
    controller?.abort();
    const request = new AbortController();
    controller = request;
    const timeout = setTimeout(() => request.abort(),65000);
    const nights = (Date.parse(end.value)-Date.parse(start.value))/86400000;
    selection(params);
    period.textContent = detailForm ? 'Consultando o preço…' : 'Consultando os três chalés…';
    const query = new URLSearchParams({action:'search',start:start.value,end:end.value,guests:guests.value});
    try {
      const [response] = await Promise.all([fetch(window.CHALEZINHO_CONFIG.bookingEngine+'?'+query,
        {signal:controller.signal,cache:'no-store'}),window.VillePrices.load()]);
      const data = await response.json();
      if (token !== sequence) return;
      if (!response.ok || !data.ok || !Array.isArray(data.listings)) throw Error('search_unavailable');
      for (const card of cards) {
        const property = data.listings.find(p => p.code === card.dataset.chalet);
        showQuote(card.querySelector('.chalet-quote'),property,nights);
        if (bookLink) bookLink.hidden = !(property?.available || property?.requestable);
      }
      period.textContent = detailForm ? '' : picker.querySelector('summary').textContent;
    } catch {
      if (token !== sequence) return;
      activeKey = '';
      period.textContent = detailForm ? 'Consulta indisponível. Abra as datas e tente novamente.' : 'Não foi possível consultar os preços. Toque em Ver chalés para tentar novamente.';
    } finally { clearTimeout(timeout); }
  }
  function openLinkedPicker(){if(location.hash==='#home-date-picker')picker.open=true;}
  openLinkedPicker();
  window.addEventListener('hashchange',openLinkedPicker);
  start.min = today;
  form.addEventListener('input',() => {setMinimum();clearResults();});
  form.addEventListener('change',() => {setMinimum();if(form.checkValidity()) search();});
  form.addEventListener('submit',event => {
    event.preventDefault();
    search();
    picker.open = false;
    document.querySelector('#colecao')?.scrollIntoView({block:'start'});
  });
  if (clear) clear.onclick = () => {form.reset();setMinimum();clearResults();};
  document.querySelectorAll('a[href="#home-date-picker"]').forEach(a => a.addEventListener('click',() => {picker.open=true;}));
  if (detailForm) {
    // Ofertas e navegação móvel também podem chegar após a consulta inicial.
    document.addEventListener('click', event => {
      const a = event.target.closest('a[href*="reservar.html"]');
      if (a && a.origin === location.origin && valid(start.value,end.value,guests.value))
        datedLink(a,new URLSearchParams(fields.map(key => [key, form.elements[key].value])));
    },true);
  }
  if (valid(...incomingValues)) [start.value,end.value,guests.value] = incomingValues;
  setMinimum();
  if (start.value && end.value) search();
})();
