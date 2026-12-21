import pool from '../config/database.js';
import {transaction} from './venta.repository.js';
import {error,huella,centavos,moneda,suma} from '../services/pedido.dominio.js';
export {transaction};
export const rows=async(db,sql,p=[]) => (await db.execute(sql,p))[0];
export const one=async(db,sql,p=[]) => (await rows(db,sql,p))[0]??null;
export const exec=rows;
export const insert=async(db,sql,p=[]) => (await exec(db,sql,p)).insertId;
export const comprador=u=>u.rol==='Comprador';
export async function buyerScope(db,u,lock=false){
    if(!comprador(u))return null;
    const c=await one(db,'SELECT id_cliente,estado FROM clientes WHERE id_usuario=?'+(lock?' FOR UPDATE':''),[u.id_usuario]);
    if(!c||c.estado!=='activo')throw error('Comprador sin cliente activo vinculado',403);
    return Number(c.id_cliente);
}
export async function lockWarehouse(db,id,activo=false){
    const a=await one(db,'SELECT * FROM almacenes WHERE id_almacen=? FOR UPDATE',[id]);
    if(!a)throw error('Almacén no encontrado',404);
    if(activo&&!Number(a.estado))throw error('Almacén inactivo');
    return a;
}
export async function lockOrder(db,id,u,activo=false){
    const scope=await buyerScope(db,u);
    const ref=await one(db,'SELECT id_almacen FROM pedidos WHERE id_pedido=?'+(scope===null?'':' AND id_cliente=?'),
        scope===null?[id]:[id,scope]);
    if(!ref)throw error('Pedido no encontrado',404);
    await lockWarehouse(db,ref.id_almacen,activo);
    const p=await one(db,'SELECT *,fecha_vencimiento<=CURRENT_TIMESTAMP expiro FROM pedidos WHERE id_pedido=? FOR UPDATE',[id]);
    if(!p||p.id_almacen!==ref.id_almacen)throw error('El pedido cambió; reintenta');
    if(scope!==null&&(await buyerScope(db,u,true)!==Number(p.id_cliente)))throw error('Pedido no encontrado',404);
    return p;
}
export async function claim(db,accion,id,b,u){
    const op=b.id_operacion.toLowerCase(),hash=huella(accion,id,{...b,id_operacion:op});
    await exec(db,`INSERT INTO operaciones_pedido(id_operacion,accion,huella,id_usuario)
        VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE id_operacion=id_operacion`,[op,accion,hash,u]);
    const x=await one(db,'SELECT * FROM operaciones_pedido WHERE id_operacion=? FOR UPDATE',[op]);
    if(x.accion!==accion||x.huella!==hash||Number(x.id_usuario)!==Number(u))throw error('UUID ya empleado con otros datos o usuario');
    return {op,id:x.id_pedido};
}
export const complete=(db,op,id)=>exec(db,'UPDATE operaciones_pedido SET id_pedido=? WHERE id_operacion=?',[id,op]);
export const event=(db,id,u,accion,motivo=null,datos=null)=>exec(db,
    'INSERT INTO eventos_pedido(id_pedido,id_usuario,accion,motivo,datos) VALUES(?,?,?,?,?)',
    [id,u,accion,motivo,datos===null?null:JSON.stringify(datos)]);
