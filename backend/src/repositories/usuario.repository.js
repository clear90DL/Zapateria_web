
import pool from '../config/database.js';

// Buscar usuario por correo
export const findByEmail = async (correo) => {

    const sql = `
        SELECT
            u.id_usuario,
            u.id_rol,
            u.nombre,
            u.apellido,
            u.correo,
            u.telefono,
            u.password_hash,
            u.estado,
            r.nombre AS rol,
            r.estado AS rol_estado
        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol
        WHERE u.correo = ?
        LIMIT 1
    `;

    const [rows] = await pool.execute(sql, [correo]);

    return rows[0] || null;
};

// Buscar usuario por ID
export const findById = async (idUsuario) => {

    const sql = `
        SELECT
            u.id_usuario,
            u.id_rol,
            u.nombre,
            u.apellido,
            u.correo,
            u.telefono,
            u.estado,
            r.nombre AS rol,
            r.estado AS rol_estado
        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol
        WHERE u.id_usuario = ?
        LIMIT 1
    `;

    const [rows] = await pool.execute(sql, [idUsuario]);

    return rows[0] || null;
};

// Obtener permisos del rol
export const findPermissionsByRole = async (idRol) => {

    const sql = `
        SELECT
            p.nombre
        FROM permisos p
        INNER JOIN rol_permisos rp
            ON p.id_permiso = rp.id_permiso
        WHERE rp.id_rol = ?
        ORDER BY p.nombre
    `;

    const [rows] = await pool.execute(sql, [idRol]);

    return rows.map(permiso => permiso.nombre);
};

// Actualizar ultimo acceso
export const updateLastAccess = async (idUsuario) => {

    const sql = `
        UPDATE usuarios
        SET ultimo_acceso = NOW()
        WHERE id_usuario = ?
    `;

    await pool.execute(sql, [idUsuario]);
};

