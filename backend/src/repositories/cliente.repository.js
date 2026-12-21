import pool from '../config/database.js';

const CAMPOS = `
    id_cliente,
    id_usuario,
    nombre,
    apellido,
    correo,
    telefono,
    estado,
    fecha_registro,
    CASE
        WHEN id_usuario IS NULL THEN 'presencial'
        ELSE 'web'
    END AS tipo_cliente
`;

// Listar clientes con filtros y paginación
export const findAll = async ({
    pagina = 1,
    limite = 10,
    buscar,
    estado,
    tipo
}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        const texto = buscar.replace(/[!%_]/g, '!$&');
        const patron = `%${texto}%`;

        condiciones.push(`
            (
                CONCAT_WS(' ', nombre, apellido) LIKE ? ESCAPE '!'
                OR correo LIKE ? ESCAPE '!'
                OR telefono LIKE ? ESCAPE '!'
            )
        `);

        parametros.push(patron, patron, patron);
    }

    if (estado) {
        condiciones.push('estado = ?');
        parametros.push(estado);
    }

    if (tipo === 'presencial') {
        condiciones.push('id_usuario IS NULL');
    }

    if (tipo === 'web') {
        condiciones.push('id_usuario IS NOT NULL');
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [rows] = await pool.query(`
        SELECT ${CAMPOS}
        FROM clientes
        ${where}
        ORDER BY id_cliente DESC
        LIMIT ? OFFSET ?
    `, [...parametros, limite, offset]);

    const [conteo] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM clientes
        ${where}
    `, parametros);

    const total = Number(conteo[0].total);

    return {
        data: rows,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };
};

// Buscar cliente por ID
export const findById = async (
    idCliente,
    conexion = pool,
    bloquear = false
) => {

    const [rows] = await conexion.execute(`
        SELECT ${CAMPOS}
        FROM clientes
        WHERE id_cliente = ?
        ${bloquear ? 'FOR UPDATE' : ''}
    `, [idCliente]);

    return rows[0] || null;
};

// Buscar cliente vinculado a un usuario
export const findByUserId = async (idUsuario) => {

    const [rows] = await pool.execute(`
        SELECT ${CAMPOS}
        FROM clientes
        WHERE id_usuario = ?
    `, [idUsuario]);

    return rows[0] || null;
};

// Registrar cliente presencial
export const create = async (cliente) => {

    const [result] = await pool.execute(`
        INSERT INTO clientes (
            nombre,
            apellido,
            correo,
            telefono,
            estado
        )
        VALUES (?, ?, ?, ?, 'activo')
    `, [
        cliente.nombre,
        cliente.apellido,
        cliente.correo,
        cliente.telefono
    ]);

    return result.insertId;
};

// Actualizar cliente
export const update = async (
    idCliente,
    cliente,
    conexion = pool
) => {

    await conexion.execute(`
        UPDATE clientes
        SET
            nombre = ?,
            apellido = ?,
            correo = ?,
            telefono = ?
        WHERE id_cliente = ?
    `, [
        cliente.nombre,
        cliente.apellido,
        cliente.correo,
        cliente.telefono,
        idCliente
    ]);
};

// Buscar y bloquear usuario vinculado
export const lockLinkedUser = async (
    idUsuario,
    conexion
) => {

    const [rows] = await conexion.execute(`
        SELECT
            id_usuario,
            nombre,
            apellido,
            correo,
            telefono
        FROM usuarios
        WHERE id_usuario = ?
        FOR UPDATE
    `, [idUsuario]);

    return rows[0] || null;
};

// Sincronizar datos personales del usuario
export const updateLinkedUser = async (
    idUsuario,
    cliente,
    conexion
) => {

    await conexion.execute(`
        UPDATE usuarios
        SET
            nombre = ?,
            apellido = ?,
            telefono = ?
        WHERE id_usuario = ?
    `, [
        cliente.nombre,
        cliente.apellido,
        cliente.telefono,
        idUsuario
    ]);
};

// Cambiar estado del cliente
export const updateStatus = async (
    idCliente,
    estado,
    conexion = pool
) => {

    await conexion.execute(`
        UPDATE clientes
        SET estado = ?
        WHERE id_cliente = ?
    `, [estado, idCliente]);
};

// Obtener estadísticas
export const getSummary = async () => {

    const [rows] = await pool.execute(`
        SELECT
            COUNT(*) AS total_clientes,

            COUNT(
                CASE WHEN estado = 'activo' THEN 1 END
            ) AS activos,

            COUNT(
                CASE WHEN estado = 'inactivo' THEN 1 END
            ) AS inactivos,

            COUNT(
                CASE WHEN id_usuario IS NULL THEN 1 END
            ) AS presenciales,

            COUNT(
                CASE WHEN id_usuario IS NOT NULL THEN 1 END
            ) AS web

        FROM clientes
    `);

    return Object.fromEntries(
        Object.entries(rows[0]).map(
            ([campo, valor]) => [campo, Number(valor)]
        )
    );
};