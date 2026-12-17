import sharp from 'sharp';

import path from 'node:path';

import fs from 'node:fs/promises';

import { randomUUID } from 'node:crypto';

import { fileURLToPath } from 'node:url';

import pool from '../config/database.js';

import * as imagenRepository
    from '../repositories/imagen.repository.js';

const MAX_IMAGENES = 8;

const FORMATOS_PERMITIDOS = [
    'jpeg',
    'png',
    'webp'
];

const DIRECTORIO_IMAGENES = fileURLToPath(
    new URL('../../uploads/productos/', import.meta.url)
);

const crearError = (mensaje, statusCode = 400) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};

// Eliminar archivo físico de forma segura
const eliminarArchivo = async (ruta) => {

    try {

        await fs.unlink(ruta);

    } catch (error) {

        if (error.code !== 'ENOENT') {

            console.error(
                'No se pudo eliminar el archivo:',
                ruta,
                error.message
            );

        }

    }

};

// Procesar y validar imagen
const procesarImagen = async (archivo) => {

    try {

        const imagen = sharp(archivo.buffer, {
            failOn: 'warning',
            limitInputPixels: 25000000
        });

        const metadata = await imagen.metadata();

        if (
            !FORMATOS_PERMITIDOS.includes(metadata.format) ||
            (metadata.pages || 1) > 1
        ) {

            throw crearError(
                'Formato de imagen no permitido'
            );

        }

        return await imagen
            .rotate()
            .resize({
                width: 1200,
                height: 1200,
                fit: 'inside',
                withoutEnlargement: true
            })
            .webp({
                quality: 82
            })
            .toBuffer();

    } catch (error) {

        if (error.statusCode) {
            throw error;
        }

        throw crearError(
            'El archivo no es una imagen válida o supera los límites permitidos'
        );

    }

};

// Listar imágenes
export const getProductImages = async (
    idProducto,
    soloActivos = false
) => {

    const producto =
        await imagenRepository.findProductById(idProducto);

    if (
        !producto ||
        (soloActivos && producto.estado !== 'activo')
    ) {

        throw crearError(
            'Producto no encontrado',
            404
        );

    }

    return await imagenRepository.findImagesByProduct(
        idProducto
    );

};

// Cargar imágenes
export const uploadProductImages = async (
    idProducto,
    archivos
) => {

    if (
        !Array.isArray(archivos) ||
        archivos.length === 0 ||
        archivos.length > MAX_IMAGENES
    ) {

        throw crearError(
            'Debes cargar entre 1 y 8 imágenes'
        );

    }

    // Procesar antes de bloquear registros de MySQL
    const imagenesProcesadas = [];

    for (const archivo of archivos) {

        imagenesProcesadas.push(
            await procesarImagen(archivo)
        );

    }

    await fs.mkdir(DIRECTORIO_IMAGENES, {
        recursive: true
    });

    const connection = await pool.getConnection();

    const archivosCreados = [];

    let confirmado = false;

    try {

        await connection.beginTransaction();

        const producto =
            await imagenRepository.findProductById(
                idProducto,
                connection,
                true
            );

        if (!producto) {

            throw crearError(
                'Producto no encontrado',
                404
            );

        }

        if (producto.estado === 'descontinuado') {

            throw crearError(
                'No puedes agregar imágenes a un producto descontinuado',
                409
            );

        }

        const existentes =
            await imagenRepository.findImagesByProduct(
                idProducto,
                connection
            );

        if (
            existentes.length +
            imagenesProcesadas.length > MAX_IMAGENES
        ) {

            throw crearError(
                `El producto solo puede tener ${MAX_IMAGENES} imágenes`,
                409
            );

        }

        let tienePrincipal = existentes.some(
            imagen => Number(imagen.es_principal) === 1
        );

        for (const buffer of imagenesProcesadas) {

            const nombreArchivo =
                `${randomUUID()}.webp`;

            const rutaFisica = path.join(
                DIRECTORIO_IMAGENES,
                nombreArchivo
            );

            const urlImagen =
                `/uploads/productos/${nombreArchivo}`;

            await fs.writeFile(
                rutaFisica,
                buffer,
                { flag: 'wx' }
            );

            archivosCreados.push(rutaFisica);

            await imagenRepository.createImage({
                id_producto: idProducto,
                url_imagen: urlImagen,
                es_principal: tienePrincipal ? 0 : 1
            }, connection);

            tienePrincipal = true;

        }

        const imagenes =
            await imagenRepository.findImagesByProduct(
                idProducto,
                connection
            );

        await connection.commit();

        confirmado = true;

        return imagenes;

    } catch (error) {

        if (!confirmado) {

            await connection.rollback();

            for (const ruta of archivosCreados) {

                await eliminarArchivo(ruta);

            }

        }

        throw error;

    } finally {

        connection.release();

    }

};

