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
  // Campanhas lidas do servidor (null = não instaladas ou indisponíveis: a loja segue sem benefícios)
  let CAMP = null;
  // Código de indicação do link (?ref=). Só leva o código: quem decide se vale é o servidor.
  const CHAVE_REF = "tonico-ref";
  const FORMATO_REF = /^[A-HJ-NP-Z2-9]{8}$/;
  (() => {
    const ref = (new URLSearchParams(location.search).get("ref") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    try { if (FORMATO_REF.test(ref)) sessionStorage.setItem(CHAVE_REF, ref); } catch {}
  })();
  const codigoRef = () => { try { const r = sessionStorage.getItem(CHAVE_REF) || ""; return FORMATO_REF.test(r) ? r : ""; } catch { return ""; } };
  // Benefício escolhido no checkout (só um por pedido)
  let beneficio = { tipo: "", cupom: "", previa: null };
  // Pagamento online pela InfinitePay (Pix e cartão de crédito). Desligado até a publicação das funções.
  const PAGAMENTO_ONLINE = window.tonicoDeliveryConfig?.pagamentoOnline === true;
  let pedidoEmAndamento = null;
  // Clube de Amigos e Meus pedidos aparecem só para quem entrou na conta (decisão de 25/12/2026)
  let LOGADO = false;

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
            el("span", { class: "dl-destaque-preco" }, p.price_prefix ? el("small", { text: p.price_prefix }) : null, brl(centavos(p.price)))),
          el("span", { class: "dl-destaque-mais", html: MAIS, "aria-hidden": "true" }));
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
    // Cartões com ícone ilustrado (opção A aprovada em 25/12); sem ícone próprio, usa a foto oficial de um produto
    const ICONES_CAT = ["pipoca", "algodao", "copo", "mais", "presente"];
    const fotoCat = id => {
      const ic = CATEGORIAS[id]?.icon;
      if (ICONES_CAT.includes(ic)) return "/assets/delivery/icones/" + ic + ".svg";
      const ps = C.products.filter(p => p.category_id === id && p.image); return (ps.find(p => /media|algodao|combo-familia|coca-original-2l/.test(p.id)) || ps[0])?.image;
    };
    nav.replaceChildren(...itens.filter(([id]) => id !== "destaques").map(([id, nome], i) => el("button", { type: "button", class: "dl-aba", dataset: { alvo: id }, "aria-current": i === 0 ? "true" : null, onclick: () => irPara(id) },
      el("span", { class: "dl-aba-foto" + (ICONES_CAT.includes(CATEGORIAS[id]?.icon) ? " dl-aba-icone" : "") }, fotoCat(id) ? el("img", { src: fotoCat(id), alt: "", loading: "lazy", decoding: "async" }) : null),
      el("span", { class: "dl-aba-nome", text: nome }))));
    // Janela "Categorias" (botão ☰), no modelo das lojas de delivery
    const janela = $(".dl-cat-janela");
    $(".dl-cat-lista").replaceChildren(...itens.map(([id, nome]) => el("li", {},
      el("button", { type: "button", class: "dl-cat-item", dataset: { alvo: id }, text: nome,
        onclick: () => { janela.close(); irPara(id); } }))));
    const abrirJanela = () => {
      const atual = $(".dl-categorias .dl-aba[aria-current]")?.dataset.alvo;
      for (const b of $$(".dl-cat-item")) b.toggleAttribute("aria-current", b.dataset.alvo === atual);
      janela.showModal();
    };
    for (const b of $$('[data-nav="categorias"]')) b.onclick = abrirJanela;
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
          const linha = ($(".dl-app")?.getBoundingClientRect().bottom || 0) + 60;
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
    const campo = $("#dl-busca");
    campo.addEventListener("input", () => filtrar(campo.value));
    campo.addEventListener("keydown", e => { if (e.key === "Escape") { campo.value = ""; filtrar(""); } });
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

  // ---------- Sacola no topo e barra inferior ----------
  function atualizarBarra() {
    const barra = $(".dl-barra");
    if (!C) return;
    const t = totais();
    const qtd = carrinho.reduce((n, l) => n + l.quantity, 0);
    barra.hidden = !carrinho.length;
    corpo.classList.toggle("dl-com-barra", carrinho.length > 0);
    $(".dl-barra-qtd").textContent = plural(qtd, "item", "itens");
    $(".dl-barra-total").textContent = brl(t.subtotal);
    for (const q of $$(".dl-sacola-qtd")) { q.textContent = qtd > 99 ? "99+" : String(qtd); q.hidden = !qtd; }
    for (const b of $$(".dl-sacola")) b.setAttribute("aria-label", qtd ? "Abrir a sacola: " + plural(qtd, "item", "itens") + ", " + brl(t.subtotal) : "Abrir a sacola (vazia)");
    if (beneficio.previa) beneficio.desatualizado = true;
  }

  // ---------- Sacola, cupons e finalização ----------
  const dialogoCarrinho = $(".dl-carrinho");
  const conteudoCarrinho = $(".dl-carrinho-conteudo");
  let etapa = "itens";
  const troca = (...nos) => conteudoCarrinho.replaceChildren(...nos.flat().filter(n => n != null && n !== false));
  let preBeneficio = null;      // benefício escolhido na Central do Cliente ("Usar no pedido")
  let contaCupons = null;       // cliente_cupons (só com conta)
  const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>';
  const SETA_DIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  const LIXO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  const CUPOM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9.5 9.5h.01M14.5 14.5h.01M15 9l-6 6"/></svg>';
  const AMIGOS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.8-3.4 3.2-5 6-5s5.2 1.6 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14c2.4 0 4.2 1.4 5 4"/></svg>';
  const PRESENTE_ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="9" width="17" height="11" rx="1.5"/><path d="M2.5 9h19v-3h-19zM12 6v14M12 6c-1.5-3-5-3.5-5.5-1.5S9.5 6 12 6zm0 0c1.5-3 5-3.5 5.5-1.5S14.5 6 12 6z"/></svg>';

  function abrirCarrinho() {
    try { const p = JSON.parse(sessionStorage.getItem("tonico-beneficio") || "null"); sessionStorage.removeItem("tonico-beneficio"); if (p && ["cupom", "aniversario"].includes(p.tipo)) preBeneficio = p; } catch {}
    etapa = preBeneficio && carrinho.length ? "cupons" : "itens";
    renderCarrinho();
    if (!dialogoCarrinho.open) dialogoCarrinho.showModal();
    medir("view_cart", carrinho.filter(l => calcular(l).valido));
    atualizarConta();
  }
  function abrirCupons() {
    etapa = "cupons";
    renderCarrinho();
    if (!dialogoCarrinho.open) dialogoCarrinho.showModal();
  }
  // Lê na conta os cupons e a pipoca reservada do Clube de Amigos (sem conta: nada)
  async function atualizarConta() {
    const sessao = CAMP ? await sessaoCliente() : null;
    const antes = JSON.stringify(contaCupons);
    if (!sessao) contaCupons = null;
    else { try { contaCupons = await rpcCliente("cliente_cupons", {}); } catch { contaCupons = null; } }
    if (JSON.stringify(contaCupons) !== antes && dialogoCarrinho.open && etapa === "itens") renderCarrinho();
    return contaCupons;
  }
  function cabecalhoCarrinho(titulo, voltar = null, extra = null) {
    return [el("div", { class: "dl-tela-cabeca" },
      el("button", { type: "button", class: "dl-voltar", "aria-label": voltar ? "Voltar" : "Voltar para a loja", html: SETA, onclick: voltar || (() => dialogoCarrinho.close()) }),
      el("h2", { id: "dl-carrinho-titulo", text: titulo }),
      extra || el("span", { class: "dl-tela-espaco", "aria-hidden": "true" }))];
  }
  const linhaPremio = () => carrinho.find(l => l.recompensa);
  const valorPremio = () => { const l = linhaPremio(); return l && P[l.product_id] && calcular(l).valido ? centavos(P[l.product_id].price) : 0; };
  const descontoAtual = () => valorPremio() || (beneficio.previa?.tipo ? beneficio.previa.valor_centavos : 0);
  const nomeDesconto = () => valorPremio() ? "Pipoca grátis do Clube de Amigos" : (beneficio.previa?.nome || "Benefício");

  function linhaSacola(linha) {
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
    const premio = Boolean(linha.recompensa);
    const preco = !r.valido ? null : premio
      ? el("span", { class: "dl-linha-preco" }, el("s", { text: brl(r.total), "aria-label": "de " + brl(r.total) }), " ", el("strong", { text: brl(r.total - centavos(p.price)) }))
      : el("span", { class: "dl-linha-preco", text: brl(r.total) });
    return el("li", { class: "dl-linha" + (r.valido ? "" : " dl-linha-bloqueada") + (premio ? " dl-linha-premio" : "") },
      foto(p, " dl-linha-foto"),
      el("div", { class: "dl-linha-corpo" },
        el("span", { class: "dl-linha-nome", text: p ? p.display : "Item que saiu do cardápio" }),
        premio ? el("span", { class: "dl-selo-premio", text: "Clube de Amigos: grátis" }) : null,
        detalhes.length || !r.valido ? el("ul", { class: "dl-linha-detalhes" }, detalhes.map(d => el("li", { text: d })), r.valido ? null : el("li", { class: "dl-nao-confere", text: r.motivo + ". Remova ou edite para continuar." })) : null,
        preco),
      el("div", { class: "dl-linha-acoes" },
        p && p.available && !premio ? stepper(linha.quantity, 1, p.max_qty || 20, "quantidade de " + p.display, v => { linha.quantity = v; salvarCarrinho(); renderCarrinho(); }) : null,
        p && p.available && !premio ? el("button", { type: "button", class: "dl-link", text: "Editar", onclick: () => { dialogoCarrinho.close(); abrirProduto(p.id, linha); } }) : null,
        el("button", { type: "button", class: "dl-link", text: "Remover", onclick: remover })));
  }

  // Linha "Clube de Amigos": código do amigo (para quem foi indicado) e convite (para quem indica)
  function blocoAmigo() {
    if (!LOGADO || !CAMP?.indique) return null;
    const ref = codigoRef();
    const pct = CAMP.amigo_percentual || 10, teto = CAMP.amigo_teto_centavos || 500, minimo = CAMP.amigo_minimo_centavos || 2500;
    const regra = pct + "% de desconto na primeira compra, até " + brl(teto) + ", em pedidos a partir de " + brl(minimo) + " em produtos.";
    if (ref) {
      return el("div", { class: "dl-acao dl-faixa-beneficio" },
        el("span", { class: "dl-acao-icone", html: AMIGOS }),
        el("span", { class: "dl-acao-texto" }, el("strong", { text: "Código de amigo " + ref }), el("small", { text: regra + " Conferido pelo servidor na sua primeira compra com conta." })),
        el("button", { type: "button", class: "dl-link", text: "Remover", onclick: () => { try { sessionStorage.removeItem(CHAVE_REF); } catch {} if (beneficio.tipo === "indicacao") beneficio = { tipo: "", cupom: "", previa: null }; renderCarrinho(); } }));
    }
    const saida = el("p", { class: "dl-nota", role: "status" });
    const campo = el("input", { type: "text", name: "amigo", maxlength: "12", autocomplete: "off", autocapitalize: "characters", placeholder: "Ex.: PRESENTE", "aria-label": "Código de amigo" });
    const aplicar = el("button", { type: "submit", class: "dl-botao dl-botao-laranja", text: "Aplicar" });
    const form = el("form", { class: "dl-resgatar", hidden: true, novalidate: true }, campo, aplicar);
    form.onsubmit = async e => {
      e.preventDefault();
      const cod = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!FORMATO_REF.test(cod)) { saida.textContent = "O código de amigo tem 8 letras e números."; return; }
      aplicar.disabled = true; saida.textContent = "Conferindo…";
      try {
        const v = await tonicoApi.rpc("delivery_indicacao_validar", { p_code: cod });
        if (v?.valido) { try { sessionStorage.setItem(CHAVE_REF, v.codigo || cod); } catch {} renderCarrinho(); aviso("Código de amigo aplicado"); return; }
        saida.textContent = v?.motivo || "Código não encontrado.";
      } catch { saida.textContent = "Não foi possível conferir agora. Tente de novo."; }
      aplicar.disabled = false;
    };
    const abrir = el("button", { type: "button", class: "dl-acao", "aria-expanded": "false", onclick: () => { form.hidden = !form.hidden; abrir.setAttribute("aria-expanded", String(!form.hidden)); if (!form.hidden) campo.focus(); } },
      el("span", { class: "dl-acao-icone", html: AMIGOS }),
      el("span", { class: "dl-acao-texto" }, el("strong", { text: "Tem um código de amigo?" }), el("small", { text: regra })),
      el("span", { class: "dl-acao-seta", html: SETA_DIR }));
    return el("div", { class: "dl-amigo" }, abrir, form, saida,
      el("a", { class: "dl-acao dl-acao-convite", href: "/minha-conta.html#amigos" },
        el("span", { class: "dl-acao-icone", html: PRESENTE_ICONE }),
        el("span", { class: "dl-acao-texto" }, el("strong", { text: "Clube de Amigos: indique e ganhe pipoca" }), el("small", { text: "3 amigos, Pipoca Pequena grátis. 5 amigos, Pipoca Média. 10 amigos, Pipoca MAX." })),
        el("span", { class: "dl-acao-seta", html: SETA_DIR })));
  }
  // Pipoca reservada no Clube de Amigos: o cliente coloca na sacola com um toque
  function blocoPremio() {
    const g = contaCupons?.amigos_resgate;
    if (!g || linhaPremio()) return null;
    const p = P[g.produto_id];
    if (!p) return null;
    const colocar = () => {
      if (beneficio.tipo) aviso("Um benefício por pedido: o cupom foi trocado pela pipoca grátis");
      beneficio = { tipo: "", cupom: "", previa: null };
      carrinho.push({ uid: cryptoId(), product_id: p.id, quantity: 1, flavor: g.sabor || undefined, with_cheese: p.cheese_free_grams != null ? false : undefined, choices: {}, cheese: 0, note: "", recompensa: g.id });
      salvarCarrinho(); renderCarrinho();
    };
    return el("div", { class: "dl-premio" },
      foto(p, " dl-premio-foto"),
      el("div", {}, el("strong", { text: "Sua " + p.display + " grátis está reservada" }),
        el("small", { text: "Clube de Amigos" + (g.sabor && SABORES[g.sabor] ? ", sabor " + SABORES[g.sabor].name.toLowerCase() : "") + ". Não soma com cupom." })),
      el("button", { type: "button", class: "dl-botao dl-botao-laranja", text: "Colocar na sacola", onclick: colocar, disabled: !p.available }));
  }
  async function revalidarBeneficio() {
    if (!beneficio.tipo || !beneficio.desatualizado || revalidarBeneficio.rodando) return;
    revalidarBeneficio.rodando = true;
    beneficio.desatualizado = false;
    try {
      const p = await rpcCliente("cliente_beneficio_previa", { p_subtotal_centavos: totais().subtotal, p_lines: linhasParaPrevia(),
        p_ref: beneficio.tipo === "indicacao" ? codigoRef() : null, p_coupon: beneficio.tipo === "cupom" ? beneficio.cupom : null, p_aniversario: beneficio.tipo === "aniversario" });
      if (p.tipo) beneficio.previa = p;
      else { aviso(p.erro || "O cupom não vale mais para esta sacola"); beneficio = { tipo: "", cupom: "", previa: null }; }
    } catch {}
    revalidarBeneficio.rodando = false;
    if (dialogoCarrinho.open && etapa !== "cupons") renderCarrinho();
  }

  function renderCarrinho() {
    if (etapa === "dados") return renderDados();
    if (etapa === "cupons") return renderCupons();
    if (beneficio.desatualizado) revalidarBeneficio();
    const antigos = itensAntigos();
    const t = totais();
    const minimo = centavos(C.settings.min_order);
    const desconto = descontoAtual();
    const lista = el("ul", { class: "dl-linhas" }, carrinho.map(linhaSacola));

    // Sugestões: nunca adicionam sozinhas, só abrem o produto
    const noCarrinho = new Set(carrinho.map(l => l.product_id));
    const sugestoes = [];
    if (P["algodao-doce"]?.available && !noCarrinho.has("algodao-doce")) sugestoes.push({ p: P["algodao-doce"], acao: () => abrirProduto("algodao-doce") });
    for (const b of C.products.filter(x => x.category_id === "bebidas" && x.available && x.size === "350 ml" && !noCarrinho.has(x.id)).slice(0, 3)) sugestoes.push({ p: b, acao: () => abrirProduto(b.id) });
    const compativel = carrinho.find(l => P[l.product_id]?.cheese_ok && !l.cheese && !l.recompensa && calcular(l).valido);
    if (compativel && P[QUEIJO]?.available) sugestoes.push({ p: P[QUEIJO], rotulo: "Queijo extra em " + P[compativel.product_id].display, acao: () => { dialogoCarrinho.close(); abrirProduto(compativel.product_id, compativel); } });
    else if (P[QUEIJO]?.available && !noCarrinho.has(QUEIJO) && carrinho.some(l => P[l.product_id]?.flavor_ok)) sugestoes.push({ p: P[QUEIJO], acao: () => abrirProduto(QUEIJO) });

    const alertas = [];
    if (antigos.length) {
      alertas.push(el("div", { class: "dl-alerta", role: "alert" },
        el("p", { text: "Sua sacola anterior tinha itens que saíram do cardápio: " + antigos.map(a => a.name).join(", ") + ". Remova-os para finalizar." }),
        el("button", { type: "button", class: "dl-link", text: "Remover itens antigos", onclick: () => { try { localStorage.removeItem(CHAVE_ANTIGA); } catch {} renderCarrinho(); } })));
    }
    if (carrinho.length && (t.subtotal < minimo && !valorPremio())) alertas.push(el("p", { class: "dl-alerta", text: "Faltam " + brl(minimo - t.subtotal) + " para o pedido mínimo de " + brl(minimo) + (linhaPremio() ? " (a pipoca grátis conta no valor dos produtos)." : ".") }));
    if (!C.settings.open) alertas.push(el("p", { class: "dl-alerta", text: horarioTexto().status + ". " + horarioTexto().detalhe + (TESTE ? " (Na versão de teste dá para conferir o pedido mesmo assim.)" : "") }));
    if (t.invalidos) alertas.push(el("p", { class: "dl-alerta", text: "Há itens indisponíveis na sacola. Remova ou edite para continuar." }));

    const bloqueado = !carrinho.length || t.invalidos > 0 || antigos.length > 0 || (t.subtotal < minimo && !valorPremio()) || (!C.settings.open && !TESTE);
    const aplicado = desconto > 0;
    const acoes = carrinho.length ? el("div", { class: "dl-acoes-pedido" },
      el("button", { type: "button", class: "dl-acao" + (aplicado && !valorPremio() ? " dl-acao-ok" : ""), onclick: () => { etapa = "cupons"; renderCarrinho(); } },
        el("span", { class: "dl-acao-icone", html: CUPOM }),
        el("span", { class: "dl-acao-texto" }, el("strong", { text: beneficio.previa?.tipo ? "Cupom aplicado" : "Inserir cupom" }),
          el("small", { text: beneficio.previa?.tipo ? beneficio.previa.nome + ": − " + brl(beneficio.previa.valor_centavos) : "Cupom, presente de aniversário ou desconto de amigo" })),
        el("span", { class: "dl-acao-seta", html: SETA_DIR })),
      blocoPremio(), blocoAmigo()) : null;

    const totaisEl = carrinho.length ? el("div", { class: "dl-totais" },
      t.economia > 0 ? el("div", {}, el("span", { text: "Produtos (valor avulso)" }), el("span", { text: brl(t.subtotal + t.economia) })) : null,
      t.economia > 0 ? el("div", { class: "dl-desconto" }, el("span", { text: "Desconto dos combos" }), el("span", { text: "− " + brl(t.economia) })) : null,
      el("div", {}, el("span", { text: "Subtotal" }), el("span", { text: brl(t.subtotal) })),
      aplicado ? el("div", { class: "dl-desconto" }, el("span", {}, nomeDesconto() + " ",
        beneficio.previa?.tipo && !valorPremio() ? el("button", { type: "button", class: "dl-link", text: "Remover", onclick: () => { beneficio = { tipo: "", cupom: "", previa: null }; renderCarrinho(); } }) : null),
        el("span", { text: "− " + brl(desconto) })) : null,
      el("div", {}, el("span", { text: "Entrega" }), el("span", { class: "dl-suave", text: "na próxima etapa" })),
      el("div", { class: "dl-total" }, el("span", { text: aplicado ? "Total estimado" : "Total dos produtos" }), el("span", { text: brl(Math.max(t.subtotal - desconto, 0)) })),
      aplicado ? el("p", { class: "dl-nota", text: "O desconto é conferido de novo pelo servidor ao registrar o pedido." }) : null) : null;

    const esvaziar = carrinho.length ? el("button", { type: "button", class: "dl-lixo", "aria-label": "Esvaziar a sacola", html: LIXO, onclick: () => {
      if (!confirm("Deseja tirar todos os itens da sacola?")) return;
      medir("remove_from_cart", carrinho); carrinho = []; beneficio = { tipo: "", cupom: "", previa: null }; salvarCarrinho(); renderCarrinho(); } }) : null;

    troca(
      ...cabecalhoCarrinho("Meu pedido", null, esvaziar),
      el("div", { class: "dl-folha-rolagem" },
        carrinho.length ? lista : el("div", { class: "dl-vazio" }, el("p", { text: "Sua sacola está vazia." }),
          el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Ver o cardápio", onclick: () => dialogoCarrinho.close() })),
        alertas, acoes,
        sugestoes.length && carrinho.length ? el("div", { class: "dl-sugestoes" }, el("h3", { text: "Peça também" }),
          el("div", { class: "dl-sugestoes-lista" }, sugestoes.map(s => el("button", { type: "button", class: "dl-sugestao", onclick: s.acao },
            foto(s.p), el("span", { text: s.rotulo || s.p.display }), el("strong", { text: brl(centavos(s.p.price)) }))))) : null,
        totaisEl),
      carrinho.length ? el("div", { class: "dl-folha-rodape dl-rodape-coluna" },
        el("div", { class: "dl-rodape-total" }, el("span", { text: aplicado ? "Total estimado" : "Subtotal" }), el("strong", { text: brl(Math.max(t.subtotal - desconto, 0)) })),
        el("button", { type: "button", class: "dl-botao dl-botao-laranja", disabled: bloqueado, onclick: () => { etapa = "dados"; renderCarrinho(); medir("begin_checkout", carrinho); } },
          el("span", { text: "Continuar" }), el("span", { class: "dl-botao-seta", html: SETA_DIR }))) : null);
  }

  // ---------- Meus cupons ----------
  async function aplicarBeneficio(acao, saida, botao) {
    if (linhaPremio()) { saida.textContent = "Um benefício por pedido: para usar este cupom, tire a pipoca grátis do Clube de Amigos da sacola."; return; }
    if (!carrinho.length) { saida.textContent = "Coloque produtos na sacola para aplicar um cupom."; return; }
    if (!(await sessaoCliente())) { saida.textContent = "Entre na sua conta para usar cupons."; return; }
    const cupom = acao.tipo === "cupom" ? String(acao.cupom || acao.codigo || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24) : "";
    if (acao.tipo === "cupom" && !cupom) { saida.textContent = "Digite o código do cupom."; return; }
    if (botao) botao.disabled = true;
    saida.textContent = "Conferindo no servidor…";
    try {
      const p = await rpcCliente("cliente_beneficio_previa", { p_subtotal_centavos: totais().subtotal, p_lines: linhasParaPrevia(),
        p_ref: acao.tipo === "indicacao" ? codigoRef() : null, p_coupon: cupom || null, p_aniversario: acao.tipo === "aniversario" });
      if (p.tipo) { beneficio = { tipo: acao.tipo, cupom, previa: p }; etapa = "itens"; renderCarrinho(); aviso(p.nome + ": aplicado"); return; }
      saida.textContent = p.erro || "Este cupom não vale para a sacola atual.";
    } catch (e) { saida.textContent = e.message; }
    if (botao) botao.disabled = false;
  }
  function cartaoCupom({ titulo, detalhe, acao, motivo, aplicado }) {
    const saida = el("p", { class: "dl-cupom-msg", role: "status" });
    const botao = acao ? el("button", { type: "button", class: "dl-botao dl-botao-laranja dl-botao-pequeno", text: aplicado ? "Remover" : "Aplicar" }) : null;
    if (botao) botao.onclick = () => {
      if (aplicado) { beneficio = { tipo: "", cupom: "", previa: null }; renderCarrinho(); return; }
      aplicarBeneficio(acao, saida, botao);
    };
    return el("article", { class: "dl-cupom" + (acao ? "" : " dl-cupom-off") + (aplicado ? " dl-cupom-aplicado" : "") },
      el("span", { class: "dl-cupom-icone", html: CUPOM }),
      el("div", { class: "dl-cupom-texto" }, el("strong", { text: titulo }), detalhe ? el("small", { text: detalhe }) : null, motivo ? el("small", { class: "dl-cupom-motivo", text: motivo }) : null, saida),
      botao);
  }
  function renderCupons() {
    const voltar = () => { etapa = "itens"; renderCarrinho(); };
    const saida = el("p", { class: "dl-nota", role: "status" });
    const campo = el("input", { name: "cupom", type: "text", maxlength: "24", placeholder: "Código promocional", autocomplete: "off", autocapitalize: "characters", "aria-label": "Código promocional" });
    const resgatar = el("button", { type: "submit", class: "dl-botao dl-botao-laranja", text: "Resgatar" });
    const form = el("form", { class: "dl-resgatar", novalidate: true }, campo, resgatar);
    form.onsubmit = e => { e.preventDefault(); aplicarBeneficio({ tipo: "cupom", cupom: campo.value }, saida, resgatar); };
    const lista = el("div", { class: "dl-cupons" }, el("p", { class: "dl-nota", text: "Carregando seus cupons…" }));
    troca(
      ...cabecalhoCarrinho("Meus cupons", voltar),
      el("div", { class: "dl-folha-rolagem dl-cupons-tela" }, form, saida, lista),
      el("div", { class: "dl-folha-rodape" }, el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Voltar para a sacola", onclick: voltar })));
    (async () => {
      const sessao = CAMP ? await sessaoCliente() : null;
      if (!lista.isConnected) return;
      if (!sessao) {
        lista.replaceChildren(el("div", { class: "dl-entrar" },
          el("p", { text: "Entre na sua conta ou crie uma para usar cupons e benefícios. Sua sacola continua guardada." }),
          el("div", { class: "dl-escolhas" },
            el("a", { class: "dl-botao dl-botao-laranja", href: "/login.html?voltar=carrinho", text: "Entrar" }),
            el("a", { class: "dl-botao dl-botao-secundario", href: "/cadastro.html?voltar=carrinho", text: "Criar conta" }))));
        return;
      }
      const d = await atualizarConta();
      if (!lista.isConnected) return;
      const disp = [], indisp = [];
      const ref = codigoRef();
      const bv = d?.boas_vindas || {};
      const ativo = tipo => beneficio.previa?.tipo && beneficio.tipo === tipo;
      if (ref && CAMP?.indique && bv.ativo) {
        const c = { titulo: bv.percentual + "% OFF na primeira compra", detalhe: "Código de amigo " + ref + ". Até " + brl(bv.teto_centavos) + ", em pedidos a partir de " + brl(bv.minimo_centavos) + " em produtos." };
        if (bv.primeira_compra) disp.push({ ...c, acao: { tipo: "indicacao" }, aplicado: ativo("indicacao") }); else indisp.push({ ...c, motivo: "Vale só na primeira compra." });
      }
      const aniv = d?.aniversario;
      if (CAMP?.aniversario && aniv) {
        const c = { titulo: "Aniversário Premiado: Pipoca Pequena salgada grátis", detalhe: "Coloque 1 Pipoca Pequena salgada, sem queijo, na sacola." };
        if (aniv.estado === "disponivel") disp.push({ ...c, acao: { tipo: "aniversario" }, aplicado: ativo("aniversario") });
        else if (aniv.estado) indisp.push({ ...c, motivo: aniv.motivo || aniv.texto || (aniv.estado === "utilizado" ? "Já utilizado este ano." : "Disponível na semana do seu aniversário.") });
      }
      for (const k of d?.cupons || []) {
        const c = { titulo: k.nome, detalhe: "Código " + k.code + (k.minimo_centavos ? ". Pedidos a partir de " + brl(k.minimo_centavos) + "." : "") + (k.fim ? " Válido até " + new Date(k.fim).toLocaleDateString("pt-BR") + "." : "") };
        if (k.disponivel) disp.push({ ...c, acao: { tipo: "cupom", cupom: k.code }, aplicado: ativo("cupom") && beneficio.cupom === k.code }); else indisp.push({ ...c, motivo: k.motivo || "Indisponível" });
      }
      if (beneficio.previa?.tipo === "cupom" && !disp.some(x => x.aplicado)) disp.unshift({ titulo: beneficio.previa.nome, detalhe: "Código " + beneficio.cupom, acao: { tipo: "cupom", cupom: beneficio.cupom }, aplicado: true });
      lista.replaceChildren(...[
        el("h3", { text: "Disponíveis para o pedido" }),
        disp.length ? disp.map(cartaoCupom) : el("p", { class: "dl-nota", text: "Nenhum cupom disponível agora. Se você recebeu um código, digite acima." }),
        indisp.length ? el("h3", { text: "Indisponíveis" }) : null,
        indisp.map(cartaoCupom),
        CAMP?.indique ? el("a", { class: "dl-acao dl-acao-convite", href: "/minha-conta.html#amigos" },
          el("span", { class: "dl-acao-icone", html: AMIGOS }),
          el("span", { class: "dl-acao-texto" }, el("strong", { text: "Pipoca grátis do Clube de Amigos" }), el("small", { text: "Com 3 amigos confirmados você ganha uma Pipoca Pequena. Veja seu código e seu saldo." })),
          el("span", { class: "dl-acao-seta", html: SETA_DIR })) : null].flat().filter(Boolean));
      if (preBeneficio) { const pre = preBeneficio; preBeneficio = null; aplicarBeneficio(pre, saida, null); }
    })();
  }

  let clienteAuth;
  async function sessaoCliente() {
    try {
      const cfg = window.tonicoDeliveryConfig;
      if (!window.supabase || !cfg?.url || !cfg.publicKey) return null;
      clienteAuth ||= window.supabase.createClient(cfg.url, cfg.publicKey);
      const { data } = await clienteAuth.auth.getSession();
      return data?.session || null;
    } catch { return null; }
  }
  // Chamada com a sessão do cliente (o servidor lê a conta pelo token, nunca pelo navegador)
  async function rpcCliente(nome, args) {
    let resposta;
    try { resposta = await clienteAuth.rpc(nome, args); }
    catch { throw { network: true, message: "Sem conexão com o servidor." }; }
    if (resposta.error) {
      const e = resposta.error;
      if (/fetch|network/i.test(e.message || "") && !e.code) throw { network: true, message: "Sem conexão com o servidor." };
      throw { message: e.message || "Não foi possível concluir agora.", code: e.code };
    }
    return resposta.data;
  }
  function linhasParaPrevia() {
    return carrinho.map(l => {
      const r = calcular(l);
      return { product_id: l.product_id, quantity: l.quantity, flavor: l.flavor || null, with_cheese: l.with_cheese === true,
        cheese: { quantity: l.cheese || 0 }, price: r.valido ? r.total / 100 / l.quantity : 0 };
    });
  }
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

  // ---------- Finalizar pedido ----------
  const PIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 21.2 12 12 21.2 2.8 12z" fill="#32bcad" stroke="none"/><path d="M8.5 8.5 12 12l3.5-3.5M8.5 15.5 12 12l3.5 3.5" stroke="#fff" stroke-width="1.6"/></svg>';
  const CARTAO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 9.5h19M6 15h4"/></svg>';
  const PINO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" fill="#d50000" stroke="none"/><circle cx="12" cy="9.5" r="2.6" fill="#fff" stroke="none"/></svg>';
  const LOJA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16v1a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.3 0zM5.5 13v7h13v-7M10 20v-4h4v4"/></svg>';
  const MOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17h4l3-6h4l1 6M13 11l-2-4H8"/></svg>';
  function renderDados() {
    const salvo = (() => { try { return JSON.parse(localStorage.getItem(CHAVE_CLIENTE)) || {}; } catch { return {}; } })();
    const t = totais();
    const desconto = descontoAtual();
    const total = Math.max(t.subtotal - desconto, 0);
    const campo = (nome, rotulo, attrs = {}) => el("label", {}, rotulo, el("input", { name: nome, type: "text", value: salvo[nome] || "", ...attrs }));
    const opcao = (nome, valor, icone, titulo, texto, marcado) => el("label", { class: "dl-opcao-cartao" },
      el("input", { type: "radio", name: nome, value: valor, checked: marcado }),
      el("span", { class: "dl-opcao-icone", html: icone }),
      el("span", { class: "dl-opcao-texto" }, el("strong", { text: titulo }), texto ? el("small", { text: texto }) : null));
    const modoSalvo = PAGAMENTO_ONLINE || salvo.mode === "Retirada na loja" ? "Retirada na loja" : "Entrega";
    // Só InfinitePay, Pix e cartão de crédito (parcelas com as taxas da InfinitePay pagas pelo cliente). Sem débito, sem boleto.
    const pagamentoSalvo = salvo.payment === "Cartão de crédito" && PAGAMENTO_ONLINE ? "Cartão de crédito" : salvo.payment === "Pix" || !PAGAMENTO_ONLINE ? "Pix" : "";
    const endereco = el("div", { class: "dl-endereco" },
      el("p", { class: "dl-endereco-titulo" }, el("span", { html: PINO }), "Seu endereço de entrega"),
      campo("address", "Rua e número", { autocomplete: "street-address", maxlength: "160" }),
      campo("district", "Bairro", { maxlength: "80" }),
      campo("complement", "Complemento ou referência (opcional)", { maxlength: "120" }),
      el("p", { class: "dl-nota", text: "Entrega somente em São José dos Campos/SP. " + deliveryNote }));
    const retirada = el("p", { class: "dl-nota dl-retirada", text: "Retire na loja: Av. Cidade Jardim, 681, casa 1, Jardim Satélite, São José dos Campos. Avisamos pelo WhatsApp quando estiver pronto." });
    const erro = el("p", { class: "dl-aviso-campo", role: "alert" });
    const rotuloBotao = () => TESTE ? "Conferir pedido de teste" : total <= 0 ? "Confirmar pedido sem pagamento" : PAGAMENTO_ONLINE ? "Pagar " + brl(total) : "Confirmar pedido";
    const enviar = el("button", { type: "button", class: "dl-botao dl-botao-laranja dl-botao-cheio" }, el("span", { text: rotuloBotao() }), TESTE || PAGAMENTO_ONLINE ? null : el("span", { text: brl(total) }));
    const telefone = campo("phone", "WhatsApp com DDD", { type: "tel", inputmode: "tel", autocomplete: "tel", placeholder: "(12) 99999-9999", value: salvo.phone || "" });
    const frete = el("span", { class: "dl-suave" });
    const resumo = el("div", { class: "dl-totais dl-resumo-pedido" },
      el("div", {}, el("span", { text: "Subtotal" }), el("span", { text: brl(t.subtotal) })),
      desconto > 0 ? el("div", { class: "dl-desconto" }, el("span", {}, nomeDesconto() + " ",
        beneficio.previa?.tipo && !valorPremio() ? el("button", { type: "button", class: "dl-link", text: "Trocar", onclick: () => { etapa = "cupons"; renderCarrinho(); } }) : null),
        el("span", { text: "− " + brl(desconto) })) : null,
      el("div", {}, el("span", { text: "Frete" }), frete),
      el("div", { class: "dl-total" }, el("span", { text: "Total" }), el("span", { text: brl(total) })),
      total <= 0 ? el("p", { class: "dl-nota", text: "Nada a pagar: o pedido vai direto para a loja, sem passar pelo pagamento." }) : null);
    const form = el("form", { class: "dl-checkout", novalidate: true },
      el("section", { class: "dl-bloco" }, el("h3", { text: "Seus dados" }),
        campo("name", "Seu nome", { autocomplete: "name", maxlength: "100" }), telefone),
      el("fieldset", { class: "dl-bloco" }, el("legend", { text: "Como você quer receber?" }),
        el("div", { class: "dl-escolhas" },
          PAGAMENTO_ONLINE ? null : opcao("mode", "Entrega", MOTO, "Entrega", "Pelo Uber, paga no app quando o pedido ficar pronto", modoSalvo === "Entrega"),
          opcao("mode", "Retirada na loja", LOJA, "Retirar na loja", "Jardim Satélite, sem custo", modoSalvo === "Retirada na loja")),
        PAGAMENTO_ONLINE ? el("p", {class:"dl-nota",text:"Entrega Uber Direct em integração. Por enquanto o checkout online está disponível para retirada."}) : null, endereco, retirada),
      total > 0 ? el("fieldset", { class: "dl-bloco" }, el("legend", { text: "Pagamento" }),
        el("div", { class: "dl-escolhas dl-escolhas-coluna" },
          opcao("payment", "Pix", PIX, "Pix", "Aprovação na hora", pagamentoSalvo === "Pix"),
          PAGAMENTO_ONLINE ? opcao("payment", "Cartão de crédito", CARTAO, "Cartão de crédito", "À vista ou parcelado (as taxas do parcelamento aparecem no checkout)", pagamentoSalvo === "Cartão de crédito") : null),
        el("p", { class: "dl-nota", text: PAGAMENTO_ONLINE ? "Você paga no checkout seguro da InfinitePay. A confirmação do pagamento é feita pelo servidor." : "O pagamento online pela InfinitePay ainda não está liberado nesta versão." }))
        : el("input", { type: "hidden", name: "payment", value: "Pix" }),
      el("section", { class: "dl-bloco" }, el("h3", { text: "Resumo do pedido" }), resumo),
      el("label", { class: "dl-bloco-obs" }, "Observações do pedido (opcional)", el("textarea", { name: "notes", maxlength: "300", rows: "2" })),
      el("label", { class: "dl-lembrar" }, el("input", { type: "checkbox", name: "remember", checked: Boolean(salvo.name) }), "Lembrar meus dados neste aparelho"),
      erro);
    const atualizarModo = () => {
      const entrega = form.elements.mode.value !== "Retirada na loja";
      endereco.hidden = !entrega;
      retirada.hidden = entrega;
      frete.textContent = entrega ? "pelo Uber, pago no app" : "Grátis (retirada)";
    };
    form.addEventListener("change", e => {
      if (e.target.name === "mode") { atualizarModo(); medir("add_shipping_info", carrinho, { shipping_tier: e.target.value === "Entrega" ? "entrega" : "retirada_na_loja" }); }
      if (e.target.name === "payment") medir("add_payment_info", carrinho, { payment_type: e.target.value === "Pix" ? "pix" : "credit_card" });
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
    enviar.onclick = () => finalizar(form, erro, enviar);
    form.onsubmit = e => { e.preventDefault(); enviar.click(); };
    troca(
      ...cabecalhoCarrinho("Finalizar pedido", () => { etapa = "itens"; renderCarrinho(); }),
      el("div", { class: "dl-folha-rolagem dl-fundo-cinza" }, form),
      el("div", { class: "dl-folha-rodape" }, enviar));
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
    const premio = linhaPremio();
    const linhas = carrinho.map(l => {
      const linha = { product_id: l.product_id, quantity: l.quantity, choices: l.choices || {}, cheese: l.cheese || 0, note: l.note || "" };
      if (l.flavor) linha.flavor = l.flavor;
      if (typeof l.with_cheese === "boolean") linha.with_cheese = l.with_cheese;
      return linha;
    });
    // O mesmo identificador é reenviado se a conexão cair, para não duplicar o pedido
    const assinatura = JSON.stringify([pedido, linhas, premio?.recompensa || null, beneficio.tipo, beneficio.cupom]);
    if (!pedidoEmAndamento || pedidoEmAndamento.assinatura !== assinatura) pedidoEmAndamento = { id: cryptoId(), assinatura };

    botao.disabled = true;
    const rotulo = $("span", botao).textContent;
    $("span", botao).textContent = TESTE ? "Conferindo…" : "Registrando…";
    try {
      const args = {
        p_request: pedidoEmAndamento.id, p_name: pedido.name, p_phone: pedido.phone, p_mode: pedido.mode,
        p_address: pedido.address, p_district: pedido.district, p_complement: pedido.complement,
        p_payment: pedido.payment, p_notes: pedido.notes, p_lines: linhas, p_test: TESTE,
      };
      const ref = codigoRef();
      const sessao = CAMP ? await sessaoCliente() : null;
      const extras = {
        // O código de amigo segue mesmo sem escolher o desconto: a indicação vale na primeira compra (só com conta)
        p_ref: sessao && ref && CAMP?.indique ? ref : null,
        p_coupon: beneficio.tipo === "cupom" ? beneficio.cupom || null : null,
        p_aniversario: beneficio.tipo === "aniversario",
      };
      if (premio) extras.p_recompensa = premio.recompensa;
      if (beneficio.tipo === "cupom" && !extras.p_coupon) throw { message: "Digite o código do cupom ou remova o cupom da sacola." };
      let r;
      if (sessao) {
        // Com conta: o servidor liga o pedido ao cliente e aplica o benefício
        try { r = await rpcCliente("place_order_v3", { ...args, ...extras }); }
        catch (e) {
          if (e.code === "PGRST202" && !beneficio.tipo && !premio) r = await tonicoApi.rpc("place_order_v2", args);
          else throw e;
        }
      } else {
        if (beneficio.tipo || premio) throw { message: "Entre na sua conta para usar o benefício." };
        if (CAMP) {
          try { r = await tonicoApi.rpc("place_order_v3", { ...args, p_ref: null, p_coupon: null, p_aniversario: false }); }
          catch (e) { if (/place_order_v3|Could not find/i.test(e.message || "") && pedido.payment === "Pix") r = await tonicoApi.rpc("place_order_v2", args); else throw e; }
        } else {
          if (pedido.payment !== "Pix") throw { message: "No momento, só aceitamos Pix." };
          r = await tonicoApi.rpc("place_order_v2", args);
        }
      }
      if (f.remember.checked) {
        try { localStorage.setItem(CHAVE_CLIENTE, JSON.stringify({ name: pedido.name, phone: f.phone.value, mode: pedido.mode, address: pedido.address, district: pedido.district, complement: pedido.complement, payment: pedido.payment })); } catch {}
      } else { try { localStorage.removeItem(CHAVE_CLIENTE); } catch {} }
      if (TESTE) mostrarTeste(r, total);
      else { beneficio = { tipo: "", cupom: "", previa: null }; contaCupons = null; mostrarPronto(r, pedido); }
    } catch (falha) {
      botao.disabled = false;
      $("span", botao).textContent = rotulo;
      if (falha.network) {
        // Sem alternativa de compra fora do servidor: o pedido só existe se o servidor gravar
        erro.textContent = "Sem conexão com o servidor. Tente de novo em instantes.";
        return;
      }
      erro.textContent = falha.message;
      if (/cardápio|indisponível|Só temos|fechada|mínimo/i.test(falha.message || "")) recarregarCatalogo();
    }
  }

  function linhaTexto(l) {
    return "• " + l.quantity + " × " + l.name + (l.note ? " (" + l.note + ")" : "") + " — " + brl(centavos(l.line_total ?? l.price * l.quantity));
  }

  function mostrarTeste(r, totalNavegador) {
    const desconto = centavos(r.desconto || 0);
    const confere = centavos(r.total_produtos ?? r.total) === totalNavegador;
    troca(
      ...cabecalhoCarrinho("Pedido de teste conferido", () => { etapa = "itens"; renderCarrinho(); }),
      el("div", { class: "dl-folha-rolagem" },
        el("div", { class: "dl-pronto" },
          el("p", { class: confere ? "dl-confere" : "dl-nao-confere", text: confere ? "✓ O servidor calculou o mesmo total mostrado na loja." : "Atenção: o servidor calculou um total diferente do mostrado na loja." }),
          el("ul", { class: "dl-linha-detalhes" }, r.lines.map(l => el("li", { text: linhaTexto(l) }))),
          el("div", { class: "dl-totais", style: "margin:0" },
            Number(r.savings) > 0 ? el("div", { class: "dl-desconto" }, el("span", { text: "Desconto dos combos" }), el("span", { text: "− " + brl(centavos(r.savings)) })) : null,
            desconto > 0 ? el("div", { class: "dl-desconto" }, el("span", { text: r.beneficio?.nome || "Benefício" }), el("span", { text: "− " + brl(desconto) })) : null,
            el("div", { class: "dl-total" }, el("span", { text: "Total do servidor" }), el("span", { text: brl(centavos(r.total)) })),
            el("div", {}, el("span", { text: "Produtos mostrados na loja" }), el("span", { text: brl(totalNavegador) }))),
          r.beneficio?.erro ? el("p", { class: "dl-alerta", style: "margin:0", text: r.beneficio.erro }) : null,
          r.open ? null : el("p", { class: "dl-alerta", style: "margin:0", text: "A loja está fechada agora: na versão publicada, este pedido seria recusado até o horário de abertura." }),
          el("p", { class: "dl-nota", text: "Versão de teste: nada foi registrado, cobrado ou enviado ao Tonico. A sacola continua salva." }))),
      el("div", { class: "dl-folha-rodape" },
        el("button", { type: "button", class: "dl-botao dl-botao-secundario", text: "Voltar ao carrinho", onclick: () => { etapa = "itens"; renderCarrinho(); } }),
        el("button", { type: "button", class: "dl-botao", text: "Continuar comprando", style: "justify-content:center", onclick: () => dialogoCarrinho.close() })));
  }

  // Pagamento online: o servidor cria (ou devolve) o link do pedido; o valor vem do banco, não daqui
  async function abrirPagamento(token) {
    const cfg = window.tonicoDeliveryConfig || {};
    const resp = await fetch(String(cfg.url || "").replace(/\/$/, "") + "/functions/v1/infinitepay-create", {
      method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.publicKey, Authorization: "Bearer " + cfg.publicKey }, body: JSON.stringify({ token }) });
    const d = await resp.json().catch(() => ({}));
    if (!resp.ok || !d.url) throw new Error(d.error || "Não foi possível abrir o pagamento agora.");
    return d.url;
  }
  function caixaPagamentoOnline(r) {
    const msg = el("p", { class: "dl-nota", role: "status", text: "Abrindo o pagamento seguro da InfinitePay…" });
    const botao = el("button", { type: "button", class: "dl-botao dl-botao-laranja", style: "justify-content:center", text: "Pagar agora" });
    const ir = async () => {
      botao.disabled = true; msg.textContent = "Abrindo o pagamento seguro da InfinitePay…";
      try { location.href = await abrirPagamento(r.token); }
      catch (e) { botao.disabled = false; msg.textContent = e.message + " Seu pedido está salvo: tente de novo ou acompanhe pelo link abaixo."; }
    };
    botao.onclick = ir;
    setTimeout(ir, 400);
    return el("div", { class: "dl-pagar" }, el("p", { text: "Total a pagar: " + brl(centavos(r.total)) + ". Pix ou cartão de crédito no checkout da InfinitePay." }), botao, msg);
  }
  function mostrarPronto(r, pedido) {
    const meus = (() => { try { return JSON.parse(localStorage.getItem("tonico-my-orders")) || []; } catch { return []; } })().filter(x => x.token !== r.token);
    meus.unshift({ code: r.code, token: r.token, created_at: new Date().toISOString() });
    try { localStorage.setItem("tonico-my-orders", JSON.stringify(meus.slice(0, 20))); } catch {}
    carrinho = [];
    pedidoEmAndamento = null;
    salvarCarrinho();
    const acompanhar = tonicoSiteUrl("/acompanhar?pedido=" + r.token);
    const semCobranca = r.sem_cobranca === true || centavos(r.total) <= 0;
    const atendimento = "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent("Olá, Tonico! Tenho uma dúvida sobre o pedido " + r.code + ".");
    troca(
      ...cabecalhoCarrinho(semCobranca ? "Pedido confirmado!" : "Pedido registrado!"),
      el("div", { class: "dl-folha-rolagem" },
        el("div", { class: "dl-pronto" },
          el("p", {}, "Código do pedido: ", el("span", { class: "dl-codigo", text: r.code })),
          Number(r.desconto) > 0 ? el("p", { text: (r.beneficio?.nome || "Benefício") + ": − " + brl(centavos(r.desconto)) }) : null,
          semCobranca
            ? el("p", { class: "dl-pago", text: "Não há nada a pagar: sua pipoca do Clube de Amigos está garantida. Avisamos pelo WhatsApp quando o pedido estiver pronto." })
            : PAGAMENTO_ONLINE ? caixaPagamentoOnline(r)
            : el("p", { class: "dl-alerta", style: "margin:0", text: "Total do pedido: " + brl(centavos(r.total)) + ". O pagamento online pela InfinitePay ainda não está liberado nesta versão: o pedido fica aguardando pagamento." }),
          el("a", { class: "dl-botao dl-botao-secundario", href: acompanhar }, "Acompanhar pedido"),
          el("p", { class: "dl-nota", text: pedido.mode === "Entrega" ? deliveryNote : "Avisamos pelo WhatsApp quando o pedido estiver pronto para retirar." }),
          el("a", { class: "dl-link", href: atendimento, target: "_blank", rel: "noopener", text: "Dúvidas? Fale com o Tonico pelo WhatsApp" }))),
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
  for (const b of $$('[data-acao="ver-carrinho"]')) b.onclick = abrirCarrinho;
  for (const b of $$('[data-nav="cupons"]')) b.onclick = abrirCupons;
  for (const a of $$('[data-nav="inicio"]')) a.onclick = e => { e.preventDefault(); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };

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

  async function montarFaixaConta() {
    const sessao = await sessaoCliente();
    // Pedidos: com conta, a lista da Central; sem conta, os pedidos feitos neste aparelho
    for (const a of $$('[data-nav="pedidos"]')) a.href = sessao ? "/minha-conta.html#pedidos" : "/login.html";
    if (!CAMP || !(CAMP.indique || CAMP.recompensas || CAMP.aniversario || CAMP.cupons) || $(".dl-conta")) return;
    const faixa = el("section", { class: "dl-conta", "aria-label": "Sua conta" });
    if (!sessao) {
      faixa.append(el("p", {}, el("strong", { text: "Clube da Pipoca: " }), "crie sua conta ou entre para ver seus pedidos, usar cupons e receber os benefícios do Clube da Pipoca. Também dá para comprar sem conta."),
        el("div", { class: "dl-conta-links" }, el("a", { class: "dl-botao dl-botao-laranja", href: "/login.html?voltar=loja", text: "Entrar" }), el("a", { class: "dl-link", href: "/cadastro.html?voltar=loja", text: "Criar conta" })));
    } else {
      let p = null, c = null, a = null;
      try { [p, c, a] = await Promise.all([rpcCliente("cliente_perfil", {}), rpcCliente("cliente_cupons", {}).catch(() => null), CAMP.indique ? rpcCliente("cliente_amigos", {}).catch(() => null) : null]); } catch { return; }
      contaCupons = c;
      const kit = p.pontos_por_kit || 10, saldo = Math.max(p.saldo || 0, 0), kits = Math.floor(saldo / kit);
      const aniv = c?.aniversario?.estado === "disponivel";
      const nCup = (c?.cupons || []).filter(k => k.disponivel).length + (aniv ? 1 : 0);
      const partes = [];
      if (CAMP.recompensas) partes.push(saldo + (saldo === 1 ? " ponto" : " pontos") + " no Kit Família" + (kits ? " (kit liberado!)" : ""));
      if (a) partes.push(a.saldo + (a.saldo === 1 ? " amigo" : " amigos") + " no Clube de Amigos");
      if (aniv) partes.push("presente de aniversário disponível");
      faixa.append(el("p", {}, el("strong", { text: "Olá, " + String(p.nome || "").split(" ")[0] + "! " }), partes.join(" · ") + "."),
        el("div", { class: "dl-conta-links" },
          a ? el("a", { class: "dl-link", href: "/minha-conta.html#amigos", text: a.maior_disponivel ? "Resgatar minha pipoca" : "Clube de Amigos" }) : null,
          el("a", { class: "dl-link", href: "/minha-conta.html#pontos" + (kits ? "/resgatar" : ""), text: kits ? "Resgatar meu Kit Família" : "Meus pontos" }),
          el("button", { type: "button", class: "dl-link", text: nCup ? "Meus cupons (" + nCup + ")" : "Meus cupons", onclick: abrirCupons })));
    }
    ($(".dl-indique") || $(".dl-categorias")).after(faixa);
  }
  // Clube de Amigos Tonico: banner com as três recompensas (fotos oficiais dos produtos)
  function montarBannerIndique() {
    if (!LOGADO || !CAMP?.indique || $(".dl-indique")) return;
    const niveis = (CAMP.amigos_niveis || []).filter(n => n.disponivel !== false);
    const pct = CAMP.amigo_percentual || 10, teto = CAMP.amigo_teto_centavos || 500, minimo = CAMP.amigo_minimo_centavos || 2500;
    $(".dl-categorias").after(el("section", { class: "dl-indique", "aria-labelledby": "dl-indique-titulo" },
      el("div", { class: "dl-indique-texto" },
        el("p", { class: "dl-indique-marca", text: "Clube de Amigos Tonico" }),
        el("h2", { id: "dl-indique-titulo", text: "Indique, Compartilhe e Ganhe!" }),
        el("p", { class: "dl-indique-slogan", text: "Quanto mais amigos, mais pipoca!" }),
        el("p", { class: "dl-indique-amigo", text: "Seus amigos ganham " + pct + "% de desconto na primeira compra (até " + brl(teto) + ", em pedidos a partir de " + brl(minimo) + ")." }),
        el("a", { class: "dl-botao dl-botao-laranja", href: "/minha-conta.html#amigos" }, el("span", { text: "Convidar amigos" }), el("span", { class: "dl-botao-seta", html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>' }))),
      niveis.length ? el("ul", { class: "dl-indique-niveis" }, niveis.map(n => el("li", {},
        n.imagem ? el("img", { src: n.imagem, alt: "", loading: "lazy", decoding: "async" }) : null,
        el("strong", { text: n.amigos + " amigos" }), el("span", { text: n.nome }), el("em", { text: "Grátis" })))) : null));
  }
  // Pré-visualização só no computador de quem desenvolve: página de teste aberta em localhost.
  // Em qualquer endereço publicado a loja segue o que o servidor responder.
  const PREVIA_LOCAL = TESTE && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

  async function iniciar() {
    let situacao = null;
    try { if (tonicoApi.ready()) situacao = await tonicoApi.rpc("delivery_public_status", {}); } catch {}
    if (!situacao || situacao.visivel !== true) {
      if (!PREVIA_LOCAL) { mostrarEmBreve(); return; }
      $(".dl-pagina").prepend(el("p", { class: "dl-alerta dl-previa-local", role: "note",
        text: "Pré-visualização local de teste: o delivery continua fechado ao público e nenhum pedido é gravado." }));
    }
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
    try { CAMP = await tonicoApi.rpc("delivery_campanhas_publicas", {}); } catch { CAMP = null; }
    LOGADO = Boolean(await sessaoCliente());
    for (const a of $$("[data-so-conta]")) a.hidden = !LOGADO;
    montarBannerIndique();
    montarFaixaConta();
    atualizarBarra();
    medir("view_item_list", C.highlights.filter(id => P[id]).map(id => ({ product_id: id, quantity: 1 })), { item_list_name: C.settings.highlight_title });
    if (ABRIR_CARRINHO && carrinho.length) abrirCarrinho();
    window.tonicoLoja = { carrinho: () => carrinho, totais, calcular, catalogo: () => C, abrirCarrinho, abrirProduto };
  }
  iniciar();
})();
