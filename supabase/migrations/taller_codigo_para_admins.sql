-- Aplicada el 23/12/2026. Un administrador con sesión iniciada obtiene el código del taller principal para vincular su dispositivo.
create or replace function public.taller_codigo() returns text
language sql stable security definer set search_path to 'public'
as $$
  select s.code from public.almix_sync s
  where public.es_admin_tienda()
    and exists (select 1 from public.almix_id_admin a where a.inbox = left(encode(sha256(convert_to(s.code,'UTF8')),'hex'),32))
  limit 1
$$;
revoke all on function public.taller_codigo() from public, anon;
grant execute on function public.taller_codigo() to authenticated;
