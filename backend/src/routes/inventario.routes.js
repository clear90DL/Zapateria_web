import { Router } from 'express';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    listarInventario,
    obtenerInventario,
    obtenerResumen,
    registrarInventario,
    ajustarInventario,
    actualizarStockMinimo,
    listarMovimientos
} from '../controllers/inventario.controller.js';

import {
    inventoryIdValidator,
    listInventoryValidator,
    createInventoryValidator,
    adjustInventoryValidator,
    minimumStockValidator,
    movementsValidator,
    validateInventoryRequest
} from '../validators/inventario.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Resumen de inventario
router.get(
    '/resumen',
    requirePermission('inventario.ver'),
    obtenerResumen
);

// Historial de movimientos
router.get(
    '/movimientos',
    requirePermission(
        'inventario.ver',
        'inventario.ajustar'
    ),
    movementsValidator,
    validateInventoryRequest,
    listarMovimientos
);

// Listar inventario
router.get(
    '/',
    requirePermission('inventario.ver'),
    listInventoryValidator,
    validateInventoryRequest,
    listarInventario
);

// Consultar inventario por ID
router.get(
    '/:id',
    requirePermission('inventario.ver'),
    inventoryIdValidator,
    validateInventoryRequest,
    obtenerInventario
);

// Registrar inventario inicial
router.post(
    '/',
    requirePermission('inventario.ajustar'),
    createInventoryValidator,
    validateInventoryRequest,
    registrarInventario
);

// Ajustar existencias
router.post(
    '/:id/ajustes',
    requirePermission('inventario.ajustar'),
    adjustInventoryValidator,
    validateInventoryRequest,
    ajustarInventario
);

// Actualizar stock mínimo
router.patch(
    '/:id/stock-minimo',
    requirePermission('inventario.ajustar'),
    minimumStockValidator,
    validateInventoryRequest,
    actualizarStockMinimo
);

export default router;