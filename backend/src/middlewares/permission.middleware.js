
// Verificar permisos requeridos
export const requirePermission = (...permisos) => {

    return (req, res, next) => {

        if (!req.usuario) {

            return res.status(401).json({
                success: false,
                message: 'Autenticación requerida'
            });

        }

        const permisosUsuario = req.usuario.permisos || [];

        const autorizado = permisos.every(
            permiso => permisosUsuario.includes(permiso)
        );

        if (!autorizado) {

            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para realizar esta operación'
            });

        }

        next();

    };

};

// Verificar roles autorizados
export const requireRole = (...roles) => {

    return (req, res, next) => {

        if (!req.usuario) {

            return res.status(401).json({
                success: false,
                message: 'Autenticación requerida'
            });

        }

        if (!roles.includes(req.usuario.rol)) {

            return res.status(403).json({
                success: false,
                message: 'Acceso denegado'
            });

        }

        next();

    };

};
// Verificar al menos uno de los permisos requeridos
export const requireAnyPermission = (...permisos) => {

    return (req, res, next) => {

        if (!req.usuario) {

            return res.status(401).json({
                success: false,
                message: 'Autenticación requerida'
            });

        }

        const permisosUsuario = req.usuario.permisos || [];

        const autorizado = permisos.some(
            permiso => permisosUsuario.includes(permiso)
        );

        if (!autorizado) {

            return res.status(403).json({
                success: false,
                message: 'No tienes permisos para realizar esta operación'
            });

        }

        next();

    };

};