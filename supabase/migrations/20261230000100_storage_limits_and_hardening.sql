-- Límites de subida, search_path del trigger y tamaño máximo del carrito.

-- 1) El bucket solo admite imágenes de hasta 5 MB (igual que lib/storage.ts).
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 where id = 'images-onlygirlsccs';

-- 2) Función SECURITY DEFINER sin search_path fijado.
alter function public.handle_new_user() set search_path = '';

-- 3) El carrito es un jsonb escrito por el cliente: acotar forma y tamaño.
--    NOT VALID: no falla por filas antiguas; aplica a escrituras nuevas.
alter table public.user_cart_items
  drop constraint if exists user_cart_items_items_size;
alter table public.user_cart_items
  add constraint user_cart_items_items_size
  check (jsonb_typeof(items) = 'array' and octet_length(items::text) <= 65536)
  not valid;
