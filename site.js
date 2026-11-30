"use strict";
const whatsapp = "https://wa.me/5512997546986";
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
  const cartKey = "tonico-delivery-cart";
  let savedCart;
  try {
    savedCart = JSON.parse(sessionStorage.getItem(cartKey));
  } catch {}
  const cart = Array.isArray(savedCart) ? savedCart : [];
  let sending = false;
  let orderId;
  const receipt = market.querySelector(".market-cart");
  const list = receipt.querySelector("ul");
  const form = receipt.querySelector("form");
  const checkoutButton = market.querySelector("#delivery-checkout-open");
  const loginDialog = market.querySelector("#delivery-checkout-login");
  const checkoutStorageKey = "tonico-delivery-checkout";
  function showCheckout() {
    if (!cart.length) return;
    if (!window.tonicoDelivery?.user) {
      if (!loginDialog.open) loginDialog.showModal();
      return;
    }
    if (loginDialog.open) loginDialog.close();
    form.hidden = false;
    checkoutButton.hidden = true;
    form.scrollIntoView({ block: "nearest" });
    form.elements.namedItem("name").focus({ preventScroll: true });
  }
  checkoutButton.onclick = showCheckout;
  market.querySelector("#delivery-login-close").onclick = () => loginDialog.close();
  market.addEventListener("tonico:checkout-ready", () => {
    try {
      if (sessionStorage.getItem(checkoutStorageKey) === "1") {
        sessionStorage.removeItem(checkoutStorageKey);
        showCheckout();
      }
    } catch {}
  });
  const address = form.elements.address;
  const productDialog = market.querySelector(".product-dialog:not(.delivery-login)");
  const search = new URLSearchParams(location.search).get("q")?.trim() || "";
  const normalize = value => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const status = receipt.querySelector('[aria-live]');
  const cartLink = market.querySelector('.market-top a');
  const searchField = document.querySelector('input[name="q"]');
  if (searchField) searchField.value = search;
  function render() {
    const count = cart.reduce((total, line) => total + line.quantity, 0);
    status.textContent = count ? count + (count === 1 ? " item" : " itens") : "Seu carrinho está vazio.";
    cartLink.textContent = "Carrinho (" + count + ") →";
    checkoutButton.disabled = !count || sending;
    if (!count) form.hidden = true;
    checkoutButton.hidden = !form.hidden;
    form.querySelector('[type="submit"]').disabled = !count || sending;
    try {
      if (count) sessionStorage.setItem(cartKey, JSON.stringify(cart));
      else sessionStorage.removeItem(cartKey);
    } catch {}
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
          render();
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
      plus.onclick = () => { quantity.value = Number(quantity.value) + 1; };
      add.onclick = () => {
        const note = productDialog.querySelector("textarea").value.trim();
        const existing = cart.find(line => line.name === name && line.note === note);
        if (existing) existing.quantity += Number(quantity.value);
        else cart.push({ name, note, quantity: Number(quantity.value) });
        productDialog.close();
        render();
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
  const mode = form.querySelector("select");
  mode.onchange = () => {
    address.required = mode.value === "Entrega";
    address.closest("label").hidden = !address.required;
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const fields = new FormData(form);
    const result = receipt.querySelector(".order-result");
    const name = fields.get("name").trim();
    const phone = fields.get("phone").replace(/[^0-9]/g, "");
    if (sending || !cart.length || !window.tonicoDelivery?.user) return;
    if (!name || phone.length < 10 || phone.length > 15 || (address.required && !address.value.trim())) {
      result.textContent = "Confira o nome, o telefone com DDD e o endereço de entrega.";
      return;
    }
    sending = true;
    orderId ??= crypto.randomUUID();
    render();
    try {
      const { error } = await window.tonicoDelivery.client.rpc("tonico_submit_order", {
        order_id: orderId,
        order_name: name,
        order_email: fields.get("email").trim(),
        order_phone: phone,
        order_mode: mode.value,
        order_address: address.required ? address.value.trim() : null,
        order_items: cart,
      });
      if (error) throw error;
      cart.length = 0;
      orderId = undefined;
      result.textContent = "Pedido recebido. O Tonico entrará em contato para confirmar valores e disponibilidade.";
    } catch {
      result.textContent = "Não foi possível confirmar o envio. Tente novamente.";
    } finally {
      sending = false;
      render();
    }
  };
  render();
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
