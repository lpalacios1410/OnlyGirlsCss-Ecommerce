import type { MedidaOption, Product } from "../types";

export function toMedidaOption(m: string | MedidaOption): MedidaOption {
  return typeof m === "string" ? { medida: m, precio: 0 } : m;
}

/** Añade la medida (en mayúsculas) si es válida y no está repetida. */
export function addMedida(
  list: MedidaOption[],
  name: string,
  price: string,
): MedidaOption[] {
  const medida = name.trim().toUpperCase();
  const precio = Number(price);
  if (!medida || !(precio > 0) || list.some((m) => m.medida === medida)) return list;
  return [...list, { medida, precio }];
}

/** Precio mínimo y máximo según las medidas; sin ellas, el precio base. */
export function priceRange(product: Product): { min: number; max: number } {
  const prices = (product.medidas ?? [])
    .map((m) => toMedidaOption(m).precio)
    .filter((precio) => precio > 0);
  if (prices.length === 0) return { min: product.precio, max: product.precio };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}
