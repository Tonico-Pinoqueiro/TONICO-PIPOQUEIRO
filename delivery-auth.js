(async () => {
  const config = window.tonicoDeliveryConfig;
  const status = document.querySelector("#delivery-login-status");
  const enter = document.querySelector("#delivery-sign-in");
  const market = document.querySelector(".delivery-market");
  const signOut = document.querySelector("#delivery-sign-out");
  const adminButton = document.querySelector("#delivery-admin-open");
  const admin = document.querySelector("#delivery-admin");
  const orders = document.querySelector("#delivery-admin-orders");
  const more = document.querySelector("#delivery-admin-more");
  const adminStatus = document.querySelector("#delivery-admin-status");
  if (!config?.url || !config.publicKey || !window.supabase) {
    // Botão liberado; o login real começa a funcionar assim que delivery-config.js for preenchido.
    enter.disabled = false;
    enter.addEventListener("click", () => {
      status.textContent = "O login com Google está sendo configurado pelo Tonico. Enquanto isso, envie seu pedido pelo WhatsApp abaixo — seus itens já vão na mensagem.";
      document.querySelector("#delivery-whatsapp-order")?.focus();
    });
    return;
  }
  const client = supabase.createClient(config.url, config.publicKey, { auth: { flowType: "pkce" } });
  window.tonicoDelivery = { client, user: null };
  enter.disabled = false;
  status.textContent = "";
  enter.addEventListener("click", async () => {
    enter.disabled = true;
    const redirectTo = new URL("delivery.html", location.href);
    for (const [key, value] of new URLSearchParams(location.search)) {
      if (key === "q") redirectTo.searchParams.set(key, value);
    }
    try {
      sessionStorage.setItem("tonico-delivery-checkout", "1");
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo.href } });
      if (error) throw error;
    } catch {
      status.textContent = "Não foi possível abrir o login do Google. Tente novamente.";
      enter.disabled = false;
    }
  });
  signOut.addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) location.reload();
  });
  let activeId;
  client.auth.onAuthStateChange((event, session) => {
    const user = session?.user ?? null;
    window.tonicoDelivery.user = user;
    if (!user && activeId) {
      location.reload();
      return;
    }
    signOut.hidden = !user;
    if (!user || activeId === user.id) return;
    activeId = user.id;
    market.querySelector('[name="email"]').value = user.email ?? "";
    setTimeout(() => market.dispatchEvent(new Event("tonico:checkout-ready")), 0);
    setTimeout(async () => {
      const { data } = await client.rpc("tonico_is_admin");
      adminButton.hidden = data !== true;
    }, 0);
  });

  let offset = 0;
  adminButton.onclick = () => {
    admin.hidden = !admin.hidden;
    if (!admin.hidden && !offset) more.click();
  };
  more.onclick = async () => {
    more.disabled = true;
    const { data, error } = await client.from("tonico_orders").select("*")
      .order("created_at", { ascending: false }).order("id").range(offset, offset + 24);
    if (error) {
      adminStatus.textContent = "Não foi possível carregar os pedidos.";
      more.disabled = false;
      return;
    }
    adminStatus.textContent = data.length || offset ? "" : "Nenhum pedido registrado.";
    for (const order of data) {
      const entry = document.createElement("article");
      const heading = document.createElement("h3");
      heading.textContent = order.customer_name;
      const contact = document.createElement("p");
      contact.textContent = [new Date(order.created_at).toLocaleString("pt-BR"), order.email, order.phone, order.mode, order.address].filter(Boolean).join(" · ");
      const items = document.createElement("ul");
      for (const item of order.items) {
        const line = document.createElement("li");
        line.textContent = [item.quantity + " × " + item.name, item.note].filter(Boolean).join(" · ");
        items.append(line);
      }
      entry.append(heading, contact, items);
      orders.append(entry);
    }
    offset += data.length;
    more.textContent = "Carregar mais pedidos";
    more.hidden = data.length < 25;
    more.disabled = false;
  };
})();
