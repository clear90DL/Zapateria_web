import { Router } from 'express';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requireRole,
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    uploadImagenes
} from '../middlewares/upload.middleware.js';

import {
    idProductoValidator,
    idImagenValidator,
    validateImageRequest
} from '../validators/imagen.validator.js';

import {
    listarImagenes,
    subirImagenes,
    cambiarImagenPrincipal,
    eliminarImagen
} from '../controllers/imagen.controller.js';

const router = Router();

router.use(authenticate);

// Permitir consulta según permisos del usuario
const permitirConsulta = (req, res, next) => {

    const permisos = req.usuario.permisos || [];

    if (
        permisos.includes('productos.ver') ||
        permisos.includes('catalogo.ver')
    ) {

        return next();

    }

    return res.status(403).json({
        success: false,
        message: 'No tienes permisos para realizar esta operación'
    });

};

// Consultar imágenes
router.get(
    '/producto/:id',
    permitirConsulta,
    idProductoValidator,
    validateImageRequest,
    listarImagenes
);

// Subir imágenes
router.post(
    '/producto/:id',
    requireRole('Administrador'),
    requirePermission('productos.editar'),
    idProductoValidator,
    validateImageRequest,
    uploadImagenes,
    subirImagenes
);

// Establecer imagen principal
router.patch(
    '/:id/principal',
    requireRole('Administrador'),
    requirePermission('productos.editar'),
    idImagenValidator,
    validateImageRequest,
    cambiarImagenPrincipal
);

// Eliminar imagen
router.delete(
    '/:id',
    requireRole('Administrador'),
    requirePermission('productos.editar'),
    idImagenValidator,
    validateImageRequest,
    eliminarImagen
);

export default router;