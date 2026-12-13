import { Router } from 'express';

import {
    listarRoles,
    obtenerRol,
    listarPermisos
} from '../controllers/rol.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Todas las rutas requieren el permiso roles.gestionar
router.use(requirePermission('roles.gestionar'));

// Listar roles
router.get('/', listarRoles);

// Listar permisos
router.get('/permisos', listarPermisos);

// Consultar un rol específico
router.get('/:id', obtenerRol);

export default router;