// Tonico Pipoqueiro — endereço limpo na barra do navegador.
//
// Cada página aparece com o endereço curto dela, sem .html, sem # e sem parâmetros:
//   clubepipoca.com.br              (início)
//   clubepipoca.com.br/clube        (Clube da Pipoca)
//   clubepipoca.com.br/delivery     (Delivery)
//   clubepipoca.com.br/equipamentos (Equipamentos)
// Assim, quem compartilha pelo celular envia a página certa, com a imagem e o texto dela.
//
// Para desligar, troque ATIVO para false.
(function () {
  "use strict";
  var ATIVO = true;
  if (!ATIVO || !window.history || !history.replaceState) return;
  // Google Tag Assistant: o endereço precisa manter o ?gtm_debug enquanto a depuração estiver aberta
  if (/[?&](gtm_debug|_dbg)=/.test(location.search)) return;

  // /delivery, /delivery.html e /index.html são tratados como o mesmo endereço
  function normal(p) { p = p.replace(/\.html$/, ""); return (p === "/index" || p === "") ? "/" : p; }
  var caminho = normal(location.pathname);
  // Endereços técnicos mantêm os parâmetros (ex.: código do pedido em /acompanhar?pedido=...)
  var tecnico = /^\/(painel|acompanhar)$/.test(caminho);
  var hashInicial = location.hash;

  function limpar() {
    var novo = caminho + (tecnico ? location.search : "");
    if (location.pathname + location.search + location.hash !== novo) history.replaceState(history.state, "", novo);
  }
  // Este arquivo é o último script da página: quando ele roda, o delivery, o carrinho, a busca (?q=)
  // e o Clube já leram o endereço. Então ele já pode ser limpo.
  limpar();

  // Se o endereço tinha #seção, rola até ela (de novo quando as imagens terminarem de carregar,
  // caso a pessoa ainda não tenha rolado a página).
  if (hashInicial.length > 1) {
    var alvoInicial = document.getElementById(decodeURIComponent(hashInicial.slice(1)));
    if (alvoInicial) {
      if (alvoInicial.tagName === "DETAILS") alvoInicial.open = true;
      var rolar = function () { alvoInicial.scrollIntoView({ block: alvoInicial.tagName === "DETAILS" ? "center" : "start" }); };
      rolar();
      var mexeu = false;
      var marcar = function () { mexeu = true; };
      ["wheel", "touchstart", "keydown"].forEach(function (ev) { window.addEventListener(ev, marcar, { once: true, passive: true }); });
      window.addEventListener("load", function () { if (!mexeu) rolar(); });
    }
  }

  // Links para outra parte da MESMA página (#planos, #beneficios, perguntas frequentes, #eventos):
  // rola até a seção sem colocar o # na barra de endereços.
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var url;
    try { url = new URL(a.getAttribute("href"), location.origin + caminho); } catch (err) { return; }
    if (url.origin !== location.origin || !url.hash || normal(url.pathname) !== caminho) return;
    var alvo = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!alvo) return;
    e.preventDefault();
    if (alvo.tagName === "DETAILS") {
      var extra = document.getElementById("cl-faq-extra");
      if (extra && extra.contains(alvo) && extra.hidden) {
        extra.hidden = false;
        var mais = document.querySelector(".cl-faq-more button");
        if (mais) { mais.setAttribute("aria-expanded", "true"); mais.textContent = "Mostrar menos perguntas"; }
      }
      alvo.open = true;
      document.querySelectorAll("details.is-highlight").forEach(function (d) { d.classList.remove("is-highlight"); });
      alvo.classList.add("is-highlight");
    }
    var reduzir = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    alvo.scrollIntoView({ behavior: reduzir ? "auto" : "smooth", block: alvo.tagName === "DETAILS" ? "center" : "start" });
    if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
    // menu principal da página inicial: marca a seção escolhida
    var nav = a.closest(".shop-nav");
    if (nav) {
      nav.querySelectorAll("a").forEach(function (l) { l.removeAttribute("aria-current"); });
      a.setAttribute("aria-current", "page");
    }
    // fecha o menu do celular do Clube, se estiver aberto
    var menu = document.getElementById("cl-nav");
    if (menu && menu.contains(a)) {
      menu.classList.remove("is-open");
      var t = document.querySelector(".cl-menu-toggle");
      if (t) t.setAttribute("aria-expanded", "false");
    }
  });
})();
