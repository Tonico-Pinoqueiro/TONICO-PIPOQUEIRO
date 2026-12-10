// Tonico Pipoqueiro — mantém só https://clubepipoca.com.br na barra de endereços.
//
// Cada página continua tendo seu endereço próprio (/clube-da-pipoca, /delivery, /equipamentos...),
// que o Google indexa e que os links antigos e compartilhados alcançam. Depois que a página
// abre, este arquivo troca o que aparece na barra pelo domínio principal, sem recarregar.
// O endereço real fica guardado no histórico: recarregar ou voltar abre a mesma seção.
//
// Para desligar (e voltar a mostrar /clube-da-pipoca, /delivery etc.), troque ATIVO para false.
(function () {
  "use strict";
  var ATIVO = true;
  if (!ATIVO || !window.history || !history.replaceState) return;

  // Endereços técnicos que precisam continuar visíveis (painel e link de acompanhamento do pedido).
  var TECNICOS = /^\/(painel|acompanhar)$/;
  // /delivery, /delivery.html e /index.html são tratados como o mesmo endereço
  function normal(p) { p = p.replace(/\.html$/, ""); return (p === "/index" || p === "") ? "/" : p; }
  var caminho = normal(location.pathname);
  if (TECNICOS.test(caminho)) return;

  var hashInicial = location.hash;
  function mascarar() {
    var estado = history.state && typeof history.state === "object" ? history.state : {};
    var novo = {};
    for (var k in estado) novo[k] = estado[k];
    novo.tonicoReal = caminho + location.search; // o # não é guardado: a rolagem é feita aqui
    history.replaceState(novo, "", "/");
  }
  // Este arquivo é o último script da página: quando ele roda, o delivery, o carrinho, a busca (?q=)
  // e o Clube já leram o endereço. Então a barra já pode mostrar só o domínio.
  mascarar();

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

  // Antes de sair para outra página, devolve à entrada do histórico o endereço real desta página.
  // Assim o navegador nunca confunde "/" (o que a barra mostra) com a página inicial,
  // e o botão voltar retorna exatamente a esta seção.
  function desmascarar() {
    if (location.pathname === "/" && caminho !== "/") history.replaceState(history.state, "", caminho + (history.state && history.state.tonicoReal ? history.state.tonicoReal.replace(/^[^?]*/, "") : ""));
    else if (caminho === "/" && location.hash) history.replaceState(history.state, "", "/");
  }
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (!e.defaultPrevented && f && f.action && new URL(f.action, location.href).origin === location.origin) desmascarar();
  });
  // Voltando pelo histórico com a página guardada na memória do navegador: esconde o endereço de novo.
  window.addEventListener("pageshow", function (e) { if (e.persisted) mascarar(); });

  // Links para outra parte da MESMA página (#planos, #beneficios, perguntas frequentes):
  // rola até a seção sem colocar o # na barra de endereços.
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    var url;
    try { url = new URL(a.getAttribute("href"), location.origin + caminho); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (!url.hash) {
      if (normal(url.pathname) !== caminho || url.search !== location.search) desmascarar();
      return;
    }
    var destino = normal(url.pathname);
    if (destino !== caminho) { desmascarar(); return; } // outra página: navegação normal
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
