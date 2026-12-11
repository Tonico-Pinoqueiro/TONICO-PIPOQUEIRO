/* Tonico Pipoqueiro — Google Analytics 4 com consentimento (LGPD).
 *
 * - O Google Analytics só é carregado DEPOIS que a pessoa clica em "Aceitar análise".
 * - Mede visualizações de página e cliques no WhatsApp. Não envia nome, telefone, endereço,
 *   itens do pedido, valores, dados de pagamento nem o texto das mensagens do WhatsApp.
 * - A preferência pode ser alterada ou revogada a qualquer momento na Política de Privacidade.
 * - Para trocar o ID de métricas, altere somente a constante ID abaixo.
 */
(function () {
  "use strict";
  var ID = "G-ZXB5X80HTC";
  var CHAVE = "tonico_analytics_consent_v1";      // mesma chave da versão anterior: escolhas já feitas continuam valendo
  var VALIDADE_DIAS = 365;                          // depois de 1 ano a pergunta aparece de novo
  var POLITICA = "/privacidade#cookies";

  if (window.__tonicoAnalytics) return;             // evita carregar duas vezes
  window.__tonicoAnalytics = true;
  if (!/^G-[A-Z0-9]+$/.test(ID)) return;

  // ---------- Endereço sem dados pessoais ----------
  // Só o caminho da página (/clube, /delivery...) e, se houver, os parâmetros de campanha (utm_).
  // É lido agora, antes de o endereco.js limpar a barra.
  function caminhoLimpo(p) { p = p.replace(/\/index\.html$/, "/").replace(/\.html$/, ""); return p.length > 1 ? p.replace(/\/$/, "") : "/"; }
  var campanha = new URLSearchParams();
  new URLSearchParams(location.search).forEach(function (v, k) { if (/^utm_(source|medium|campaign|term|content)$/.test(k)) campanha.set(k, v.slice(0, 100)); });
  var PAGINA = location.origin + caminhoLimpo(location.pathname) + (campanha.toString() ? "?" + campanha : "");
  var ORIGEM = "";
  try { if (document.referrer) { var r = new URL(document.referrer); ORIGEM = r.origin + (r.origin === location.origin ? caminhoLimpo(r.pathname) : r.pathname); } } catch (e) { ORIGEM = ""; }

  // ---------- Preferência guardada no aparelho ----------
  function ler() {
    try {
      var v = localStorage.getItem(CHAVE);
      if (v === "granted" || v === "denied") return v;            // formato da versão anterior
      var o = JSON.parse(v || "null");
      if (o && (o.escolha === "granted" || o.escolha === "denied") && Date.now() - o.data < VALIDADE_DIAS * 864e5) return o.escolha;
    } catch (e) {}
    return null;
  }
  function gravar(escolha) { try { localStorage.setItem(CHAVE, JSON.stringify({ escolha: escolha, data: Date.now() })); } catch (e) {} }

  // ---------- Google Analytics (somente após o consentimento) ----------
  var ativo = false;
  function gtag() { window.dataLayer.push(arguments); }
  function ativar() {
    window["ga-disable-" + ID] = false;
    if (ativo) { window.gtag("consent", "update", { analytics_storage: "granted" }); return; }
    ativo = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || gtag;
    window.gtag("consent", "default", {
      analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied",
      functionality_storage: "denied", personalization_storage: "denied", security_storage: "granted"
    });
    window.gtag("set", "ads_data_redaction", true);
    window.gtag("js", new Date());
    window.gtag("config", ID, {
      page_location: PAGINA, page_referrer: ORIGEM, page_title: document.title,
      allow_google_signals: false, allow_ad_personalization_signals: false
    });
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]')) {
      var s = document.createElement("script");
      s.async = true;
      s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
      document.head.appendChild(s);
    }
  }
  function apagarCookiesGA() {
    var dominios = ["", location.hostname, "." + location.hostname.replace(/^www\./, "")];
    document.cookie.split(";").forEach(function (c) {
      var nome = c.split("=")[0].trim();
      if (/^_ga($|_)|^_gid$|^_gat/.test(nome)) dominios.forEach(function (d) {
        document.cookie = nome + "=; Max-Age=0; path=/" + (d ? "; domain=" + d : "");
      });
    });
  }
  function recusar() {
    window["ga-disable-" + ID] = true;
    if (ativo && window.gtag) window.gtag("consent", "update", { analytics_storage: "denied" });
    apagarCookiesGA();
  }

  // ---------- Cliques no WhatsApp (só o local do botão, nunca o link ou a mensagem) ----------
  function localDoBotao(a) {
    if (a.closest(".orcamento-form")) return "orcamento";
    if (a.closest(".checkout-whatsapp, .checkout-done")) return "pedido_delivery";
    if (a.closest(".whatsapp-float")) return "botao_flutuante";
    if (a.closest(".cl-plan, .cl-plans, #planos")) return "clube_planos";
    if (a.closest(".order-drawer, .shop-order")) return "carrinho";
    if (a.closest("footer, .cl-footer")) return "rodape";
    if (a.closest("header, .shop-header, .cl-header")) return "cabecalho";
    return "pagina";
  }
  document.addEventListener("click", function (e) {
    if (!ativo || ler() !== "granted") return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var host;
    try { host = new URL(a.href, location.href).hostname; } catch (err) { return; }
    if (!/(^|\.)wa\.me$|(^|\.)whatsapp\.com$/.test(host)) return;
    var local = localDoBotao(a);
    // formulário de orçamento incompleto: o envio é bloqueado, então o clique não é contado
    if (local === "orcamento") {
      var vazio = ["orc-tipo", "orc-data", "orc-local"].some(function (id) { var c = document.getElementById(id); return c && !c.value.trim(); });
      if (vazio) return;
    }
    window.gtag("event", "whatsapp_click", { link_local: local, page_location: PAGINA, transport_type: "beacon" });
  }, true);

  // ---------- Banner de consentimento ----------
  var banner = null;
  function atualizarEstado(texto) {
    document.querySelectorAll("[data-tonico-cookie-status]").forEach(function (el) { el.textContent = texto; });
  }
  function textoEstado() {
    var v = ler();
    return v === "granted" ? "Situação atual: medição de audiência ATIVADA." : v === "denied" ? "Situação atual: medição de audiência DESATIVADA." : "Situação atual: você ainda não escolheu.";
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
      '<p class="tonico-consent-texto"><strong>Cookies de análise</strong> Usamos o Google Analytics para contar as visitas e saber quais páginas ajudam mais, somente se você permitir. ' +
      'Não coletamos nome, telefone, endereço, pedidos nem dados de pagamento.</p>' +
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
  window.tonicoCookies = { abrir: abrirBanner, aceitar: function () { escolher("granted"); }, recusar: function () { escolher("denied"); }, estado: ler };

  function iniciar() {
    ligarControles();
    var v = ler();
    if (v === "granted") ativar();
    else if (v === "denied") { window["ga-disable-" + ID] = true; apagarCookiesGA(); }
    else abrirBanner();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
