import { verifyToken } from '../utils/jwt.util.js';

import {
    findById,
    findPermissionsByRole
} from '../repositories/usuario.repository.js';

import {
    findActiveSession,
    updateSessionActivity
} from '../repositories/sesion.repository.js';


export const authenticate = async (req, res, next) => {

    const authorization = req.headers.authorization;

    // Verificar encabezado de autenticación
    if (
        !authorization ||
        !authorization.startsWith('Bearer ')
    ) {

        return res.status(401).json({
            success: false,
            message: 'Token de acceso requerido'
        });

    }

    const token = authorization.slice(7);

    let decoded;

    // Verificar firma y expiración del JWT
    try {

        decoded = verifyToken(token);

    } catch (error) {

        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError' ||
            error.name === 'NotBeforeError'
        ) {

            return res.status(401).json({
                success: false,
                message: 'Token inválido o expirado'
            });

        }

        return next(error);

    }

    // Verificar identificador de sesión
    if (
        typeof decoded.jti !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(decoded.jti) ||
        typeof decoded.sub !== 'string' ||
        !/^[1-9][0-9]*$/.test(decoded.sub)
    ) {

        return res.status(401).json({
            success: false,
            message: 'Sesión inválida. Inicia sesión nuevamente'
        });

    }

    try {

        // Consultar usuario actual
        const usuario = await findById(decoded.sub);

        if (
            !usuario ||
            usuario.estado !== 'activo' ||
            Number(usuario.rol_estado) !== 1
        ) {

            return res.status(401).json({
                success: false,
                message: 'Usuario no autorizado'
            });

        }

        // Comprobar que la sesión exista y siga activa
        const sesion = await findActiveSession(
            decoded.jti,
            usuario.id_usuario
        );

        if (!sesion) {

            return res.status(401).json({
                success: false,
                message: 'Sesión revocada, inexistente o expirada'
            });

        }

        // Obtener permisos actualizados
        const permisos = await findPermissionsByRole(
            usuario.id_rol
        );

        // Registrar actividad de la sesión
        await updateSessionActivity(
            decoded.jti,
            usuario.id_usuario
        );

        // Información del usuario autenticado
        req.usuario = {
            ...usuario,
            permisos
        };

        // Información interna de la sesión
        req.sesion = {
            id_sesion: sesion.id_sesion,
            id_usuario: usuario.id_usuario,
            jti: decoded.jti,
            fecha_expiracion: sesion.fecha_expiracion
        };

        next();

    } catch (error) {

        next(error);

    }

};
