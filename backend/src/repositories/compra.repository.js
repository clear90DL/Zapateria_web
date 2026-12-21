import pool from '../config/database.js';

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const MAX_CENTAVOS = 999999999999n;

// Convertir importes monetarios a centavos exactos
const centavos = (valor) => {

    const texto = String(valor);

    if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
        throw crearError('Importe monetario inválido');
    }

    const [entero, decimal = ''] = texto.split('.');

    const resultado =
        BigInt(entero) * 100n +
        BigInt(decimal.padEnd(2, '0'));

    if (resultado > MAX_CENTAVOS) {
        throw crearError('Importe monetario fuera de rango');
    }

    return resultado;
};

const importe = (valor) => {

    if (valor < 0n || valor > MAX_CENTAVOS) {
        throw crearError('Importe monetario fuera de rango');
    }

    return `${valor / 100n}.${String(valor % 100n).padStart(2, '0')}`;
};

const redondearDivision = (numerador, denominador) => {

    return (numerador + denominador / 2n) / denominador;

};

// ======================================================
// TRANSACCIONES
// ======================================================

const ejecutarTransaccion = async (operacion) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const resultado = await operacion(connection);

        await connection.commit();

        return resultado;

    } catch (error) {

        await connection.rollback();

        if (
            error.code === 'ER_LOCK_DEADLOCK' ||
            error.code === 'ER_LOCK_WAIT_TIMEOUT'
        ) {
            throw crearError(
                'Conflicto de concurrencia. Intenta nuevamente',
                409
            );
        }

        throw error;

    } finally {

        connection.release();

    }

};

// ======================================================
// CONSULTA BASE
// ======================================================

const consultaBase = `
    SELECT
        c.id_compra,
        c.id_proveedor,
        p.nombre AS proveedor,
        c.id_usuario,
        CONCAT(u.nombre, ' ', u.apellido) AS usuario,
        c.id_almacen,
        a.nombre AS almacen,
        c.fecha_compra,
        c.subtotal,
        c.descuento,
        c.total,
        c.estado,
        c.observaciones
    FROM compras c
    INNER JOIN proveedores p
        ON c.id_proveedor = p.id_proveedor
    INNER JOIN usuarios u
        ON c.id_usuario = u.id_usuario
    INNER JOIN almacenes a
        ON c.id_almacen = a.id_almacen
`;

// ======================================================
// LISTAR COMPRAS
// ======================================================

export const findAllCompras = async ({
    buscar = '',
    estado,
    id_proveedor,
    id_almacen,
    fecha_inicio,
    fecha_fin,
    pagina = 1,
    limite = 10
} = {}) => {

    const condiciones = [];
    const parametros = [];

    if (buscar) {

        condiciones.push(`
            (
                p.nombre LIKE ?
                OR CAST(c.id_compra AS CHAR) LIKE ?
            )
        `);

        parametros.push(
            `%${buscar}%`,
            `%${buscar}%`
        );

    }

    if (estado) {
        condiciones.push('c.estado = ?');
        parametros.push(estado);
    }

    if (id_proveedor) {
        condiciones.push('c.id_proveedor = ?');
        parametros.push(id_proveedor);
    }

    if (id_almacen) {
        condiciones.push('c.id_almacen = ?');
        parametros.push(id_almacen);
    }

    if (fecha_inicio) {
        condiciones.push('c.fecha_compra >= ?');
        parametros.push(fecha_inicio);
    }

    if (fecha_fin) {
        condiciones.push(`
            c.fecha_compra < DATE_ADD(?, INTERVAL 1 DAY)
        `);
        parametros.push(fecha_fin);
    }

    const where = condiciones.length
        ? `WHERE ${condiciones.join(' AND ')}`
        : '';

    const offset = (pagina - 1) * limite;

    const [compras] = await pool.query(
        `
        ${consultaBase}
        ${where}
        ORDER BY c.id_compra DESC
        LIMIT ? OFFSET ?
        `,
        [...parametros, limite, offset]
    );

    const [conteo] = await pool.execute(
        `
        SELECT COUNT(*) AS total
        FROM compras c
        INNER JOIN proveedores p
            ON c.id_proveedor = p.id_proveedor
        ${where}
        `,
        parametros
    );

    const total = Number(conteo[0].total);

    return {
        compras,
        paginacion: {
            pagina,
            limite,
            total,
            total_paginas: Math.ceil(total / limite)
        }
    };

};

