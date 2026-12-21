import * as r from '../repositories/pedido.repository.js';
import {error,centavos as c,moneda as m,presupuesto,saldos,exigirMonto,exigirLiquidado,unicos,vigente,estadosAbiertos,estado,
    costoEnvio,direccionSnapshot,normalizar} from './pedido.dominio.js';
export {detail,list,summary,policies,setPolicies} from '../repositories/pedido.repository.js';
const uid=u=>u.id_usuario;
const staff=u=>['Administrador','Vendedor'].includes(u.rol);
const admin=u=>u.rol==='Administrador';
const requireStaff=u=>{if(!staff(u))throw error('Acceso denegado',403);};
const requireAdmin=u=>{if(!admin(u))throw error('Acceso denegado',403);};
const mutation=async(accion,id,b,u,fn)=>{
    const out=await r.transaction(async db=>{
        const op=await r.claim(db,accion,id,b,uid(u));
        if(op.id!==null)return {id:op.id,repetida:true};
        const target=await fn(db);
        await r.complete(db,op.op,target);
        return {id:target,repetida:false};
    });
    return {data:await r.detail(out.id,u),repetida:out.repetida};
};
export const create=(b,u)=>mutation('crear',null,b,u,async db=>{
    const buyer=r.comprador(u);
    if(!buyer&&!admin(u))throw error('Acceso denegado',403);
    if(buyer&&b.id_cliente!==undefined)throw error('El cliente se deriva de la sesión',400);
    await r.lockWarehouse(db,b.id_almacen,true);
    const config=await r.policies(db,true);
    const clienteId=buyer?await r.buyerScope(db,u,true):b.id_cliente;
    if(!clienteId)throw error('Indica cliente',400);
    const cliente=await r.one(db,'SELECT id_cliente,estado FROM clientes WHERE id_cliente=? FOR UPDATE',[clienteId]);
    if(!cliente||cliente.estado!=='activo')throw error('Cliente inexistente o inactivo');
    let dir=null,snapshot=null;
    if(b.tipo_entrega==='envio'){
        if(!b.id_direccion)throw error('Selecciona una dirección propia',400);
        dir=await r.one(db,'SELECT * FROM direcciones_cliente WHERE id_cliente=? AND id_direccion=? FOR UPDATE',[clienteId,b.id_direccion]);
        if(!dir)throw error('Dirección no encontrada para este cliente',404);
        snapshot=direccionSnapshot(dir);
    }else if(b.id_direccion!==undefined)throw error('No se requiere dirección para recoger en tienda',400);
    const envio=costoEnvio(b.tipo_entrega,dir,config);
    unicos(b.detalles,'id_variante');
    const lineas=[];
    for(const d of [...b.detalles].sort((a,z)=>a.id_variante-z.id_variante)){
        const v=await r.one(db,`SELECT pv.precio_venta,pv.estado,p.estado estado_producto FROM producto_variantes pv
           JOIN productos p ON p.id_producto=pv.id_producto WHERE pv.id_variante=? FOR UPDATE`,[d.id_variante]);
        if(!v||v.estado!=='activo'||v.estado_producto!=='activo')throw error('Producto o variante inactiva: '+d.id_variante);
        const inv=await r.one(db,'SELECT * FROM inventario WHERE id_almacen=? AND id_variante=? FOR UPDATE',[b.id_almacen,d.id_variante]);
        if(!inv||Number(inv.stock_disponible)<d.cantidad)throw error('Stock insuficiente para variante '+d.id_variante);
        lineas.push({...d,precio_venta:v.precio_venta,inv});
    }
    const p=presupuesto(lineas,b.descuento??0,envio);
    if(p.descuento>0n&&!admin(u))throw error('Solo el administrador puede aplicar descuentos',403);
    const id=await r.insert(db,`INSERT INTO pedidos(id_cliente,id_direccion,id_almacen,numero_pedido,fecha_vencimiento,
        subtotal,descuento,costo_envio,estado,tipo_entrega,direccion_entrega,observaciones)
        VALUES(?,?,?,?,DATE_ADD(CURRENT_TIMESTAMP,INTERVAL ? HOUR),?,?,?,'pendiente',?,?,?)`,
        [clienteId,dir?.id_direccion??null,b.id_almacen,'PED-'+b.id_operacion.toLowerCase(),config.plazo_horas,
        m(p.subtotal),m(p.descuento),m(p.costo_envio),b.tipo_entrega,snapshot,b.observaciones?.trim()||null]);
    for(const l of lineas){
        await r.exec(db,'INSERT INTO detalle_pedidos(id_pedido,id_variante,cantidad,precio_unitario) VALUES(?,?,?,?)',
            [id,l.id_variante,l.cantidad,l.precio_venta]);
        const idReserva=await r.insert(db,`INSERT INTO reservas_inventario
            (id_inventario,id_variante,id_almacen,id_pedido,cantidad,fecha_vencimiento)
            SELECT ?,?,?,id_pedido,?,fecha_vencimiento FROM pedidos WHERE id_pedido=?`,
            [l.inv.id_inventario,l.id_variante,b.id_almacen,l.cantidad,id]);
        await r.movement(db,l.inv,{id_reserva:idReserva,id_pedido:id,cantidad:l.cantidad},uid(u),'reserva');
    }
    await r.event(db,id,uid(u),'creado',null,{plazo_horas:config.plazo_horas,tipo_entrega:b.tipo_entrega,costo_envio:m(p.costo_envio)});
    return id;
});
export const addPayment=(id,b,u)=>mutation('registrar_pago',id,b,u,async db=>{
    const p=await r.lockOrder(db,id,u);estado(p,'pendiente','confirmado','preparando');vigente(p);
    const pagos=await r.lockPayments(db,id),s=saldos(p,pagos),monto=c(b.monto);
    exigirMonto(monto,s.disponible);
    const metodo=await r.one(db,'SELECT * FROM metodos_pago WHERE id_metodo_pago=? FOR UPDATE',[b.id_metodo_pago]);
    if(!metodo||!Number(metodo.estado))throw error('Método de pago inexistente o inactivo');
    const nombre=normalizar(metodo.nombre),externo=['transferencia','deposito'].includes(nombre),presencial=['efectivo','tarjeta'].includes(nombre);
    if(!externo&&!presencial)throw error('Método no habilitado para pedidos');
    if(r.comprador(u)&&!externo)throw error('El comprador solo puede registrar referencias de transferencia o depósito',403);
    if(presencial&&p.tipo_entrega!=='recoger')throw error('Efectivo y tarjeta presencial solo para recoger en tienda');
    if(nombre!=='efectivo'&&!b.referencia?.trim())throw error('Se requiere referencia de pago no efectivo',400);
    const pagoId=await r.insert(db,`INSERT INTO pagos(id_pedido,id_metodo_pago,referencia,monto,estado)
        VALUES(?,?,?,?,'pendiente')`,[id,b.id_metodo_pago,b.referencia?.trim()||null,m(monto)]);
    await r.exec(db,`INSERT INTO pagos_pedido_control(id_pago,id_pedido,id_metodo_pago,id_usuario_registro) VALUES(?,?,?,?)`,
        [pagoId,id,b.id_metodo_pago,uid(u)]);
    await r.event(db,id,uid(u),'pago_registrado',null,{id_pago:pagoId,monto:m(monto)});
    return id;
});
const pagoPendiente=(pagos,idPago)=>{
    const x=pagos.find(q=>Number(q.id_pago)===idPago);
    if(!x||x.estado!=='pendiente')throw error('Pago no encontrado o no pendiente');
    return x;
};
export const approvePayment=(id,idPago,b,u)=>{
    requireStaff(u);
    return mutation('confirmar_pago',id,{...b,id_pago:idPago},u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,'pendiente','confirmado','preparando');
        // Una referencia recibida antes de vencer puede resolverse después del plazo.
        // La entrega exige renovar la reserva si ya expiró.
        if(b.pago_recibido!==true)throw error('Confirma que el dinero fue recibido',400);
        const pagos=await r.lockPayments(db,id),x=pagoPendiente(pagos,idPago);
        saldos(p,pagos);
        const metodo=await r.one(db,'SELECT nombre FROM metodos_pago WHERE id_metodo_pago=?',[x.id_metodo_pago]);
        const ref=normalizar(metodo.nombre)==='efectivo'?null:x.referencia?.trim();
        if(normalizar(metodo.nombre)!=='efectivo'&&!ref)throw error('Falta referencia verificable');
        try{
            await r.exec(db,`UPDATE pagos_pedido_control SET id_usuario_resolucion=?,fecha_resolucion=CURRENT_TIMESTAMP,
                motivo_resolucion=?,referencia_verificada=? WHERE id_pago=?`,[uid(u),b.observaciones?.trim()||null,ref,idPago]);
        }catch(e){if(e.code==='ER_DUP_ENTRY')throw error('Referencia ya confirmada en otro pago de pedidos');throw e;}
        await r.exec(db,"UPDATE pagos SET estado='confirmado' WHERE id_pago=?",[idPago]);
        await r.event(db,id,uid(u),'pago_confirmado',b.observaciones?.trim()||null,{id_pago:idPago,monto:x.monto});
        return id;
    });
};
export const rejectPayment=(id,idPago,b,u)=>{
    requireStaff(u);
    return mutation('rechazar_pago',id,{...b,id_pago:idPago},u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,'pendiente','confirmado','preparando');
        pagoPendiente(await r.lockPayments(db,id),idPago);
        if(b.dinero_no_recibido!==true)throw error('Solo rechaza si no se recibió el dinero',400);
        await r.exec(db,`UPDATE pagos_pedido_control SET id_usuario_resolucion=?,fecha_resolucion=CURRENT_TIMESTAMP,motivo_resolucion=?
            WHERE id_pago=?`,[uid(u),b.motivo.trim(),idPago]);
        await r.exec(db,"UPDATE pagos SET estado='rechazado' WHERE id_pago=?",[idPago]);
        await r.event(db,id,uid(u),'pago_rechazado',b.motivo.trim(),{id_pago:idPago});
        return id;
    });
};
const simpleState=(accion,antes,despues)=> (id,b,u)=>{
    requireStaff(u);
    return mutation(accion,id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,antes);vigente(p);
        await r.lockLines(db,p);
        await r.exec(db,'UPDATE pedidos SET estado=? WHERE id_pedido=?',[despues,id]);
        await r.event(db,id,uid(u),accion,b.observaciones?.trim()||null);
        return id;
    });
};
export const confirm=simpleState('confirmado','pendiente','confirmado');
export const prepare=simpleState('preparando','confirmado','preparando');
export const ship=(id,b,u)=>{
    requireStaff(u);
    return mutation('enviado',id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u,true);estado(p,'preparando');vigente(p);
        if(p.tipo_entrega!=='envio')throw error('El pedido es para recoger en tienda');
        if(b.mercancia_enviada!==true)throw error('Confirma salida para envío',400);
        exigirLiquidado(saldos(p,await r.lockPayments(db,id)));
        await r.lockLines(db,p);
        await r.exec(db,"UPDATE pedidos SET estado='enviado' WHERE id_pedido=?",[id]);
        await r.event(db,id,uid(u),'enviado',b.observaciones?.trim()||null,{referencia_envio:b.referencia_envio?.trim()||null});
        return id;
    });
};
async function changeReservations(db,p,lineas,u,nuevo,idVenta=null){
    for(const l of lineas){
        const res=l.reserva,antes=await r.inventory(db,res.id_inventario);
        if(!antes||antes.id_variante!==l.id_variante||antes.id_almacen!==p.id_almacen||Number(antes.stock_reservado)<l.cantidad)
            throw error('Contador de inventario inconsistente');
        const x=await r.exec(db,"UPDATE reservas_inventario SET estado=? WHERE id_reserva=? AND estado='activa'",[nuevo,res.id_reserva]);
        if(x.affectedRows!==1)throw error('Reserva ya finalizada');
        await r.movement(db,antes,res,uid(u),nuevo==='consumida'?'consumo_reserva':'liberacion_reserva',idVenta);
    }
}
export const deliver=(id,b,u)=>{
    requireStaff(u);
    return mutation('entregado',id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u,true);
        estado(p,p.tipo_entrega==='envio'?'enviado':'preparando');vigente(p);
        if(b.mercancia_entregada!==true)throw error('Confirma la entrega de mercancía',400);
        const pagos=await r.lockPayments(db,id);
        exigirLiquidado(saldos(p,pagos));
        const lineas=await r.lockLines(db,p);
        if(await r.one(db,'SELECT id_venta FROM ventas WHERE id_pedido=? FOR UPDATE',[id]))throw error('Ya existe venta asociada');
        const idVenta=await r.insert(db,`INSERT INTO ventas(id_cliente,id_usuario,id_pedido,id_almacen,numero_ticket,subtotal,descuento,
            costo_envio,estado,observaciones) VALUES(?,?,?,?,?,?,?,?,'completada',?)`,
            [p.id_cliente,uid(u),id,p.id_almacen,'PED-'+b.id_operacion.toLowerCase(),p.subtotal,p.descuento,p.costo_envio,
            b.observaciones?.trim()||'Entrega de pedido '+p.numero_pedido]);
        for(const d of lineas)await r.exec(db,`INSERT INTO detalle_ventas(id_venta,id_variante,cantidad,precio_unitario,costo_unitario,descuento)
            VALUES(?,?,?,?,?,0)`,[idVenta,d.id_variante,d.cantidad,d.precio_unitario,d.costo]);
        // Conserva ID, importe, referencia y fecha original; control sigue apuntando al pedido.
        const x=await r.exec(db,"UPDATE pagos SET id_venta=?,id_pedido=NULL WHERE id_pedido=? AND estado='confirmado'",[idVenta,id]);
        if(x.affectedRows!==pagos.filter(q=>q.estado==='confirmado').length)throw error('No se transfirieron todos los pagos');
        await changeReservations(db,p,lineas,u,'consumida',idVenta);
        await r.exec(db,"UPDATE pedidos SET estado='entregado' WHERE id_pedido=?",[id]);
        await r.event(db,id,uid(u),'entregado',b.observaciones?.trim()||null,{id_venta:idVenta,pagos:pagos.filter(q=>q.estado==='confirmado').map(q=>q.id_pago)});
        return id;
    });
};
async function close(db,p,pagos,u,origen,motivo){
    const s=saldos(p,pagos);
    if(s.pendiente>0n)throw error('Resuelve los pagos en revisión antes de cancelar');
    await changeReservations(db,p,await r.lockLines(db,p),u,origen==='vencimiento'?'vencida':'liberada');
    await r.exec(db,"UPDATE pedidos SET estado='cancelado',origen_cancelacion=? WHERE id_pedido=?",[origen,p.id_pedido]);
    await r.event(db,p.id_pedido,uid(u),origen==='vencimiento'?'vencido':'cancelado',motivo,{reembolso_pendiente:m(s.confirmado)});
}
export const cancel=(id,b,u)=>{
    if(!admin(u)&&!r.comprador(u))throw error('Acceso denegado',403);
    return mutation('cancelar',id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,'pendiente','confirmado','preparando');
        const pagos=await r.lockPayments(db,id),s=saldos(p,pagos);
        if(r.comprador(u)&&(p.estado!=='pendiente'||s.confirmado!==0n||s.pendiente!==0n))
            throw error('Este pedido requiere cancelación administrativa');
        await close(db,p,pagos,u,'manual',b.motivo.trim());
        return id;
    });
};
export async function processExpired(limite,u){
    requireAdmin(u);
    const candidatos=await r.expired(limite),procesados=[],omitidos=[],errores=[];
    for(const {id_pedido:id} of candidatos){
        try{
            const listo=await r.transaction(async db=>{
                const p=await r.lockOrder(db,id,u);
                if(!['pendiente','confirmado','preparando'].includes(p.estado)||!Number(p.expiro))return false;
                const pagos=await r.lockPayments(db,id),s=saldos(p,pagos);
                if(s.confirmado>0n||s.pendiente>0n)return false;
                await close(db,p,pagos,u,'vencimiento','Vencimiento del plazo sin pagos recibidos o en revisión');
                return true;
            });
            (listo?procesados:omitidos).push(id);
        }catch(e){
            errores.push({id_pedido:id,mensaje:[400,404,409].includes(e.statusCode)?e.message:'Error interno; revisar logs'});
            if(!e.statusCode||e.statusCode>=500)console.error('Error al vencer pedido',id,e);
        }
    }
    return {procesados,omitidos,errores,para_revision:await r.review(limite)};
}
export const extend=(id,b,u)=>{
    requireAdmin(u);
    return mutation('prorrogar',id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,...estadosAbiertos);
        const s=saldos(p,await r.lockPayments(db,id));
        if(Number(p.expiro)&&p.estado!=='enviado'&&s.confirmado===0n&&s.pendiente===0n)throw error('Pedido sin pago vencido; debe cancelarse o procesarse');
        await r.lockLines(db,p);
        const old=await r.one(db,"SELECT DATE_FORMAT(fecha_vencimiento,'%Y-%m-%d %H:%i:%s') fecha FROM pedidos WHERE id_pedido=?",[id]);
        await r.exec(db,`UPDATE pedidos SET fecha_vencimiento=DATE_ADD(GREATEST(fecha_vencimiento,CURRENT_TIMESTAMP),INTERVAL ? HOUR)
            WHERE id_pedido=?`,[b.horas,id]);
        await r.exec(db,`UPDATE reservas_inventario ri JOIN pedidos p ON p.id_pedido=ri.id_pedido
            SET ri.fecha_vencimiento=p.fecha_vencimiento WHERE ri.id_pedido=? AND ri.estado='activa'`,[id]);
        const nuevo=await r.one(db,"SELECT DATE_FORMAT(fecha_vencimiento,'%Y-%m-%d %H:%i:%s') fecha FROM pedidos WHERE id_pedido=?",[id]);
        await r.event(db,id,uid(u),'prorrogado',b.motivo.trim(),{anterior:old.fecha,nueva:nuevo.fecha,horas:b.horas});
        return id;
    });
};
export const refund=(id,b,u)=>{
    requireAdmin(u);
    return mutation('reembolsar',id,b,u,async db=>{
        const p=await r.lockOrder(db,id,u);estado(p,'cancelado');
        if(b.reembolso_confirmado!==true)throw error('Confirma devolución real de dinero',400);
        unicos(b.reembolsos,'id_pago');
        const pagos=await r.lockPayments(db,id);
        for(const q of b.reembolsos){
            const original=pagos.find(x=>Number(x.id_pago)===q.id_pago);
            if(!original||original.estado!=='confirmado'||c(original.monto)!==c(q.monto))throw error('El reembolso debe ser íntegro por pago confirmado y no reembolsado');
            const metodo=await r.one(db,'SELECT nombre FROM metodos_pago WHERE id_metodo_pago=?',[original.id_metodo_pago]);
            if(normalizar(metodo.nombre)!=='efectivo'&&!q.referencia?.trim())throw error('Indica referencia externa del reembolso',400);
            await r.exec(db,'INSERT INTO reembolsos_pedido(id_pedido,id_pago,id_usuario,monto,referencia) VALUES(?,?,?,?,?)',
                [id,q.id_pago,uid(u),m(c(q.monto)),q.referencia?.trim()||null]);
            await r.exec(db,"UPDATE pagos SET estado='reembolsado' WHERE id_pago=?",[q.id_pago]);
        }
        await r.event(db,id,uid(u),'reembolsado',b.motivo.trim(),{pagos:b.reembolsos.map(x=>x.id_pago)});
        return id;
    });
};
