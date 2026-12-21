import pool from '../config/database.js';

export const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

// Todas las escrituras de una operación comparten la misma conexión.
export const transaction = async (operacion) => {
    const db = await pool.getConnection();
    try {
        await db.beginTransaction();
        const resultado = await operacion(db);
        await db.commit();
        return resultado;
    } catch (error) {
        try {
            await db.rollback();
        } catch (rollbackError) {
            console.error('Error al revertir transacción de ventas:', rollbackError);
            db.destroy();
            throw error;
        }
        if (['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.code)) {
            throw crearError('Conflicto temporal de concurrencia. Consulta el ticket y reintenta la misma operación si no existe.', 409);
        }
        throw error;
    } finally {
        db.release();
    }
};

const selectVenta = `
    SELECT ve.id_venta, ve.numero_ticket, ve.id_cliente,
           COALESCE(
    NULLIF(TRIM(CONCAT_WS(' ', cl.nombre, cl.apellido)), ''),
    'Público general'
) AS cliente,
           ve.id_usuario, CONCAT_WS(' ', u.nombre, u.apellido) AS usuario,
           ve.id_almacen, a.nombre AS almacen, ve.id_pedido, ve.id_apartado,
           ve.fecha_venta, ve.subtotal, ve.descuento, ve.costo_envio,
           ve.total, ve.estado, ve.observaciones,
           CASE WHEN ve.id_pedido IS NOT NULL THEN 'pedido' WHEN ve.id_apartado IS NOT NULL THEN 'apartado' ELSE 'pos' END origen,
           COALESCE(dv.total,0.00) total_reembolsado_posventa,
           CASE WHEN ve.estado='completada' THEN ve.total-COALESCE(dv.total,0.00) ELSE 0.00 END total_neto
    FROM ventas ve
    LEFT JOIN clientes cl ON cl.id_cliente = ve.id_cliente
    INNER JOIN usuarios u ON u.id_usuario = ve.id_usuario
    INNER JOIN almacenes a ON a.id_almacen = ve.id_almacen
    LEFT JOIN (SELECT id_venta,SUM(total_devolucion) total FROM devoluciones WHERE estado='aprobada' GROUP BY id_venta) dv ON dv.id_venta=ve.id_venta
`;

export const findAll = async ({ buscar, estado, id_almacen, desde, hasta, pagina, limite }) => {
    const filtros = [];
    const params = [];
    if (buscar) {
        filtros.push("(ve.numero_ticket LIKE ? OR CONCAT_WS(' ', cl.nombre, cl.apellido) LIKE ?)");
        params.push('%' + buscar + '%', '%' + buscar + '%');
    }
    if (estado) {
        filtros.push('ve.estado = ?');
        params.push(estado);
    }
    if (id_almacen) {
        filtros.push('ve.id_almacen = ?');
        params.push(Number(id_almacen));
    }
    if (desde) {
        filtros.push('ve.fecha_venta >= ?');
        params.push(desde);
    }
    if (hasta) {
        filtros.push('ve.fecha_venta < DATE_ADD(?, INTERVAL 1 DAY)');
        params.push(hasta);
    }
    const where = filtros.length ? ' WHERE ' + filtros.join(' AND ') : '';
    return await transaction(async db => {
        const [ventas] = await db.execute(
            selectVenta + where + ' ORDER BY ve.fecha_venta DESC, ve.id_venta DESC LIMIT ? OFFSET ?',
            [...params, limite, (pagina - 1) * limite]
        );
        const [conteo] = await db.execute(
            'SELECT COUNT(*) AS total FROM ventas ve LEFT JOIN clientes cl ON cl.id_cliente = ve.id_cliente' + where,
            params
        );
        const total = Number(conteo[0].total);
        return {
            ventas,
            paginacion: { pagina, limite, total, total_paginas: Math.ceil(total / limite) }
        };
    });
};

export const findById = async (id, db = pool) => {
    const [rows] = await db.execute(selectVenta + ' WHERE ve.id_venta = ?', [id]);
    if (!rows.length) return null;

    const [detalles] = await db.execute(`
        SELECT d.id_detalle_venta, d.id_variante, p.nombre AS producto,
               v.sku, t.valor AS talla, t.sistema, c.nombre AS color,
               d.cantidad, d.precio_unitario, d.descuento, d.subtotal
        FROM detalle_ventas d
        INNER JOIN producto_variantes v ON v.id_variante = d.id_variante
        INNER JOIN productos p ON p.id_producto = v.id_producto
        INNER JOIN tallas t ON t.id_talla = v.id_talla
        INNER JOIN colores c ON c.id_color = v.id_color
        WHERE d.id_venta = ?
        ORDER BY d.id_detalle_venta
    `, [id]);

    const [pagos] = await db.execute(`
        SELECT pa.id_pago, pa.id_metodo_pago, m.nombre AS metodo_pago,
               pa.referencia, pa.monto, pa.fecha_pago, pa.estado,
               COALESCE(rr.total,0.00) monto_reembolsado_posventa,
               CASE WHEN pa.estado='confirmado' THEN pa.monto-COALESCE(rr.total,0.00) ELSE 0.00 END saldo_reembolsable
        FROM pagos pa
        INNER JOIN metodos_pago m ON m.id_metodo_pago = pa.id_metodo_pago
        LEFT JOIN (SELECT r.id_pago,SUM(r.monto) total FROM reembolsos_devolucion r JOIN devoluciones d ON d.id_devolucion=r.id_devolucion WHERE d.estado='aprobada' GROUP BY r.id_pago) rr ON rr.id_pago=pa.id_pago
        WHERE pa.id_venta = ?
        ORDER BY pa.id_pago
    `, [id]);

    const [devoluciones] = await db.execute('SELECT id_devolucion,numero_devolucion,estado,total_devolucion,reembolso_envio FROM devoluciones WHERE id_venta=? ORDER BY id_devolucion',[id]);
    return { ...rows[0], detalles, pagos, devoluciones };
};

export const getSummary = async () => {
    const [rows] = await pool.execute(`
        SELECT COUNT(*) AS total_ventas,
            COALESCE(SUM(estado = 'pendiente'), 0) AS pendientes,
            COALESCE(SUM(estado = 'completada'), 0) AS completadas,
            COALESCE(SUM(estado = 'cancelada'), 0) AS canceladas,
            COALESCE(SUM(CASE WHEN estado = 'completada' THEN total ELSE 0 END), 0) AS total_vendido,
            COALESCE(SUM(CASE WHEN estado = 'cancelada' THEN total ELSE 0 END), 0) AS total_cancelado,
            COALESCE(SUM(CASE WHEN estado='completada' THEN COALESCE(dv.reembolsado,0) ELSE 0 END),0) total_reembolsado_posventa,
            COALESCE(SUM(CASE WHEN estado='completada' THEN total-COALESCE(dv.reembolsado,0) ELSE 0 END),0) total_vendido_neto
        FROM ventas ve LEFT JOIN (SELECT id_venta,SUM(total_devolucion) reembolsado FROM devoluciones WHERE estado='aprobada' GROUP BY id_venta) dv ON dv.id_venta=ve.id_venta
    `);
    const r = rows[0];
    return { ...r, total_ventas: Number(r.total_ventas), pendientes: Number(r.pendientes),
        completadas: Number(r.completadas), canceladas: Number(r.canceladas) };
};

export const listPaymentMethods = async () => {
    const [rows] = await pool.execute(`
        SELECT id_metodo_pago, nombre, estado FROM metodos_pago
        WHERE estado = 1 ORDER BY id_metodo_pago
    `);
    return rows;
};

export const findTicket = async (db, ticket) => {
    const [rows] = await db.execute('SELECT id_venta FROM ventas WHERE numero_ticket = ?', [ticket]);
    return rows[0] || null;
};

export const lockWarehouse = async (db, id) => {
    const [rows] = await db.execute('SELECT id_almacen, estado FROM almacenes WHERE id_almacen = ? FOR UPDATE', [id]);
    return rows[0] || null;
};

export const lockClient = async (db, id) => {
    const [rows] = await db.execute('SELECT id_cliente, estado FROM clientes WHERE id_cliente = ? FOR UPDATE', [id]);
    return rows[0] || null;
};

export const lockMethod = async (db, id) => {
    const [rows] = await db.execute('SELECT id_metodo_pago, nombre, estado FROM metodos_pago WHERE id_metodo_pago = ? FOR UPDATE', [id]);
    return rows[0] || null;
};

export const lockVariant = async (db, id) => {
    const [rows] = await db.execute(`
        SELECT v.id_variante, v.precio_venta, v.costo, v.estado,
               p.estado AS estado_producto, t.estado AS estado_talla,
               c.estado AS estado_color
        FROM producto_variantes v
        INNER JOIN productos p ON p.id_producto = v.id_producto
        INNER JOIN tallas t ON t.id_talla = v.id_talla
        INNER JOIN colores c ON c.id_color = v.id_color
        WHERE v.id_variante = ?
        FOR UPDATE
    `, [id]);
    return rows[0] || null;
};

export const lockInventory = async (db, idVariante, idAlmacen) => {
    const [rows] = await db.execute(`
        SELECT id_inventario, stock_actual, stock_reservado, stock_disponible
        FROM inventario WHERE id_variante = ? AND id_almacen = ?
        FOR UPDATE
    `, [idVariante, idAlmacen]);
    return rows[0] || null;
};

export const insertSale = async (db, datos) => {
    const [r] = await db.execute(`
        INSERT INTO ventas (id_cliente, id_usuario, id_almacen, numero_ticket,
                            subtotal, descuento, costo_envio, estado, observaciones)
        VALUES (?, ?, ?, ?, ?, ?, 0, 'pendiente', ?)
    `, [datos.id_cliente, datos.id_usuario, datos.id_almacen, datos.numero_ticket,
        datos.subtotal, datos.descuento, datos.observaciones]);
    return r.insertId;
};

export const insertDetail = async (db, idVenta, d) => {
    await db.execute(`
        INSERT INTO detalle_ventas (id_venta, id_variante, cantidad, precio_unitario, costo_unitario, descuento)
        VALUES (?, ?, ?, ?, ?, 0)
    `, [idVenta, d.id_variante, d.cantidad, d.precio_unitario, d.costo_unitario]);
};

export const insertPayment = async (db, idVenta, p) => {
    await db.execute(`
        INSERT INTO pagos (id_venta, id_metodo_pago, referencia, monto, estado)
        VALUES (?, ?, ?, ?, 'confirmado')
    `, [idVenta, p.id_metodo_pago, p.referencia, p.monto]);
};

export const moveStock = async (db, { inventario, idUsuario, idVenta, cantidad, tipo, observaciones }) => {
    const anterior = Number(inventario.stock_actual);
    const reservado = Number(inventario.stock_reservado);
    const nuevo = tipo === 'salida_venta' ? anterior - cantidad : anterior + cantidad;
    if (!['salida_venta', 'cancelacion_venta'].includes(tipo) ||
        !Number.isSafeInteger(nuevo) || nuevo < reservado || nuevo > 2147483647) {
        throw crearError('El movimiento dejaría el inventario fuera de los límites permitidos', 409);
    }
    const [r] = await db.execute(`
        UPDATE inventario SET stock_actual = ?
        WHERE id_inventario = ? AND stock_actual = ? AND stock_reservado = ?
    `, [nuevo, inventario.id_inventario, anterior, reservado]);
    if (r.affectedRows !== 1) throw crearError('El inventario cambió durante la operación', 409);

    await db.execute(`
        INSERT INTO movimientos_inventario
            (id_inventario, id_usuario, tipo_movimiento, cantidad, stock_anterior,
             stock_nuevo, reservado_anterior, reservado_nuevo, id_venta, observaciones)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [inventario.id_inventario, idUsuario, tipo, cantidad, anterior, nuevo,
        reservado, reservado, idVenta, observaciones]);
};

export const completeSale = async (db, id) => {
    const [r] = await db.execute("UPDATE ventas SET estado = 'completada' WHERE id_venta = ? AND estado = 'pendiente'", [id]);
    if (r.affectedRows !== 1) throw crearError('No se pudo completar la venta', 409);
};

export const getWarehouseForSale = async (db, id) => {
    const [rows] = await db.execute('SELECT id_almacen FROM ventas WHERE id_venta = ?', [id]);
    return rows[0]?.id_almacen ?? null;
};

export const lockSale = async (db, id) => {
    const [rows] = await db.execute('SELECT * FROM ventas WHERE id_venta = ? FOR UPDATE', [id]);
    return rows[0] || null;
};

export const lockSaleDetails = async (db, id) => {
    const [rows] = await db.execute(`
        SELECT id_variante, cantidad FROM detalle_ventas WHERE id_venta = ?
        ORDER BY id_variante, id_detalle_venta FOR UPDATE
    `, [id]);
    return rows;
};

export const lockSalePayments = async (db, id) => {
    const [rows] = await db.execute('SELECT id_pago, monto, estado FROM pagos WHERE id_venta = ? ORDER BY id_pago FOR UPDATE', [id]);
    return rows;
};

export const hasReturns = async (db, id) => {
    const [rows] = await db.execute(`
        SELECT id_devolucion FROM devoluciones
        WHERE id_venta = ? AND estado IN ('pendiente', 'aprobada') FOR UPDATE
    `, [id]);
    return rows.length > 0;
};

export const cancelSale = async (db, id, motivo, idUsuario, cantidadPagos) => {
    const [pagos] = await db.execute("UPDATE pagos SET estado = 'reembolsado' WHERE id_venta = ? AND estado = 'confirmado'", [id]);
    if (pagos.affectedRows !== cantidadPagos) throw crearError('El estado de los pagos cambió', 409);
    const [venta] = await db.execute(`
        UPDATE ventas SET estado = 'cancelada',
            observaciones = CONCAT_WS(CHAR(10), NULLIF(observaciones, ''), ?)
        WHERE id_venta = ? AND estado = 'completada'
    `, ['Cancelación por usuario ' + idUsuario + ': ' + motivo, id]);
    if (venta.affectedRows !== 1) throw crearError('No se pudo cancelar la venta', 409);
};

