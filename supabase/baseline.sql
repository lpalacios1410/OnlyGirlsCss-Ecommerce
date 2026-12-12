-- =============================================================================
-- BASELINE (documentacion del estado real, NO se aplica a la BD)
-- Captura 2026-12-12: supabase db query --remote + schema-export.sql
-- ref: uaeahanwhnkyplkwwdas Â· Postgres 17.11
-- Las correcciones van en 20261212000100_harden_rls.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE EXTENSION IF NOT EXISTS supabase_vault;

CREATE EXTENSION IF NOT EXISTS uuid-ossp;

CREATE TABLE public.products (
  id bigint DEFAULT nextval('products_id_seq'::regclass) NOT NULL,
  nombre text NOT NULL,
  tipo text NOT NULL,
  precio numeric(10,2) NOT NULL,
  descripcion text DEFAULT ''::text,
  disponible boolean DEFAULT true,
  medidas jsonb DEFAULT '[]'::jsonb,
  image_url text NOT NULL
);

CREATE TABLE public.user_cart_items (
  user_id uuid NOT NULL,
  items jsonb DEFAULT '[]'::jsonb NOT NULL,
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.user_favorites (
  user_id uuid NOT NULL,
  product_id bigint NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.products ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE public.user_cart_items ADD CONSTRAINT user_cart_items_pkey PRIMARY KEY (user_id);

ALTER TABLE public.user_cart_items ADD CONSTRAINT user_cart_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);

ALTER TABLE public.user_favorites ADD CONSTRAINT user_favorites_pkey PRIMARY KEY (user_id, product_id);

ALTER TABLE public.user_favorites ADD CONSTRAINT user_favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id);

CREATE INDEX idx_user_favorites_user_id ON public.user_favorites USING btree (user_id);

CREATE UNIQUE INDEX products_pkey ON public.products USING btree (id);

CREATE UNIQUE INDEX user_cart_items_pkey ON public.user_cart_items USING btree (user_id);

CREATE UNIQUE INDEX user_favorites_pkey ON public.user_favorites USING btree (user_id, product_id);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_cart_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable insert for anon key" ON public.products AS PERMISSIVE FOR INSERT TO anon USING (TRUE) WITH CHECK (true);

CREATE POLICY "Enable select for everyone" ON public.products AS PERMISSIVE FOR SELECT TO anon USING (true);

CREATE POLICY own_cart ON public.user_cart_items AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));

CREATE POLICY own_favorites ON public.user_favorites AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
begin
  if new.email = 'luisarmando20092009@gmail.com' then
    new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select
    coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
    or lower(coalesce(auth.jwt() ->> 'email', '')) = lower('luisarmando20092009@gmail.com');
$function$;

GRANT DELETE ON TABLE public.products TO anon;

GRANT DELETE ON TABLE public.products TO authenticated;

GRANT DELETE ON TABLE public.products TO postgres;

GRANT DELETE ON TABLE public.products TO service_role;

GRANT DELETE ON TABLE public.user_cart_items TO anon;

GRANT DELETE ON TABLE public.user_cart_items TO authenticated;

GRANT DELETE ON TABLE public.user_cart_items TO postgres;

GRANT DELETE ON TABLE public.user_cart_items TO service_role;

GRANT DELETE ON TABLE public.user_favorites TO anon;

GRANT DELETE ON TABLE public.user_favorites TO authenticated;

GRANT DELETE ON TABLE public.user_favorites TO postgres;

GRANT DELETE ON TABLE public.user_favorites TO service_role;

GRANT INSERT ON TABLE public.products TO anon;

GRANT INSERT ON TABLE public.products TO authenticated;

GRANT INSERT ON TABLE public.products TO postgres;

GRANT INSERT ON TABLE public.products TO service_role;

GRANT INSERT ON TABLE public.user_cart_items TO anon;

GRANT INSERT ON TABLE public.user_cart_items TO authenticated;

