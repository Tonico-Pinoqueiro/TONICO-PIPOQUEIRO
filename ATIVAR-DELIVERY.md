# Delivery Tonico Pipoqueiro — como funciona

## Para o cliente
1. Escolhe os itens no cardápio (`delivery.html`). O pedido fica salvo no aparelho (botão **Meu pedido**), com o total quando os preços estiverem preenchidos.
2. Em **Finalizar pedido**, preenche nome, WhatsApp, entrega ou retirada, endereço e a forma de pagamento (**Pix** ou **cartão**).
3. Em **Confirmar pedido**, o pedido é registrado e aparece:
   - o botão **Enviar pedido pelo WhatsApp** (mensagem pronta com itens, total, endereço, pagamento e link de acompanhamento);
   - o **Pix copia e cola e QR Code com o valor exato** (quando todos os itens têm preço);
   - o botão **Enviar comprovante no WhatsApp**.
4. A entrega é por conta do cliente: quando o pedido fica **pronto**, a página de acompanhamento mostra os endereços de retirada e entrega e o botão **Abrir o Uber**.
5. Status: Aguardando pagamento → Pagamento confirmado → Preparando → Pronto (pedir Uber) → A caminho → Entregue. Não precisa de login: o link do pedido vai na mensagem do WhatsApp.

## Para o Tonico — painel de pedidos
- Endereço: `https://tonico-pinoqueiro.github.io/TONICO-PIPOQUEIRO/painel.html`
- Entre com a senha do painel. Troque a senha inicial em **Trocar senha do painel**.
- Deixe o painel aberto: ele se atualiza a cada 15 segundos e toca um aviso quando chega pedido novo.
- Em cada pedido: botão do próximo passo (**Confirmar pagamento → Começar a preparar → Pronto — avisar cliente → Uber retirou o pedido → Entregue**), total, WhatsApp do cliente e endereço no Google Maps.
- **Pronto — avisar cliente** abre o WhatsApp do cliente com a mensagem pronta e o link para ele pedir o Uber.
- **Avisar cliente** manda a mensagem do status atual a qualquer momento.

## Configurações (`delivery-config.js`)
- `prices`: preço de cada item (ex.: `12.50`). Sem preço, aparece "valor a confirmar".
- `uberPickup.latitude` / `longitude`: coordenadas da loja no Google Maps, para o botão do Uber já abrir com a retirada no Tonico.
- `pixKey` / `pixKeyLabel`: chave Pix mostrada ao cliente.
- `debitPaymentLink`: cole aqui o link de pagamento da **InfinitePay** quando ele estiver pronto. Enquanto ficar vazio, o site avisa que o Tonico envia o link pelo WhatsApp. Atenção: segundo a InfinitePay, links e checkout online aceitam crédito e Pix; débito só na maquininha/InfiniteTap (presencial).
- `url` e `publicKey`: conexão com o banco (projeto Supabase **tonico-delivery**). A chave é pública e pode ficar no site.

## Banco de dados
O arquivo `delivery-schema.sql` contém a estrutura já aplicada no projeto Supabase `tonico-delivery`. Os clientes não conseguem ler os pedidos de outras pessoas: cada um só vê o próprio pedido pelo link secreto de acompanhamento.

## Ao publicar no GitHub
Envie **todos** os arquivos, inclusive a pasta `assets` (o vídeo do celular fica lá).
