/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Variables leídas en src/ — tiparlas evita bugs por nombres sin prefijo
  // VITE_ (Vite solo inyecta las que lo llevan) o por typos.
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module "*.jpg" {
  const src: string
  export default src
}

declare module "*.svg" {
  const src: string
  export default src
}

declare module "*.css" {
  const content: Record<string, string>
  export default content
}
