/**
 * Registro de errores solo en desarrollo: en producción el detalle interno de
 * Supabase/Postgres no debe quedar expuesto en la consola del visitante.
 */
export function logError(message: string, detail?: unknown): void {
  if (import.meta.env.DEV) console.error(message, detail);
}
