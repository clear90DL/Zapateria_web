import pool from '../config/database.js';
import { transaction, crearError } from './venta.repository.js';

export { transaction, crearError };

const selectDev = `
    SELECT d.id_devolucion, d.id_venta, d.numero_devolucion,
           v.numero_ticket, v.id_almacen, a.nombre AS almacen, v.id_cliente,
           COALESCE(NULLIF(TRIM(CONCAT_WS(' ', c.nombre,c.apellido)), ''), 'Público general') AS cliente,
           d.id_usuario, CONCAT_WS(' ', u.nombre,u.apellido) AS usuario,
           d.fecha_devolucion, d.motivo, d.total_devolucion, d.estado,
           d.id_usuario_resolucion, d.fecha_resolucion, d.motivo_resolucion,
           CASE WHEN ur.id_usuario IS NULL THEN NULL ELSE CONCAT_WS(' ', ur.nombre,ur.apellido) END AS usuario_resolucion
    FROM devoluciones d
    INNER JOIN ventas v ON v.id_venta = d.id_venta
    INNER JOIN almacenes a ON a.id_almacen = v.id_almacen
    LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
    INNER JOIN usuarios u ON u.id_usuario = d.id_usuario
    LEFT JOIN usuarios ur ON ur.id_usuario = d.id_usuario_resolucion
`;

export const findAll = async ({ buscar, estado, id_venta, pagina, limite }) => {
    const filtros = [], params = [];
    if (buscar) {
        filtros.push("(d.numero_devolucion LIKE ? OR v.numero_ticket LIKE ? OR CONCAT_WS(' ', c.nombre,c.apellido) LIKE ?)");
        params.push(...Array(3).fill('%' + buscar + '%'));
    }
    if (estado) { filtros.push('d.estado = ?'); params.push(estado); }
    if (id_venta) { filtros.push('d.id_venta = ?'); params.push(Number(id_venta)); }
    const where = filtros.length ? ' WHERE ' + filtros.join(' AND ') : '';
    return transaction(async db => {
        const [devoluciones] = await db.execute(selectDev + where +
            ' ORDER BY d.fecha_devolucion DESC,d.id_devolucion DESC LIMIT ? OFFSET ?',
            [...params, limite, (pagina - 1) * limite]);
        const [conteo] = await db.execute(`
            SELECT COUNT(*) AS total FROM devoluciones d JOIN ventas v ON v.id_venta=d.id_venta
            LEFT JOIN clientes c ON c.id_cliente=v.id_cliente
        ` + where, params);
        const total = Number(conteo[0].total);
        return { devoluciones, paginacion: { pagina, limite, total, total_paginas: Math.ceil(total / limite) } };
    });
};

export const findById = async (id, db = pool) => {
    const [rows] = await db.execute(selectDev + ' WHERE d.id_devolucion = ?', [id]);
    if (!rows.length) return null;
    const [detalles] = await db.execute(`
        SELECT dd.id_detalle_devolucion, dd.id_detalle_venta, dv.id_variante,
               p.nombre AS producto, pv.sku, t.valor AS talla, t.sistema, c.nombre AS color,
               dd.cantidad, dd.monto_unitario, dd.ajuste_redondeo, dd.subtotal, dd.motivo,
               dd.reingresa_inventario
        FROM detalle_devoluciones dd
        JOIN detalle_ventas dv ON dv.id_venta=dd.id_venta AND dv.id_detalle_venta=dd.id_detalle_venta
        JOIN producto_variantes pv ON pv.id_variante=dv.id_variante
        JOIN productos p ON p.id_producto=pv.id_producto
        JOIN tallas t ON t.id_talla=pv.id_talla
        JOIN colores c ON c.id_color=pv.id_color
        WHERE dd.id_devolucion=? ORDER BY dd.id_detalle_venta
    `, [id]);
    const [reembolsos] = await db.execute(`
        SELECT r.id_reembolso, r.id_pago, r.monto, r.referencia, r.fecha_reembolso,
               m.nombre AS metodo_pago, r.id_usuario
        FROM reembolsos_devolucion r
        JOIN pagos pa ON pa.id_venta=r.id_venta AND pa.id_pago=r.id_pago
        JOIN metodos_pago m ON m.id_metodo_pago=pa.id_metodo_pago
        WHERE r.id_devolucion=? ORDER BY r.id_pago
    `, [id]);
    return { ...rows[0], detalles, reembolsos };
};