// ======================================================
// CONSULTAR COMPRA POR ID
// ======================================================

export const findCompraById = async (idCompra) => {

    const [compras] = await pool.execute(
        `
        ${consultaBase}
        WHERE c.id_compra = ?
        `,
        [idCompra]
    );

    if (!compras.length) {
        return null;
    }

    const [detalles] = await pool.execute(
        `
        SELECT
            dc.id_detalle_compra,
            dc.id_variante,
            p.nombre AS producto,
            pv.sku,
            t.valor AS talla,
            t.sistema,
            co.nombre AS color,
            dc.cantidad,
            dc.costo_unitario,
            dc.subtotal
        FROM detalle_compras dc
        INNER JOIN producto_variantes pv
            ON dc.id_variante = pv.id_variante
        INNER JOIN productos p
            ON pv.id_producto = p.id_producto
        INNER JOIN tallas t
            ON pv.id_talla = t.id_talla
        INNER JOIN colores co
            ON pv.id_color = co.id_color
        WHERE dc.id_compra = ?
        ORDER BY dc.id_detalle_compra
        `,
        [idCompra]
    );

    return {
        ...compras[0],
        detalles
    };

};

// ======================================================
// VALIDAR PROVEEDOR Y ALMACÉN
// ======================================================

const validarOrigen = async (
    connection,
    idProveedor,
    idAlmacen
) => {

    const [proveedores] = await connection.execute(
        `
        SELECT id_proveedor, estado_registro
        FROM proveedores
        WHERE id_proveedor = ?
        FOR UPDATE
        `,
        [idProveedor]
    );

    if (!proveedores.length) {
        throw crearError('Proveedor no encontrado', 404);
    }

    if (proveedores[0].estado_registro !== 'activo') {
        throw crearError('El proveedor está inactivo', 409);
    }

    const [almacenes] = await connection.execute(
        `
        SELECT id_almacen, estado
        FROM almacenes
        WHERE id_almacen = ?
        FOR UPDATE
        `,
        [idAlmacen]
    );

    if (!almacenes.length) {
        throw crearError('Almacén no encontrado', 404);
    }

    if (Number(almacenes[0].estado) !== 1) {
        throw crearError('El almacén está inactivo', 409);
    }

};

// ======================================================
// VALIDAR VARIANTE
// ======================================================

const bloquearVariante = async (
    connection,
    idVariante
) => {

    const [variantes] = await connection.execute(
        `
        SELECT
            pv.id_variante,
            pv.costo,
            pv.estado,
            p.estado AS estado_producto,
            t.estado AS estado_talla,
            co.estado AS estado_color
        FROM producto_variantes pv
        INNER JOIN productos p
            ON pv.id_producto = p.id_producto
        INNER JOIN tallas t
            ON pv.id_talla = t.id_talla
        INNER JOIN colores co
            ON pv.id_color = co.id_color
        WHERE pv.id_variante = ?
        FOR UPDATE
        `,
        [idVariante]
    );

    if (!variantes.length) {
        throw crearError(
            `Variante ${idVariante} no encontrada`,
            404
        );
    }

    const variante = variantes[0];

    if (
        variante.estado !== 'activo' ||
        variante.estado_producto !== 'activo' ||
        Number(variante.estado_talla) !== 1 ||
        Number(variante.estado_color) !== 1
    ) {
        throw crearError(
            `La variante ${idVariante} no está disponible`,
            409
        );
    }

    return variante;

};

// ======================================================
// REGISTRAR COMPRA
// ======================================================

