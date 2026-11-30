// Configuração do Delivery Tonico Pipoqueiro.
// A chave abaixo é pública (pode ficar no site). Nunca coloque aqui senhas ou chaves secretas.
window.tonicoDeliveryConfig = {
  url: "https://dfaihuyhdpfvfnjuvcds.supabase.co",
  publicKey: "sb_publishable_NbAf8LukGSu_2-cL0L1jeA_q12N5Qpe",

  // WhatsApp que recebe os pedidos (55 + DDD + número)
  whatsapp: "5512997546986",

  // Pix
  pixKey: "+5512997546986",
  pixKeyLabel: "(12) 99754-6986",
  pixKeyType: "telefone",
  pixName: "Tonico Pipoqueiro",

  // Cartão de débito: cole aqui o link de pagamento da InfinitePay quando tiver
  // (ex.: "https://checkout.infinitepay.io/...").
  // Enquanto estiver vazio, o site avisa que o Tonico envia o link pelo WhatsApp.
  debitPaymentLink: "",
};
