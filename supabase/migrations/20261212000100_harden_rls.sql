-- =============================================================================
-- Endurecimiento de seguridad: privilegios mínimos + RLS coherente
-- Fecha: 2026-12-12 · Depende de: baseline 20261212000000 (documental)
--
-- Qué corrige (verificado contra el esquema remoto real):
--   1. GRANTs excesivos: anon/authenticated tenían DELETE/TRUNCATE/TRIGGER/
--      MAINTAIN/REFERENCES sobre TODAS las tablas public.
--   2. Política "Enable insert for anon key" en products: cualquier poseedor
--      de la anon key (¡está en el bundle público!) puede crear productos.
--   3. products no tenía NINGUNA política de UPDATE/DELETE: el CRUD del admin
--      vía Express (anon key) estaba roto silenciosamente para editar/borrar.
--   4. handle_new_user() existía pero NO había trigger en auth.users: el rol
--      admin nunca se asignaba; el acceso admin dependía del email hardcodeado.
--   5. is_admin() tenía backdoor por email (no rotatable sin desplegar SQL).
--   6. Storage: "Allow uploads…" permitía INSERT ilimitado a anon en el bucket.
--
-- ORDEN deliberate: el paso 0 asigna el rol ANTES de quitar el bypass por
-- email del paso 2, para que el owner no pierda acceso al aplicar.
-- =============================================================================

-- ── 0) Owner: role admin explícito en app_metadata (idempotente) ─────────────
update auth.users
   set raw_app_meta_data =
       coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
 where lower(email) = 'luisarmando20092009@gmail.com';

-- ── 1) Activar el trigger de provisioning que faltaba ────────────────────────
-- handle_new_user() (ya definida) asigna role=admin solo al crear la cuenta
-- del owner; es lógica de provisioning, no un bypass de autenticación.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── 2) is_admin(): solo app_metadata, sin email hardcodeado ──────────────────
create or replace function public.is_admin()
 returns boolean
 language sql
 stable
 set search_path to ''
as $function$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin';
$function$;

-- ── 3) Revocar privilegios excesivos y otorgar mínimo necesario ─────────────
revoke all on table public.products         from anon, authenticated;
revoke all on table public.user_cart_items  from anon, authenticated;
revoke all on table public.user_favorites   from anon, authenticated;
revoke all on sequence public.products_id_seq from anon, authenticated;

-- Catálogo: lectura pública (el frontend y Express con anon key leen productos)
grant select on table public.products to anon, authenticated;

-- Secuencia de products: solo para el insert del admin (rol authenticated)
grant usage, select on sequence public.products_id_seq to authenticated;

-- Datos propios del usuario: escritura limitada a su user_id vía políticas own_*
grant select, insert, update, delete on table public.user_cart_items to authenticated;
grant select, insert, update, delete on table public.user_favorites  to authenticated;

-- ── 4) Políticas de products: sustituir las heredadas del wizard ─────────────
drop policy if exists "Enable insert for anon key" on public.products;
drop policy if exists "Enable select for everyone" on public.products;

create policy products_public_read
  on public.products for select
  to public
  using (true);

create policy products_admin_insert
  on public.products for insert
  to authenticated
  with check (public.is_admin());

create policy products_admin_update
  on public.products for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy products_admin_delete
  on public.products for delete
  to authenticated
  using (public.is_admin());

-- ── 5) Políticas de datos propios: acotar de "public" a "authenticated" ──────
-- own_* actuales son FOR ALL TO public; con anon ya sin grant no explota,
-- pero se acotan por higiene de defensa en profundidad.
drop policy if exists own_cart on public.user_cart_items;
drop policy if exists own_favorites on public.user_favorites;

create policy own_cart
  on public.user_cart_items for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy own_favorites
  on public.user_favorites for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── 6) Storage: cerrar la subida abierta a anon ──────────────────────────────
-- Las políticas products_images_admin_* (authenticated + is_admin()) ya
-- cubren la subida legítima; la del wizard PERMITIVE sumaba a anon.
drop policy if exists "Allow uploads to images-onlygirlsccs" on storage.objects;
