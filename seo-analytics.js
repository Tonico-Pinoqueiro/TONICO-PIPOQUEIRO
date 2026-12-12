/* Tonico Pipoqueiro — medição com consentimento (LGPD + Google Consent Mode v2, modo básico).
 *
 * O que este arquivo faz
 * - Nada do Google é carregado antes de a pessoa clicar em "Aceitar análise" (modo básico).
 * - Depois do aceite, carrega o Google Tag Manager (GTM-PRQD3BKG) e o Google Analytics 4 (G-ZXB5X80HTC).
 * - Publicidade (ad_storage, ad_user_data, ad_personalization) fica SEMPRE negada: aceitar análise
 *   não autoriza publicidade.
 * - Mede visualizações de página, cliques no WhatsApp e no Instagram, interesse em eventos corporativos
 *   e equipamentos, pedidos de orçamento concluídos, instalação do app e o funil do Delivery
 *   (lista, produto, carrinho, checkout, entrega e pagamento). NUNCA envia nome, telefone, endereço,
 *   observações do pedido, texto de mensagens, código de acompanhamento ou dados de pagamento.
 *
 * Migração do GA4 para o Tag Manager (sem duplicidade, nunca os dois ao mesmo tempo)
 * - GA4_PELO_GTM = false: o GA4 continua sendo enviado direto por este arquivo, como hoje.
 *   O GTM é carregado e recebe os eventos no dataLayer, mas as tags de GA4 do contêiner ficam
 *   travadas (só disparam quando o site informa tonico_ga4_destino = "gtm").
 * - Modo Visualizar do GTM (Tag Assistant abre o site com ?gtm_debug=...): só naquela aba, o GA4 direto
 *   é desligado e o GTM assume. Assim o teste nunca conta em dobro.
 * - GA4_PELO_GTM = true: este arquivo para de enviar o GA4 direto e o GTM assume para todos.
 *   Troque para true SOMENTE depois de importar e publicar o contêiner do GTM.
 *
 * Não é carregado (e se for incluído por engano, não faz nada) em áreas sensíveis:
 * /painel, /acompanhar e /minha-conta.
 */
