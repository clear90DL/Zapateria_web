
import pool from '../config/database.js';

// Listar colores con filtros y paginación
export const findAllColors = async ({
    buscar = '',
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(
            '(nombre LIKE ? OR codigo_hex LIKE ?)'
        );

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

    const [colores] = await pool.execute(
        `
        SELECT
            id_color,
            nombre,
            codigo_hex,
            estado
        FROM colores
        ${where}
        ORDER BY nombre ASC
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [resultado] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM colores
        ${where}
        `,
        parametros
    );

    const total = Number(resultado[0].total);

    return {
        colores,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};

// Buscar color por ID
export const findColorById = async (idColor) => {

    const [rows] = await pool.execute(
        `
        SELECT
            id_color,
            nombre,
            codigo_hex,
            estado
        FROM colores
        WHERE id_color = ?
        LIMIT 1
        `,
        [idColor]
    );

    return rows[0] || null;

};

// Buscar color por nombre
export const findColorByName = async (nombre) => {

    const [rows] = await pool.execute(
        `
        SELECT id_color, nombre, codigo_hex, estado
        FROM colores
        WHERE nombre = ?
        LIMIT 1
        `,
        [nombre]
    );

    return rows[0] || null;

};

// Buscar nombre excluyendo el color actual
export const findColorNameExceptId = async (
    nombre,
    idColor
) => {

    const [rows] = await pool.execute(
        `
        SELECT id_color
        FROM colores
        WHERE nombre = ?
          AND id_color <> ?
        LIMIT 1
        `,
        [nombre, idColor]
    );

    return rows[0] || null;

};

// Registrar color
export const createColor = async (color) => {

    const [resultado] = await pool.execute(
        `
        INSERT INTO colores (
            nombre,
            codigo_hex,
            estado
        )
        VALUES (?, ?, 1)
        `,
        [
            color.nombre,
            color.codigo_hex ?? null
        ]
    );

    return resultado.insertId;

};

// Actualizar color
export const updateColor = async (idColor, color) => {

    const [resultado] = await pool.execute(
        `
        UPDATE colores
        SET nombre = ?,
            codigo_hex = ?
        WHERE id_color = ?
        `,
        [
            color.nombre,
            color.codigo_hex ?? null,
            idColor
        ]
    );

    return resultado.affectedRows;

};

// Cambiar estado
export const updateColorStatus = async (
    idColor,
    estado
) => {

    const [resultado] = await pool.execute(
        `
        UPDATE colores
        SET estado = ?
        WHERE id_color = ?
        `,
        [estado, idColor]
    );

    return resultado.affectedRows;

};
