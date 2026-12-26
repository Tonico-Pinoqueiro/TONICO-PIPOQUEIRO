/* Clube Pipoca — Central do Cliente (V3, 24/12/2026)
   Reaproveita o login por código do Supabase Auth (mesma sessão do cliente-auth.js).
   Todos os números vêm do servidor (funções cliente_*). O navegador não calcula saldo,
   benefício nem elegibilidade. Textos dos dados entram sempre como texto. */
(() => {
  "use strict";
  const cfg = window.tonicoDeliveryConfig || {};
  const $ = s => document.querySelector(s);
  const tela = $("#cc-tela"), menu = $("#cc-menu"), aviso = $("#cc-aviso");
  const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const reais = v => BRL.format(Number(v || 0));
  const centavos = c => BRL.format((Number(c) || 0) / 100);
  const TZ = { timeZone: "America/Sao_Paulo" };
  const dia = d => !d ? "" : new Date(String(d).length === 10 ? d + "T12:00:00-03:00" : d).toLocaleDateString("pt-BR", TZ);
  const diaMes = d => !d ? "" : new Date(d + "T12:00:00-03:00").toLocaleDateString("pt-BR", { ...TZ, day: "2-digit", month: "2-digit" });
  const quando = d => !d ? "" : new Date(d).toLocaleString("pt-BR", { ...TZ, dateStyle: "short", timeStyle: "short" });
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

  function h(tag, attrs, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "text") e.textContent = v;
      else if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat()) if (f !== null && f !== undefined && f !== false) e.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return e;
  }
  // ícones (constantes do código, nunca dados)
  const P = {
    inicio: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    pedidos: '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    amigos: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.5c3 0 5.5 1.7 5.5 4.5"/>',
    indique: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.5c3 0 5.5 1.7 5.5 4.5"/>',
    pontos: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    cupons: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9 9l6 6M9.5 15h0M14.5 9h0"/>',
    aniversario: '<rect x="3" y="9" width="18" height="12" rx="1"/><path d="M3 13h18M12 9v12M12 9c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1"/>',
    dados: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    enderecos: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7v.5M12 17h0"/>',
    sair: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    voltar: '<path d="M15 5l-7 7 7 7"/>',
    presente: '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M4 13h16M12 9v11M12 9c-2-4-6-4-6-1s4 1 6 1c2 0 6 2 6-1s-4-3-6 1"/>',
  };
  const ic = (n, rot) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); if (rot) { s.setAttribute("role", "img"); s.setAttribute("aria-label", rot); } else s.setAttribute("aria-hidden", "true"); s.innerHTML = P[n] || ""; return s; };

  const TELAS = [["inicio", "Início"], ["pedidos", "Meus pedidos"], ["amigos", "Clube de Amigos Tonico"], ["pontos", "Programa de Fidelidade Tonico"], ["cupons", "Meus cupons"],
    ["aniversario", "Aniversário Premiado"], ["dados", "Meus dados"], ["enderecos", "Meus endereços"], ["ajuda", "Ajuda"]];
  const STATUS = { recebido: "Aguardando pagamento", aceito: "Pagamento confirmado", preparando: "Em preparo", pronto: "Pronto", a_caminho: "A caminho", entregue: "Entregue", cancelado: "Cancelado" };

  let client, perfil, publico = null;

  async function rpc(nome, args) {
    const { data, error } = await client.rpc(nome, args || {});
    if (error) {
      if (error.code === "28000" || /JWT|sessão/i.test(error.message || "")) { irLogin(); throw new Error("Sua sessão terminou. Entre de novo."); }
      throw new Error(error.message && !/fetch|network/i.test(error.message) ? error.message : "Não foi possível falar com o servidor. Confira a internet e tente de novo.");
    }
    return data;
  }
  const irLogin = () => location.replace("/login.html");

  function cabecalho(id, titulo) {
    return h("div", { class: "cc-cab" },
      h("a", { class: "cc-voltar-m cc-link cc-volta-m", href: "#inicio", "aria-label": "Voltar para Minha conta" }, ic("voltar")),
      h("span", { class: "cc-ic" }, ic(id)), h("h1", { tabindex: "-1", text: titulo }));
  }
  const carregando = t => h("p", { class: "cc-carregando", role: "status", text: t || "Carregando…" });
  const erroBox = (msg, tentar) => h("div", { class: "cc-erro", role: "alert" }, msg, tentar ? h("div", {}, h("button", { class: "cc-link", type: "button", onclick: tentar, text: "Tentar de novo" })) : null);
  const chip = (t, tipo) => h("span", { class: "cc-chip " + (tipo || ""), text: t });

  function desenharMenu(atual) {
    const nome = (perfil.nome || "").trim();
    menu.replaceChildren(
      h("div", { class: "cc-ola" }, h("span", { class: "cc-ola-av", "aria-hidden": "true", text: (nome || perfil.email || "?").charAt(0).toUpperCase() }),
        h("div", {}, h("b", { text: nome ? "Olá, " + nome.split(" ")[0] + "!" : "Olá!" }), h("small", { text: perfil.email || "" }))),
      h("ul", {}, TELAS.map(([id, t]) => h("li", {}, h("a", { href: "#" + id, "aria-current": id === atual ? "page" : null }, ic(id), t))),
        h("li", {}, h("button", { type: "button", class: "cc-sair", onclick: sair }, ic("sair"), "Sair"))));
    menu.hidden = false;
  }

  async function sair(e) {
    const b = e.currentTarget; b.disabled = true;
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      irLogin();
    } catch (x) { b.disabled = false; mostrarAviso("Não foi possível confirmar a saída. Tente de novo."); }
  }
  function mostrarAviso(t) { aviso.textContent = t; aviso.hidden = !t; }

  // ---------- peças visuais (SVG feito no código, nunca dado do servidor) ----------
  const NS = "http://www.w3.org/2000/svg";
  function svg(viewBox, inner, cls, rotulo) {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", viewBox);
    if (cls) s.setAttribute("class", cls);
    if (rotulo) { s.setAttribute("role", "img"); s.setAttribute("aria-label", rotulo); } else s.setAttribute("aria-hidden", "true");
    s.innerHTML = inner; return s;
  }
  // pipoca: balde listrado azul e branco com pipocas
  const PIPOCA = '<g><circle cx="11" cy="10" r="4.6" fill="#fff6dc" stroke="#e8a317" stroke-width="1.2"/><circle cx="17" cy="7.6" r="5" fill="#fff6dc" stroke="#e8a317" stroke-width="1.2"/><circle cx="23" cy="10" r="4.6" fill="#fff6dc" stroke="#e8a317" stroke-width="1.2"/>' +
    '<path d="M6.5 13h21l-2.8 17.5H9.3z" fill="#fff"/><path d="M10.6 13l1.2 17.5h3.2L14.6 13zM19.4 13l-.4 17.5h3.2l1.2-17.5z" fill="#1f4fbf"/><path d="M6.5 13h21l-2.8 17.5H9.3z" fill="none" stroke="#12245a" stroke-width="1.4" stroke-linejoin="round"/></g>';
  // presente com laço vermelho
  const PRESENTE = '<g><rect x="6" y="14" width="22" height="16" rx="2" fill="#ffc83d" stroke="#12245a" stroke-width="1.4"/><rect x="4.5" y="10.5" width="25" height="5.5" rx="1.5" fill="#ffdb6e" stroke="#12245a" stroke-width="1.4"/>' +
    '<rect x="15" y="10.5" width="4" height="19.5" fill="#d6150f"/><path d="M17 10.5c-2.5-5.5-9-6.5-8.5-2.5.4 3 5.6 2.5 8.5 2.5zm0 0c2.5-5.5 9-6.5 8.5-2.5-.4 3-5.6 2.5-8.5 2.5z" fill="#d6150f" stroke="#9e0c08" stroke-width="1"/></g>';
  const CONFETE = '<g opacity=".9"><circle cx="8" cy="12" r="3" fill="#ffc83d"/><rect x="40" y="6" width="6" height="3" rx="1" fill="#ff7a1a" transform="rotate(25 43 7)"/><circle cx="78" cy="18" r="2.5" fill="#fff"/><rect x="66" y="70" width="6" height="3" rx="1" fill="#ffc83d" transform="rotate(-30 69 71)"/><circle cx="20" cy="76" r="2.5" fill="#ff7a1a"/><rect x="88" y="44" width="5" height="3" rx="1" fill="#fff" transform="rotate(40 90 45)"/><circle cx="54" cy="84" r="2" fill="#fff"/></g>';
  const ARTE_ANIV = '<svg viewBox="0 0 120 120">' + CONFETE + '<g transform="translate(26 18)"><ellipse cx="34" cy="86" rx="30" ry="6" fill="#0a1640" opacity=".5"/>' +
    '<circle cx="18" cy="26" r="11" fill="#fff6dc" stroke="#e8a317" stroke-width="2"/><circle cx="34" cy="19" r="12" fill="#fff6dc" stroke="#e8a317" stroke-width="2"/><circle cx="50" cy="26" r="11" fill="#fff6dc" stroke="#e8a317" stroke-width="2"/><circle cx="28" cy="31" r="9" fill="#fff6dc" stroke="#e8a317" stroke-width="2"/><circle cx="41" cy="31" r="9" fill="#fff6dc" stroke="#e8a317" stroke-width="2"/>' +
    '<path d="M6 36h56l-7 48H13z" fill="#fff"/><path d="M15 36l3.5 48h8L24 36zM43 36l-1.5 48h8L53 36z" fill="#1f4fbf"/><path d="M6 36h56l-7 48H13z" fill="none" stroke="#12245a" stroke-width="2.4" stroke-linejoin="round"/>' +
    '<path d="M34 37c-6-11-20-12-18-4 1.6 6 12.4 4.5 18 4zm0 0c6-11 20-12 18-4-1.6 6-12.4 4.5-18 4z" fill="#d6150f" stroke="#9e0c08" stroke-width="1.6"/><circle cx="34" cy="37" r="4" fill="#b80f0a"/></g></svg>';

  function bannerAniversario(compacto, acao) {
    const arte = h("div", { class: "cc-aniv-arte" }); arte.innerHTML = ARTE_ANIV; arte.firstChild.setAttribute("aria-hidden", "true");
    return h("section", { class: "cc-aniv" + (compacto ? " compacto" : ""), "aria-label": "Aniversário Premiado" },
      h("div", { class: "cc-aniv-texto" },
        h("p", { class: "cc-aniv-selo", text: "Aniversário Premiado" }),
        h(compacto ? "h2" : "p", { class: "cc-aniv-titulo", text: "O aniversário é seu. O presente é do Tonico!" }),
        h("p", { class: "cc-aniv-beneficio" }, "1 pipoca pequena salgada ", h("strong", { text: "GRÁTIS" })),
        h("p", { class: "cc-aniv-cond", text: "Em pedidos a partir de R$ 35,00 em outros produtos." }),
        acao || null),
      arte);
  }

  // cartão fidelidade: 10 selos em 2 linhas de 5, o último é o presente
  function cartaoFidelidade(cheios, kit, kits) {
    const selos = h("ol", { class: "cc-cartao-selos", "aria-label": "Cartão fidelidade: " + cheios + " de " + kit + " selos conquistados" },
      Array.from({ length: kit }, (_, i) => {
        const on = i < cheios, premio = i === kit - 1;
        return h("li", { class: "cc-selo2" + (on ? " on" : "") + (premio ? " premio" : ""), style: "--i:" + i,
          "aria-label": (premio ? "Selo " + (i + 1) + ", presente" : "Selo " + (i + 1)) + (on ? ": conquistado" : ": a conquistar") },
          svg("0 0 34 34", premio ? PRESENTE : PIPOCA), h("span", { "aria-hidden": "true", text: String(i + 1) }));
      }));
    return h("div", { class: "cc-fidelidade" + (kits > 0 ? " completo" : "") },
      h("div", { class: "cc-fid-topo" },
        h("div", {}, h("p", { class: "cc-fid-marca", text: "Clube da Pipoca" }), h("h2", { text: "Cartão fidelidade" })),
        h("p", { class: "cc-fid-regra", text: "10 pontos = 1 Kit Pipoca em Família" })),
      selos,
      h("div", { class: "cc-fid-barra", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(kit), "aria-valuenow": String(cheios), "aria-label": "Progresso até o kit" },
        h("span", { style: "width:" + Math.round(cheios / kit * 100) + "%" })));
  }

  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);
  function blocoSaldo(saldo, pendentes, kit) {
    const s = Math.max(saldo, 0), kits = Math.floor(s / kit), sobra = s - kits * kit;
    return h("div", { class: "cc-saldo2" + (kits ? " liberado" : "") },
      h("p", { class: "cc-saldo-frase" }, "Você tem ", h("strong", { text: plural(s, "ponto disponível", "pontos disponíveis") }), "."),
      kits ? h("p", { class: "cc-saldo-parabens", text: "Parabéns! Seu Kit Família está liberado!" }) : h("p", { class: "cc-saldo-falta", text: "Faltam " + plural(kit - sobra, "ponto", "pontos") + " para o seu Kit Pipoca em Família." }),
      kits ? h("p", { class: "cc-saldo-apos", text: "Depois do resgate de 1 kit, você continua com " + plural(s - kit, "ponto", "pontos") + "." }) : null,
      pendentes ? h("p", { class: "cc-saldo-pend", text: plural(pendentes, "ponto pendente", "pontos pendentes") + " aguardando a conclusão dos seus pedidos." }) : null,
      kits ? h("a", { class: "cc-botao promo", href: "#pontos/resgatar", text: "Resgatar meu Kit Família" }) : h("a", { class: "cc-botao sec", href: "/delivery", text: "Fazer um pedido" }));
  }
  const ARTE_INDIQUE = "Arte oficial do Kit Pipoca em Família: 10 pontos valem 1 Kit Família grátis, com 1 Pipoca MAX Saco Família e 1 Coca-Cola Original de 2 litros.";

  // ------------------------------------------------------------- telas
  async function inicio() {
    const prog = perfil.programas || {};
    const kit = perfil.pontos_por_kit || 10;
    const [cup, pub] = await Promise.all([rpc("cliente_cupons").catch(() => null), publico ? publico : rpc("delivery_campanhas_publicas").catch(() => ({}))]);
    publico = pub || {};
    const vs = cup ? vouchers(cup) : [];
    const disponiveis = vs.filter(v => v.grupo === "disp");
    const saldo = Math.max(perfil.saldo || 0, 0), kits = Math.floor(saldo / kit);
    const nome = (perfil.nome || "").trim().split(" ")[0];
    const algum = prog.indique || prog.recompensas || prog.aniversario || publico.cupons;
    const kpi = (n, rot, href) => h("a", { class: "cc-kpi", href }, h("b", { text: String(n) }), h("span", { text: rot }));
    return [
      h("div", { class: "cc-boasvindas" },
        h("div", {}, h("h1", { tabindex: "-1", text: nome ? "Olá, " + nome + "!" : "Olá!" }), h("p", { text: "Esta é a sua Central de Benefícios do Clube da Pipoca." })),
        blocoSaldo(saldo, perfil.pendentes || 0, kit)),
      h("div", { class: "cc-kpis" },
        kpi(saldo, saldo === 1 ? "ponto disponível" : "pontos disponíveis", "#pontos"), kpi(perfil.pendentes || 0, (perfil.pendentes || 0) === 1 ? "ponto pendente" : "pontos pendentes", "#pontos"),
        kpi(kits, kits === 1 ? "kit disponível" : "kits disponíveis", "#pontos"), kpi(disponiveis.length, disponiveis.length === 1 ? "cupom disponível" : "cupons disponíveis", "#cupons")),
      algum ? null : h("div", { class: "cc-cartao" }, h("h2", { text: "Programas em preparação" }),
        h("p", { class: "cc-suave", text: "Indique e Ganhe, cartão de pontos e Aniversário Premiado ainda não estão ativos. Seu código de indicação e seus dados já ficam guardados na sua conta." })),
      prog.indique ? h("a", { class: "cc-am-faixa", href: "#amigos" },
        h("span", {}, h("small", { text: "Clube de Amigos Tonico" }), h("b", { text: "Indique, Compartilhe e Ganhe!" }), h("span", { text: "3 amigos, Pipoca Pequena grátis · 5 amigos, Pipoca Média · 10 amigos, Pipoca MAX" })),
        h("span", { class: "cc-botao promo peq", text: "Ver meu código" })) : null,
      prog.aniversario ? bannerAniversario(true, h("a", { class: "cc-botao promo", href: "#aniversario", text: perfil.aniversario ? "Ver meu presente" : "Cadastrar meu aniversário" })) : null,
      disponiveis.length || publico.boas_vindas ? h("div", { class: "cc-cartao" }, h("h2", { text: "Promoções vigentes para você" }),
        h("ul", { class: "cc-vigentes" },
          disponiveis.map(v => h("li", {}, h("b", { text: v.titulo }), h("span", { text: v.valor + (v.minimo ? " · " + v.minimo : "") }), h("a", { class: "cc-link", href: "#cupons", text: "Ver cupom" }))),
          publico.boas_vindas ? h("li", {}, h("b", { text: "Clube de Amigos" }), h("span", { text: (publico.amigo_percentual || 10) + "% de desconto (até " + centavos(publico.amigo_teto_centavos || 500) + ") na primeira compra do amigo que usar o seu código, a partir de " + centavos(publico.amigo_minimo_centavos || 2500) }), h("a", { class: "cc-link", href: "#amigos", text: "Indicar" })) : null)) : null,
      h("div", { class: "cc-grade" }, [["pedidos", "Meus pedidos", "Acompanhe suas compras"], ["dados", "Meus dados", "Nome, WhatsApp e aniversário"],
        ["enderecos", "Meus endereços", "Para agilizar a entrega"], ["ajuda", "Atendimento", "Dúvidas e WhatsApp"]].map(([id, t, s]) =>
        h("a", { class: "cc-atalho", href: "#" + id }, ic(id), h("span", {}, h("b", { text: t }), h("small", { text: s }))))),
    ];
  }

  async function pedidos() {
    const lista = await rpc("cliente_pedidos");
    if (!lista.length) return [cabecalho("pedidos", "Meus pedidos"), h("div", { class: "cc-cartao" },
      h("p", { class: "cc-vazio", text: "Você ainda não tem pedidos feitos com esta conta. Pedidos feitos sem entrar na conta não aparecem aqui." }),
      h("a", { class: "cc-botao", href: "/delivery", text: "Ver o cardápio" }))];
    return [cabecalho("pedidos", "Meus pedidos"), ...lista.map(p => h("article", { class: "cc-cartao cc-pedido" },
      h("div", {}, h("h3", { text: "Pedido " + p.code }), h("p", { class: "cc-suave cc-pequeno", text: quando(p.criado) + " · " + (p.modo || "") + " · " + (p.pagamento || "") })),
      h("div", { style: "text-align:right" }, chip(STATUS[p.status] || p.status, p.status === "entregue" ? "ok" : p.status === "cancelado" ? "no" : "al"),
        h("p", { style: "margin:6px 0 0;font-weight:700", text: reais(p.total) })),
      h("p", { class: "cc-pequeno", style: "grid-column:1/-1;margin:0", text: (Array.isArray(p.itens) ? p.itens : []).map(i => (i.quantity || i.qty || 1) + "× " + (i.name || i.nome || "item")).join(" · ") }),
      h("div", { class: "cc-acoes" }, p.token ? h("a", { class: "cc-botao peq sec", href: "/acompanhar?pedido=" + encodeURIComponent(p.token), text: "Acompanhar pedido" }) : null)))];
  }

  // ---------- Clube de Amigos Tonico (V4.1) ----------
  let catalogoCache = null;
  async function catalogo() {
    if (catalogoCache) return catalogoCache;
    try { catalogoCache = await rpc("delivery_catalog"); } catch { catalogoCache = { products: [], flavors: [] }; }
    return catalogoCache;
  }
  const MSG_WHATS = (cod, link) => "🍿 Você já conhece o Clube da Pipoca – Tonico Pipoqueiro?\n\nUma tradição desde 1977, com pipocas deliciosas e especiais!\n\n" +
    "Estou te convidando para experimentar. Utilize meu código de indicação e ganhe 10% de desconto na sua primeira compra, limitado a R$ 5,00, em pedidos elegíveis a partir de R$ 25,00.\n\n" +
    "Meu código: " + cod + "\n\nPeça pelo aplicativo: " + link + "\n\nQuanto mais amigos, mais pipoca! 🍿";
  function mensagemAmigos(a) {
    const prox = a.proximo, maior = a.maior_disponivel, falta = prox ? prox.amigos - Math.max(a.saldo, 0) : 0;
    const nome = n => String(n?.nome || "pipoca").toLowerCase();
    if (maior && !prox) return ["Sua pipoca MAX está esperando por você!", "Resgate quando quiser. As indicações continuam valendo para as próximas."];
    if (maior) return ["Parabéns! Você ganhou uma " + nome(maior) + "!", "Continue indicando e conquiste uma pipoca ainda maior!"];
    if (falta === 1) return ["Falta apenas 1 amigo para conquistar sua recompensa!", "Quando o pedido do próximo amigo for pago e concluído, a " + nome(prox) + " é sua."];
    if (!a.confirmadas && Math.max(a.saldo, 0) === 0) return ["Você está a " + falta + " amigos de ganhar sua primeira pipoca!", "Compartilhe seu código e acompanhe aqui cada indicação."];
    return ["Você está a " + falta + " amigos de ganhar sua " + nome(prox) + "!", "Continue indicando: quanto mais amigos, mais pipoca!"];
  }
  function colocarNaSacola(g, cat) {
    const p = (cat.products || []).find(x => x.id === g.produto_id);
    let sacola = [];
    try { sacola = JSON.parse(localStorage.getItem("tonico-delivery-v2")) || []; } catch {}
    sacola = sacola.filter(l => !l.recompensa);
    sacola.push({ uid: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), product_id: g.produto_id, quantity: 1, flavor: g.sabor || undefined,
      with_cheese: p && p.cheese_free_grams != null ? false : undefined, choices: {}, cheese: 0, note: "", recompensa: g.id });
    try { localStorage.setItem("tonico-delivery-v2", JSON.stringify(sacola)); } catch {}
    location.href = "/delivery#carrinho";
  }
  async function amigos(sub) {
    const [a, cat] = await Promise.all([rpc("cliente_amigos"), catalogo()]);
    const cod = a.codigo, link = location.origin + "/delivery?ref=" + cod;
    const saldo = Math.max(a.saldo, 0);
    const maxNivel = a.niveis.length ? a.niveis[a.niveis.length - 1].amigos : 10;
    const status = h("p", { class: "cc-pequeno", role: "status" });
    const copiar = (texto, ok) => async () => {
      try { await navigator.clipboard.writeText(texto); status.textContent = ok; }
      catch { status.textContent = "Não foi possível copiar. Selecione o texto e copie."; }
    };
    const [titulo, apoio] = mensagemAmigos(a);
    const aberto = a.resgates.find(g => g.status === "reservado" || g.status === "no_pedido");
    const sabores = (cat.flavors || []).filter(s => s.active !== false);
    const msg = h("p", { class: "cc-pequeno", role: "status" });

    // QR Code do link pessoal (gerado no navegador, sem serviço externo)
    let qr = null;
    try { const q = window.qrcode(0, "M"); q.addData(link); q.make(); qr = h("img", { class: "cc-am-qr", src: q.createDataURL(5, 2), width: "180", height: "180", alt: "QR Code do seu link de indicação" }); } catch {}

    const resgatar = n => {
      const form = h("form", { class: "cc-am-resgate", novalidate: true },
        h("p", {}, h("b", { text: "Resgatar " + n.nome + " grátis (" + n.amigos + " indicações)" })),
        h("label", {}, "Sabor da pipoca", h("select", { name: "sabor", required: true }, h("option", { value: "", text: "Escolha o sabor" }), sabores.map(s => h("option", { value: s.id, text: s.name || s.id })))),
        h("p", { class: "cc-pequeno cc-suave", text: "Depois do resgate você fica com " + plural(saldo - n.amigos, "indicação", "indicações") + ". A pipoca vai para a sacola: retire na loja ou peça entrega (a entrega é paga à parte). Queijo é adicional pago." }),
        h("div", { class: "cc-acoes" }, h("button", { class: "cc-botao promo", type: "submit", text: "Confirmar resgate" }), h("button", { class: "cc-link", type: "button", text: "Voltar", onclick: () => form.remove() })),
        h("p", { class: "cc-pequeno", role: "status" }));
      form.onsubmit = async e => {
        e.preventDefault(); const st = form.querySelector("[role=status]");
        if (!form.sabor.value) { st.textContent = "Escolha o sabor da pipoca."; form.sabor.focus(); return; }
        const b = form.querySelector("button[type=submit]"); b.disabled = true; st.textContent = "Reservando…";
        try { const g = await rpc("cliente_amigos_resgatar", { p_amigos: n.amigos, p_sabor: form.sabor.value }); colocarNaSacola({ id: g.id, produto_id: g.produto_id, sabor: g.sabor }, cat); }
        catch (x) { st.textContent = x.message; b.disabled = false; }
      };
      return form;
    };
    const cartoes = h("ul", { class: "cc-am-premios" }, a.niveis.map(n => {
      const liberado = saldo >= n.amigos, falta = n.amigos - saldo;
      const li = h("li", { class: "cc-am-premio" + (liberado ? " liberado" : "") },
        h("div", { class: "cc-am-foto" }, n.imagem ? h("img", { src: n.imagem, alt: n.nome, loading: "lazy" }) : null),
        h("b", { class: "cc-am-qtd", text: n.amigos + " amigos" }),
        h("span", { class: "cc-am-nome", text: n.nome }),
        h("span", { class: "cc-am-gratis", text: "Grátis" }),
        liberado && !aberto && n.disponivel ? h("button", { class: "cc-botao promo peq", type: "button", text: "Resgatar minha pipoca", onclick: e => { const f = li.querySelector("form"); if (f) f.remove(); else li.append(resgatar(n)); } })
          : h("small", { class: "cc-am-falta", text: !n.disponivel ? "Indisponível no momento" : liberado ? "Liberada" : "Faltam " + plural(falta, "amigo", "amigos") }));
      return li;
    }));
    const cancelarResgate = id => async e => {
      const b = e.currentTarget; if (!confirm("Cancelar o resgate e devolver as indicações para o seu saldo?")) return; b.disabled = true;
      try { await rpc("cliente_amigos_resgate_cancelar", { p_id: id }); await ir("amigos", "Resgate cancelado. As indicações voltaram para o seu saldo."); }
      catch (x) { b.disabled = false; mostrarAviso(x.message); }
    };
    const SIT = { pendente: ["Aguardando compra", "al"], confirmada: ["Confirmada", "ok"], rejeitada: ["Não valeu", "no"], revertida: ["Estornada", "no"], revisao: ["Em análise", "al"] };
    const SITR = { reservado: "Reservada", no_pedido: "No pedido", concluido: "Entregue", cancelado: "Cancelada" };
    const pct = Math.min(100, Math.round(saldo / maxNivel * 100));
    const regras = [
      "Compartilhe seu código. A indicação vale quando o amigo é cliente novo e faz a primeira compra com o seu código, com pelo menos R$ 25,00 em produtos, pagamento confirmado e pedido concluído.",
      "Pedidos cancelados, estornados ou com suspeita de fraude não contam. Não vale indicar a si mesmo, e cada amigo conta uma vez só.",
      "Recompensas: " + a.niveis.map(n => n.amigos + " amigos, " + n.nome + " grátis").join("; ") + ". Você escolhe resgatar ou continuar juntando.",
      "No resgate, as indicações usadas saem do saldo. Se o pedido for cancelado antes da entrega, elas voltam.",
      "O amigo ganha " + (a.desconto_amigo.percentual || 10) + "% de desconto na primeira compra, até " + centavos(a.desconto_amigo.teto_centavos) + ", em pedidos a partir de " + centavos(a.desconto_amigo.minimo_centavos) + " em produtos (sem contar a entrega).",
      "Um benefício por pedido. A recompensa não pode ser trocada por dinheiro. A entrega da pipoca grátis é paga à parte.",
    ];
    return [
      cabecalho("amigos", "Clube de Amigos Tonico"),
      h("section", { class: "cc-am-hero" },
        h("div", { class: "cc-am-hero-texto" },
          h("p", { class: "cc-am-selo", text: "Tradição desde 1977 · Pipoca Premium" }),
          h("p", { class: "cc-am-marca", text: "Clube de Amigos Tonico" }),
          h("h2", { text: "Indique, Compartilhe e Ganhe!" }),
          h("p", { class: "cc-am-slogan", text: "Quanto mais amigos, mais pipoca!" }),
          h("p", { class: "cc-am-pitch", text: "Compartilhe seu código exclusivo com seus amigos. Quando eles realizarem a primeira compra, você acumula indicações e ganha pipocas deliciosas!" })),
        h("div", { class: "cc-am-dinamica", role: "status" }, h("b", { text: titulo }), h("span", { text: apoio }))),
      a.ativo ? null : h("p", {}, chip("O Clube de Amigos ainda não está ativo. Seu código já está reservado.", "al")),
      h("div", { class: "cc-numeros quatro cc-am-numeros" },
        h("div", {}, h("b", { text: String(a.total_indicados) }), h("small", { text: "amigos indicados" })),
        h("div", {}, h("b", { text: String(a.pendentes) }), h("small", { text: "aguardando compra" })),
        h("div", {}, h("b", { text: String(a.confirmadas) }), h("small", { text: a.confirmadas === 1 ? "confirmada" : "confirmadas" })),
        h("div", {}, h("b", { text: String(a.saldo) }), h("small", { text: "saldo de indicações" }))),
      h("div", { class: "cc-cartao cc-am-progresso" },
        h("h2", { text: "Seu progresso" }),
        h("div", { class: "cc-am-trilho", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(maxNivel), "aria-valuenow": String(saldo), "aria-label": "Indicações até a maior recompensa" },
          h("span", { class: "cc-am-cheio", style: "width:" + pct + "%" }),
          a.niveis.map(n => h("i", { class: saldo >= n.amigos ? "on" : null, style: "left:" + Math.round(n.amigos / maxNivel * 100) + "%", text: String(n.amigos) }))),
        h("p", { class: "cc-pequeno cc-suave", text: plural(saldo, "indicação", "indicações") + " no saldo." })),
      aberto ? h("div", { class: "cc-cartao cc-am-aberto" },
        h("p", {}, h("b", { text: (aberto.status === "no_pedido" ? "No pedido " + (aberto.pedido || "") + ": " : "Reservada: ") + aberto.produto + " grátis" }), aberto.sabor ? " · sabor " + aberto.sabor : ""),
        aberto.status === "reservado" ? h("div", { class: "cc-acoes" },
          h("button", { class: "cc-botao promo peq", type: "button", text: "Colocar na sacola", onclick: () => colocarNaSacola(aberto, cat) }),
          h("button", { class: "cc-link", type: "button", text: "Cancelar resgate", onclick: cancelarResgate(aberto.id) })) : h("p", { class: "cc-pequeno cc-suave", text: "Se o pedido for cancelado antes da entrega, as indicações voltam para o saldo." })) : null,
      h("div", { class: "cc-cartao" }, h("h2", { text: "Recompensas" }), cartoes, msg),
      h("div", { class: "cc-duas" },
        h("div", { class: "cc-cartao cc-codigo-box" },
          h("h2", { text: "Seu código exclusivo" }),
          h("output", { class: "cc-codigo-grande", "aria-label": "Seu código", text: cod }),
          h("p", { class: "cc-pequeno cc-suave cc-link-ref", text: link }),
          a.ativo ? h("div", { class: "cc-acoes" },
            h("button", { class: "cc-botao sec peq", type: "button", onclick: copiar(cod, "Código copiado."), text: "Copiar código" }),
            h("button", { class: "cc-botao sec peq", type: "button", onclick: copiar(link, "Link copiado."), text: "Copiar link" }),
            h("a", { class: "cc-botao zap peq", href: "https://wa.me/?text=" + encodeURIComponent(MSG_WHATS(cod, link)), target: "_blank", rel: "noopener", text: "Compartilhar no WhatsApp" }),
            h("button", { class: "cc-botao sec peq", type: "button", text: "Outras redes", onclick: async () => {
              const dados = { title: "Clube de Amigos Tonico", text: MSG_WHATS(cod, link) };
              if (navigator.share) { try { await navigator.share(dados); return; } catch (e) { if (e.name === "AbortError") return; } }
              window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(link), "_blank", "noopener");
            } })) : h("p", { class: "cc-pequeno cc-suave", text: "O compartilhamento fica disponível quando o programa estiver ativo." }),
          status),
        !a.ativo ? null : h("div", { class: "cc-cartao cc-am-qrbox" }, h("h2", { text: "QR Code do seu convite" }), qr || h("p", { class: "cc-suave", text: "QR Code indisponível neste navegador." }),
          h("p", { class: "cc-pequeno cc-suave", text: "Mostre para o amigo apontar a câmera do celular." }))),
      h("div", { class: "cc-cartao" }, h("h2", { text: "Histórico de indicações" }),
        a.indicacoes.length ? tabela(["Data", "Amigo", "Situação"], a.indicacoes.map(i => [dia(i.data), i.amigo, (SIT[i.status] || [i.status])[0]]))
          : h("p", { class: "cc-vazio", text: "Nenhuma indicação ainda. Compartilhe o seu código para começar." })),
      h("div", { class: "cc-cartao" }, h("h2", { text: "Histórico de resgates" }),
        a.resgates.length ? tabela(["Data", "Recompensa", "Indicações", "Situação"], a.resgates.map(g => [dia(g.data), (g.produto || "") + (g.sabor ? " (" + g.sabor + ")" : ""), String(g.amigos), SITR[g.status] || g.status]))
          : h("p", { class: "cc-vazio", text: "Nenhum resgate ainda." })),
      h("details", { class: "cc-cartao cc-regulamento" }, h("summary", {}, h("h2", { text: "Regulamento do Clube de Amigos" })),
        a.regulamento ? h("p", { class: "cc-pequeno", text: a.regulamento }) : null,
        h("ul", {}, regras.map(t => h("li", { text: t })))),
    ];
  }

  // ---------- Notificações (sino no topo) ----------
  async function montarSino() {
    if ($(".cc-sino")) return;
    const topo = $(".cc-topo-in");
    const botao = h("button", { type: "button", class: "cc-sino", "aria-haspopup": "dialog", "aria-label": "Notificações" });
    botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    const conta = h("span", { class: "cc-sino-n", hidden: true });
    botao.append(conta);
    const painel = h("dialog", { class: "cc-notif", "aria-label": "Notificações" });
    const carregar = async () => {
      let n; try { n = await rpc("cliente_notificacoes"); } catch { return null; }
      conta.textContent = n.nao_lidas > 9 ? "9+" : String(n.nao_lidas); conta.hidden = !n.nao_lidas;
      botao.setAttribute("aria-label", n.nao_lidas ? "Notificações: " + n.nao_lidas + " novas" : "Notificações");
      return n;
    };
    botao.onclick = async () => {
      const n = await carregar();
      painel.replaceChildren(h("div", { class: "cc-notif-cab" }, h("h2", { text: "Notificações" }), h("button", { type: "button", class: "cc-link", text: "Fechar", onclick: () => painel.close() })),
        n && n.itens.length ? h("ul", {}, n.itens.map(i => h("li", { class: i.lida ? null : "nova" }, h("b", { text: i.titulo }), h("span", { text: i.texto }), h("small", { text: quando(i.data) }))))
          : h("p", { class: "cc-vazio", text: "Nenhuma notificação por enquanto." }));
      painel.showModal();
      if (n && n.nao_lidas) { try { await rpc("cliente_notificacoes_lidas"); conta.hidden = true; botao.setAttribute("aria-label", "Notificações"); } catch {} }
    };
    painel.addEventListener("click", e => { if (e.target === painel) painel.close(); });
    topo.insertBefore(botao, $(".cc-voltar"));
    document.body.append(painel);
    carregar();
  }

  function tabela(cols, linhas, classes) {
    return h("div", { class: "cc-rolar" }, h("table", { class: "cc-tabela" },
      h("thead", {}, h("tr", {}, cols.map(c => h("th", { scope: "col", text: c })))),
      h("tbody", {}, linhas.map(l => h("tr", {}, l.map((v, i) => h("td", { class: (classes && classes(l, i)) || null, text: v })))))));
  }

  async function pontos() {
    const p = await rpc("cliente_pontos");
    const kit = p.pontos_por_kit || 10;
    const saldo = Math.max(p.saldo, 0), kits = p.kits || Math.floor(saldo / kit);
    const cheios = kits > 0 ? kit : Math.max(p.restantes, 0);
    const rw = p.recompensa;
    const custo = rw ? rw.pontos : kit;
    const podeResgatar = p.programa_ativo && rw && rw.ativo && p.saldo >= custo && !p.devedor;
    const motivo = !p.programa_ativo ? "O programa de pontos ainda não está ativo." : !rw || !rw.ativo ? "O kit está indisponível no momento." : p.saldo < custo ? "Você precisa de " + custo + " pontos para resgatar." : "";
    const msg = h("p", { role: "status", class: "cc-pequeno" });
    let resgate = null;
    if (rw) {
      const sabores = await saboresCatalogo();
      const f = h("form", { class: "cc-form", novalidate: true },
        h("div", { class: "cc-lin" },
          h("label", {}, "Sabor da pipoca", h("select", { name: "sabor", required: true, disabled: !podeResgatar }, h("option", { value: "", text: "Escolha o sabor" }), sabores.map(s => h("option", { value: s.id, text: s.nome })))),
          h("label", {}, "Como receber", h("select", { name: "modalidade", disabled: !podeResgatar }, (rw.modalidades || []).map(m => h("option", { value: m, text: m }))))),
        podeResgatar ? h("p", { class: "cc-apos", text: "Este resgate usa " + custo + " pontos. Depois dele, você continua com " + plural(p.saldo - custo, "ponto", "pontos") + "." }) : null,
        h("button", { class: "cc-botao promo", type: "submit", disabled: !podeResgatar, text: "Resgatar meu Kit Família" }), motivo ? h("p", { class: "cc-suave cc-pequeno", text: motivo }) : null, msg);
      let enviando = false;
      f.onsubmit = async e => {
        e.preventDefault(); if (enviando) return; const b = f.querySelector("button"); msg.textContent = "";
        if (!f.sabor.value) { msg.textContent = "Escolha o sabor da pipoca."; f.sabor.focus(); return; }
        if (!confirm("Confirmar o resgate de " + custo + " pontos por 1 " + rw.nome + "? Você continua com " + plural(p.saldo - custo, "ponto", "pontos") + ".")) return;
        enviando = true; b.disabled = true;
        try { await rpc("cliente_resgatar", { p_reward: rw.id, p_modalidade: f.modalidade.value, p_sabor: f.sabor.value }); perfil = await rpc("cliente_perfil"); await ir("pontos", "Resgate registrado. A equipe do Tonico vai preparar o seu kit."); }
        catch (x) { msg.textContent = x.message; b.disabled = false; enviando = false; }
      };
      resgate = h("div", { class: "cc-cartao cc-kit", id: "cc-resgate" },
        h("img", { src: "/assets/conta/kit-familia-arte.webp", alt: ARTE_INDIQUE, width: "1672", height: "941" }),
        h("div", {}, kits ? h("p", { class: "cc-saldo-parabens", text: "Parabéns! Seu Kit Família está liberado!" }) : null,
          h("h2", { text: rw.nome }), h("p", { text: "1 Pipoca MAX Saco Família + 1 Coca-Cola Original de 2 litros por " + custo + " pontos. Retirada na loja: Av. Cidade Jardim, 681, Jardim Satélite." }), f));
    }
    const cancelar = id => async e => {
      const b = e.currentTarget; if (!confirm("Cancelar este resgate e devolver os pontos?")) return; b.disabled = true;
      try { await rpc("cliente_resgate_cancelar", { p_id: id }); perfil = await rpc("cliente_perfil"); await ir("pontos", "Resgate cancelado. Os pontos voltaram para o seu saldo."); }
      catch (x) { b.disabled = false; mostrarAviso(x.message); }
    };
    const TIPO = { indicacao: "Indicação confirmada", compra_propria: "Compra concluída", bonus: "Bônus", ajuste: "Ajuste da equipe", reserva: "Resgate", liberacao: "Resgate cancelado", estorno: "Estorno", expiracao: "Pontos vencidos" };
    return [
      cabecalho("pontos", "Programa de Fidelidade Tonico"),
      p.devedor ? erroBox("Seu saldo ficou negativo por causa de um estorno. Novos resgates ficam bloqueados até regularizar.") : null,
      h("div", { class: "cc-numeros cinco" },
        h("div", {}, h("b", { text: String(p.saldo) }), h("small", { text: p.saldo === 1 ? "ponto disponível" : "pontos disponíveis" })),
        h("div", {}, h("b", { text: String(p.pendentes) }), h("small", { text: p.pendentes === 1 ? "ponto pendente" : "pontos pendentes" })),
        h("div", {}, h("b", { text: String(kits) }), h("small", { text: kits === 1 ? "kit disponível" : "kits disponíveis" })),
        h("div", {}, h("b", { text: String(p.resgatados) }), h("small", { text: "pontos resgatados" })),
        h("div", {}, h("b", { text: p.proximo_vencimento ? dia(p.proximo_vencimento) : "—" }), h("small", { text: "próximo vencimento" }))),
      h("div", { class: "cc-duas larga" },
        h("div", {}, cartaoFidelidade(cheios, kit, kits),
          h("p", { class: "cc-fid-resumo", text: kits ? "Você tem " + plural(p.saldo, "ponto disponível", "pontos disponíveis") + ": dá para resgatar " + plural(kits, "kit", "kits") + "." : "Você tem " + plural(Math.max(p.saldo, 0), "ponto disponível", "pontos disponíveis") + ". Faltam " + plural(kit - Math.max(p.restantes, 0), "ponto", "pontos") + " para o próximo kit." }),
          h("p", { class: "cc-suave cc-pequeno", text: p.validade_dias > 0 ? "Os pontos valem " + p.validade_dias + " dias depois de liberados." : "Os pontos não vencem." })),
        resgate),
      p.resgates.length ? h("div", { class: "cc-cartao" }, h("h2", { text: "Histórico de resgates" }),
        ...p.resgates.map(r => h("div", { class: "cc-dado" }, h("div", {}, h("b", { text: dia(r.data) + " · " + r.modalidade }), h("div", { class: "cc-suave cc-pequeno", text: r.pontos + " pontos" + (r.sabor ? " · sabor " + r.sabor : "") })),
          h("div", {}, chip(({ reservado: "Solicitado", preparando: "Em preparo", entregue: "Entregue", cancelado: "Cancelado" })[r.status] || r.status, r.status === "entregue" ? "ok" : r.status === "cancelado" ? "" : "al"),
            r.status === "reservado" ? h("button", { class: "cc-link", type: "button", onclick: cancelar(r.id), text: "Cancelar" }) : null)))) : null,
      h("div", { class: "cc-cartao" }, h("h2", { text: "Extrato de movimentações" }),
        p.extrato.length ? tabela(["Data", "Motivo", "Pedido", "Pontos"], p.extrato.map(x => [dia(x.data), TIPO[x.tipo] || x.tipo, x.pedido || "—", (x.pontos > 0 ? "+" : "") + x.pontos]),
          (l, i) => i === 3 ? "n " + (l[3].startsWith("+") ? "mais" : "menos") : null)
          : h("p", { class: "cc-vazio", text: "Nenhum lançamento ainda." })),
    ];
  }

  let saboresCache = null;
  async function saboresCatalogo() {
    if (saboresCache) return saboresCache;
    try {
      const cat = await rpc("delivery_catalog");
      saboresCache = (cat.flavors || cat.sabores || []).filter(s => s.active !== false).map(s => ({ id: s.id, nome: s.name || s.nome || s.id }));
    } catch { saboresCache = []; }
    return saboresCache;
  }

  function textoAniversario(a) {
    switch (a.estado) {
      case "sem_data": return ["Informe o dia e o mês do seu aniversário em Meus dados.", ""];
      case "aguardando": return ["Seu presente fica disponível de " + diaMes(a.janela_inicio) + " a " + diaMes(a.janela_fim) + ".", a.motivo ? "al" : "ok", a.motivo];
      case "disponivel": return ["Disponível até " + dia(a.janela_fim) + ". Use em um pedido a partir de " + centavos(a.minimo_centavos) + " em outros produtos.", "ok"];
      case "reservado": return ["Reservado para um pedido em andamento.", "al"];
      case "utilizado": return ["Benefício deste ano já utilizado. Até o próximo aniversário!", ""];
      case "expirado": return ["O prazo deste ano terminou.", ""];
      case "revogado": return ["Benefício cancelado: " + (a.motivo || "consulte a equipe."), "no"];
      case "inelegivel": return [a.motivo || "Você não cumpre as regras nesta ocorrência.", "no"];
      case "campanha_inativa": return ["O Aniversário Premiado não está ativo no momento.", ""];
      default: return ["Situação indisponível.", ""];
    }
  }

  async function aniversario() {
    const a = perfil.aniversario_situacao || { estado: "sem_data" };
    const [txt, tipo, extra] = textoAniversario(a);
    const SITU = { disponivel: "Disponível", aguardando: "Aguardando a data", reservado: "Reservado em um pedido", utilizado: "Utilizado neste ano", expirado: "Expirado neste ano", revogado: "Cancelado", inelegivel: "Não elegível nesta data", campanha_inativa: "Campanha inativa", sem_data: "Data não cadastrada" };
    return [
      cabecalho("aniversario", "Aniversário Premiado"),
      bannerAniversario(false, a.estado === "disponivel" ? h("a", { class: "cc-botao promo", href: "#cupons", text: "Ver meu cupom" }) : !perfil.aniversario ? h("a", { class: "cc-botao promo", href: "#dados", text: "Cadastrar meu aniversário" }) : null),
      h("div", { class: "cc-duas" },
        h("div", { class: "cc-cartao" }, h("h2", { text: "Sua situação" }),
          h("div", { class: "cc-dado" }, h("span", { text: "Data cadastrada" }), h("b", { text: perfil.aniversario ? perfil.aniversario.dia + " de " + MESES[perfil.aniversario.mes - 1] : "Não informada" })),
          h("div", { class: "cc-dado" }, h("span", { text: "Benefício deste ano" }), h("b", { text: SITU[a.estado] || a.estado })),
          a.janela_inicio ? h("div", { class: "cc-dado" }, h("span", { text: "Validade" }), h("b", { text: dia(a.janela_inicio) + " a " + dia(a.janela_fim) })) : null,
          h("p", {}, chip(txt, tipo)), extra ? h("p", { class: "cc-suave cc-pequeno", text: extra }) : null,
          !perfil.aniversario ? h("p", { class: "cc-pequeno", text: "Cadastre só o dia e o mês em Meus dados, com pelo menos 30 dias de antecedência." }) : null),
        h("div", { class: "cc-cartao" }, h("h2", { text: "Regras" }),
          h("ul", { class: "cc-regras" }, ["Uma vez por ano, por conta.", "Vale por 7 dias a partir do dia do aniversário (horário de Brasília).",
            "A data precisa ser cadastrada com pelo menos 30 dias de antecedência e é preciso ter 1 compra concluída antes.",
            "Pedido mínimo de R$ 35,00 em outros produtos; a pipoca do presente não conta para o mínimo.", "O frete é cobrado normalmente.",
            "Não acumula com outros cupons e não vira dinheiro nem pontos.", "Pedimos só dia e mês: nunca ano, RG, CPF ou documentos."].map(r => h("li", { text: r }))))),
    ];
  }

  // ---------- cupons como vouchers ----------
  function vouchers(c) {
    const lista = [];
    const a = c.aniversario || {};
    if (a.estado && !["sem_data", "campanha_inativa"].includes(a.estado)) {
      const g = { disponivel: "disp", aguardando: "pend", reservado: "pend", utilizado: "usado", expirado: "exp" }[a.estado] || "indisp";
      lista.push({ grupo: g, tipo: "aniversario", titulo: "Aniversário Premiado", valor: "1 pipoca pequena salgada grátis", minimo: "pedido a partir de " + centavos(a.minimo_centavos || 3500) + " em outros produtos",
        validade: a.janela_inicio ? dia(a.janela_inicio) + " a " + dia(a.janela_fim) : "", condicao: "Uma vez por ano. Não acumula com outros cupons. Frete cobrado normalmente.", situacao: textoAniversario(a)[0], usar: { tipo: "aniversario" } });
    }
    for (const k of c.cupons || []) {
      const m = k.motivo || "";
      const g = k.disponivel ? "disp" : /utilizado/i.test(m) ? "usado" : /vencido/i.test(m) ? "exp" : /começou/i.test(m) ? "pend" : "indisp";
      lista.push({ grupo: g, tipo: "cupom", titulo: k.nome, valor: k.tipo === "valor" ? centavos(k.valor_centavos) + " de desconto" : k.tipo === "percentual" ? k.percentual + "% de desconto" : "Benefício especial",
        codigo: k.code, minimo: k.minimo_centavos ? "pedido a partir de " + centavos(k.minimo_centavos) : "", validade: k.fim ? "até " + dia(k.fim) : "",
        condicao: "Um benefício por pedido. Válido só para a sua conta.", situacao: k.disponivel ? "Disponível" : m || "Indisponível", usar: k.code ? { tipo: "cupom", codigo: k.code } : null });
    }
    return lista;
  }
  function usarNoPedido(u) {
    try { sessionStorage.setItem("tonico-beneficio", JSON.stringify(u)); } catch { /* sem armazenamento: o cliente escolhe no checkout */ }
    location.href = "/delivery#carrinho";
  }
  function voucher(v, status) {
    const icone = svg("0 0 34 34", v.tipo === "aniversario" ? PRESENTE : PIPOCA);
    const copiar = async () => { try { await navigator.clipboard.writeText(v.codigo); status.textContent = "Cupom " + v.codigo + " copiado."; } catch { status.textContent = "Não foi possível copiar."; } };
    const SIT = { disp: ["Disponível", "ok"], pend: ["Pendente", "al"], usado: ["Utilizado", ""], exp: ["Expirado", ""], indisp: ["Indisponível", "no"] };
    return h("article", { class: "cc-voucher " + v.grupo },
      h("div", { class: "cc-voucher-stub" }, icone),
      h("div", { class: "cc-voucher-corpo" },
        h("div", { class: "cc-voucher-topo" }, h("h3", { text: v.titulo }), chip(SIT[v.grupo][0], SIT[v.grupo][1])),
        h("p", { class: "cc-voucher-valor", text: v.valor }),
        h("ul", { class: "cc-voucher-info" }, v.minimo ? h("li", { text: "Mínimo: " + v.minimo }) : null, v.validade ? h("li", { text: "Validade: " + v.validade }) : null,
          h("li", { text: v.condicao }), v.grupo !== "disp" ? h("li", { text: "Situação: " + v.situacao }) : null),
        h("div", { class: "cc-acoes" },
          v.codigo ? h("span", { class: "cc-voucher-cod" }, "Código ", h("b", { text: v.codigo })) : null,
          v.codigo && v.grupo === "disp" ? h("button", { class: "cc-botao sec peq", type: "button", onclick: copiar, text: "Copiar cupom" }) : null,
          v.usar && v.grupo === "disp" ? h("button", { class: "cc-botao promo peq", type: "button", onclick: () => usarNoPedido(v.usar), text: "Usar no pedido" }) : null)));
  }
  async function cupons() {
    const c = await rpc("cliente_cupons");
    const vs = vouchers(c);
    const status = h("p", { class: "cc-pequeno", role: "status" });
    const grupo = (g, titulo, vazio) => {
      const itens = vs.filter(v => v.grupo === g);
      if (!itens.length && !vazio) return null;
      return h("section", { class: "cc-grupo-cupons", "aria-label": titulo }, h("h2", { text: titulo + (itens.length ? " (" + itens.length + ")" : "") }),
        itens.length ? h("div", { class: "cc-vouchers" }, itens.map(v => voucher(v, status))) : h("p", { class: "cc-vazio", text: vazio }));
    };
    return [cabecalho("cupons", "Meus cupons"), status,
      grupo("disp", "Disponíveis", "Nenhum cupom disponível agora. Quando houver um benefício para você, ele aparece aqui."),
      grupo("pend", "Pendentes"), grupo("usado", "Utilizados"), grupo("exp", "Expirados"), grupo("indisp", "Indisponíveis"),
      c.boas_vindas && c.boas_vindas.ativo ? h("p", { class: "cc-suave cc-pequeno", text: "Desconto de boas-vindas: " + centavos(c.boas_vindas.valor_centavos) + " na primeira compra a partir de " + centavos(c.boas_vindas.minimo_centavos) + ", para quem usa o código de indicação de um amigo." }) : null];
  }

  async function dados() {
    const msg = h("p", { role: "status", class: "cc-pequeno" });
    const f = h("form", { class: "cc-form", novalidate: true },
      h("label", {}, "Nome", h("input", { name: "nome", autocomplete: "name", maxlength: "100", required: true, value: perfil.nome || "" })),
      h("label", {}, "WhatsApp com DDD", h("input", { name: "telefone", type: "tel", inputmode: "tel", autocomplete: "tel", value: perfil.telefone || "" })),
      h("div", { class: "cc-dado" }, h("span", { text: "E-mail" }), h("b", {}, perfil.email || "", " ", chip("Verificado", "ok"))),
      h("label", { class: "cc-check" }, h("input", { type: "checkbox", name: "consent", checked: !!perfil.consentimento_marketing }),
        h("span", { text: "Quero receber novidades e promoções do Tonico. Posso cancelar quando quiser." })),
      h("button", { class: "cc-botao", type: "submit", text: "Salvar dados" }), msg);
    f.onsubmit = async e => {
      e.preventDefault(); msg.textContent = ""; const b = f.querySelector("button[type=submit]"); b.disabled = true;
      try { perfil = await rpc("cliente_salvar_dados", { p_nome: f.nome.value, p_telefone: f.telefone.value, p_consentimento: f.consent.checked }); desenharMenu("dados"); msg.textContent = "Dados salvos."; }
      catch (x) { msg.textContent = x.message; } finally { b.disabled = false; }
    };
    return [cabecalho("dados", "Meus dados"), h("div", { class: "cc-cartao" }, h("h2", { text: "Dados da conta" }), f), blocoAniversario()];
  }

  function seletoresData(d, m) {
    return h("div", { class: "cc-lin" },
      h("label", {}, "Dia", h("select", { name: "dia", required: true }, h("option", { value: "", text: "Dia" }), Array.from({ length: 31 }, (_, i) => h("option", { value: i + 1, selected: d === i + 1, text: String(i + 1) })))),
      h("label", {}, "Mês", h("select", { name: "mes", required: true }, h("option", { value: "", text: "Mês" }), MESES.map((n, i) => h("option", { value: i + 1, selected: m === i + 1, text: n.charAt(0).toUpperCase() + n.slice(1) })))));
  }
  const dataValida = (d, m) => m >= 1 && m <= 12 && d >= 1 && d <= (m === 2 ? 29 : [4, 6, 9, 11].includes(m) ? 30 : 31);

  function blocoAniversario() {
    const msg = h("p", { role: "status", class: "cc-pequeno" });
    const an = perfil.aniversario;
    const finalidade = h("p", { class: "cc-ajuda cc-suave cc-pequeno", text: "Opcional. Usamos só o dia e o mês para o Aniversário Premiado. Não pedimos ano, RG, CPF nem documentos, e você pode continuar comprando sem informar." });
    if (!an) {
      const f = h("form", { class: "cc-form", novalidate: true }, seletoresData(), finalidade,
        h("button", { class: "cc-botao", type: "submit", text: "Salvar aniversário" }), msg);
      f.onsubmit = async e => {
        e.preventDefault(); msg.textContent = ""; const d = +f.dia.value, m = +f.mes.value;
        if (!dataValida(d, m)) { msg.textContent = "Data inválida. Confira o dia e o mês."; return; }
        if (!confirm("Confirmar " + d + " de " + MESES[m - 1] + "? Depois de salva, a data só muda por pedido de correção.")) return;
        try { perfil = await rpc("cliente_aniversario_definir", { p_dia: d, p_mes: m }); await ir("dados", "Aniversário salvo."); } catch (x) { msg.textContent = x.message; }
      };
      return h("div", { class: "cc-cartao" }, h("h2", { text: "Dia e mês de aniversário" }), f);
    }
    const corr = h("form", { class: "cc-form", novalidate: true, hidden: true }, seletoresData(an.dia, an.mes),
      h("label", {}, "Motivo da correção", h("textarea", { name: "motivo", maxlength: "300", required: true })),
      h("p", { class: "cc-ajuda cc-suave cc-pequeno", text: "A equipe confere o pedido. Benefícios já concedidos ou usados neste ano não são refeitos." }),
      h("button", { class: "cc-botao", type: "submit", text: "Enviar pedido de correção" }));
    corr.onsubmit = async e => {
      e.preventDefault(); msg.textContent = ""; const d = +corr.dia.value, m = +corr.mes.value;
      if (!dataValida(d, m)) { msg.textContent = "Data inválida. Confira o dia e o mês."; return; }
      try { perfil = await rpc("cliente_aniversario_correcao", { p_dia: d, p_mes: m, p_motivo: corr.motivo.value }); await ir("dados", "Pedido de correção enviado."); } catch (x) { msg.textContent = x.message; }
    };
    const remover = async () => {
      if (!confirm("Remover a data? O benefício deste ano que ainda não foi usado será cancelado.")) return;
      try { perfil = await rpc("cliente_aniversario_remover"); await ir("dados", "Data removida."); } catch (x) { msg.textContent = x.message; }
    };
    return h("div", { class: "cc-cartao" }, h("h2", { text: "Dia e mês de aniversário" }),
      h("p", { text: an.dia + " de " + MESES[an.mes - 1] + (an.informado_em ? " · informado em " + dia(an.informado_em) : "") }),
      perfil.correcao_pendente ? h("p", {}, chip("Pedido de correção em análise", "al")) : null, finalidade,
      h("div", { class: "cc-acoes" },
        perfil.correcao_pendente ? null : h("button", { class: "cc-botao peq sec", type: "button", onclick: () => { corr.hidden = !corr.hidden; }, text: "Pedir correção" }),
        h("button", { class: "cc-link", type: "button", onclick: remover, text: "Remover data" })), corr, msg);
  }

  async function enderecos() {
    const lista = await rpc("cliente_enderecos");
    const msg = h("p", { role: "status", class: "cc-pequeno" });
    let editando = null;
    const f = h("form", { class: "cc-form", novalidate: true },
      h("label", {}, "Apelido (opcional)", h("input", { name: "apelido", maxlength: "40", placeholder: "Casa, trabalho…" })),
      h("label", {}, "Rua e número", h("input", { name: "endereco", autocomplete: "address-line1", maxlength: "160", required: true })),
      h("div", { class: "cc-lin" }, h("label", {}, "Bairro", h("input", { name: "bairro", maxlength: "80", required: true })),
        h("label", {}, "Complemento", h("input", { name: "complemento", autocomplete: "address-line2", maxlength: "120" }))),
      h("label", { class: "cc-check" }, h("input", { type: "checkbox", name: "principal" }), h("span", { text: "Usar como endereço principal" })),
      h("button", { class: "cc-botao", type: "submit", text: "Salvar endereço" }), msg);
    f.onsubmit = async e => {
      e.preventDefault(); msg.textContent = "";
      if (f.endereco.value.trim().length < 3 || f.bairro.value.trim().length < 2) { msg.textContent = "Informe rua, número e bairro."; return; }
      try {
        await rpc("cliente_endereco_salvar", { p_id: editando, p_apelido: f.apelido.value, p_endereco: f.endereco.value, p_bairro: f.bairro.value, p_complemento: f.complemento.value, p_principal: f.principal.checked });
        await ir("enderecos", "Endereço salvo.");
      } catch (x) { msg.textContent = x.message; }
    };
    const editar = e => () => { editando = e.id; f.apelido.value = e.apelido || ""; f.endereco.value = e.endereco; f.bairro.value = e.bairro; f.complemento.value = e.complemento || ""; f.principal.checked = e.principal; f.endereco.focus(); };
    const remover = e => async () => { if (!confirm("Remover este endereço?")) return; try { await rpc("cliente_endereco_remover", { p_id: e.id }); await ir("enderecos", "Endereço removido."); } catch (x) { msg.textContent = x.message; } };
    return [cabecalho("enderecos", "Meus endereços"),
      h("div", { class: "cc-cartao" }, h("h2", { text: "Endereços salvos" }),
        lista.length ? lista.map(e => h("div", { class: "cc-dado" },
          h("div", {}, h("b", { text: (e.apelido || "Endereço") }), " ", e.principal ? chip("Principal", "ok") : null, h("div", { class: "cc-pequeno", text: e.endereco + " — " + e.bairro + (e.complemento ? " · " + e.complemento : "") })),
          h("div", { style: "white-space:nowrap" }, h("button", { class: "cc-link", type: "button", onclick: editar(e), text: "Editar" }), h("button", { class: "cc-link", type: "button", onclick: remover(e), text: "Remover" }))))
          : h("p", { class: "cc-vazio", text: "Nenhum endereço salvo. O endereço só é pedido para entregas." })),
      h("div", { class: "cc-cartao" }, h("h2", { text: lista.length >= 5 ? "Limite de 5 endereços" : "Novo endereço" }), lista.length >= 5 ? h("p", { class: "cc-suave", text: "Remova um endereço para cadastrar outro." }) : f)];
  }

  async function ajuda() {
    publico ||= await rpc("delivery_campanhas_publicas").catch(() => ({}));
    const zap = "https://wa.me/" + (cfg.whatsapp || "") + "?text=" + encodeURIComponent("Olá, Tonico! Preciso de ajuda com a minha conta.");
    const q = (p, r) => h("details", {}, h("summary", { text: p }), h("p", { text: r }));
    return [cabecalho("ajuda", "Ajuda"),
      h("div", { class: "cc-cartao cc-perguntas" },
        q("Como ganho pontos?", "Com as suas compras: cada pedido pago e concluído na sua conta soma pontos para o Kit Pipoca em Família. Pedidos cancelados não contam."),
        q("Como funciona o Clube de Amigos?", "Compartilhe o seu código. Quando um amigo novo faz a primeira compra com ele (a partir de R$ 25,00 em produtos, paga e concluída), você soma 1 indicação. Com 3 amigos você ganha uma Pipoca Pequena, com 5 uma Pipoca Média e com 10 uma Pipoca MAX. O amigo ganha 10% de desconto na primeira compra, até R$ 5,00."),
        q("Quanto vale um kit?", (publico.pontos_por_kit || 10) + " pontos valem 1 Kit Pipoca em Família: 1 Pipoca MAX Saco Família e 1 Coca-Cola Sabor Original de 2 litros. Os pontos não viram dinheiro."),
        q("Os pontos vencem?", "Sim, conforme a regra publicada no momento da liberação. A data do próximo vencimento aparece no Programa de Fidelidade Tonico."),
        q("Posso comprar sem conta?", "Pode. A conta só é necessária para usar cupons, indicar amigos, juntar pontos e receber o presente de aniversário."),
        q("Como altero o aniversário?", "Depois de salva, a data só muda por pedido de correção em Meus dados. A equipe confere e responde."),
        q("Como peço a exclusão dos meus dados?", "Fale com a equipe pelo WhatsApp. Guardamos apenas o que a lei exige para pedidos e documentos fiscais.")),
      h("div", { class: "cc-acoes" }, h("a", { class: "cc-botao zap", href: zap, target: "_blank", rel: "noopener", text: "Falar com o Tonico" }),
        h("a", { class: "cc-link", href: "/privacidade.html", text: "Política de privacidade" }))];
  }

  const RENDER = { inicio, pedidos, amigos, indique: amigos, pontos, cupons, aniversario, dados, enderecos, ajuda };
  let navegando = 0;
  async function ir(id, ok) {
    const meu = ++navegando;
    if (!RENDER[id]) id = "inicio";
    document.body.classList.toggle("cc-sub", id !== "inicio");
    desenharMenu(id);
    document.title = (TELAS.find(t => t[0] === id) || [, "Minha conta"])[1] + " | Tonico Pipoqueiro";
    tela.replaceChildren(carregando());
    try {
      const partes = await RENDER[id]();
      if (meu !== navegando) return;
      tela.replaceChildren(...(ok ? [h("div", { class: "cc-ok", role: "status", text: ok })] : []), ...[].concat(partes).filter(Boolean));
    } catch (x) {
      if (meu !== navegando) return;
      tela.replaceChildren(cabecalho(id, (TELAS.find(t => t[0] === id) || [, ""])[1]), erroBox(x.message, () => ir(id)));
    }
    const t = tela.querySelector("h1"); if (t && location.hash && !location.hash.includes("/")) t.focus({ preventScroll: false });
  }
  const rota = async () => {
    const [id, alvo] = (location.hash || "#inicio").slice(1).split("/");
    await ir(id);
    if (alvo === "resgatar") { const r = document.getElementById("cc-resgate"); if (r) { r.scrollIntoView({ block: "start" }); const s = r.querySelector("select"); if (s && !s.disabled) s.focus({ preventScroll: true }); } }
  };

  async function iniciar() {
    if (!window.supabase || !cfg.url || !cfg.publicKey) { tela.replaceChildren(erroBox("Serviço indisponível no momento. Tente de novo mais tarde.")); return; }
    client = window.supabase.createClient(cfg.url, cfg.publicKey);
    const { data, error } = await client.auth.getUser();
    if (error || !data || !data.user) { irLogin(); return; }
    try { perfil = await rpc("cliente_perfil"); }
    catch (x) { tela.replaceChildren(erroBox(x.message, () => location.reload())); return; }
    client.auth.onAuthStateChange(ev => { if (ev === "SIGNED_OUT") irLogin(); });
    window.addEventListener("pageshow", async e => { if (e.persisted) { const r = await client.auth.getUser(); if (!r.data || !r.data.user) irLogin(); } });
    window.addEventListener("hashchange", rota);
    rota();
    if ((perfil.programas || {}).indique) montarSino();
  }
  iniciar();
})();
