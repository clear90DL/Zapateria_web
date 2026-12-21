import * as perfilRepository
    from '../repositories/perfil.repository.js';

import * as usuarioRepository
    from '../repositories/usuario.repository.js';

// Generar error
const crearError = (message, statusCode) => {

    const error = new Error(message);

    error.statusCode = statusCode;
    error.status = statusCode;

    return error;
};

// Obtener perfil
export const obtenerPerfil = async (idUsuario) => {

    const perfil = await perfilRepository.findByUserId(
        idUsuario
    );

    if (!perfil) {

        throw crearError(
            'Usuario no autorizado',
            401
        );
    }

    return perfil;
};

// Actualizar perfil propio
export const actualizarPerfil = async (
    usuario,
    sesion,
    datos
) => {

    if (!sesion?.jti) {

        throw crearError(
            'Sesión no válida',
            401
        );
    }

    await usuarioRepository.updateOwnProfile(
        usuario.id_usuario,
        {
            nombre: datos.nombre,
            apellido: datos.apellido,
            telefono: datos.telefono
        },
        {
            idRol: usuario.id_rol,
            jti: sesion.jti
        }
    );

    return await obtenerPerfil(
        usuario.id_usuario
    );
};