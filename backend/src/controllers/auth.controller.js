import * as sesionService from '../services/sesion.service.js';
import * as authService from '../services/auth.service.js';
import {
    changePassword as changePasswordService
} from '../services/auth.service.js';

// Iniciar sesión
export const login = async (req, res, next) => {

    try {

        const { correo, password } = req.body;

        const resultado = await authService.login(
            correo,
            password,
            {
                ip: req.ip || req.socket.remoteAddress,
                userAgent: req.get('user-agent')
            }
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


// Registrar comprador
export const register = async (req, res, next) => {

    try {

        const {
            nombre,
            apellido,
            correo,
            telefono,
            password
        } = req.body;

        const comprador = await authService.registerBuyer({
            nombre,
            apellido,
            correo,
            telefono,
            password
        });

        return res.status(201).json({
            success: true,
            message: 'Cuenta de comprador registrada correctamente',
            data: comprador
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

// Consultar sesiones propias
export const sessions = async (req, res, next) => {

    try {

        const sesiones = await sesionService.getSessions(
            req.usuario.id_usuario,
            req.sesion.id_sesion
        );

        return res.status(200).json({
            success: true,
            data: sesiones
        });

    } catch (error) {

        next(error);

    }

};


// Cerrar sesión actual
export const logout = async (req, res, next) => {

    try {

        await sesionService.logout(
            req.usuario.id_usuario,
            req.sesion.jti
        );

        return res.status(200).json({
            success: true,
            message: 'Sesión cerrada correctamente'
        });

    } catch (error) {

        next(error);

    }

};


// Cerrar todas las sesiones
export const logoutAll = async (req, res, next) => {

    try {

        const total = await sesionService.logoutAll(
            req.usuario.id_usuario
        );

        return res.status(200).json({
            success: true,
            message: 'Todas las sesiones fueron cerradas',
            data: {
                sesiones_revocadas: total
            }
        });

    } catch (error) {

        next(error);

    }

};


// Revocar sesión específica
export const deleteSession = async (req, res, next) => {

    try {

        await sesionService.deleteSession(
            req.params.id,
            req.usuario.id_usuario
        );

        return res.status(200).json({
            success: true,
            message: 'Sesión revocada correctamente'
        });

    } catch (error) {

        next(error);

    }

};
// Cambiar contraseña propia
export const changePassword = async (req, res, next) => {

    try {

        const {
            password_actual,
            password_nueva
        } = req.body;

        const resultado = await changePasswordService(
            req.usuario.id_usuario,
            password_actual,
            password_nueva,
            req.sesion.jti
        );

        return res.status(200).json({

            success: true,

            message:
                'Contraseña actualizada correctamente. Inicia sesión nuevamente.',

            data: {
                sesiones_revocadas:
                    resultado.sesiones_revocadas
            }

        });

    } catch (error) {

        next(error);

    }

};