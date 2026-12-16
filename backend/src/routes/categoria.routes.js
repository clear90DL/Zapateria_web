import { Router } from 'express';

import {
    listarCategorias,
    obtenerCategoria,
    crearCategoria,
    actualizarCategoria,
    cambiarEstadoCategoria
} from '../controllers/categoria.controller.js';

import {
    categoryIdValidator,
    categoryDataValidator,
    categoryStatusValidator,
    listCategoriesValidator,
    validateCategoryRequest
} from '../validators/categoria.validator.js';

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


// Permisos para consultar categorías
const consultarCategorias = requireAnyPermission(

    'categorias.gestionar',

    'productos.ver',

    'catalogo.ver'

);


// Permiso para administrar categorías
const gestionarCategorias = requirePermission(
    'categorias.gestionar'
);


// Listar categorías
router.get(

    '/',

    consultarCategorias,

    listCategoriesValidator,

    validateCategoryRequest,

    listarCategorias

);


// Consultar categoría por ID
router.get(

    '/:id',

    consultarCategorias,

    categoryIdValidator,

    validateCategoryRequest,

    obtenerCategoria

);


// Registrar categoría
router.post(

    '/',

    gestionarCategorias,

    categoryDataValidator,

    validateCategoryRequest,

    crearCategoria

);


// Actualizar categoría
router.put(

    '/:id',

    gestionarCategorias,

    categoryIdValidator,

    categoryDataValidator,

    validateCategoryRequest,

    actualizarCategoria

);


// Activar o desactivar categoría
router.patch(

    '/:id/estado',

    gestionarCategorias,

    categoryIdValidator,

    categoryStatusValidator,

    validateCategoryRequest,

    cambiarEstadoCategoria

);


export default router;