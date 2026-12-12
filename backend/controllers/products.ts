import type { Request, Response } from 'express';
import { DEFAULTS } from "../config.js";
import { ProductModel } from "../models/product.js";

export class ProductController{
    static async getAll (req: Request, res: Response): Promise<void>{

    const { limit = DEFAULTS.LIMIT_PAGINATION, offset = DEFAULTS.LIMIT_OFFSET, tipo, q, disponible, orden, ids } = req.query

    const limitNumber = Number(limit)
    const offsetNumber = Number(offset)

    const idsNumber = typeof ids === 'string' && ids.length > 0
        ? ids.split(',').map(Number).filter((n) => Number.isFinite(n))
        : undefined

    if (!Number.isFinite(limitNumber) || limitNumber < 1) {
        res.status(400).json({ error: 'limit debe ser un número positivo' })
        return
    }
    if (!Number.isFinite(offsetNumber) || offsetNumber < 0) {
        res.status(400).json({ error: 'offset debe ser un número mayor o igual a 0' })
        return
    }

    const disponibleValue = disponible === 'true' ? true : disponible === 'false' ? false : undefined
    const ordenValue = ['precio-asc', 'precio-desc', 'nuevo'].includes(orden as string)
        ? (orden as 'precio-asc' | 'precio-desc' | 'nuevo')
        : undefined

    const {paginatedProducts, total} = await ProductModel.getAll({
        limit: limitNumber,
        offset: offsetNumber,
        tipo: tipo as string | undefined,
        q: q as string | undefined,
        disponible: disponibleValue,
        orden: ordenValue,
        ids: idsNumber,
    })

    res.json({data: paginatedProducts, total, limit:limitNumber, offset:offsetNumber})
    }

    static async getById (req: Request, res: Response): Promise<void> {
        const { id } = req.params;
        const productGet = await ProductModel.getById(Number(id))
        
        if (!productGet) {
            res.status(404).json({error: `Producto con id ${id} no encontrado!`})
            return;
        }
        res.json({ message: `Producto encontrado exitosamente`,
            data: productGet })
    }

  static async create (req: Request, res: Response): Promise<void> {
        // Los campos requeridos ya los valida el schema (validateCreate) antes
        // de llegar aquí; los errores del modelo se propagan al middleware de
        // errores para no filtrar detalles de la base de datos al cliente.
        const newProduct = await ProductModel.create(req.body);

        res.status(201).json({
            message: "Producto creado exitosamente",
            product: newProduct
        });
}

    static async update (req: Request, res: Response): Promise<void> {
        const { id } = req.params;
        const { nombre, tipo, precio, descripcion, disponible, medidas, image_url } = req.body;
 
       const updatedProduct = await ProductModel.update({id: Number(id), nombre, tipo, precio, descripcion, disponible, medidas, image_url})
       if (!updatedProduct) {
        res.status(404).json({ message: "Producto no encontrado" });
        return;
    }
        res.json({ message: "Producto actualizado exitosamente", product: updatedProduct })
        
    }
    
    static async delete (req: Request, res: Response): Promise<void> {
        const { id } = req.params;
        const deletedProduct = await ProductModel.delete(Number(id))
        if (!deletedProduct) {
        res.status(404).json({ message: "Producto no encontrado" });
        return;
    }

        res.json({ message: `Producto eliminado exitosamente ${deletedProduct}` })

    }
}