// Registrar usuario
export const createUser = async (usuario) => {

    const sql = `
        INSERT INTO usuarios (
            id_rol,
            nombre,
            apellido,
            correo,
            telefono,
            password_hash,
            estado
        )
        VALUES (?, ?, ?, ?, ?, ?, 'activo')
    `;

    const [result] = await pool.execute(sql, [
        usuario.id_rol,
        usuario.nombre,
        usuario.apellido,
        usuario.correo,
        usuario.telefono || null,
        usuario.password_hash
    ]);

    return result.insertId;
};
// Listar usuarios con búsqueda, filtros y paginación
export const findAllUsers = async ({
    buscar = '',
    id_rol,
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {
        condiciones.push(`
            (
                u.nombre LIKE ?
                OR u.apellido LIKE ?
                OR u.correo LIKE ?
                OR CONCAT(u.nombre, ' ', u.apellido) LIKE ?
            )
        `);

        const termino = `%${buscar}%`;

        parametros.push(
            termino,
            termino,
            termino,
            termino
        );
    }

    if (id_rol) {
        condiciones.push('u.id_rol = ?');
        parametros.push(id_rol);
    }

    if (estado) {
        condiciones.push('u.estado = ?');
        parametros.push(estado);
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const sql = `
        SELECT
            u.id_usuario,
            u.id_rol,
            u.nombre,
            u.apellido,
            u.correo,
            u.telefono,
            u.estado,
            u.ultimo_acceso,
            u.fecha_creacion,
            u.fecha_actualizacion,
            r.nombre AS rol
        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol
        ${where}
        ORDER BY u.id_usuario DESC
        LIMIT ? OFFSET ?
    `;

    const [usuarios] = await pool.execute(sql, [
        ...parametros,
        Number(limite),
        Number(offset)
    ]);

    const [conteo] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol
        ${where}
    `, parametros);

    const total = Number(conteo[0].total);

    return {
        usuarios,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };
};


// Actualizar información personal
// Actualizar datos personales y sincronizar cliente
const updatePersonalData = async (
    idUsuario,
    datos,
    sesion = null
) => {

    const connection = await pool.getConnection();

    const crearError = (message, statusCode) =>
        Object.assign(new Error(message), { statusCode });

    try {

        await connection.beginTransaction();

        // Bloquear usuario
        const [usuarios] = await connection.execute(`
            SELECT
                id_usuario,
                id_rol,
                correo,
                estado
            FROM usuarios
            WHERE id_usuario = ?
            FOR UPDATE
        `, [idUsuario]);

        const usuario = usuarios[0];

        if (!usuario) {

            throw crearError(
                'Usuario no encontrado',
                404
            );
        }

        // Verificaciones adicionales para el perfil propio
        if (sesion !== null) {

            if (
                usuario.estado !== 'activo' ||
                Number(usuario.id_rol) !== Number(sesion.idRol)
            ) {

                throw crearError(
                    'Usuario no autorizado',
                    401
                );
            }

            const [sesiones] = await connection.execute(`
                SELECT id_sesion
                FROM sesiones_usuario
                WHERE id_usuario = ?
                    AND jti = ?
                    AND fecha_revocacion IS NULL
                    AND fecha_expiracion > UTC_TIMESTAMP()
                FOR UPDATE
            `, [
                idUsuario,
                sesion.jti
            ]);

            if (!sesiones.length) {

                throw crearError(
                    'La sesión ya no está activa',
                    401
                );
            }
        }

        // El perfil propio no puede cambiar el correo
        const correo = sesion !== null
            ? usuario.correo
            : datos.correo;

        const telefono = datos.telefono || null;

        // Actualizar usuario
        const [resultado] = await connection.execute(`
            UPDATE usuarios
            SET
                nombre = ?,
                apellido = ?,
                correo = ?,
                telefono = ?,
                fecha_actualizacion = NOW()
            WHERE id_usuario = ?
        `, [
            datos.nombre,
            datos.apellido,
            correo,
            telefono,
            idUsuario
        ]);

        // Sincronizar cliente cuando exista vinculación
        await connection.execute(`
            UPDATE clientes
            SET
                nombre = ?,
                apellido = ?,
                correo = ?,
                telefono = ?
            WHERE id_usuario = ?
        `, [
            datos.nombre,
            datos.apellido,
            correo,
            telefono,
            idUsuario
        ]);

        await connection.commit();

        return resultado.affectedRows;

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }
};

// Actualización administrativa
export const updateUser = async (
    idUsuario,
    usuario
) => {

    return await updatePersonalData(
        idUsuario,
        usuario
    );
};

// Actualización del perfil propio
export const updateOwnProfile = async (
    idUsuario,
    datos,
    sesion
) => {

    return await updatePersonalData(
        idUsuario,
        datos,
        sesion
    );
};


// Buscar correo utilizado por otro usuario
export const findEmailExceptUser = async (
    correo,
    idUsuario
) => {

    const [rows] = await pool.execute(`
        SELECT id_usuario
        FROM usuarios
        WHERE correo = ?
          AND id_usuario <> ?
        LIMIT 1
    `, [correo, idUsuario]);

    return rows[0] || null;
};


// Cambiar estado o rol de forma transaccional
export const updateUserAccess = async (
    idUsuario,
    cambios,
    idActor
) => {

    const connection = await pool.getConnection();

    const crearError = (message, statusCode) =>
        Object.assign(new Error(message), { statusCode });

    try {

        await connection.beginTransaction();

        // Serializar los cambios administrativos de acceso
        const [rolesAdmin] = await connection.execute(`
            SELECT id_rol
            FROM roles
            WHERE nombre = 'Administrador'
            FOR UPDATE
        `);

        if (!rolesAdmin.length) {
            throw crearError(
                'Rol administrador no configurado',
                500
            );
        }

        const idAdmin = rolesAdmin[0].id_rol;

        const [usuarios] = await connection.execute(`
            SELECT id_usuario, id_rol, estado
            FROM usuarios
            WHERE id_usuario = ?
            FOR UPDATE
        `, [idUsuario]);

        const usuario = usuarios[0];

        if (!usuario) {
            throw crearError('Usuario no encontrado', 404);
        }

        const nuevoEstado =
            cambios.estado ?? usuario.estado;

        const nuevoRol =
            cambios.id_rol ?? usuario.id_rol;

        if (
            Number(idUsuario) === Number(idActor) &&
            (
                nuevoEstado !== 'activo' ||
                Number(nuevoRol) !== Number(usuario.id_rol)
            )
        ) {
            throw crearError(
                'No puedes modificar tu propio acceso',
                409
            );
        }

        if (cambios.id_rol !== undefined) {

            const [roles] = await connection.execute(`
                SELECT id_rol, estado
                FROM roles
                WHERE id_rol = ?
                FOR UPDATE
            `, [nuevoRol]);

            if (
                !roles.length ||
                Number(roles[0].estado) !== 1
            ) {
                throw crearError(
                    'El rol no existe o está inactivo',
                    400
                );
            }
        }

        const pierdeAccesoAdmin =
            Number(usuario.id_rol) === Number(idAdmin) &&
            usuario.estado === 'activo' &&
            (
                nuevoEstado !== 'activo' ||
                Number(nuevoRol) !== Number(idAdmin)
            );

        if (pierdeAccesoAdmin) {

            const [administradores] =
                await connection.execute(`
                    SELECT id_usuario
                    FROM usuarios
                    WHERE id_rol = ?
                      AND estado = 'activo'
                      AND id_usuario <> ?
                    FOR UPDATE
                `, [idAdmin, idUsuario]);

            if (!administradores.length) {
                throw crearError(
                    'No puedes desactivar o degradar al último administrador activo',
                    409
                );
            }
        }

        // Detectar cambios reales de acceso
const cambioRol =
    Number(nuevoRol) !== Number(usuario.id_rol);

const cambioEstado =
    nuevoEstado !== usuario.estado;

// Actualizar acceso del usuario
await connection.execute(`
    UPDATE usuarios
    SET
        estado = ?,
        id_rol = ?,
        fecha_actualizacion = NOW()
    WHERE id_usuario = ?
`, [
    nuevoEstado,
    nuevoRol,
    idUsuario
]);

// Determinar motivo de revocación
let motivoRevocacion = null;

if (cambioEstado && nuevoEstado === 'bloqueado') {

    motivoRevocacion = 'cuenta_bloqueada';

} else if (cambioEstado && nuevoEstado === 'inactivo') {

    motivoRevocacion = 'cuenta_desactivada';

} else if (cambioRol) {

    motivoRevocacion = 'cambio_rol';

}

// Revocar sesiones cuando cambian los accesos
if (motivoRevocacion) {

    await connection.execute(`
        UPDATE sesiones_usuario
        SET
            fecha_revocacion = UTC_TIMESTAMP(),
            motivo_revocacion = ?
        WHERE id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
    `, [
        motivoRevocacion,
        idUsuario
    ]);

}

await connection.commit();

return true;

        await connection.commit();

        return true;

    } catch (error) {

        await connection.rollback();
        throw error;

    } finally {

        connection.release();

    }
};
// Registrar comprador y cliente de forma transaccional
export const createBuyer = async (datos) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        // Obtener automáticamente el rol Comprador
        const [roles] = await connection.execute(`
            SELECT id_rol, estado
            FROM roles
            WHERE nombre = ?
            FOR UPDATE
        `, ['Comprador']);

        const rol = roles[0];

        if (!rol || Number(rol.estado) !== 1) {

            const error = new Error(
                'El registro de compradores no está disponible'
            );

            error.statusCode = 503;

            throw error;
        }

        // Registrar la cuenta de usuario
        const [resultadoUsuario] = await connection.execute(`
            INSERT INTO usuarios (
                id_rol,
                nombre,
                apellido,
                correo,
                telefono,
                password_hash,
                estado
            )
            VALUES (?, ?, ?, ?, ?, ?, 'activo')
        `, [
            rol.id_rol,
            datos.nombre,
            datos.apellido,
            datos.correo,
            datos.telefono || null,
            datos.password_hash
        ]);

        const idUsuario = resultadoUsuario.insertId;

        // Registrar al cliente vinculado con el usuario
        const [resultadoCliente] = await connection.execute(`
            INSERT INTO clientes (
                id_usuario,
                nombre,
                apellido,
                correo,
                telefono,
                estado
            )
            VALUES (?, ?, ?, ?, ?, 'activo')
        `, [
            idUsuario,
            datos.nombre,
            datos.apellido,
            datos.correo,
            datos.telefono || null
        ]);

        const idCliente = resultadoCliente.insertId;

        // Confirmar ambas operaciones
        await connection.commit();

        return {
            id_usuario: idUsuario,
            id_cliente: idCliente,
            id_rol: rol.id_rol,
            nombre: datos.nombre,
            apellido: datos.apellido,
            correo: datos.correo,
            telefono: datos.telefono || null,
            estado: 'activo',
            rol: 'Comprador'
        };

    } catch (error) {

        // Deshacer operaciones en caso de error
        await connection.rollback();

        throw error;

    } finally {

        // Liberar conexión al pool
        connection.release();

    }

};
// Consultar credenciales para cambio de contraseña
export const findUserCredentials = async (idUsuario) => {

    const [rows] = await pool.execute(`
        SELECT
            id_usuario,
            password_hash,
            estado
        FROM usuarios
        WHERE id_usuario = ?
        LIMIT 1
    `, [idUsuario]);

    return rows[0] || null;

};

// Actualizar contraseña y revocar sesiones
export const updatePasswordAndRevokeSessions = async (
    idUsuario,
    passwordHashActual,
    passwordHashNuevo,
    jti
) => {

    const connection = await pool.getConnection();

    const crearError = (message, statusCode) =>
        Object.assign(new Error(message), { statusCode });

    try {

        await connection.beginTransaction();

        // Bloquear registro del usuario
        const [usuarios] = await connection.execute(`
            SELECT
                id_usuario,
                password_hash,
                estado
            FROM usuarios
            WHERE id_usuario = ?
            FOR UPDATE
        `, [idUsuario]);

        const usuario = usuarios[0];

        if (!usuario || usuario.estado !== 'activo') {

            throw crearError(
                'Usuario no autorizado',
                401
            );

        }

        // Comprobar cambios concurrentes de contraseña
        if (usuario.password_hash !== passwordHashActual) {

            throw crearError(
                'Las credenciales han cambiado. Inicia sesión nuevamente',
                409
            );

        }

        // Verificar que la sesión siga activa
        const [sesiones] = await connection.execute(`
            SELECT id_sesion
            FROM sesiones_usuario
            WHERE id_usuario = ?
              AND jti = ?
              AND fecha_revocacion IS NULL
              AND fecha_expiracion > UTC_TIMESTAMP()
            FOR UPDATE
        `, [
            idUsuario,
            jti
        ]);

        if (!sesiones.length) {

            throw crearError(
                'La sesión ya no está activa',
                401
            );

        }

        // Actualizar contraseña
        await connection.execute(`
            UPDATE usuarios
            SET
                password_hash = ?,
                fecha_actualizacion = NOW()
            WHERE id_usuario = ?
        `, [
            passwordHashNuevo,
            idUsuario
        ]);

        // Revocar todas las sesiones activas
        const [resultado] = await connection.execute(`
            UPDATE sesiones_usuario
            SET
                fecha_revocacion = UTC_TIMESTAMP(),
                motivo_revocacion = 'cambio_password'
            WHERE id_usuario = ?
              AND fecha_revocacion IS NULL
              AND fecha_expiracion > UTC_TIMESTAMP()
        `, [idUsuario]);

        await connection.commit();

        return {
            sesiones_revocadas: resultado.affectedRows
        };

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

};