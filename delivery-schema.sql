-- Delivery Tonico Pipoqueiro: pedidos sem login, acompanhamento por link e painel do Tonico.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.delivery_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_name text not null,
  phone text not null,
  mode text not null check (mode in ('Entrega', 'Retirada na loja')),
  address text,
  district text,
  complement text,
  payment text not null check (payment in ('Pix', 'Cartão de débito')),
  notes text,
  items jsonb not null,
  status text not null default 'recebido'
    check (status in ('recebido', 'aceito', 'preparando', 'a_caminho', 'entregue', 'cancelado')),
  status_updated_at timestamptz not null default now()
);
create index if not exists delivery_orders_created_idx on public.delivery_orders (created_at desc);
create index if not exists delivery_orders_phone_idx on public.delivery_orders (phone, created_at desc);

create table if not exists public.delivery_admin (
  id int primary key check (id = 1),
  password_hash text not null
);
create table if not exists public.delivery_admin_failures (
  at timestamptz not null default now()
);
create index if not exists delivery_admin_failures_at_idx on public.delivery_admin_failures (at);

alter table public.delivery_orders enable row level security;
alter table public.delivery_admin enable row level security;
alter table public.delivery_admin_failures enable row level security;
revoke all on public.delivery_orders, public.delivery_admin, public.delivery_admin_failures from public, anon, authenticated;

