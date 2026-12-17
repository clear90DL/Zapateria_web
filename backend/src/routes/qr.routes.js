import { Router } from 'express';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission,
    requireRole
} from '../middlewares/permission.middleware.js';

import {
    descargarQR,
    resolverQR,
    descargarEtiqueta,
    descargarEtiquetasMasivas
} from '../controllers/qr.controller.js';

import {
    validateQRRequest,
    qrVariantIdValidator,
    resolveQRValidator,
    individualLabelValidator,
    bulkLabelsValidator
} from '../validators/qr.validator.js';

const router = Router();

// Requerir autenticación
router.use(authenticate);

// Resolver código escaneado
router.post(
    '/resolver',
    requireRole('Administrador', 'Vendedor'),
    requirePermission('productos.ver'),
    resolveQRValidator,
    validateQRRequest,
    resolverQR
);

// Descargar etiquetas masivas
router.post(
    '/etiquetas',
    requireRole('Administrador'),
    requirePermission('productos.ver'),
    bulkLabelsValidator,
    validateQRRequest,
    descargarEtiquetasMasivas
);

// Descargar código QR individual
router.get(
    '/variante/:id/png',
    requireRole('Administrador'),
    requirePermission('productos.ver'),
    qrVariantIdValidator,
    validateQRRequest,
    descargarQR
);

// Descargar etiqueta individual
router.get(
    '/variante/:id/pdf',
    requireRole('Administrador'),
    requirePermission('productos.ver'),
    qrVariantIdValidator,
    individualLabelValidator,
    validateQRRequest,
    descargarEtiqueta
);

export default router;