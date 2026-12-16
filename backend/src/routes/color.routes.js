
import { Router } from 'express';

import {
    listarColores,
    obtenerColor,
    crearColor,
    actualizarColor,
    cambiarEstadoColor
} from '../controllers/color.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    idColorValidator,
    createColorValidator,
    updateColorValidator,
    statusColorValidator,
    listColorsValidator,
    validateColorRequest
} from '../validators/color.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Permitir consultar el catálogo
const permitirConsultaColores = (
    req,
    res,
    next
) => {

    const permisos = req.usuario?.permisos || [];

    const permisosPermitidos = [
        'colores.gestionar',
        'productos.ver',
        'catalogo.ver'
    ];

    const autorizado = permisosPermitidos.some(
        permiso => permisos.includes(permiso)
    );

    if (!autorizado) {

        return res.status(403).json({
            success: false,
            message: 'No tienes permisos para consultar colores'
        });

    }

    next();

};

// GET /api/v1/colores
router.get(
    '/',
    permitirConsultaColores,
    listColorsValidator,
    validateColorRequest,
    listarColores
);

// GET /api/v1/colores/:id
router.get(
    '/:id',
    permitirConsultaColores,
    idColorValidator,
    validateColorRequest,
    obtenerColor
);

// POST /api/v1/colores
router.post(
    '/',
    requirePermission('colores.gestionar'),
    createColorValidator,
    validateColorRequest,
    crearColor
);

// PUT /api/v1/colores/:id
router.put(
    '/:id',
    requirePermission('colores.gestionar'),
    updateColorValidator,
    validateColorRequest,
    actualizarColor
);

// PATCH /api/v1/colores/:id/estado
router.patch(
    '/:id/estado',
    requirePermission('colores.gestionar'),
    statusColorValidator,
    validateColorRequest,
    cambiarEstadoColor
);

export default router;
