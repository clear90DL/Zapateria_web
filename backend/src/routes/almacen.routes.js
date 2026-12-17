import { Router } from 'express';

import {
    listarAlmacenes,
    obtenerAlmacen,
    crearAlmacen,
    actualizarAlmacen,
    cambiarEstadoAlmacen
} from '../controllers/almacen.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    validateAlmacenRequest,
    idAlmacenValidator,
    createAlmacenValidator,
    updateAlmacenValidator,
    estadoAlmacenValidator,
    listAlmacenesValidator
} from '../validators/almacen.validator.js';


const router = Router();


// Todas las rutas requieren autenticación
router.use(authenticate);


// Listar almacenes
router.get(
    '/',
    requirePermission('almacenes.ver'),
    listAlmacenesValidator,
    validateAlmacenRequest,
    listarAlmacenes
);


// Obtener almacén por ID
router.get(
    '/:id',
    requirePermission('almacenes.ver'),
    idAlmacenValidator,
    validateAlmacenRequest,
    obtenerAlmacen
);


// Registrar almacén
router.post(
    '/',
    requirePermission('almacenes.gestionar'),
    createAlmacenValidator,
    validateAlmacenRequest,
    crearAlmacen
);


// Actualizar almacén
router.put(
    '/:id',
    requirePermission('almacenes.gestionar'),
    idAlmacenValidator,
    updateAlmacenValidator,
    validateAlmacenRequest,
    actualizarAlmacen
);


// Cambiar estado
router.patch(
    '/:id/estado',
    requirePermission('almacenes.gestionar'),
    idAlmacenValidator,
    estadoAlmacenValidator,
    validateAlmacenRequest,
    cambiarEstadoAlmacen
);


export default router;