export const getSummary = async () => {
    const [rows] = await pool.execute(`
        SELECT COUNT(*) AS total_devoluciones,
            COALESCE(SUM(estado='pendiente'),0) AS pendientes,
            COALESCE(SUM(estado='aprobada'),0) AS aprobadas,
            COALESCE(SUM(estado='rechazada'),0) AS rechazadas,
            COALESCE(SUM(CASE WHEN estado='aprobada' THEN total_devolucion ELSE 0 END),0) AS total_reembolsado,
            COALESCE(SUM(CASE WHEN estado='pendiente' THEN total_devolucion ELSE 0 END),0) AS total_pendiente
        FROM devoluciones
    `);
    const r = rows[0];
    return {...r, total_devoluciones:Number(r.total_devoluciones), pendientes:Number(r.pendientes),
        aprobadas:Number(r.aprobadas), rechazadas:Number(r.rechazadas)};
};

// Mismo orden que POS: almacén -> venta -> devoluciones/pagos -> inventario.
// La primera lectura solo identifica el almacén; los datos de negocio se releen con FOR UPDATE.
export const lockSale = async (db, id) => {
    const [refs] = await db.execute('SELECT id_almacen FROM ventas WHERE id_venta=?', [id]);
    if (!refs.length) throw crearError('Venta no encontrada',404);
    const [alm] = await db.execute('SELECT id_almacen FROM almacenes WHERE id_almacen=? FOR UPDATE', [refs[0].id_almacen]);
    if (!alm.length) throw crearError('Almacén original no encontrado',409);
    const [rows] = await db.execute('SELECT * FROM ventas WHERE id_venta=? FOR UPDATE',[id]);
    if (!rows.length || rows[0].id_almacen !== refs[0].id_almacen) throw crearError('La venta cambió, reintenta',409);
    return rows[0];
};

export const findSaleId = async (db, id) => {
    const [rows] = await db.execute('SELECT id_venta FROM devoluciones WHERE id_devolucion=?',[id]);
    if (!rows.length) throw crearError('Devolución no encontrada',404);
    return rows[0].id_venta;
};

export const lockSaleDetails = async (db, id) => {
    const [rows] = await db.execute(`
        SELECT dv.id_detalle_venta,dv.id_variante,dv.cantidad,dv.precio_unitario,dv.descuento,dv.subtotal,
            p.nombre AS producto,pv.sku,t.valor AS talla,t.sistema,c.nombre AS color
        FROM detalle_ventas dv
        JOIN producto_variantes pv ON pv.id_variante=dv.id_variante
        JOIN productos p ON p.id_producto=pv.id_producto
        JOIN tallas t ON t.id_talla=pv.id_talla
        JOIN colores c ON c.id_color=pv.id_color
        WHERE dv.id_venta=? ORDER BY dv.id_detalle_venta FOR UPDATE
    `, [id]);
    return rows;
};

export const lockReturns = async (db,idVenta) => {
    const [cabeceras] = await db.execute('SELECT * FROM devoluciones WHERE id_venta=? ORDER BY id_devolucion FOR UPDATE',[idVenta]);
    const [detalles] = await db.execute(`
        SELECT dd.id_detalle_devolucion,dd.id_devolucion,dd.id_detalle_venta,dd.cantidad,
               dd.monto_unitario,dd.ajuste_redondeo,dd.subtotal,dd.reingresa_inventario,dd.motivo,
               d.estado
        FROM detalle_devoluciones dd JOIN devoluciones d ON d.id_devolucion=dd.id_devolucion
        WHERE dd.id_venta=? ORDER BY dd.id_detalle_venta,dd.id_devolucion FOR UPDATE
    `, [idVenta]);
    return { cabeceras, detalles };
};

