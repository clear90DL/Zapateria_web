import {
    findByEmail,
    findPermissionsByRole,
    createBuyer,
    findUserCredentials,
    updatePasswordAndRevokeSessions
} from '../repositories/usuario.repository.js';

import {
    createSession
} from '../repositories/sesion.repository.js';

import {
    verifyPassword,
    hashPassword
} from '../utils/password.util.js';

import {
    generateToken,
    verifyToken
} from '../utils/jwt.util.js';

import { randomBytes } from 'node:crypto';


// Hash auxiliar para reducir diferencias de tiempo
// cuando el correo no existe
const dummyHash = hashPassword(
    randomBytes(32).toString('hex')
);


// Inicio de sesión
export const login = async (
    correo,
    password,
    metadata = {}
) => {

    const usuario = await findByEmail(correo);

    const hash = usuario
        ? usuario.password_hash
        : await dummyHash;

    const passwordValido = await verifyPassword(
        password,
        hash
    );

    if (
        !usuario ||
        !passwordValido ||
        usuario.estado !== 'activo' ||
        Number(usuario.rol_estado) !== 1
    ) {

        const error = new Error(
            'Correo o contraseña incorrectos'
        );

        error.statusCode = 401;

        throw error;

    }

    // Obtener permisos del usuario
    const permisos = await findPermissionsByRole(
        usuario.id_rol
    );

    // Generar JWT con identificador único
    const token = generateToken(usuario);

    // Obtener identificador y expiración del token
    const decoded = verifyToken(token);

    // Convertir fecha de expiración a formato MySQL UTC
    const fechaExpiracion = new Date(
        decoded.exp * 1000
    )
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ');

    // Registrar sesión en MySQL
    await createSession({
        id_usuario: usuario.id_usuario,
        id_rol: usuario.id_rol,
        password_hash: usuario.password_hash,
        jti: decoded.jti,
        direccion_ip: metadata.ip
            ? String(metadata.ip).slice(0, 45)
            : null,
        user_agent: metadata.userAgent
            ? String(metadata.userAgent).slice(0, 512)
            : null,
        fecha_expiracion: fechaExpiracion
    });

    return {
        token,
        usuario: {
            id_usuario: usuario.id_usuario,
            id_rol: usuario.id_rol,
            nombre: usuario.nombre,
            apellido: usuario.apellido,
            correo: usuario.correo,
            telefono: usuario.telefono,
            rol: usuario.rol,
            permisos
        }
    };

};


// Registro público de compradores
export const registerBuyer = async (datos) => {

    const nombre = datos.nombre.trim();

    const apellido = datos.apellido.trim();

    const correo = datos.correo
        .trim()
        .toLowerCase();

    const telefono = datos.telefono?.trim() || null;

    // Verificar si el correo ya existe
    const usuarioExistente = await findByEmail(correo);

    if (usuarioExistente) {

        const error = new Error(
            'El correo electrónico ya está registrado'
        );

        error.statusCode = 409;

        throw error;

    }

    // Generar hash mediante Argon2id
    const passwordHash = await hashPassword(
        datos.password
    );

    try {

        const comprador = await createBuyer({
            nombre,
            apellido,
            correo,
            telefono,
            password_hash: passwordHash
        });

        return comprador;

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            const duplicateError = new Error(
                'El correo electrónico ya está registrado'
            );

            duplicateError.statusCode = 409;

            throw duplicateError;

        }

        throw error;

    }

};
// Cambiar contraseña del usuario autenticado
export const changePassword = async (
    idUsuario,
    passwordActual,
    passwordNueva,
    jti
) => {

    const crearError = (message, statusCode) =>
        Object.assign(new Error(message), { statusCode });

    // Consultar credenciales actuales
    const usuario = await findUserCredentials(
        idUsuario
    );

    if (!usuario || usuario.estado !== 'activo') {

        throw crearError(
            'Usuario no autorizado',
            401
        );

    }

    // Verificar contraseña actual
    const passwordValido = await verifyPassword(
        passwordActual,
        usuario.password_hash
    );

    if (!passwordValido) {

        throw crearError(
            'La contraseña actual es incorrecta',
            400
        );

    }

    // Impedir reutilizar la contraseña actual
    if (passwordActual === passwordNueva) {

        throw crearError(
            'La nueva contraseña debe ser diferente de la actual',
            400
        );

    }

    // Generar nuevo hash Argon2id
    const passwordHashNuevo = await hashPassword(
        passwordNueva
    );

    // Actualizar contraseña y revocar sesiones
    return await updatePasswordAndRevokeSessions(
        idUsuario,
        usuario.password_hash,
        passwordHashNuevo,
        jti
    );

};