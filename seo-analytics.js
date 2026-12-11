/* GA4: substitua somente pelo ID de métricas real G-... fornecido pelo Google. */
(() => {
  'use strict';
  const ID = 'G-ZXB5X80HTC';
  const KEY = 'tonico_analytics_consent_v1';
  const pages = new Set(['/', '/clube', '/delivery', '/equipamentos']);
  const path = (location.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '').replace(/\/$/, '') || '/');
  const isPrivacy = path === '/privacidade';
  if (!pages.has(path) && !isPrivacy) return;
  const configured = /^G-[A-Z0-9]+$/.test(ID);
  let enabled = false;
  function read() { try { return localStorage.getItem(KEY); } catch { return null; } }
  function store(value) { try { localStorage.setItem(KEY, value); } catch {} }
  function activate() {
    if (!configured || enabled || isPrivacy) return;
    enabled = true;
    window['ga-disable-' + ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    const gtag = window.gtag;
    gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
    gtag('js', new Date());
    gtag('config', ID, {send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+path,page_referrer:''});
    gtag('event','page_view',{page_location:location.origin+path,page_referrer:''});
    const script = document.createElement('script'); script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(ID); document.head.append(script);
    document.addEventListener('click', (event) => {
      const a = event.target.closest?.('a[href]'); if (!a || read() !== 'granted') return;
      let u; try { u = new URL(a.href, location.origin); } catch { return; }
      if (['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(u.hostname)) {
        gtag('event','whatsapp_click',{page_location:location.origin+path,page_referrer:'',event_category:'contact'});
      }
    });
  }
  function show() {
    if (!configured || document.getElementById('tonico-cookie-choice')) return;
    const panel = document.createElement('section'); panel.id = 'tonico-cookie-choice'; panel.className = 'tonico-cookie-choice';
    panel.setAttribute('aria-label','Preferências de cookies de análise');
    panel.innerHTML = '<div><strong>Sua privacidade importa</strong><p>Usamos cookies de análise opcionais para entender as visitas e melhorar o site. <a href="/privacidade#medicao">Saiba mais</a>.</p></div><div class="tonico-cookie-actions"><button type="button" data-choice="denied">Recusar</button><button type="button" data-choice="granted">Aceitar análise</button></div>';
    panel.addEventListener('click', e => { const value=e.target.dataset.choice; if (!value) return; store(value); panel.remove(); if (value==='granted') activate(); else if(configured) window['ga-disable-'+ID]=true; const status=document.getElementById('tonico-analytics-status'); if(status) status.textContent='Preferência atualizada.'; });
    document.body.append(panel);
  }
  if (isPrivacy) {
    document.getElementById('tonico-analytics-reset')?.addEventListener('click', () => {
      store('denied'); if(configured) window['ga-disable-'+ID]=true;
      // Remove cookies de análise GA desta origem, inclusive no domínio principal.
      for(const cookie of document.cookie.split(';')) {const name=cookie.trim().split('=')[0]; if(/^_ga(?:_|$)/.test(name)) {document.cookie=name+'=; Max-Age=0; path=/'; document.cookie=name+'=; Max-Age=0; path=/; domain=clubepipoca.com.br';}}
      const status=document.getElementById('tonico-analytics-status'); if(status) status.textContent=configured?'Medição desativada. Escolha sua preferência.':'A medição de audiência ainda não está habilitada.';
      if(configured) show();
    });
    return;
  }
  if (!configured) return;
  if (read()==='granted') activate(); else if(read()!=='denied') show();
})();
