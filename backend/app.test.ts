import { test, describe, before, after } from 'node:test'
import assert from 'node:assert'
import type { Server } from 'node:http'
import 'dotenv/config' // carga backend/.env antes de evaluar las variables

// El servidor solo hace listen() si NODE_ENV no esta definido; en tests se
// fuerza para levantarlo manualmente en un puerto dedicado.
process.env.NODE_ENV ||= 'test'

// dotenv (config/supabaseClient) no pisa variables ya definidas: en CI estas
// llegan desde el workflow, y si no existen se usa un placeholder para que el
// import no falle. Los tests de red se marcan como skip en ese caso.
const hasSupabaseEnv = Boolean(process.env.SUPABASE_API_URL)
process.env.SUPABASE_API_URL ??= 'http://localhost:54321'
process.env.PUBLIC_SUPABASE_ANON_KEY ??= 'placeholder-anon-key'

// Import dinamico: debe ejecutarse DESPUES de asignar el entorno anterior.
const app = (await import('./app.js')).default

let server: Server
const PORT = 3456
const BASE_URL = `http://localhost:${PORT}`

before(async () => {
  return new Promise<void>((resolve, reject) => {
    server = app.listen(PORT, () => resolve())
    server.on('error', reject)
  })
})

after(async () => {
  return new Promise<void>((resolve, reject) => {
    server.close((err) => {
      if (err) return reject(err)
      resolve()
    })
  })
})

describe('GET /products', () => {
  test(
    'Debe responder 200 y un array de productos',
    { skip: hasSupabaseEnv ? false : 'Requiere SUPABASE_API_URL' },
    async () => {
      const res = await fetch(`${BASE_URL}/products`)
      assert.strictEqual(res.status, 200)

      const json = (await res.json()) as { data: unknown[] }
      assert.ok(Array.isArray(json.data), 'respuesta debe traer data como array')
    },
  )
})

describe('Rutas inexistentes', () => {
  test('Debe responder 404 en JSON para rutas no montadas', async () => {
    const res = await fetch(`${BASE_URL}/ruta-inexistente`)
    assert.strictEqual(res.status, 404)

    const json = (await res.json()) as { error?: string }
    assert.ok(json.error, 'el 404 debe tener forma JSON con error')
  })
})
