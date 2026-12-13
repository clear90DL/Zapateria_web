import * as usuarioRepository
    from '../repositories/usuario.repository.js';

import * as rolRepository
    from '../repositories/rol.repository.js';

import { hashPassword }
    from '../utils/password.util.js';


// Generar errores de negocio
const crearError = (message, statusCode) => {

    const error = new Error(message);

    error.statusCode = statusCode;

    return error;
};


// Manejar correos duplicados
const verificarErrorDuplicado = (error) => {

    if (error.code === 'ER_DUP_ENTRY') {
        throw crearError(
            'El correo electrónico ya está registrado',
            409
        );
    }

    throw error;
};


// Listar usuarios
export const getUsers = async (filtros) => {

    return await usuarioRepository.findAllUsers(filtros);

};


// Obtener usuario por ID
export const getUserById = async (idUsuario) => {

    const usuario =
        await usuarioRepository.findById(idUsuario);

    if (!usuario) {
        throw crearError(
            'Usuario no encontrado',
            404
        );
    }

    return usuario;
};


// Registrar usuario
export const registerUser = async (datos) => {

    const correo = datos.correo.trim().toLowerCase();

    const existente =
        await usuarioRepository.findByEmail(correo);

    if (existente) {
        throw crearError(
            'El correo electrónico ya está registrado',
            409
        );
    }

    const rol =
        await rolRepository.findRoleById(datos.id_rol);

    if (!rol || Number(rol.estado) !== 1) {
        throw crearError(
            'El rol seleccionado no existe o está inactivo',
            400
        );
    }

    const passwordHash =
        await hashPassword(datos.password);

    try {

        const idUsuario =
            await usuarioRepository.createUser({
                id_rol: datos.id_rol,
                nombre: datos.nombre.trim(),
                apellido: datos.apellido.trim(),
                correo,
                telefono: datos.telefono || null,
                password_hash: passwordHash
            });

        return await getUserById(idUsuario);

    } catch (error) {

        verificarErrorDuplicado(error);

    }
};


// Actualizar usuario
export const editUser = async (idUsuario, datos) => {

    await getUserById(idUsuario);

    const correo = datos.correo.trim().toLowerCase();

    const existente =
        await usuarioRepository.findEmailExceptUser(
            correo,
            idUsuario
        );

    if (existente) {
        throw crearError(
            'El correo electrónico ya está registrado',
            409
        );
    }

    try {

        await usuarioRepository.updateUser(
            idUsuario,
            {
                nombre: datos.nombre.trim(),
                apellido: datos.apellido.trim(),
                correo,
                telefono: datos.telefono || null
            }
        );

        return await getUserById(idUsuario);

    } catch (error) {

        verificarErrorDuplicado(error);

    }
};


// Cambiar estado del usuario
export const changeUserStatus = async (
    idUsuario,
    estado,
    idActor
) => {

    await usuarioRepository.updateUserAccess(
        idUsuario,
        { estado },
        idActor
    );

    return await getUserById(idUsuario);
};


// Cambiar rol del usuario
export const changeUserRole = async (
    idUsuario,
    idRol,
    idActor
) => {

    await usuarioRepository.updateUserAccess(
        idUsuario,
        { id_rol: idRol },
        idActor
    );

    return await getUserById(idUsuario);
};