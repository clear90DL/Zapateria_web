import pool from '../config/database.js';

// Obtener todos los roles
export const findAllRoles = async () => {
    const [rows] = await pool.execute(`
        SELECT
            r.id_rol,
            r.nombre,
            r.descripcion,
            r.estado,
            r.fecha_creacion,
            COUNT(rp.id_permiso) AS total_permisos
        FROM roles r
        LEFT JOIN rol_permisos rp
            ON r.id_rol = rp.id_rol
        GROUP BY
            r.id_rol,
            r.nombre,
            r.descripcion,
            r.estado,
            r.fecha_creacion
        ORDER BY r.id_rol ASC
    `);

    return rows;
};

// Buscar un rol por ID
export const findRoleById = async (idRol) => {
    const [rows] = await pool.execute(`
        SELECT
            id_rol,
            nombre,
            descripcion,
            estado,
            fecha_creacion
        FROM roles
        WHERE id_rol = ?
        LIMIT 1
    `, [idRol]);

    return rows[0] || null;
};

// Buscar un rol por nombre
export const findRoleByName = async (nombre) => {
    const [rows] = await pool.execute(`
        SELECT
            id_rol,
            nombre,
            descripcion,
            estado
        FROM roles
        WHERE nombre = ?
        LIMIT 1
    `, [nombre]);

    return rows[0] || null;
};

// Obtener todos los permisos disponibles
export const findAllPermissions = async () => {
    const [rows] = await pool.execute(`
        SELECT
            id_permiso,
            nombre,
            descripcion,
            modulo
        FROM permisos
        ORDER BY modulo ASC, nombre ASC
    `);

    return rows;
};

// Obtener los permisos de un rol
export const findRolePermissions = async (idRol) => {
    const [rows] = await pool.execute(`
        SELECT
            p.id_permiso,
            p.nombre,
            p.descripcion,
            p.modulo
        FROM permisos p
        INNER JOIN rol_permisos rp
            ON p.id_permiso = rp.id_permiso
        WHERE rp.id_rol = ?
        ORDER BY p.modulo ASC, p.nombre ASC
    `, [idRol]);

    return rows;
};