(function () {
  "use strict";
  var GTM_ID = "GTM-PRQD3BKG";
  var GA4_ID = "G-ZXB5X80HTC";
  var GA4_PELO_GTM = false;
  var CHAVE = "tonico_analytics_consent_v1";      // mesma chave de antes: escolhas já feitas continuam valendo
  var VALIDADE_DIAS = 365;
  var POLITICA = "/privacidade#cookies";

  if (window.__tonicoAnalytics) return;             // evita carregar duas vezes
  window.__tonicoAnalytics = true;
  if (/^\/(painel|acompanhar|minha-conta)(\.html)?\/?$/.test(location.pathname)) return;   // áreas sensíveis: nenhuma tag

  // Modo Visualizar do GTM: vale só para a aba em que o Tag Assistant abriu o site
  var TESTE_GTM = false;
  try {
    if (/[?&]gtm_debug=/.test(location.search)) sessionStorage.setItem("tonico_ga4_teste", "gtm");
    TESTE_GTM = sessionStorage.getItem("tonico_ga4_teste") === "gtm";
  } catch (e) {}
  var VIA_GTM = GA4_PELO_GTM || TESTE_GTM;

  // ---------- Endereço sem dados pessoais ----------
  // Página: só um dos caminhos públicos conhecidos (qualquer outro vira /outra-pagina).
  // Campanha: só utm_source e utm_medium (lista fixa de canais) e utm_campaign e utm_content no formato de código
  // (letras minúsculas, números, - e _), até 40 caracteres, sem sequências de 5 ou mais dígitos (telefones, CPF) e sem @.
  // utm_term e utm_id são descartados (podem trazer o que a pessoa digitou).
  // Origem da visita: sites de fora entram só pelo domínio (sem caminho, sem parâmetros).
  var PUBLICAS = ["/", "/eventos", "/eventos-corporativos", "/orcamento", "/delivery", "/clube", "/equipamentos", "/privacidade", "/historia"];
  function caminhoLimpo(p) {
    p = p.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    p = p.length > 1 ? p.replace(/\/$/, "") : "/";
    return PUBLICAS.indexOf(p) > -1 ? p : "/outra-pagina";
  }
  function valorCampanha(v) {
    v = String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, "_");
    if (!/^[a-z0-9_\-.]{1,40}$/.test(v) || /\d{5,}/.test(v.replace(/[\-_.]/g, "")) || /@/.test(v)) return "";
    return v;
  }
  // Origem e meio só aceitam valores de uma lista fixa de canais; qualquer outro valor vira "outro"
  // (nenhum filtro reconhece nomes de pessoas com segurança, então texto livre não passa).
  var FONTES = ["instagram", "facebook", "whatsapp", "google", "tiktok", "youtube", "kwai", "pinterest", "linkedin", "threads", "x", "twitter",
                "bing", "email", "sms", "qrcode", "linktree", "site", "gmb", "google_business", "ifood", "panfleto", "parceiro"];
  var MEIOS = ["social", "bio", "story", "stories", "post", "reels", "cpc", "ppc", "paid", "paid_social", "display", "video", "email", "sms",
               "whatsapp", "organic", "referral", "qr", "qrcode", "banner", "influencer", "parceria", "impresso", "flyer", "link"];
  var CAMINHO = caminhoLimpo(location.pathname);
  var campanha = new URLSearchParams();
  new URLSearchParams(location.search).forEach(function (v, k) {
    if (!/^utm_(source|medium|campaign|content)$/.test(k)) return;
    var c = valorCampanha(v); if (!c) return;
    if (k === "utm_source" && FONTES.indexOf(c) < 0) c = "outro";
    if (k === "utm_medium" && MEIOS.indexOf(c) < 0) c = "outro";
    campanha.set(k, c);
  });
  var PAGINA = location.origin + CAMINHO + (campanha.toString() ? "?" + campanha : "");
  var ORIGEM = "";
  try { if (document.referrer) { var r = new URL(document.referrer); ORIGEM = r.origin === location.origin ? r.origin + caminhoLimpo(r.pathname) : (/^https?:$/.test(r.protocol) ? r.origin + "/" : ""); } } catch (e) { ORIGEM = ""; }

  // ---------- Preferências guardadas no aparelho ----------
  // Formato: { escolha: "granted"|"denied" (análise), publicidade: "denied", data }
  function lerTudo() {
    try {
      var v = localStorage.getItem(CHAVE);
      if (v === "granted" || v === "denied") return { escolha: v, publicidade: "denied" };   // formato antigo
      var o = JSON.parse(v || "null");
      if (o && (o.escolha === "granted" || o.escolha === "denied") && Date.now() - o.data < VALIDADE_DIAS * 864e5) {
        return { escolha: o.escolha, publicidade: o.publicidade === "granted" ? "granted" : "denied" };
      }
    } catch (e) {}
    return null;
  }
  function ler() { var t = lerTudo(); return t ? t.escolha : null; }
  function gravar(escolha) { try { localStorage.setItem(CHAVE, JSON.stringify({ escolha: escolha, publicidade: "denied", data: Date.now() })); } catch (e) {} }

  // ---------- Consentimento padrão: tudo negado (registrado antes de qualquer tag) ----------
  var NEGADO = { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
                 functionality_storage: "denied", personalization_storage: "denied", security_storage: "granted" };
  window.dataLayer = window.dataLayer || [];
  function camadaGTM() { window.dataLayer.push(arguments); }
  camadaGTM("consent", "default", NEGADO);
  window.dataLayer.push({ tonico_ga4_destino: VIA_GTM ? "gtm" : "direto", tonico_consentimento_analise: "denied", tonico_page_location: PAGINA, tonico_page_referrer: ORIGEM });

  // GA4 direto usa uma camada separada ("tonicoGA") para o GTM nunca processar os mesmos comandos.
  window.tonicoGA = window.tonicoGA || [];
  function gaDireto() { window.tonicoGA.push(arguments); }

  var ativo = false;
  function carregarScript(src) {
    var ja = [].some.call(document.scripts, function (s) { return s.src === src; });
    if (ja) return;
    var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s);
  }
  function ativar() {
    window["ga-disable-" + GA4_ID] = false;
    var analise = { analytics_storage: "granted" };
    if (ativo) {
      camadaGTM("consent", "update", analise); window.dataLayer.push({ tonico_consentimento_analise: "granted" });
      if (!VIA_GTM) gaDireto("consent", "update", analise);
      return;
    }
    ativo = true;
    // Tag Manager
    camadaGTM("consent", "update", analise);
    window.dataLayer.push({ tonico_consentimento_analise: "granted" });
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    carregarScript("https://www.googletagmanager.com/gtm.js?id=" + GTM_ID);
    // GA4 direto (até a migração; nunca no modo Visualizar do GTM)
    if (!VIA_GTM) {
      gaDireto("consent", "default", NEGADO);
      gaDireto("consent", "update", analise);
      gaDireto("set", "ads_data_redaction", true);
      gaDireto("js", new Date());
      gaDireto("config", GA4_ID, { page_location: PAGINA, page_referrer: ORIGEM, page_title: document.title,
                                    allow_google_signals: false, allow_ad_personalization_signals: false });
      carregarScript("https://www.googletagmanager.com/gtag/js?id=" + GA4_ID + "&l=tonicoGA");
    }
    window.dataLayer.push({ event: "tonico_consentimento_analise" });
    fila.splice(0).forEach(function (f) { enviar(f[0], f[1]); });
  }
  function apagarCookiesGA() {
    var dominios = ["", location.hostname, "." + location.hostname.replace(/^www\./, "")];
    document.cookie.split(";").forEach(function (c) {
      var nome = c.split("=")[0].trim();
      if (/^_ga($|_)|^_gid$|^_gat|^_gcl/.test(nome)) dominios.forEach(function (d) {
        document.cookie = nome + "=; Max-Age=0; path=/" + (d ? "; domain=" + d : "");
      });
    });
  }
  // Revogação: desliga o GA4 (direto e pelo GTM, mesmo ID), avisa o GTM para travar todas as tags,
  // para de enviar eventos e apaga os cookies. Na próxima página, nada do Google é carregado.
  function recusar() {
    window["ga-disable-" + GA4_ID] = true;
    camadaGTM("consent", "update", { analytics_storage: "denied" });
    window.dataLayer.push({ event: "tonico_consentimento_revogado", tonico_consentimento_analise: "denied" });
    if (ativo && !VIA_GTM) gaDireto("consent", "update", { analytics_storage: "denied" });
    fila.length = 0;
    apagarCookiesGA();
  }

  // ---------- Envio de eventos (um só caminho, sem duplicidade) ----------
  var ECOMMERCE = /^(view_item_list|select_item|view_item|add_to_cart|remove_from_cart|view_cart|begin_checkout|add_shipping_info|add_payment_info|purchase|refund)$/;
  var fila = [];
  function enviar(nome, params) {
    if (ler() !== "granted" || window["ga-disable-" + GA4_ID] === true) return;   // sem consentimento, nada é enviado
    if (!ativo) { fila.push([nome, params]); return; }
    params = params || {};
    // Tag Manager: sempre recebe o evento no dataLayer (as tags de GA4 do contêiner só disparam após a migração)
    if (ECOMMERCE.test(nome)) {
      window.dataLayer.push({ ecommerce: null });
      window.dataLayer.push({ event: nome, ecommerce: params });
    } else {
      var obj = { event: nome }; for (var k in params) obj[k] = params[k];
      window.dataLayer.push(obj);
    }
    // GA4 direto (até a migração)
    if (!VIA_GTM) {
      var p = {}; for (var j in params) p[j] = params[j];
      p.page_location = PAGINA;
      gaDireto("event", nome, p);
    }
  }
  window.tonicoMedir = enviar;                         // para futuros módulos (Clube, pagamentos)

  // ---------- Cliques em links (WhatsApp, Instagram, interesse comercial) ----------
  function localDoBotao(a) {
    if (a.closest(".orcamento-form")) return "orcamento";
    if (a.closest(".checkout-whatsapp, .checkout-done")) return "pedido_delivery";
    if (a.closest(".whatsapp-float")) return "botao_flutuante";
    if (a.closest(".cl-plan, .cl-plans, #planos")) return "clube_planos";
    if (a.closest(".order-drawer, .shop-order")) return "carrinho";
    if (a.closest(".event-type")) return "cartao_evento";
    if (a.closest("footer, .cl-footer")) return "rodape";
    if (a.closest("header, .shop-header, .cl-header, .topbar")) return "cabecalho";
    return "pagina";
  }
  function orcamentoCompleto() {
    return ["orc-tipo", "orc-data", "orc-local"].every(function (id) { var c = document.getElementById(id); return c && c.value.trim(); });
  }
  var CORPORATIVO = /empresa|corporativ|inaugura/i;
  document.addEventListener("click", function (e) {
    if (ler() !== "granted") return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    var host = url.hostname, local = localDoBotao(a);
    var whats = /(^|\.)wa\.me$|(^|\.)whatsapp\.com$/.test(host);
    if (whats) {
      if (local === "orcamento") {
        if (!orcamentoCompleto()) return;                         // envio bloqueado: nada é contado
        var tipo = (document.getElementById("orc-tipo") || {}).value || "";
        // Abrir o WhatsApp com o formulário completo NÃO é uma solicitação recebida: o envio da mensagem
        // acontece fora do site. "generate_lead" fica reservado para quando o pedido for registrado no sistema.
        enviar("quote_whatsapp_click", { lead_source: "formulario_orcamento", event_type: tipo.slice(0, 60) });
        if (CORPORATIVO.test(tipo)) enviar("corporate_event_interest", { interest_source: "formulario_orcamento" });
      }
      enviar("whatsapp_click", { link_local: local });
      if (CAMINHO === "/eventos-corporativos" && local !== "orcamento") enviar("corporate_event_interest", { interest_source: local });
      if (CAMINHO === "/equipamentos" && local !== "botao_flutuante") enviar("equipment_interest", { interest_source: local });
      return;
    }
    if (/(^|\.)instagram\.com$/.test(host)) { enviar("instagram_click", { link_local: local }); return; }
    if (url.origin === location.origin) {
      var destino = caminhoLimpo(url.pathname);
      if (CAMINHO === "/eventos-corporativos" && destino === "/orcamento") enviar("corporate_event_interest", { interest_source: "botao_orcamento" });
      if (destino === "/equipamentos" && CAMINHO !== "/equipamentos") enviar("equipment_interest", { interest_source: "link_" + (CAMINHO.slice(1) || "inicio") });
    }
  }, true);

  // Instalação do app (PWA), quando o navegador informa
  window.addEventListener("appinstalled", function () { enviar("app_install", { platform: "pwa" }); });

  // ---------- Delivery: funil de comércio eletrônico ----------
  function slug(t) { return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  var categorias = {};
  function categoria(nome) {
    if (categorias[nome]) return categorias[nome];
    return /queijo em cubinhos/i.test(nome) ? "Queijos" : /pipoca/i.test(nome) ? "Pipocas" : "Bebidas";
  }
  function preco(nome) { try { return typeof priceOf === "function" ? (priceOf(nome) || 0) : 0; } catch (e) { return 0; } }
  function item(nome, qtd, extra) {
    var it = { item_id: slug(nome), item_name: nome, item_category: categoria(nome), item_brand: "Tonico Pipoqueiro", quantity: qtd || 1 };
    var p = preco(nome); if (p) it.price = p;
    if (extra) for (var k in extra) it[k] = extra[k];
    return it;
  }
  function valor(itens) { return Math.round(itens.reduce(function (t, i) { return t + (i.price || 0) * i.quantity; }, 0) * 100) / 100; }
  function ec(itens, extra) { var o = { currency: "BRL", value: valor(itens), items: itens }; if (extra) for (var k in extra) o[k] = extra[k]; return o; }
  var LISTA = { item_list_id: "cardapio_delivery", item_list_name: "Cardápio do Delivery" };

  function iniciarDelivery() {
    var mercado = document.querySelector(".market-section");
    if (mercado) {
      document.querySelectorAll(".market-section").forEach(function (sec) {
        var h = sec.querySelector("h2"); var cat = h ? h.textContent.trim() : "";
        sec.querySelectorAll(".market-item strong").forEach(function (s) { categorias[s.textContent.trim()] = cat; });
      });
      var visiveis = [];
      document.querySelectorAll(".market-item:not([disabled])").forEach(function (b, i) {
        var li = b.closest("li"); if (li && li.hidden) return;
        var s = b.querySelector("strong"); if (s) visiveis.push(item(s.textContent.trim(), 1, { index: i, item_list_id: LISTA.item_list_id, item_list_name: LISTA.item_list_name }));
      });
      if (visiveis.length) enviar("view_item_list", { item_list_id: LISTA.item_list_id, item_list_name: LISTA.item_list_name, items: visiveis.slice(0, 100) });
      document.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest(".market-item");
        if (!b || b.disabled) return;
        var s = b.querySelector("strong"); if (!s) return;
        var nome = s.textContent.trim();
        enviar("select_item", { item_list_id: LISTA.item_list_id, item_list_name: LISTA.item_list_name, items: [item(nome, 1, LISTA)] });
        setTimeout(function () {
          var d = document.querySelector(".product-dialog[open] h2");
          if (d && d.textContent.trim() === nome) { var it = [item(nome, 1)]; enviar("view_item", ec(it)); }
        }, 0);
      });
    }
    // carrinho: adições e remoções, comparando o antes e o depois
    if (typeof tonicoCart === "undefined") return;
    var foto = function () { var m = {}; tonicoCart.items.forEach(function (l) { m[l.name] = (m[l.name] || 0) + l.quantity; }); return m; };
    var antes = foto(), ignorar = false, pedidoEmEnvio = false;
    window.addEventListener("storage", function (e) { if (e.key === "tonico-delivery-cart") ignorar = true; });  // mudança vinda de outra aba
    tonicoCart.subscribe(function () {
      setTimeout(function () {
        var agora = foto();
        if (ignorar || pedidoEmEnvio) { antes = agora; ignorar = false; return; }
        var add = [], rem = [];
        Object.keys(agora).concat(Object.keys(antes)).forEach(function (n, i, arr) {
          if (arr.indexOf(n) !== i) return;
          var d = (agora[n] || 0) - (antes[n] || 0);
          if (d > 0) add.push(item(n, d)); else if (d < 0) rem.push(item(n, -d));
        });
        antes = agora;
        if (add.length) enviar("add_to_cart", ec(add));
        if (rem.length) enviar("remove_from_cart", ec(rem));
      }, 0);
    });
    function itensCarrinho() { var m = foto(); return Object.keys(m).map(function (n) { return item(n, m[n]); }); }
    // janelas: carrinho aberto e início do checkout
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var el = m.target; if (!el.open || m.oldValue !== null) return;
        if (el.classList.contains("order-drawer")) { var i1 = itensCarrinho(); if (i1.length) enviar("view_cart", ec(i1)); }
        if (el.id === "checkout-dialog") { var i2 = itensCarrinho(); if (i2.length) enviar("begin_checkout", ec(i2)); }
      });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"], attributeOldValue: true });
    // pedido registrado: forma de entrega e de pagamento (sem endereço nem dados pessoais).
    // Não é "purchase": o pagamento ainda não foi confirmado.
    var form = document.getElementById("checkout-form"), done = document.querySelector(".checkout-done");
    if (!form || !done) return;
    var resumo = null;
    form.addEventListener("submit", function () {
      var modo = form.querySelector('[name="mode"]:checked'), pag = form.querySelector('[name="payment"]:checked');
      resumo = { itens: itensCarrinho(), entrega: modo ? modo.value : "", pagamento: pag ? pag.value : "" };
      pedidoEmEnvio = true;
      setTimeout(function () { pedidoEmEnvio = false; }, 30000);
    }, true);
    new MutationObserver(function () {
      if (done.hidden || !resumo) return;
      var r0 = resumo; resumo = null;
      if (r0.itens.length) {
        enviar("add_shipping_info", ec(r0.itens, { shipping_tier: r0.entrega === "Entrega" ? "entrega" : "retirada_na_loja" }));
        enviar("add_payment_info", ec(r0.itens, { payment_type: r0.pagamento === "Pix" ? "pix" : r0.pagamento ? "cartao_debito" : "" }));
      }
      setTimeout(function () { pedidoEmEnvio = false; }, 500);
    }).observe(done, { attributes: true, attributeFilter: ["hidden"] });
  }

  // ---------- Banner de consentimento (mesma aparência de antes) ----------
  var banner = null;
  function atualizarEstado(texto) {
    document.querySelectorAll("[data-tonico-cookie-status]").forEach(function (el) { el.textContent = texto; });
  }
  function textoEstado() {
    var v = ler();
    return v === "granted" ? "Situação atual: medição de audiência ATIVADA. Publicidade: desativada." : v === "denied" ? "Situação atual: medição de audiência DESATIVADA. Publicidade: desativada." : "Situação atual: você ainda não escolheu.";
  }
  function escolher(escolha) {
    gravar(escolha);
    if (escolha === "granted") ativar(); else recusar();
    fecharBanner();
    atualizarEstado(textoEstado());
  }
  function fecharBanner() {
    if (!banner) return;
    banner.remove(); banner = null;
    document.documentElement.classList.remove("tonico-consent-aberto");
    document.documentElement.style.removeProperty("--tonico-consent-h");
  }
  function abrirBanner() {
    if (banner) return;
    banner = document.createElement("section");
    banner.className = "tonico-consent";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Preferência de cookies de análise");
    banner.innerHTML =
      '<p class="tonico-consent-texto"><strong>Cookies de análise</strong> Com a sua permissão, usamos o Google Analytics para medir as visitas, os produtos vistos e colocados no carrinho (com preços e quantidades) e as etapas do pedido. ' +
      'Não coletamos nome, telefone, endereço, mensagens nem dados de pagamento.</p>' +
      '<div class="tonico-consent-acoes">' +
      '<a class="tonico-consent-link" href="' + POLITICA + '">Política de Privacidade</a>' +
      '<button type="button" class="tonico-consent-recusar" data-escolha="denied">Recusar</button>' +
      '<button type="button" class="tonico-consent-aceitar" data-escolha="granted">Aceitar análise</button>' +
      '</div>';
    banner.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-escolha]");
      if (b) escolher(b.getAttribute("data-escolha"));
    });
    document.body.appendChild(banner);
    document.documentElement.classList.add("tonico-consent-aberto");
    var medir = function () { if (banner) document.documentElement.style.setProperty("--tonico-consent-h", banner.offsetHeight + "px"); };
    medir();
    if (window.ResizeObserver) new ResizeObserver(medir).observe(banner); else window.addEventListener("resize", medir);
  }

  // ---------- Controles na Política de Privacidade (alterar ou revogar) ----------
  function ligarControles() {
    document.querySelectorAll("[data-tonico-cookie]").forEach(function (b) {
      b.addEventListener("click", function () {
        var acao = b.getAttribute("data-tonico-cookie");
        if (acao === "aceitar") escolher("granted");
        else if (acao === "recusar") escolher("denied");
        else { fecharBanner(); abrirBanner(); }
      });
    });
    atualizarEstado(textoEstado());
  }
  window.tonicoCookies = { abrir: abrirBanner, aceitar: function () { escolher("granted"); }, recusar: function () { escolher("denied"); }, estado: ler, preferencias: lerTudo };

  function iniciar() {
    ligarControles();
    var v = ler();
    if (v === "granted") ativar();
    else if (v === "denied") { window["ga-disable-" + GA4_ID] = true; apagarCookiesGA(); }
    else abrirBanner();
    iniciarDelivery();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
