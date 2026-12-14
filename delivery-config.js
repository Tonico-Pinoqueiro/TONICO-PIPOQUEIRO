// Configuração do Delivery Tonico Pipoqueiro.
// A chave abaixo é pública (pode ficar no site). Nunca coloque aqui senhas ou chaves secretas.
window.tonicoDeliveryConfig = {
  // Loja nova do Delivery (2026): deixe false até aprovar a versão de teste (/delivery-nova).
  // No dia da troca, mude para true junto com o novo delivery.html.
  lojaNova: false,

  url: "https://dfaihuyhdpfvfnjuvcds.supabase.co",
  publicKey: "sb_publishable_NbAf8LukGSu_2-cL0L1jeA_q12N5Qpe",

  // Endereço oficial do site (usado nos links que o site envia, como o de acompanhar o pedido)
  siteUrl: "https://clubepipoca.com.br/",

  // WhatsApp que recebe os pedidos (55 + DDD + número)
  whatsapp: "5512997546986",

  // ---------------- PREÇOS ----------------
  // Escreva o preço de cada item com PONTO no lugar da vírgula. Ex.: 12.50 = R$ 12,50
  // Deixe null para mostrar "valor a confirmar".
  // Valores sugeridos em 30/11/2026 com base em apps de delivery e mercados — ajuste quando quiser.
  // Quando TODOS os itens do pedido tiverem preço, o site mostra o total,
  // o Pix já vem com o valor certo e a mensagem do WhatsApp leva o total.
  prices: {
    "Pipoca salgada com queijo": 20.00,
    "Pipoca salgada sem queijo": 15.00,
    "Pipoca doce com caramelo sem queijo": 18.00,
    "Pipoca doce com caramelo e queijo": 23.00,
    "Queijo em cubinhos · 200 g": 22.00,
    "Queijo em cubinhos · 500 g": 49.90,
    "Queijo em cubinhos · 1 kg": 94.90,
    "Coca-Cola Original · 200 ml": 4.00,
    "Coca-Cola Sem Açúcar · 200 ml": 4.00,
    "Coca-Cola Original · lata": 7.00,
    "Guaraná Antarctica · lata": 7.00,
    "Coca-Cola Original · 600 ml": 9.00,
    "Coca-Cola Sem Açúcar · 600 ml": 9.00,
    "Guaraná Antarctica · 600 ml": 8.00,
    "Guaraná Antarctica Zero": 8.00,
    "Coca-Cola Sem Açúcar · 2 L": 16.00,
  },

  // ---------------- ITENS EM BREVE ----------------
  // Itens que aparecem no cardápio como "Em breve" e NÃO podem ir para o carrinho.
  // Para liberar um item, apague o nome dele desta lista.
  emBreve: [
    "Queijo em cubinhos · 200 g",
    "Queijo em cubinhos · 500 g",
    "Queijo em cubinhos · 1 kg",
  ],

  // Itens retirados do cardápio (se estiverem num carrinho antigo, saem automaticamente).
  removidos: [
    "Fanta Laranja · lata",
  ],

  // ---------------- PIX ----------------
  pixKey: "16552261000154",          // CNPJ só com números (é assim que o Pix lê a chave)
  pixKeyLabel: "16.552.261/0001-54",
  pixKeyType: "CNPJ",
  pixName: "TONICO PIPOQUEIRO",   // até 25 letras, sem acento
  pixCity: "SAO JOSE CAMPOS",     // até 15 letras, sem acento

  // ---------------- CARTÃO ----------------
  // Cole aqui o link de pagamento da InfinitePay quando tiver.
  // Enquanto estiver vazio, o site avisa que o Tonico envia o link pelo WhatsApp.
  debitPaymentLink: "",

  // ---------------- ENTREGA (UBER) ----------------
  // A entrega é pedida e paga pelo cliente no app do Uber, quando o pedido estiver pronto.
  // Para o botão do Uber já abrir com a retirada no Tonico, preencha as coordenadas:
  // no Google Maps, aperte e segure em cima da loja e copie os números (ex.: -23.2301, -45.8912).
  uberPickup: {
    latitude: null,
    longitude: null,
    nickname: "Tonico Pipoqueiro",
    address: "Av. Cidade Jardim, 681, casa 1 - Jardim Satélite, São José dos Campos - SP, 12231-675",
  },
};
