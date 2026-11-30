# Delivery Tonico Pipoqueiro — como funciona

## Para o cliente
1. Escolhe os itens no cardápio (`delivery.html`). O pedido fica salvo no aparelho (botão **Meu pedido**).
2. Em **Finalizar pedido**, preenche nome, WhatsApp, entrega ou retirada, endereço e a forma de pagamento (**Pix** ou **cartão de débito**).
3. Em **Confirmar pedido**, o pedido é registrado e aparece o botão **Enviar pedido pelo WhatsApp**, com a mensagem pronta (itens, dados, endereço, pagamento e link de acompanhamento).
4. O cliente acompanha em `acompanhar.html`: Recebido → Aceito → Preparando → A caminho → Entregue.

## Para o Tonico — painel de pedidos
- Endereço: `https://tonico-pinoqueiro.github.io/TONICO-PIPOQUEIRO/painel.html`
- Entre com a senha do painel. Troque a senha inicial em **Trocar senha do painel**.
- Deixe o painel aberto: ele se atualiza a cada 15 segundos e toca um aviso quando chega pedido novo.
- Em cada pedido: botão do próximo passo (Aceitar → Começar a preparar → Saiu para entrega → Entregue), link do WhatsApp do cliente, endereço no Google Maps e **Copiar endereço (Uber Moto)**.

## Configurações (`delivery-config.js`)
- `pixKey` / `pixKeyLabel`: chave Pix mostrada ao cliente.
- `debitPaymentLink`: cole aqui o link de pagamento da **InfinitePay** quando ele estiver pronto. Enquanto ficar vazio, o site avisa que o Tonico envia o link pelo WhatsApp.
- `url` e `publicKey`: conexão com o banco (projeto Supabase **tonico-delivery**). A chave é pública e pode ficar no site.

## Banco de dados
O arquivo `delivery-schema.sql` contém a estrutura já aplicada no projeto Supabase `tonico-delivery`. Os clientes não conseguem ler os pedidos de outras pessoas: cada um só vê o próprio pedido pelo link secreto de acompanhamento.

## Ao publicar no GitHub
Envie **todos** os arquivos, inclusive a pasta `assets` (o vídeo do celular fica lá).
