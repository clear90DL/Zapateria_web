import { Router } from 'express';

import {
    listarMarcas,
    obtenerMarca,
    crearMarca,
    actualizarMarca,
    cambiarEstadoMarca
} from '../controllers/marca.controller.js';

import {
    brandIdValidator,
    brandDataValidator,
    brandStatusValidator,
    listBrandsValidator,
    validateBrandRequest
} from '../validators/marca.validator.js';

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


// Permisos para consultar marcas
const consultarMarcas = requireAnyPermission(

    'marcas.gestionar',

    'productos.ver',

    'catalogo.ver'

);


// Permiso para administrar marcas
const gestionarMarcas = requirePermission(
    'marcas.gestionar'
);


// Listar marcas
router.get(

    '/',

    consultarMarcas,

    listBrandsValidator,

    validateBrandRequest,

    listarMarcas

);


// Consultar marca por ID
router.get(

    '/:id',

    consultarMarcas,

    brandIdValidator,

    validateBrandRequest,

    obtenerMarca

);


// Registrar marca
router.post(

    '/',

    gestionarMarcas,

    brandDataValidator,

    validateBrandRequest,

    crearMarca

);


// Actualizar marca
router.put(

    '/:id',

    gestionarMarcas,

    brandIdValidator,

    brandDataValidator,

    validateBrandRequest,

    actualizarMarca

);


// Activar o desactivar marca
router.patch(

    '/:id/estado',

    gestionarMarcas,

    brandIdValidator,

    brandStatusValidator,

    validateBrandRequest,

    cambiarEstadoMarca

);


export default router;