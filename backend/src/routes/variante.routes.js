import { Router } from 'express';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission,
    requireRole
} from '../middlewares/permission.middleware.js';

import {
    listarVariantes,
    listarVariantesProducto,
    obtenerVariante,
    obtenerVarianteSku,
    obtenerVarianteCodigo,
    crearVariante,
    actualizarVariante,
    cambiarEstadoVariante
} from '../controllers/variante.controller.js';

import {
    validateVariantRequest,
    variantIdValidator,
    createVariantValidator,
    updateVariantValidator,
    statusVariantValidator,
    skuVariantValidator,
    barcodeVariantValidator,
    listVariantsValidator
} from '../validators/variante.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Permitir consulta interna o de catálogo
const permitirConsulta = (req, res, next) => {

    const permisos = req.usuario.permisos || [];

    const autorizado =
        permisos.includes('productos.ver') ||
        permisos.includes('catalogo.ver');

    if (!autorizado) {

        return res.status(403).json({
            success: false,
            message:
                'No tienes permisos para realizar esta operación'
        });
    }

    next();
};

// Listar variantes
router.get(
    '/',
    permitirConsulta,
    listVariantsValidator,
    validateVariantRequest,
    listarVariantes
);

// Buscar por SKU
router.get(
    '/sku/:sku',
    permitirConsulta,
    skuVariantValidator,
    validateVariantRequest,
    obtenerVarianteSku
);

// Buscar por código de barras
router.get(
    '/codigo-barras/:codigo',
    permitirConsulta,
    barcodeVariantValidator,
    validateVariantRequest,
    obtenerVarianteCodigo
);

// Listar variantes por producto
router.get(
    '/producto/:id',
    permitirConsulta,
    variantIdValidator,
    listVariantsValidator,
    validateVariantRequest,
    listarVariantesProducto
);

// Consultar por identificador
router.get(
    '/:id',
    permitirConsulta,
    variantIdValidator,
    validateVariantRequest,
    obtenerVariante
);

// Registrar variante
router.post(
    '/',
    requireRole('Administrador'),
    requirePermission('productos.crear'),
    createVariantValidator,
    validateVariantRequest,
    crearVariante
);

// Actualizar variante
router.put(
    '/:id',
    requireRole('Administrador'),
    requirePermission('productos.editar'),
    variantIdValidator,
    updateVariantValidator,
    validateVariantRequest,
    actualizarVariante
);

// Activar o desactivar variante
router.patch(
    '/:id/estado',
    requireRole('Administrador'),
    requirePermission('productos.eliminar'),
    variantIdValidator,
    statusVariantValidator,
    validateVariantRequest,
    cambiarEstadoVariante
);

export default router;