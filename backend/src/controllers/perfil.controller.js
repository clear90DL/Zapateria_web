import * as perfilService
    from '../services/perfil.service.js';

// GET /perfil
export const obtener = async (req, res, next) => {

    try {

        const perfil =
            await perfilService.obtenerPerfil(
                req.usuario.id_usuario
            );

        res.status(200).json({
            success: true,
            data: perfil
        });

    } catch (error) {

        next(error);

    }
};

// PUT /perfil
export const actualizar = async (req, res, next) => {

    try {

        const perfil =
            await perfilService.actualizarPerfil(
                req.usuario,
                req.sesion,
                req.datosPerfil
            );

        res.status(200).json({
            success: true,
            message: 'Perfil actualizado correctamente',
            data: perfil
        });

    } catch (error) {

        next(error);

    }
};