export const createCompra = async (datos, idUsuario) => {

    return ejecutarTransaccion(async (connection) => {

        const {
            id_proveedor,
            id_almacen,
            descuento = 0,
            observaciones = null,
            detalles
        } = datos;

        await validarOrigen(
            connection,
            id_proveedor,
            id_almacen
        );

        const ids = new Set();
        let subtotal = 0n;

        const detallesOrdenados = [...detalles].sort(
            (a, b) => a.id_variante - b.id_variante
        );

        for (const detalle of detallesOrdenados) {

            const idVariante = Number(detalle.id_variante);

            if (ids.has(idVariante)) {
                throw crearError(
                    'No se permiten variantes duplicadas'
                );
            }

            ids.add(idVariante);

            await bloquearVariante(
                connection,
                idVariante
            );

            subtotal +=
                BigInt(detalle.cantidad) *
                centavos(detalle.costo_unitario);

        }

        const descuentoCentavos = centavos(descuento);

        if (descuentoCentavos > subtotal) {
            throw crearError(
                'El descuento no puede superar el subtotal'
            );
        }

        const [resultado] = await connection.execute(
            `
            INSERT INTO compras (
                id_proveedor,
                id_usuario,
                id_almacen,
                subtotal,
                descuento,
                estado,
                observaciones
            )
            VALUES (?, ?, ?, ?, ?, 'pendiente', ?)
            `,
            [
                id_proveedor,
                idUsuario,
                id_almacen,
                importe(subtotal),
                importe(descuentoCentavos),
                observaciones
            ]
        );

        const idCompra = resultado.insertId;

        for (const detalle of detallesOrdenados) {

            await connection.execute(
                `
                INSERT INTO detalle_compras (
                    id_compra,
                    id_variante,
                    cantidad,
                    costo_unitario
                )
                VALUES (?, ?, ?, ?)
                `,
                [
                    idCompra,
                    detalle.id_variante,
                    detalle.cantidad,
                    importe(centavos(detalle.costo_unitario))
                ]
            );

        }

        return idCompra;

    });

};

// ======================================================
// RECIBIR COMPRA
// ======================================================

export const receiveCompra = async (
    idCompra,
    idUsuario
) => {

    return ejecutarTransaccion(async (connection) => {

        const [compras] = await connection.execute(
            `
            SELECT *
            FROM compras
            WHERE id_compra = ?
            FOR UPDATE
            `,
            [idCompra]
        );

        if (!compras.length) {
            throw crearError('Compra no encontrada', 404);
        }

        const compra = compras[0];

        if (compra.estado !== 'pendiente') {
            throw crearError(
                'Solo se pueden recibir compras pendientes',
                409
            );
        }

        await validarOrigen(
            connection,
            compra.id_proveedor,
            compra.id_almacen
        );

        const [detalles] = await connection.execute(
            `
            SELECT *
            FROM detalle_compras
            WHERE id_compra = ?
            ORDER BY id_variante
            FOR UPDATE
            `,
            [idCompra]
        );

        if (!detalles.length) {
            throw crearError(
                'La compra no contiene productos',
                409
            );
        }

        const subtotal = centavos(compra.subtotal);
        const descuento = centavos(compra.descuento);

        const subtotalCalculado = detalles.reduce(
            (total, detalle) =>
                total +
                BigInt(detalle.cantidad) *
                centavos(detalle.costo_unitario),
            0n
        );

        if (subtotalCalculado !== subtotal) {
            throw crearError(
                'El subtotal de la compra es inconsistente',
                409
            );
        }

        let subtotalAcumulado = 0n;
        let descuentoAsignado = 0n;

        for (const detalle of detalles) {

            const variante = await bloquearVariante(
                connection,
                detalle.id_variante
            );

            const cantidad = Number(detalle.cantidad);

            const subtotalDetalle =
                BigInt(cantidad) *
                centavos(detalle.costo_unitario);

            subtotalAcumulado += subtotalDetalle;

            const descuentoAcumulado = subtotal > 0n
                ? descuento * subtotalAcumulado / subtotal
                : 0n;

            const descuentoDetalle =
                descuentoAcumulado - descuentoAsignado;

            descuentoAsignado = descuentoAcumulado;

            const costoNetoDetalle =
                subtotalDetalle - descuentoDetalle;

            // Bloquear existencias de todos los almacenes
            const [existencias] = await connection.execute(
                `
                SELECT
                    id_inventario,
                    id_almacen,
                    stock_actual,
                    stock_reservado
                FROM inventario
                WHERE id_variante = ?
                ORDER BY id_almacen
                FOR UPDATE
                `,
                [detalle.id_variante]
            );

            const stockGlobal = existencias.reduce(
                (total, registro) =>
                    total + BigInt(registro.stock_actual),
                0n
            );

            const costoAnterior = centavos(variante.costo);

            const nuevoCosto = redondearDivision(
                stockGlobal * costoAnterior +
                costoNetoDetalle,
                stockGlobal + BigInt(cantidad)
            );

            let inventario = existencias.find(
                registro =>
                    Number(registro.id_almacen) ===
                    Number(compra.id_almacen)
            );

            // Crear inventario si todavía no existe
            if (!inventario) {

                const [resultado] = await connection.execute(
                    `
                    INSERT INTO inventario (
                        id_variante,
                        id_almacen,
                        stock_actual,
                        stock_reservado,
                        stock_minimo
                    )
                    VALUES (?, ?, 0, 0, 2)
                    `,
                    [
                        detalle.id_variante,
                        compra.id_almacen
                    ]
                );

                inventario = {
                    id_inventario: resultado.insertId,
                    stock_actual: 0,
                    stock_reservado: 0
                };

            }

            const stockAnterior = Number(
                inventario.stock_actual
            );

            const stockReservado = Number(
                inventario.stock_reservado
            );

            const stockNuevo = stockAnterior + cantidad;

            if (stockNuevo > 2147483647) {
                throw crearError(
                    'El inventario supera el límite permitido',
                    409
                );
            }

            // Actualizar existencias
            await connection.execute(
                `
                UPDATE inventario
                SET stock_actual = ?
                WHERE id_inventario = ?
                `,
                [
                    stockNuevo,
                    inventario.id_inventario
                ]
            );

            // Actualizar costo promedio ponderado
            await connection.execute(
                `
                UPDATE producto_variantes
                SET costo = ?
                WHERE id_variante = ?
                `,
                [
                    importe(nuevoCosto),
                    detalle.id_variante
                ]
            );

            // Registrar movimiento de entrada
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
                    id_compra,
                    observaciones
                )
                VALUES (
                    ?, ?, 'entrada_compra',
                    ?, ?, ?, ?, ?, ?, ?
                )
                `,
                [
                    inventario.id_inventario,
                    idUsuario,
                    cantidad,
                    stockAnterior,
                    stockNuevo,
                    stockReservado,
                    stockReservado,
                    idCompra,
                    `Recepción de compra #${idCompra}`
                ]
            );

        }

        await connection.execute(
            `
            UPDATE compras
            SET estado = 'recibida'
            WHERE id_compra = ?
            `,
            [idCompra]
        );

        return idCompra;

    });

};

