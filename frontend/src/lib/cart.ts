import type { CartItem, MedidaOption, Product } from "../types";
import { toMedidaOption } from "./medidas";

/** Ítem de carrito para un producto y la medida elegida (si tiene). */
export function buildCartItem(
  product: Product,
  medida: MedidaOption | null,
): Omit<CartItem, "quantity"> {
  return {
    key: medida ? `${product.id}-${medida.medida}` : `${product.id}`,
    productId: product.id,
    nombre: product.nombre,
    image: product.image,
    medida,
    precio: medida ? medida.precio : product.precio,
  };
}

/** Para las acciones rápidas de la tarjeta: usa la primera medida. */
export function buildDefaultCartItem(
  product: Product,
): Omit<CartItem, "quantity"> {
  const first = product.medidas?.[0];
  return buildCartItem(product, first ? toMedidaOption(first) : null);
}
