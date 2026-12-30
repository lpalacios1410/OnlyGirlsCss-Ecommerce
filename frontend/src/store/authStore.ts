import { create } from "zustand";
import { supabase } from "../lib/supabase";
import { logError } from "../lib/logger";
import type { Session, User } from "@supabase/supabase-js";

const ADMIN_ROLE = "admin";

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos",
  email_not_confirmed: "Confirma tu correo antes de iniciar sesión",
  user_already_exists: "Ya existe una cuenta con ese correo",
  weak_password: "La contraseña es demasiado débil",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos",
  over_email_send_rate_limit: "Demasiados correos enviados. Espera unos minutos",
};

function authMessage(error: { code?: string }): string {
  logError("Error de autenticación", error);
  return AUTH_MESSAGES[error.code ?? ""] ?? "No se pudo completar la operación. Inténtalo de nuevo";
}

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isInitialized: boolean;
  isAdmin: boolean;
  setSession: (session: Session | null) => void;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error?: string; message?: string }>;
  signOut: () => Promise<void>;
}

// Solo app_metadata (lo controla el servidor; user_metadata es editable por el
// usuario). Es para la interfaz: la autorización real la aplica RLS is_admin().
function checkAdminRole(user: User | null): boolean {
  return user?.app_metadata?.role === ADMIN_ROLE;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  isLoading: false,
  isInitialized: false,
  isAdmin: false,

  setSession: (session) => {
    const user = session?.user ?? null;
    set({
      session,
      user,
      isInitialized: true,
      isAdmin: checkAdminRole(user),
    });
  },

  signIn: async (email, password) => {
    set({ isLoading: true });
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    set({ isLoading: false });

    if (error) {
      return { error: authMessage(error) };
    }

    get().setSession(data.session);
    return {};
  },

  signUp: async (email, password) => {
    set({ isLoading: true });
    const { data, error } = await supabase.auth.signUp({ email, password });
    set({ isLoading: false });

    if (error) {
      return { error: authMessage(error) };
    }

    get().setSession(data.session);

    return {
      message: data.session
        ? "Registro exitoso"
        : "Revisa tu correo para confirmar tu cuenta",
    };
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      // Sin conexión con el servidor: cerrar al menos la sesión de este navegador
      logError("Error al cerrar sesión", error);
      await supabase.auth.signOut({ scope: "local" });
    }
    set({ user: null, session: null, isAdmin: false });
  },
}));
