import * as rolService from '../services/rol.service.js';

// GET /api/v1/roles
export const listarRoles = async (req, res, next) => {
    try {
        const roles = await rolService.getRoles();

        res.status(200).json({
            success: true,
            total: roles.length,
            data: roles
        });

    } catch (error) {
        next(error);
    }
};

// GET /api/v1/roles/:id
export const obtenerRol = async (req, res, next) => {
    try {
        const idRol = Number(req.params.id);

        if (!Number.isSafeInteger(idRol) || idRol <= 0) {
            return res.status(400).json({
                success: false,
                message: 'ID de rol no válido'
            });
        }

        const rol = await rolService.getRoleById(idRol);

        res.status(200).json({
            success: true,
            data: rol
        });

    } catch (error) {
        next(error);
    }
};

// GET /api/v1/roles/permisos
export const listarPermisos = async (req, res, next) => {
    try {
        const permisos = await rolService.getPermissions();

        res.status(200).json({
            success: true,
            total: permisos.length,
            data: permisos
        });

    } catch (error) {
        next(error);
    }
};