
import { Router } from 'express';

import {
    listarProductos,
    obtenerProducto,
    crearProducto,
    actualizarProducto,
    cambiarEstadoProducto
} from '../controllers/producto.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    idProductValidator,
    createProductValidator,
    updateProductValidator,
    statusProductValidator,
    listProductsValidator,
    validateProductRequest
} from '../validators/producto.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Permitir consultar productos
const permitirConsultaProductos = (
    req,
    res,
    next
) => {

    const permisos = req.usuario?.permisos || [];

    const permisosPermitidos = [

        'productos.ver',

        'catalogo.ver'

    ];

    const autorizado = permisosPermitidos.some(
        permiso => permisos.includes(permiso)
    );

    if (!autorizado) {

        return res.status(403).json({

            success: false,

            message: 'No tienes permisos para consultar productos'

        });

    }

    next();

};

// GET /api/v1/productos
router.get(

    '/',

    permitirConsultaProductos,

    listProductsValidator,

    validateProductRequest,

    listarProductos

);

// GET /api/v1/productos/:id
router.get(

    '/:id',

    permitirConsultaProductos,

    idProductValidator,

    validateProductRequest,

    obtenerProducto

);

// POST /api/v1/productos
router.post(

    '/',

    requirePermission('productos.crear'),

    createProductValidator,

    validateProductRequest,

    crearProducto

);

// PUT /api/v1/productos/:id
router.put(

    '/:id',

    requirePermission('productos.editar'),

    updateProductValidator,

    validateProductRequest,

    actualizarProducto

);

// PATCH /api/v1/productos/:id/estado
router.patch(

    '/:id/estado',

    requirePermission('productos.eliminar'),

    statusProductValidator,

    validateProductRequest,

    cambiarEstadoProducto

);

export default router;