export const lockPayments = async (db,idVenta) => {
    const [pagos] = await db.execute(`
        SELECT pa.id_pago,pa.id_metodo_pago,pa.monto,pa.estado,m.nombre AS metodo_pago
        FROM pagos pa JOIN metodos_pago m ON m.id_metodo_pago=pa.id_metodo_pago
        WHERE pa.id_venta=? ORDER BY pa.id_pago FOR UPDATE
    `,[idVenta]);
    const [reembolsos] = await db.execute(`
        SELECT r.id_pago,r.monto,r.id_devolucion,d.estado
        FROM reembolsos_devolucion r JOIN devoluciones d ON d.id_devolucion=r.id_devolucion
        WHERE r.id_venta=? ORDER BY r.id_pago,r.id_reembolso FOR UPDATE
    `, [idVenta]);
    return { pagos,reembolsos };
};

export const insertReturn = async (db,d) => {
    const [r] = await db.execute(`
        INSERT INTO devoluciones (id_venta,id_usuario,numero_devolucion,motivo,total_devolucion,estado)
        VALUES (?,?,?,?,?,'pendiente')
    `,[d.id_venta,d.id_usuario,d.numero_devolucion,d.motivo,d.total_devolucion]);
    return r.insertId;
};

export const insertDetail = async (db,idDev,idVenta,d) => {
    await db.execute(`
        INSERT INTO detalle_devoluciones
            (id_devolucion,id_venta,id_detalle_venta,cantidad,monto_unitario,ajuste_redondeo,motivo,reingresa_inventario)
        VALUES (?,?,?,?,?,?,?,?)
    `,[idDev,idVenta,d.id_detalle_venta,d.cantidad,d.monto_unitario,d.ajuste_redondeo,d.motivo,d.reingresa_inventario?1:0]);
};

export const insertRefund = async (db,idDev,idVenta,idUsuario,p) => {
    await db.execute(`
        INSERT INTO reembolsos_devolucion (id_devolucion,id_venta,id_pago,id_usuario,monto,referencia)
        VALUES (?,?,?,?,?,?)
    `,[idDev,idVenta,p.id_pago,idUsuario,p.monto,p.referencia]);
};

export const markPaymentRefunded = async (db,idPago) => {
    const [r] = await db.execute("UPDATE pagos SET estado='reembolsado' WHERE id_pago=? AND estado='confirmado'",[idPago]);
    if (r.affectedRows !== 1) throw crearError('El pago cambió de estado',409);
};

export const restoreStock = async (db,{ idVariante,idAlmacen,cantidad,idVenta,idDev,idUsuario,numero }) => {
    const [rows] = await db.execute(`
        SELECT id_inventario,stock_actual,stock_reservado FROM inventario
        WHERE id_variante=? AND id_almacen=? FOR UPDATE
    `,[idVariante,idAlmacen]);
    if (!rows.length) throw crearError('No existe el inventario original de la variante '+idVariante,409);
    const i=rows[0], anterior=Number(i.stock_actual), reservado=Number(i.stock_reservado), nuevo=anterior+cantidad;
    if (!Number.isSafeInteger(nuevo) || nuevo>2147483647 || anterior<reservado || reservado<0)
        throw crearError('Inventario fuera de límites',409);
    const [r]=await db.execute(`
        UPDATE inventario SET stock_actual=? WHERE id_inventario=? AND stock_actual=? AND stock_reservado=?
    `,[nuevo,i.id_inventario,anterior,reservado]);
    if(r.affectedRows!==1) throw crearError('El inventario cambió',409);
    await db.execute(`
        INSERT INTO movimientos_inventario (
            id_inventario,id_usuario,tipo_movimiento,cantidad,stock_anterior,stock_nuevo,
            reservado_anterior,reservado_nuevo,id_venta,id_devolucion,observaciones
        ) VALUES (?,?,'entrada_devolucion',?,?,?,?,?,?,?,?)
    `,[i.id_inventario,idUsuario,cantidad,anterior,nuevo,reservado,reservado,idVenta,idDev,'Devolución '+numero]);
};

export const resolveReturn = async (db,idDev,estado,idUsuario,motivo) => {
    const [r]=await db.execute(`
        UPDATE devoluciones SET estado=?,id_usuario_resolucion=?,fecha_resolucion=NOW(),motivo_resolucion=?
        WHERE id_devolucion=? AND estado='pendiente'
    `,[estado,idUsuario,motivo,idDev]);
    if(r.affectedRows!==1) throw crearError('Solo se pueden resolver devoluciones pendientes',409);
};
