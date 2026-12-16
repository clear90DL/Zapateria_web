import {
    findSessionsByUser,
    revokeSession,
    revokeAllSessions,
    revokeSessionById
} from '../repositories/sesion.repository.js';


// Consultar sesiones propias
export const getSessions = async (
    idUsuario,
    idSesionActual
) => {

    const sesiones = await findSessionsByUser(
        idUsuario
    );

    return sesiones.map(sesion => ({

        ...sesion,

        sesion_actual:
            String(sesion.id_sesion) ===
            String(idSesionActual)

    }));

};


// Cerrar sesión actual
export const logout = async (
    idUsuario,
    jti
) => {

    return await revokeSession(
        jti,
        idUsuario,
        'cierre_sesion'
    );

};


// Cerrar todas las sesiones propias
export const logoutAll = async (idUsuario) => {

    return await revokeAllSessions(
        idUsuario,
        'cierre_todas_sesiones'
    );

};


// Revocar sesión específica
export const deleteSession = async (
    idSesion,
    idUsuario
) => {

    const resultado = await revokeSessionById(
        idSesion,
        idUsuario
    );

    if (resultado === 0) {

        const error = new Error(
            'Sesión activa no encontrada'
        );

        error.statusCode = 404;

        throw error;

    }

    return resultado;

};