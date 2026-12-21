import pool from '../config/database.js';
import {transaction} from './venta.repository.js';
import {error,huella,centavos,suma} from '../services/apartado.dominio.js';
export {transaction};
export const rows=async(db,sql,p=[])=> (await db.execute(sql,p))[0];
export const one=async(db,sql,p=[])=> (await rows(db,sql,p))[0]??null;
export const exec=rows;
export const insert=async(db,sql,p)=> (await exec(db,sql,p)).insertId;
export async function lockWarehouse(db,id,activo=false){
    const a=await one(db,'SELECT * FROM almacenes WHERE id_almacen=? FOR UPDATE',[id]);
    if(!a) throw error('Almacén no encontrado',404);
    if(activo&&!Number(a.estado)) throw error('Almacén inactivo');
    return a;
}
export async function lockApartado(db,id,activo=false){
    const ref=await one(db,'SELECT id_almacen FROM apartados WHERE id_apartado=?',[id]);
    if(!ref) throw error('Apartado no encontrado',404);
    await lockWarehouse(db,ref.id_almacen,activo);
    const a=await one(db,`SELECT *, fecha_vencimiento<=CURRENT_TIMESTAMP AS expiro
        FROM apartados WHERE id_apartado=? FOR UPDATE`,[id]);
    if(!a||a.id_almacen!==ref.id_almacen) throw error('El apartado cambió; reintenta');
    return a;
}
export async function claim(db,accion,id,b,u){
    const op=b.id_operacion.toLowerCase(),hash=huella(accion,id,{...b,id_operacion:op});
    await exec(db,`INSERT INTO operaciones_apartado(id_operacion,accion,huella,id_usuario)
        VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE id_operacion=id_operacion`,[op,accion,hash,u]);
    const r=await one(db,'SELECT * FROM operaciones_apartado WHERE id_operacion=? FOR UPDATE',[op]);
    if(r.accion!==accion||r.huella!==hash||Number(r.id_usuario)!==Number(u))
        throw error('UUID de operación ya empleado con otros datos o usuario');
    return {op,id:r.id_apartado};
}
export const complete=(db,op,id)=>exec(db,'UPDATE operaciones_apartado SET id_apartado=? WHERE id_operacion=?',[id,op]);
export const event=(db,id,u,accion,motivo=null,datos=null)=>exec(db,`INSERT INTO eventos_apartado
    (id_apartado,id_usuario,accion,motivo,datos) VALUES(?,?,?,?,?)`,[id,u,accion,motivo,datos===null?null:JSON.stringify(datos)]);
