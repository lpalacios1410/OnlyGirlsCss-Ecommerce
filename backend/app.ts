import express from 'express';
import { productsRouter } from './routes/products.js';
import { corsMiddleware } from './middlewares/cors.js';
import { DEFAULTS } from './config.js';
import { logger } from './lib/logger.js';

const PORT = process.env.PORT ?? DEFAULTS.PORT
const app = express();

app.use(corsMiddleware())
app.use(express.json())
app.use(express.urlencoded({ extended: true }));

app.use('/products', productsRouter)

// 404 explícito: si ninguna ruta monta, el error llega en el log (no como HTML).
app.use((_req, res) => {
    res.status(404).json({ error: 'Recurso no encontrado' });
});

app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error('unhandled_request_error', {
        method: req.method,
        path: req.path,
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
    });
    // No filtrar el detalle del error al cliente: puede contener mensajes de
    // base de datos o configuracion interna.
    res.status(500).json({ error: 'Error interno del servidor' });
});

if (!process.env.NODE_ENV){
    app.listen(PORT, () =>{
        console.log(`Server is running on port http://localhost:${PORT}`);
    })
}

export default app;
