// Painel do Tonico – Clube Pipoca — Estoque, compras e ficha técnica.
// Usa a mesma senha do painel. Nada daqui aparece no site ou na loja.
"use strict";
(() => {
  const area = document.querySelector(".admin-estoque");
  if (!area) return;
  const corpo = area.querySelector(".est-corpo");
  const aviso = area.querySelector(".est-aviso");
  const senha = () => { try { return sessionStorage.getItem("tonico-admin-pass") || ""; } catch { return ""; } };
  const num = texto => { const t = String(texto ?? "").trim().replace(/\s/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); return t === "" ? null : Number(t); };
  const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const n = (v, casas = 3) => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: casas });
  const dec = (v, casas = 2) => v == null ? "" : Number(v).toFixed(casas).replace(".", ",");
  const UNID = { kg: "kg", L: "L", un: "un." };
  const FICHA_UN = { kg: ["g", 1000], L: ["ml", 1000], un: ["un.", 1] };
  let D = null;
  let rascunho = null; // linhas da compra em edição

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
  const item = id => D.items.find(i => i.id === id);
  const produto = id => D.products.find(p => p.id === id);
  const ficha = pid => D.recipes.filter(r => r.product_id === pid);

  async function rpc(nome, args) {
    const r = await tonicoApi.rpc(nome, { p_password: senha(), ...args });
    if (r && r.error) throw new Error(r.error);
    return r;
  }
  function mensagem(texto, erro = false) {
    aviso.textContent = texto;
    aviso.classList.toggle("adm-erro", erro);
  }
  async function carregar(manterMsg = false) {
    if (!manterMsg) mensagem("Carregando o estoque…");
    try { D = await rpc("admin_stock", {}); }
    catch (e) {
      mensagem(/function|schema|does not exist|404/i.test(e.message) ? "O estoque ainda não foi instalado no Supabase (falta executar a migração delivery-estoque-2026-12-21.sql)." : e.message, true);
      return;
    }
    if (!manterMsg) mensagem("");
    render();
  }
  async function executar(botao, nome, args, ok) {
    botao.disabled = true;
    try { await rpc(nome, args); mensagem(ok); await carregar(true); return true; }
    catch (e) { mensagem(e.message, true); botao.disabled = false; return false; }
  }

  // ---------- custo pela ficha ----------
  function custoFicha(pid, comQueijo) {
    const p = produto(pid);
    let total = 0, pendente = [];
    for (const r of ficha(pid)) {
      const it = item(r.item_id);
      if (!it || it.avg_cost == null) { pendente.push(it ? it.name : r.item_id); continue; }
      total += Number(r.qty) * Number(it.avg_cost);
    }
    if (comQueijo && p?.cheese_free_grams) {
      const q = item("queijo");
      if (!q || q.avg_cost == null) pendente.push("Queijo");
      else total += p.cheese_free_grams / 1000 * Number(q.avg_cost);
    }
    return { total, pendente: [...new Set(pendente)] };
  }
  const textoCusto = c => c.pendente.length ? brl(c.total) + " + pendente" : brl(c.total);
  function margem(preco, c) {
    if (c.pendente.length) return el("span", { class: "adm-pendente", text: "custo pendente: " + c.pendente.join(", ") });
    const g = Number(preco) - c.total;
    return el("span", { class: g <= 0 ? "adm-erro" : "est-ok", text: brl(g) + " (" + (Number(preco) ? (g / Number(preco) * 100).toFixed(1).replace(".", ",") : "0") + "%)" });
  }

  // ---------- resumo ----------
  function blocoResumo() {
    const repor = D.items.filter(i => i.active && i.min_qty != null && Number(i.qty) < Number(i.min_qty));
    const negativos = D.items.filter(i => i.active && Number(i.qty) < 0);
    const semCusto = D.items.filter(i => i.active && i.avg_cost == null);
    const pipocas = D.products.filter(p => p.active && p.flavor_ok);
    const fichaIncompleta = pipocas.filter(p => !["milho", "oleo", "sal"].every(k => ficha(p.id).some(r => r.item_id === k)));
    const parado = D.items.reduce((s, i) => s + Math.max(Number(i.qty), 0) * Number(i.avg_cost || 0), 0);
    const linhas = [
      repor.length ? el("li", { class: "adm-erro", text: "Repor (" + repor.length + "): " + repor.map(i => i.name + " " + n(i.qty) + " " + UNID[i.unit]).join(", ") + "." }) : null,
      negativos.length ? el("li", { class: "adm-erro", text: "Estoque negativo, confira a contagem: " + negativos.map(i => i.name).join(", ") + "." }) : null,
      semCusto.length ? el("li", { class: "adm-pendente", text: "Custo médio pendente (" + semCusto.length + "): " + semCusto.map(i => i.name).join(", ") + ". Registre uma compra ou digite o custo." }) : null,
      fichaIncompleta.length ? el("li", { class: "adm-pendente", text: "Ficha sem milho, óleo ou sal (" + fichaIncompleta.length + "): " + fichaIncompleta.map(p => p.name.replace(/^Pipoca\s+/, "")).join(", ") + "." }) : null,
    ].filter(Boolean);
    return el("div", { class: "adm-resumo" },
      el("p", { text: "Valor parado em estoque, pelo custo médio: " + brl(parado) + ". Os itens saem do estoque quando o pedido é aceito e voltam se ele for cancelado." }),
      linhas.length ? el("ul", { class: "est-alertas" }, linhas) : el("p", { class: "est-ok", text: "Nenhum alerta de estoque." }));
  }

  // ---------- estoque de insumos e embalagens ----------
  function linhaItem(i) {
    const u = UNID[i.unit];
    const qtd = el("input", { inputmode: "decimal", value: dec(i.qty, i.unit === "un" ? 0 : 3), "aria-label": "Em estoque de " + i.name + " (" + u + ")" });
    const min = el("input", { inputmode: "decimal", value: dec(i.min_qty, i.unit === "un" ? 0 : 3), placeholder: "sem alerta", "aria-label": "Estoque mínimo de " + i.name });
    const custo = el("input", { inputmode: "decimal", value: i.avg_cost == null ? "" : dec(i.avg_cost, 2), placeholder: "pendente", "aria-label": "Custo médio de " + i.name + " em reais por " + u });
    const salvar = el("button", { type: "button", text: "Salvar" });
    salvar.onclick = () => {
      const mudou = {};
      const q = num(qtd.value), m = num(min.value), c = num(custo.value);
      if (q == null || Number.isNaN(q) || q < 0) return mensagem("Informe quanto tem de " + i.name + " (zero ou mais).", true);
      if (m != null && (Number.isNaN(m) || m < 0)) return mensagem("Confira o mínimo de " + i.name + ".", true);
      if (c != null && (Number.isNaN(c) || c < 0)) return mensagem("Confira o custo médio de " + i.name + ".", true);
      if (Math.abs(q - Number(i.qty)) > 1e-9) mudou.qty = q;
      if ((m ?? null) !== (i.min_qty == null ? null : Number(i.min_qty))) mudou.min_qty = m;
      if (c == null ? i.avg_cost != null : (i.avg_cost == null || Math.abs(c - Number(i.avg_cost)) >= 0.005)) mudou.avg_cost = c;
      if (!Object.keys(mudou).length) return mensagem("Nada mudou em " + i.name + ".");
      executar(salvar, "admin_stock_item_save", { p_id: i.id, p_changes: mudou }, i.name + " salvo.");
    };
    const st = Number(i.qty) < 0 ? ["adm-erro", "Negativo"] : (i.min_qty != null && Number(i.qty) < Number(i.min_qty)) ? ["adm-erro", "Repor"] : ["est-ok", "Ok"];
    return el("tr", {},
      el("th", { scope: "row" }, i.name, el("small", { text: i.kind === "embalagem" ? "embalagem · " + u : "insumo · " + u })),
      el("td", {}, qtd), el("td", {}, min), el("td", {}, custo),
      el("td", { class: "est-num", text: brl(Math.max(Number(i.qty), 0) * Number(i.avg_cost || 0)) }),
      el("td", {}, el("span", { class: "est-st " + st[0], text: st[1] })),
      el("td", {}, salvar));
  }
  function tabelaItens(lista, titulo) {
    return el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": titulo },
      el("table", { class: "adm-tabela est-tabela" },
        el("caption", { text: titulo }),
        el("thead", {}, el("tr", {}, ["Item", "Em estoque", "Mínimo", "Custo médio (R$ por unidade)", "Valor parado", "Situação", ""].map(t => el("th", { scope: "col", text: t })))),
        el("tbody", {}, lista.map(linhaItem))));
  }
  function blocoNovoItem() {
    const nome = el("input", { maxlength: "60", placeholder: "ex.: Açúcar" });
    const tipo = el("select", {}, el("option", { value: "insumo", text: "Insumo" }), el("option", { value: "embalagem", text: "Embalagem" }));
    const un = el("select", {}, el("option", { value: "kg", text: "kg" }), el("option", { value: "L", text: "litros" }), el("option", { value: "un", text: "unidades" }));
    const criar = el("button", { type: "button", text: "Criar item" });
    criar.onclick = () => executar(criar, "admin_stock_item_create", { p_data: { name: nome.value, kind: tipo.value, unit: un.value } }, "Item criado. Informe a quantidade e o custo.");
    return el("details", { class: "est-sub" }, el("summary", { text: "Cadastrar outro item de estoque" }),
      el("div", { class: "adm-grade" }, el("label", {}, "Nome", nome), el("label", {}, "Tipo", tipo), el("label", {}, "Unidade", un)), criar);
  }

  // ---------- bebidas e outros produtos prontos (estoque em unidades no cardápio) ----------
  function prontos() { return D.products.filter(p => p.active && p.kind !== "combo" && !p.flavor_ok && !ficha(p.id).length); }
  function blocoProntos() {
    const lista = prontos();
    if (!lista.length) return null;
    return el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": "Bebidas e produtos prontos" },
      el("table", { class: "adm-tabela est-tabela" },
        el("caption", { text: "Bebidas e produtos prontos (estoque em unidades; ao zerar, aparece esgotado na loja)" }),
        el("thead", {}, el("tr", {}, ["Produto", "Em estoque", "Custo médio (R$)", "Preço", "Margem bruta", "Vendidos 30 dias", ""].map(t => el("th", { scope: "col", text: t })))),
        el("tbody", {}, lista.map(p => {
          const est = el("input", { type: "number", min: "0", step: "1", value: p.stock ?? "", placeholder: "não controlado", "aria-label": "Estoque de " + exibir(p) });
          const custo = el("input", { inputmode: "decimal", value: dec(p.cost), placeholder: "pendente", "aria-label": "Custo médio de " + exibir(p) });
          const salvar = el("button", { type: "button", text: "Salvar" });
          salvar.onclick = () => {
            const mudou = {};
            const e = est.value === "" ? null : Number(est.value), c = num(custo.value);
            if (e != null && (!Number.isInteger(e) || e < 0)) return mensagem("O estoque de " + exibir(p) + " é em unidades inteiras.", true);
            if (c != null && (Number.isNaN(c) || c < 0)) return mensagem("Confira o custo de " + exibir(p) + ".", true);
            if (e !== p.stock) mudou.stock = e;
            if (c !== (p.cost == null ? null : Number(p.cost))) mudou.cost = c;
            if (!Object.keys(mudou).length) return mensagem("Nada mudou em " + exibir(p) + ".");
            executar(salvar, "admin_update_product", { p_id: p.id, p_changes: mudou }, exibir(p) + " salvo.");
          };
          return el("tr", {}, el("th", { scope: "row", text: exibir(p) }), el("td", {}, est), el("td", {}, custo),
            el("td", { class: "est-num", text: brl(p.price) }),
            el("td", {}, margem(p.price, { total: Number(p.cost || 0), pendente: p.cost == null ? ["custo"] : [] })),
            el("td", { class: "est-num", text: String(D.sold_30d[p.id] || 0) }), el("td", {}, salvar));
        }))));
  }

  // ---------- ficha técnica ----------
  function editorFicha(p) {
    const ordem = id => D.items.findIndex(i => i.id === id);
    const linhas = new Map(ficha(p.id).sort((x, y) => ordem(x.item_id) - ordem(y.item_id)).map(r => [r.item_id, Number(r.qty)]));
    const caixa = el("div", { class: "est-ficha" });
    const desenhar = () => {
      const custoAoVivo = () => {
        let t = 0, pend = false;
        for (const [k, q] of linhas) { const it = item(k); if (it.avg_cost == null) pend = true; else t += q * Number(it.avg_cost); }
        return (pend ? "Custo da ficha (sem queijo): " + brl(t) + " + itens com custo pendente" : "Custo da ficha (sem queijo): " + brl(t));
      };
      const total = el("p", { class: "est-ok", text: custoAoVivo() });
      const tabela = el("table", { class: "adm-tabela" },
        el("caption", { text: "Ficha técnica de " + exibir(p) + " (uma unidade)" }),
        el("thead", {}, el("tr", {}, ["Item", "Quantidade", "Custo médio", "Custo na unidade", ""].map(t => el("th", { scope: "col", text: t })))),
        el("tbody", {}, [...linhas].map(([k, q]) => {
          const it = item(k), [u, f] = FICHA_UN[it.unit];
          const valor = el("td", { class: "est-num", text: it.avg_cost == null ? "pendente" : brl(q * Number(it.avg_cost)) });
          const inp = el("input", { inputmode: "decimal", value: String(Math.round(q * f * 1000) / 1000).replace(".", ","), "aria-label": "Quantidade de " + it.name + " em " + u });
          inp.oninput = () => { const v = num(inp.value); if (v != null && v >= 0) { linhas.set(k, v / f); valor.textContent = it.avg_cost == null ? "pendente" : brl(v / f * Number(it.avg_cost)); total.textContent = custoAoVivo(); } };
          const tirar = el("button", { type: "button", class: "est-link", text: "Tirar", "aria-label": "Tirar " + it.name + " da ficha" });
          tirar.onclick = () => { linhas.delete(k); desenhar(); };
          return el("tr", {}, el("th", { scope: "row", text: it.name }), el("td", {}, el("span", { class: "est-com-un" }, inp, " " + u)),
            el("td", { class: "est-num", text: it.avg_cost == null ? "pendente" : brl(it.avg_cost) + "/" + UNID[it.unit] }), valor, el("td", {}, tirar));
        })));
      const faltam = D.items.filter(i => i.active && !linhas.has(i.id));
      const novo = el("select", { "aria-label": "Item para adicionar à ficha" }, el("option", { value: "", text: "Adicionar item à ficha…" }), faltam.map(i => el("option", { value: i.id, text: i.name })));
      novo.onchange = () => { if (novo.value) { linhas.set(novo.value, 0); desenhar(); } };
      const salvar = el("button", { type: "button", text: "Salvar ficha" });
      salvar.onclick = () => {
        const out = {};
        for (const [k, q] of linhas) { if (Number.isNaN(q) || q < 0) return mensagem("Confira as quantidades da ficha.", true); out[k] = String(Math.round(q * 10000) / 10000); }
        executar(salvar, "admin_recipe_save", { p_product: p.id, p_lines: out }, "Ficha de " + exibir(p) + " salva.");
      };
      caixa.replaceChildren(
        el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": "Ficha técnica de " + exibir(p) }, tabela),
        p.cheese_free_grams ? el("p", { class: "est-nota", text: "Queijo frito incluso: " + p.cheese_free_grams + " g, só quando o cliente escolhe \"com queijo\". Essa gramatura é a do cardápio (o cliente vê); por isso não se edita aqui." }) : null,
        p.flavor_ok ? el("p", { class: "est-nota", text: "Salgada, caramelo e meio a meio usam a mesma ficha. Se o caramelo usar algum item que você compra, cadastre o item e me avise para separar por sabor." }) : null,
        total, el("div", { class: "adm-add" }, novo, salvar));
    };
    desenhar();
    return caixa;
  }
  function blocoFichas() {
    const lista = D.products.filter(p => p.active && (p.flavor_ok || ficha(p.id).length));
    return el("div", {},
      el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": "Custo e margem por produto" },
        el("table", { class: "adm-tabela est-tabela" },
          el("caption", { text: "Custo pela ficha técnica e margem bruta por unidade" }),
          el("thead", {}, el("tr", {}, ["Produto", "Preço", "Custo sem queijo", "Margem sem queijo", "Custo com queijo", "Margem com queijo", "Vendidos 30 dias"].map(t => el("th", { scope: "col", text: t })))),
          el("tbody", {}, lista.map(p => {
            const sq = custoFicha(p.id, false), cq = p.cheese_free_grams ? custoFicha(p.id, true) : null;
            return el("tr", {}, el("th", { scope: "row", text: exibir(p) }), el("td", { class: "est-num", text: brl(p.price) }),
              el("td", { class: "est-num", text: textoCusto(sq) }), el("td", {}, margem(p.price, sq)),
              el("td", { class: "est-num", text: cq ? textoCusto(cq) : "—" }), el("td", {}, cq ? margem(p.price, cq) : "—"),
              el("td", { class: "est-num", text: String(D.sold_30d[p.id] || 0) }));
          })))),
      lista.map(p => el("details", { class: "est-sub" }, el("summary", { text: "Ficha técnica: " + exibir(p) + " (" + ficha(p.id).length + (ficha(p.id).length === 1 ? " item)" : " itens)") }), editorFicha(p))));
  }

  // ---------- compras ----------
  function opcoesCompra() {
    return [
      ...D.items.filter(i => i.active).map(i => ({ v: "i:" + i.id, t: i.name + " (" + UNID[i.unit] + ")", un: UNID[i.unit], est: i.qty, custo: i.avg_cost })),
      ...prontos().map(p => ({ v: "p:" + p.id, t: exibir(p) + " (un.)", un: "un.", est: p.stock, custo: p.cost })),
    ];
  }
  function blocoCompra() {
    const ops = opcoesCompra();
    if (!rascunho) rascunho = { fornecedor: "", data: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), linhas: [{ v: "", q: "", pago: "" }] };
    const R = rascunho;
    const fornecedor = el("input", { maxlength: "80", value: R.fornecedor, placeholder: "Opcional", autocomplete: "off" });
    fornecedor.oninput = () => { R.fornecedor = fornecedor.value; };
    const data = el("input", { type: "date", value: R.data });
    data.oninput = () => { R.data = data.value; };
    const totalEl = el("strong", {});
    const atualizarTotal = () => { totalEl.textContent = brl(R.linhas.reduce((s, l) => s + (num(l.pago) || 0), 0)); };
    const lista = el("div", { class: "est-linhas" });
    const desenhar = () => {
      lista.replaceChildren(...R.linhas.map((l, k) => {
        const sel = el("select", { "aria-label": "Item " + (k + 1) }, el("option", { value: "", text: "Escolha o item…" }), ops.map(o => el("option", { value: o.v, selected: o.v === l.v, text: o.t })));
        const q = el("input", { inputmode: "decimal", value: l.q, "aria-label": "Quantidade do item " + (k + 1) });
        const pago = el("input", { inputmode: "decimal", value: l.pago, "aria-label": "Valor pago no item " + (k + 1) + " em reais" });
        const info = el("small", { class: "est-nota" });
        const calc = () => {
          const o = ops.find(x => x.v === l.v), qq = num(l.q), pp = num(l.pago);
          if (!o) { info.textContent = ""; return; }
          let t = "Em estoque: " + n(o.est ?? 0) + " " + o.un + " · custo médio atual " + (o.custo == null ? "pendente" : brl(o.custo));
          if (qq > 0 && pp != null && pp >= 0) {
            const base = Math.max(Number(o.est || 0), 0);
            const novo = o.custo == null || base === 0 ? pp / qq : (base * Number(o.custo) + pp) / (base + qq);
            t += " · nesta compra " + brl(pp / qq) + "/" + o.un + " · novo custo médio " + brl(novo);
          }
          info.textContent = t;
        };
        sel.onchange = () => { l.v = sel.value; calc(); };
        q.oninput = () => { l.q = q.value; calc(); };
        pago.oninput = () => { l.pago = pago.value; calc(); atualizarTotal(); };
        const rm = el("button", { type: "button", class: "est-link", text: "Remover", "aria-label": "Remover item " + (k + 1) });
        rm.onclick = () => { R.linhas.splice(k, 1); if (!R.linhas.length) R.linhas.push({ v: "", q: "", pago: "" }); desenhar(); atualizarTotal(); };
        calc();
        return el("div", { class: "est-linha" },
          el("label", {}, "Item", sel), el("label", {}, "Quantidade", q), el("label", {}, "Valor pago (R$)", pago), rm, info);
      }));
    };
    desenhar(); atualizarTotal();
    const mais = el("button", { type: "button", class: "est-secundario", text: "Adicionar outro item" });
    mais.onclick = () => { R.linhas.push({ v: "", q: "", pago: "" }); desenhar(); };
    const salvar = el("button", { type: "button", text: "Salvar entrada no estoque" });
    salvar.onclick = async () => {
      const linhas = [];
      for (const [k, l] of R.linhas.entries()) {
        if (!l.v && !l.q && !l.pago) continue;
        const q = num(l.q), p = num(l.pago);
        if (!l.v) return mensagem("Escolha o item da linha " + (k + 1) + ".", true);
        if (!(q > 0)) return mensagem("Informe a quantidade da linha " + (k + 1) + ".", true);
        if (p == null || Number.isNaN(p) || p < 0) return mensagem("Informe o valor pago na linha " + (k + 1) + ".", true);
        if (l.v.startsWith("p:") && !Number.isInteger(q)) return mensagem("Bebidas e produtos prontos entram em unidades inteiras (linha " + (k + 1) + ").", true);
        linhas.push(l.v.startsWith("i:") ? { item_id: l.v.slice(2), qty: q, paid: p } : { product_id: l.v.slice(2), qty: q, paid: p });
      }
      if (!linhas.length) return mensagem("Adicione pelo menos um item à compra.", true);
      const ok = await executar(salvar, "admin_purchase_add", { p_data: { supplier: R.fornecedor, date: R.data, lines: linhas } }, "Compra salva: estoque e custo médio atualizados.");
      if (ok) { rascunho = null; render(); }
    };
    return el("div", { class: "est-compra" },
      el("div", { class: "adm-grade" }, el("label", {}, "Fornecedor", fornecedor), el("label", {}, "Data da compra", data)),
      lista, el("div", { class: "adm-add" }, mais),
      el("p", { class: "est-total" }, "Total pago: ", totalEl),
      el("p", { class: "est-nota", text: "Ao salvar, a quantidade entra no estoque e o custo médio de cada item é recalculado com o valor pago." }),
      salvar);
  }
  function nomeLinha(l) { return l.item_id ? (item(l.item_id)?.name || l.item_id) : (produto(l.product_id) ? exibir(produto(l.product_id)) : l.product_id); }
  function unLinha(l) { return l.item_id ? UNID[item(l.item_id)?.unit] || "" : "un."; }
  function blocoHistorico() {
    const MOT = { compra: "Compra", pedido: "Pedido aceito", cancelamento: "Pedido cancelado", ajuste: "Ajuste manual" };
    const dataBR = d => new Date(d + (String(d).length === 10 ? "T12:00:00" : "")).toLocaleDateString("pt-BR");
    return el("div", {},
      el("details", { class: "est-sub" }, el("summary", { text: "Histórico de compras (" + D.purchases.length + ")" }),
        D.purchases.length ? el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": "Histórico de compras" },
          el("table", { class: "adm-tabela" },
            el("thead", {}, el("tr", {}, ["Data", "Fornecedor", "Itens", "Total"].map(t => el("th", { scope: "col", text: t })))),
            el("tbody", {}, D.purchases.map(c => el("tr", {}, el("td", { text: dataBR(c.purchased_on) }), el("td", { text: c.supplier || "—" }),
              el("td", { text: (c.lines || []).map(l => nomeLinha(l) + " " + n(l.qty) + " " + unLinha(l) + " (" + brl(l.paid) + ")").join("; ") }),
              el("td", { class: "est-num", text: brl(c.total) }))))))
          : el("p", { text: "Nenhuma compra registrada ainda." })),
      el("details", { class: "est-sub" }, el("summary", { text: "Últimas movimentações (" + D.moves.length + ")" }),
        D.moves.length ? el("div", { class: "est-rolagem", tabindex: "0", role: "region", "aria-label": "Últimas movimentações" },
          el("table", { class: "adm-tabela" },
            el("thead", {}, el("tr", {}, ["Quando", "Item", "Motivo", "Quantidade", "Fica", "Custo médio"].map(t => el("th", { scope: "col", text: t })))),
            el("tbody", {}, D.moves.map(m => el("tr", {},
              el("td", { text: new Date(m.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) }),
              el("td", { text: nomeLinha(m) }), el("td", { text: MOT[m.reason] + (m.note ? " · " + m.note : "") }),
              el("td", { class: "est-num", text: (Number(m.delta) > 0 ? "+" : "") + n(m.delta) + " " + unLinha(m) }),
              el("td", { class: "est-num", text: m.qty_after == null ? "" : n(m.qty_after) }),
              el("td", { class: "est-num", text: m.cost_after == null ? "" : (m.cost_before != null && Number(m.cost_before) !== Number(m.cost_after) ? brl(m.cost_before) + " → " : "") + brl(m.cost_after) }))))))
          : el("p", { text: "Nenhuma movimentação ainda." })));
  }

  function render() {
    const abertos = [...corpo.querySelectorAll("details[open] > summary")].map(s => s.textContent.replace(/\s*\(\d+.*$/, ""));
    corpo.replaceChildren(
      blocoResumo(),
      el("section", { class: "adm-bloco" }, el("h3", { text: "Estoque e custo médio" }),
        el("p", { class: "est-nota", text: "Digite a quantidade contada, o mínimo para alerta e o custo médio, e clique em Salvar na linha. Cada ajuste fica registrado nas movimentações." }),
        tabelaItens(D.items.filter(i => i.active && i.kind === "insumo"), "Insumos"),
        tabelaItens(D.items.filter(i => i.active && i.kind === "embalagem"), "Embalagens"),
        blocoProntos(), blocoNovoItem()),
      el("section", { class: "adm-bloco" }, el("h3", { text: "Registrar compra" }), blocoCompra()),
      el("section", { class: "adm-bloco" }, el("h3", { text: "Ficha técnica, custo e margem" }), blocoFichas()),
      el("section", { class: "adm-bloco" }, el("h3", { text: "Histórico" }), blocoHistorico()));
    for (const s of corpo.querySelectorAll("details > summary")) if (abertos.includes(s.textContent.replace(/\s*\(\d+.*$/, ""))) s.parentElement.open = true;
  }

  area.addEventListener("toggle", () => { if (area.open && !D) carregar(); });
  area.querySelector(".est-recarregar").onclick = () => carregar();
})();
