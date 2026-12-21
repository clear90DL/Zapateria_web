import pool from '../config/database.js';

// Una instantánea de solo lectura. Las consultas se hacen en serie en la misma conexión.
export const snapshot=async fn=>{
    const db=await pool.getConnection();
    let usable=true;
    try{
        await db.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        await db.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
        const r=await fn(db);
        await db.commit();
        return r;
    }catch(e){
        try{await db.rollback();}catch{usable=false;db.destroy();}
        throw e;
    }finally{if(usable)db.release();}
};
const rows=async(db,sql,p=[]) => (await db.execute(sql,p))[0];
const one=async(db,sql,p=[]) => (await rows(db,sql,p))[0];
// Conversión a texto para no perder centavos en JavaScript.
const dinero=x=>`CAST(CAST(COALESCE(${x},0) AS DECIMAL(20,2)) AS CHAR)`;
const sum=x=>`COALESCE(SUM(${x}),0)`;
const pArg=p=>[p.desde,p.hasta_exclusiva];
const base=`WITH v_periodo AS (
    SELECT v.*,CASE WHEN v.id_pedido IS NOT NULL THEN 'pedido' WHEN v.id_apartado IS NOT NULL THEN 'apartado' ELSE 'pos' END origen
    FROM ventas v WHERE v.fecha_venta>=? AND v.fecha_venta<?
), d_aprobadas AS (
    SELECT d.id_devolucion,d.id_venta,d.total_devolucion,d.reembolso_envio
    FROM devoluciones d JOIN v_periodo v ON v.id_venta=d.id_venta
    WHERE d.estado='aprobada' AND v.estado='completada'
), dev_venta AS (
    SELECT id_venta,SUM(total_devolucion) total,SUM(reembolso_envio) envio FROM d_aprobadas GROUP BY id_venta
)`;
const detalleBase=base+`, dev_detalle AS (
    SELECT dd.id_detalle_venta,SUM(dd.cantidad) cantidad
    FROM detalle_devoluciones dd JOIN d_aprobadas d ON d.id_devolucion=dd.id_devolucion GROUP BY dd.id_detalle_venta
)`;
const neto='v.total-COALESCE(d.total,0)';
const montos=`COUNT(*) ventas,${dinero('SUM(v.total)')} bruto,
    ${dinero('SUM(d.total)')} reembolsado,${dinero('SUM('+neto+')')} neto`;
export const hoy=db=>one(db,"SELECT DATE_FORMAT(CURRENT_DATE,'%Y-%m-%d') hoy, DATE_FORMAT(NOW(),'%Y-%m-%d %H:%i:%s') generado_en");
export const ventas=(db,p)=>one(db,base+`
    SELECT COUNT(*) tickets_registrados,
    ${sum("v.estado='completada'")} tickets_completados,
    ${sum("v.estado='cancelada'")} tickets_cancelados,
    ${sum("v.estado='pendiente'")} tickets_pendientes,
    ${sum("v.estado='completada' AND v.total-COALESCE(d.total,0)=0")} tickets_totalmente_reembolsados,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN v.total ELSE 0 END)")} bruto,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN COALESCE(d.total,0) ELSE 0 END)")} reembolsado,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN "+neto+" ELSE 0 END)")} neto,
    ${dinero("SUM(CASE WHEN v.estado='cancelada' THEN v.total ELSE 0 END)")} importe_cancelado,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN v.costo_envio ELSE 0 END)")} envio_bruto,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN COALESCE(d.envio,0) ELSE 0 END)")} envio_reembolsado,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN v.costo_envio-COALESCE(d.envio,0) ELSE 0 END)")} envio_neto,
    ${dinero("SUM(CASE WHEN v.estado='completada' THEN v.subtotal-v.descuento-COALESCE(d.total,0)+COALESCE(d.envio,0) ELSE 0 END)")} mercancia_neta
    FROM v_periodo v LEFT JOIN dev_venta d ON d.id_venta=v.id_venta`,pArg(p));
export const unidades=(db,p)=>one(db,detalleBase+`
    SELECT ${sum('dv.cantidad')} vendidas,${sum('COALESCE(dd.cantidad,0)')} devueltas,
    ${sum('dv.cantidad-COALESCE(dd.cantidad,0)')} netas
    FROM v_periodo v JOIN detalle_ventas dv ON dv.id_venta=v.id_venta
    LEFT JOIN dev_detalle dd ON dd.id_detalle_venta=dv.id_detalle_venta WHERE v.estado='completada'`,pArg(p));