// Cambiar imagen principal
export const changeMainImage = async (idImagen) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const referencia =
            await imagenRepository.findImageById(
                idImagen,
                connection
            );

        if (!referencia) {

            throw crearError(
                'Imagen no encontrada',
                404
            );

        }

        // Bloquear producto para evitar cambios simultáneos
        const producto =
            await imagenRepository.findProductById(
                referencia.id_producto,
                connection,
                true
            );

        if (!producto) {

            throw crearError(
                'Producto no encontrado',
                404
            );

        }

        // Lectura actual después de adquirir el bloqueo
        const [rows] = await connection.execute(`
            SELECT *
            FROM producto_imagenes
            WHERE id_imagen = ?
            FOR UPDATE
        `, [idImagen]);

        const imagen = rows[0];

        if (!imagen) {

            throw crearError(
                'Imagen no encontrada',
                404
            );

        }

        await imagenRepository.clearMainImage(
            imagen.id_producto,
            connection
        );

        await imagenRepository.setMainImage(
            idImagen,
            connection
        );

        const resultado = {
            id_imagen: imagen.id_imagen,
            id_producto: imagen.id_producto,
            url_imagen: imagen.url_imagen,
            es_principal: 1,
            fecha_creacion: imagen.fecha_creacion
        };

        await connection.commit();

        return resultado;

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

};

// Eliminar imagen
export const removeImage = async (idImagen) => {

    const connection = await pool.getConnection();

    let imagenEliminada;

    try {

        await connection.beginTransaction();

        const referencia =
            await imagenRepository.findImageById(
                idImagen,
                connection
            );

        if (!referencia) {

            throw crearError(
                'Imagen no encontrada',
                404
            );

        }

        const producto =
            await imagenRepository.findProductById(
                referencia.id_producto,
                connection,
                true
            );

        if (!producto) {

            throw crearError(
                'Producto no encontrado',
                404
            );

        }

        const [rows] = await connection.execute(`
            SELECT *
            FROM producto_imagenes
            WHERE id_imagen = ?
            FOR UPDATE
        `, [idImagen]);

        const imagen = rows[0];

        if (!imagen) {

            throw crearError(
                'Imagen no encontrada',
                404
            );

        }

        await imagenRepository.deleteImage(
            idImagen,
            connection
        );

        // Si era la principal, seleccionar otra
        if (Number(imagen.es_principal) === 1) {

            const [restantes] =
                await connection.execute(`
                    SELECT id_imagen
                    FROM producto_imagenes
                    WHERE id_producto = ?
                    ORDER BY id_imagen ASC
                    LIMIT 1
                    FOR UPDATE
                `, [imagen.id_producto]);

            if (restantes.length > 0) {

                await imagenRepository.setMainImage(
                    restantes[0].id_imagen,
                    connection
                );

            }

        }

        await connection.commit();

        imagenEliminada = imagen;

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

    // Eliminar archivo después de confirmar MySQL
    const nombreArchivo = path.basename(
        imagenEliminada.url_imagen
    );

    const formatoSeguro =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i;

    if (
        formatoSeguro.test(nombreArchivo) &&
        imagenEliminada.url_imagen ===
            `/uploads/productos/${nombreArchivo}`
    ) {

        await eliminarArchivo(
            path.join(
                DIRECTORIO_IMAGENES,
                nombreArchivo
            )
        );

    }

    return {
        id_imagen: imagenEliminada.id_imagen,
        id_producto: imagenEliminada.id_producto
    };

};