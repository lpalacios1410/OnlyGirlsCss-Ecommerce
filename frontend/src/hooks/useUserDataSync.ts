import { useEffect, useRef } from "react";
import { useAuthStore } from "../store/authStore";
import { useShoppingStore } from "../store/shoppingStore";
import { useFavoritesStore } from "../store/favoritesStore";
import {
  loadCartItems,
  saveCartItems,
  loadFavoriteIds,
  saveFavoriteIds,
} from "../lib/userData";
import { logError } from "../lib/logger";
import type { CartItem } from "../types";

/**
 * Solo para cambios hechos mientras se cargaba la cuenta. Toma el máximo (no
 * la suma) para que repetir la fusión nunca infle las cantidades.
 */
function mergeCarts(local: CartItem[], remote: CartItem[]): CartItem[] {
  const map = new Map(remote.map((item) => [item.key, item]));

  for (const item of local) {
    const existing = map.get(item.key);
    if (!existing || item.quantity > existing.quantity) map.set(item.key, item);
  }

  return Array.from(map.values());
}

/**
 * La base de datos es la fuente de verdad; localStorage es solo una caché de
 * la sesión actual. Agregar al carrito o a favoritos exige haber iniciado
 * sesión, así que no hay datos de invitado que fusionar.
 */
export function useUserDataSync() {
  const userId = useAuthStore((state) => state.user?.id);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const { shoppingCart, resetCart } = useShoppingStore();
  const { favorites, resetFavorites } = useFavoritesStore();
  const syncedUserId = useRef<string | null>(null);
  const syncingUserId = useRef<string | null>(null);

  // Cargar al iniciar sesión; limpiar al cerrarla
  useEffect(() => {
    if (!isInitialized) return;

    if (!userId) {
      syncedUserId.current = null;
      // Que la siguiente persona en este navegador no vea datos ajenos.
      if (useShoppingStore.getState().shoppingCart.length > 0) resetCart([]);
      if (useFavoritesStore.getState().favorites.length > 0) resetFavorites([]);
      return;
    }

    if (userId === syncedUserId.current || userId === syncingUserId.current) {
      return;
    }

    async function sync(id: string) {
      syncingUserId.current = id;
      useShoppingStore.setState({ isLoading: true });
      useFavoritesStore.setState({ isLoading: true });

      const cartBefore = useShoppingStore.getState().shoppingCart;
      const favoritesBefore = useFavoritesStore.getState().favorites;

      try {
        const [remoteCart, remoteFavorites] = await Promise.all([
          loadCartItems(id),
          loadFavoriteIds(id),
        ]);

        // La sesión pudo cerrarse o cambiar mientras se cargaba.
        if (useAuthStore.getState().user?.id !== id) return;

        const cartNow = useShoppingStore.getState().shoppingCart;
        const favoritesNow = useFavoritesStore.getState().favorites;

        syncedUserId.current = id;
        resetCart(
          cartNow === cartBefore ? remoteCart : mergeCarts(cartNow, remoteCart),
        );
        resetFavorites(
          favoritesNow === favoritesBefore
            ? remoteFavorites
            : Array.from(new Set([...remoteFavorites, ...favoritesNow])),
        );
      } catch (error) {
        logError("Error al sincronizar los datos del usuario", error);
      } finally {
        if (syncingUserId.current === id) syncingUserId.current = null;
        useShoppingStore.setState({ isLoading: false });
        useFavoritesStore.setState({ isLoading: false });
      }
    }

    sync(userId);
    // shoppingCart y favorites en las dependencias: reintentan una carga fallida.
  }, [isInitialized, userId, resetCart, resetFavorites, shoppingCart, favorites]);

  // Guardar cambios del carrito
  useEffect(() => {
    if (!userId || syncedUserId.current !== userId) return;

    const timeout = setTimeout(async () => {
      try {
        await saveCartItems(userId, shoppingCart);
      } catch (error) {
        logError("Error al guardar el carrito", error);
      }
    }, 600);

    return () => clearTimeout(timeout);
  }, [shoppingCart, userId]);

  // Guardar cambios de favoritos
  useEffect(() => {
    if (!userId || syncedUserId.current !== userId) return;

    const timeout = setTimeout(async () => {
      try {
        await saveFavoriteIds(userId, favorites);
      } catch (error) {
        logError("Error al guardar los favoritos", error);
      }
    }, 600);

    return () => clearTimeout(timeout);
  }, [favorites, userId]);
}
