"use strict";
const whatsapp = "https://wa.me/5512997546986";

// Pedido salvo no aparelho (compartilhado por todas as páginas)
const tonicoCart = (() => {
  const key = "tonico-delivery-cart";
  const listeners = new Set();
  const valid = line => line && typeof line.name === "string" && typeof line.note === "string" && Number.isInteger(line.quantity) && line.quantity > 0;
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? sessionStorage.getItem(key));
      return Array.isArray(saved) ? saved.filter(valid) : [];
    } catch { return []; }
  }
  const items = load();
  const notify = () => listeners.forEach(listener => listener());
  window.addEventListener("storage", event => {
    if (event.key !== key) return;
    items.splice(0, items.length, ...load());
    notify();
  });
  return {
    items,
    count: () => items.reduce((total, line) => total + line.quantity, 0),
    subscribe: listener => listeners.add(listener),
    commit() {
      try {
        if (items.length) localStorage.setItem(key, JSON.stringify(items));
        else localStorage.removeItem(key);
        sessionStorage.removeItem(key);
      } catch {}
      notify();
    },
    whatsappLink() {
      const lines = items.map(line => "• " + line.quantity + " × " + line.name + (line.note ? " (" + line.note + ")" : ""));
      return whatsapp + "?text=" + encodeURIComponent("Olá, Tonico! Quero fazer este pedido pelo Delivery:\n\n" + lines.join("\n") + "\n\nPode me confirmar valores e disponibilidade?");
    },
  };
})();

// Conexão com o banco do Delivery (Supabase) e dados salvos no aparelho
const tonicoApi = {
  config: () => window.tonicoDeliveryConfig || {},
  ready() {
    const config = this.config();
    return Boolean(config.url && config.publicKey);
  },
  async rpc(name, args) {
    const config = this.config();
    let response;
    try {
      response = await fetch(config.url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
        method: "POST",
        headers: { apikey: config.publicKey, "Content-Type": "application/json" },
        body: JSON.stringify(args),
      });
    } catch {
      throw Object.assign(new Error("Sem conexão com o servidor."), { network: true });
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw Object.assign(new Error(data?.message || "Não foi possível registrar agora."), { network: response.status >= 500 });
    return data;
  },
};
const tonicoStore = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  },
};
const tonicoStatus = {
  recebido: "Pedido recebido",
  aceito: "Pedido aceito",
  preparando: "Preparando",
  a_caminho: "A caminho",
  entregue: "Entregue",
  cancelado: "Cancelado",
};
const tonicoStatusFor = (status, mode) => mode === "Retirada na loja"
  ? ({ a_caminho: "Pronto para retirar", entregue: "Retirado" }[status] || tonicoStatus[status])
  : tonicoStatus[status];
const formatPhone = digits => {
  const d = String(digits).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  if (d.length === 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
  return d;
};
async function copyText(text, button) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    document.body.append(field);
    field.select();
    document.execCommand("copy");
    field.remove();
  }
  if (button) {
    const label = button.textContent;
    button.textContent = "Copiado ✓";
    setTimeout(() => { button.textContent = label; }, 1800);
  }
}
function paymentBox(payment) {
  const config = tonicoApi.config();
  const box = document.createElement("div");
  box.className = "pay-box";
  const title = document.createElement("h3");
  const info = document.createElement("p");
  const note = document.createElement("p");
  note.className = "pay-note";
  box.append(title, info);
  if (payment === "Pix") {
    title.textContent = "Pagamento por Pix";
    info.textContent = "Chave Pix" + (config.pixKeyType ? " (" + config.pixKeyType + ")" : "") + ": ";
    const key = document.createElement("strong");
    key.textContent = config.pixKeyLabel || config.pixKey || "enviada pelo Tonico no WhatsApp";
    info.append(key);
    if (config.pixKey) {
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "pay-copy";
      copy.textContent = "Copiar chave Pix";
      copy.onclick = () => copyText(config.pixKey, copy);
      box.append(copy);
    }
    note.textContent = "Pague depois que o Tonico confirmar o valor total no WhatsApp" + (config.pixName ? " · Favorecido: " + config.pixName : "") + ".";
  } else {
    title.textContent = "Cartão de débito";
    if (config.debitPaymentLink) {
      info.textContent = "Pagamento online e seguro pelo link do Tonico.";
      const link = document.createElement("a");
      link.className = "pay-link";
      link.href = config.debitPaymentLink;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = "Pagar com cartão de débito";
      box.append(link);
      note.textContent = "Use o link depois que o Tonico confirmar o valor total no WhatsApp.";
    } else {
      info.textContent = "O Tonico envia o link de pagamento no cartão de débito pelo WhatsApp, junto com o valor total.";
    }
  }
  box.append(note);
  return box;
}