export async function policies(db=pool,lock=false){
    const r=await rows(db,`SELECT clave,valor FROM configuracion WHERE clave IN
        ('apartados.anticipo_minimo_pct','apartados.plazo_dias') ORDER BY clave`+(lock?' FOR SHARE':''));
    const config=Object.fromEntries(r.map(x=>[x.clave,x.valor]));
    const pct=Number(config['apartados.anticipo_minimo_pct']),dias=Number(config['apartados.plazo_dias']);
    if(!Number.isInteger(pct)||pct<1||pct>100||!Number.isInteger(dias)||dias<1||dias>365)
        throw error('Políticas de apartados ausentes o inválidas');
    return {anticipo_minimo_pct:pct,plazo_dias:dias};
}
export async function setPolicies(p){
    return transaction(async db=>{
        await exec(db,"UPDATE configuracion SET valor=? WHERE clave='apartados.anticipo_minimo_pct'",[String(p.anticipo_minimo_pct)]);
        await exec(db,"UPDATE configuracion SET valor=? WHERE clave='apartados.plazo_dias'",[String(p.plazo_dias)]);
        return policies(db,true);
    });
}
export const lockPayments=(db,id)=>rows(db,'SELECT * FROM pagos_apartados WHERE id_apartado=? ORDER BY id_pago_apartado FOR UPDATE',[id]);
export const inventory=(db,id)=>one(db,'SELECT * FROM inventario WHERE id_inventario=? FOR UPDATE',[id]);
export async function movement(db,antes,reserva,usuario,tipo,idVenta=null){
    const despues=await inventory(db,antes.id_inventario);
    await exec(db,`INSERT INTO movimientos_inventario
        (id_inventario,id_usuario,tipo_movimiento,cantidad,stock_anterior,stock_nuevo,
         reservado_anterior,reservado_nuevo,id_reserva,id_venta,observaciones)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[antes.id_inventario,usuario,tipo,reserva.cantidad,
        antes.stock_actual,despues.stock_actual,antes.stock_reservado,despues.stock_reservado,
        reserva.id_reserva,idVenta,'Apartado '+reserva.id_apartado]);
}
export async function lockLines(db,a){
    const dd=await rows(db,`SELECT d.*,pv.costo FROM detalle_apartados d
        JOIN producto_variantes pv ON pv.id_variante=d.id_variante
        WHERE d.id_apartado=? ORDER BY d.id_variante FOR UPDATE`,[a.id_apartado]);
    const rr=await rows(db,`SELECT r.*, r.fecha_vencimiento=a.fecha_vencimiento AS fecha_coincide
        FROM reservas_inventario r JOIN apartados a ON a.id_apartado=r.id_apartado
        WHERE r.id_apartado=? ORDER BY r.id_variante FOR UPDATE`,[a.id_apartado]);
    if(!dd.length||dd.length!==rr.length||suma(dd.map(d=>centavos(d.subtotal)))!==centavos(a.subtotal))
        throw error('Detalles y reservas inconsistentes');
    return dd.map((d,i)=>{
        const r=rr[i];
        if(r.estado!=='activa'||r.id_pedido!==null||r.id_variante!==d.id_variante||
            r.id_almacen!==a.id_almacen||r.cantidad!==d.cantidad||!Number(r.fecha_coincide))
            throw error('Reserva inconsistente o ya finalizada');
        return {...d,reserva:r};
    });
}
const base=`SELECT a.*, CONCAT_WS(' ',c.nombre,c.apellido) cliente, al.nombre almacen,
    CONCAT_WS(' ',u.nombre,u.apellido) usuario, v.id_venta,v.numero_ticket,
    a.fecha_vencimiento<=CURRENT_TIMESTAMP AS plazo_agotado,
    COALESCE(p.abonado,0.00) total_abonado,COALESCE(p.reembolsado,0.00) total_reembolsado,
    COALESCE(dv.total,0.00) total_reembolsado_posventa,
    CASE WHEN v.id_venta IS NOT NULL THEN v.total-COALESCE(dv.total,0.00) ELSE NULL END total_neto_venta,
    CASE WHEN a.estado IN ('activo','liquidado') THEN a.total-COALESCE(p.abonado,0.00) ELSE 0.00 END saldo_pendiente,
    CASE WHEN a.estado IN ('cancelado','vencido') THEN COALESCE(p.abonado,0.00) ELSE 0.00 END reembolso_pendiente
    FROM apartados a JOIN clientes c ON c.id_cliente=a.id_cliente
    JOIN almacenes al ON al.id_almacen=a.id_almacen JOIN usuarios u ON u.id_usuario=a.id_usuario
    LEFT JOIN ventas v ON v.id_apartado=a.id_apartado
    LEFT JOIN (SELECT id_venta,SUM(total_devolucion) total FROM devoluciones WHERE estado='aprobada' GROUP BY id_venta) dv ON dv.id_venta=v.id_venta
    LEFT JOIN (SELECT id_apartado,SUM(CASE WHEN estado='confirmado' THEN monto ELSE 0 END) abonado,
      SUM(CASE WHEN estado='reembolsado' THEN monto ELSE 0 END) reembolsado FROM pagos_apartados GROUP BY id_apartado) p
      ON p.id_apartado=a.id_apartado`;
export async function detail(id){
    return transaction(async db=>{
        const a=await one(db,base+' WHERE a.id_apartado=?',[id]);
        if(!a) throw error('Apartado no encontrado',404);
        const detalles=await rows(db,`SELECT d.*,p.nombre producto,pv.sku,t.valor talla,t.sistema,c.nombre color,
            r.id_reserva,r.estado estado_reserva FROM detalle_apartados d
            JOIN producto_variantes pv ON pv.id_variante=d.id_variante
            JOIN productos p ON p.id_producto=pv.id_producto JOIN tallas t ON t.id_talla=pv.id_talla
            JOIN colores c ON c.id_color=pv.id_color LEFT JOIN reservas_inventario r
            ON r.id_apartado=d.id_apartado AND r.id_variante=d.id_variante
            WHERE d.id_apartado=? ORDER BY d.id_variante`,[id]);
        const pagos=await rows(db,`SELECT p.*,m.nombre metodo_pago,v.id_pago,v.estado estado_pago_venta,COALESCE(rr.total,0.00) monto_reembolsado_posventa FROM pagos_apartados p
            JOIN metodos_pago m ON m.id_metodo_pago=p.id_metodo_pago
            LEFT JOIN pagos v ON v.id_pago_apartado=p.id_pago_apartado
            LEFT JOIN (SELECT r.id_pago,SUM(r.monto) total FROM reembolsos_devolucion r JOIN devoluciones d ON d.id_devolucion=r.id_devolucion WHERE d.estado='aprobada' GROUP BY r.id_pago) rr ON rr.id_pago=v.id_pago
            WHERE p.id_apartado=? ORDER BY p.id_pago_apartado`,[id]);
        const reembolsos=await rows(db,'SELECT * FROM reembolsos_apartado WHERE id_apartado=? ORDER BY id_reembolso',[id]);
        const eventos=await rows(db,'SELECT * FROM eventos_apartado WHERE id_apartado=? ORDER BY id_evento',[id]);
        const devoluciones=a.id_venta===null?[]:await rows(db,'SELECT id_devolucion,numero_devolucion,estado,total_devolucion,reembolso_envio FROM devoluciones WHERE id_venta=? ORDER BY id_devolucion',[a.id_venta]);
        return {...a,detalles,pagos,reembolsos,eventos,devoluciones};
    });
}
export async function list({pagina=1,limite=10,estado,buscar}){
    pagina=Number(pagina);limite=Number(limite);
    const where=[],p=[];
    if(estado){where.push('a.estado=?');p.push(estado);}
    if(buscar){where.push("(a.numero_apartado LIKE ? OR CONCAT_WS(' ',c.nombre,c.apellido) LIKE ?)");p.push('%'+buscar+'%','%'+buscar+'%');}
    const filtro=where.length?' WHERE '+where.join(' AND '):'';
    return transaction(async db=>{
        const data=await rows(db,base+filtro+' ORDER BY a.id_apartado DESC LIMIT ? OFFSET ?',[...p,limite,(pagina-1)*limite]);
        const n=await one(db,'SELECT COUNT(*) total FROM apartados a JOIN clientes c ON c.id_cliente=a.id_cliente'+filtro,p);
        const total=Number(n.total);
        return {data,paginacion:{pagina,limite,total,total_paginas:Math.ceil(total/limite)}};
    });
}
export const summary=()=>one(pool,`SELECT COUNT(*) total_apartados,
    COALESCE(SUM(estado='activo'),0) activos,COALESCE(SUM(estado='liquidado'),0) liquidados,
    COALESCE(SUM(estado='convertido_venta'),0) convertidos,COALESCE(SUM(estado='cancelado'),0) cancelados,
    COALESCE(SUM(estado='vencido'),0) vencidos,
    COALESCE(SUM(estado='liquidado' AND plazo_agotado),0) liquidados_para_revision,
    COALESCE(SUM(saldo_pendiente),0.00) saldo_pendiente,
    COALESCE(SUM(reembolso_pendiente),0.00) reembolso_pendiente,
    COALESCE(SUM(CASE WHEN estado IN ('activo','liquidado') THEN total_abonado ELSE 0 END),0.00) anticipos_en_custodia
    FROM (${base}) x`.replace('SELECT a.*,','SELECT a.id_apartado,a.estado,a.total,'));
export const expired=(limite)=>rows(pool,`SELECT id_apartado FROM apartados WHERE estado='activo'
    AND fecha_vencimiento<=CURRENT_TIMESTAMP ORDER BY fecha_vencimiento,id_apartado LIMIT ?`,[limite]);
