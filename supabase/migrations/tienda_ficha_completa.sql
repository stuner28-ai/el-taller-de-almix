-- PENDIENTE de aplicar. Solo agrega: no cambia ni borra datos. La tienda y el panel funcionan igual sin esto (no muestran estos campos).
-- 1) Datos de la ficha: medidas, colores y modelos (cada modelo puede tener su propio precio).
alter table public.tienda_productos
  add column if not exists medidas text not null default '',
  add column if not exists colores text[] not null default '{}',
  add column if not exists variantes jsonb not null default '[]'::jsonb;
comment on column public.tienda_productos.variantes is '[{"nombre":"Sin frasco","precio":26900}] · precio null = el del producto';

-- 2) Textos de «Envíos y pagos» y «Contacto», editables desde el panel.
alter table public.tienda_config
  add column if not exists envios text,
  add column if not exists pagos text,
  add column if not exists horarios text;

-- 3) Permisos: las políticas RLS ya frenan a quien no es administrador; además se quitan los permisos que la tienda no usa.
revoke all on public.tienda_admins from anon, authenticated;
revoke all on public.tienda_pedidos from anon, authenticated;
grant select, delete on public.tienda_pedidos to authenticated;
revoke all on public.tienda_productos from anon, authenticated;
grant select on public.tienda_productos to anon;
grant select, insert, update, delete on public.tienda_productos to authenticated;
revoke all on public.tienda_config from anon, authenticated;
grant select on public.tienda_config to anon;
grant select, update on public.tienda_config to authenticated;
