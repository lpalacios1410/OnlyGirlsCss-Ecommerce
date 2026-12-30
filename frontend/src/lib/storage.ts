import { supabase } from "./supabase";
import { logError } from "./logger";

const PRODUCT_IMAGES_BUCKET = "images-onlygirlsccs";

// Deben coincidir con los límites del bucket (migración 20261230000100).
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
export const ACCEPTED_IMAGE_TYPES = Object.keys(IMAGE_EXTENSIONS).join(",");

/** Devuelve el motivo del rechazo, o null si la imagen es válida. */
export function validateImage(file: File): string | null {
  if (!IMAGE_EXTENSIONS[file.type]) return "La imagen debe ser JPG, PNG, WEBP o GIF.";
  if (file.size > MAX_IMAGE_BYTES) return "La imagen no puede superar los 5 MB.";
  return null;
}

/**
 * Sube una imagen al bucket de productos y devuelve su URL pública.
 * Usa la sesión actual (admin) para que Supabase aplique las políticas
 * RLS de storage.
 */
export async function uploadProductImage(file: File): Promise<string> {
  const invalid = validateImage(file);
  if (invalid) throw new Error(invalid);

  // La extensión sale del tipo validado, no del nombre del archivo.
  const fileName = `${crypto.randomUUID()}.${IMAGE_EXTENSIONS[file.type]}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(fileName, file, { contentType: file.type });

  if (uploadError) {
    logError("Error al subir la imagen", uploadError);
    throw new Error("No se pudo subir la imagen", { cause: uploadError });
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(fileName);

  return data.publicUrl;
}

/**
 * Extrae la ruta del archivo dentro del bucket a partir de su URL pública:
 * .../storage/v1/object/public/<bucket>/<ruta>
 */
function getStoragePathFromUrl(imageUrl: string): string | null {
  try {
    const url = new URL(imageUrl);
    const marker = `/object/public/${PRODUCT_IMAGES_BUCKET}/`;
    const idx = url.pathname.indexOf(marker);

    if (idx === -1) return null;

    return decodeURIComponent(url.pathname.slice(idx + marker.length));
  } catch {
    return null;
  }
}

/**
 * Elimina la imagen de un producto del bucket (con la sesión del admin,
 * para que Supabase aplique las políticas RLS de storage).
 *
 * Es "best-effort": nunca lanza. Si falla devuelve false para no bloquear
 * la operación principal (editar o eliminar el producto).
 */
export async function safeDeleteProductImage(
  imageUrl?: string | null,
): Promise<boolean> {
  if (!imageUrl) return false;

  const path = getStoragePathFromUrl(imageUrl);
  if (!path) return false; // Imagen externa o URL no reconocida: nada que borrar.

  try {
    const { error } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .remove([path]);

    if (error) {
      logError("No se pudo eliminar la imagen del bucket", error);
      return false;
    }

    return true;
  } catch (e) {
    logError("No se pudo eliminar la imagen del bucket", e);
    return false;
  }
}
