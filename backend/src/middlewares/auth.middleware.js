
import { verifyToken } from '../utils/jwt.util.js';

import {
    findById,
    findPermissionsByRole
} from '../repositories/usuario.repository.js';

export const authenticate = async (req, res, next) => {

    const authorization = req.headers.authorization;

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

    try {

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

        const permisos = await findPermissionsByRole(
            usuario.id_rol
        );

        req.usuario = {
            ...usuario,
            permisos
        };

        next();

    } catch (error) {

        next(error);

    }

};