const orderButtons = document.querySelectorAll(".shop-order");
if (orderButtons.length) {
  const drawer = document.createElement("dialog");
  drawer.className = "order-drawer";
  drawer.setAttribute("aria-labelledby", "order-drawer-title");
  drawer.innerHTML = '<div class="order-drawer-head"><h2 id="order-drawer-title">Meu pedido</h2><button type="button" class="order-drawer-close" aria-label="Fechar meu pedido">×</button></div><p class="order-drawer-status" aria-live="polite"></p><ul class="order-drawer-list"></ul><div class="order-drawer-foot"><button type="button" class="order-drawer-checkout">Finalizar pedido</button><a class="order-drawer-more" href="delivery.html#pipocas">Ver cardápio</a><a class="order-drawer-track" href="acompanhar.html" hidden>Acompanhar meus pedidos</a></div>';
  document.body.append(drawer);
  const list = drawer.querySelector(".order-drawer-list");
  const drawerStatus = drawer.querySelector(".order-drawer-status");
  const checkout = drawer.querySelector(".order-drawer-checkout");
  const more = drawer.querySelector(".order-drawer-more");
  drawer.querySelector(".order-drawer-close").onclick = () => drawer.close();
  drawer.addEventListener("click", event => { if (event.target === drawer) drawer.close(); });
  function renderDrawer() {
    const count = tonicoCart.count();
    for (const button of orderButtons) {
      button.querySelector(".shop-order-count").textContent = count;
      button.classList.toggle("has-items", count > 0);
    }
    drawerStatus.textContent = count ? count + (count === 1 ? " item salvo" : " itens salvos") : "Seu pedido está vazio. Escolha pipocas e bebidas no cardápio.";
    checkout.hidden = !count;
    more.textContent = count ? "Adicionar mais itens" : "Ver cardápio";
    drawer.querySelector(".order-drawer-track").hidden = !tonicoStore.get("tonico-my-orders", []).length;
    list.replaceChildren();
    for (const line of tonicoCart.items) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = line.name;
      label.append(title);
      if (line.note) {
        const note = document.createElement("small");
        note.textContent = line.note;
        label.append(note);
      }
      const counter = document.createElement("span");
      counter.className = "order-drawer-counter";
      for (const change of [-1, 1]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = change < 0 ? "−" : "+";
        button.setAttribute("aria-label", (change < 0 ? "Remover " : "Adicionar ") + line.name);
        button.onclick = () => {
          line.quantity += change;
          if (!line.quantity) tonicoCart.items.splice(tonicoCart.items.indexOf(line), 1);
          tonicoCart.commit();
        };
        counter.append(button);
        if (change < 0) {
          const amount = document.createElement("output");
          amount.textContent = line.quantity;
          counter.append(amount);
        }
      }
      row.append(label, counter);
      list.append(row);
    }
  }
  tonicoCart.subscribe(renderDrawer);
  renderDrawer();
  for (const button of orderButtons) button.onclick = () => drawer.showModal();
  for (const link of document.querySelectorAll('a[href="#meu-pedido"]')) {
    link.addEventListener("click", event => { event.preventDefault(); drawer.showModal(); });
  }
  checkout.onclick = () => {
    drawer.close();
    if (window.tonicoShowCheckout) window.tonicoShowCheckout();
    else location.href = "delivery.html?finalizar=1";
  };
  more.onclick = event => {
    if (document.querySelector(".delivery-market")) {
      event.preventDefault();
      drawer.close();
      document.querySelector("#pipocas")?.scrollIntoView({ behavior: "smooth" });
    }
  };
}
const carousel = document.querySelector(".banner-carousel");
if (carousel) {
  const first = carousel.querySelector(".banner-panel");
  const slides = [first];
  const events = [
    ["Casamentos", "Seu casamento merece pipoca quentinha", "Surpreenda seus convidados com o carrinho do Tonico na recepção.", "casamento", "um casamento"],
    ["Aniversários", "Pipoca quentinha para o seu aniversário", "Leve o carrinho do Tonico para celebrar com seus convidados.", "aniversario", "um aniversário"],
    ["Inaugurações", "Inaugure sua loja com pipoca", "Receba os clientes com pipoca quentinha no dia da abertura.", "inauguracao", "a inauguração de uma loja"],
  ];
  for (const [name, title, copy, image, event] of events) {
    const panel = document.createElement("div");
    panel.className = "banner-panel banner-" + image;
    panel.hidden = true;
    panel.innerHTML = '<div class="banner-copy"><p class="banner-kicker"></p><h2></h2><p></p><a class="ticket">Pedir orçamento pelo WhatsApp →</a></div><div class="banner-photo"><img width="760" height="428" alt=""></div>';
    panel.querySelector(".banner-kicker").textContent = name;
    panel.querySelector("h2").textContent = title;
    panel.querySelector("p:nth-of-type(2)").textContent = copy;
    panel.querySelector("a").href = whatsapp + "?text=" + encodeURIComponent("Olá, Tonico! Gostaria de um orçamento para " + event + ".");
    panel.querySelector("img").src = "assets/evento-" + image + "-tonico.webp";
    carousel.insertBefore(panel, carousel.querySelector(".banner-prev"));
    slides.push(panel);
  }
  let index = 0;
  let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const play = carousel.querySelector(".banner-play");
  function move(delta) {
    slides[index].hidden = true;
    index = (index + delta + slides.length) % slides.length;
    slides[index].hidden = false;
  }
  function updatePlayback() { play.textContent = playing ? "Pausar" : "Reproduzir"; }
  updatePlayback();
  carousel.querySelector(".banner-prev").onclick = () => move(-1);
  carousel.querySelector(".banner-next").onclick = () => move(1);
  play.onclick = () => { playing = !playing; updatePlayback(); };
  setInterval(() => {
    if (playing && !document.hidden && !carousel.matches(":hover, :focus-within")) move(1);
  }, 6000);
}
const promo = document.querySelector(".natal-popup");
if (promo) {
  promo.querySelector(".natal-close").onclick = () => promo.close();
  setTimeout(() => {
    try {
      if (sessionStorage.getItem("tonico-promo")) return;
      sessionStorage.setItem("tonico-promo", "shown");
    } catch {}
    promo.showModal();
  }, 1400);
}
const market = document.querySelector(".delivery-market");
if (market) {
  const cart = tonicoCart.items;
  const receipt = market.querySelector(".market-cart");
  const list = receipt.querySelector("ul");
  const checkoutButton = market.querySelector("#delivery-checkout-open");
  const status = receipt.querySelector("[aria-live]");
  const cartLink = market.querySelector(".market-top a");
  const productDialog = market.querySelector(".product-dialog");
  const dialog = document.querySelector("#checkout-dialog");
  const form = dialog.querySelector("#checkout-form");
  const done = dialog.querySelector(".checkout-done");
  const errorBox = form.querySelector(".checkout-error");
  const submit = form.querySelector(".checkout-submit");
  const addressBox = form.querySelector(".checkout-address");
  const pickupBox = form.querySelector(".checkout-pickup");
  const search = new URLSearchParams(location.search).get("q")?.trim() || "";
  const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const searchField = document.querySelector('input[name="q"]');
  if (searchField) searchField.value = search;
  let sending = false;

  function render() {
    const count = tonicoCart.count();
    status.textContent = count ? count + (count === 1 ? " item" : " itens") : "Seu carrinho está vazio.";
    cartLink.textContent = "Carrinho (" + count + ") →";
    checkoutButton.disabled = !count;
    list.replaceChildren();
    for (const line of cart) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = line.name + (line.note ? " · " + line.note : "");
      const counter = document.createElement("span");
      counter.className = "market-counter";
      for (const change of [-1, 1]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "qty";
        button.textContent = change < 0 ? "−" : "+";
        button.setAttribute("aria-label", (change < 0 ? "Remover " : "Adicionar ") + line.name);
        button.onclick = () => {
          line.quantity += change;
          if (!line.quantity) cart.splice(cart.indexOf(line), 1);
          tonicoCart.commit();
        };
        counter.append(button);
        if (change < 0) counter.append(" " + line.quantity + " ");
      }
      row.append(label, counter);
      list.append(row);
    }
  }

  for (const button of market.querySelectorAll(".market-item")) {
    const name = button.querySelector("strong").textContent;
    const description = button.querySelector("span > span").textContent;
    const photo = button.querySelector("img").getAttribute("src");
    button.closest("li").hidden = !normalize(search).split(/\s+/).every(word => normalize(name + " " + description + " " + button.closest("section").querySelector("h2").textContent).includes(word));
    button.onclick = () => {
      productDialog.innerHTML = '<button class="product-close" type="button" aria-label="Fechar detalhes">×</button><img width="180" height="180" alt=""><h2 id="product-title"></h2><p></p><label>Observações<textarea maxlength="160"></textarea></label><div class="product-dialog-actions"><button type="button" aria-label="Diminuir quantidade">−</button><output aria-label="Quantidade">1</output><button type="button" aria-label="Aumentar quantidade">+</button><button class="product-add" type="button">Adicionar ao carrinho</button></div>';
      productDialog.querySelector("img").src = photo;
      productDialog.querySelector("h2").textContent = name;
      productDialog.querySelector("p").textContent = description + " Valor a confirmar com o Tonico.";
      productDialog.querySelector(".product-close").onclick = () => productDialog.close();
      const quantity = productDialog.querySelector("output");
      const [minus, plus, add] = productDialog.querySelectorAll(".product-dialog-actions button");
      minus.onclick = () => { quantity.value = Math.max(1, Number(quantity.value) - 1); };
      plus.onclick = () => { quantity.value = Math.min(999, Number(quantity.value) + 1); };
      add.onclick = () => {
        const note = productDialog.querySelector("textarea").value.trim();
        const existing = cart.find(line => line.name === name && line.note === note);
        if (existing) existing.quantity = Math.min(999, existing.quantity + Number(quantity.value));
        else cart.push({ name, note, quantity: Number(quantity.value) });
        productDialog.close();
        tonicoCart.commit();
      };
      productDialog.showModal();
    };
  }
  for (const section of market.querySelectorAll(".market-section")) {
    section.hidden = !section.querySelector("li:not([hidden])");
    const category = market.querySelector('.market-categories a[href="#' + section.id + '"]');
    if (category) category.hidden = section.hidden;
  }
  if (search) {
    const note = document.createElement("p");
    note.textContent = (market.querySelector(".market-section:not([hidden])") ? "Resultados para “" : "Nenhum item encontrado para “") + search + "”. ";
    const clear = document.createElement("a");
    clear.href = "delivery.html";
    clear.textContent = "Ver todo o cardápio";
    note.append(clear);
    market.querySelector(".market-categories").after(note);
  }

  // ---------- Finalizar pedido ----------
  const fields = form.elements;
  const customerKey = "tonico-customer";
  function updateMode() {
    const delivery = fields.mode.value !== "Retirada na loja";
    addressBox.hidden = !delivery;
    pickupBox.hidden = delivery;
    fields.address.required = delivery;
    fields.district.required = delivery;
  }
  for (const radio of form.querySelectorAll('[name="mode"]')) radio.onchange = updateMode;
  form.addEventListener("input", () => { errorBox.textContent = ""; });
  fields.phone.addEventListener("input", () => {
    const digits = fields.phone.value.replace(/\D/g, "").slice(0, 11);
    let value = digits;
    if (digits.length > 2) value = "(" + digits.slice(0, 2) + ") " + digits.slice(2);
    if (digits.length > 7) value = "(" + digits.slice(0, 2) + ") " + digits.slice(2, 7) + "-" + digits.slice(7);
    fields.phone.value = value;
  });
  function fillSummary() {
    const summary = form.querySelector(".checkout-summary ul");
    summary.replaceChildren();
    for (const line of cart) {
      const row = document.createElement("li");
      row.textContent = line.quantity + " × " + line.name + (line.note ? " (" + line.note + ")" : "");
      summary.append(row);
    }
  }
  function openCheckout() {
    if (!cart.length) return;
    const saved = tonicoStore.get(customerKey, {});
    for (const key of ["name", "phone", "address", "district", "complement"]) {
      if (saved[key] && !fields[key].value) fields[key].value = saved[key];
    }
    if (saved.mode) form.querySelector('[name="mode"][value="' + saved.mode + '"]')?.click();
    if (saved.payment) form.querySelector('[name="payment"][value="' + saved.payment + '"]')?.click();
    form.hidden = false;
    done.hidden = true;
    errorBox.textContent = "";
    fillSummary();
    updateMode();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  window.tonicoShowCheckout = openCheckout;
  checkoutButton.onclick = openCheckout;
  dialog.querySelector(".checkout-close").onclick = () => dialog.close();

  function whatsappMessage(order, items, code, trackUrl) {
    const lines = ["🍿 *Novo pedido " + code + "* — Delivery Tonico Pipoqueiro", "", "*Itens:*"];
    for (const line of items) lines.push("• " + line.quantity + " × " + line.name + (line.note ? " (" + line.note + ")" : ""));
    lines.push("", "*Nome:* " + order.name, "*WhatsApp:* " + formatPhone(order.phone), "*Receber:* " + order.mode);
    if (order.mode === "Entrega") {
      lines.push("*Endereço:* " + order.address + " — " + order.district + " — São José dos Campos/SP");
      if (order.complement) lines.push("*Complemento/referência:* " + order.complement);
    }
    lines.push("*Pagamento:* " + order.payment);
    if (order.notes) lines.push("*Observações:* " + order.notes);
    if (trackUrl) lines.push("", "Acompanhar pedido: " + trackUrl);
    lines.push("", "Aguardo a confirmação do valor total. Obrigado!");
    return "https://wa.me/" + (tonicoApi.config().whatsapp || "5512997546986") + "?text=" + encodeURIComponent(lines.join("\n"));
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (sending || !cart.length) return;
    const order = {
      name: fields.name.value.trim(),
      phone: fields.phone.value.replace(/\D/g, ""),
      mode: fields.mode.value || "Entrega",
      address: fields.address.value.trim(),
      district: fields.district.value.trim(),
      complement: fields.complement.value.trim(),
      payment: fields.payment.value,
      notes: fields.notes.value.trim(),
    };
    let problem = "";
    if (order.name.length < 2) problem = "Informe seu nome.";
    else if (order.phone.length < 10 || order.phone.length > 11) problem = "Informe o WhatsApp com DDD, por exemplo (12) 99999-9999.";
    else if (order.mode === "Entrega" && order.address.length < 3) problem = "Informe a rua e o número para a entrega.";
    else if (order.mode === "Entrega" && order.district.length < 2) problem = "Informe o bairro para a entrega.";
    else if (!order.payment) problem = "Escolha a forma de pagamento: Pix ou cartão de débito.";
    errorBox.textContent = problem;
    if (problem) {
      errorBox.scrollIntoView({ block: "nearest" });
      return;
    }
    sending = true;
    submit.disabled = true;
    submit.textContent = "Registrando pedido…";
    const items = cart.map(line => ({ name: line.name, note: line.note, quantity: line.quantity }));
    let code;
    let token;
    try {
      if (!tonicoApi.ready()) throw Object.assign(new Error("offline"), { network: true });
      const result = await tonicoApi.rpc("place_order", {
        p_name: order.name, p_phone: order.phone, p_mode: order.mode,
        p_address: order.address, p_district: order.district, p_complement: order.complement,
        p_payment: order.payment, p_notes: order.notes, p_items: items,
      });
      code = result.code;
      token = result.token;
    } catch (error) {
      if (!error.network) {
        errorBox.textContent = error.message;
        sending = false;
        submit.disabled = false;
        submit.textContent = "Confirmar pedido";
        return;
      }
      code = "TP-" + String(Math.floor(Math.random() * 100000)).padStart(5, "0");
    }
    if (fields.remember.checked) {
      tonicoStore.set(customerKey, { name: order.name, phone: fields.phone.value, mode: order.mode, address: order.address, district: order.district, complement: order.complement, payment: order.payment });
    } else {
      try { localStorage.removeItem(customerKey); } catch {}
    }
    const trackUrl = token ? new URL("acompanhar.html?pedido=" + token, location.href).href : "";
    if (token) {
      const mine = tonicoStore.get("tonico-my-orders", []).filter(saved => saved.token !== token);
      mine.unshift({ code, token, created_at: new Date().toISOString() });
      tonicoStore.set("tonico-my-orders", mine.slice(0, 20));
    }
    const whatsappLink = whatsappMessage(order, items, code, trackUrl);
    cart.length = 0;
    tonicoCart.commit();
    form.reset();
    sending = false;
    submit.disabled = false;
    submit.textContent = "Confirmar pedido";
    form.hidden = true;
    done.hidden = false;
    done.querySelector(".checkout-code").textContent = code;
    done.querySelector(".checkout-whatsapp").href = whatsappLink;
    done.querySelector(".checkout-pay").replaceChildren(paymentBox(order.payment));
    const track = done.querySelector(".checkout-track");
    track.hidden = !token;
    if (token) track.href = trackUrl;
    dialog.scrollTop = 0;
  };

  tonicoCart.subscribe(render);
  render();
  const params = new URLSearchParams(location.search);
  if (params.has("finalizar")) {
    params.delete("finalizar");
    history.replaceState(null, "", location.pathname + (params.size ? "?" + params : ""));
    setTimeout(openCheckout, 200);
  }
}

