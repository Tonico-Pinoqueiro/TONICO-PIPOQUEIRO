# Ativar o Delivery Tonico Pipoqueiro

O site pode ser publicado no GitHub Pages. O login e o banco de pedidos dependem de um projeto Supabase com o provedor Google configurado.

1. No SQL Editor do Supabase, execute `delivery-schema.sql`. O esquema permite aos clientes registrar seus próprios pedidos e reserva a leitura dos pedidos à administração.
2. Configure o [login do Google](https://supabase.com/docs/guides/auth/social-login/auth-google) no Supabase e no Google Cloud. Use como callback do Google a URL indicada pelo Supabase. No Supabase, adicione o endereço publicado de `delivery.html` às URLs de redirecionamento. Para manter buscas após o login, autorize também o mesmo caminho com parâmetros de consulta conforme a configuração de redirecionamentos do Supabase.
3. Em `delivery-config.js`, informe a URL do projeto e a chave pública publicável. Mantenha segredos do OAuth e chaves administrativas exclusivamente nos respectivos painéis.
4. Publique os arquivos e adicione um item ao carrinho e use **Finalizar pedido** para entrar com a conta Google do administrador. O item pode ser removido depois. Em Authentication → Users no Supabase, copie o UUID dessa conta. No SQL Editor, conceda o acesso usando o UUID conferido:

```sql
insert into public.tonico_delivery_admins (user_id)
values ('UUID-DA-CONTA-ADMINISTRADORA')
on conflict do nothing;
```

5. Reabra o Delivery após entrar com a conta administradora. O botão **Pedidos dos clientes** abre o painel. Teste também com uma conta comum e confirme que ela só consegue enviar pedidos. Valores, prazo e disponibilidade continuam sujeitos à confirmação do Tonico.
