"use strict";
const whatsapp = "https://wa.me/5512997546986";

// Pedido salvo no aparelho (compartilhado por todas as páginas)
const tonicoCart = (() => {
  const key = "tonico-delivery-cart";
  const listeners = new Set();
  const blocked = name => { const c = window.tonicoDeliveryConfig || {}; return [...(c.emBreve || []), ...(c.removidos || [])].includes(name); };
  const valid = line => line && typeof line.name === "string" && typeof line.note === "string" && Number.isInteger(line.quantity) && line.quantity > 0 && !blocked(line.name);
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
const tonicoWhatsapp = () => tonicoApi.config().whatsapp || "5512997546986";
// Links que o site envia (ex.: acompanhamento do pedido no WhatsApp) sempre com o domínio oficial.
// Só em testes no próprio computador (localhost) o link usa o endereço local.
const tonicoSiteUrl = path => {
  const local = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  return new URL(path, local ? location.href : (tonicoApi.config().siteUrl || "https://clubepipoca.com.br/")).href;
};

// ---------- Preços ----------
const money = value => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function priceOf(name) {
  const value = tonicoApi.config().prices?.[name];
  return typeof value === "number" && value > 0 ? value : null;
}
function totalsOf(items) {
  let total = 0;
  let missing = 0;
  for (const line of items) {
    const price = typeof line.price === "number" ? line.price : priceOf(line.name);
    if (price == null) missing += 1;
    else total += price * line.quantity;
  }
  return { total: Math.round(total * 100) / 100, missing, complete: items.length > 0 && !missing };
}
function lineText(line) {
  const price = typeof line.price === "number" ? line.price : priceOf(line.name);
  return line.quantity + " × " + line.name + (line.note ? " (" + line.note + ")" : "") + (price ? " — " + money(price * line.quantity) : "");
}
const deliveryNote = "Entrega por conta do cliente: quando o pedido estiver pronto, você recebe o link para pedir o Uber e paga a corrida direto no app.";

// ---------- Status ----------
const tonicoStatus = {
  recebido: "Aguardando pagamento",
  aceito: "Pagamento confirmado",
  preparando: "Preparando",
  pronto: "Pronto",
  a_caminho: "A caminho",
  entregue: "Entregue",
  cancelado: "Cancelado",
};
function tonicoStatusFor(status, mode) {
  const pickup = mode === "Retirada na loja";
  if (status === "pronto") return pickup ? "Pronto para retirar" : "Pronto! Peça o Uber";
  if (status === "entregue" && pickup) return "Retirado";
  return tonicoStatus[status];
}
const stepsFor = mode => mode === "Retirada na loja"
  ? ["recebido", "aceito", "preparando", "pronto", "entregue"]
  : ["recebido", "aceito", "preparando", "pronto", "a_caminho", "entregue"];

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

// ---------- Pix copia e cola (BR Code) ----------
function pixPayload(amount, txid) {
  const config = tonicoApi.config();
  if (!config.pixKey) return "";
  const clean = (text, max) => String(text || "").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().slice(0, max).trim();
  const field = (id, value) => id + String(value.length).padStart(2, "0") + value;
  const account = field("00", "br.gov.bcb.pix") + field("01", config.pixKey);
  let payload = field("00", "01") + field("26", account) + field("52", "0000") + field("53", "986");
  if (amount) payload += field("54", amount.toFixed(2));
  payload += field("58", "BR") + field("59", clean(config.pixName || "TONICO PIPOQUEIRO", 25) || "TONICO") + field("60", clean(config.pixCity || "SAO JOSE CAMPOS", 15) || "BRASIL");
  payload += field("62", field("05", (String(txid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25)) || "***"));
  payload += "6304";
  let crc = 0xFFFF;
  for (const byte of new TextEncoder().encode(payload)) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return payload + crc.toString(16).toUpperCase().padStart(4, "0");
}
function qrImage(text) {
  if (typeof window.qrcode !== "function") return null;
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const img = document.createElement("img");
  img.src = qr.createDataURL(6, 2);
  img.alt = "QR Code do Pix";
  img.width = 200;
  img.height = 200;
  img.className = "pay-qr";
  return img;
}

// ---------- Caixa de pagamento ----------
function paymentBox(payment, { total = 0, code = "" } = {}) {
  const config = tonicoApi.config();
  const box = document.createElement("div");
  box.className = "pay-box";
  const add = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    box.append(element);
    return element;
  };
  if (payment === "Pix") {
    add("h3", total ? "Pague " + money(total) + " no Pix" : "Pagamento por Pix");
    const payload = pixPayload(total, code);
    if (total && payload) {
      add("p", "Copie o código abaixo e cole no app do seu banco, em Pix copia e cola. O valor já vem preenchido.");
      const field = add("textarea", "", "pay-code");
      field.value = payload;
      field.readOnly = true;
      field.rows = 3;
      field.setAttribute("aria-label", "Código Pix copia e cola");
      const copy = add("button", "Copiar código Pix", "pay-copy");
      copy.type = "button";
      copy.onclick = () => copyText(payload, copy);
      const qr = qrImage(payload);
      if (qr) box.append(qr);
      add("p", "Ou use a chave " + (config.pixKeyType ? "(" + config.pixKeyType + ") " : "") + (config.pixKeyLabel || config.pixKey) + ".", "pay-note");
    } else {
      const info = add("p", "Chave Pix" + (config.pixKeyType ? " (" + config.pixKeyType + ")" : "") + ": ");
      const key = document.createElement("strong");
      key.textContent = config.pixKeyLabel || config.pixKey || "enviada pelo Tonico no WhatsApp";
      info.append(key);
      if (config.pixKey) {
        const copy = add("button", "Copiar chave Pix", "pay-copy");
        copy.type = "button";
        copy.onclick = () => copyText(config.pixKey, copy);
      }
      add("p", "Alguns itens estão sem preço no site: pague depois que o Tonico confirmar o valor total no WhatsApp.", "pay-note");
    }
  } else {
    add("h3", "Cartão" + (total ? " · " + money(total) : ""));
    if (config.debitPaymentLink) {
      add("p", "Pagamento online e seguro pelo link do Tonico (InfinitePay).");
      const link = add("a", "Pagar com cartão", "pay-link");
      link.href = config.debitPaymentLink;
      link.target = "_blank";
      link.rel = "noopener";
    } else {
      add("p", "O Tonico envia o link de pagamento do cartão pelo WhatsApp" + (total ? "." : ", junto com o valor total."));
    }
  }
  if (code) {
    add("p", "Depois de pagar, mande o comprovante no WhatsApp do Tonico.", "pay-note");
    const proof = add("a", "Enviar comprovante no WhatsApp", "pay-proof");
    proof.href = "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent("Olá, Tonico! Segue o comprovante de pagamento do pedido " + code + ".");
    proof.target = "_blank";
    proof.rel = "noopener";
  }
  return box;
}

// ---------- Uber ----------
function uberLink(dropoff) {
  const pickup = tonicoApi.config().uberPickup || {};
  const params = new URLSearchParams({ action: "setPickup" });
  if (typeof pickup.latitude === "number" && typeof pickup.longitude === "number") {
    params.set("pickup[latitude]", pickup.latitude);
    params.set("pickup[longitude]", pickup.longitude);
    params.set("pickup[nickname]", pickup.nickname || "Tonico Pipoqueiro");
    if (pickup.address) params.set("pickup[formatted_address]", pickup.address);
  } else {
    params.set("pickup", "my_location");
  }
  if (dropoff) {
    params.set("dropoff[nickname]", "Minha casa");
    params.set("dropoff[formatted_address]", dropoff + ", São José dos Campos - SP");
  }
  return "https://m.uber.com/ul/?" + params.toString();
}
function uberBox(address) {
  const pickup = tonicoApi.config().uberPickup || {};
  const box = document.createElement("div");
  box.className = "uber-box";
  box.innerHTML = '<h3>🛵 Seu pedido está pronto! Peça a entrega</h3><p>Abra o Uber e escolha <strong>Uber Flash</strong> (envio de itens). A corrida é paga por você direto no app.</p><ol><li><span>Retirada:</span> <strong class="uber-from"></strong> <button type="button" class="uber-copy-from">Copiar</button></li><li><span>Entrega:</span> <strong class="uber-to"></strong> <button type="button" class="uber-copy-to">Copiar</button></li></ol><a class="uber-open" target="_blank" rel="noopener">Abrir o Uber</a><a class="uber-notify" target="_blank" rel="noopener">Avisar o Tonico que pedi o Uber</a>';
  const from = (pickup.nickname ? pickup.nickname + " — " : "") + (pickup.address || "Av. Cidade Jardim, 681, casa 1 - Jardim Satélite, São José dos Campos - SP");
  box.querySelector(".uber-from").textContent = from;
  box.querySelector(".uber-to").textContent = address || "seu endereço";
  box.querySelector(".uber-copy-from").onclick = event => copyText(pickup.address || from, event.currentTarget);
  box.querySelector(".uber-copy-to").onclick = event => copyText((address || "") + ", São José dos Campos - SP", event.currentTarget);
  box.querySelector(".uber-open").href = uberLink(address);
  return box;
}

const orderButtons = document.querySelectorAll(".shop-order");
// Loja nova do Delivery (2026): com lojaNova = true no delivery-config.js, o botão "Meu pedido"
// mostra o carrinho novo e leva direto ao carrinho da loja. Com false, tudo continua como antes.
if (orderButtons.length && (window.tonicoDeliveryConfig || {}).lojaNova === true) {
  const contarNovo = () => {
    let n = 0;
    try { n = (JSON.parse(localStorage.getItem("tonico-delivery-v2")) || []).reduce((t, l) => t + (Number(l && l.quantity) || 0), 0); } catch {}
    for (const button of orderButtons) {
      button.querySelector(".shop-order-count").textContent = n;
      button.classList.toggle("has-items", n > 0);
    }
  };
  contarNovo();
  window.addEventListener("storage", event => { if (event.key === "tonico-delivery-v2") contarNovo(); });
  const irParaCarrinho = () => { location.href = "/delivery#carrinho"; };
  for (const button of orderButtons) button.onclick = irParaCarrinho;
  for (const link of document.querySelectorAll('a[href="#meu-pedido"]')) link.addEventListener("click", event => { event.preventDefault(); irParaCarrinho(); });
} else if (orderButtons.length) {
  const drawer = document.createElement("dialog");
  drawer.className = "order-drawer";
  drawer.setAttribute("aria-labelledby", "order-drawer-title");
  drawer.innerHTML = '<div class="order-drawer-head"><h2 id="order-drawer-title">Meu pedido</h2><button type="button" class="order-drawer-close" aria-label="Fechar meu pedido">×</button></div><p class="order-drawer-status" aria-live="polite"></p><ul class="order-drawer-list"></ul><div class="order-drawer-foot"><p class="order-drawer-total"></p><p class="order-drawer-note"></p><button type="button" class="order-drawer-checkout">Finalizar pedido</button><a class="order-drawer-more" href="/delivery#pipocas">Ver cardápio</a><a class="order-drawer-track" href="/acompanhar" hidden>Acompanhar meus pedidos</a></div>';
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
    const totals = totalsOf(tonicoCart.items);
    const totalLine = drawer.querySelector(".order-drawer-total");
    totalLine.hidden = !count;
    totalLine.textContent = totals.complete ? "Total dos produtos: " + money(totals.total) : totals.total ? "Subtotal: " + money(totals.total) + " + itens a confirmar" : "Valores confirmados pelo Tonico no WhatsApp";
    const noteLine = drawer.querySelector(".order-drawer-note");
    noteLine.hidden = !count;
    noteLine.textContent = "🛵 Entrega por conta do cliente, pelo Uber, quando o pedido estiver pronto.";
    drawer.querySelector(".order-drawer-track").hidden = !tonicoStore.get("tonico-my-orders", []).length;
    list.replaceChildren();
    for (const line of tonicoCart.items) {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = line.name;
      label.append(title);
      const unit = priceOf(line.name);
      if (unit) {
        const price = document.createElement("small");
        price.className = "order-drawer-price";
        price.textContent = money(unit * line.quantity);
        label.append(price);
      }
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
    else location.href = "/delivery?finalizar=1";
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
    panel.querySelector("img").src = "/assets/evento-" + image + "-tonico.webp";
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
  const totalBox = document.createElement("p");
  totalBox.className = "cart-total";
  checkoutButton.before(totalBox);
  const deliveryInfo = document.createElement("p");
  deliveryInfo.className = "cart-delivery-note";
  deliveryInfo.textContent = "🛵 " + deliveryNote;
  checkoutButton.after(deliveryInfo);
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
      const unit = priceOf(line.name);
      if (unit) {
        const price = document.createElement("small");
        price.className = "line-price";
        price.textContent = " " + money(unit * line.quantity);
        label.append(price);
      }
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
    const totals = totalsOf(cart);
    totalBox.hidden = !count;
    totalBox.textContent = totals.complete ? "Total dos produtos: " + money(totals.total) : totals.total ? "Subtotal: " + money(totals.total) + " + itens a confirmar" : "Valores confirmados pelo Tonico";
  }

  for (const button of market.querySelectorAll(".market-item")) {
    const name = button.querySelector("strong").textContent;
    const description = button.querySelector("span > span").textContent;
    const photo = button.querySelector("img").getAttribute("src");
    const unitPrice = priceOf(name);
    const emBreve = button.classList.contains("market-soon") || (tonicoApi.config().emBreve || []).includes(name);
    if (emBreve) {
      button.disabled = true;
      button.setAttribute("aria-disabled", "true");
      button.onclick = null;
      button.closest("li").hidden = !normalize(search).split(/\s+/).every(word => normalize(name + " " + description + " " + button.closest("section").querySelector("h2").textContent).includes(word));
      continue;
    }
    if (unitPrice && !button.querySelector(".item-price")) {
      const tag = document.createElement("b");
      tag.className = "item-price";
      tag.textContent = money(unitPrice);
      button.querySelector("strong").after(tag);
    }
    button.closest("li").hidden = !normalize(search).split(/\s+/).every(word => normalize(name + " " + description + " " + button.closest("section").querySelector("h2").textContent).includes(word));
    button.onclick = () => {
      productDialog.innerHTML = '<button class="product-close" type="button" aria-label="Fechar detalhes">×</button><img width="180" height="180" alt=""><h2 id="product-title"></h2><p></p><label>Observações<textarea maxlength="160"></textarea></label><div class="product-dialog-actions"><button type="button" aria-label="Diminuir quantidade">−</button><output aria-label="Quantidade">1</output><button type="button" aria-label="Aumentar quantidade">+</button><button class="product-add" type="button">Adicionar ao carrinho</button></div>';
      productDialog.querySelector("img").src = photo;
      productDialog.querySelector("h2").textContent = name;
      productDialog.querySelector("p").textContent = description + (unitPrice ? " " + money(unitPrice) + " cada." : " Valor a confirmar com o Tonico.");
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
    clear.href = "/delivery";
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
      row.textContent = lineText(line);
      summary.append(row);
    }
    const totals = totalsOf(cart);
    form.querySelector(".checkout-total").textContent = totals.complete ? "Total dos produtos: " + money(totals.total) : totals.total ? "Subtotal: " + money(totals.total) + " (alguns itens com valor a confirmar)" : "O Tonico confirma os valores no WhatsApp.";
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
    const totals = totalsOf(items);
    const lines = ["🍿 *Novo pedido " + code + "* — Delivery Tonico Pipoqueiro", "", "*Itens:*"];
    for (const line of items) lines.push("• " + lineText(line));
    lines.push("", totals.complete ? "*Total dos produtos: " + money(totals.total) + "*" : totals.total ? "*Subtotal:* " + money(totals.total) + " + itens com valor a confirmar" : "*Valor:* a confirmar");
    lines.push("", "*Nome:* " + order.name, "*WhatsApp:* " + formatPhone(order.phone), "*Receber:* " + order.mode);
    if (order.mode === "Entrega") {
      lines.push("*Endereço:* " + order.address + " — " + order.district + " — São José dos Campos/SP");
      if (order.complement) lines.push("*Complemento/referência:* " + order.complement);
    }
    lines.push("*Pagamento:* " + order.payment + (totals.complete ? " — vou pagar " + money(totals.total) + " e enviar o comprovante aqui" : ""));
    if (order.mode === "Entrega") lines.push("*Entrega:* por minha conta, pelo Uber, quando o pedido estiver pronto");
    if (order.notes) lines.push("*Observações:* " + order.notes);
    if (trackUrl) lines.push("", "Acompanhar pedido: " + trackUrl);
    lines.push("", totals.complete ? "Obrigado!" : "Aguardo a confirmação do valor total. Obrigado!");
    return "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent(lines.join("\n"));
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
    const items = cart.map(line => ({ name: line.name, note: line.note, quantity: line.quantity, price: priceOf(line.name) }));
    const totals = totalsOf(items);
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
    const trackUrl = token ? tonicoSiteUrl("/acompanhar?pedido=" + token) : "";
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
    done.querySelector(".checkout-pay").replaceChildren(paymentBox(order.payment, { total: totals.complete ? totals.total : 0, code }));
    done.querySelector(".checkout-done-total").textContent = totals.complete ? "Total dos produtos: " + money(totals.total) : "Valor total: o Tonico confirma no WhatsApp";
    done.querySelector(".checkout-steps-delivery").hidden = order.mode !== "Entrega";
    done.querySelector(".checkout-steps-pickup").hidden = order.mode === "Entrega";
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
if (currentNavPage?.getAttribute("href") === "/") {
  const navLinks = [...primaryNav.querySelectorAll("a")];

  const updateCurrentNav = () => {
    const hash = window.location.hash;
    const currentSection = hash && navLinks.find(
      (link) => link.getAttribute("href") === `/${hash}`,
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

// Menu hambúrguer (celular): o menu principal abre e fecha pelo botão ☰
const navPrincipal = document.querySelector(".shop-header .shop-nav");
if (navPrincipal) {
  const topo = navPrincipal.closest(".shop-header");
  if (!navPrincipal.id) navPrincipal.id = "menu-principal";
  const botaoMenu = document.createElement("button");
  botaoMenu.type = "button";
  botaoMenu.className = "menu-hamburguer";
  botaoMenu.setAttribute("aria-controls", navPrincipal.id);
  const icone = document.createElement("span");
  icone.setAttribute("aria-hidden", "true");
  botaoMenu.append(icone);
  const marcar = aberto => {
    topo.classList.toggle("menu-aberto", aberto);
    botaoMenu.setAttribute("aria-expanded", aberto ? "true" : "false");
    botaoMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
    icone.textContent = aberto ? "✕" : "☰";
  };
  marcar(false);
  (topo.querySelector(".shop-actions") || topo.querySelector(".shop-tools") || topo).append(botaoMenu);
  topo.classList.add("tem-menu-hamburguer");
  botaoMenu.addEventListener("click", () => marcar(!topo.classList.contains("menu-aberto")));
  navPrincipal.addEventListener("click", evento => { if (evento.target.closest("a")) marcar(false); });
  document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && topo.classList.contains("menu-aberto")) { marcar(false); botaoMenu.focus(); }
  });
  document.addEventListener("click", evento => {
    if (topo.classList.contains("menu-aberto") && !topo.contains(evento.target)) marcar(false);
  });
}

if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register("/app-worker.js", { scope: "/" }).catch(() => {});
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
      const steps = stepsFor(order.mode);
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
        row.textContent = lineText(line);
        items.append(row);
      }
      const totals = totalsOf(order.items);
      view.querySelector(".track-total").textContent = totals.complete ? "Total dos produtos: " + money(totals.total) : "Valor total confirmado pelo Tonico no WhatsApp.";
      const pay = view.querySelector(".track-pay");
      if (order.status === "recebido") pay.replaceChildren(paymentBox(order.payment, { total: totals.complete ? totals.total : 0, code: order.code }));
      else if (order.status !== "cancelado") {
        const paid = document.createElement("p");
        paid.className = "track-paid";
        paid.textContent = "✓ Pagamento confirmado (" + order.payment + ")";
        pay.replaceChildren(paid);
      } else pay.replaceChildren();
      // Cupom fiscal digital: estrutura pronta, escondida até o pedido trazer o link (integração fiscal futura)
      let cupom = view.querySelector(".track-cupom");
      if (!cupom) {
        cupom = document.createElement("p");
        cupom.className = "track-cupom";
        view.querySelector(".track-total").after(cupom);
      }
      const linkCupom = typeof order.receipt_url === "string" && /^https:\/\//.test(order.receipt_url) ? order.receipt_url : "";
      cupom.hidden = !linkCupom;
      if (linkCupom) {
        const a = document.createElement("a");
        a.href = linkCupom;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Ver cupom fiscal digital";
        cupom.replaceChildren(a);
      } else cupom.replaceChildren();
      const uber = view.querySelector(".track-uber");
      if (order.status === "pronto" && order.mode === "Entrega") {
        if (!uber.firstChild) {
          const box = uberBox(order.address);
          box.querySelector(".uber-notify").href = "https://wa.me/" + tonicoWhatsapp() + "?text=" + encodeURIComponent("Olá, Tonico! Já pedi o Uber para o pedido " + order.code + ". Motorista/placa: ");
          uber.replaceChildren(box);
        }
        uber.hidden = false;
      } else {
        uber.hidden = true;
        uber.replaceChildren();
      }
      view.querySelector(".track-delivery-note").hidden = order.mode !== "Entrega" || ["pronto", "a_caminho", "entregue", "cancelado"].includes(order.status);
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
      link.href = "/acompanhar?pedido=" + encodeURIComponent(saved.token);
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
  const nextStep = order => ({
    recebido: ["aceito", "✓ Confirmar pagamento"],
    aceito: ["preparando", "Começar a preparar"],
    preparando: ["pronto", "Pronto — avisar cliente"],
    pronto: order.mode === "Entrega" ? ["a_caminho", "Uber retirou o pedido"] : ["entregue", "Cliente retirou"],
    a_caminho: ["entregue", "Marcar como entregue"],
  })[order.status];
  function customerMessage(order, status) {
    const first = order.customer_name.split(" ")[0];
    const link = tonicoSiteUrl("/acompanhar?pedido=" + order.token);
    const texts = {
      recebido: "Olá, " + first + "! Recebemos seu pedido " + order.code + " 🍿 Assim que o pagamento for confirmado, começamos a preparar. Acompanhe aqui: " + link,
      aceito: "Olá, " + first + "! Pagamento do pedido " + order.code + " confirmado ✅ Já vamos preparar. Acompanhe aqui: " + link,
      preparando: "Olá, " + first + "! Seu pedido " + order.code + " está sendo preparado 🍿 Acompanhe aqui: " + link,
      pronto: order.mode === "Entrega"
        ? "Olá, " + first + "! Seu pedido " + order.code + " está PRONTO 🍿\n\nAgora é só pedir a entrega pelo Uber (Uber Flash). A corrida é paga por você no app. Abra o link, ele mostra os endereços e o botão do Uber:\n" + link + "\n\nDepois de pedir, me mande o nome do motorista ou a placa 😉"
        : "Olá, " + first + "! Seu pedido " + order.code + " está PRONTO para retirar 🍿 Av. Cidade Jardim, 681, casa 1 — Jardim Satélite. Acompanhe: " + link,
      a_caminho: "Olá, " + first + "! Seu pedido " + order.code + " já saiu com o Uber 🛵 Acompanhe: " + link,
      entregue: "Olá, " + first + "! Obrigado pelo pedido " + order.code + "! Bom apetite 🍿 Se puder, deixe sua avaliação no Google 💛",
      cancelado: "Olá, " + first + "! Sobre o pedido " + order.code + ": ",
    };
    return "https://wa.me/55" + order.phone.replace(/^55(?=\d{10,11}$)/, "") + "?text=" + encodeURIComponent(texts[status] || texts.recebido);
  }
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
      li.textContent = lineText(item);
      items.append(li);
    }
    const totals = totalsOf(order.items);
    const total = document.createElement("p");
    total.className = "admin-total";
    total.textContent = totals.complete ? "Total: " + money(totals.total) : totals.total ? "Subtotal: " + money(totals.total) + " + itens sem preço" : "Valor: a combinar";
    const info = document.createElement("div");
    info.className = "admin-info";
    const phone = formatPhone(order.phone);
    info.append(line("WhatsApp", phone, "https://wa.me/55" + order.phone.replace(/^55(?=\d{10,11}$)/, "")));
    info.append(line("Receber", order.mode));
    if (order.mode === "Entrega") {
      const full = order.address + " — " + order.district + ", São José dos Campos - SP";
      info.append(line("Endereço", full, "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(full)));
      if (order.complement) info.append(line("Complemento", order.complement));
      const copy = document.createElement("button");
      copy.type = "button";
      copy.className = "admin-copy";
      copy.textContent = "Copiar endereço do cliente";
      copy.onclick = () => copyText(full + (order.complement ? " (" + order.complement + ")" : ""), copy);
      info.append(copy);
    }
    info.append(line("Pagamento", order.payment));
    if (order.notes) info.append(line("Observações", order.notes));
    const actions = document.createElement("div");
    actions.className = "admin-actions";
    const step = nextStep(order);
    if (step) {
      const go = document.createElement(step[0] === "pronto" ? "a" : "button");
      go.className = "admin-next";
      go.textContent = step[1];
      if (step[0] === "pronto") {
        go.href = customerMessage(order, "pronto");
        go.target = "_blank";
        go.rel = "noopener";
        go.onclick = () => { setStatus(order.id, "pronto", go); };
      } else {
        go.type = "button";
        go.onclick = () => setStatus(order.id, step[0], go);
      }
      actions.append(go);
    }
    const notify = document.createElement("a");
    notify.className = "admin-notify";
    notify.href = customerMessage(order, order.status);
    notify.target = "_blank";
    notify.rel = "noopener";
    notify.textContent = "Avisar cliente: " + tonicoStatusFor(order.status, order.mode);
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Mudar status do pedido " + order.code);
    for (const [value] of Object.entries(tonicoStatus)) {
      const option = new Option(tonicoStatusFor(value, order.mode), value, false, value === order.status);
      select.append(option);
    }
    select.onchange = () => setStatus(order.id, select.value, select);
    actions.append(select);
    actions.append(notify);
    article.append(head, items, total, info, actions);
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