const reviewTrack = document.querySelector(".review-screenshots");
if (reviewTrack) {
  const reviewControls = document.querySelector(".review-controls");
  const [firstReview, secondReview] = reviewTrack.children;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  reviewControls.hidden = false;
  reviewControls.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      const direction = Number(button.dataset.reviewStep);
      const step = secondReview.offsetLeft - firstReview.offsetLeft;
      const end = reviewTrack.scrollWidth - reviewTrack.clientWidth;
      const current = reviewTrack.scrollLeft;
      let target = current + direction * step;

      if (direction > 0 && current >= end - 1) target = 0;
      if (direction < 0 && current <= 1) target = end;

      reviewTrack.scrollTo({
        left: target,
        behavior: reducedMotion.matches ? "auto" : "smooth",
      });
    });
  });
}

const primaryNav = document.querySelector(".shop-nav");
const currentNavPage = primaryNav?.querySelector('[aria-current="page"]');
if (currentNavPage?.getAttribute("href") === "index.html") {
  const navLinks = [...primaryNav.querySelectorAll("a")];

  const updateCurrentNav = () => {
    const hash = window.location.hash;
    const currentSection = hash && navLinks.find(
      (link) => link.getAttribute("href") === `index.html${hash}`,
    );
    navLinks.forEach((link) => link.removeAttribute("aria-current"));
    (currentSection || currentNavPage).setAttribute(
      "aria-current",
      currentSection ? "location" : "page",
    );
  };

  updateCurrentNav();
  window.addEventListener("hashchange", updateCurrentNav);
}