const claves=['costo_envio','envio_estado','envio_habilitado','envio_municipio','plazo_horas'];
export async function policies(db=pool,lock=false){
    const x=await rows(db,`SELECT clave,valor FROM configuracion WHERE clave IN
        ('pedidos.costo_envio','pedidos.envio_estado','pedidos.envio_habilitado','pedidos.envio_municipio','pedidos.plazo_horas')
        ORDER BY clave`+(lock?' FOR SHARE':''));
    const p=Object.fromEntries(x.map(z=>[z.clave.slice(8),z.valor]));
    if(claves.some(k=>typeof p[k]!=='string')||!['0','1'].includes(p.envio_habilitado)||
        !/^\d+$/.test(p.plazo_horas)||Number(p.plazo_horas)<1||Number(p.plazo_horas)>720||
        !/^\d{1,10}(\.\d{1,2})?$/.test(p.costo_envio)||
        (p.envio_habilitado==='1'&&(!p.envio_estado.trim()||!p.envio_municipio.trim())))throw error('Políticas de pedidos ausentes o inválidas');
    return {plazo_horas:Number(p.plazo_horas),envio_habilitado:p.envio_habilitado==='1',
        costo_envio:moneda(centavos(p.costo_envio)),envio_estado:p.envio_estado,envio_municipio:p.envio_municipio};
}
export async function setPolicies(b){
    const p={...b,envio_habilitado:b.envio_habilitado?'1':'0',costo_envio:moneda(centavos(b.costo_envio)),
        envio_estado:b.envio_estado.trim(),envio_municipio:b.envio_municipio.trim()};
    return transaction(async db=>{
        for(const k of claves)await exec(db,'UPDATE configuracion SET valor=? WHERE clave=?',[String(p[k]),'pedidos.'+k]);
        return policies(db,true);
    });
}
export async function lockPayments(db,id){
    // Las operaciones de negocio llaman esta función solo ANTES de la transferencia a una venta.
    const p=await rows(db,'SELECT * FROM pagos WHERE id_pedido=? ORDER BY id_pago FOR UPDATE',[id]);
    const control=await rows(db,'SELECT * FROM pagos_pedido_control WHERE id_pedido=? ORDER BY id_pago FOR UPDATE',[id]);
    if(p.length!==control.length||p.some((x,i)=>x.id_pago!==control[i].id_pago||x.id_metodo_pago!==control[i].id_metodo_pago||
        x.id_venta!==null||x.id_pago_apartado!==null))throw error('Trazabilidad de pagos inconsistente');
    return p.map((x,i)=>({...x,control:control[i]}));
}
export const inventory=(db,id)=>one(db,'SELECT * FROM inventario WHERE id_inventario=? FOR UPDATE',[id]);
export async function movement(db,antes,reserva,usuario,tipo,idVenta=null){
    const despues=await inventory(db,antes.id_inventario);
    await exec(db,`INSERT INTO movimientos_inventario
        (id_inventario,id_usuario,tipo_movimiento,cantidad,stock_anterior,stock_nuevo,
         reservado_anterior,reservado_nuevo,id_reserva,id_venta,observaciones)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)`,[antes.id_inventario,usuario,tipo,reserva.cantidad,antes.stock_actual,
        despues.stock_actual,antes.stock_reservado,despues.stock_reservado,reserva.id_reserva,idVenta,'Pedido '+reserva.id_pedido]);
}
export async function lockLines(db,p){
    const dd=await rows(db,`SELECT d.*,pv.costo FROM detalle_pedidos d JOIN producto_variantes pv ON pv.id_variante=d.id_variante
        WHERE d.id_pedido=? ORDER BY d.id_variante FOR UPDATE`,[p.id_pedido]);
    const rr=await rows(db,`SELECT ri.*,ri.fecha_vencimiento=p.fecha_vencimiento fecha_coincide
        FROM reservas_inventario ri JOIN pedidos p ON p.id_pedido=ri.id_pedido
        WHERE ri.id_pedido=? ORDER BY ri.id_variante FOR UPDATE`,[p.id_pedido]);
    if(!dd.length||dd.length!==rr.length||suma(dd.map(d=>centavos(d.subtotal)))!==centavos(p.subtotal))
        throw error('Detalles y reservas inconsistentes');
    return dd.map((d,i)=>{
        const z=rr[i];
        if(z.estado!=='activa'||z.id_apartado!==null||z.id_variante!==d.id_variante||z.id_almacen!==p.id_almacen||
            z.cantidad!==d.cantidad||!Number(z.fecha_coincide))throw error('Reserva inconsistente o finalizada');
        return {...d,reserva:z};
    });
}
const base=`SELECT p.*,CONCAT_WS(' ',c.nombre,c.apellido) cliente,a.nombre almacen,v.id_venta,v.numero_ticket,
    p.fecha_vencimiento<=CURRENT_TIMESTAMP plazo_agotado,
    COALESCE(g.confirmado,0.00) total_pagado,COALESCE(g.pendiente,0.00) pago_en_revision,
    COALESCE(g.reembolsado,0.00) total_reembolsado,
    COALESCE(dv.total,0.00) total_reembolsado_posventa,
    CASE WHEN v.id_venta IS NOT NULL THEN v.total-COALESCE(dv.total,0.00) ELSE NULL END total_neto_venta,
    CASE WHEN p.estado IN ('pendiente','confirmado','preparando','enviado') THEN p.total-COALESCE(g.confirmado,0.00) ELSE 0.00 END saldo_pendiente,
    CASE WHEN p.estado='cancelado' THEN COALESCE(g.confirmado,0.00) ELSE 0.00 END reembolso_pendiente
    FROM pedidos p JOIN clientes c ON c.id_cliente=p.id_cliente JOIN almacenes a ON a.id_almacen=p.id_almacen
    LEFT JOIN ventas v ON v.id_pedido=p.id_pedido
    LEFT JOIN (SELECT id_venta,SUM(total_devolucion) total FROM devoluciones WHERE estado='aprobada' GROUP BY id_venta) dv ON dv.id_venta=v.id_venta
    LEFT JOIN (SELECT pc.id_pedido,
        SUM(CASE WHEN pa.estado='confirmado' OR (pa.id_venta IS NOT NULL AND pa.estado='reembolsado') THEN pa.monto ELSE 0 END) confirmado,
        SUM(CASE WHEN pa.estado='pendiente' THEN pa.monto ELSE 0 END) pendiente,
        SUM(CASE WHEN pa.estado='reembolsado' AND pa.id_venta IS NULL THEN pa.monto ELSE 0 END) reembolsado
        FROM pagos_pedido_control pc JOIN pagos pa ON pa.id_pago=pc.id_pago GROUP BY pc.id_pedido) g ON g.id_pedido=p.id_pedido`;
