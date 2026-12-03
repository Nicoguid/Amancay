-- Alerta de stock bajo por producto: el panel avisa cuando a un producto (o a cada una de sus
-- variantes) le quedan esta cantidad de unidades o menos. null = el valor general del panel (5).
-- Dato interno: lo lee y lo escribe solo el panel; el catálogo de la tienda no lo incluye.
alter table public.products
  add column if not exists low_stock_alert integer
  check (low_stock_alert is null or (low_stock_alert >= 0 and low_stock_alert <= 10000));

comment on column public.products.low_stock_alert is 'Avisar en el panel con esta cantidad o menos (null = 5).';