const eventTicker = document.querySelector(".event-ticker");
if (eventTicker) {
  const tickerToggle = eventTicker.querySelector(".event-ticker-toggle");
  tickerToggle.hidden = false;
  tickerToggle.addEventListener("click", () => {
    const paused = eventTicker.toggleAttribute("data-paused");
    tickerToggle.textContent = paused ? "Retomar faixa" : "Pausar faixa";
  });
}

const deliveryVideoSection = document.querySelector(".market-video");
if (deliveryVideoSection) {
  const deliveryVideo = deliveryVideoSection.querySelector("video");
  deliveryVideoSection.addEventListener("toggle", () => {
    if (!deliveryVideoSection.open) deliveryVideo.pause();
  });
}

const phoneVideo = document.querySelector(".phone-screen");
if (phoneVideo && matchMedia("(prefers-reduced-motion: reduce)").matches) {
  phoneVideo.removeAttribute("autoplay");
  phoneVideo.pause();
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("app-worker.js").catch(() => {});
}

const installButton = document.querySelector(".app-install");
if (installButton) {
  const help = document.querySelector(".app-install-help");
  let installPrompt;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  installButton.onclick = async () => {
    if (installPrompt) {
      const prompt = installPrompt;
      installPrompt = null;
      await prompt.prompt();
    } else {
      help.hidden = !help.hidden;
    }
  };
  window.addEventListener("appinstalled", () => {
    installButton.hidden = true;
    help.hidden = true;
  });
}