// ======================================================
// CANCELAR COMPRA
// ======================================================

export const cancelCompra = async (idCompra) => {

    return ejecutarTransaccion(async (connection) => {

        const [compras] = await connection.execute(
            `
            SELECT id_compra, estado
            FROM compras
            WHERE id_compra = ?
            FOR UPDATE
            `,
            [idCompra]
        );

        if (!compras.length) {
            throw crearError('Compra no encontrada', 404);
        }

        if (compras[0].estado !== 'pendiente') {
            throw crearError(
                'Solo se pueden cancelar compras pendientes',
                409
            );
        }

        await connection.execute(
            `
            UPDATE compras
            SET estado = 'cancelada'
            WHERE id_compra = ?
            `,
            [idCompra]
        );

        return idCompra;

    });

};

// ======================================================
// RESUMEN DE COMPRAS
// ======================================================

export const getResumenCompras = async () => {

    const [resultado] = await pool.execute(`
        SELECT
            COUNT(*) AS total_compras,

            COUNT(
                CASE WHEN estado = 'pendiente'
                THEN 1 END
            ) AS pendientes,

            COUNT(
                CASE WHEN estado = 'recibida'
                THEN 1 END
            ) AS recibidas,

            COUNT(
                CASE WHEN estado = 'cancelada'
                THEN 1 END
            ) AS canceladas,

            COALESCE(SUM(
                CASE WHEN estado = 'recibida'
                THEN total ELSE 0 END
            ), 0) AS total_invertido,

            COALESCE(SUM(
                CASE WHEN estado = 'pendiente'
                THEN total ELSE 0 END
            ), 0) AS total_pendiente

        FROM compras
    `);

    return resultado[0];

};