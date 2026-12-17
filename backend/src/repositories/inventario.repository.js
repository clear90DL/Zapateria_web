import pool from '../config/database.js';

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const consultaBase = `
    SELECT
        i.id_inventario,
        i.id_variante,
        i.id_almacen,
        p.id_producto,
        p.nombre AS producto,
        p.modelo,
        v.sku,
        v.codigo_barras,
        t.valor AS talla,
        t.sistema,
        c.nombre AS color,
        c.codigo_hex,
        a.nombre AS almacen,
        v.precio_venta,
        v.estado AS estado_variante,
        i.stock_actual,
        i.stock_reservado,
        i.stock_disponible,
        i.stock_minimo,
        i.fecha_actualizacion,

        CASE
            WHEN i.stock_disponible = 0 THEN 'agotado'
            WHEN i.stock_disponible <= i.stock_minimo
                THEN 'stock_bajo'
            ELSE 'disponible'
        END AS estado_stock

    FROM inventario i

    INNER JOIN producto_variantes v
        ON i.id_variante = v.id_variante

    INNER JOIN productos p
        ON v.id_producto = p.id_producto

    INNER JOIN tallas t
        ON v.id_talla = t.id_talla

    INNER JOIN colores c
        ON v.id_color = c.id_color

    INNER JOIN almacenes a
        ON i.id_almacen = a.id_almacen
`;