// ---------- Acompanhar pedido ----------
const trackPage = document.querySelector(".track-page");
if (trackPage) {
  const view = trackPage.querySelector(".track-view");
  const listView = trackPage.querySelector(".track-list");
  const message = trackPage.querySelector(".track-message");
  const token = new URLSearchParams(location.search).get("pedido");
  const steps = ["recebido", "aceito", "preparando", "a_caminho", "entregue"];
  let timer;
  async function load() {
    try {
      const order = await tonicoApi.rpc("track_order", { p_token: token });
      if (!order) {
        message.textContent = "Pedido não encontrado. Confira o link ou fale com o Tonico no WhatsApp.";
        view.hidden = true;
        return;
      }
      message.textContent = "";
      view.hidden = false;
      view.querySelector(".track-code").textContent = order.code;
      view.querySelector(".track-date").textContent = "Feito em " + new Date(order.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      const current = tonicoStatusFor(order.status, order.mode);
      view.querySelector(".track-current").textContent = current;
      view.querySelector(".track-current").dataset.status = order.status;
      const stepList = view.querySelector(".track-steps");
      stepList.replaceChildren();
      stepList.hidden = order.status === "cancelado";
      const reached = steps.indexOf(order.status);
      steps.forEach((step, index) => {
        const item = document.createElement("li");
        item.textContent = tonicoStatusFor(step, order.mode);
        if (index < reached) item.className = "done";
        if (index === reached) {
          item.className = "current";
          item.setAttribute("aria-current", "step");
        }
        stepList.append(item);
      });
      view.querySelector(".track-cancelled").hidden = order.status !== "cancelado";
      const items = view.querySelector(".track-items");
      items.replaceChildren();
      for (const line of order.items) {
        const row = document.createElement("li");
        row.textContent = line.quantity + " × " + line.name + (line.note ? " (" + line.note + ")" : "");
        items.append(row);
      }
      view.querySelector(".track-pay").replaceChildren(paymentBox(order.payment));
      view.querySelector(".track-updated").textContent = "Atualizado às " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " · a página se atualiza sozinha.";
      clearTimeout(timer);
      if (!["entregue", "cancelado"].includes(order.status)) timer = setTimeout(load, 20000);
    } catch {
      message.textContent = "Sem conexão no momento. Tentando de novo…";
      clearTimeout(timer);
      timer = setTimeout(load, 20000);
    }
  }
  if (token && tonicoApi.ready()) {
    listView.hidden = true;
    message.textContent = "Carregando seu pedido…";
    load();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
  } else {
    view.hidden = true;
    const mine = tonicoStore.get("tonico-my-orders", []);
    const ul = listView.querySelector("ul");
    for (const saved of mine) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      link.href = "acompanhar.html?pedido=" + encodeURIComponent(saved.token);
      link.textContent = "Pedido " + saved.code + " · " + new Date(saved.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) + " →";
      row.append(link);
      ul.append(row);
    }
    message.textContent = mine.length ? "" : "Nenhum pedido feito neste aparelho ainda. Use o link que veio na mensagem do WhatsApp para acompanhar.";
    listView.hidden = !mine.length;
  }
}

