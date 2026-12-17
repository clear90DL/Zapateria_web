import pool from '../config/database.js';

const SELECT_VARIANTE = `
    SELECT
        v.id_variante,
        v.id_producto,
        p.nombre AS producto,
        p.modelo,
        p.estado AS estado_producto,
        v.id_talla,
        t.valor AS talla,
        t.sistema AS sistema_talla,
        v.id_color,
        c.nombre AS color,
        c.codigo_hex,
        v.sku,
        v.codigo_barras,
        v.precio_venta,
        v.costo,
        v.estado
    FROM producto_variantes v
    INNER JOIN productos p
        ON v.id_producto = p.id_producto
    INNER JOIN tallas t
        ON v.id_talla = t.id_talla
    INNER JOIN colores c
        ON v.id_color = c.id_color
`;

const FILTRO_PUBLICO = `
    v.estado = 'activo'
    AND p.estado = 'activo'
    AND t.estado = 1
    AND c.estado = 1
`;

// Listar variantes con filtros y paginación
export const findAllVariants = async ({
    buscar = '',
    id_producto,
    id_talla,
    id_color,
    estado,
    pagina = 1,
    limite = 10,
    soloActivas = false
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (soloActivas) {
        condiciones.push(FILTRO_PUBLICO);
    } else if (estado) {
        condiciones.push('v.estado = ?');
        parametros.push(estado);
    }

    if (buscar) {

        const termino = `%${buscar}%`;

        condiciones.push(`
            (
                v.sku LIKE ?
                OR v.codigo_barras LIKE ?
                OR p.nombre LIKE ?
                OR c.nombre LIKE ?
                OR t.valor LIKE ?
            )
        `);

        parametros.push(
            termino,
            termino,
            termino,
            termino,
            termino
        );
    }

    if (id_producto !== undefined) {
        condiciones.push('v.id_producto = ?');
        parametros.push(id_producto);
    }

    if (id_talla !== undefined) {
        condiciones.push('v.id_talla = ?');
        parametros.push(id_talla);
    }

    if (id_color !== undefined) {
        condiciones.push('v.id_color = ?');
        parametros.push(id_color);
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [variantes] = await pool.execute(
        `
        ${SELECT_VARIANTE}
        ${where}
        ORDER BY v.id_variante DESC
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [conteo] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM producto_variantes v
        INNER JOIN productos p
            ON v.id_producto = p.id_producto
        INNER JOIN tallas t
            ON v.id_talla = t.id_talla
        INNER JOIN colores c
            ON v.id_color = c.id_color
        ${where}
        `,
        parametros
    );

    const total = Number(conteo[0].total);

    return {
        variantes,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };
};

// Consultar una variante por identificador
export const findVariantById = async (
    idVariante,
    soloActivas = false,
    db = pool
) => {

    const [rows] = await db.execute(
        `
        ${SELECT_VARIANTE}
        WHERE v.id_variante = ?
        ${soloActivas ? `AND ${FILTRO_PUBLICO}` : ''}
        LIMIT 1
        `,
        [idVariante]
    );

    return rows[0] || null;
};

// Buscar por SKU
export const findVariantBySku = async (
    sku,
    soloActivas = false
) => {

    const [rows] = await pool.execute(
        `
        ${SELECT_VARIANTE}
        WHERE v.sku = ?
        ${soloActivas ? `AND ${FILTRO_PUBLICO}` : ''}
        LIMIT 1
        `,
        [sku]
    );

    return rows[0] || null;
};

// Buscar por código de barras
export const findVariantByBarcode = async (
    codigo,
    soloActivas = false
) => {

    const [rows] = await pool.execute(
        `
        ${SELECT_VARIANTE}
        WHERE v.codigo_barras = ?
        ${soloActivas ? `AND ${FILTRO_PUBLICO}` : ''}
        LIMIT 1
        `,
        [codigo]
    );

    return rows[0] || null;
};

// Consultar y bloquear producto
export const findProductForUpdate = async (db, id) => {

    const [rows] = await db.execute(
        `
        SELECT id_producto, estado
        FROM productos
        WHERE id_producto = ?
        FOR UPDATE
        `,
        [id]
    );

    return rows[0] || null;
};

// Consultar y bloquear talla
export const findSizeForUpdate = async (db, id) => {

    const [rows] = await db.execute(
        `
        SELECT id_talla, valor, sistema, estado
        FROM tallas
        WHERE id_talla = ?
        FOR UPDATE
        `,
        [id]
    );

    return rows[0] || null;
};

// Consultar y bloquear color
export const findColorForUpdate = async (db, id) => {

    const [rows] = await db.execute(
        `
        SELECT id_color, nombre, estado
        FROM colores
        WHERE id_color = ?
        FOR UPDATE
        `,
        [id]
    );

    return rows[0] || null;
};

// Bloquear variante durante una actualización
export const lockVariant = async (db, id) => {

    const [rows] = await db.execute(
        `
        SELECT *
        FROM producto_variantes
        WHERE id_variante = ?
        FOR UPDATE
        `,
        [id]
    );

    return rows[0] || null;
};

// Registrar variante
export const createVariant = async (db, datos) => {

    const [result] = await db.execute(
        `
        INSERT INTO producto_variantes (
            id_producto,
            id_talla,
            id_color,
            sku,
            codigo_barras,
            precio_venta,
            costo,
            estado
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'activo')
        `,
        [
            datos.id_producto,
            datos.id_talla,
            datos.id_color,
            datos.sku,
            datos.codigo_barras,
            datos.precio_venta,
            datos.costo
        ]
    );

    return result.insertId;
};

// Actualizar información comercial
export const updateVariant = async (db, id, datos) => {

    await db.execute(
        `
        UPDATE producto_variantes
        SET
            sku = ?,
            codigo_barras = ?,
            precio_venta = ?,
            costo = ?
        WHERE id_variante = ?
        `,
        [
            datos.sku,
            datos.codigo_barras,
            datos.precio_venta,
            datos.costo,
            id
        ]
    );
};

// Actualizar estado
export const updateVariantStatus = async (
    db,
    id,
    estado
) => {

    await db.execute(
        `
        UPDATE producto_variantes
        SET estado = ?
        WHERE id_variante = ?
        `,
        [estado, id]
    );
};