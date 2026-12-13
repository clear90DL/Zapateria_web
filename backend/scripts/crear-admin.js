
import 'dotenv/config';

import pool from '../src/config/database.js';

import {
    hashPassword
} from '../src/utils/password.util.js';

import {
    findByEmail,
    createUser
} from '../src/repositories/usuario.repository.js';

const crearAdministrador = async () => {

    try {

        const correo = process.env.ADMIN_EMAIL
            ?.trim()
            .toLowerCase();

        const password = process.env.ADMIN_PASSWORD;

        if (!correo || !password || password.length < 12) {

            throw new Error(
                'Configura ADMIN_EMAIL y una contraseña de al menos 12 caracteres'
            );

        }

        const existente = await findByEmail(correo);

        if (existente) {

            throw new Error('El correo ya está registrado');

        }

        const [roles] = await pool.execute(`
            SELECT id_rol
            FROM roles
            WHERE nombre = 'Administrador'
            AND estado = 1
            LIMIT 1
        `);

        if (roles.length === 0) {

            throw new Error('Rol Administrador no encontrado');

        }

        const passwordHash = await hashPassword(password);

        const idUsuario = await createUser({
            id_rol: roles[0].id_rol,
            nombre: 'Administrador',
            apellido: 'General',
            correo,
            telefono: null,
            password_hash: passwordHash
        });

        console.log('====================================');
        console.log(' ADMINISTRADOR CREADO CORRECTAMENTE');
        console.log(` ID: ${idUsuario}`);
        console.log(` Correo: ${correo}`);
        console.log(' Rol: Administrador');
        console.log('====================================');

    } catch (error) {

        console.error('Error:', error.message);
        process.exitCode = 1;

    } finally {

        await pool.end();

    }

};

crearAdministrador();
