
import {
    findByEmail,
    findPermissionsByRole,
    updateLastAccess
} from '../repositories/usuario.repository.js';

import {
    verifyPassword,
    hashPassword
} from '../utils/password.util.js';

import {
    generateToken
} from '../utils/jwt.util.js';

import { randomBytes } from 'node:crypto';

// Hash auxiliar para reducir diferencias de tiempo
// cuando el correo no existe.
const dummyHash = hashPassword(
    randomBytes(32).toString('hex')
);

// Inicio de sesion
export const login = async (correo, password) => {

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

    const permisos = await findPermissionsByRole(
        usuario.id_rol
    );

    const token = generateToken(usuario);

    await updateLastAccess(usuario.id_usuario);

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
