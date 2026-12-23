-- PROPUESTA, sin aplicar. Refuerzo: las políticas RLS ya frenan a quien no es administrador; esto además quita los permisos de tabla que la tienda no usa.
revoke all on public.tienda_admins from anon, authenticated;
revoke all on public.tienda_pedidos from anon, authenticated;
grant select, delete on public.tienda_pedidos to authenticated;
revoke all on public.tienda_productos from anon, authenticated;
grant select on public.tienda_productos to anon;
grant select, insert, update, delete on public.tienda_productos to authenticated;
revoke all on public.tienda_config from anon, authenticated;
grant select on public.tienda_config to anon;
grant select, update on public.tienda_config to authenticated;