GRANT INSERT ON TABLE public.user_cart_items TO postgres;

GRANT INSERT ON TABLE public.user_cart_items TO service_role;

GRANT INSERT ON TABLE public.user_favorites TO anon;

GRANT INSERT ON TABLE public.user_favorites TO authenticated;

GRANT INSERT ON TABLE public.user_favorites TO postgres;

GRANT INSERT ON TABLE public.user_favorites TO service_role;

GRANT MAINTAIN ON TABLE public.products TO anon;

GRANT MAINTAIN ON TABLE public.products TO authenticated;

GRANT MAINTAIN ON TABLE public.products TO postgres;

GRANT MAINTAIN ON TABLE public.products TO service_role;

GRANT MAINTAIN ON TABLE public.user_cart_items TO anon;

GRANT MAINTAIN ON TABLE public.user_cart_items TO authenticated;

GRANT MAINTAIN ON TABLE public.user_cart_items TO postgres;

GRANT MAINTAIN ON TABLE public.user_cart_items TO service_role;

GRANT MAINTAIN ON TABLE public.user_favorites TO anon;

GRANT MAINTAIN ON TABLE public.user_favorites TO authenticated;

GRANT MAINTAIN ON TABLE public.user_favorites TO postgres;

GRANT MAINTAIN ON TABLE public.user_favorites TO service_role;

GRANT REFERENCES ON TABLE public.products TO anon;

GRANT REFERENCES ON TABLE public.products TO authenticated;

GRANT REFERENCES ON TABLE public.products TO postgres;

GRANT REFERENCES ON TABLE public.products TO service_role;

GRANT REFERENCES ON TABLE public.user_cart_items TO anon;

GRANT REFERENCES ON TABLE public.user_cart_items TO authenticated;

GRANT REFERENCES ON TABLE public.user_cart_items TO postgres;

GRANT REFERENCES ON TABLE public.user_cart_items TO service_role;

GRANT REFERENCES ON TABLE public.user_favorites TO anon;

GRANT REFERENCES ON TABLE public.user_favorites TO authenticated;

GRANT REFERENCES ON TABLE public.user_favorites TO postgres;

GRANT REFERENCES ON TABLE public.user_favorites TO service_role;

GRANT SELECT ON SEQUENCE public.products_id_seq TO anon;

GRANT SELECT ON SEQUENCE public.products_id_seq TO authenticated;

GRANT SELECT ON SEQUENCE public.products_id_seq TO postgres;

GRANT SELECT ON SEQUENCE public.products_id_seq TO service_role;

GRANT SELECT ON TABLE public.products TO anon;

GRANT SELECT ON TABLE public.products TO authenticated;

GRANT SELECT ON TABLE public.products TO postgres;

GRANT SELECT ON TABLE public.products TO service_role;

GRANT SELECT ON TABLE public.user_cart_items TO anon;

GRANT SELECT ON TABLE public.user_cart_items TO authenticated;

GRANT SELECT ON TABLE public.user_cart_items TO postgres;

GRANT SELECT ON TABLE public.user_cart_items TO service_role;

GRANT SELECT ON TABLE public.user_favorites TO anon;

GRANT SELECT ON TABLE public.user_favorites TO authenticated;

GRANT SELECT ON TABLE public.user_favorites TO postgres;

GRANT SELECT ON TABLE public.user_favorites TO service_role;

GRANT TRIGGER ON TABLE public.products TO anon;

GRANT TRIGGER ON TABLE public.products TO authenticated;

GRANT TRIGGER ON TABLE public.products TO postgres;

GRANT TRIGGER ON TABLE public.products TO service_role;

GRANT TRIGGER ON TABLE public.user_cart_items TO anon;

GRANT TRIGGER ON TABLE public.user_cart_items TO authenticated;

GRANT TRIGGER ON TABLE public.user_cart_items TO postgres;

GRANT TRIGGER ON TABLE public.user_cart_items TO service_role;

