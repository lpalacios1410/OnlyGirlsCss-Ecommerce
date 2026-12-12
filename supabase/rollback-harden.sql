-- =============================================================================
-- ROLLBACK de 20261212000100_harden_rls.sql
-- Restaura policies, grants, is_admin() y storage EXACTOS del baseline
-- (supabase/baseline.sql). El UPDATE de app_metadata del owner y el trigger
-- NO se revierten (son aditivos e inofensivos).
-- Uso: npx supabase db query --remote -f supabase/rollback-harden.sql
-- (requiere quitar --read-only; es escritura deliberada)
-- =============================================================================

-- 1) is_admin() con el bypass por email (estado anterior)
create or replace function public.is_admin()
 returns boolean
 language sql
 stable
 set search_path to ''
as $function$
  select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower('luisarmando20092009@gmail.com');
$function$;

-- 2) Políticas de products restauradas (nombres originales del wizard)
drop policy if exists products_public_read  on public.products;
drop policy if exists products_admin_insert on public.products;
drop policy if exists products_admin_update on public.products;
drop policy if exists products_admin_delete on public.products;

create policy "Enable insert for anon key"
  on public.products for insert to anon
  with check (true);

create policy "Enable select for everyone"
  on public.products for select to anon
  using (true);

-- 3) own_* originales (FOR ALL TO public)
drop policy if exists own_cart on public.user_cart_items;
drop policy if exists own_favorites on public.user_favorites;

create policy own_cart
  on public.user_cart_items for all to public
  using ((auth.uid() = user_id));

create policy own_favorites
  on public.user_favorites for all to public
  using ((auth.uid() = user_id));

-- 4) Grants originales (excesivos, pero es el estado previo exacto)
grant all on table public.products        to anon, authenticated;
grant all on table public.user_cart_items to anon, authenticated;
grant all on table public.user_favorites  to anon, authenticated;
grant all on sequence public.products_id_seq to anon, authenticated;

-- 5) Storage: reabrir uploads a anon (estado previo)
drop policy if exists "Allow uploads to images-onlygirlsccs" on storage.objects;
create policy "Allow uploads to images-onlygirlsccs"
  on storage.objects for insert to anon, authenticated
  with check ((bucket_id = 'images-onlygirlsccs'::text));

-- 6) Quitar el trigger de provisioning (no existía antes)
drop trigger if exists on_auth_user_created on auth.users;
