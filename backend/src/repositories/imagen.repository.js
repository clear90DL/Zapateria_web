import pool from '../config/database.js';

// Buscar producto
export const findProductById = async (
    idProducto,
    connection = pool,
    bloquear = false
) => {

    const [rows] = await connection.execute(`
        SELECT
            id_producto,
            nombre,
            estado
        FROM productos
        WHERE id_producto = ?
        ${bloquear ? 'FOR UPDATE' : ''}
    `, [idProducto]);

    return rows[0] || null;

};

// Listar imágenes de un producto
export const findImagesByProduct = async (
    idProducto,
    connection = pool
) => {

    const [rows] = await connection.execute(`
        SELECT
            id_imagen,
            id_producto,
            url_imagen,
            es_principal,
            fecha_creacion
        FROM producto_imagenes
        WHERE id_producto = ?
        ORDER BY es_principal DESC, id_imagen ASC
    `, [idProducto]);

    return rows;

};

// Buscar imagen por identificador
export const findImageById = async (
    idImagen,
    connection = pool
) => {

    const [rows] = await connection.execute(`
        SELECT
            id_imagen,
            id_producto,
            url_imagen,
            es_principal,
            fecha_creacion
        FROM producto_imagenes
        WHERE id_imagen = ?
    `, [idImagen]);

    return rows[0] || null;

};

// Registrar imagen
export const createImage = async (
    datos,
    connection = pool
) => {

    const [result] = await connection.execute(`
        INSERT INTO producto_imagenes (
            id_producto,
            url_imagen,
            es_principal
        )
        VALUES (?, ?, ?)
    `, [
        datos.id_producto,
        datos.url_imagen,
        datos.es_principal
    ]);

    return result.insertId;

};

// Quitar imagen principal
export const clearMainImage = async (
    idProducto,
    connection = pool
) => {

    await connection.execute(`
        UPDATE producto_imagenes
        SET es_principal = 0
        WHERE id_producto = ?
        AND es_principal = 1
    `, [idProducto]);

};

// Establecer imagen principal
export const setMainImage = async (
    idImagen,
    connection = pool
) => {

    await connection.execute(`
        UPDATE producto_imagenes
        SET es_principal = 1
        WHERE id_imagen = ?
    `, [idImagen]);

};

// Eliminar registro
export const deleteImage = async (
    idImagen,
    connection = pool
) => {

    const [result] = await connection.execute(`
        DELETE FROM producto_imagenes
        WHERE id_imagen = ?
    `, [idImagen]);

    return result.affectedRows;

};