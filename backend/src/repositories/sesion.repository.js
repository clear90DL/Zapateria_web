import pool from '../config/database.js';


// Registrar una nueva sesión
export const createSession = async (sesion) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        // Verificar que la cuenta no haya cambiado
        // durante el proceso de autenticación
        const [usuarios] = await connection.execute(`
            SELECT
                id_usuario,
                id_rol,
                password_hash,
                estado
            FROM usuarios
            WHERE id_usuario = ?
            FOR UPDATE
        `, [sesion.id_usuario]);

        const usuario = usuarios[0];

        if (
            !usuario ||
            usuario.estado !== 'activo' ||
            Number(usuario.id_rol) !== Number(sesion.id_rol) ||
            usuario.password_hash !== sesion.password_hash
        ) {

            const error = new Error(
                'La cuenta ha cambiado. Inicia sesión nuevamente'
            );

            error.statusCode = 401;

            throw error;

        }

        const [resultado] = await connection.execute(`
            INSERT INTO sesiones_usuario (
                id_usuario,
                jti,
                direccion_ip,
                user_agent,
                fecha_creacion,
                fecha_expiracion,
                fecha_ultimo_acceso
            )
            VALUES (
                ?, ?, ?, ?,
                UTC_TIMESTAMP(),
                ?,
                UTC_TIMESTAMP()
            )
        `, [
            sesion.id_usuario,
            sesion.jti,
            sesion.direccion_ip || null,
            sesion.user_agent || null,
            sesion.fecha_expiracion
        ]);

        // Actualizar último inicio de sesión
        await connection.execute(`
            UPDATE usuarios
            SET ultimo_acceso = NOW()
            WHERE id_usuario = ?
        `, [sesion.id_usuario]);

        await connection.commit();

        return resultado.insertId;

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

};


// Buscar una sesión activa mediante JTI
export const findActiveSession = async (
    jti,
    idUsuario
) => {

    const [rows] = await pool.execute(`
        SELECT
            CAST(id_sesion AS CHAR) AS id_sesion,
            id_usuario,
            jti,
            fecha_creacion,
            fecha_expiracion,
            fecha_ultimo_acceso
        FROM sesiones_usuario
        WHERE jti = ?
          AND id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
        LIMIT 1
    `, [
        jti,
        idUsuario
    ]);

    return rows[0] || null;

};


// Actualizar última actividad de una sesión
export const updateSessionActivity = async (
    jti,
    idUsuario
) => {

    await pool.execute(`
        UPDATE sesiones_usuario
        SET fecha_ultimo_acceso = UTC_TIMESTAMP()
        WHERE jti = ?
          AND id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
          AND fecha_ultimo_acceso <=
              UTC_TIMESTAMP() - INTERVAL 1 MINUTE
    `, [
        jti,
        idUsuario
    ]);

};

// Consultar sesiones activas de un usuario
export const findSessionsByUser = async (idUsuario) => {

    const [rows] = await pool.execute(`
        SELECT
            CAST(id_sesion AS CHAR) AS id_sesion,
            direccion_ip,
            user_agent,

            DATE_FORMAT(
                fecha_creacion,
                '%Y-%m-%dT%H:%i:%s.000Z'
            ) AS fecha_creacion,

            DATE_FORMAT(
                fecha_expiracion,
                '%Y-%m-%dT%H:%i:%s.000Z'
            ) AS fecha_expiracion,

            DATE_FORMAT(
                fecha_ultimo_acceso,
                '%Y-%m-%dT%H:%i:%s.000Z'
            ) AS fecha_ultimo_acceso

        FROM sesiones_usuario
        WHERE id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
        ORDER BY
            sesiones_usuario.fecha_creacion DESC,
            sesiones_usuario.id_sesion DESC
    `, [idUsuario]);

    return rows;

};


// Revocar sesión actual mediante JTI
export const revokeSession = async (
    jti,
    idUsuario,
    motivo = 'cierre_sesion'
) => {

    const [resultado] = await pool.execute(`
        UPDATE sesiones_usuario
        SET
            fecha_revocacion = UTC_TIMESTAMP(),
            motivo_revocacion = ?
        WHERE jti = ?
          AND id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
    `, [
        motivo,
        jti,
        idUsuario
    ]);

    return resultado.affectedRows;

};


// Revocar todas las sesiones de un usuario
export const revokeAllSessions = async (
    idUsuario,
    motivo = 'cierre_todas_sesiones'
) => {

    const [resultado] = await pool.execute(`
        UPDATE sesiones_usuario
        SET
            fecha_revocacion = UTC_TIMESTAMP(),
            motivo_revocacion = ?
        WHERE id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
    `, [
        motivo,
        idUsuario
    ]);

    return resultado.affectedRows;

};


// Revocar una sesión específica del usuario
export const revokeSessionById = async (
    idSesion,
    idUsuario
) => {

    const [resultado] = await pool.execute(`
        UPDATE sesiones_usuario
        SET
            fecha_revocacion = UTC_TIMESTAMP(),
            motivo_revocacion = 'revocacion_manual'
        WHERE id_sesion = ?
          AND id_usuario = ?
          AND fecha_revocacion IS NULL
          AND fecha_expiracion > UTC_TIMESTAMP()
    `, [
        idSesion,
        idUsuario
    ]);

    return resultado.affectedRows;

};