-- =============================================================================
-- Recargo por pagar con Mercado Pago
-- -----------------------------------------------------------------------------
-- Pedido de la dueña: si se paga con Mercado Pago, el cliente paga además la comisión
-- de Mercado Pago, para que al local le quede el precio entero.
-- La comisión (tasa) la manda el servidor de Next (storeConfig: MP_FEE_RATE); el cálculo
-- se hace acá, igual que el resto de los importes, nunca en el navegador.
-- =============================================================================

alter table public.orders
  add column if not exists payment_surcharge numeric(12, 2) not null default 0 check (payment_surcharge >= 0);

comment on column public.orders.payment_surcharge is 'Recargo por pagar con Mercado Pago (ya incluido en total).';

-- El total ahora es productos + envío + recargo.
alter table public.orders drop constraint if exists orders_total_ok;
alter table public.orders add constraint orders_total_ok check (total = subtotal + shipping_cost + payment_surcharge);

-- create_order suma un parámetro: se borra la versión anterior para no dejar dos.
drop function if exists public.create_order(jsonb, jsonb, text, numeric, text, jsonb, interval);

create or replace function public.create_order(
  p_customer         jsonb,
  p_items            jsonb,
  p_shipping_method  text,
  p_shipping_cost    numeric,
  p_payment_method   text,
  p_consents         jsonb default '[]'::jsonb,
  p_expires_in       interval default interval '24 hours',
  p_payment_surcharge_rate numeric default 0
)
returns public.orders
language plpgsql
set search_path = ''
as $$
declare
  v_order     public.orders;
  v_item      record;
  v_product   public.products;
  v_variant   public.product_variants;
  v_price     numeric(12, 2);
  v_subtotal  numeric(12, 2) := 0;
  v_base      numeric(12, 2);
  v_surcharge numeric(12, 2) := 0;
begin
  if p_payment_surcharge_rate is null or p_payment_surcharge_rate < 0 or p_payment_surcharge_rate >= 0.3 then
    raise exception 'recargo_invalido';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'carrito_vacio';
  end if;

  -- 1) Pedido vacío (los importes se completan abajo).
  insert into public.orders (
    customer_name, customer_email, customer_phone, customer_dni,
    address, city, postal_code, notes,
    shipping_method, shipping_cost, payment_method,
    subtotal, total, expires_at
  ) values (
    trim(p_customer->>'name'),
    lower(trim(p_customer->>'email')),
    trim(p_customer->>'phone'),
    nullif(regexp_replace(coalesce(p_customer->>'dni', ''), '\D', '', 'g'), ''),
    nullif(trim(p_customer->>'address'), ''),
    nullif(trim(p_customer->>'city'), ''),
    nullif(trim(p_customer->>'postal_code'), ''),
    nullif(trim(p_customer->>'notes'), ''),
    p_shipping_method, p_shipping_cost, p_payment_method,
    0, p_shipping_cost,
    case when p_payment_method = 'mostrador' then null else now() + p_expires_in end
  )
  returning * into v_order;

  -- 2) Renglones. Si el mismo producto viene dos veces, se suman las cantidades.
  for v_item in
    select x.product_id, nullif(x.variant_id, '') as variant_id, sum(x.quantity)::int as quantity
    from jsonb_to_recordset(p_items) as x(product_id text, variant_id text, quantity int)
    group by x.product_id, nullif(x.variant_id, '')
    order by x.product_id, nullif(x.variant_id, '')   -- orden fijo: evita bloqueos cruzados
  loop
    if v_item.quantity is null or v_item.quantity < 1 or v_item.quantity > 50 then
      raise exception 'cantidad_invalida';
    end if;

    select * into v_product
    from public.products
    where id = v_item.product_id and active
    for update;

    if not found then
      raise exception 'producto_no_disponible:%', v_item.product_id;
    end if;

    if v_item.variant_id is null then
      if exists (select 1 from public.product_variants where product_id = v_product.id) then
        raise exception 'falta_variante:%', v_product.id;
      end if;

      if v_product.stock < v_item.quantity then
        raise exception 'sin_stock:%', v_product.id;
      end if;

      update public.products set stock = stock - v_item.quantity where id = v_product.id;
      v_price := v_product.price;
      v_variant := null;
    else
      select * into v_variant
      from public.product_variants
      where id = v_item.variant_id and product_id = v_product.id
      for update;

      if not found then
        raise exception 'variante_invalida:%', v_item.variant_id;
      end if;

      if v_variant.stock < v_item.quantity then
        raise exception 'sin_stock:%', v_variant.id;
      end if;

      update public.product_variants set stock = stock - v_item.quantity where id = v_variant.id;
      v_price := v_variant.price;
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, variant_name, product_image,
      category, quantity, unit_price, total_price
    ) values (
      v_order.id, v_product.id, v_variant.id, v_product.name, v_variant.name, v_product.images[1],
      v_product.category, v_item.quantity, v_price, v_price * v_item.quantity
    );

    v_subtotal := v_subtotal + v_price * v_item.quantity;
  end loop;

  -- 3) Importes finales. Con Mercado Pago se suma el recargo que cubre su comisión:
  --    total = base / (1 - comisión), redondeado para arriba al peso. Así, después de que
  --    Mercado Pago se lleva su parte, al local le queda la base entera.
  v_base := v_subtotal + p_shipping_cost;
  if p_payment_method = 'mercadopago' and p_payment_surcharge_rate > 0 then
    v_surcharge := ceil(v_base / (1 - p_payment_surcharge_rate)) - v_base;
  end if;

  update public.orders
  set subtotal = v_subtotal, payment_surcharge = v_surcharge, total = v_base + v_surcharge
  where id = v_order.id
  returning * into v_order;

  -- 4) Consentimientos del checkout.
  insert into public.consents (order_id, doc, version, decision, method, page)
  select v_order.id, c.doc, c.version, c.decision, c.method, c.page
  from jsonb_to_recordset(coalesce(p_consents, '[]'::jsonb))
       as c(doc text, version text, decision text, method text, page text);

  insert into public.order_events (order_id, type, to_value, source)
  values (v_order.id, 'creado', v_order.status, 'cliente');

  return v_order;
end;
$$;

create or replace function public.find_order_public(p_code text, p_email text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'order_number',    o.order_number,
    'created_at',      o.created_at,
    'status',          o.status,
    'payment_status',  o.payment_status,
    'payment_method',  o.payment_method,
    'shipping_method', o.shipping_method,
    'shipping_cost',   o.shipping_cost,
    'subtotal',        o.subtotal,
    'payment_surcharge', o.payment_surcharge,
    'total',           o.total,
    'customer_name',   split_part(o.customer_name, ' ', 1),   -- solo el nombre de pila
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', i.product_name, 'variant_name', i.variant_name,
        'product_image', i.product_image, 'quantity', i.quantity,
        'unit_price', i.unit_price, 'total_price', i.total_price
      ) order by i.id)
      from public.order_items i where i.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.order_number = upper(trim(p_code))
    and o.customer_email = lower(trim(p_email))
    and not o.is_sample;
$$;

revoke all on function public.create_order(jsonb, jsonb, text, numeric, text, jsonb, interval, numeric) from public, anon, authenticated;
grant execute on function public.create_order(jsonb, jsonb, text, numeric, text, jsonb, interval, numeric) to service_role;
revoke all on function public.find_order_public(text, text) from public, anon, authenticated;
grant execute on function public.find_order_public(text, text) to service_role;
