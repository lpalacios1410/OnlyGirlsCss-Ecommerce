-- =============================================================================
-- Fix post-endurecimiento: privilegios de escritura sobre products.
--
-- La migración 20261212000100 revocó TODO a anon/authenticated y re-otorgó
-- solo SELECT sobre public.products. Las policies products_admin_* (RLS)
-- nunca llegan a evaluarse: Postgres chequea primero el GRANT y devuelve
-- "permission denied for table products" para INSERT/UPDATE/DELETE.
--
-- Capas (ambas necesarias, en este orden):
--   1. GRANT  → authenticated PUEDE intentar insert/update/delete (esto)
--   2. RLS    → solo lo logra si public.is_admin() (ya existe, 20261212000100)
-- anon NO recibe nada de escritura: queda solo SELECT.
-- =============================================================================

grant insert, update, delete on table public.products to authenticated;
