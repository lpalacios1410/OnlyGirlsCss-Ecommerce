import { supabase } from "./supabase";
import { logError } from "./logger";
import { z } from "zod";
import type { MedidaOption, Product } from "../types";

/**
 * Capa de datos de productos contra Supabase (PostgREST) directamente.
 * Las escrituras viajan con el JWT de la sesión; RLS (is_admin()) las autoriza.
 */

const DEFAULT_LIMIT = 10;
const DEFAULT_OFFSET = 0;

export interface ProductQuery {
  limit?: number;
  offset?: number;
  tipo?: string;
  q?: string;
  disponible?: boolean;
  orden?: "precio-asc" | "precio-desc" | "nuevo";
  ids?: number[];
}

export interface ProductsResponse {
  data: Product[];
  total: number;
  limit: number;
  offset: number;
}

// ── Validación ──────────────────────────────────────────────────────────────

const medidaOptionSchema = z.object({
  medida: z.string().min(1, { message: "La medida es requerida" }),
  precio: z.number().positive({ message: "El precio de la medida debe ser positivo" }),
});

const productFields = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, { message: "El nombre es requerido" })
    .max(100, { message: "El nombre no puede exceder 100 caracteres" })
    .regex(/^[A-Za-zÁÉÍÓÚáéíóúÜüÑñ0-9\s\-_.'"]+$/, {
      message: "El nombre contiene caracteres no permitidos (solo letras, números, espacios y - _ . ' \")",
    }),
  tipo: z
    .string()
    .min(1, { message: "El tipo es requerido" })
    .max(100, { message: "El tipo no puede exceder 100 caracteres" }),
  precio: z.number().positive({ message: "El precio debe ser un número mayor a 0" }),
  descripcion: z.string().max(500, { message: "La descripción no puede exceder 500 caracteres" }),
  disponible: z.boolean(),
  medidas: z.array(medidaOptionSchema),
  image_url: z.string().url({ message: "La imagen debe ser una URL válida" }),
});

/** Reglas compartidas con los formularios del panel admin. */
export const productTextSchema = productFields.pick({ nombre: true, descripcion: true });

// Los valores por defecto solo aplican al crear: en una actualización parcial
// borrarían la descripción y las medidas existentes.
const createSchema = productFields.extend({
  descripcion: productFields.shape.descripcion.default(""),
  disponible: productFields.shape.disponible.default(true),
  medidas: productFields.shape.medidas.default([]),
});
const updateSchema = productFields.partial();

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Normaliza medidas estilo backend: los strings heredan el precio base. */
function normalizeMedidas(medidas: unknown, basePrecio: number): MedidaOption[] {
  if (!Array.isArray(medidas)) return [];
  return medidas.map((m) =>
    typeof m === "string" ? { medida: m, precio: basePrecio } : (m as MedidaOption),
  );
}

interface ProductRow {
  id: number;
  nombre: string;
  tipo: string;
  precio: number | string;
  descripcion: string | null;
  disponible: boolean;
  medidas: unknown;
  image_url: string;
}

function mapRow(row: ProductRow): Product {
  const precio = Number(row.precio);
  return {
    id: row.id,
    nombre: row.nombre,
    tipo: row.tipo,
    precio,
    descripcion: row.descripcion ?? "",
    disponible: row.disponible,
    medidas: normalizeMedidas(row.medidas, precio),
    image: row.image_url,
    image_url: row.image_url,
  };
}

/**
 * Convierte el texto de búsqueda en un valor seguro para .or(): escapa los
 * comodines de LIKE y entrecomilla el valor para que , ( ) " no alteren el
 * filtro. PostgREST trata * como comodín y no permite escaparlo: se quita.
 */
function toSearchPattern(value: string): string {
  const like = value.replace(/\*/g, " ").replace(/[\\%_]/g, "\\$&");
  return `"${`%${like}%`.replace(/[\\"]/g, "\\$&")}"`;
}

