import { Router } from 'express';

import {
    listarProveedores,
    obtenerProveedor,
    crearProveedor,
    actualizarProveedor,
    cambiarEstadoProveedor,
    obtenerResumenProveedores
} from '../controllers/proveedor.controller.js';

import {
    idProveedorValidator,
    createProviderValidator,
    updateProviderValidator,
    statusProviderValidator,
    listProvidersValidator,
    validateProviderRequest
} from '../validators/proveedor.validator.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

const router = Router();

// ======================================================
// SEGURIDAD
// ======================================================

router.use(authenticate);

router.use(
    requirePermission('proveedores.gestionar')
);

// ======================================================
// LISTAR PROVEEDORES
// ======================================================

router.get(
    '/',
    listProvidersValidator,
    validateProviderRequest,
    listarProveedores
);

// ======================================================
// RESUMEN
// ======================================================

router.get(
    '/resumen',
    obtenerResumenProveedores
);

// ======================================================
// OBTENER PROVEEDOR POR ID
// ======================================================

router.get(
    '/:id',
    idProveedorValidator,
    validateProviderRequest,
    obtenerProveedor
);

// ======================================================
// REGISTRAR PROVEEDOR
// ======================================================

router.post(
    '/',
    createProviderValidator,
    validateProviderRequest,
    crearProveedor
);

// ======================================================
// ACTUALIZAR PROVEEDOR
// ======================================================

router.put(
    '/:id',
    updateProviderValidator,
    validateProviderRequest,
    actualizarProveedor
);

// ======================================================
// CAMBIAR ESTADO
// ======================================================

router.patch(
    '/:id/estado',
    statusProviderValidator,
    validateProviderRequest,
    cambiarEstadoProveedor
);

export default router;
