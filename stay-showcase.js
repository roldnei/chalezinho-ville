(()=>{
 const money=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const publicPrice=(c,p)=>window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp'?window.VillePrices.html(c,p):money(c);
 const publicText=(c,p)=>window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp'?window.VillePrices.text(c,p):money(c);
 const date=d=>new Date(d+'T12:00:00Z').toLocaleDateString('pt-BR',{day:'numeric',month:'short',timeZone:'UTC'});
 const weekday=d=>new Date(d+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',timeZone:'UTC'});
 // Only inspected real facility photos. Catalog Amore's shared photo is the
 // same photograph as Essenza's petal cover, so do not count it as a variant.
 const comparisonPhotos={
  CH1:[{url:'assets/ch1-capa-casal-spa.webp',alt:'Casal no spa do Ville Signature, com espuma e o chalé ao fundo',position:'50% 62%'},{url:'assets/experiencia-piscina-nova.webp',alt:'Spa e piscina do Ville Signature em primeiro plano, chalé ao fundo',position:'50% 65%'},{url:'assets/ch1-08-spa-piscina-chale-noite.webp',alt:'Spa e piscina iluminados do Ville Signature à noite',position:'50% 68%'},{url:'assets/ch1-04-piscina-chale-dia.webp',alt:'Piscina privativa e chalé Ville Signature durante o dia',position:'50% 65%'}],
  CH2:[{url:'assets/manifesto-hidro-romance-1.webp',alt:'Hidro do Ville Essenza em primeiro plano',position:'50% 80%'},{url:'assets/experiencia-coracao-hidro.webp',alt:'Hidro do Ville Essenza junto ao ambiente romântico',position:'25% 48%',scale:1.6}],
  CH3:[{url:'assets/03-banheira-petalas-compartilhada.webp',alt:'Hidromassagem do catálogo Ville Amore com pétalas',position:'50% 80%'},{url:'assets/03-banheira-cama.webp',alt:'Hidro junto à janela no ambiente compartilhado do catálogo Ville Amore',position:'100% 50%',scale:1.7}]
 };
 const order=p=>({CH1:0,CH2:1,CH3:2}[p.code]??99);
 async function readFeed(offers = []) {
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   let version;try{version=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(offers))))].map(b=>b.toString(16).padStart(2,'0')).join('')}catch{version=String(Date.now())}
   const feedURL=(location.hostname==='chalezinho-ville-git-feature-romantic-fdde70-roldneicosta-4140.vercel.app'||/^chalezinho-ville-[a-z0-9]{9}-roldneicosta-4140\.vercel\.app$/.test(location.hostname))?'/api/stay-showcase?catalog_version='+version:window.CHALEZINHO_CONFIG.bookingEngine+'?action=stay_showcase';
   const r=await (window.VilleShowcasePrefetch||fetch(feedURL,{cache:feedURL.startsWith('/api/')?'default':'no-store',headers:{'X-Chalezinho-Env':'development'}})),data=await r.json();if(!r.ok||!data.ok)throw Error('unavailable');
   offers=data.offers||offers;
   const photoCursor=new Map();
   const cards=(data.cards||[]).filter(c=>!c.check_in||c.check_in>=today&&(!data.window_end||c.check_in<=data.window_end)).sort((a,b)=>a.check_in.localeCompare(b.check_in)||a.nights-b.nights||order({code:a.property_code})-order({code:b.property_code})).map(c=>{
    const pool=comparisonPhotos[c.property_code];if(!pool)return c;
    const cursor=photoCursor.get(c.property_code)||0;photoCursor.set(c.property_code,cursor+1);
    const photo=pool[cursor%pool.length];return {...c,image:photo.url,showcase_image:photo.url,showcase_photo:photo};
   });
   return {cards,offers,data};
 }
 let momentsFeed;
 function loadMoments(){
  if(!momentsFeed) momentsFeed=readFeed().then(({cards,offers,data})=>{
   window.Villegram?.configure(cards,offers,data.properties);
  }).catch(()=>{momentsFeed=null;});
  return momentsFeed;
 }
 window.VilleShowcase={loadMoments,async load(offers){
  if(window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp')await window.VillePrices.load();
  const {esc,label}=window.VilleOffers;
  const section=document.createElement('section');section.id='estadias-completas';section.className='stay-showcase';
  section.innerHTML=`<div class="showcase-heading"><div><h1><em>Escapadas a dois.</em></h1><p>Chalés disponíveis nas próximas três semanas, com hospedagem e limpeza incluídas.</p></div><a href="index.html?view=site#home-date-picker" class="showcase-other-dates">Escolher minhas datas →</a></div><div class="showcase-controls"><div class="showcase-filters" role="group" aria-label="Filtrar duração"><button type="button" data-nights="" aria-pressed="true">Todas as opções</button></div><div class="showcase-arrows"><button type="button" data-direction="-1" aria-label="Períodos anteriores">←</button><button type="button" data-direction="1" aria-label="Próximos períodos">→</button></div></div><p class="showcase-status" role="status">Consultando datas disponíveis e preço completo…</p><div class="showcase-track" tabindex="0" aria-label="Escapadas em dias de semana e fins de semana" aria-busy="true"><div class="showcase-placeholder" aria-hidden="true"><div></div><span></span><span></span><span></span></div><div class="showcase-placeholder" aria-hidden="true"><div></div><span></span><span></span><span></span></div><div class="showcase-placeholder" aria-hidden="true"><div></div><span></span><span></span><span></span></div></div><p class="showcase-price-note"></p>`;
  document.querySelector('#escapadas').replaceChildren(section);
  const track=section.querySelector('.showcase-track'),status=section.querySelector('.showcase-status');
  const movePeriod=direction=>{const period=track.querySelector('.showcase-period:not([hidden])');const step=(period?.getBoundingClientRect().width||track.clientWidth*.8)+(parseFloat(getComputedStyle(track).gap)||0);track.scrollBy({left:direction*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})};
  section.querySelectorAll('[data-direction]').forEach(b=>b.onclick=()=>movePeriod(Number(b.dataset.direction)));
  track.addEventListener('keydown',e=>{if(e.target===track&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();movePeriod(e.key==='ArrowRight'?1:-1)}});
  try{
   const feedStarted=performance.now();
   const feed=await readFeed(offers),{cards,data}=feed;
   offers=feed.offers;
   window.Villegram?.configure(cards,offers,data.properties);
   track.setAttribute('aria-busy','false');
   section.dataset.feedLoadMs=String(Math.round(performance.now()-feedStarted));
   if(!cards.length){track.innerHTML='';status.textContent=(data.offers||offers).some(o=>o.status==='active'&&o.showcase?.enabled)?'Não encontramos escapadas disponíveis na janela de 3 semanas. Escolha outras datas no topo da página.':'As escapadas estão pausadas no momento. Você pode escolher suas próprias datas.';section.querySelector('.showcase-controls').hidden=true;return}
   const properties=[...(data.properties||[])];
   for(const c of cards)if(!properties.some(p=>p.code===c.property_code))properties.push({id:c.property_id,code:c.property_code,name:c.property_name});
   properties.sort((a,b)=>order(a)-order(b));
   const periods=new Map();
   cards.forEach((c,index)=>{
    const key=[c.check_in,c.check_out,c.guests].join(':');
    if(!periods.has(key))periods.set(key,{...c,rows:new Map()});
    const rows=periods.get(key).rows,previous=rows.get(c.property_code);
    if(!previous||c.total_cents<previous.card.total_cents)rows.set(c.property_code,{card:c,index});
   });
   const rowsMarkup=(period,p,periodIndex)=>{
    const selected=period.rows.get(p.code);if(!selected)return '';
    const photo=selected.card.showcase_photo||{url:p.cover_image,alt:p.name,position:'50% 50%'};
    const picture=photo.url?`<div class="showcase-photo"><img src="${esc(photo.url)}" alt="${esc(photo.alt)}" style="object-position:${photo.position};transform:scale(${photo.scale||1});transform-origin:${photo.position}" loading="${periodIndex===0?'eager':'lazy'}" decoding="async"></div>`:'';
    const c=selected.card,q=new URLSearchParams({stay_offer:c.offer_id,chalet:c.property_code,check_in:c.check_in,check_out:c.check_out,guests:String(c.guests),rate:c.rate_code,expected_total:String(c.total_cents),from:'showcase'});
    const items=(c.experiences||[]).flatMap(p=>p.components||[]);
    return `<article class="showcase-card" data-property="${esc(c.property_code)}" data-nights="${c.nights}" data-check-in="${esc(c.check_in)}">${picture}<div class="showcase-card-copy"><h4>${esc(c.property_name)}</h4><div class="showcase-price">${window.CHALEZINHO_CONFIG.releaseProfile!=='whatsapp'&&c.discount_cents>0?`<s aria-label="Total antes do desconto">${publicPrice(c.total_cents+c.discount_cents,c)}</s>`:''}<strong>${publicPrice(c.total_cents,c)}</strong><span>${window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp'?window.VillePrices.cashHTML(c.total_cents):'Total · '+esc(c.rate_name)}</span>${window.CHALEZINHO_CONFIG.releaseProfile!=='whatsapp'&&Number.isSafeInteger(c.accommodation_cents)&&Number.isSafeInteger(c.cleaning_cents)?`<span>Hospedagem ${money(c.accommodation_cents)}<br>Limpeza ${money(c.cleaning_cents)}</span>`:''}</div>${window.VilleHolidayPromotion?.badge(c)||''}</div><div class="showcase-row-actions"><a class="primary-action" href="reservar.html?${esc(q)}">Quero estes dias →</a><button type="button" class="villegram-watch" data-villegram="${selected.index}">▶ Assistir no Ville Moments</button></div><details><summary>${window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp'?'Detalhes da escapada':'Inclusões e tarifas'}</summary><p>${esc(c.offer_name)} · ${c.guests} hóspedes · ${c.nights} noites.</p><ul><li>Hospedagem e limpeza incluídas</li>${items.map(i=>`<li>${esc(label(i))}</li>`).join('')}</ul>${(c.rate_options||[]).filter(r=>r.code!==c.rate_code).map(r=>`<p>${esc(r.name)}: ${publicText(r.total_cents,c)}</p>`).join('')}<p>Confira sua escapada no resumo. Disponibilidade e valores serão reconfirmados no atendimento.</p></details><button class="showcase-open-card" type="button" aria-haspopup="dialog" aria-label="Ver escapada · ${esc(c.property_name)}"></button></article>`;
   };
   track.innerHTML=[...periods.values()].sort((a,b)=>a.check_in.localeCompare(b.check_in)||a.nights-b.nights).map((period,i)=>`<section class="showcase-period" data-nights="${period.nights}" data-check-in="${esc(period.check_in)}" aria-label="${esc(date(period.check_in))} a ${esc(date(period.check_out))}"><header><small>${period.holiday?'FERIADO':period.category==='celebration'?'FIM DE SEMANA':'DIAS DE SEMANA'}</small><h3>${esc(date(period.check_in))} → ${esc(date(period.check_out))}</h3><p>${period.nights} noites · ${period.guests} hóspedes · ${period.check_in.slice(0,4)}</p></header><div class="showcase-period-rows" data-row-count="${period.rows.size}">${properties.map(p=>rowsMarkup(period,p,i)).join('')}</div></section>`).join('');
   track.querySelectorAll('.showcase-photo img').forEach(img=>window.VilleImages?.set(img,img.getAttribute('src'),{sizes:'(max-width: 458px) calc(100vw - 50px), (max-width: 800px) 410px, 372px'}));
   track.querySelectorAll('[data-villegram]').forEach(b=>b.onclick=()=>window.Villegram?.open(cards[Number(b.dataset.villegram)]));
   const nav=document.querySelector('.chalet-mobile-nav');
   function fitGallery(){
    const top=track.getBoundingClientRect().top+window.scrollY;
    track.style.setProperty('--gallery-top',Math.ceil(top)+'px');
    if(nav)track.style.setProperty('--gallery-nav',Math.ceil(nav.getBoundingClientRect().height)+'px');
   }
   fitGallery();
   const galleryObserver=new ResizeObserver(fitGallery);
   for(const node of [document.querySelector('.escapadas-header'),section.querySelector('.showcase-heading'),nav]){
    if(node)galleryObserver.observe(node);
   }
   window.addEventListener('resize',fitGallery);
   track.querySelectorAll('.showcase-open-card').forEach(button=>button.onclick=()=>{
    const card=button.closest('article'),period=card.closest('.showcase-period');
    const dialog=document.createElement('dialog'),name=card.querySelector('h4').textContent;
    dialog.className='showcase-details-dialog';dialog.setAttribute('aria-label','Detalhes da escapada · '+name);
    const close=document.createElement('button');close.type='button';close.textContent='Fechar';
    const title=document.createElement('h2');title.textContent=name;
    const dates=document.createElement('p');dates.textContent=period.querySelector('h3').textContent;
    const actions=card.querySelector('.showcase-row-actions').cloneNode(true);
    actions.querySelector('[data-villegram]').onclick=()=>{dialog.close();card.querySelector('[data-villegram]').click();};
    dialog.append(close,title,dates,card.querySelector('.showcase-price').cloneNode(true));
    const badge=card.querySelector('.holiday-card-promo');
    if(badge)dialog.append(badge.cloneNode(true));
    dialog.append(actions);
    for(const child of card.querySelector('details').children){
     if(child.tagName!=='SUMMARY')dialog.append(child.cloneNode(true));
    }
    document.body.append(dialog);
    close.onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>{dialog.remove();if(!document.querySelector('dialog[open],#villegram'))button.focus({preventScroll:true});};
    dialog.showModal();
   });
   const shared=new URLSearchParams(location.search);if(shared.has('villegram')){const chosen=cards.find(c=>c.offer_id===shared.get('villegram')&&(!shared.get('chalet')||c.property_code===shared.get('chalet'))&&(!shared.get('check_in')||c.check_in===shared.get('check_in'))&&(!shared.get('check_out')||c.check_out===shared.get('check_out')));if(chosen)window.Villegram?.open(chosen);else{let refreshed;try{const r=await fetch(window.CHALEZINHO_CONFIG.bookingEngine,{method:'POST',headers:{'Content-Type':'application/json','X-Chalezinho-Env':'development'},body:JSON.stringify({action:'villegram_offer',offer_id:shared.get('villegram'),property_code:shared.get('chalet'),check_in:shared.get('check_in'),check_out:shared.get('check_out')})});const d=await r.json();if(d.ok)refreshed=d.card}catch{}if(refreshed){await window.Villegram.configure([refreshed,...cards],offers);window.Villegram.open(refreshed)}else{status.textContent='A sugestão compartilhada expirou ou não está disponível. Escolha outras datas ou veja as alternativas abaixo.';const link=document.createElement('a');link.className='showcase-other-dates';link.textContent='Escolher outras datas desta experiência →';link.href='reservar.html?'+new URLSearchParams({stay_offer:shared.get('villegram'),chalet:shared.get('chalet')||''});status.after(link);return}}}
   const expiryTimer=setInterval(()=>{if(!section.isConnected){clearInterval(expiryTimer);return}const now=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());track.querySelectorAll('.showcase-period').forEach(node=>{if(node.dataset.checkIn<now)node.remove()});if(!track.querySelector('.showcase-period'))status.textContent='Estas sugestões expiraram. Atualize para consultar novas escapadas.'},60000);
   status.textContent='Deslize para ver outras datas.';
   fitGallery();
   section.querySelector('.showcase-price-note').textContent=`${data.cache_status==='refreshing'?'Atualizando sugestões. ':''}Preços consultados em ${new Date(data.checked_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'})}. Incluem hospedagem, limpeza e os itens descritos. ${window.CHALEZINHO_CONFIG.releaseProfile==='whatsapp'?'Disponibilidade e preço serão reconfirmados no atendimento pelo WhatsApp. A consulta não confirma nem bloqueia datas.':'Caução separada; juros de parcelamento, quando houver, aparecem no pagamento. Disponibilidade e preço são reconfirmados na reserva.'} ${window.CHALEZINHO_CONFIG.environment==='development'?'Prévia em desenvolvimento. Valores consultados no catálogo e no motor de preços deste ambiente.':''}`;
   const filters=section.querySelector('.showcase-filters');filters.insertAdjacentHTML('beforeend',[...new Set(cards.map(c=>c.nights))].sort((a,b)=>a-b).map(n=>`<button type="button" data-nights="${n}" aria-pressed="false">${n} noites</button>`).join(''));
   filters.querySelectorAll('button').forEach(b=>b.onclick=()=>{filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));track.querySelectorAll('.showcase-period,.showcase-card').forEach(c=>c.hidden=!!b.dataset.nights&&c.dataset.nights!==b.dataset.nights);track.scrollTo({left:0,behavior:'smooth'})});
  }catch{track.setAttribute('aria-busy','false');track.innerHTML='';status.textContent='Não conseguimos consultar as sugestões agora. Use “Escolher minhas datas” no topo da página.';section.querySelector('.showcase-controls').hidden=true}
 }};
})();
