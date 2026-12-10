// Tonico Pipoqueiro — mantém só https://clubepipoca.com.br na barra de endereços.
//
// Cada página continua tendo seu endereço próprio (/clube/, /delivery/, /equipamentos/...),
// que o Google indexa e que os links antigos e compartilhados alcançam. Depois que a página
// abre, este arquivo troca o que aparece na barra pelo domínio principal, sem recarregar.
// O endereço real fica guardado no histórico: recarregar ou voltar abre a mesma seção.
//
// Para desligar (e voltar a mostrar /clube/, /delivery/ etc.), troque ATIVO para false.
(function () {
  "use strict";
  var ATIVO = true;
  if (!ATIVO || !window.history || !history.replaceState) return;

  // Endereços técnicos que precisam continuar visíveis (painel e link de acompanhamento do pedido).
  var TECNICOS = /^\/(painel|acompanhar)\//;
  var caminho = location.pathname.replace(/index\.html$/, "");
  if (TECNICOS.test(caminho)) return;

  function mascarar() {
    var estado = history.state && typeof history.state === "object" ? history.state : {};
    var novo = {};
    for (var k in estado) novo[k] = estado[k];
    novo.tonicoReal = caminho + location.search; // sem o #: a rolagem já foi feita
    history.replaceState(novo, "", "/");
  }
  // espera a página terminar de abrir (rolagem até a seção, busca ?q=, finalizar pedido...)
  if (document.readyState === "complete") setTimeout(mascarar, 0);
  else window.addEventListener("load", function () { setTimeout(mascarar, 0); });

  // Links para outra parte da MESMA página (#planos, #beneficios, perguntas frequentes):
  // rola até a seção sem colocar o # na barra de endereços.
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var url;
    try { url = new URL(a.getAttribute("href"), location.origin + caminho); } catch (err) { return; }
    if (url.origin !== location.origin || !url.hash) return;
    var destino = url.pathname.replace(/index\.html$/, "");
    if (destino !== caminho) return; // outra página: navegação normal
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
