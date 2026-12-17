import pool from '../config/database.js';

// Listar almacenes con filtros y paginación
export const findAllAlmacenes = async ({
    buscar = '',
    estado,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(`
            (nombre LIKE ? OR ubicacion LIKE ?)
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
            id_almacen,
            nombre,
            ubicacion,
            estado
        FROM almacenes
        ${where}
        ORDER BY nombre ASC
        LIMIT ? OFFSET ?
    `, [...parametros, limite, offset]);

    const [conteo] = await pool.execute(`
        SELECT COUNT(*) AS total
        FROM almacenes
        ${where}
    `, parametros);

    const total = Number(conteo[0].total);

    return {
        almacenes: rows,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};


// Buscar almacén por ID
export const findAlmacenById = async (id) => {

    const [rows] = await pool.execute(`
        SELECT
            id_almacen,
            nombre,
            ubicacion,
            estado
        FROM almacenes
        WHERE id_almacen = ?
        LIMIT 1
    `, [id]);

    return rows[0] || null;

};


// Buscar almacén por nombre
export const findAlmacenByNombre = async (
    nombre,
    excluirId = null
) => {

    let sql = `
        SELECT id_almacen, nombre, ubicacion, estado
        FROM almacenes
        WHERE nombre = ?
    `;

    const parametros = [nombre];

    if (excluirId !== null) {

        sql += ' AND id_almacen <> ?';
        parametros.push(excluirId);

    }

    sql += ' LIMIT 1';

    const [rows] = await pool.execute(
        sql,
        parametros
    );

    return rows[0] || null;

};


// Registrar almacén
export const createAlmacen = async ({
    nombre,
    ubicacion
}) => {

    const [resultado] = await pool.execute(`
        INSERT INTO almacenes (
            nombre,
            ubicacion,
            estado
        )
        VALUES (?, ?, 1)
    `, [
        nombre,
        ubicacion || null
    ]);

    return resultado.insertId;

};


// Actualizar almacén
export const updateAlmacen = async (
    id,
    { nombre, ubicacion }
) => {

    const [resultado] = await pool.execute(`
        UPDATE almacenes
        SET
            nombre = ?,
            ubicacion = ?
        WHERE id_almacen = ?
    `, [
        nombre,
        ubicacion || null,
        id
    ]);

    return resultado.affectedRows;

};


// Cambiar estado mediante una transacción
export const updateAlmacenEstado = async (
    id,
    estado
) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        // Bloquear almacenes en un orden consistente
        const [almacenes] = await connection.execute(`
            SELECT
                id_almacen,
                nombre,
                estado
            FROM almacenes
            ORDER BY id_almacen
            FOR UPDATE
        `);

        const almacen = almacenes.find(
            item => Number(item.id_almacen) === Number(id)
        );

        if (!almacen) {

            const error = new Error(
                'Almacén no encontrado'
            );

            error.statusCode = 404;
            throw error;

        }

        // Evitar operaciones innecesarias
        if (Number(almacen.estado) === Number(estado)) {

            await connection.commit();
            return;

        }

        if (Number(estado) === 0) {

            const totalActivos = almacenes.filter(
                item => Number(item.estado) === 1
            ).length;

            // Mantener al menos un almacén activo
            if (totalActivos <= 1) {

                const error = new Error(
                    'Debe existir al menos un almacén activo'
                );

                error.statusCode = 409;
                throw error;

            }

            // Bloquear los registros de inventario
            const [inventario] = await connection.execute(`
                SELECT
                    id_inventario,
                    stock_actual,
                    stock_reservado
                FROM inventario
                WHERE id_almacen = ?
                FOR UPDATE
            `, [id]);

            const tieneExistencias = inventario.some(
                item =>
                    Number(item.stock_actual) !== 0 ||
                    Number(item.stock_reservado) !== 0
            );

            if (tieneExistencias) {

                const error = new Error(
                    'No se puede desactivar un almacén con existencias o reservas'
                );

                error.statusCode = 409;
                throw error;

            }

        }

        await connection.execute(`
            UPDATE almacenes
            SET estado = ?
            WHERE id_almacen = ?
        `, [estado, id]);

        await connection.commit();

    } catch (error) {

        await connection.rollback();

        throw error;

    } finally {

        connection.release();

    }

};