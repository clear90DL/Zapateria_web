import { Router } from 'express';

import {
    listarCompras,
    obtenerCompra,
    crearCompra,
    recibirMercancia,
    cancelarCompraController,
    obtenerResumen
} from '../controllers/compra.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    idCompraValidator,
    createCompraValidator,
    listComprasValidator,
    validateCompraRequest
} from '../validators/compra.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Listar compras
router.get(
    '/',
    requirePermission('compras.ver'),
    listComprasValidator,
    validateCompraRequest,
    listarCompras
);

// Resumen de compras
router.get(
    '/resumen',
    requirePermission('compras.ver'),
    obtenerResumen
);

// Obtener compra por ID
router.get(
    '/:id',
    requirePermission('compras.ver'),
    idCompraValidator,
    validateCompraRequest,
    obtenerCompra
);

// Registrar compra
router.post(
    '/',
    requirePermission('compras.crear'),
    createCompraValidator,
    validateCompraRequest,
    crearCompra
);

// Recibir mercancía
router.patch(
    '/:id/recibir',
    requirePermission('compras.recibir'),
    idCompraValidator,
    validateCompraRequest,
    recibirMercancia
);

// Cancelar compra
router.patch(
    '/:id/cancelar',
    requirePermission('compras.crear'),
    idCompraValidator,
    validateCompraRequest,
    cancelarCompraController
);

export default router;