// Listar inventario
export const findAllInventory = async ({
    buscar = '',
    id_almacen,
    id_producto,
    id_variante,
    estado_stock,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {
        const termino = `%${buscar}%`;

        condiciones.push(`
            (
                p.nombre LIKE ?
                OR v.sku LIKE ?
                OR v.codigo_barras LIKE ?
                OR p.modelo LIKE ?
            )
        `);

        parametros.push(
            termino,
            termino,
            termino,
            termino
        );
    }

    if (id_almacen) {
        condiciones.push('i.id_almacen = ?');
        parametros.push(id_almacen);
    }

    if (id_producto) {
        condiciones.push('p.id_producto = ?');
        parametros.push(id_producto);
    }

    if (id_variante) {
        condiciones.push('i.id_variante = ?');
        parametros.push(id_variante);
    }

    if (estado_stock === 'agotado') {
        condiciones.push('i.stock_disponible = 0');
    }

    if (estado_stock === 'stock_bajo') {
        condiciones.push(`
            i.stock_disponible > 0
            AND i.stock_disponible <= i.stock_minimo
        `);
    }

    if (estado_stock === 'disponible') {
        condiciones.push(
            'i.stock_disponible > i.stock_minimo'
        );
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [registros] = await pool.query(
        `
        ${consultaBase}
        ${where}
        ORDER BY p.nombre, v.sku, a.nombre
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [conteo] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM inventario i

        INNER JOIN producto_variantes v
            ON i.id_variante = v.id_variante

        INNER JOIN productos p
            ON v.id_producto = p.id_producto

        ${where}
        `,
        parametros
    );

    const total = Number(conteo[0].total);

    return {
        inventario: registros,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};

// Buscar inventario por ID
export const findInventoryById = async (idInventario) => {

    const [rows] = await pool.execute(
        `
        ${consultaBase}
        WHERE i.id_inventario = ?
        `,
        [idInventario]
    );

    return rows[0] || null;

};

// Resumen general
export const getInventorySummary = async () => {

    const [rows] = await pool.execute(`
        SELECT
            COUNT(*) AS total_registros,

            COALESCE(SUM(stock_actual), 0)
                AS stock_actual,

            COALESCE(SUM(stock_reservado), 0)
                AS stock_reservado,

            COALESCE(SUM(stock_disponible), 0)
                AS stock_disponible,

            COALESCE(SUM(
                CASE
                    WHEN stock_disponible = 0
                    THEN 1 ELSE 0
                END
            ), 0) AS agotados,

            COALESCE(SUM(
                CASE
                    WHEN stock_disponible > 0
                    AND stock_disponible <= stock_minimo
                    THEN 1 ELSE 0
                END
            ), 0) AS stock_bajo,

            COALESCE(SUM(
                CASE
                    WHEN stock_disponible > stock_minimo
                    THEN 1 ELSE 0
                END
            ), 0) AS disponibles

        FROM inventario
    `);

    return rows[0];

};

// Registrar movimiento dentro de una transacción
const registrarMovimiento = async (connection, datos) => {

    await connection.execute(
        `
        INSERT INTO movimientos_inventario (
            id_inventario,
            id_usuario,
            tipo_movimiento,
            cantidad,
            stock_anterior,
            stock_nuevo,
            reservado_anterior,
            reservado_nuevo,
            observaciones,
            fecha_movimiento
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
        `,
        [
            datos.id_inventario,
            datos.id_usuario,
            datos.tipo_movimiento,
            datos.cantidad,
            datos.stock_anterior,
            datos.stock_nuevo,
            datos.reservado_anterior,
            datos.reservado_nuevo,
            datos.observaciones
        ]
    );

};

// Registrar inventario inicial
export const createInventory = async (datos, idUsuario) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const [almacenes] = await connection.execute(
            `
            SELECT id_almacen, estado
            FROM almacenes
            WHERE id_almacen = ?
            FOR UPDATE
            `,
            [datos.id_almacen]
        );

        if (!almacenes.length) {
            throw crearError('Almacén no encontrado', 404);
        }

        if (Number(almacenes[0].estado) !== 1) {
            throw crearError('El almacén está inactivo', 409);
        }

        const [variantes] = await connection.execute(
            `
            SELECT
                v.id_variante,
                v.estado,
                p.estado AS estado_producto
            FROM producto_variantes v
            INNER JOIN productos p
                ON v.id_producto = p.id_producto
            WHERE v.id_variante = ?
            FOR UPDATE
            `,
            [datos.id_variante]
        );

        if (!variantes.length) {
            throw crearError('Variante no encontrada', 404);
        }

        if (
            variantes[0].estado !== 'activo' ||
            variantes[0].estado_producto !== 'activo'
        ) {
            throw crearError(
                'El producto o la variante no está activo',
                409
            );
        }

        const [existente] = await connection.execute(
            `
            SELECT id_inventario
            FROM inventario
            WHERE id_variante = ?
            AND id_almacen = ?
            FOR UPDATE
            `,
            [
                datos.id_variante,
                datos.id_almacen
            ]
        );

        if (existente.length) {
            throw crearError(
                'La variante ya tiene inventario en este almacén',
                409
            );
        }

        const [resultado] = await connection.execute(
            `
            INSERT INTO inventario (
                id_variante,
                id_almacen,
                stock_actual,
                stock_reservado,
                stock_minimo
            )
            VALUES (?, ?, ?, 0, ?)
            `,
            [
                datos.id_variante,
                datos.id_almacen,
                datos.stock_actual,
                datos.stock_minimo
            ]
        );

        const idInventario = resultado.insertId;

        if (datos.stock_actual > 0) {

            await registrarMovimiento(connection, {
                id_inventario: idInventario,
                id_usuario: idUsuario,
                tipo_movimiento: 'entrada_inicial',
                cantidad: datos.stock_actual,
                stock_anterior: 0,
                stock_nuevo: datos.stock_actual,
                reservado_anterior: 0,
                reservado_nuevo: 0,
                observaciones:
                    datos.observaciones ||
                    'Registro inicial de inventario'
            });

        }

        await connection.commit();

        return idInventario;

    } catch (error) {

        await connection.rollback();

        if (error.code === 'ER_DUP_ENTRY') {
            throw crearError(
                'La variante ya tiene inventario en este almacén',
                409
            );
        }

        throw error;

    } finally {

        connection.release();

    }

};

// Realizar ajustes de inventario
export const adjustInventory = async (
    idInventario,
    datos,
    idUsuario
) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const [referencias] = await connection.execute(
            `
            SELECT id_almacen
            FROM inventario
            WHERE id_inventario = ?
            `,
            [idInventario]
        );

        if (!referencias.length) {
            throw crearError('Inventario no encontrado', 404);
        }

        const [almacenes] = await connection.execute(
            `
            SELECT estado
            FROM almacenes
            WHERE id_almacen = ?
            FOR UPDATE
            `,
            [referencias[0].id_almacen]
        );

        if (
            !almacenes.length ||
            Number(almacenes[0].estado) !== 1
        ) {
            throw crearError('El almacén está inactivo', 409);
        }

        const [rows] = await connection.execute(
            `
            SELECT
                i.id_inventario,
                i.stock_actual,
                i.stock_reservado,
                i.stock_disponible,
                v.estado AS estado_variante,
                p.estado AS estado_producto

            FROM inventario i

            INNER JOIN producto_variantes v
                ON i.id_variante = v.id_variante

            INNER JOIN productos p
                ON v.id_producto = p.id_producto

            WHERE i.id_inventario = ?
            FOR UPDATE
            `,
            [idInventario]
        );

        if (!rows.length) {
            throw crearError('Inventario no encontrado', 404);
        }

        const inventario = rows[0];

        const stockAnterior = Number(
            inventario.stock_actual
        );

        const reservado = Number(
            inventario.stock_reservado
        );

        const disponible = Number(
            inventario.stock_disponible
        );

        let stockNuevo;
        let tipoMovimiento;

        if (datos.tipo === 'entrada') {

            if (
                inventario.estado_variante !== 'activo' ||
                inventario.estado_producto !== 'activo'
            ) {
                throw crearError(
                    'No se permiten entradas para productos inactivos',
                    409
                );
            }

            stockNuevo = stockAnterior + datos.cantidad;
            tipoMovimiento = 'entrada_ajuste';

            if (stockNuevo > 2147483647) {
                throw crearError(
                    'Se excede el límite de existencias',
                    409
                );
            }

        } else if (datos.tipo === 'salida') {

            if (datos.cantidad > disponible) {
                throw crearError(
                    'Stock disponible insuficiente para realizar la salida',
                    409
                );
            }

            stockNuevo = stockAnterior - datos.cantidad;
            tipoMovimiento = 'salida_ajuste';

        } else {

            throw crearError('Tipo de ajuste inválido');

        }

        if (stockNuevo < reservado || stockNuevo < 0) {
            throw crearError(
                'No se pueden afectar las existencias reservadas',
                409
            );
        }

        await connection.execute(
            `
            UPDATE inventario
            SET stock_actual = ?
            WHERE id_inventario = ?
            `,
            [
                stockNuevo,
                idInventario
            ]
        );

        await registrarMovimiento(connection, {
            id_inventario: idInventario,
            id_usuario: idUsuario,
            tipo_movimiento: tipoMovimiento,
            cantidad: datos.cantidad,
            stock_anterior: stockAnterior,
            stock_nuevo: stockNuevo,
            reservado_anterior: reservado,
            reservado_nuevo: reservado,
            observaciones: datos.observaciones
        });

        await connection.commit();

        return {
            id_inventario: idInventario,
            tipo_movimiento: tipoMovimiento,
            cantidad: datos.cantidad,
            stock_anterior: stockAnterior,
            stock_nuevo: stockNuevo,
            stock_reservado: reservado,
            stock_disponible: stockNuevo - reservado
        };

    } catch (error) {

        await connection.rollback();
        throw error;

    } finally {

        connection.release();

    }

};

