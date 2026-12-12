import { supabase } from "./supabase";
import { z } from "zod";
import type { MedidaOption, Product } from "../types";

/**
 * Capa de datos de productos contra Supabase (PostgREST) directamente.
 *
 * Historia: antes cada lectura/paso de escritura pasaba por el backend
 * Express, que a su vez usaba la anon key — con las policies RLS endurecidas
 * (20261212000100) el intermediario dejó de aportar seguridad (los writes de
 * anon están bloqueados en la BD y los de admin los autoriza is_admin()).
 * Las escrituras viajan ahora con el JWT de la sesión, que es lo que RLS
 * evalúa. Los contratos de funciones se mantienen idénticos a la API HTTP
 * anterior para no tocar los componentes consumidores.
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

// ── Validación (portada de backend/schemas/products.ts) ─────────────────────

const medidaOptionSchema = z.object({
  medida: z.string().min(1, { message: "La medida es requerida" }),
  precio: z.number().positive({ message: "El precio de la medida debe ser positivo" }),
});

const productSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, { message: "El nombre es requerido" })
    .max(100, { message: "El nombre no puede exceder 100 caracteres" })
    .regex(/^[A-Za-zÁÉÍÓÚáéíóúÑñ0-9\s\-_.'"]+$/, {
      message: "El nombre contiene caracteres no permitidos",
    }),
  tipo: z
    .string()
    .min(1, { message: "El tipo es requerido" })
    .max(100, { message: "El tipo no puede exceder 100 caracteres" }),
  precio: z.number().positive({ message: "El precio debe ser un numero positivo o mayor a 0" }),
  descripcion: z.string().max(500, { message: "La descripcion no puede exceder 500 caracteres" }).default(""),
  disponible: z.boolean().default(true),
  medidas: z.array(medidaOptionSchema).default([]),
  image_url: z.string().url({ message: "La imagen debe ser una URL válida" }),
});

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
 * Escapa los separadores de sintaxis de filtros de PostgREST dentro de .or()
 * (, ( )  pueden inyectar condiciones adicionales al armarse el string).
 */
function escapeFilterValue(value: string): string {
  return value.replace(/[(),]/g, " ");
}

function throwIfError(error: { message: string } | null, fallback: string): void {
  if (error) throw new Error(`${fallback}: ${error.message}`);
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
    const term = `%${escapeFilterValue(query.q)}%`;
    builder = builder.or(
      `nombre.ilike.${term},descripcion.ilike.${term},tipo.ilike.${term}`,
    );
  }

  if (query.orden === "precio-asc") builder = builder.order("precio", { ascending: true });
  else if (query.orden === "precio-desc") builder = builder.order("precio", { ascending: false });
  else builder = builder.order("id", { ascending: false });

  if (signal) builder = builder.abortSignal(signal);

  const { data, count, error } = await builder.range(offset, offset + limit - 1);
  throwIfError(error, "Error al cargar productos");

  return {
    data: (data ?? []).map((row) => mapRow(row as ProductRow)),
    total: count ?? 0,
    limit,
    offset,
  };
}

export async function getProductById(id: string | number): Promise<{ data: Product }> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", Number(id))
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error(`Producto con id ${id} no encontrado!`);

  return { data: mapRow(data as ProductRow) };
}

export async function createProduct(payload: object): Promise<Product> {
  const parsed = productSchema.safeParse(payload);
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

  throwIfError(error, "Error al crear el producto");
  return mapRow(data as ProductRow);
}

export async function updateProduct(
  id: string | number,
  payload: object,
): Promise<Product> {
  const parsed = productSchema.partial().safeParse(payload);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Datos del producto inválidos");
  }

  const updateData = { ...parsed.data } as Record<string, unknown>;
  if (updateData.image && !updateData.image_url) {
    updateData.image_url = updateData.image;
    delete updateData.image;
  }

  const { data, error } = await supabase
    .from("products")
    .update(updateData)
    .eq("id", Number(id))
    .select()
    .maybeSingle();

  throwIfError(error, "Error al actualizar el producto");
  if (!data) throw new Error("Producto no encontrado");
  return mapRow(data as ProductRow);
}

export async function deleteProduct(id: string | number): Promise<string> {
  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", Number(id))
    .select("id");

  throwIfError(error, "Error al eliminar el producto");
  // RLS puede filtrar silenciosamente: sin filas afectadas NO existía
  // (o no eras admin). Antes el backend reportaba éxito igual — bug conocido.
  if (!data || data.length === 0) throw new Error("Producto no encontrado");
  return "Producto eliminado exitosamente";
}
