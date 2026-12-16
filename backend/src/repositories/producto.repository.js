
import pool from '../config/database.js';

// Consulta base de productos
const SELECT_PRODUCTOS = `
    SELECT
        p.id_producto,
        p.id_categoria,
        c.nombre AS categoria,
        p.id_marca,
        m.nombre AS marca,
        p.nombre,
        p.modelo,
        p.descripcion,
        p.genero,
        p.precio_referencia,
        p.estado,
        p.fecha_creacion,
        p.fecha_actualizacion,

        (
            SELECT COUNT(*)
            FROM producto_variantes pv
            WHERE pv.id_producto = p.id_producto
        ) AS total_variantes,

        (
            SELECT pi.url_imagen
            FROM producto_imagenes pi
            WHERE pi.id_producto = p.id_producto
              AND pi.es_principal = 1
            LIMIT 1
        ) AS imagen_principal

    FROM productos p

    INNER JOIN categorias c
        ON p.id_categoria = c.id_categoria

    LEFT JOIN marcas m
        ON p.id_marca = m.id_marca
`;

// Listar productos con filtros
export const findAllProducts = async ({
    buscar = '',
    id_categoria,
    id_marca,
    genero,
    estado,
    precio_min,
    precio_max,
    pagina = 1,
    limite = 10,
    soloVisibles = false
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(`
            (
                p.nombre LIKE ?
                OR p.modelo LIKE ?
                OR p.descripcion LIKE ?
                OR c.nombre LIKE ?
                OR m.nombre LIKE ?
            )
        `);

        const texto = `%${buscar}%`;

        parametros.push(
            texto,
            texto,
            texto,
            texto,
            texto
        );

    }

    if (id_categoria !== undefined) {

        condiciones.push('p.id_categoria = ?');
        parametros.push(id_categoria);

    }

    if (id_marca !== undefined) {

        condiciones.push('p.id_marca = ?');
        parametros.push(id_marca);

    }

    if (genero !== undefined) {

        condiciones.push('p.genero = ?');
        parametros.push(genero);

    }

    if (estado !== undefined) {

        condiciones.push('p.estado = ?');
        parametros.push(estado);

    }

    if (precio_min !== undefined) {

        condiciones.push('p.precio_referencia >= ?');
        parametros.push(precio_min);

    }

    if (precio_max !== undefined) {

        condiciones.push('p.precio_referencia <= ?');
        parametros.push(precio_max);

    }

    if (soloVisibles) {

        condiciones.push("p.estado = 'activo'");
        condiciones.push('c.estado = 1');

        condiciones.push(`
            (p.id_marca IS NULL OR m.estado = 1)
        `);

    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [productos] = await pool.execute(
        `
        ${SELECT_PRODUCTOS}
        ${where}
        ORDER BY p.id_producto DESC
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [resultado] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM productos p

        INNER JOIN categorias c
            ON p.id_categoria = c.id_categoria

        LEFT JOIN marcas m
            ON p.id_marca = m.id_marca

        ${where}
        `,
        parametros
    );

    const total = Number(resultado[0].total);

    return {

        productos,

        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }

    };

};

// Consultar producto por ID
export const findProductById = async (
    idProducto,
    soloVisibles = false
) => {

    const visibilidad = soloVisibles
        ? `
            AND p.estado = 'activo'
            AND c.estado = 1
            AND (p.id_marca IS NULL OR m.estado = 1)
        `
        : '';

    const [rows] = await pool.execute(
        `
        ${SELECT_PRODUCTOS}
        WHERE p.id_producto = ?
        ${visibilidad}
        LIMIT 1
        `,
        [idProducto]
    );

    return rows[0] || null;

};

// Buscar categoría
export const findProductCategory = async (
    idCategoria
) => {

    const [rows] = await pool.execute(
        `
        SELECT
            id_categoria,
            nombre,
            estado
        FROM categorias
        WHERE id_categoria = ?
        LIMIT 1
        `,
        [idCategoria]
    );

    return rows[0] || null;

};

// Buscar marca
export const findProductBrand = async (
    idMarca
) => {

    const [rows] = await pool.execute(
        `
        SELECT
            id_marca,
            nombre,
            estado
        FROM marcas
        WHERE id_marca = ?
        LIMIT 1
        `,
        [idMarca]
    );

    return rows[0] || null;

};

// Registrar producto
export const createProduct = async (producto) => {

    const [resultado] = await pool.execute(
        `
        INSERT INTO productos (
            id_categoria,
            id_marca,
            nombre,
            modelo,
            descripcion,
            genero,
            precio_referencia,
            estado
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'activo')
        `,
        [
            producto.id_categoria,
            producto.id_marca,
            producto.nombre,
            producto.modelo,
            producto.descripcion,
            producto.genero,
            producto.precio_referencia
        ]
    );

    return resultado.insertId;

};

// Actualizar producto
export const updateProduct = async (
    idProducto,
    producto
) => {

    const [resultado] = await pool.execute(
        `
        UPDATE productos
        SET
            id_categoria = ?,
            id_marca = ?,
            nombre = ?,
            modelo = ?,
            descripcion = ?,
            genero = ?,
            precio_referencia = ?,
            fecha_actualizacion = CURRENT_TIMESTAMP
        WHERE id_producto = ?
        `,
        [
            producto.id_categoria,
            producto.id_marca,
            producto.nombre,
            producto.modelo,
            producto.descripcion,
            producto.genero,
            producto.precio_referencia,
            idProducto
        ]
    );

    return resultado.affectedRows;

};

// Cambiar estado del producto
export const updateProductStatus = async (
    idProducto,
    estado
) => {

    const [resultado] = await pool.execute(
        `
        UPDATE productos
        SET
            estado = ?,
            fecha_actualizacion = CURRENT_TIMESTAMP
        WHERE id_producto = ?
        `,
        [estado, idProducto]
    );

    return resultado.affectedRows;

};
