import pool from '../config/database.js';


// Listar tallas con filtros y paginación
export const findAllSizes = async ({
    buscar = '',
    sistema,
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(`
            (
                valor LIKE ?
                OR descripcion LIKE ?
            )
        `);

        parametros.push(
            `%${buscar}%`,
            `%${buscar}%`
        );

    }

    if (sistema !== undefined) {

        condiciones.push('sistema = ?');
        parametros.push(sistema);

    }

    if (estado !== undefined) {

        condiciones.push('estado = ?');
        parametros.push(estado);

    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [rows] = await pool.execute(`
        SELECT
            id_talla,
            valor,
            sistema,
            descripcion,
            estado
        FROM tallas
        ${where}
        ORDER BY
            FIELD(sistema, 'MX', 'US', 'EU', 'OTRO'),
            CASE
                WHEN valor REGEXP '^[0-9]+([.][0-9]+)?$'
                THEN 0
                ELSE 1
            END,
            CASE
                WHEN valor REGEXP '^[0-9]+([.][0-9]+)?$'
                THEN CAST(valor AS DECIMAL(20,10))
                ELSE NULL
            END,
            valor ASC,
            id_talla ASC
        LIMIT ? OFFSET ?
    `, [
        ...parametros,
        limite,
        offset
    ]);

    const [count] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM tallas
        ${where}
    `, parametros);

    const total = Number(count[0].total);

    return {

        tallas: rows,

        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }

    };

};


// Buscar talla por identificador
export const findSizeById = async (idTalla) => {

    const [rows] = await pool.execute(`
        SELECT
            id_talla,
            valor,
            sistema,
            descripcion,
            estado
        FROM tallas
        WHERE id_talla = ?
        LIMIT 1
    `, [idTalla]);

    return rows[0] || null;

};


// Buscar talla por sistema y valor
export const findSizeByValue = async (
    sistema,
    valor
) => {

    const [rows] = await pool.execute(`
        SELECT
            id_talla,
            valor,
            sistema,
            descripcion,
            estado
        FROM tallas
        WHERE sistema = ?
          AND valor = ?
        LIMIT 1
    `, [
        sistema,
        valor
    ]);

    return rows[0] || null;

};


// Buscar duplicados excluyendo la talla actual
export const findSizeExceptId = async (
    sistema,
    valor,
    idTalla
) => {

    const [rows] = await pool.execute(`
        SELECT id_talla
        FROM tallas
        WHERE sistema = ?
          AND valor = ?
          AND id_talla <> ?
        LIMIT 1
    `, [
        sistema,
        valor,
        idTalla
    ]);

    return rows[0] || null;

};


// Registrar talla
export const createSize = async (talla) => {

    const [resultado] = await pool.execute(`
        INSERT INTO tallas (
            valor,
            sistema,
            descripcion,
            estado
        )
        VALUES (?, ?, ?, 1)
    `, [
        talla.valor,
        talla.sistema,
        talla.descripcion ?? null
    ]);

    return resultado.insertId;

};


// Actualizar talla
export const updateSize = async (
    idTalla,
    talla
) => {

    const [resultado] = await pool.execute(`
        UPDATE tallas
        SET
            valor = ?,
            sistema = ?,
            descripcion = ?
        WHERE id_talla = ?
    `, [
        talla.valor,
        talla.sistema,
        talla.descripcion ?? null,
        idTalla
    ]);

    return resultado.affectedRows;

};


// Activar o desactivar talla
export const updateSizeStatus = async (
    idTalla,
    estado
) => {

    const [resultado] = await pool.execute(`
        UPDATE tallas
        SET estado = ?
        WHERE id_talla = ?
    `, [
        estado,
        idTalla
    ]);

    return resultado.affectedRows;

};