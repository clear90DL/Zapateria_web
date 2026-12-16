import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
    login,
    register,
    me,
    sessions,
    logout,
    logoutAll,
    deleteSession,
    changePassword
} from '../controllers/auth.controller.js';

import {
    loginValidator,
    registerValidator,
    sessionIdValidator,
    changePasswordValidator,
    validateRequest
} from '../validators/auth.validator.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';


const router = Router();


// Protección contra ataques de fuerza bruta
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


// Protección contra registros masivos
const registerLimiter = rateLimit({

    windowMs: 60 * 60 * 1000,

    limit: 10,

    standardHeaders: true,

    legacyHeaders: false,

    message: {
        success: false,
        message: 'Demasiadas solicitudes de registro. Intenta nuevamente más tarde.'
    }

});


// Protección para cambio de contraseña
const changePasswordLimiter = rateLimit({

    windowMs: 15 * 60 * 1000,

    limit: 5,

    standardHeaders: true,

    legacyHeaders: false,

    skipSuccessfulRequests: true,

    keyGenerator: req =>
        String(req.usuario.id_usuario),

    message: {
        success: false,
        message: 'Demasiados intentos de cambio de contraseña. Intenta nuevamente en 15 minutos.'
    }

});


// Inicio de sesión
router.post(
    '/login',
    loginLimiter,
    loginValidator,
    validateRequest,
    login
);


// Registro público de compradores
router.post(
    '/register',
    registerLimiter,
    registerValidator,
    validateRequest,
    register
);


// Consultar usuario autenticado
router.get(
    '/me',
    authenticate,
    me
);


// Consultar sesiones propias
router.get(
    '/sessions',
    authenticate,
    sessions
);


// Cerrar sesión actual
router.post(
    '/logout',
    authenticate,
    logout
);


// Cerrar todas las sesiones propias
router.post(
    '/logout-all',
    authenticate,
    logoutAll
);


// Revocar una sesión específica
router.delete(
    '/sessions/:id',
    authenticate,
    sessionIdValidator,
    validateRequest,
    deleteSession
);


// Cambiar contraseña propia
router.patch(
    '/change-password',
    authenticate,
    changePasswordLimiter,
    changePasswordValidator,
    validateRequest,
    changePassword
);


export default router;