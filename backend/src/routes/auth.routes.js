
import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
    login,
    me
} from '../controllers/auth.controller.js';

import {
    loginValidator,
    validateRequest
} from '../validators/auth.validator.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

const router = Router();

// Proteccion contra fuerza bruta
const loginLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,
    limit: 10,

    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,

    message: {
        success: false,
        message: 'Demasiados intentos. Intenta nuevamente en 15 minutos.'
    }

});

// Inicio de sesion
router.post(
    '/login',
    loginLimiter,
    loginValidator,
    validateRequest,
    login
);

// Consultar usuario autenticado
router.get(
    '/me',
    authenticate,
    me
);

export default router;
