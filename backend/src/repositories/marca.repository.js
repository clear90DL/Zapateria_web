import pool from '../config/database.js';


// Listar marcas con búsqueda, filtros y paginación
export const findAllBrands = async ({
    buscar = '',
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(`
            (
                nombre LIKE ?
                OR descripcion LIKE ?
            )
        `);

        parametros.push(
            `%${buscar}%`,
            `%${buscar}%`
        );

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
            id_marca,
            nombre,
            descripcion,
            estado
        FROM marcas
        ${where}
        ORDER BY nombre ASC
        LIMIT ? OFFSET ?
    `, [
        ...parametros,
        limite,
        offset
    ]);

    const [count] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM marcas
        ${where}
    `, parametros);

    const total = Number(count[0].total);

    return {

        marcas: rows,

        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }

    };

};


// Buscar marca por identificador
export const findBrandById = async (idMarca) => {

    const [rows] = await pool.execute(`
        SELECT
            id_marca,
            nombre,
            descripcion,
            estado
        FROM marcas
        WHERE id_marca = ?
        LIMIT 1
    `, [idMarca]);

    return rows[0] || null;

};


// Buscar marca por nombre
export const findBrandByName = async (nombre) => {

    const [rows] = await pool.execute(`
        SELECT
            id_marca,
            nombre,
            descripcion,
            estado
        FROM marcas
        WHERE nombre = ?
        LIMIT 1
    `, [nombre]);

    return rows[0] || null;

};


// Buscar nombre excluyendo la marca actual
export const findBrandNameExceptId = async (
    nombre,
    idMarca
) => {

    const [rows] = await pool.execute(`
        SELECT id_marca
        FROM marcas
        WHERE nombre = ?
          AND id_marca <> ?
        LIMIT 1
    `, [
        nombre,
        idMarca
    ]);

    return rows[0] || null;

};


// Registrar marca
export const createBrand = async (marca) => {

    const [resultado] = await pool.execute(`
        INSERT INTO marcas (
            nombre,
            descripcion,
            estado
        )
        VALUES (?, ?, 1)
    `, [
        marca.nombre,
        marca.descripcion ?? null
    ]);

    return resultado.insertId;

};


// Actualizar marca
export const updateBrand = async (
    idMarca,
    marca
) => {

    const [resultado] = await pool.execute(`
        UPDATE marcas
        SET
            nombre = ?,
            descripcion = ?
        WHERE id_marca = ?
    `, [
        marca.nombre,
        marca.descripcion ?? null,
        idMarca
    ]);

    return resultado.affectedRows;

};


// Activar o desactivar marca
export const updateBrandStatus = async (
    idMarca,
    estado
) => {

    const [resultado] = await pool.execute(`
        UPDATE marcas
        SET estado = ?
        WHERE id_marca = ?
    `, [
        estado,
        idMarca
    ]);

    return resultado.affectedRows;

};