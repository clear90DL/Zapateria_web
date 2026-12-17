import pool from '../config/database.js';

// ======================================================
// LISTAR PROVEEDORES
// ======================================================

export const findAllProviders = async ({
    buscar = '',
    estado_registro,
    ciudad,
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        const termino = `%${buscar}%`;

        condiciones.push(`
            (
                nombre LIKE ?
                OR contacto LIKE ?
                OR telefono LIKE ?
                OR correo LIKE ?
                OR ciudad LIKE ?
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

    if (estado_registro) {

        condiciones.push('estado_registro = ?');
        parametros.push(estado_registro);

    }

    if (ciudad) {

        condiciones.push('ciudad LIKE ?');
        parametros.push(`%${ciudad}%`);

    }

    if (estado) {

        condiciones.push('estado LIKE ?');
        parametros.push(`%${estado}%`);

    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [proveedores] = await pool.execute(`
        SELECT
            id_proveedor,
            nombre,
            contacto,
            telefono,
            correo,
            direccion,
            ciudad,
            estado,
            estado_registro,
            fecha_registro
        FROM proveedores
        ${where}
        ORDER BY nombre ASC, id_proveedor ASC
        LIMIT ? OFFSET ?
    `, [
        ...parametros,
        limite,
        offset
    ]);

    const [conteo] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM proveedores
        ${where}
    `, parametros);

    const total = Number(conteo[0].total);

    return {
        proveedores,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};

// ======================================================
// BUSCAR PROVEEDOR POR ID
// ======================================================

export const findProviderById = async (idProveedor) => {

    const [rows] = await pool.execute(`
        SELECT
            id_proveedor,
            nombre,
            contacto,
            telefono,
            correo,
            direccion,
            ciudad,
            estado,
            estado_registro,
            fecha_registro
        FROM proveedores
        WHERE id_proveedor = ?
        LIMIT 1
    `, [idProveedor]);

    return rows[0] || null;

};

// ======================================================
// REGISTRAR PROVEEDOR
// ======================================================

export const createProvider = async (proveedor) => {

    const [resultado] = await pool.execute(`
        INSERT INTO proveedores (
            nombre,
            contacto,
            telefono,
            correo,
            direccion,
            ciudad,
            estado,
            estado_registro
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'activo')
    `, [
        proveedor.nombre,
        proveedor.contacto,
        proveedor.telefono,
        proveedor.correo,
        proveedor.direccion,
        proveedor.ciudad,
        proveedor.estado
    ]);

    return resultado.insertId;

};

// ======================================================
// ACTUALIZAR PROVEEDOR
// ======================================================

export const updateProvider = async (
    idProveedor,
    proveedor
) => {

    await pool.execute(`
        UPDATE proveedores
        SET
            nombre = ?,
            contacto = ?,
            telefono = ?,
            correo = ?,
            direccion = ?,
            ciudad = ?,
            estado = ?
        WHERE id_proveedor = ?
    `, [
        proveedor.nombre,
        proveedor.contacto,
        proveedor.telefono,
        proveedor.correo,
        proveedor.direccion,
        proveedor.ciudad,
        proveedor.estado,
        idProveedor
    ]);

};

// ======================================================
// CAMBIAR ESTADO DEL PROVEEDOR
// ======================================================

export const updateProviderStatus = async (
    idProveedor,
    estadoRegistro
) => {

    await pool.execute(`
        UPDATE proveedores
        SET estado_registro = ?
        WHERE id_proveedor = ?
    `, [
        estadoRegistro,
        idProveedor
    ]);

};

// ======================================================
// RESUMEN DE PROVEEDORES
// ======================================================

export const findProvidersSummary = async () => {

    const [rows] = await pool.execute(`
        SELECT
            COUNT(*) AS total_proveedores,

            COALESCE(
                SUM(estado_registro = 'activo'),
                0
            ) AS activos,

            COALESCE(
                SUM(estado_registro = 'inactivo'),
                0
            ) AS inactivos

        FROM proveedores
    `);

    return {
        total_proveedores: Number(rows[0].total_proveedores),
        activos: Number(rows[0].activos),
        inactivos: Number(rows[0].inactivos)
    };

};