-- Cliente: registra o pedido (sem login)
create or replace function public.place_order(
  p_name text, p_phone text, p_mode text, p_address text, p_district text,
  p_complement text, p_payment text, p_notes text, p_items jsonb
) returns json
language plpgsql security definer set search_path = ''
as $$
declare
  item jsonb;
  new_code text;
  new_token uuid;
  digits text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if not coalesce(length(trim(p_name)) between 2 and 100, false) then raise exception 'Informe seu nome.'; end if;
  if length(digits) not between 10 and 13 then raise exception 'Informe o WhatsApp com DDD.'; end if;
  if p_mode is null or p_mode not in ('Entrega', 'Retirada na loja') then raise exception 'Escolha entrega ou retirada.'; end if;
  if p_mode = 'Entrega' and (
       not coalesce(length(trim(p_address)) between 3 and 160, false)
    or not coalesce(length(trim(p_district)) between 2 and 80, false)) then
    raise exception 'Informe rua, número e bairro.';
  end if;
  if length(coalesce(p_complement, '')) > 120 or length(coalesce(p_notes, '')) > 300 then raise exception 'Texto muito longo.'; end if;
  if p_payment is null or p_payment not in ('Pix', 'Cartão de débito') then raise exception 'Escolha a forma de pagamento.'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Seu carrinho está vazio.';
  end if;
  for item in select value from jsonb_array_elements(p_items) loop
    if not coalesce(
      jsonb_typeof(item->'name') = 'string' and length(item->>'name') between 1 and 160
      and jsonb_typeof(item->'quantity') = 'number' and (item->>'quantity') ~ '^[1-9][0-9]{0,2}$'
      and jsonb_typeof(item->'note') = 'string' and length(item->>'note') <= 160, false) then
      raise exception 'Item inválido no carrinho.';
    end if;
  end loop;
  if (select count(*) from public.delivery_orders where phone = digits and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from public.delivery_orders where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Muitos pedidos seguidos. Aguarde alguns minutos ou chame o Tonico no WhatsApp.';
  end if;
  loop
    new_code := 'TP-' || lpad((floor(random() * 100000))::int::text, 5, '0');
    exit when not exists (select 1 from public.delivery_orders where code = new_code);
  end loop;
  insert into public.delivery_orders (code, customer_name, phone, mode, address, district, complement, payment, notes, items)
  values (new_code, trim(p_name), digits, p_mode,
    case when p_mode = 'Entrega' then trim(p_address) end,
    case when p_mode = 'Entrega' then trim(p_district) end,
    case when p_mode = 'Entrega' then nullif(trim(p_complement), '') end,
    p_payment, nullif(trim(p_notes), ''), p_items)
  returning token into new_token;
  return json_build_object('code', new_code, 'token', new_token);
end;
$$;

-- Cliente: acompanha o pedido pelo link secreto
create or replace function public.track_order(p_token uuid) returns json
language sql stable security definer set search_path = ''
as $$
  select json_build_object('code', code, 'created_at', created_at, 'status', status,
    'status_updated_at', status_updated_at, 'mode', mode, 'payment', payment, 'items', items)
  from public.delivery_orders where token = p_token;
$$;

-- Painel do Tonico: senha própria, com limite de tentativas
create or replace function public.delivery_admin_ok(p_password text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare ok boolean;
begin
  delete from public.delivery_admin_failures where at < now() - interval '1 day';
  if (select count(*) from public.delivery_admin_failures where at > now() - interval '15 minutes') >= 20 then
    return false;
  end if;
  select password_hash = extensions.crypt(coalesce(p_password, ''), password_hash) into ok
  from public.delivery_admin where id = 1;
  if not coalesce(ok, false) then
    insert into public.delivery_admin_failures default values;
    return false;
  end if;
  return true;
end;
$$;

create or replace function public.admin_list_orders(p_password text, p_scope text default 'ativos') returns json
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.delivery_admin_ok(p_password) then
    return json_build_object('error', 'Senha incorreta ou muitas tentativas. Aguarde 15 minutos se errou várias vezes.');
  end if;
  return json_build_object('orders', coalesce((
    select json_agg(o order by o.created_at desc) from (
      select id, code, created_at, customer_name, phone, mode, address, district, complement,
             payment, notes, items, status, status_updated_at
      from public.delivery_orders
      where p_scope = 'todos' or status not in ('entregue', 'cancelado')
         or status_updated_at > now() - interval '12 hours'
      order by created_at desc
      limit 200
    ) o), '[]'::json));
end;
$$;

create or replace function public.admin_set_status(p_password text, p_order uuid, p_status text) returns json
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.delivery_admin_ok(p_password) then
    return json_build_object('error', 'Senha incorreta.');
  end if;
  if p_status not in ('recebido', 'aceito', 'preparando', 'a_caminho', 'entregue', 'cancelado') then
    return json_build_object('error', 'Status inválido.');
  end if;
  update public.delivery_orders set status = p_status, status_updated_at = now() where id = p_order;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.admin_change_password(p_password text, p_new text) returns json
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.delivery_admin_ok(p_password) then
    return json_build_object('error', 'Senha atual incorreta.');
  end if;
  if length(coalesce(p_new, '')) < 8 then
    return json_build_object('error', 'A nova senha precisa ter pelo menos 8 caracteres.');
  end if;
  update public.delivery_admin set password_hash = extensions.crypt(p_new, extensions.gen_salt('bf')) where id = 1;
  return json_build_object('ok', true);
end;
$$;

revoke all on function public.place_order(text,text,text,text,text,text,text,text,jsonb) from public;
revoke all on function public.track_order(uuid) from public;
revoke all on function public.delivery_admin_ok(text) from public, anon, authenticated;
revoke all on function public.admin_list_orders(text,text) from public;
revoke all on function public.admin_set_status(text,uuid,text) from public;
revoke all on function public.admin_change_password(text,text) from public;
grant execute on function public.place_order(text,text,text,text,text,text,text,text,jsonb) to anon, authenticated;
grant execute on function public.track_order(uuid) to anon, authenticated;
grant execute on function public.admin_list_orders(text,text) to anon, authenticated;
grant execute on function public.admin_set_status(text,uuid,text) to anon, authenticated;
grant execute on function public.admin_change_password(text,text) to anon, authenticated;

-- Senha inicial do painel (troque depois em painel.html):
-- insert into public.delivery_admin (id, password_hash)
-- values (1, extensions.crypt('SUA-SENHA', extensions.gen_salt('bf')))
-- on conflict (id) do update set password_hash = excluded.password_hash;

-- ---------------------------------------------------------------
-- Atualização (30/11/2026): status "pronto", preços nos itens,
-- token no painel e endereço no acompanhamento (para pedir o Uber).
-- Já aplicada no projeto tonico-delivery.
-- ---------------------------------------------------------------
alter table public.delivery_orders drop constraint if exists delivery_orders_status_check;
alter table public.delivery_orders add constraint delivery_orders_status_check
  check (status in ('recebido', 'aceito', 'preparando', 'pronto', 'a_caminho', 'entregue', 'cancelado'));
-- place_order: aceita "price" (número ou null) em cada item.
-- track_order: devolve também "address" (só do próprio pedido, pelo link secreto).
-- admin_list_orders: devolve também "token" (para o link de acompanhamento).
-- admin_set_status: aceita "pronto".
