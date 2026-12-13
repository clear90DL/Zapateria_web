import { Router } from 'express';

import {
    listarUsuarios,
    obtenerUsuario,
    crearUsuario,
    actualizarUsuario,
    cambiarEstado,
    cambiarRol
} from '../controllers/usuario.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission,
    requireRole
} from '../middlewares/permission.middleware.js';

import {
    validateUserRequest,
    idUsuarioValidator,
    createUserValidator,
    updateUserValidator,
    statusUserValidator,
    roleUserValidator,
    listUsersValidator
} from '../validators/usuario.validator.js';


const router = Router();


// Proteger todas las rutas
router.use(authenticate);

// Módulo exclusivamente administrativo
router.use(requireRole('Administrador'));


// Listar y buscar usuarios
router.get(
    '/',
    requirePermission('usuarios.ver'),
    listUsersValidator,
    validateUserRequest,
    listarUsuarios
);


// Consultar usuario
router.get(
    '/:id',
    requirePermission('usuarios.ver'),
    idUsuarioValidator,
    validateUserRequest,
    obtenerUsuario
);


// Registrar usuario
router.post(
    '/',
    requirePermission('usuarios.crear', 'roles.gestionar'),
    createUserValidator,
    validateUserRequest,
    crearUsuario
);


// Actualizar usuario
router.put(
    '/:id',
    requirePermission('usuarios.editar'),
    updateUserValidator,
    validateUserRequest,
    actualizarUsuario
);


// Activar, desactivar o bloquear usuario
router.patch(
    '/:id/estado',
    requirePermission('usuarios.eliminar'),
    statusUserValidator,
    validateUserRequest,
    cambiarEstado
);


// Cambiar rol
router.patch(
    '/:id/rol',
    requirePermission('usuarios.editar', 'roles.gestionar'),
    roleUserValidator,
    validateUserRequest,
    cambiarRol
);


export default router;