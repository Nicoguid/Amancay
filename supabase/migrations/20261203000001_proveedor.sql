-- Proveedor de cada producto. Dato interno del local: lo lee y lo escribe solo el panel
-- (con la clave secreta, del lado del servidor). El catálogo de la tienda no lo incluye.
alter table public.products
  add column if not exists supplier text
  check (supplier is null or length(supplier) <= 80);

comment on column public.products.supplier is 'Proveedor (uso interno del panel, no se muestra en la tienda).';