// ---------- Painel do Tonico ----------
const panel = document.querySelector(".admin-panel");
if (panel) {
  const loginForm = panel.querySelector(".admin-login");
  const board = panel.querySelector(".admin-board");
  const ordersBox = panel.querySelector(".admin-orders");
  const notice = panel.querySelector(".admin-notice");
  const scopeButtons = panel.querySelectorAll("[data-scope]");
  const passwordKey = "tonico-admin-pass";
  let password = "";
  try { password = sessionStorage.getItem(passwordKey) || ""; } catch {}
  let scope = "ativos";
  let known = null;
  let timer;
  const next = {
    recebido: ["aceito", "Aceitar pedido"],
    aceito: ["preparando", "Começar a preparar"],
    preparando: ["a_caminho", "Saiu para entrega"],
    a_caminho: ["entregue", "Marcar como entregue"],
  };
  function beep() {
    try {
      const audio = new AudioContext();
      [0, 0.25].forEach(delay => {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, audio.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + delay + 0.2);
        osc.connect(gain).connect(audio.destination);
        osc.start(audio.currentTime + delay);
        osc.stop(audio.currentTime + delay + 0.22);
      });
    } catch {}
  }
  function line(label, value, href) {
    const p = document.createElement("p");
    const strong = document.createElement("strong");
    strong.textContent = label + ": ";
    p.append(strong);
    if (href) {
      const a = document.createElement("a");
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = value;
      p.append(a);
    } else p.append(value);
    return p;
  }
  function card(order) {
    const article = document.createElement("article");
    article.className = "admin-order";
    article.dataset.status = order.status;
    const head = document.createElement("header");
    const title = document.createElement("h2");
    title.textContent = order.code + " · " + order.customer_name;
    const badge = document.createElement("span");
    badge.className = "admin-badge";
    badge.dataset.status = order.status;
    badge.textContent = tonicoStatusFor(order.status, order.mode);
    const time = document.createElement("time");
    time.textContent = new Date(order.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    head.append(title, badge, time);
    const items = document.createElement("ul");
    for (const item of order.items) {
      const li = document.createElement("li");
      li.textContent = item.quantity + " × " + item.name + (item.note ? " (" + item.note + ")" : "");
      items.append(li);
    }
    const info = document.createElement("div");
    info.className = "admin-info";
    const phone = formatPhone(order.phone);
    info.append(line("WhatsApp", phone, "https://wa.me/55" + order.phone.replace(/^55(?=\d{10,11}$)/, "") + "?text=" + encodeURIComponent("Olá, " + order.customer_name.split(" ")[0] + "! Aqui é o Tonico Pipoqueiro, sobre o seu pedido " + order.code + ".")));
    info.append(line("Receber", order.mode));
    if (order.mode === "Entrega") {
      const full = order.address + " — " + order.district + ", São José dos Campos - SP";
      info.append(line("Endereço", full, "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(full)));
      if (order.complement) info.append(line("Complemento", order.complement));
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "admin-copy";
      copy.textContent = "Copiar endereço (Uber Moto)";
      copy.onclick = () => copyText(full + (order.complement ? " (" + order.complement + ")" : ""), copy);
      info.append(copy);
    }
    info.append(line("Pagamento", order.payment));
    if (order.notes) info.append(line("Observações", order.notes));
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const step = next[order.status];
    if (step) {
      const go = document.createElement("button");
      go.type = "button";
      go.className = "admin-next";
      go.textContent = order.mode === "Retirada na loja" && step[0] === "a_caminho" ? "Pronto para retirar" : step[1];
      go.onclick = () => setStatus(order.id, step[0], go);
      actions.append(go);
    }
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Mudar status do pedido " + order.code);
    for (const [value] of Object.entries(tonicoStatus)) {
      const option = new Option(tonicoStatusFor(value, order.mode), value, false, value === order.status);
      select.append(option);
    }
    select.onchange = () => setStatus(order.id, select.value, select);
    actions.append(select);
    article.append(head, items, info, actions);
    return article;
  }
  async function setStatus(id, status, control) {
    control.disabled = true;
    try {
      const result = await tonicoApi.rpc("admin_set_status", { p_password: password, p_order: id, p_status: status });
      if (result.error) throw new Error(result.error);
      await load();
    } catch (error) {
      notice.textContent = error.message;
      control.disabled = false;
    }
  }
  async function load() {
    clearTimeout(timer);
    try {
      const result = await tonicoApi.rpc("admin_list_orders", { p_password: password, p_scope: scope });
      if (result.error) {
        try { sessionStorage.removeItem(passwordKey); } catch {}
        board.hidden = true;
        loginForm.hidden = false;
        loginForm.querySelector(".admin-login-error").textContent = result.error;
        return;
      }
      loginForm.hidden = true;
      board.hidden = false;
      notice.textContent = "";
      const ids = new Set(result.orders.map(order => order.id));
      const fresh = known ? result.orders.filter(order => !known.has(order.id) && order.status === "recebido") : [];
      if (fresh.length) beep();
      known = known ? new Set([...known, ...ids]) : ids;
      const waiting = result.orders.filter(order => order.status === "recebido").length;
      document.title = (waiting ? "(" + waiting + ") " : "") + "Painel de pedidos | Tonico";
      ordersBox.replaceChildren(...result.orders.map(card));
      if (!result.orders.length) {
        const empty = document.createElement("p");
        empty.className = "admin-empty";
        empty.textContent = scope === "ativos" ? "Nenhum pedido em andamento agora." : "Nenhum pedido ainda.";
        ordersBox.append(empty);
      }
      panel.querySelector(".admin-updated").textContent = "Atualizado às " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    } catch (error) {
      notice.textContent = "Sem conexão. Tentando de novo em alguns segundos…";
    }
    timer = setTimeout(load, 15000);
  }
  loginForm.onsubmit = event => {
    event.preventDefault();
    password = loginForm.elements.password.value;
    try { sessionStorage.setItem(passwordKey, password); } catch {}
    loginForm.querySelector(".admin-login-error").textContent = "Entrando…";
    load();
  };
  for (const button of scopeButtons) {
    button.onclick = () => {
      scope = button.dataset.scope;
      scopeButtons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
      load();
    };
  }
  panel.querySelector(".admin-refresh").onclick = load;
  panel.querySelector(".admin-logout").onclick = () => {
    try { sessionStorage.removeItem(passwordKey); } catch {}
    location.reload();
  };
  const passwordForm = panel.querySelector(".admin-password");
  passwordForm.onsubmit = async event => {
    event.preventDefault();
    const status = passwordForm.querySelector(".admin-password-status");
    const newPassword = passwordForm.elements.newPassword.value;
    const result = await tonicoApi.rpc("admin_change_password", { p_password: password, p_new: newPassword }).catch(error => ({ error: error.message }));
    if (result.error) {
      status.textContent = result.error;
      return;
    }
    password = newPassword;
    try { sessionStorage.setItem(passwordKey, password); } catch {}
    passwordForm.reset();
    status.textContent = "Senha trocada.";
  };
  if (password) load();
  else loginForm.hidden = false;
}
