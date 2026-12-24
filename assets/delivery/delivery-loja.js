// Loja Delivery Tonico Pipoqueiro 2026.
// O cardápio, os combos e os preços vêm do Supabase (delivery_catalog).
// Os valores mostrados aqui são só para o cliente acompanhar: quem cobra é o
// servidor (place_order_v2), que recalcula tudo a partir do cadastro.
"use strict";
(() => {
  const corpo = document.body;
  if (!corpo.classList.contains("dl")) return;

  const TESTE = corpo.dataset.modo !== "producao";
  const CHAVE = "tonico-delivery-v2";
  const CHAVE_ANTIGA = "tonico-delivery-cart";
  const CHAVE_CLIENTE = "tonico-customer";
  const QUEIJO = "adicional-queijo";
  const FOTO_QUEIJO = "/assets/delivery/queijo-frito.webp"; // cubinhos de queijo frito da arte aprovada
  // Lido já no início: o endereco.js limpa o "#" da barra de endereço logo depois
  const ABRIR_CARRINHO = location.hash === "#carrinho";

  const $ = (seletor, base = document) => base.querySelector(seletor);
  const $$ = (seletor, base = document) => [...base.querySelectorAll(seletor)];
  const centavos = valor => Math.round(Number(valor || 0) * 100);
  const brl = cents => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const normalizar = texto => String(texto || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

  // Cria elementos sem usar HTML com texto vindo do banco
  function el(tag, attrs = {}, ...filhos) {
    const no = document.createElement(tag);
    for (const [chave, valor] of Object.entries(attrs)) {
      if (valor == null || valor === false) continue;
      if (chave === "class") no.className = valor;
      else if (chave === "text") no.textContent = valor;
      else if (chave === "html") no.innerHTML = valor; // só para ícones fixos deste arquivo
      else if (chave.startsWith("on")) no.addEventListener(chave.slice(2), valor);
      else if (chave === "dataset") Object.assign(no.dataset, valor);
      else no.setAttribute(chave, valor === true ? "" : valor);
    }
    for (const filho of filhos.flat()) if (filho != null && filho !== false) no.append(filho);
    return no;
  }

  const ICONES = {
    fogo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#e8471b" d="M16.6 2.5c.9 4-1.2 6.4-3.3 8.7-2 2.2-4.1 4.5-4.1 8.3 0 4.6 3.4 8.5 8 8.5 4.4 0 7.8-3.4 7.8-8 0-3.4-1.7-5.9-3.4-7.6.1 1.8-.6 3.5-2 4.4.6-4.6-.6-10.3-3-14.3z"/><path fill="#ffb020" d="M16.3 15.7c-.3 2.6-3.3 3.6-3.3 6.9 0 2.3 1.6 4 3.6 4s3.6-1.6 3.6-3.8c0-2.4-1.9-3.7-3.9-7.1z"/></svg>',
    pipoca: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="10" cy="9" r="4" fill="#fff1cf" stroke="#d3150f"/><circle cx="16" cy="7" r="4.4" fill="#fff1cf" stroke="#d3150f"/><circle cx="22" cy="9" r="4" fill="#fff1cf" stroke="#d3150f"/><path d="M6 12h20l-2.6 17H8.6z" fill="#fff"/><path d="M6 12h20l-2.6 17H8.6z M11 12l1 17 M16 12v17 M21 12l-1 17" fill="none" stroke="#d3150f" stroke-width="2.2" stroke-linejoin="round"/></svg>',
    presente: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="4" y="12" width="24" height="7" rx="1.5" fill="#e8471b"/><rect x="6" y="18" width="20" height="10" rx="1.5" fill="#d3150f"/><rect x="14" y="12" width="4" height="16" fill="#ffc928"/><path d="M16 12c-2-4-7-6-8-3s5 3 8 3zm0 0c2-4 7-6 8-3s-5 3-8 3z" fill="#ffc928"/></svg>',
    copo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 9h16l-2 19H10z" fill="#fff" stroke="#d3150f" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 15h14l-1.4 13H10.4z" fill="#d3150f"/><path d="M7 9h18" stroke="#d3150f" stroke-width="2.6" stroke-linecap="round"/><path d="M17 9l3-6h4" fill="none" stroke="#d3150f" stroke-width="2" stroke-linecap="round"/></svg>',
    mais: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#e8471b"/><path d="M16 9v14M9 16h14" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>',
    algodao: '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="12" cy="11" r="6" fill="#f9a8c9"/><circle cx="19" cy="9" r="6" fill="#fbc3da"/><circle cx="17" cy="15" r="6" fill="#f48fb9"/><path d="M15 19l-1 11" stroke="#c8941e" stroke-width="2.4" stroke-linecap="round"/></svg>',
  };
  const MAIS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>';

  // ---------- Estado ----------
  let C = null;
  const P = {};
  const GRUPOS = {};
  const OPCOES = {};
  const FIXOS = {};
  const CATEGORIAS = {};
  const SABORES = {};
  let carrinho = lerCarrinho();
  let pedidoEmAndamento = null;

  function lerCarrinho() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE));
      return Array.isArray(salvo) ? salvo.filter(l => l && typeof l.product_id === "string" && Number.isInteger(l.quantity) && l.quantity > 0) : [];
    } catch { return []; }
  }
  function salvarCarrinho() {
    try { carrinho.length ? localStorage.setItem(CHAVE, JSON.stringify(carrinho)) : localStorage.removeItem(CHAVE); } catch {}
    atualizarBarra();
  }
  function itensAntigos() {
    try {
      const antigo = JSON.parse(localStorage.getItem(CHAVE_ANTIGA));
      return Array.isArray(antigo) ? antigo.filter(l => l && typeof l.name === "string") : [];
    } catch { return []; }
  }
  window.addEventListener("storage", evento => {
    if (evento.key !== CHAVE) return;
    carrinho = lerCarrinho();
    atualizarBarra();
    if ($(".dl-carrinho").open) renderCarrinho();
  });

  function indexar(catalogo) {
    C = catalogo;
    for (const objeto of [P, GRUPOS, OPCOES, FIXOS, CATEGORIAS, SABORES]) for (const chave of Object.keys(objeto)) delete objeto[chave];
    for (const f of C.flavors || []) SABORES[f.id] = f;
    for (const c of C.categories) CATEGORIAS[c.id] = c;
    for (const p of C.products) P[p.id] = p;
    for (const g of C.groups) (GRUPOS[g.combo_id] ||= []).push(g);
    for (const o of C.options) (OPCOES[o.group_id] ||= []).push(o);
    for (const f of C.combo_items) (FIXOS[f.combo_id] ||= []).push(f);
  }

  // ---------- Preços (só exibição; o servidor confere) ----------
  // Queijo que já vem na pipoca c/ queijo (pode ser diferente da porção do adicional)
  const queijoIncluso = p => (p.id.startsWith("pipoca-com-queijo") || String(p.cheese_target || "").startsWith("pipoca-com-queijo")) ? Number(C.settings.cheese_included_grams ?? C.settings.cheese_grams) : 0;

  function calcular(linha) {
    const p = P[linha.product_id];
    const r = { valido: true, motivo: "", unit: 0, avulso: 0, economia: 0, acrescimo: 0, queijo: 0, escolhas: [], pendentes: [] };
    if (!p) return { ...r, valido: false, motivo: "Saiu do cardápio" };
    if (!p.available) { r.valido = false; r.motivo = "Indisponível no momento"; }
    r.unit = centavos(p.price);
    if (p.kind === "combo") {
      for (const f of FIXOS[p.id] || []) {
        const comp = P[f.product_id];
        if (!comp || !comp.available) { r.valido = false; r.motivo = "Indisponível no momento"; continue; }
        r.avulso += centavos(comp.price) * f.quantity;
      }
      for (const g of GRUPOS[p.id] || []) {
        const escolhido = linha.choices?.[g.id];
        const opcao = (OPCOES[g.id] || []).find(o => o.product_id === escolhido);
        const comp = P[escolhido];
        if (!escolhido) { r.pendentes.push(g); r.valido = false; r.motivo ||= g.title; continue; }
        if (!opcao || !comp || !comp.available) { r.valido = false; r.motivo = "Opção indisponível: escolha outra"; r.pendentes.push(g); continue; }
        r.unit += centavos(opcao.surcharge);
        r.acrescimo += centavos(opcao.surcharge);
        r.avulso += centavos(comp.price);
        r.escolhas.push({ grupo: g, produto: comp, acrescimo: centavos(opcao.surcharge) });
      }
      r.economia = r.pendentes.length ? 0 : Math.max(r.avulso - r.unit, 0);
    }
    // Pipocas Premium: sabor e "com/sem queijo" são obrigatórios e não mudam o preço
    if (p.flavor_ok && !SABORES[linha.flavor]) { r.pendentes.push({ id: "sabor", title: "Escolha o sabor" }); r.valido = false; r.motivo ||= "Escolha o sabor"; }
    if (p.cheese_free_grams != null && typeof linha.with_cheese !== "boolean") { r.pendentes.push({ id: "queijo", title: "Escolha com ou sem queijo" }); r.valido = false; r.motivo ||= "Escolha com ou sem queijo"; }
    const n = Number(linha.cheese || 0);
    if (n > 0) {
      const q = P[QUEIJO];
      if (!p.cheese_ok) { r.valido = false; r.motivo = "Não aceita queijo adicional"; }
      else if (!q || !q.available) { r.valido = false; r.motivo = "Adicional de queijo indisponível"; }
      else { r.queijo = centavos(q.price) * n; r.unit += r.queijo; }
    }
    if (linha.quantity > (p.max_qty || 20)) { r.valido = false; r.motivo = "Quantidade acima do disponível"; }
    r.total = r.unit * linha.quantity;
    return r;
  }
  function escolhasPipoca(linha) {
    const p = P[linha.product_id];
    const partes = [];
    if (p?.flavor_ok && SABORES[linha.flavor]) partes.push(SABORES[linha.flavor].name);
    if (p && p.cheese_free_grams != null && typeof linha.with_cheese === "boolean") partes.push(linha.with_cheese ? "Com queijo frito — " + p.cheese_free_grams + " g (incluso)" : "Sem queijo");
    return partes;
  }
  function totais() {
    let subtotal = 0, economia = 0, invalidos = 0, itens = 0;
    for (const linha of carrinho) {
      const r = calcular(linha);
      if (!r.valido) { invalidos++; continue; }
      subtotal += r.total;
      economia += r.economia * linha.quantity;
      itens += linha.quantity;
    }
    return { subtotal, economia, invalidos, itens };
  }

  // ---------- Medição (só na loja publicada e com consentimento) ----------
  function medir(evento, linhas, extra = {}) {
    if (TESTE || typeof window.tonicoMedir !== "function") return;
    const items = linhas.map(l => {
      const p = P[l.product_id];
      const r = calcular(l);
      return {
        item_id: l.product_id, item_name: p ? p.display : l.product_id, item_brand: "Tonico Pipoqueiro",
        item_category: p ? CATEGORIAS[p.category_id]?.name : undefined,
        item_variant: [...r.escolhas.map(e => e.produto.display), ...escolhasPipoca(l)].join(" + ") || undefined,
        price: r.unit / 100, quantity: l.quantity,
      };
    });
    const value = items.reduce((t, i) => t + i.price * i.quantity, 0);
    window.tonicoMedir(evento, { currency: "BRL", value: Math.round(value * 100) / 100, items, ...extra });
  }

  // ---------- Fotos ----------
  function foto(p, extra = "") {
    if (!p) return el("span", { class: "dl-foto dl-foto-pendente" + extra }, el("span", { text: "Foto em breve" }));
    const tipo = p.category_id === "bebidas" ? " dl-foto-bebida" : p.flavor_ok ? " dl-foto-tamanho" : p.id.startsWith("pipoca-") ? " dl-foto-pipoca" : " dl-foto-cena";
    if (p.image) {
      return el("span", { class: "dl-foto" + tipo + extra }, el("img", { src: p.image, alt: p.display, loading: "lazy", decoding: "async" }));
    }
    if (p.kind === "combo") {
      // Combo sem foto própria: mostra juntas as fotos reais dos itens que ele leva
      const partes = [...(FIXOS[p.id] || []).map(f => P[f.product_id]), ...(GRUPOS[p.id] || []).map(g => P[(OPCOES[g.id] || [])[0]?.product_id])]
        .filter((x, i, lista) => x && x.image && lista.findIndex(y => y && y.id === x.id) === i).slice(0, 3);
      if (partes.length) {
        return el("span", { class: "dl-foto dl-foto-combo" + extra, role: "img", "aria-label": p.display + ": fotos dos itens do combo" },
          el("span", { class: "dl-combo-fotos" }, partes.map(x => el("img", { src: x.image, alt: "", loading: "lazy", class: x.category_id === "bebidas" ? "dl-combo-bebida" : "" }))));
      }
    }
    return el("span", { class: "dl-foto dl-foto-pendente" + tipo + extra, role: "img", "aria-label": p.display + ": foto em breve" }, el("span", { text: "Foto em breve" }));
  }

  // ---------- Topo ----------
  const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  function horarioTexto() {
    const s = C.settings;
    const agora = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
    const hoje = s.hours?.[String(agora.getDay())];
    if (s.open) {
      return { status: "Aberto agora", detalhe: hoje ? "Hoje das " + hoje[0] + " às " + hoje[1] : "" };
    }
    if (s.status_mode === "fechado") return { status: "Fechado no momento", detalhe: "Volte mais tarde." };
    const hm = agora.toTimeString().slice(0, 5);
    for (let i = 0; i < 8; i++) {
      const dia = (agora.getDay() + i) % 7;
      const h = s.hours?.[String(dia)];
      if (!h) continue;
      if (i === 0 && hm >= h[0]) continue;
      return { status: "Fechado agora", detalhe: "Abrimos " + (i === 0 ? "hoje" : i === 1 ? "amanhã" : DIAS[dia]) + ", às " + h[0] + "." };
    }
    return { status: "Fechado agora", detalhe: "" };
  }
  function montarTopo() {
    const { status, detalhe } = horarioTexto();
    const li = $(".dl-status");
    li.dataset.status = C.settings.open ? "aberto" : "fechado";
    $(".dl-status-texto").textContent = status;
    $(".dl-minimo").textContent = brl(centavos(C.settings.min_order));
    const dias = Object.entries(C.settings.hours || {}).filter(([, h]) => h).map(([d]) => Number(d));
    const resumo = resumoDias(dias, C.settings.hours);
    $(".dl-horario").textContent = [detalhe, resumo].filter(Boolean).join(" · ");
  }
  function resumoDias(dias, horas) {
    if (!dias.length) return "";
    const iguais = dias.every(d => horas[d][0] === horas[dias[0]][0] && horas[d][1] === horas[dias[0]][1]);
    const fechados = [0, 1, 2, 3, 4, 5, 6].filter(d => !dias.includes(d)).map(d => DIAS[d]);
    if (iguais && fechados.length === 1) {
      return "Pedidos de " + DIAS[(DIAS.indexOf(fechados[0]) + 1) % 7] + " a " + DIAS[(DIAS.indexOf(fechados[0]) + 6) % 7] + ", das " + horas[dias[0]][0] + " às " + horas[dias[0]][1] + " (" + fechados[0] + " fechado)";
    }
    return "";
  }

  // ---------- Seções ----------
  function textoBusca(p) {
    const extras = [];
    if (p.kind === "combo") for (const g of GRUPOS[p.id] || []) for (const o of OPCOES[g.id] || []) extras.push(P[o.product_id]?.display);
    return normalizar([p.display, p.description, p.search, CATEGORIAS[p.category_id]?.name, ...extras].join(" "));
  }
  function precoLinha(p, classe) {
    return el("p", { class: classe }, p.price_prefix ? el("small", { text: p.price_prefix }) : null, brl(centavos(p.price)));
  }
  function itemLista(p) {
    const indisponivel = !p.available;
    const abrir = () => { if (!indisponivel) abrirProduto(p.id); };
    return el("li", { class: "dl-item", dataset: { id: p.id, busca: textoBusca(p) }, "aria-disabled": indisponivel ? "true" : null, onclick: abrir },
      el("div", { class: "dl-item-texto" },
        el("h3", { class: "dl-item-nome", text: p.display }),
        p.description ? el("p", { class: "dl-item-desc", text: p.description }) : null,
        precoLinha(p, "dl-item-preco"),
        indisponivel ? el("span", { class: "dl-esgotado", text: "Indisponível" }) : null),
      foto(p),
      el("button", { type: "button", class: "dl-mais", "aria-label": "Adicionar " + p.display, disabled: indisponivel, html: MAIS,
        onclick: evento => { evento.stopPropagation(); abrir(); } }));
  }
  function itemCompacto(p) {
    const indisponivel = !p.available;
    const abrir = () => { if (!indisponivel) abrirProduto(p.id); };
    return el("li", { class: "dl-item", dataset: { id: p.id, busca: textoBusca(p) }, "aria-disabled": indisponivel ? "true" : null, onclick: abrir },
      foto(p),
      el("div", { class: "dl-item-texto" },
        el("h3", { class: "dl-item-nome", text: p.display }),
        p.description ? el("p", { class: "dl-item-desc", text: p.description }) : null,
        indisponivel ? el("span", { class: "dl-esgotado", text: "Indisponível" }) : null),
      precoLinha(p, "dl-item-preco"),
      el("button", { type: "button", class: "dl-mais", "aria-label": "Adicionar " + p.display, disabled: indisponivel, html: MAIS,
        onclick: evento => { evento.stopPropagation(); abrir(); } }));
  }
  function secao(id, titulo, icone, conteudo) {
    return el("section", { class: "dl-secao dl-cartao", id: "dl-sec-" + id, "aria-labelledby": "dl-tit-" + id, dataset: { aba: id } },
      el("h2", { class: "dl-secao-titulo", id: "dl-tit-" + id, html: ICONES[icone] || ICONES.pipoca }, ),
      conteudo);
  }
  function montarSecoes() {
    const area = $(".dl-secoes");
    area.replaceChildren();
    // Destaques: com sabor/queijo já escolhidos (C.featured) ou, no modo "Mais pedidos", só o produto
    const vitrine = (C.featured && C.featured.length ? C.featured : C.highlights.map(id => ({ product_id: id })))
      .map(f => ({ f, p: P[f.product_id] })).filter(x => x.p);
    if (vitrine.length) {
      const s = secao("destaques", "", "fogo", el("div", { class: "dl-destaques" }, vitrine.map(({ f, p }) => {
        const nome = f.title || p.display;
        // a foto do destaque é a que o site já usava (sem o formato das fotos de tamanho)
        const imagem = f.image ? { ...p, image: f.image, display: nome, flavor_ok: false } : p;
        const escolha = f.flavor || typeof f.with_cheese === "boolean" ? { flavor: f.flavor || undefined, with_cheese: typeof f.with_cheese === "boolean" ? f.with_cheese : undefined } : null;
        return el("button", { type: "button", class: "dl-destaque", dataset: { id: p.id, destaque: f.id || p.id, busca: textoBusca(p) + " " + normalizar(nome) }, disabled: !p.available,
          "aria-label": nome + ", " + (p.price_prefix ? p.price_prefix + " " : "") + brl(centavos(p.price)), onclick: () => abrirProduto(p.id, null, escolha) },
          foto(imagem),
          el("span", { class: "dl-destaque-texto" },
            el("span", { class: "dl-destaque-nome", text: nome }),
            el("span", { class: "dl-destaque-preco" }, p.price_prefix ? el("small", { text: p.price_prefix }) : null, brl(centavos(p.price)))));
      })));
      $("h2", s).append(C.settings.highlight_title);
      area.append(s);
    }
    for (const c of C.categories) {
      const produtos = C.products.filter(p => p.category_id === c.id);
      if (!produtos.length) continue;
      const compacta = c.id === "bebidas" || c.id === "adicionais";
      const lista = el("ul", { class: "dl-lista" + (compacta ? " dl-lista-compacta" : "") }, produtos.map(compacta ? itemCompacto : itemLista));
      const s = secao(c.id, c.name, c.icon === "presente" ? "presente" : c.icon === "copo" ? "copo" : c.icon === "mais" ? "mais" : c.icon === "algodao" ? "algodao" : "pipoca", lista);
      $("h2", s).append(c.name);
      if (c.description) $("h2", s).after(el("p", { class: "dl-secao-nota", text: c.description }));
      area.append(s);
    }
  }

  // ---------- Abas ----------
  function montarAbas() {
    const itens = [];
    if ($("#dl-sec-destaques")) itens.push(["destaques", "Mais para você"]);
    for (const c of C.categories) if ($("#dl-sec-" + c.id)) itens.push([c.id, c.name]);
    const irPara = id => {
      marcarAba(id);
      montarAbas.pausa = Date.now() + 900;
      $("#dl-sec-" + id).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    };
    const nav = $(".dl-categorias .dl-abas");
    nav.replaceChildren(...itens.map(([id, nome], i) => el("button", { type: "button", class: "dl-aba", dataset: { alvo: id },
      "aria-current": i === 0 ? "true" : null, text: nome, onclick: () => irPara(id) })));
    // Janela "Categorias" (botão ☰), no modelo das lojas de delivery
    const janela = $(".dl-cat-janela");
    $(".dl-cat-lista").replaceChildren(...itens.map(([id, nome]) => el("li", {},
      el("button", { type: "button", class: "dl-cat-item", dataset: { alvo: id }, text: nome,
        onclick: () => { janela.close(); irPara(id); } }))));
    $(".dl-menu-cat").onclick = () => {
      const atual = $(".dl-categorias .dl-aba[aria-current]")?.dataset.alvo;
      for (const b of $$(".dl-cat-item")) b.toggleAttribute("aria-current", b.dataset.alvo === atual);
      janela.showModal();
    };
    $(".dl-cat-fechar").onclick = () => janela.close();
    janela.onclick = e => { if (e.target === janela) janela.close(); };
    const fade = () => { nav.classList.toggle("dl-rola", nav.scrollWidth > nav.clientWidth + 2); nav.classList.toggle("dl-fim", nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 4); };
    nav.onscroll = fade;
    addEventListener("resize", fade);
    requestAnimationFrame(fade);
    // Aba ativa = última seção cujo topo já passou da linha logo abaixo das abas
    if (!montarAbas.ouvindo) {
      montarAbas.ouvindo = true;
      let pedido = 0;
      addEventListener("scroll", () => {
        if (pedido || Date.now() < montarAbas.pausa) return;
        pedido = requestAnimationFrame(() => {
          pedido = 0;
          const secoes = $$(".dl-secao:not([hidden])");
          let atual = secoes[0];
          const linha = $(".dl-categorias").getBoundingClientRect().bottom + 40;
          for (const s of secoes) if (s.getBoundingClientRect().top <= linha) atual = s;
          if (atual) marcarAba(atual.dataset.aba, false);
        });
      }, { passive: true });
    }
  }
  function marcarAba(id, rolar = true) {
    for (const nav of $$(".dl-abas")) {
      for (const b of $$(".dl-aba", nav)) {
        const ativo = b.dataset.alvo === id;
        b.toggleAttribute("aria-current", ativo);
        // Centraliza a aba só na horizontal, sem mexer na rolagem da página
        if (ativo) { b.setAttribute("aria-current", "true"); if (nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: b.offsetLeft - (nav.clientWidth - b.offsetWidth) / 2 }); }
      }
    }
  }

  // ---------- Pesquisa e compartilhar ----------
  function montarPesquisa() {
    const botao = $('[data-acao="pesquisar"]');
    const caixa = $(".dl-pesquisa");
    const campo = $("#dl-busca");
    botao.onclick = () => {
      caixa.hidden = !caixa.hidden;
      botao.setAttribute("aria-expanded", String(!caixa.hidden));
      if (!caixa.hidden) campo.focus(); else { campo.value = ""; filtrar(""); }
    };
    campo.addEventListener("input", () => filtrar(campo.value));
    campo.addEventListener("keydown", e => { if (e.key === "Escape") botao.click(); });
  }
  function filtrar(texto) {
    const termos = normalizar(texto).split(/\s+/).filter(Boolean);
    let algum = false;
    for (const s of $$(".dl-secao")) {
      let visiveis = 0;
      for (const item of $$("[data-busca]", s)) {
        const mostra = !termos.length || termos.every(t => item.dataset.busca.includes(t));
        item.hidden = !mostra;
        if (mostra) visiveis++;
      }
      s.hidden = !visiveis;
      if (visiveis) algum = true;
    }
    $(".dl-sem-resultado").hidden = algum;
  }
  function montarCompartilhar() {
    $('[data-acao="compartilhar"]').onclick = async () => {
      const url = tonicoSiteUrl("/delivery");
      const dados = { title: "Tonico Pipoqueiro Delivery", text: "Pipoca fresquinha do Tonico Pipoqueiro, pipoca premium desde 1977.", url };
      try {
        if (navigator.share) { await navigator.share(dados); return; }
      } catch (erro) { if (erro.name === "AbortError") return; }
      await copyText(url);
      aviso("Link da loja copiado");
    };
  }
  let tempoAviso;
  function aviso(texto) {
    const t = $(".dl-toast");
    t.textContent = texto;
    t.hidden = false;
    clearTimeout(tempoAviso);
    tempoAviso = setTimeout(() => { t.hidden = true; }, 2200);
  }

  // ---------- Janela do produto ----------
  const dialogoProduto = $(".dl-produto");
  const formProduto = $(".dl-produto-form");

  function stepper(valor, min, max, rotulo, aoMudar) {
    const saida = el("output", { "aria-live": "polite", text: String(valor) });
    const menos = el("button", { type: "button", "aria-label": "Diminuir " + rotulo, text: "−" });
    const mais = el("button", { type: "button", "aria-label": "Aumentar " + rotulo, text: "+" });
    const atualizar = () => { saida.textContent = String(valor); menos.disabled = valor <= min; mais.disabled = valor >= max; };
    menos.onclick = () => { if (valor > min) { valor--; atualizar(); aoMudar(valor); } };
    mais.onclick = () => { if (valor < max) { valor++; atualizar(); aoMudar(valor); } };
    atualizar();
    return el("div", { class: "dl-qtd", role: "group", "aria-label": rotulo }, menos, saida, mais);
  }

  function abrirProduto(id, linhaExistente = null, escolhaInicial = null) {
    const p = P[id];
    if (!p || !p.available) return;
    const estado = linhaExistente
      ? { ...linhaExistente, choices: { ...(linhaExistente.choices || {}) } }
      : { uid: null, product_id: id, quantity: 1, choices: {}, cheese: 0, note: "" };
    // Pipocas Premium: o cliente escolhe sabor e queijo (nada vem marcado);
    // só um destaque com foto de um sabor/queijo já abre com essa escolha
    const sabores = p.flavor_ok ? (C.flavors || []) : [];
    if (!linhaExistente && sabores.length && SABORES[escolhaInicial?.flavor]) estado.flavor = escolhaInicial.flavor;
    if (!linhaExistente && p.cheese_free_grams != null && typeof escolhaInicial?.with_cheese === "boolean") estado.with_cheese = escolhaInicial.with_cheese;
    // Grupo com uma única opção disponível (ex.: só a pipoca de caramelo): já vem escolhida
    for (const g of GRUPOS[id] || []) {
      const livres = (OPCOES[g.id] || []).filter(o => P[o.product_id] && P[o.product_id].available);
      if (!estado.choices[g.id] && livres.length === 1) estado.choices[g.id] = livres[0].product_id;
    }
    const grupos = GRUPOS[p.id] || [];
    const queijo = P[QUEIJO];
    const aceitaQueijo = p.cheese_ok && queijo && queijo.available;
    const maxQueijo = Math.min(Number(C.settings.cheese_max || 0), queijo?.max_qty || 0);
    const gramas = Number(C.settings.cheese_grams || 60);

    const resumo = el("div", { class: "dl-resumo", "aria-live": "polite" });
    const botao = el("button", { type: "submit", class: "dl-botao" }, el("span", { text: linhaExistente ? "Salvar alterações" : "Adicionar" }), el("span", { class: "dl-botao-total" }));
    const erro = el("p", { class: "dl-aviso-campo", role: "alert" });
    const infoQueijo = el("p", { class: "dl-queijo-info" });

    function atualizar() {
      const r = calcular(estado);
      $(".dl-botao-total", botao).textContent = brl(r.unit * estado.quantity);
      // Selo "Obrigatório" vira "✓" quando o grupo foi escolhido
      for (const g of [...grupos, ...(sabores.length ? [{ id: "sabor" }] : []), ...(p.cheese_free_grams != null ? [{ id: "queijo" }] : [])]) {
        const selo = $(`[data-selo="${g.id}"]`, formProduto);
        const ok = g.id === "sabor" ? Boolean(SABORES[estado.flavor]) : g.id === "queijo" ? typeof estado.with_cheese === "boolean" : Boolean(estado.choices[g.id]);
        // Antes da escolha não aparece nada; depois do clique aparece "Concluído"
        selo.textContent = "✓ Concluído";
        selo.classList.add("dl-ok");
        selo.hidden = !ok;
      }
      if (aceitaQueijo) {
        const inclusos = queijoIncluso(p);
        const total = inclusos + estado.cheese * gramas;
        infoQueijo.textContent = estado.cheese
          ? "Quantidade total de queijo" + (p.kind === "combo" ? " na pipoca salgada" : "") + ": " + total + " g" + (inclusos ? " (" + inclusos + " g já inclusos + " + estado.cheese * gramas + " g adicionais)" : "") + "."
          : inclusos ? "Já acompanha " + inclusos + " g de queijo." : "Sem queijo adicional.";
      }
      resumo.replaceChildren();
      if (p.kind === "combo") {
        resumo.append(el("h3", { text: "Resumo do combo" }));
        if (r.pendentes.length) {
          resumo.append(el("p", { class: "dl-resumo-aviso", text: "Faça as escolhas obrigatórias para ver o valor de cada item e a economia do combo." }));
        } else {
          const linhas = [];
          for (const f of FIXOS[p.id] || []) { const c = P[f.product_id]; linhas.push([(f.quantity > 1 ? f.quantity + " × " : "") + c.display, brl(centavos(c.price) * f.quantity)]); }
          for (const e of r.escolhas) linhas.push([e.produto.display, brl(centavos(e.produto.price))]);
          const tabela = el("table", {}, el("tbody", {},
            linhas.map(([a, b]) => el("tr", {}, el("td", { text: a }), el("td", { text: b }))),
            el("tr", {}, el("td", { text: "Valor dos produtos separados" }), el("td", { text: brl(r.avulso) })),
            r.economia > 0 ? el("tr", { class: "dl-desconto" }, el("td", { text: "Desconto do combo" }), el("td", { text: "− " + brl(r.economia) })) : null,
            el("tr", { class: r.queijo ? "" : "dl-total" }, el("td", { text: "Total do combo" }), el("td", { text: brl(r.unit - r.queijo) })),
            r.queijo ? el("tr", {}, el("td", { text: "Adicional de queijo (" + estado.cheese * gramas + " g)" }), el("td", { text: "+ " + brl(r.queijo) })) : null,
            r.queijo ? el("tr", { class: "dl-total" }, el("td", { text: "Total do item" }), el("td", { text: brl(r.unit) })) : null,
            estado.quantity > 1 ? el("tr", { class: "dl-total" }, el("td", { text: estado.quantity + " combos" }), el("td", { text: brl(r.unit * estado.quantity) })) : null));
          resumo.append(tabela);
          if (r.acrescimo) resumo.append(el("p", { class: "dl-resumo-aviso", text: "O total do combo já inclui o acréscimo de " + brl(r.acrescimo) + " pela bebida escolhida." }));
          if (r.economia <= 0) resumo.append(el("p", { class: "dl-resumo-aviso", text: "Com estas escolhas, o combo custa o mesmo que os itens separados." }));
        }
      }
      resumo.hidden = p.kind !== "combo";
    }

    const gruposEl = grupos.map(g => {
      const opcoes = (OPCOES[g.id] || []).map(o => ({ o, comp: P[o.product_id] })).filter(x => x.comp);
      return el("fieldset", { class: "dl-grupo", dataset: { grupo: g.id } },
        el("legend", { class: "dl-sr", text: g.title }),
        el("div", { class: "dl-grupo-cabeca" },
          el("div", {}, el("strong", { text: g.title }), el("small", { text: "Escolha 1 opção" })),
          el("span", { class: "dl-obrigatorio", dataset: { selo: g.id }, text: "Obrigatório" })),
        opcoes.map(({ o, comp }) => {
          const indisponivel = !comp.available;
          const acrescimo = centavos(o.surcharge);
          const radio = el("input", { type: "radio", name: g.id, value: comp.id, disabled: indisponivel, checked: estado.choices[g.id] === comp.id,
            onchange: () => { estado.choices[g.id] = comp.id; erro.textContent = ""; atualizar(); } });
          if (indisponivel && estado.choices[g.id] === comp.id) delete estado.choices[g.id];
          return el("label", { class: "dl-opcao", "aria-disabled": indisponivel ? "true" : null },
            foto(comp),
            el("span", {}, el("span", { class: "dl-opcao-nome", text: comp.display }),
              el("span", { class: "dl-opcao-avulso", text: "Preço avulso " + brl(centavos(comp.price)) })),
            el("span", { class: "dl-opcao-valor" + (acrescimo ? " dl-acrescimo" : ""), text: indisponivel ? "Indisponível" : acrescimo ? "+ " + brl(acrescimo) : "Incluso" }),
            radio);
        }));
    });

    // Sabor e queijo frito incluso (Pipocas Premium): mesmo preço em todas as escolhas
    const grupoEscolha = (id, titulo, opcoes) => el("fieldset", { class: "dl-grupo", dataset: { grupo: id } },
      el("legend", { class: "dl-sr", text: titulo }),
      el("div", { class: "dl-grupo-cabeca" },
        el("div", {}, el("strong", { text: titulo }), el("small", { text: "Escolha 1 opção · mesmo preço" })),
        el("span", { class: "dl-obrigatorio", dataset: { selo: id }, text: "Obrigatório" })),
      opcoes);
    const opcaoSimples = (nome, valor, marcado, rotulo, texto, aoEscolher, imagem) => el("label", { class: "dl-opcao" + (imagem === undefined ? " dl-opcao-sem-foto" : "") },
      imagem ? el("span", { class: "dl-foto dl-foto-cena" }, el("img", { src: imagem, alt: "", loading: "lazy" })) : imagem === null ? el("span", { class: "dl-foto-vazia", "aria-hidden": "true" }) : null,
      el("span", {}, el("span", { class: "dl-opcao-nome", text: rotulo }), texto ? el("span", { class: "dl-opcao-avulso", text: texto }) : null),
      el("span", { class: "dl-opcao-valor", text: "Incluso" }),
      el("input", { type: "radio", name: nome, value: valor, checked: marcado, onchange: () => { aoEscolher(); erro.textContent = ""; atualizar(); } }));
    const saborEl = sabores.length ? grupoEscolha("sabor", "Escolha o sabor", sabores.map(f =>
      opcaoSimples("sabor", f.id, estado.flavor === f.id, f.name, "", () => { estado.flavor = f.id; }))) : null;
    const queijoInclusoEl = p.cheese_free_grams != null ? grupoEscolha("queijo", "Deseja queijo frito?", [
      opcaoSimples("queijo", "nao", estado.with_cheese === false, "Sem queijo", "", () => { estado.with_cheese = false; }, null),
      opcaoSimples("queijo", "sim", estado.with_cheese === true, "Com queijo frito — " + p.cheese_free_grams + " g",
        "Cubinhos de queijo frito, dourados e crocantes.", () => { estado.with_cheese = true; }, FOTO_QUEIJO)]) : null;

    const queijoEl = aceitaQueijo ? el("fieldset", { class: "dl-grupo" },
      el("legend", { class: "dl-sr", text: "Adicional de queijo" }),
      el("div", { class: "dl-grupo-cabeca" },
        el("div", {}, el("strong", { text: "Adicional de queijo" }),
          el("small", { text: brl(centavos(queijo.price)) + " a cada porção de " + gramas + " g" + (p.kind === "combo" ? ", na pipoca salgada" : "") })),
        el("span", { class: "dl-obrigatorio dl-ok", text: "Opcional" })),
      el("div", { class: "dl-queijo" }, el("span", { text: "Porções adicionais" }),
        stepper(estado.cheese, 0, maxQueijo, "porções de queijo", v => { estado.cheese = v; atualizar(); })),
      infoQueijo) : null;

    const obs = el("textarea", { id: "dl-obs", maxlength: "140", placeholder: "Ex.: caprichar no sal, sem pressa…", text: estado.note || "",
      oninput: e => { estado.note = e.target.value; } });

    formProduto.replaceChildren(
      el("div", { class: "dl-folha-rolagem" },
        el("button", { type: "button", class: "dl-fechar", "aria-label": "Fechar", text: "×", onclick: () => dialogoProduto.close() }),
        foto(p),
        el("div", { class: "dl-produto-cabeca" },
          el("h2", { id: "dl-produto-nome", text: p.display }),
          p.description ? el("p", { class: "dl-item-desc", text: p.description }) : null,
          el("p", { class: "dl-item-preco" }, p.kind === "combo" ? el("small", { text: p.price_prefix ? "Valor do combo: a partir de" : "Valor do combo:" }) : p.price_prefix ? el("small", { text: p.price_prefix }) : null, brl(centavos(p.price))),
          sabores.length ? el("p", { class: "dl-produto-nota", text: "Mesmo preço em todos os sabores, com ou sem queijo." }) : null),
        gruposEl, saborEl, queijoInclusoEl, queijoEl,
        el("div", { class: "dl-obs" }, el("label", { for: "dl-obs", text: "Alguma observação?" }), obs),
        resumo),
      erro,
      el("div", { class: "dl-folha-rodape" },
        stepper(estado.quantity, 1, p.max_qty || 20, "quantidade", v => { estado.quantity = v; atualizar(); }),
        botao));

    formProduto.onsubmit = evento => {
      evento.preventDefault();
      const r = calcular(estado);
      if (r.pendentes.length) {
        const g = r.pendentes[0];
        erro.textContent = "Falta escolher: " + g.title.replace(/^Escolha /, "").replace(/^s/, "S") + ".";
        $(`[data-grupo="${g.id}"]`, formProduto).scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (!r.valido) { erro.textContent = r.motivo; return; }
      const linha = { uid: estado.uid || cryptoId(), product_id: p.id, quantity: estado.quantity, choices: { ...estado.choices }, cheese: estado.cheese || 0, note: (estado.note || "").trim().slice(0, 140) };
      if (p.flavor_ok) linha.flavor = estado.flavor;
      if (p.cheese_free_grams != null) linha.with_cheese = estado.with_cheese;
      if (linhaExistente) {
        const i = carrinho.findIndex(l => l.uid === linhaExistente.uid);
        if (i >= 0) carrinho[i] = linha; else carrinho.push(linha);
      } else {
        const igual = carrinho.find(l => chaveLinha(l) === chaveLinha(linha));
        if (igual) igual.quantity = Math.min(igual.quantity + linha.quantity, p.max_qty || 20); else carrinho.push(linha);
        medir("add_to_cart", [linha]);
      }
      salvarCarrinho();
      dialogoProduto.close();
      if (linhaExistente) abrirCarrinho(); else aviso(p.display + " no carrinho");
    };
    atualizar();
    medir("view_item", [estado]);
    if (!dialogoProduto.open) dialogoProduto.showModal();
    $(".dl-folha-rolagem", formProduto).scrollTop = 0;
  }
  // Só junta linhas com a mesma personalização (tamanho, sabor, queijo, adicionais e observação)
  const chaveLinha = l => [l.product_id, JSON.stringify(Object.entries(l.choices || {}).sort()), l.flavor || "", String(l.with_cheese ?? ""), l.cheese || 0, (l.note || "").trim()].join("|");
  const cryptoId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

  // ---------- Barra inferior ----------
  function atualizarBarra() {
    const barra = $(".dl-barra");
    if (!C) return;
    const t = totais();
    const qtd = carrinho.reduce((n, l) => n + l.quantity, 0);
    barra.hidden = !carrinho.length;
    corpo.classList.toggle("dl-com-barra", carrinho.length > 0);
    $(".dl-barra-qtd").textContent = plural(qtd, "item", "itens");
    $(".dl-barra-total").textContent = brl(t.subtotal);
  }

  // ---------- Carrinho e finalização ----------
  const dialogoCarrinho = $(".dl-carrinho");
  const conteudoCarrinho = $(".dl-carrinho-conteudo");
  let etapa = "itens";

  function abrirCarrinho() {
    etapa = "itens";
    renderCarrinho();
    if (!dialogoCarrinho.open) dialogoCarrinho.showModal();
    medir("view_cart", carrinho.filter(l => calcular(l).valido));
  }
  function cabecalhoCarrinho(titulo) {
    return [el("button", { type: "button", class: "dl-fechar", "aria-label": "Fechar", text: "×", onclick: () => dialogoCarrinho.close() }),
      el("h2", { id: "dl-carrinho-titulo", text: titulo })];
  }
  function renderCarrinho() {
    if (etapa === "dados") return renderDados();
    const antigos = itensAntigos();
    const t = totais();
    const minimo = centavos(C.settings.min_order);
    const lista = el("ul", { class: "dl-linhas" }, carrinho.map(linha => {
      const p = P[linha.product_id];
      const r = calcular(linha);
      const detalhes = [];
      if (p) for (const f of FIXOS[p.id] || []) if (P[f.product_id]) detalhes.push((f.quantity > 1 ? f.quantity + " × " : "") + P[f.product_id].display);
      for (const e of r.escolhas) detalhes.push(e.produto.display + (e.acrescimo ? " (+ " + brl(e.acrescimo) + ")" : ""));
      detalhes.push(...escolhasPipoca(linha));
      if (linha.cheese) detalhes.push(linha.cheese + " adicional de queijo (" + linha.cheese * Number(C.settings.cheese_grams) + " g): + " + brl(r.queijo));
      if (linha.note) detalhes.push("Obs.: " + linha.note);
      if (r.economia > 0) detalhes.push("Economia do combo: " + brl(r.economia * linha.quantity));
      const remover = () => { carrinho = carrinho.filter(l => l.uid !== linha.uid); salvarCarrinho(); medir("remove_from_cart", [linha]); renderCarrinho(); };
      return el("li", { class: "dl-linha" + (r.valido ? "" : " dl-linha-bloqueada") },
        el("span", { class: "dl-linha-nome", text: linha.quantity + " × " + (p ? p.display : "Item que saiu do cardápio") }),
        el("span", { class: "dl-linha-preco", text: r.valido ? brl(r.total) : "" }),
        el("ul", { class: "dl-linha-detalhes" }, detalhes.map(d => el("li", { text: d })), r.valido ? null : el("li", { class: "dl-nao-confere", text: r.motivo + ". Remova ou edite para continuar." })),
        el("div", { class: "dl-linha-acoes" },
          p && p.available ? stepper(linha.quantity, 1, p.max_qty || 20, "quantidade de " + p.display, v => { linha.quantity = v; salvarCarrinho(); renderCarrinho(); }) : null,
          p && p.available ? el("button", { type: "button", class: "dl-link", text: "Editar", onclick: () => { dialogoCarrinho.close(); abrirProduto(p.id, linha); } }) : null,
          el("button", { type: "button", class: "dl-link", text: "Remover", onclick: remover })));
    }));

    // Sugestões: nunca adicionam sozinhas, só abrem o produto
    const noCarrinho = new Set(carrinho.map(l => l.product_id));
    const sugestoes = [];
    if (P["algodao-doce"]?.available && !noCarrinho.has("algodao-doce")) sugestoes.push({ p: P["algodao-doce"], acao: () => abrirProduto("algodao-doce") });
    for (const b of C.products.filter(x => x.category_id === "bebidas" && x.available && x.size === "350 ml" && !noCarrinho.has(x.id)).slice(0, 3)) sugestoes.push({ p: b, acao: () => abrirProduto(b.id) });
    const compativel = carrinho.find(l => P[l.product_id]?.cheese_ok && !l.cheese && calcular(l).valido);
    if (compativel && P[QUEIJO]?.available) sugestoes.push({ p: P[QUEIJO], rotulo: "Queijo extra em " + P[compativel.product_id].display, acao: () => { dialogoCarrinho.close(); abrirProduto(compativel.product_id, compativel); } });
    // O queijo adicional (100 g) é um produto à parte: sugerido quando há Pipoca Premium no carrinho
    else if (P[QUEIJO]?.available && !noCarrinho.has(QUEIJO) && carrinho.some(l => P[l.product_id]?.flavor_ok)) sugestoes.push({ p: P[QUEIJO], acao: () => abrirProduto(QUEIJO) });

    const alertas = [];
    if (antigos.length) {
      alertas.push(el("div", { class: "dl-alerta", role: "alert" },
        el("p", { text: "Seu carrinho anterior tinha itens que saíram do cardápio: " + antigos.map(a => a.name).join(", ") + ". Remova-os para finalizar." }),
        el("button", { type: "button", class: "dl-link", text: "Remover itens antigos", onclick: () => { try { localStorage.removeItem(CHAVE_ANTIGA); } catch {} renderCarrinho(); } })));
    }
    if (carrinho.length && t.subtotal < minimo) alertas.push(el("p", { class: "dl-alerta", text: "Faltam " + brl(minimo - t.subtotal) + " para o pedido mínimo de " + brl(minimo) + "." }));
    if (!C.settings.open) alertas.push(el("p", { class: "dl-alerta", text: horarioTexto().status + ". " + horarioTexto().detalhe + (TESTE ? " (Na versão de teste dá para conferir o pedido mesmo assim.)" : "") }));
    if (t.invalidos) alertas.push(el("p", { class: "dl-alerta", text: "Há itens indisponíveis no carrinho. Remova ou edite para continuar." }));

    const bloqueado = !carrinho.length || t.invalidos > 0 || antigos.length > 0 || t.subtotal < minimo || (!C.settings.open && !TESTE);
    const totaisEl = carrinho.length ? el("div", { class: "dl-totais" },
      t.economia > 0 ? el("div", {}, el("span", { text: "Produtos (valor avulso)" }), el("span", { text: brl(t.subtotal + t.economia) })) : null,
      t.economia > 0 ? el("div", { class: "dl-desconto" }, el("span", { text: "Desconto dos combos" }), el("span", { text: "− " + brl(t.economia) })) : null,
      el("div", {}, el("span", { text: "Subtotal" }), el("span", { text: brl(t.subtotal) })),
      el("div", {}, el("span", {}, "Entrega ", el("small", { text: "(Uber, paga por você no app quando o pedido ficar pronto) ou retirada na loja" })), el("span", { text: "—" })),
      el("div", { class: "dl-total" }, el("span", { text: "Total dos produtos" }), el("span", { text: brl(t.subtotal) }))) : null;

    conteudoCarrinho.replaceChildren(
      ...cabecalhoCarrinho("Seu carrinho"),
      el("div", { class: "dl-folha-rolagem" },
        carrinho.length ? lista : el("p", { class: "dl-vazio", text: "Seu carrinho está vazio." }),
        alertas,
        sugestoes.length && carrinho.length ? el("div", { class: "dl-sugestoes" }, el("h3", { text: "Peça também" }),
          el("div", { class: "dl-sugestoes-lista" }, sugestoes.map(s => el("button", { type: "button", class: "dl-sugestao", onclick: s.acao },
            foto(s.p), el("span", { text: s.rotulo || s.p.display }), el("strong", { text: brl(centavos(s.p.price)) }))))) : null,
        totaisEl),
      el("div", { class: "dl-folha-rodape" },
        el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Continuar comprando", onclick: () => dialogoCarrinho.close() }),
        el("button", { type: "button", class: "dl-botao", disabled: bloqueado, onclick: () => { etapa = "dados"; renderCarrinho(); medir("begin_checkout", carrinho); } },
          el("span", { text: "Finalizar pedido" }), el("span", { text: brl(t.subtotal) }))));
  }

  let clienteAuth;
  async function consultarCliente() {
    try {
      const cfg = window.tonicoDeliveryConfig;
      if (!window.supabase || !cfg?.url || !cfg.publicKey) return null;
      clienteAuth ||= window.supabase.createClient(cfg.url, cfg.publicKey);
      const { data: sessao } = await clienteAuth.auth.getSession();
      if (!sessao?.session) return null;
      const { data, error } = await clienteAuth.auth.getUser();
      return error ? null : data?.user || null;
    } catch { return null; }
  }

  function renderDados() {
    const salvo = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_CLIENTE)) || {}; } catch { return {}; } })();
    const t = totais();
    const campo = (nome, rotulo, attrs = {}) => el("label", {}, rotulo, el("input", { name: nome, type: "text", value: salvo[nome] || "", ...attrs }));
    const radio = (nome, valor, texto, marcado) => el("label", { class: "dl-escolha" }, el("input", { type: "radio", name: nome, value: valor, checked: marcado }), texto);
    const modoSalvo = salvo.mode === "Retirada na loja" ? "Retirada na loja" : "Entrega";
    // Formas aceitas: Pix à vista. O crédito à vista em 1x entra com a integração InfinitePay,
    // validado no servidor. Cartão de débito, parcelamento e boleto não são aceitos.
    const pagamentoSalvo = salvo.payment === "Pix" ? "Pix" : "";
    const endereco = el("div", { class: "dl-checkout", style: "padding:0" },
      campo("address", "Rua e número", { autocomplete: "street-address", maxlength: "160" }),
      campo("district", "Bairro", { maxlength: "80" }),
      campo("complement", "Complemento ou referência (opcional)", { maxlength: "120" }),
      el("p", { class: "dl-nota", text: "Entrega somente em São José dos Campos/SP. " + deliveryNote }));
    const retirada = el("p", { class: "dl-nota", text: "Retire na loja: Av. Cidade Jardim, 681, casa 1 — Jardim Satélite, São José dos Campos. Avisamos pelo WhatsApp quando estiver pronto." });
    const erro = el("p", { class: "dl-aviso-campo", role: "alert", style: "margin:0" });
    const telefone = campo("phone", "WhatsApp com DDD", { type: "tel", inputmode: "tel", autocomplete: "tel", placeholder: "(12) 99999-9999", value: salvo.phone || "" });
    const form = el("form", { class: "dl-checkout", novalidate: true },
      campo("name", "Seu nome", { autocomplete: "name", maxlength: "100" }),
      telefone,
      el("fieldset", {}, el("legend", { text: "Como quer receber?" }),
        el("div", { class: "dl-escolhas" }, radio("mode", "Entrega", "Entrega", modoSalvo === "Entrega"), radio("mode", "Retirada na loja", "Retirar na loja", modoSalvo === "Retirada na loja"))),
      endereco, retirada,
      el("fieldset", {}, el("legend", { text: "Pagamento" }),
        el("div", { class: "dl-escolhas" }, radio("payment", "Pix", "Pix", pagamentoSalvo === "Pix")),
        el("p", { class: "dl-nota", text: "Pix: o código já vem com o valor." })),
      el("label", {}, "Observações do pedido (opcional)", el("textarea", { name: "notes", maxlength: "300", rows: "2" })),
      el("label", { class: "dl-lembrar" }, el("input", { type: "checkbox", name: "remember", checked: Boolean(salvo.name) }), "Lembrar meus dados neste aparelho"),
      erro);
    const atualizarModo = () => {
      const entrega = form.elements.mode.value !== "Retirada na loja";
      endereco.hidden = !entrega;
      retirada.hidden = entrega;
    };
    form.addEventListener("change", e => {
      if (e.target.name === "mode") { atualizarModo(); medir("add_shipping_info", carrinho, { shipping_tier: e.target.value === "Entrega" ? "entrega" : "retirada_na_loja" }); }
      if (e.target.name === "payment") medir("add_payment_info", carrinho, { payment_type: "pix" });
    });
    $("input", telefone).addEventListener("input", e => {
      const d = e.target.value.replace(/\D/g, "").slice(0, 11);
      e.target.value = d.length > 7 ? "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7) : d.length > 2 ? "(" + d.slice(0, 2) + ") " + d.slice(2) : d;
    });
    // Consulta a sessão sem impedir compras como visitante.
    const nomeInput = form.elements.name;
    const telefoneInput = form.elements.phone;
    let editou = false;
    form.addEventListener("input", () => { editou = true; });
    consultarCliente().then(usuario => {
      if (!usuario || !form.isConnected || editou) return;
      const meta = usuario.user_metadata || {};
      nomeInput.value = typeof meta.nome === "string" ? meta.nome.slice(0, 100) : "";
      telefoneInput.value = typeof meta.telefone === "string" ? formatPhone(meta.telefone) : "";
      // Não reutilizar endereço de outro comprador do mesmo aparelho.
      for (const chave of ["address", "district", "complement"]) form.elements[chave].value = "";
      form.elements.remember.checked = false;
    });
    atualizarModo();
    const enviar = el("button", { type: "button", class: "dl-botao" }, el("span", { text: TESTE ? "Conferir pedido de teste" : "Confirmar pedido" }), el("span", { text: brl(t.subtotal) }));
    enviar.onclick = () => finalizar(form, erro, enviar);
    form.onsubmit = e => { e.preventDefault(); enviar.click(); };
    conteudoCarrinho.replaceChildren(
      ...cabecalhoCarrinho("Seus dados"),
      el("div", { class: "dl-folha-rolagem" }, form),
      el("div", { class: "dl-folha-rodape" },
        el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Voltar", onclick: () => { etapa = "itens"; renderCarrinho(); } }),
        enviar));
    dialogoCarrinho.scrollTop = 0;
  }

  async function finalizar(form, erro, botao) {
    if (botao.disabled) return;
    const f = form.elements;
    const pedido = {
      name: f.name.value.trim(), phone: f.phone.value.replace(/\D/g, ""), mode: f.mode.value || "Entrega",
      address: f.address.value.trim(), district: f.district.value.trim(), complement: f.complement.value.trim(),
      payment: f.payment.value, notes: f.notes.value.trim(),
    };
    let problema = "";
    if (pedido.name.length < 2) problema = "Informe seu nome.";
    else if (pedido.phone.length < 10 || pedido.phone.length > 11) problema = "Informe o WhatsApp com DDD, por exemplo (12) 99999-9999.";
    else if (pedido.mode === "Entrega" && pedido.address.length < 3) problema = "Informe a rua e o número para a entrega.";
    else if (pedido.mode === "Entrega" && pedido.district.length < 2) problema = "Informe o bairro para a entrega.";
    else if (!pedido.payment) problema = "Escolha a forma de pagamento.";
    erro.textContent = problema;
    if (problema) { erro.scrollIntoView({ block: "nearest" }); return; }

    const total = totais().subtotal;
    const linhas = carrinho.map(l => {
      const linha = { product_id: l.product_id, quantity: l.quantity, choices: l.choices || {}, cheese: l.cheese || 0, note: l.note || "" };
      if (l.flavor) linha.flavor = l.flavor;
      if (typeof l.with_cheese === "boolean") linha.with_cheese = l.with_cheese;
      return linha;
    });
    // O mesmo identificador é reenviado se a conexão cair, para não duplicar o pedido
    const assinatura = JSON.stringify([pedido, linhas]);
    if (!pedidoEmAndamento || pedidoEmAndamento.assinatura !== assinatura) pedidoEmAndamento = { id: cryptoId(), assinatura };

    botao.disabled = true;
    const rotulo = $("span", botao).textContent;
    $("span", botao).textContent = TESTE ? "Conferindo…" : "Registrando…";
    try {
      const r = await tonicoApi.rpc("place_order_v2", {
        p_request: pedidoEmAndamento.id, p_name: pedido.name, p_phone: pedido.phone, p_mode: pedido.mode,
        p_address: pedido.address, p_district: pedido.district, p_complement: pedido.complement,
        p_payment: pedido.payment, p_notes: pedido.notes, p_lines: linhas, p_test: TESTE,
      });
      if (f.remember.checked) {
        try { localStorage.setItem(CHAVE_CLIENTE, JSON.stringify({ name: pedido.name, phone: f.phone.value, mode: pedido.mode, address: pedido.address, district: pedido.district, complement: pedido.complement, payment: pedido.payment })); } catch {}
      } else { try { localStorage.removeItem(CHAVE_CLIENTE); } catch {} }
      if (TESTE) mostrarTeste(r, total);
      else mostrarPronto(r, pedido);
    } catch (falha) {
      botao.disabled = false;
      $("span", botao).textContent = rotulo;
      if (falha.network) {
        // Sem alternativa de compra fora do servidor: o pedido só existe se o servidor gravar
        erro.textContent = "Sem conexão com o servidor. Tente de novo em instantes.";
        return;
      }
      erro.textContent = falha.message;
      if (/cardápio|indisponível|Só temos|fechada|mínimo/i.test(falha.message)) recarregarCatalogo();
    }
  }

  function linhaTexto(l) {
    return "• " + l.quantity + " × " + l.name + (l.note ? " (" + l.note + ")" : "") + " — " + brl(centavos(l.line_total ?? l.price * l.quantity));
  }
  function linkWhatsapp(pedido, r) {
    const linhas = r ? r.lines.map(linhaTexto) : carrinho.map(l => "• " + l.quantity + " × " + (P[l.product_id]?.display || l.product_id) + (escolhasPipoca(l).length ? " (" + escolhasPipoca(l).join("; ") + ")" : ""));
    const partes = ["🍿 *" + (r ? "Novo pedido " + r.code : "Pedido") + "* — Delivery Tonico Pipoqueiro", "", "*Itens:*", ...linhas, ""];
    if (r) partes.push("*Total dos produtos: " + brl(centavos(r.total)) + "*", "");
    partes.push("*Nome:* " + pedido.name, "*WhatsApp:* " + formatPhone(pedido.phone), "*Receber:* " + pedido.mode);
    if (pedido.mode === "Entrega") {
      partes.push("*Endereço:* " + pedido.address + " — " + pedido.district + " — São José dos Campos/SP");
      if (pedido.complement) partes.push("*Complemento/referência:* " + pedido.complement);
      partes.push("*Entrega:* por minha conta, pelo Uber, quando o pedido estiver pronto");
    }
    partes.push("*Pagamento:* " + pedido.payment);
    if (pedido.notes) partes.push("*Observações:* " + pedido.notes);
    if (r?.token) partes.push("", "Acompanhar pedido: " + tonicoSiteUrl("/acompanhar?pedido=" + r.token));
    return "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent(partes.join("\n"));
  }

  function mostrarTeste(r, totalNavegador) {
    const confere = centavos(r.total) === totalNavegador;
    conteudoCarrinho.replaceChildren(
      ...cabecalhoCarrinho("Pedido de teste conferido"),
      el("div", { class: "dl-folha-rolagem" },
        el("div", { class: "dl-pronto" },
          el("p", { class: confere ? "dl-confere" : "dl-nao-confere", text: confere ? "✓ O servidor calculou o mesmo total mostrado na loja." : "Atenção: o servidor calculou um total diferente do mostrado na loja." }),
          el("ul", { class: "dl-linha-detalhes" }, r.lines.map(l => el("li", { text: linhaTexto(l) }))),
          el("div", { class: "dl-totais", style: "margin:0" },
            Number(r.savings) > 0 ? el("div", { class: "dl-desconto" }, el("span", { text: "Desconto dos combos" }), el("span", { text: "− " + brl(centavos(r.savings)) })) : null,
            el("div", { class: "dl-total" }, el("span", { text: "Total do servidor" }), el("span", { text: brl(centavos(r.total)) })),
            el("div", {}, el("span", { text: "Total mostrado na loja" }), el("span", { text: brl(totalNavegador) }))),
          r.open ? null : el("p", { class: "dl-alerta", style: "margin:0", text: "A loja está fechada agora: na versão publicada, este pedido seria recusado até o horário de abertura." }),
          el("p", { class: "dl-nota", text: "Versão de teste: nada foi registrado, cobrado ou enviado ao Tonico. O carrinho continua salvo." }))),
      el("div", { class: "dl-folha-rodape" },
        el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Voltar ao carrinho", onclick: () => { etapa = "itens"; renderCarrinho(); } }),
        el("button", { type: "button", class: "dl-botao", text: "Continuar comprando", style: "justify-content:center", onclick: () => dialogoCarrinho.close() })));
  }

  function mostrarPronto(r, pedido) {
    const meus = (() => { try { return JSON.parse(localStorage.getItem("tonico-my-orders")) || []; } catch { return []; } })().filter(x => x.token !== r.token);
    meus.unshift({ code: r.code, token: r.token, created_at: new Date().toISOString() });
    try { localStorage.setItem("tonico-my-orders", JSON.stringify(meus.slice(0, 20))); } catch {}
    const whatsappLink = linkWhatsapp(pedido, r);
    carrinho = [];
    pedidoEmAndamento = null;
    salvarCarrinho();
    const acompanhar = tonicoSiteUrl("/acompanhar?pedido=" + r.token);
    conteudoCarrinho.replaceChildren(
      ...cabecalhoCarrinho("Pedido registrado!"),
      el("div", { class: "dl-folha-rolagem" },
        el("div", { class: "dl-pronto" },
          el("p", {}, "Código do pedido: ", el("span", { class: "dl-codigo", text: r.code })),
          el("p", { text: "Total dos produtos: " + brl(centavos(r.total)) }),
          paymentBox(pedido.payment, { total: Number(r.total), code: r.code }),
          el("a", { class: "dl-botao", href: whatsappLink, target: "_blank", rel: "noopener", style: "justify-content:center" }, "Enviar pedido no WhatsApp do Tonico"),
          el("a", { class: "dl-botao dl-botao-secundario", href: acompanhar }, "Acompanhar pedido"),
          el("p", { class: "dl-nota", text: pedido.mode === "Entrega" ? deliveryNote : "Avisamos pelo WhatsApp quando o pedido estiver pronto para retirar." }))),
      el("div", { class: "dl-folha-rodape" },
        el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Voltar à loja", onclick: () => dialogoCarrinho.close() })));
  }

  async function recarregarCatalogo() {
    try {
      indexar(await tonicoApi.rpc("delivery_catalog", {}));
      montarTopo();
      montarSecoes();
      montarAbas();
      atualizarBarra();
    } catch {}
  }

  // Fecha as janelas ao tocar fora delas
  for (const d of [dialogoProduto, dialogoCarrinho]) {
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
  }
  $('[data-acao="ver-carrinho"]').onclick = abrirCarrinho;

  // Homologação privada: a loja só aparece quando o servidor diz que o delivery
  // está aberto e visível. Sem resposta ou com erro, mostra "Em breve".
  // A segurança está no servidor (nenhum pedido novo é gravado fora do modo aberto).
  function mostrarEmBreve() {
    document.title = "Delivery em breve | Tonico Pipoqueiro";
    const zap = "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent("Olá, Tonico! Gostaria de mais informações.");
    $(".dl-pagina").replaceChildren(
      el("section", { class: "dl-embreve dl-cartao", "aria-labelledby": "dl-embreve-titulo" },
        el("img", { class: "dl-embreve-logo", src: "/assets/logo-tonico-420.webp", alt: "Tonico Pipoqueiro", width: "420", height: "149" }),
        el("h1", { id: "dl-embreve-titulo", text: "Em breve, nosso delivery!" }),
        el("p", { text: "Estamos preparando uma experiência especial para você." }),
        el("div", { class: "dl-embreve-acoes" },
          el("a", { class: "dl-botao", href: "/eventos", text: "Conhecer nossos eventos" }),
          el("a", { class: "dl-botao dl-botao-secundario", href: zap, target: "_blank", rel: "noopener", text: "Falar com o Tonico" }),
          el("a", { class: "dl-link", href: "/", text: "Voltar ao início" }))));
  }

  async function iniciar() {
    let situacao = null;
    try { if (tonicoApi.ready()) situacao = await tonicoApi.rpc("delivery_public_status", {}); } catch {}
    if (!situacao || situacao.visivel !== true) { mostrarEmBreve(); return; }
    corpo.classList.add("dl-liberado");
    try {
      if (!tonicoApi.ready()) throw new Error("config");
      indexar(await tonicoApi.rpc("delivery_catalog", {}));
    } catch {
      $(".dl-carregando").hidden = true;
      const erro = $(".dl-erro");
      erro.hidden = false;
      erro.textContent = "Não foi possível carregar o cardápio agora. Atualize a página em instantes.";
      return;
    }
    $(".dl-carregando").hidden = true;
    carrinho = carrinho.filter(l => l.product_id); // mantém itens indisponíveis para o cliente ver e remover
    montarTopo();
    montarSecoes();
    montarAbas();
    montarPesquisa();
    montarCompartilhar();
    atualizarBarra();
    medir("view_item_list", C.highlights.filter(id => P[id]).map(id => ({ product_id: id, quantity: 1 })), { item_list_name: C.settings.highlight_title });
    if (ABRIR_CARRINHO && carrinho.length) abrirCarrinho();
    window.tonicoLoja = { carrinho: () => carrinho, totais, calcular, catalogo: () => C, abrirCarrinho, abrirProduto };
  }
  iniciar();
})();
