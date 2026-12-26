// Acompanhar pedido (V4.1). O status, os valores e o pagamento vêm do servidor:
// delivery_pedido_resumo (pelo link do pedido) e, com o pagamento online ligado,
// infinitepay-check-status. Voltar do checkout não marca o pedido como pago.
// O WhatsApp fica só como canal de atendimento.
"use strict";
(() => {
  const $ = (s, b = document) => b.querySelector(s);
  const cfg = window.tonicoDeliveryConfig || {};
  const ONLINE = cfg.pagamentoOnline === true;
  const q = new URLSearchParams(location.search);
  const token = q.get("pedido") || "";
  const tx = q.get("transaction_nsu"), slug = q.get("slug") || q.get("invoice_slug");
  const view = $(".ac-view"), msg = $(".ac-mensagem"), lista = $(".ac-lista");
  const brl = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const quando = d => d ? new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
  function el(tag, attrs = {}, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (k === "html") n.innerHTML = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? "" : v);
    }
    for (const f of filhos.flat()) if (f != null && f !== false) n.append(f);
    return n;
  }
  const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/></svg>';
  const OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  const ZAP = "https://wa.me/" + (cfg.whatsapp || "5512997546986");

  // contador da sacola no topo (a sacola fica guardada neste aparelho)
  try {
    const n = (JSON.parse(localStorage.getItem("tonico-delivery-v2")) || []).reduce((t, l) => t + (Number(l?.quantity) || 0), 0);
    const c = $(".dl-sacola-qtd"); c.textContent = n > 99 ? "99+" : String(n); c.hidden = !n;
    $(".dl-sacola").setAttribute("aria-label", n ? "Abrir a sacola: " + n + (n === 1 ? " item" : " itens") : "Abrir a sacola (vazia)");
  } catch {}

  if (!/^[0-9a-f-]{36}$/i.test(token) || typeof tonicoApi === "undefined" || !tonicoApi.ready()) {
    const meus = (() => { try { return JSON.parse(localStorage.getItem("tonico-my-orders")) || []; } catch { return []; } })();
    $("ul", lista).replaceChildren(...meus.map(m => el("li", {}, el("a", { href: "/acompanhar?pedido=" + encodeURIComponent(m.token) },
      el("span", { class: "ac-lista-ic", html: BAG }), el("span", {}, el("b", { text: "Pedido " + m.code }), el("small", { text: quando(m.created_at) }))))));
    lista.hidden = !meus.length;
    msg.textContent = meus.length ? "" : "Nenhum pedido feito neste aparelho. Use o link do seu pedido ou entre em Minha conta para ver seus pedidos.";
    return;
  }

  let catalogo = null, timer = 0, tentativas = 0, pagamento = null;
  async function chamar(nome, corpo) {
    const r = await fetch(String(cfg.url || "").replace(/\/$/, "") + "/functions/v1/" + nome, { method: "POST",
      headers: { "Content-Type": "application/json", apikey: cfg.publicKey, Authorization: "Bearer " + cfg.publicKey }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Não foi possível conferir agora.");
    return d;
  }
  const passos = modo => modo === "Retirada na loja"
    ? [["recebido", "Pedido recebido"], ["pago", "Pagamento confirmado"], ["preparando", "Em preparo"], ["pronto", "Pronto para retirar"], ["entregue", "Retirado"]]
    : [["recebido", "Pedido recebido"], ["pago", "Pagamento confirmado"], ["preparando", "Em preparo"], ["pronto", "Pronto para a entrega"], ["a_caminho", "A caminho"], ["entregue", "Entregue"]];
  function indice(o) {
    const ordem = { recebido: o.pago ? 1 : 0, aceito: 1, preparando: 2, pronto: 3, a_caminho: 4, entregue: 99 };
    const p = passos(o.mode);
    const i = ordem[o.status] ?? 0;
    return i === 99 ? p.length - 1 : Math.min(i, p.length - 1);
  }
  function rotuloStatus(o, pg) {
    if (o.status === "cancelado") return ["Pedido cancelado", "no"];
    if (o.status === "recebido" && pg?.situacao === "revisao") return ["Pagamento em análise", "al"];
    if (o.status === "recebido" && !o.pago) return ["Aguardando pagamento", "al"];
    if (o.status === "recebido") return ["Pagamento confirmado", "ok"];
    return [passos(o.mode)[indice(o)][1], o.status === "entregue" ? "ok" : "ok"];
  }
  function linhaItem(l) {
    const p = catalogo?.products?.find(x => x.id === l.product_id);
    const det = [];
    if (l.flavor?.name) det.push(l.flavor.name);
    if (typeof l.with_cheese === "boolean" && (l.flavor || l.cheese_included_grams)) det.push(l.with_cheese ? "Com queijo frito" + (l.cheese_included_grams ? " (" + l.cheese_included_grams + " g)" : "") : "Sem queijo");
    for (const c of Array.isArray(l.components) ? l.components : []) det.push((c.quantity > 1 ? c.quantity + " × " : "") + c.name);
    if (l.cheese?.quantity) det.push(l.cheese.quantity + " adicional de queijo (" + l.cheese.grams + " g): + " + brl(l.cheese.total));
    if (l.customer_note) det.push("Obs.: " + l.customer_note);
    return el("li", { class: "ac-item" },
      el("span", { class: "ac-item-foto" }, p?.image ? el("img", { src: p.image, alt: "", loading: "lazy" }) : null),
      el("span", { class: "ac-item-texto" }, el("b", { text: l.name }), det.length ? el("small", { text: det.join(" · ") }) : null, el("span", { class: "ac-item-qtd", text: "Quantidade: " + l.quantity })),
      el("span", { class: "ac-item-valor", text: brl(l.line_total ?? (l.price * l.quantity)) }));
  }
  function caixaPagamento(o) {
    const pg = pagamento?.pagamento || {};
    const caixa = el("section", { class: "ac-card ac-pagamento", "aria-labelledby": "ac-pg-t" });
    const titulo = (t, tipo) => el("h2", { id: "ac-pg-t", class: "ac-pg-titulo " + (tipo || "") }, t);
    if (o.status === "cancelado") {
      caixa.append(titulo("Pedido cancelado", "no"), el("p", { text: o.cancelado_pelo_cliente ? "Você cancelou este pedido antes da confirmação. Se já pagou, fale com a equipe para conferência." : "Este pedido foi cancelado. Se um pagamento foi feito, a equipe confere e devolve." }),
        el("a", { class: "dl-botao dl-botao-laranja", href: "/delivery" }, el("span", { text: "Fazer um novo pedido" })));
      return caixa;
    }
    if (o.sem_cobranca) {
      caixa.append(titulo("Nada a pagar", "ok"), el("p", { text: "Sua pipoca do Clube de Amigos já está garantida." }));
      if (o.cancelavel) caixa.append(el("div", { class: "ac-pg-botoes" }, el("button", { type: "button", class: "dl-botao dl-botao-secundario ac-cancelar", onclick: abrirCancelamento }, el("span", { text: "Cancelar pedido" }))));
      return caixa;
    }
    if ((!ONLINE && o.pago) || pagamento?.pago || pg.situacao === "pago") {
      const det = [pg.metodo === "credit_card" ? "Cartão de crédito" + (pg.parcelas > 1 ? " em " + pg.parcelas + "x" : " à vista") : pg.metodo === "pix" ? "Pix" : o.payment,
        pg.cobrado_centavos ? "valor cobrado " + brl(pg.cobrado_centavos / 100) : ""].filter(Boolean).join(" · ");
      caixa.append(titulo("Pagamento confirmado", "ok"), el("p", { text: det }),
        pg.comprovante && /^https:\/\//.test(pg.comprovante) ? el("a", { class: "dl-link", href: pg.comprovante, target: "_blank", rel: "noopener", text: "Ver comprovante da InfinitePay" }) : document.createTextNode(String()));
      return caixa;
    }
    if (pg.situacao === "revisao") { caixa.append(titulo("Pagamento em análise", "al"), el("p", { text: "Recebemos um aviso de pagamento que a equipe precisa conferir. Se precisar, fale com o Tonico." })); return caixa; }
    const confirmando = tx && tentativas < 24;
    caixa.append(titulo(confirmando ? "Confirmando seu pagamento" : "Aguardando pagamento", "al"),
      el("p", { class: "ac-pg-total" }, "Total a pagar: ", el("b", { text: brl(o.total) })),
      el("p", { class: "ac-nota", text: confirmando ? "Estamos confirmando o pagamento com a InfinitePay. Isso leva poucos segundos." : ONLINE ? "Pix ou cartão de crédito no checkout seguro da InfinitePay. A confirmação é feita pelo servidor." : "O pagamento online pela InfinitePay ainda não está liberado nesta versão." }));
    const botoes = el("div", { class: "ac-pg-botoes" });
    if (ONLINE && !confirmando) {
      const pagar = el("button", { type: "button", class: "dl-botao dl-botao-laranja" }, el("span", { text: "Pagar agora" }));
      const st = el("p", { class: "ac-nota", role: "status" });
      pagar.onclick = async () => { pagar.disabled = true; st.textContent = "Abrindo o pagamento seguro…"; try { const d = await chamar("infinitepay-create", { token }); if (d.url) location.href = d.url; } catch (e) { pagar.disabled = false; st.textContent = e.message; } };
      botoes.append(pagar); caixa.append(botoes, st);
    }
    if (o.cancelavel) {
      const cancelar = el("button", { type: "button", class: "dl-botao dl-botao-secundario ac-cancelar" }, el("span", { text: "Cancelar pedido" }));
      cancelar.onclick = abrirCancelamento;
      botoes.append(cancelar);
      if (!botoes.isConnected) caixa.append(botoes);
    }
    return caixa;
  }
  function abrirCancelamento() {
    const d = $(".ac-confirma"), erro = $(".ac-confirma-erro", d), sim = $('[data-ac="cancelar"]', d);
    erro.textContent = ""; sim.disabled = false;
    $('[data-ac="voltar"]', d).onclick = () => d.close();
    sim.onclick = async () => {
      sim.disabled = true; erro.textContent = "Cancelando…";
      try { await tonicoApi.rpc("delivery_pedido_cancelar", { p_token: token }); d.close(); await carregar(); }
      catch (e) { erro.textContent = e.message; sim.disabled = false; }
    };
    d.showModal();
  }
  function desenhar(o) {
    const [rot, tipo] = rotuloStatus(o, pagamento?.pagamento);
    const p = passos(o.mode), atual = indice(o);
    const linhaTempo = o.status === "cancelado" ? el("p", { class: "ac-nota", text: "O acompanhamento terminou porque o pedido foi cancelado." })
      : el("ol", { class: "ac-tempo" }, p.map(([, nome], i) => el("li", { class: i < atual ? "feito" : i === atual ? "atual" : null, "aria-current": i === atual ? "step" : null },
          el("span", { class: "ac-tempo-ponto", html: i < atual || (i === atual && o.status === "entregue") ? OK : "" }),
          el("span", {}, el("b", { text: nome }), i === 0 ? el("small", { text: quando(o.created_at) }) : i === atual && o.status_updated_at ? el("small", { text: quando(o.status_updated_at) }) : null))));
    const desconto = Number(o.discount) || 0;
    const resumo = el("dl", { class: "ac-resumo" },
      el("div", {}, el("dt", { text: "Subtotal" }), el("dd", { text: brl(o.subtotal) })),
      desconto > 0 ? el("div", { class: "ac-desc" }, el("dt", { text: o.beneficio || "Desconto" }), el("dd", { text: "− " + brl(desconto) })) : null,
      el("div", {}, el("dt", { text: "Frete" }), el("dd", { text: o.mode === "Entrega" ? "Pelo Uber, pago no app" : "Grátis (retirada na loja)" })),
      el("div", { class: "ac-total" }, el("dt", { text: "Total" }), el("dd", { text: brl(o.total) })));
    let uber = null;
    if (o.status === "pronto" && o.mode === "Entrega" && typeof uberBox === "function") {
      uber = uberBox(o.address || "");
      const aviso = uber.querySelector(".uber-notify");
      if (aviso) aviso.href = ZAP + "?text=" + encodeURIComponent("Olá, Tonico! Já pedi o Uber para o pedido " + o.code + ". Motorista/placa: ");
    }
    view.replaceChildren(
      el("section", { class: "ac-topo" },
        el("span", { class: "ac-topo-ic", html: BAG }),
        el("div", {}, el("h1", { text: "Pedido " + o.code }), el("p", { text: "Feito em " + quando(o.created_at) + " · " + (o.mode === "Entrega" ? "Entrega" : "Retirada na loja") + " · " + (o.payment || "") })),
        el("span", { class: "ac-chip " + tipo, text: rot })),
      el("div", { class: "ac-grade" },
        el("div", { class: "ac-coluna" },
          caixaPagamento(o),
          uber ? el("section", { class: "ac-card ac-uber" }, uber) : null,
          el("section", { class: "ac-card", "aria-labelledby": "ac-tempo-t" }, el("h2", { id: "ac-tempo-t", text: "Acompanhamento" }), linhaTempo,
            el("p", { class: "ac-atualizado", text: "Atualizado às " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + ". A página se atualiza sozinha." }))),
        el("div", { class: "ac-coluna" },
          el("section", { class: "ac-card", "aria-labelledby": "ac-itens-t" }, el("h2", { id: "ac-itens-t", text: "Itens do pedido" }),
            el("ul", { class: "ac-itens" }, (o.items || []).map(linhaItem)), resumo),
          el("section", { class: "ac-card ac-ajuda" }, el("h2", { text: "Precisa de ajuda?" }),
            el("p", { text: "Fale com o Tonico pelo WhatsApp para dúvidas sobre o pedido." }),
            el("a", { class: "dl-botao dl-botao-secundario", href: ZAP + "?text=" + encodeURIComponent("Olá, Tonico! Tenho uma dúvida sobre o pedido " + o.code + "."), target: "_blank", rel: "noopener" }, el("span", { text: "Falar no WhatsApp" }))))));
  }
  async function carregar() {
    clearTimeout(timer);
    let o;
    try {
      [o, catalogo] = await Promise.all([tonicoApi.rpc("delivery_pedido_resumo", { p_token: token }), catalogo ? catalogo : tonicoApi.rpc("delivery_catalog", {}).catch(() => null)]);
    } catch (e) { msg.textContent = "Sem conexão no momento. Tentando de novo…"; timer = setTimeout(carregar, 20000); return; }
    if (!o) { msg.textContent = "Pedido não encontrado. Confira o link ou fale com o Tonico no WhatsApp."; view.hidden = true; return; }
    if (ONLINE && !o.sem_cobranca) {
      try {
        if (tx && slug && tentativas === 0) await chamar("infinitepay-check-status", { token, transaction_nsu: tx, slug }).catch(() => null);
        pagamento = await chamar("infinitepay-check-status", { token });
        if (pagamento.pago && !o.pago) o = await tonicoApi.rpc("delivery_pedido_resumo", { p_token: token });
        o.pago = pagamento.pago === true;
      } catch { pagamento = null; }
    }
    msg.textContent = ""; view.hidden = false;
    document.title = "Pedido " + o.code + " | Tonico Pipoqueiro";
    desenhar(o);
    const aguardando = tx && !o.pago && o.status === "recebido" && pagamento?.pagamento?.situacao !== "revisao" && ++tentativas < 24;
    if (aguardando) timer = setTimeout(carregar, 5000);
    else if (!["entregue", "cancelado"].includes(o.status)) timer = setTimeout(carregar, 20000);
  }
  carregar();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !view.hidden) carregar(); });
})();
