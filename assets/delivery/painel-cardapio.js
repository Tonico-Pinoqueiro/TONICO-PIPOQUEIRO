// Painel do Tonico — aba Cardápio do Delivery (preços, custos, estoque, combos e horários).
// Usa a mesma senha do painel de pedidos. Custos e margens só aparecem aqui.
"use strict";
(() => {
  const area = document.querySelector(".admin-cardapio");
  if (!area) return;
  const corpo = area.querySelector(".adm-cardapio-corpo");
  const aviso = area.querySelector(".adm-cardapio-aviso");
  const senha = () => { try { return sessionStorage.getItem("tonico-admin-pass") || ""; } catch { return ""; } };
  const cents = v => Math.round(Number(v || 0) * 100);
  const brl = c => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const num = texto => { const t = String(texto ?? "").trim().replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); return t === "" ? null : Number(t); };
  const fmt = v => v == null ? "" : Number(v).toFixed(2).replace(".", ",");
  const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  let D = null;
  const P = {};

  function el(tag, attrs = {}, ...filhos) {
    const no = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") no.className = v;
      else if (k === "text") no.textContent = v;
      else if (k.startsWith("on")) no.addEventListener(k.slice(2), v);
      else if (k === "value") no.value = v;
      else no.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat()) if (f != null && f !== false) no.append(f);
    return no;
  }
  const exibir = p => p.name + (p.size ? " — " + p.size : "");

  async function rpc(nome, args) {
    const r = await tonicoApi.rpc(nome, { p_password: senha(), ...args });
    if (r && r.error) throw new Error(r.error);
    return r;
  }
  function mensagem(texto, erro = false) {
    aviso.textContent = texto;
    aviso.classList.toggle("adm-erro", erro);
  }

  async function carregar() {
    mensagem("Carregando o cardápio…");
    try {
      D = await rpc("admin_catalog", {});
    } catch (e) {
      mensagem(/function|schema|does not exist/i.test(e.message) ? "O cardápio novo ainda não foi instalado no Supabase (falta executar a migração delivery-catalogo-2026.sql)." : e.message, true);
      return;
    }
    for (const k of Object.keys(P)) delete P[k];
    for (const p of D.products) P[p.id] = p;
    mensagem("");
    render();
  }

  // ---------- Loja ----------
  function blocoLoja() {
    const s = D.settings;
    const modo = el("select", { name: "status_mode" },
      [["auto", "Automático, pelo horário"], ["aberto", "Aberto agora (manual)"], ["fechado", "Fechado agora (manual)"]].map(([v, t]) => el("option", { value: v, selected: s.status_mode === v, text: t })));
    const minimo = el("input", { name: "min_order", inputmode: "decimal", value: fmt(s.min_order) });
    const queijo = el("input", { name: "cheese_max", type: "number", min: "0", max: "20", value: s.cheese_max });
    const destaque = el("select", { name: "highlight_mode" },
      el("option", { value: "manual", selected: s.highlight_mode === "manual", text: "Destaques da loja (escolhidos aqui)" }),
      el("option", { value: "auto", selected: s.highlight_mode === "auto", text: "Mais pedidos (automático pelo histórico)" }));
    const minPedidos = el("input", { name: "highlight_min_orders", type: "number", min: "1", value: s.highlight_min_orders });
    const avisoLoja = el("input", { name: "notice", maxlength: "160", value: s.notice || "", placeholder: "Opcional" });
    const dias = [0, 1, 2, 3, 4, 5, 6].map(d => {
      const h = s.hours?.[d];
      const aberto = el("input", { type: "checkbox", checked: Boolean(h) });
      const abre = el("input", { type: "time", value: h ? h[0] : "08:00" });
      const fecha = el("input", { type: "time", value: h ? h[1] : "22:00" });
      return { d, aberto, abre, fecha, linha: el("div", { class: "adm-dia" }, el("label", {}, aberto, " " + DIAS[d]), abre, el("span", { text: "às" }), fecha) };
    });
    const salvar = el("button", { type: "button", text: "Salvar loja" });
    salvar.onclick = async () => {
      const hours = {};
      for (const x of dias) hours[x.d] = x.aberto.checked ? [x.abre.value, x.fecha.value] : null;
      await executar(salvar, "admin_update_settings", { p_changes: {
        status_mode: modo.value, min_order: num(minimo.value), cheese_max: Number(queijo.value), highlight_mode: destaque.value,
        highlight_min_orders: Number(minPedidos.value), notice: avisoLoja.value, hours } }, "Loja salva.");
    };
    return el("section", { class: "adm-bloco" },
      el("h3", { text: "Loja" }),
      el("p", { class: "adm-status", text: "Status agora: " + (D.open ? "ABERTA" : "FECHADA") + " · Pedidos da loja nova nos últimos 60 dias: " + D.sales_60d }),
      el("div", { class: "adm-grade" },
        el("label", {}, "Status", modo), el("label", {}, "Pedido mínimo (R$)", minimo),
        el("label", {}, "Máximo de porções de queijo por item", queijo),
        el("label", {}, "Seção do topo", destaque), el("label", {}, "Pedidos necessários para 'Mais pedidos' (60 dias)", minPedidos),
        el("label", {}, "Aviso na loja", avisoLoja)),
      el("h4", { text: "Horário dos pedidos" }), el("div", { class: "adm-dias" }, dias.map(x => x.linha)), salvar);
  }

  // ---------- Produtos ----------
  function margem(p) {
    if (p.kind === "combo") return el("span", { class: "adm-margem", text: "Veja a margem no bloco do combo" });
    if (p.cost == null) return el("span", { class: "adm-margem adm-pendente", text: "Custo pendente: margem não calculada" });
    const ganho = cents(p.price) - cents(p.cost);
    const pct = cents(p.price) ? (ganho / cents(p.price) * 100) : 0;
    return el("span", { class: "adm-margem" + (ganho <= 0 ? " adm-erro" : ""), text: "Ganho bruto " + brl(ganho) + " · margem bruta " + pct.toFixed(1).replace(".", ",") + "%" });
  }
  function cartaoProduto(p) {
    const campos = {
      name: el("input", { value: p.name, maxlength: "80" }),
      size: el("input", { value: p.size || "", maxlength: "20", placeholder: "P, M, G, 350 ml…" }),
      description: el("textarea", { rows: "2", maxlength: "200" }),
      price: el("input", { inputmode: "decimal", value: fmt(p.price) }),
      cost: el("input", { inputmode: "decimal", value: fmt(p.cost), placeholder: "pendente" }),
      stock: el("input", { type: "number", min: "0", value: p.stock ?? "", placeholder: "não controlado" }),
      image: el("input", { value: p.image || "", placeholder: "/assets/delivery/foto.webp" }),
      sort: el("input", { type: "number", value: p.sort }),
      featured_sort: el("input", { type: "number", value: p.featured_sort }),
      price_prefix: el("input", { value: p.price_prefix || "", placeholder: "ex.: A partir de" }),
      active: el("input", { type: "checkbox", checked: p.active }),
      available: el("input", { type: "checkbox", checked: p.available }),
      featured: el("input", { type: "checkbox", checked: p.featured }),
      category_id: el("select", {}, D.categories.map(c => el("option", { value: c.id, selected: c.id === p.category_id, text: c.name }))),
    };
    campos.description.value = p.description || "";
    const salvar = el("button", { type: "button", text: "Salvar" });
    salvar.onclick = async () => {
      const mudou = {};
      const texto = k => campos[k].value.trim();
      for (const k of ["name", "size", "description", "image", "price_prefix", "category_id"]) if ((texto(k) || null) !== (p[k] || null)) mudou[k] = texto(k) || null;
      for (const k of ["price", "cost"]) { const v = num(campos[k].value); if (v !== (p[k] == null ? null : Number(p[k]))) mudou[k] = v; }
      if (mudou.price === null) return mensagem("Informe o preço de venda de " + exibir(p) + ".", true);
      const est = campos.stock.value === "" ? null : Number(campos.stock.value);
      if (est !== p.stock) mudou.stock = est;
      for (const k of ["sort", "featured_sort"]) if (Number(campos[k].value) !== p[k]) mudou[k] = Number(campos[k].value);
      for (const k of ["active", "available", "featured"]) if (campos[k].checked !== p[k]) mudou[k] = campos[k].checked;
      if (!Object.keys(mudou).length) return mensagem("Nada mudou em " + exibir(p) + ".");
      await executar(salvar, "admin_update_product", { p_id: p.id, p_changes: mudou }, exibir(p) + " salvo.");
    };
    const foto = p.image ? el("img", { src: p.image, alt: "", class: "adm-foto" }) : el("span", { class: "adm-foto adm-sem-foto", text: "Foto pendente" });
    return el("article", { class: "adm-produto" + (p.active ? "" : " adm-inativo") },
      el("header", {}, foto, el("div", {}, el("strong", { text: exibir(p) }), el("small", { text: "Código: " + p.id + (p.active ? "" : " · INATIVO (não aparece na loja)") }), margem(p))),
      el("div", { class: "adm-grade" },
        el("label", {}, "Nome (sem gramatura)", campos.name), el("label", {}, "Tamanho/volume", campos.size),
        el("label", { class: "adm-largo" }, "Descrição (ex.: Acompanha 60 g de queijo.)", campos.description),
        el("label", {}, "Preço de venda (R$)", campos.price), el("label", {}, "Custo (R$, só o painel vê)", campos.cost),
        el("label", {}, "Estoque (vazio = não controlado)", campos.stock), el("label", {}, "Categoria", campos.category_id),
        el("label", {}, "Foto (arquivo em /assets)", campos.image), el("label", {}, "Texto antes do preço", campos.price_prefix),
        el("label", {}, "Ordem na lista", campos.sort), el("label", {}, "Ordem nos destaques", campos.featured_sort)),
      el("div", { class: "adm-marcas" },
        el("label", {}, campos.active, " Ativo na loja"), el("label", {}, campos.available, " Disponível agora"), el("label", {}, campos.featured, " Destaque")),
      salvar);
  }

  // ---------- Combos ----------
  function combinacoes(combo) {
    const grupos = D.groups.filter(g => g.combo_id === combo.id);
    const fixos = D.combo_items.filter(f => f.combo_id === combo.id);
    let lista = [{ nomes: [], avulso: 0, custo: 0, custoOk: true, acrescimo: 0 }];
    for (const f of fixos) {
      const c = P[f.product_id];
      lista = lista.map(x => ({ ...x, avulso: x.avulso + cents(c.price) * f.quantity, custo: x.custo + cents(c.cost) * f.quantity, custoOk: x.custoOk && c.cost != null }));
    }
    for (const g of grupos) {
      const ops = D.options.filter(o => o.group_id === g.id && o.active && P[o.product_id]?.active);
      const nova = [];
      for (const x of lista) for (const o of ops) {
        const c = P[o.product_id];
        nova.push({ nomes: [...x.nomes, exibir(c)], avulso: x.avulso + cents(c.price), custo: x.custo + cents(c.cost), custoOk: x.custoOk && c.cost != null, acrescimo: x.acrescimo + cents(o.surcharge) });
      }
      lista = nova;
    }
    return lista.map(x => {
      const preco = cents(combo.price) + x.acrescimo;
      return { ...x, preco, economia: x.avulso - preco, ganho: x.custoOk ? preco - x.custo : null };
    });
  }
  function blocoCombo(combo) {
    const grupos = D.groups.filter(g => g.combo_id === combo.id);
    const fixos = D.combo_items.filter(f => f.combo_id === combo.id);
    const comb = combinacoes(combo);
    const semVantagem = comb.filter(x => x.economia <= 0);
    const tabela = el("table", { class: "adm-tabela" },
      el("thead", {}, el("tr", {}, ["Escolhas", "Avulso", "Combo", "Economia do cliente", "Margem bruta estimada"].map(t => el("th", { text: t })))),
      el("tbody", {}, comb.map(x => el("tr", { class: x.economia <= 0 ? "adm-alerta-linha" : "" },
        el("td", { text: x.nomes.join(" + ") || "—" }), el("td", { text: brl(x.avulso) }), el("td", { text: brl(x.preco) }),
        el("td", { text: x.economia > 0 ? brl(x.economia) : "Sem vantagem" }),
        el("td", { text: x.ganho == null ? "Custo pendente" : brl(x.ganho) + " (" + (x.ganho / x.preco * 100).toFixed(1).replace(".", ",") + "%)" })))));
    return el("section", { class: "adm-combo" },
      el("h4", { text: exibir(combo) + " · preço base " + brl(cents(combo.price)) }),
      semVantagem.length ? el("p", { class: "adm-erro", text: "Atenção: em " + semVantagem.length + " combinação(ões) o combo não oferece vantagem em relação aos itens avulsos." }) : null,
      el("p", { text: "Itens fixos: " + (fixos.map(f => (f.quantity > 1 ? f.quantity + " × " : "") + exibir(P[f.product_id])).join(", ") || "nenhum") + ". O preço base do combo é editado no cartão do produto." }),
      grupos.map(g => {
        const ops = D.options.filter(o => o.group_id === g.id);
        const tipo = g.kind === "bebida" ? "bebidas" : "pipoca-doce";
        const candidatos = D.products.filter(p => p.category_id === tipo && !ops.some(o => o.product_id === p.id));
        const novo = el("select", {}, el("option", { value: "", text: "Adicionar opção…" }), candidatos.map(p => el("option", { value: p.id, text: exibir(p) })));
        const novoAcr = el("input", { inputmode: "decimal", value: "0,00", class: "adm-curto", "aria-label": "Acréscimo da nova opção" });
        const add = el("button", { type: "button", text: "Adicionar" });
        add.onclick = async () => { if (!novo.value) return; await executar(add, "admin_add_option", { p_group: g.id, p_product: novo.value, p_surcharge: num(novoAcr.value) || 0 }, "Opção adicionada."); };
        return el("div", { class: "adm-grupo" },
          el("strong", { text: g.title + " (obrigatório, 1 opção)" }),
          el("ul", {}, ops.map(o => {
            const c = P[o.product_id];
            const acr = el("input", { inputmode: "decimal", value: fmt(o.surcharge), class: "adm-curto", "aria-label": "Acréscimo de " + exibir(c) });
            const ativo = el("input", { type: "checkbox", checked: o.active });
            const salvar = el("button", { type: "button", text: "Salvar" });
            salvar.onclick = () => executar(salvar, "admin_update_option", { p_option: o.id, p_changes: { surcharge: num(acr.value) || 0, active: ativo.checked } }, "Opção salva.");
            return el("li", {}, el("span", { text: exibir(c) + " · avulso " + brl(cents(c.price)) + (c.active && c.available ? "" : " · indisponível") }),
              el("label", {}, "Acréscimo R$ ", acr), el("label", {}, ativo, " ativa"), salvar);
          })),
          el("div", { class: "adm-add" }, novo, el("label", {}, "Acréscimo R$ ", novoAcr), add));
      }),
      el("details", {}, el("summary", { text: "Economia e margem de cada combinação (" + comb.length + ")" }), tabela));
  }

  function blocoNovo() {
    const f = {
      id: el("input", { placeholder: "ex.: pipoca-chocolate-m" }), name: el("input", {}), size: el("input", {}), description: el("input", {}),
      price: el("input", { inputmode: "decimal" }),
      category_id: el("select", {}, D.categories.map(c => el("option", { value: c.id, text: c.name }))),
    };
    const criar = el("button", { type: "button", text: "Criar (fica inativo até você ativar)" });
    criar.onclick = () => executar(criar, "admin_create_product", { p_data: { id: f.id.value, name: f.name.value, size: f.size.value, description: f.description.value, price: num(f.price.value), category_id: f.category_id.value } }, "Produto criado como inativo. Confira e ative.");
    return el("details", { class: "adm-bloco" }, el("summary", { text: "Cadastrar produto novo" }),
      el("div", { class: "adm-grade" }, el("label", {}, "Código", f.id), el("label", {}, "Categoria", f.category_id), el("label", {}, "Nome", f.name),
        el("label", {}, "Tamanho/volume", f.size), el("label", {}, "Descrição", f.description), el("label", {}, "Preço (R$)", f.price)), criar);
  }

  async function executar(botao, nome, args, ok) {
    botao.disabled = true;
    try { await rpc(nome, args); mensagem(ok); await carregar(); }
    catch (e) { mensagem(e.message, true); botao.disabled = false; }
  }

  function render() {
    const porCategoria = D.categories.map(c => el("details", { class: "adm-bloco" },
      el("summary", { text: c.name + " (" + D.products.filter(p => p.category_id === c.id).length + ")" }),
      D.products.filter(p => p.category_id === c.id).map(cartaoProduto)));
    const combos = D.products.filter(p => p.kind === "combo");
    const pendentes = D.products.filter(p => p.active && !p.image).map(exibir);
    const semCusto = D.products.filter(p => p.active && p.kind !== "combo" && p.cost == null).map(exibir);
    corpo.replaceChildren(
      el("div", { class: "adm-resumo" },
        el("p", { text: D.products.filter(p => p.active).length + " itens ativos · " + combos.length + " combos." }),
        pendentes.length ? el("p", { text: "Fotos pendentes (" + pendentes.length + "): " + pendentes.join(", ") + "." }) : null,
        semCusto.length ? el("p", { text: "Custos pendentes (" + semCusto.length + "): " + semCusto.join(", ") + ". Sem custo, a margem não é calculada." }) : null),
      blocoLoja(),
      el("section", { class: "adm-bloco" }, el("h3", { text: "Combos: opções, acréscimos e economia" }), combos.map(blocoCombo)),
      el("h3", { text: "Produtos por categoria" }), porCategoria, blocoNovo());
  }

  area.addEventListener("toggle", () => { if (area.open && !D) carregar(); });
  area.querySelector(".adm-recarregar").onclick = carregar;
})();
