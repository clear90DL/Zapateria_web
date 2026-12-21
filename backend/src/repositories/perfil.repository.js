import pool from '../config/database.js';

// Obtener información del perfil
export const findByUserId = async (idUsuario) => {

    const [rows] = await pool.execute(`
        SELECT
            u.id_usuario,
            u.id_rol,
            u.nombre,
            u.apellido,
            u.correo,
            u.telefono,
            u.estado,
            u.fecha_creacion,
            r.nombre AS rol,
            c.id_cliente,
            c.estado AS estado_cliente
        FROM usuarios u
        INNER JOIN roles r
            ON u.id_rol = r.id_rol
        LEFT JOIN clientes c
            ON u.id_usuario = c.id_usuario
        WHERE u.id_usuario = ?
            AND u.estado = 'activo'
            AND r.estado = 1
        LIMIT 1
    `, [idUsuario]);

    return rows[0] || null;
};