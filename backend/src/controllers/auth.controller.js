
import * as authService from '../services/auth.service.js';

// Iniciar sesion
export const login = async (req, res, next) => {

    try {

        const { correo, password } = req.body;

        const resultado = await authService.login(
            correo,
            password
        );

        return res.status(200).json({
            success: true,
            message: 'Inicio de sesión exitoso',
            data: resultado
        });

    } catch (error) {

        next(error);

    }
};

// Obtener usuario autenticado
export const me = (req, res) => {

    return res.status(200).json({
        success: true,
        data: req.usuario
    });

};
