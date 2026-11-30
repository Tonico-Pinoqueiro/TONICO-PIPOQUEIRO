begin;

create table if not exists public.tonico_delivery_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.tonico_orders (
  customer_id uuid not null references auth.users(id),
  id uuid not null,
  created_at timestamptz not null default now(),
  customer_name text not null,
  email text not null,
  phone text not null,
  mode text not null,
  address text,
  items jsonb not null,
  primary key (customer_id, id)
);

alter table public.tonico_delivery_admins enable row level security;
alter table public.tonico_orders enable row level security;
revoke all on public.tonico_delivery_admins, public.tonico_orders from public, anon, authenticated;
grant select on public.tonico_orders to authenticated;

create or replace function public.tonico_is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.tonico_delivery_admins where user_id = auth.uid()
  );
$$;
revoke all on function public.tonico_is_admin() from public, anon, authenticated;
grant execute on function public.tonico_is_admin() to authenticated;

drop policy if exists tonico_admin_read on public.tonico_orders;
create policy tonico_admin_read on public.tonico_orders
for select to authenticated using ((select public.tonico_is_admin()));

create or replace function public.tonico_submit_order(
  order_id uuid, order_name text, order_email text, order_phone text,
  order_mode text, order_address text, order_items jsonb
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  customer uuid := auth.uid();
  item jsonb;
begin
  if customer is null then
    raise exception 'Acesso indisponível.';
  end if;
  if order_id is null
    or not coalesce(length(trim(order_name)) between 1 and 100, false)
    or not coalesce(length(order_email) <= 254 and order_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$', false)
    or not coalesce(order_phone ~ '^[0-9]{10,15}$', false)
    or not coalesce(order_mode in ('Entrega', 'Retirada na loja'), false)
    or (order_mode = 'Entrega' and not coalesce(length(trim(order_address)) between 1 and 240, false))
    or jsonb_typeof(order_items) is distinct from 'array' then
    raise exception 'Pedido inválido.';
  end if;
  if jsonb_array_length(order_items) not between 1 and 100 then
    raise exception 'Quantidade de itens inválida.';
  end if;
  for item in select value from jsonb_array_elements(order_items) loop
    if not coalesce(
      jsonb_typeof(item->'name') = 'string' and length(item->>'name') between 1 and 160
      and jsonb_typeof(item->'quantity') = 'number' and (item->>'quantity') ~ '^[1-9][0-9]{0,2}$'
      and jsonb_typeof(item->'note') = 'string' and length(item->>'note') <= 160,
      false
    ) then
      raise exception 'Item inválido.';
    end if;
  end loop;
  insert into public.tonico_orders (customer_id, id, customer_name, email, phone, mode, address, items)
  values (customer, order_id, trim(order_name), trim(order_email), order_phone, order_mode,
    case when order_mode = 'Entrega' then trim(order_address) end, order_items)
  on conflict (customer_id, id) do nothing;
end;
$$;
revoke all on function public.tonico_submit_order(uuid,text,text,text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.tonico_submit_order(uuid,text,text,text,text,text,jsonb) to authenticated;

commit;