export async function detail(id,u){
    return transaction(async db=>{
        const scope=await buyerScope(db,u);
        const p=await one(db,base+' WHERE p.id_pedido=?'+(scope===null?'':' AND p.id_cliente=?'),scope===null?[id]:[id,scope]);
        if(!p)throw error('Pedido no encontrado',404);
        const detalles=await rows(db,`SELECT d.*,pr.nombre producto,pv.sku,t.valor talla,t.sistema,c.nombre color,
            ri.id_reserva,ri.estado estado_reserva FROM detalle_pedidos d
            JOIN producto_variantes pv ON pv.id_variante=d.id_variante JOIN productos pr ON pr.id_producto=pv.id_producto
            JOIN tallas t ON t.id_talla=pv.id_talla JOIN colores c ON c.id_color=pv.id_color
            LEFT JOIN reservas_inventario ri ON ri.id_pedido=d.id_pedido AND ri.id_variante=d.id_variante
            WHERE d.id_pedido=? ORDER BY d.id_variante`,[id]);
        const pagos=await rows(db,`SELECT pa.id_pago,pa.id_venta,pa.id_metodo_pago,pa.referencia,pa.monto,pa.estado,pa.fecha_pago,
            m.nombre metodo_pago,pc.fecha_resolucion,COALESCE(rr.total,0.00) monto_reembolsado_posventa`+(scope===null?',pc.id_usuario_registro,pc.id_usuario_resolucion,pc.motivo_resolucion':'')+
            ` FROM pagos_pedido_control pc JOIN pagos pa ON pa.id_pago=pc.id_pago JOIN metodos_pago m ON m.id_metodo_pago=pa.id_metodo_pago
            LEFT JOIN (SELECT r.id_pago,SUM(r.monto) total FROM reembolsos_devolucion r JOIN devoluciones d ON d.id_devolucion=r.id_devolucion WHERE d.estado='aprobada' GROUP BY r.id_pago) rr ON rr.id_pago=pa.id_pago
            WHERE pc.id_pedido=? ORDER BY pa.id_pago`,[id]);
        const reembolsos=await rows(db,'SELECT id_reembolso,id_pago,monto,referencia,fecha_reembolso FROM reembolsos_pedido WHERE id_pedido=? ORDER BY id_reembolso',[id]);
        const eventos=await rows(db,scope===null?'SELECT * FROM eventos_pedido WHERE id_pedido=? ORDER BY id_evento':
            'SELECT accion,fecha FROM eventos_pedido WHERE id_pedido=? ORDER BY id_evento',[id]);
        const devoluciones=p.id_venta===null?[]:await rows(db,'SELECT id_devolucion,numero_devolucion,estado,total_devolucion,reembolso_envio FROM devoluciones WHERE id_venta=? ORDER BY id_devolucion',[p.id_venta]);
        return {...p,detalles,pagos,reembolsos,eventos,devoluciones};
    });
}
export async function list(q,u){
    return transaction(async db=>{
        const scope=await buyerScope(db,u),where=[],args=[];
        const pagina=Number(q.pagina||1),limite=Number(q.limite||10);
        if(scope!==null){where.push('p.id_cliente=?');args.push(scope);}
        if(q.estado){where.push('p.estado=?');args.push(q.estado);}
        if(q.buscar){where.push("(p.numero_pedido LIKE ? OR CONCAT_WS(' ',c.nombre,c.apellido) LIKE ?)");args.push('%'+q.buscar+'%','%'+q.buscar+'%');}
        const f=where.length?' WHERE '+where.join(' AND '):'';
        const data=await rows(db,base+f+' ORDER BY p.id_pedido DESC LIMIT ? OFFSET ?',[...args,limite,(pagina-1)*limite]);
        const n=await one(db,'SELECT COUNT(*) total FROM pedidos p JOIN clientes c ON c.id_cliente=p.id_cliente'+f,args);
        return {data,paginacion:{pagina,limite,total:Number(n.total),total_paginas:Math.ceil(Number(n.total)/limite)}};
    });
}
export async function summary(){
    const x=await one(pool,`SELECT COUNT(*) total_pedidos,
        COALESCE(SUM(estado='pendiente'),0) pendientes,COALESCE(SUM(estado='confirmado'),0) confirmados,
        COALESCE(SUM(estado='preparando'),0) preparando,COALESCE(SUM(estado='enviado'),0) enviados,
        COALESCE(SUM(estado='entregado'),0) entregados,COALESCE(SUM(estado='cancelado' AND origen_cancelacion='manual'),0) cancelados,
        COALESCE(SUM(estado='cancelado' AND origen_cancelacion='vencimiento'),0) vencidos,
        COALESCE(SUM(estado IN ('pendiente','confirmado','preparando','enviado') AND plazo_agotado),0) plazo_agotado_activos,
        COALESCE(SUM(CASE WHEN estado IN ('pendiente','confirmado','preparando','enviado') THEN total_pagado ELSE 0 END),0.00) pagos_en_custodia,
        COALESCE(SUM(pago_en_revision),0.00) pagos_en_revision,
        COALESCE(SUM(saldo_pendiente),0.00) saldo_pendiente,
        COALESCE(SUM(reembolso_pendiente),0.00) reembolso_pendiente
        FROM (${base}) x`);
    for(const k of ['total_pedidos','pendientes','confirmados','preparando','enviados','entregados','cancelados','vencidos','plazo_agotado_activos'])x[k]=Number(x[k]);
    return x;
}
export const expired=(limite)=>rows(pool,`SELECT p.id_pedido FROM pedidos p
    WHERE p.estado IN ('pendiente','confirmado','preparando') AND p.fecha_vencimiento<=CURRENT_TIMESTAMP
    AND NOT EXISTS (SELECT 1 FROM pagos pa WHERE pa.id_pedido=p.id_pedido AND pa.estado IN ('pendiente','confirmado'))
    ORDER BY p.fecha_vencimiento,p.id_pedido LIMIT ?`,[limite]);
export const review=(limite)=>rows(pool,`SELECT p.id_pedido,p.estado,p.fecha_vencimiento FROM pedidos p
    WHERE p.estado IN ('pendiente','confirmado','preparando','enviado') AND p.fecha_vencimiento<=CURRENT_TIMESTAMP
    AND (p.estado='enviado' OR EXISTS(SELECT 1 FROM pagos pa WHERE pa.id_pedido=p.id_pedido AND pa.estado IN ('pendiente','confirmado')))
    ORDER BY p.fecha_vencimiento,p.id_pedido LIMIT ?`,[limite]);