// Actualizar stock mínimo
export const updateMinimumStock = async (
    idInventario,
    stockMinimo
) => {

    const [resultado] = await pool.execute(
        `
        UPDATE inventario
        SET stock_minimo = ?
        WHERE id_inventario = ?
        `,
        [stockMinimo, idInventario]
    );

    return resultado.affectedRows;

};

// Historial de movimientos
export const findInventoryMovements = async ({
    id_inventario,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (id_inventario) {
        condiciones.push('m.id_inventario = ?');
        parametros.push(id_inventario);
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [rows] = await pool.query(
        `
        SELECT
            m.id_movimiento,
            m.id_inventario,
            m.id_usuario,

            CONCAT(u.nombre, ' ', u.apellido)
                AS usuario,

            p.nombre AS producto,
            v.sku,
            a.nombre AS almacen,
            m.tipo_movimiento,
            m.cantidad,
            m.stock_anterior,
            m.stock_nuevo,
            m.reservado_anterior,
            m.reservado_nuevo,
            m.observaciones,
            m.fecha_movimiento

        FROM movimientos_inventario m

        INNER JOIN inventario i
            ON m.id_inventario = i.id_inventario

        INNER JOIN usuarios u
            ON m.id_usuario = u.id_usuario

        INNER JOIN producto_variantes v
            ON i.id_variante = v.id_variante

        INNER JOIN productos p
            ON v.id_producto = p.id_producto

        INNER JOIN almacenes a
            ON i.id_almacen = a.id_almacen

        ${where}

        ORDER BY m.id_movimiento DESC
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [conteo] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM movimientos_inventario m
        ${where}
        `,
        parametros
    );

    const total = Number(conteo[0].total);

    return {
        movimientos: rows,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};