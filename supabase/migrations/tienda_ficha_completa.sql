-- Aplicada el 23/12/2026. Solo agrega: no cambia ni borra datos.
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