GRANT TRIGGER ON TABLE public.user_favorites TO anon;

GRANT TRIGGER ON TABLE public.user_favorites TO authenticated;

GRANT TRIGGER ON TABLE public.user_favorites TO postgres;

GRANT TRIGGER ON TABLE public.user_favorites TO service_role;

GRANT TRUNCATE ON TABLE public.products TO anon;

GRANT TRUNCATE ON TABLE public.products TO authenticated;

GRANT TRUNCATE ON TABLE public.products TO postgres;

GRANT TRUNCATE ON TABLE public.products TO service_role;

GRANT TRUNCATE ON TABLE public.user_cart_items TO anon;

GRANT TRUNCATE ON TABLE public.user_cart_items TO authenticated;

GRANT TRUNCATE ON TABLE public.user_cart_items TO postgres;

GRANT TRUNCATE ON TABLE public.user_cart_items TO service_role;

GRANT TRUNCATE ON TABLE public.user_favorites TO anon;

GRANT TRUNCATE ON TABLE public.user_favorites TO authenticated;

GRANT TRUNCATE ON TABLE public.user_favorites TO postgres;

GRANT TRUNCATE ON TABLE public.user_favorites TO service_role;

GRANT UPDATE ON SEQUENCE public.products_id_seq TO anon;

GRANT UPDATE ON SEQUENCE public.products_id_seq TO authenticated;

GRANT UPDATE ON SEQUENCE public.products_id_seq TO postgres;

GRANT UPDATE ON SEQUENCE public.products_id_seq TO service_role;

GRANT UPDATE ON TABLE public.products TO anon;

GRANT UPDATE ON TABLE public.products TO authenticated;

GRANT UPDATE ON TABLE public.products TO postgres;

GRANT UPDATE ON TABLE public.products TO service_role;

GRANT UPDATE ON TABLE public.user_cart_items TO anon;

GRANT UPDATE ON TABLE public.user_cart_items TO authenticated;

GRANT UPDATE ON TABLE public.user_cart_items TO postgres;

GRANT UPDATE ON TABLE public.user_cart_items TO service_role;

GRANT UPDATE ON TABLE public.user_favorites TO anon;

GRANT UPDATE ON TABLE public.user_favorites TO authenticated;

GRANT UPDATE ON TABLE public.user_favorites TO postgres;

GRANT UPDATE ON TABLE public.user_favorites TO service_role;

GRANT USAGE ON SEQUENCE public.products_id_seq TO anon;

GRANT USAGE ON SEQUENCE public.products_id_seq TO authenticated;

GRANT USAGE ON SEQUENCE public.products_id_seq TO postgres;

GRANT USAGE ON SEQUENCE public.products_id_seq TO service_role;


-- ── Storage (captura complementaria 2026-12-12) ──
BUCKET: images-onlygirlsccs | public=true | file_size_limit=null | allowed_mime=null

CREATE POLICY "Allow reads from images-onlygirlsccs" ON storage.objects AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((bucket_id = 'images-onlygirlsccs'::text));

CREATE POLICY "Allow uploads to images-onlygirlsccs" ON storage.objects AS PERMISSIVE FOR INSERT TO anon, authenticated USING (TRUE) WITH CHECK ((bucket_id = 'images-onlygirlsccs'::text));

CREATE POLICY products_images_admin_delete ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'images-onlygirlsccs'::text) AND is_admin()));

CREATE POLICY products_images_admin_insert ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated USING (TRUE) WITH CHECK (((bucket_id = 'images-onlygirlsccs'::text) AND is_admin()));

CREATE POLICY products_images_admin_update ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'images-onlygirlsccs'::text) AND is_admin())) WITH CHECK (((bucket_id = 'images-onlygirlsccs'::text) AND is_admin()));

CREATE POLICY products_images_public_read ON storage.objects AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((bucket_id = 'images-onlygirlsccs'::text));