export const serie=(db,p)=>rows(db,base+`
    SELECT DATE_FORMAT(v.fecha_venta,'%Y-%m-%d') fecha,${montos}
    FROM v_periodo v LEFT JOIN dev_venta d ON v.id_venta=d.id_venta WHERE v.estado='completada'
    GROUP BY DATE_FORMAT(v.fecha_venta,'%Y-%m-%d') ORDER BY fecha`,pArg(p));
export const origenes=(db,p)=>rows(db,base+`
    SELECT v.origen,${montos}
    FROM v_periodo v LEFT JOIN dev_venta d ON v.id_venta=d.id_venta WHERE v.estado='completada'
    GROUP BY v.origen ORDER BY v.origen`,pArg(p));
export const metodos=(db,p)=>rows(db,base+`, dev_pago AS (
    SELECT r.id_pago,SUM(r.monto) total FROM reembolsos_devolucion r
    JOIN d_aprobadas d ON d.id_devolucion=r.id_devolucion GROUP BY r.id_pago
)
    SELECT m.id_metodo_pago,m.nombre metodo,COUNT(*) pagos,
      ${dinero('SUM(pa.monto)')} bruto,${dinero('SUM(r.total)')} reembolsado,
      ${dinero('SUM(pa.monto-COALESCE(r.total,0))')} neto
    FROM v_periodo v JOIN pagos pa ON pa.id_venta=v.id_venta
    JOIN metodos_pago m ON m.id_metodo_pago=pa.id_metodo_pago
    LEFT JOIN dev_pago r ON r.id_pago=pa.id_pago
    WHERE v.estado='completada' AND pa.estado IN ('confirmado','reembolsado')
    GROUP BY m.id_metodo_pago,m.nombre ORDER BY m.id_metodo_pago`,pArg(p));
export const devolucionesPeriodo=(db,p)=>one(db,`SELECT COUNT(*) aprobadas,
    ${dinero('SUM(total_devolucion)')} importe,${dinero('SUM(reembolso_envio)')} envio
    FROM devoluciones WHERE estado='aprobada' AND fecha_resolucion>=? AND fecha_resolucion<?`,pArg(p));
export const topProductos=(db,p)=>rows(db,detalleBase+`
    SELECT pr.id_producto,pr.nombre producto,${sum('dv.cantidad')} unidades_vendidas,
      ${sum('COALESCE(dd.cantidad,0)')} unidades_devueltas,
      ${sum('dv.cantidad-COALESCE(dd.cantidad,0)')} unidades_netas
    FROM v_periodo v JOIN detalle_ventas dv ON dv.id_venta=v.id_venta
    JOIN producto_variantes pv ON pv.id_variante=dv.id_variante
    JOIN productos pr ON pr.id_producto=pv.id_producto
    LEFT JOIN dev_detalle dd ON dd.id_detalle_venta=dv.id_detalle_venta
    WHERE v.estado='completada' GROUP BY pr.id_producto,pr.nombre
    HAVING unidades_netas>0 ORDER BY unidades_netas DESC,pr.id_producto LIMIT 10`,pArg(p));
export const recientes=(db,p)=>rows(db,base+`
    SELECT v.id_venta,v.numero_ticket,v.origen,v.estado,
      DATE_FORMAT(v.fecha_venta,'%Y-%m-%d %H:%i:%s') fecha_venta,
      ${dinero('v.total')} total,${dinero('d.total')} reembolsado,
      ${dinero("CASE WHEN v.estado='completada' THEN "+neto+" ELSE 0 END")} neto
    FROM v_periodo v LEFT JOIN dev_venta d ON d.id_venta=v.id_venta
    ORDER BY v.fecha_venta DESC,v.id_venta DESC LIMIT 10`,pArg(p));
