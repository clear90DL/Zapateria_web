import pool from '../config/database.js';


// Listar categorías con búsqueda, filtros y paginación
export const findAllCategories = async ({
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
            id_categoria,
            nombre,
            descripcion,
            estado,
            fecha_creacion
        FROM categorias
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
        FROM categorias
        ${where}
    `, parametros);

    const total = Number(count[0].total);

    return {
        categorias: rows,

        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};


// Buscar categoría por identificador
export const findCategoryById = async (idCategoria) => {

    const [rows] = await pool.execute(`
        SELECT
            id_categoria,
            nombre,
            descripcion,
            estado,
            fecha_creacion
        FROM categorias
        WHERE id_categoria = ?
        LIMIT 1
    `, [idCategoria]);

    return rows[0] || null;

};


// Buscar categoría por nombre
export const findCategoryByName = async (nombre) => {

    const [rows] = await pool.execute(`
        SELECT
            id_categoria,
            nombre,
            estado
        FROM categorias
        WHERE nombre = ?
        LIMIT 1
    `, [nombre]);

    return rows[0] || null;

};


// Buscar nombre excluyendo la categoría actual
export const findCategoryNameExceptId = async (
    nombre,
    idCategoria
) => {

    const [rows] = await pool.execute(`
        SELECT id_categoria
        FROM categorias
        WHERE nombre = ?
          AND id_categoria <> ?
        LIMIT 1
    `, [
        nombre,
        idCategoria
    ]);

    return rows[0] || null;

};


// Registrar categoría
export const createCategory = async (categoria) => {

    const [resultado] = await pool.execute(`
        INSERT INTO categorias (
            nombre,
            descripcion,
            estado
        )
        VALUES (?, ?, 1)
    `, [
        categoria.nombre,
        categoria.descripcion ?? null
    ]);

    return resultado.insertId;

};


// Actualizar categoría
export const updateCategory = async (
    idCategoria,
    categoria
) => {

    const [resultado] = await pool.execute(`
        UPDATE categorias
        SET
            nombre = ?,
            descripcion = ?
        WHERE id_categoria = ?
    `, [
        categoria.nombre,
        categoria.descripcion ?? null,
        idCategoria
    ]);

    return resultado.affectedRows;

};


// Cambiar estado de categoría
export const updateCategoryStatus = async (
    idCategoria,
    estado
) => {

    const [resultado] = await pool.execute(`
        UPDATE categorias
        SET estado = ?
        WHERE id_categoria = ?
    `, [
        estado,
        idCategoria
    ]);

    return resultado.affectedRows;

};