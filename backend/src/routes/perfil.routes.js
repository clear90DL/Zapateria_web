import { Router } from 'express';

import * as perfilController
    from '../controllers/perfil.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    validarPerfil
} from '../validators/perfil.validator.js';

const router = Router();

// Proteger todas las operaciones
router.use(authenticate);

router.use(
    requirePermission('perfil.propio')
);

// Consultar perfil propio
router.get(
    '/',
    perfilController.obtener
);

// Actualizar perfil propio
router.put(
    '/',
    validarPerfil,
    perfilController.actualizar
);

export default router;