/** Lanza un mensaje apto para el usuario y conserva el detalle como `cause`. */
function fail(message: string, cause: { code?: string }): never {
  logError(message, cause);
  throw new Error(
    cause.code === "42501" ? `${message}: no tienes permisos para esta acción` : message,
    { cause },
  );
}

// ── API pública (mismos contratos que la versión HTTP) ──────────────────────

export async function getProducts(
  query: ProductQuery = {},
  signal?: AbortSignal,
): Promise<ProductsResponse> {
  const limit = query.limit ?? DEFAULT_LIMIT;
  const offset = query.offset ?? DEFAULT_OFFSET;

  if (!Number.isFinite(limit) || limit < 1) {
    throw new Error("limit debe ser un número positivo");
  }
  if (!Number.isFinite(offset) || offset < 0) {
    throw new Error("offset debe ser un número mayor o igual a 0");
  }

  let builder = supabase
    .from("products")
    .select("*", { count: "exact" });

  if (query.ids && query.ids.length > 0) builder = builder.in("id", query.ids);
  if (query.tipo) builder = builder.ilike("tipo", `%${query.tipo}%`);
  if (query.disponible !== undefined) builder = builder.eq("disponible", query.disponible);
  if (query.q) {
    const term = toSearchPattern(query.q);
    builder = builder.or(
      `nombre.ilike.${term},descripcion.ilike.${term},tipo.ilike.${term}`,
    );
  }

  if (query.orden === "precio-asc") builder = builder.order("precio", { ascending: true });
  else if (query.orden === "precio-desc") builder = builder.order("precio", { ascending: false });
  else builder = builder.order("id", { ascending: false });

  if (signal) builder = builder.abortSignal(signal);

  const { data, count, error } = await builder.range(offset, offset + limit - 1);
  if (error && signal?.aborted) throw new DOMException("Cancelado", "AbortError");
  if (error) fail("Error al cargar productos", error);

  return {
    data: (data ?? []).map((row) => mapRow(row as ProductRow)),
    total: count ?? 0,
    limit,
    offset,
  };
}

export async function getProductById(id: string | number): Promise<{ data: Product }> {
  const numericId = Number(id);
  if (!Number.isInteger(numericId)) throw new Error("Producto no encontrado");

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", numericId)
    .maybeSingle();

  if (error) fail("Error al cargar el producto", error);
  if (!data) throw new Error(`Producto con id ${id} no encontrado!`);

  return { data: mapRow(data as ProductRow) };
}

export async function createProduct(payload: object): Promise<Product> {
  const parsed = createSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos del producto inválidos");
  }

  const { data, error } = await supabase
    .from("products")
    .insert({
      nombre: parsed.data.nombre,
      tipo: parsed.data.tipo,
      precio: parsed.data.precio,
      descripcion: parsed.data.descripcion,
      disponible: parsed.data.disponible,
      medidas: parsed.data.medidas,
      image_url: parsed.data.image_url,
    })
    .select()
    .single();

  if (error) fail("Error al crear el producto", error);
  return mapRow(data as ProductRow);
}

export async function updateProduct(
  id: string | number,
  payload: object,
): Promise<Product> {
  const parsed = updateSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos del producto inválidos");
  }

  const { data, error } = await supabase
    .from("products")
    .update(parsed.data)
    .eq("id", Number(id))
    .select()
    .maybeSingle();

  if (error) fail("Error al actualizar el producto", error);
  if (!data) throw new Error("Producto no encontrado");
  return mapRow(data as ProductRow);
}

export async function deleteProduct(id: string | number): Promise<string> {
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", Number(id))
    .select("id");

  if (error) fail("Error al eliminar el producto", error);
  // RLS puede filtrar en silencio: sin filas afectadas, no existía o no eras admin.
  if (!data || data.length === 0) throw new Error("Producto no encontrado");
  return "Producto eliminado exitosamente";
}
