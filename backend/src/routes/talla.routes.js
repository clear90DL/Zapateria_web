import { Router } from 'express';

import {
    listarTallas,
    obtenerTalla,
    crearTalla,
    actualizarTalla,
    cambiarEstadoTalla
} from '../controllers/talla.controller.js';

import {
    sizeIdValidator,
    sizeDataValidator,
    sizeStatusValidator,
    listSizesValidator,
    validateSizeRequest
} from '../validators/talla.validator.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission,
    requireAnyPermission
} from '../middlewares/permission.middleware.js';


const router = Router();


// Todas las rutas requieren autenticación
router.use(authenticate);


// Permisos para consultar tallas
const consultarTallas = requireAnyPermission(

    'tallas.gestionar',

    'productos.ver',

    'catalogo.ver'

);


// Permiso para administrar tallas
const gestionarTallas = requirePermission(
    'tallas.gestionar'
);


// Listar tallas
router.get(

    '/',

    consultarTallas,

    listSizesValidator,

    validateSizeRequest,

    listarTallas

);


// Consultar talla por ID
router.get(

    '/:id',

    consultarTallas,

    sizeIdValidator,

    validateSizeRequest,

    obtenerTalla

);


// Registrar talla
router.post(

    '/',

    gestionarTallas,

    sizeDataValidator,

    validateSizeRequest,

    crearTalla

);


// Actualizar talla
router.put(

    '/:id',

    gestionarTallas,

    sizeIdValidator,

    sizeDataValidator,

    validateSizeRequest,

    actualizarTalla

);


// Activar o desactivar talla
router.patch(

    '/:id/estado',

    gestionarTallas,

    sizeIdValidator,

    sizeStatusValidator,

    validateSizeRequest,

    cambiarEstadoTalla

);


export default router;