export const inventario=(db,umbral)=>one(db,`
    SELECT COUNT(*) registros,${sum('i.stock_actual')} stock_actual,${sum('i.stock_reservado')} stock_reservado,
    ${sum('i.stock_disponible')} stock_disponible,
    ${sum("i.stock_disponible=0 AND pv.estado='activo' AND pr.estado='activo'")} agotados_activos,
    ${sum("i.stock_disponible BETWEEN 1 AND ? AND pv.estado='activo' AND pr.estado='activo'")} bajo_stock_activos,
    ${sum('i.stock_actual-i.stock_reservado<>i.stock_disponible OR i.stock_reservado<0 OR i.stock_disponible<0')} inconsistencias,
    ${sum('i.stock_reservado<>COALESCE(r.cantidad,0)')} diferencias_reservas
    FROM inventario i JOIN producto_variantes pv ON pv.id_variante=i.id_variante
    JOIN productos pr ON pr.id_producto=pv.id_producto
    LEFT JOIN (SELECT id_inventario,SUM(cantidad) cantidad FROM reservas_inventario WHERE estado='activa' GROUP BY id_inventario) r ON r.id_inventario=i.id_inventario`,[umbral]);
export const alertas=(db,umbral)=>rows(db,`
    SELECT i.id_inventario,i.id_variante,i.id_almacen,a.nombre almacen,pv.sku,pr.nombre producto,t.valor talla,t.sistema,c.nombre color,
      i.stock_actual,i.stock_reservado,i.stock_disponible
    FROM inventario i JOIN producto_variantes pv ON pv.id_variante=i.id_variante
    JOIN productos pr ON pr.id_producto=pv.id_producto JOIN almacenes a ON a.id_almacen=i.id_almacen
    JOIN tallas t ON t.id_talla=pv.id_talla JOIN colores c ON c.id_color=pv.id_color
    WHERE pv.estado='activo' AND pr.estado='activo' AND i.stock_disponible<=?
    ORDER BY i.stock_disponible,i.id_inventario LIMIT 20`,[umbral]);
export const pedidos=db=>one(db,`
    SELECT COUNT(*) total,${sum("estado='pendiente'")} pendientes,${sum("estado='confirmado'")} confirmados,
      ${sum("estado='preparando'")} preparando,${sum("estado='enviado'")} enviados,${sum("estado='entregado'")} entregados,
      ${sum("estado='cancelado' AND origen_cancelacion='manual'")} cancelados,${sum("estado='cancelado' AND origen_cancelacion='vencimiento'")} vencidos,
      ${sum("estado IN ('pendiente','confirmado','preparando','enviado') AND fecha_vencimiento<=NOW()")} requieren_revision
    FROM pedidos`);
export const apartado=db=>one(db,`
    SELECT COUNT(*) total,${sum("estado='activo'")} activos,${sum("estado='liquidado'")} liquidados,
      ${sum("estado='convertido_venta'")} convertidos,${sum("estado='cancelado'")} cancelados,${sum("estado='vencido'")} vencidos,
      ${sum("estado IN ('activo','liquidado') AND fecha_vencimiento<=NOW()")} requieren_revision
    FROM apartados`);
export const devolucionesPendientes=db=>one(db,`SELECT COUNT(*) solicitudes,${dinero('SUM(total_devolucion)')} importe FROM devoluciones WHERE estado='pendiente'`);
export const fondosPedidos=db=>one(db,`
    SELECT ${dinero("SUM(CASE WHEN p.estado IN ('pendiente','confirmado','preparando','enviado') AND pa.estado='confirmado' THEN pa.monto ELSE 0 END)")} custodia,
      ${dinero("SUM(CASE WHEN pa.estado='pendiente' THEN pa.monto ELSE 0 END)")} en_revision,
      ${dinero("SUM(CASE WHEN p.estado='cancelado' AND pa.estado='confirmado' THEN pa.monto ELSE 0 END)")} reembolso_pendiente
    FROM pagos pa JOIN pedidos p ON p.id_pedido=pa.id_pedido`);
export const fondosApartados=db=>one(db,`
    SELECT ${dinero("SUM(CASE WHEN a.estado IN ('activo','liquidado') AND pa.estado='confirmado' THEN pa.monto ELSE 0 END)")} custodia,
      ${dinero("SUM(CASE WHEN a.estado IN ('cancelado','vencido') AND pa.estado='confirmado' THEN pa.monto ELSE 0 END)")} reembolso_pendiente
    FROM pagos_apartados pa JOIN apartados a ON a.id_apartado=pa.id_apartado`);
export const catalogo=db=>one(db,`
    SELECT (SELECT COUNT(*) FROM productos WHERE estado='activo') productos_activos,
      (SELECT COUNT(*) FROM producto_variantes WHERE estado='activo') variantes_activas,
      (SELECT COUNT(*) FROM clientes WHERE estado='activo') clientes_activos`);
