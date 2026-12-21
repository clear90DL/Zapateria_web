import * as r from '../repositories/apartado.repository.js';
import {error,centavos as c,moneda as m,minimo,presupuesto,saldo,exigirAbono,unicos} from './apartado.dominio.js';
export {detail,list,summary,policies,setPolicies} from '../repositories/apartado.repository.js';
const userId=u=>u.id_usuario;
const requireState=(a,...estados)=>{if(!estados.includes(a.estado)) throw error('Estado del apartado no permite esta operación');};
const vigente=a=>{if(Number(a.expiro)) throw error('Apartado vencido; requiere revisión o procesamiento de vencimiento');};
const mutation=async(accion,id,b,u,fn)=>{
    const resultado=await r.transaction(async db=>{
        const op=await r.claim(db,accion,id,b,userId(u));
        if(op.id!==null) return {id:op.id,repetida:true};
        const target=await fn(db);
        await r.complete(db,op.op,target);
        return {id:target,repetida:false};
    });
    return {data:await r.detail(resultado.id),repetida:resultado.repetida};
};
async function payment(db,id,p,u){
    const metodo=await r.one(db,'SELECT * FROM metodos_pago WHERE id_metodo_pago=? FOR UPDATE',[p.id_metodo_pago]);
    if(!metodo||!Number(metodo.estado)) throw error('Método de pago inválido o inactivo');
    if(p.confirmado!==true) throw error('Confirma que el dinero fue recibido',400);
    if(metodo.nombre.trim().toLowerCase()!=='efectivo'&&!p.referencia?.trim())
        throw error('El pago no efectivo requiere referencia externa',400);
    return r.insert(db,`INSERT INTO pagos_apartados(id_apartado,id_metodo_pago,id_usuario,monto,referencia,estado)
        VALUES(?,?,?,?,?,'confirmado')`,[id,p.id_metodo_pago,userId(u),m(c(p.monto)),p.referencia?.trim()||null]);
}
export const create=(b,u)=>mutation('crear',null,b,u,async db=>{
    await r.lockWarehouse(db,b.id_almacen,true);
    const politica=await r.policies(db,true);
    const cliente=await r.one(db,'SELECT id_cliente,estado FROM clientes WHERE id_cliente=? FOR UPDATE',[b.id_cliente]);
    if(!cliente||cliente.estado!=='activo') throw error('Cliente inexistente o inactivo');
    unicos(b.detalles,'id_variante');
    const lineas=[];
    for(const d of [...b.detalles].sort((a,z)=>a.id_variante-z.id_variante)){
        const v=await r.one(db,`SELECT pv.precio_venta,pv.estado,p.estado estado_producto FROM producto_variantes pv
            JOIN productos p ON p.id_producto=pv.id_producto WHERE pv.id_variante=? FOR UPDATE`,[d.id_variante]);
        if(!v||v.estado!=='activo'||v.estado_producto!=='activo') throw error('Variante o producto inactivo: '+d.id_variante);
        const inv=await r.one(db,'SELECT * FROM inventario WHERE id_almacen=? AND id_variante=? FOR UPDATE',[b.id_almacen,d.id_variante]);
        if(!inv||Number(inv.stock_disponible)<d.cantidad) throw error('Stock insuficiente para variante '+d.id_variante);
        lineas.push({...d,precio_venta:v.precio_venta,inv});
    }
    const {subtotal,descuento,total}=presupuesto(lineas,b.descuento);
    // Descuento manual reservado al administrador.
    if(descuento>0n&&u.rol!=='Administrador') throw error('Solo el administrador puede aplicar descuento',403);
    const anticipo=c(b.anticipo.monto);
    exigirAbono(anticipo,total,minimo(total,politica.anticipo_minimo_pct));
    const estado=anticipo===total?'liquidado':'activo';
    const id=await r.insert(db,`INSERT INTO apartados(id_cliente,id_usuario,id_almacen,numero_apartado,fecha_vencimiento,subtotal,descuento,estado)
        VALUES(?,?,?,?,DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? DAY),?,?,?)`,
        [b.id_cliente,userId(u),b.id_almacen,'APT-'+b.id_operacion.toLowerCase(),politica.plazo_dias,m(subtotal),m(descuento),estado]);
    for(const l of lineas){
        await r.exec(db,`INSERT INTO detalle_apartados(id_apartado,id_variante,cantidad,precio_unitario) VALUES(?,?,?,?)`,
            [id,l.id_variante,l.cantidad,l.precio_venta]);
        const idReserva=await r.insert(db,`INSERT INTO reservas_inventario
            (id_inventario,id_variante,id_almacen,id_apartado,cantidad,fecha_vencimiento)
            SELECT ?,?,?,id_apartado,?,fecha_vencimiento FROM apartados WHERE id_apartado=?`,
            [l.inv.id_inventario,l.id_variante,b.id_almacen,l.cantidad,id]);
        await r.movement(db,l.inv,{id_reserva:idReserva,id_apartado:id,cantidad:l.cantidad},userId(u),'reserva');
    }
    const idPago=await payment(db,id,b.anticipo,u);
    await r.event(db,id,userId(u),'creado',null,{...politica,id_pago_apartado:idPago,anticipo:m(anticipo)});
    return id;
});
export const addPayment=(id,b,u)=>mutation('abonar',id,b,u,async db=>{
    const a=await r.lockApartado(db,id);
    requireState(a,'activo');vigente(a);
    const pagos=await r.lockPayments(db,id);
    if(pagos.some(p=>p.estado!=='confirmado')) throw error('Hay pagos no confirmados o reembolsados; revisa el historial');
    const s=saldo(a,pagos),monto=c(b.pago.monto);
    exigirAbono(monto,s.pendiente);
    const pago=await payment(db,id,b.pago,u);
    if(monto===s.pendiente) await r.exec(db,"UPDATE apartados SET estado='liquidado' WHERE id_apartado=?",[id]);
    await r.event(db,id,userId(u),'abono',null,{id_pago_apartado:pago,monto:m(monto)});
    return id;
});
async function changeReservations(db,a,lineas,u,estado,idVenta=null){
    for(const l of lineas){
        const res=l.reserva;
        const antes=await r.inventory(db,res.id_inventario);
        if(!antes||antes.id_variante!==l.id_variante||antes.id_almacen!==a.id_almacen||
            Number(antes.stock_reservado)<l.cantidad) throw error('Contador de inventario inconsistente');
        const resultado=await r.exec(db,'UPDATE reservas_inventario SET estado=? WHERE id_reserva=? AND estado=\'activa\'',[estado,res.id_reserva]);
        if(resultado.affectedRows!==1) throw error('Reserva ya finalizada');
        await r.movement(db,antes,res,userId(u),estado==='consumida'?'consumo_reserva':'liberacion_reserva',idVenta);
    }
}
export const convert=(id,b,u)=>mutation('convertir',id,b,u,async db=>{
    const a=await r.lockApartado(db,id,true);
    requireState(a,'liquidado');vigente(a);
    if(b.mercancia_entregada!==true) throw error('Confirma la entrega de mercancía',400);
    const pagos=await r.lockPayments(db,id);
    if(!pagos.length||pagos.some(p=>p.estado!=='confirmado')||saldo(a,pagos).pendiente!==0n)
        throw error('El apartado no está completamente liquidado');
    const lineas=await r.lockLines(db,a);
    if(await r.one(db,'SELECT id_venta FROM ventas WHERE id_apartado=? FOR UPDATE',[id])) throw error('Ya existe una venta asociada');
    const idVenta=await r.insert(db,`INSERT INTO ventas
        (id_cliente,id_usuario,id_apartado,id_almacen,numero_ticket,subtotal,descuento,costo_envio,estado,observaciones)
        VALUES(?,?,?,?,?,?,?,0,'completada',?)`,
        [a.id_cliente,userId(u),id,a.id_almacen,'APT-'+b.id_operacion.toLowerCase(),a.subtotal,a.descuento,b.observaciones?.trim()||'Conversión de apartado '+a.numero_apartado]);
    for(const l of lineas) await r.exec(db,`INSERT INTO detalle_ventas
        (id_venta,id_variante,cantidad,precio_unitario,costo_unitario,descuento) VALUES(?,?,?,?,?,0)`,
        [idVenta,l.id_variante,l.cantidad,l.precio_unitario,l.costo]);
    // Copiar la fecha original en SQL; no cobrar nuevamente ni alterar los abonos.
    await r.exec(db,`INSERT INTO pagos(id_venta,id_metodo_pago,referencia,monto,fecha_pago,estado,id_pago_apartado)
        SELECT ?,id_metodo_pago,referencia,monto,fecha_pago,'confirmado',id_pago_apartado
        FROM pagos_apartados WHERE id_apartado=? AND estado='confirmado'`,[idVenta,id]);
    await changeReservations(db,a,lineas,u,'consumida',idVenta);
    await r.exec(db,"UPDATE apartados SET estado='convertido_venta' WHERE id_apartado=?",[id]);
    await r.event(db,id,userId(u),'convertido',b.observaciones?.trim()||null,{id_venta:idVenta});
    return id;
});
async function close(db,a,u,estado,motivo){
    const pagos=await r.lockPayments(db,a.id_apartado);
    if(pagos.some(p=>p.estado!=='confirmado')) throw error('Historial de pagos inconsistente');
    const s=saldo(a,pagos),lineas=await r.lockLines(db,a);
    await changeReservations(db,a,lineas,u,estado==='vencido'?'vencida':'liberada');
    await r.exec(db,'UPDATE apartados SET estado=? WHERE id_apartado=?',[estado,a.id_apartado]);
    await r.event(db,a.id_apartado,userId(u),estado,motivo,{reembolso_pendiente:m(s.confirmados)});
}
export const cancel=(id,b,u)=>mutation('cancelar',id,b,u,async db=>{
    const a=await r.lockApartado(db,id);requireState(a,'activo','liquidado');
    await close(db,a,u,'cancelado',b.motivo.trim());return id;
});
export async function processExpired(limite,u){
    const candidatos=await r.expired(limite);
    const procesados=[],omitidos=[],errores=[];
    // Una transacción por apartado; nunca se liberan liquidados.
    for(const {id_apartado:id} of candidatos){
        try{
            const ok=await r.transaction(async db=>{
                const a=await r.lockApartado(db,id);
                if(a.estado!=='activo'||!Number(a.expiro)) return false;
                // Proteger también un liquidado por datos históricos inconsistentes.
                const pagos=await r.lockPayments(db,id);
                if(saldo(a,pagos).pendiente===0n) throw error('Importe liquidado requiere revisión');
                await close(db,a,u,'vencido','Vencimiento del plazo');
                return true;
            });
            (ok?procesados:omitidos).push(id);
        }catch(e){
            errores.push({id_apartado:id,mensaje:[400,404,409].includes(e.statusCode)?e.message:'Error interno; revisar logs del servidor'});
            if(!e.statusCode||e.statusCode>=500) console.error('Error al vencer apartado',id,e);
        }
    }
    return {procesados,omitidos,errores};
}
export const extend=(id,b,u)=>mutation('prorrogar',id,b,u,async db=>{
    const a=await r.lockApartado(db,id);
    requireState(a,'activo','liquidado');
    // Si quedó liquidado fuera de plazo, se conserva el producto y se reprograma.
    // Un activo expirado no revive: se procesa o cancela.
    if(a.estado==='activo') vigente(a);
    await r.lockLines(db,a);
    const previo=await r.one(db,'SELECT DATE_FORMAT(fecha_vencimiento,\'%Y-%m-%d %H:%i:%s\') fecha FROM apartados WHERE id_apartado=?',[id]);
    await r.exec(db,`UPDATE apartados SET fecha_vencimiento=DATE_ADD(GREATEST(fecha_vencimiento,CURRENT_TIMESTAMP), INTERVAL ? DAY)
        WHERE id_apartado=?`,[b.dias,id]);
    await r.exec(db,`UPDATE reservas_inventario ri JOIN apartados a ON a.id_apartado=ri.id_apartado
        SET ri.fecha_vencimiento=a.fecha_vencimiento WHERE ri.id_apartado=? AND ri.estado='activa'`,[id]);
    // No cambia estado de reserva, por lo tanto los triggers no alteran stock.
    const nuevo=await r.one(db,'SELECT DATE_FORMAT(fecha_vencimiento,\'%Y-%m-%d %H:%i:%s\') fecha FROM apartados WHERE id_apartado=?',[id]);
    await r.event(db,id,userId(u),'prorrogado',b.motivo.trim(),{anterior:previo.fecha,nueva:nuevo.fecha,dias:b.dias});
    return id;
});
export const refund=(id,b,u)=>mutation('reembolsar',id,b,u,async db=>{
    const a=await r.lockApartado(db,id);
    requireState(a,'cancelado','vencido');
    if(b.reembolso_confirmado!==true) throw error('Confirma que el dinero ya se devolvió',400);
    unicos(b.reembolsos,'id_pago_apartado');
    const pagos=await r.lockPayments(db,id);
    for(const p of b.reembolsos){
        const original=pagos.find(x=>Number(x.id_pago_apartado)===p.id_pago_apartado);
        if(!original||original.estado!=='confirmado'||c(original.monto)!==c(p.monto))
            throw error('El reembolso debe corresponder al importe íntegro de un abono confirmado y no reembolsado');
        const metodo=await r.one(db,'SELECT nombre FROM metodos_pago WHERE id_metodo_pago=?',[original.id_metodo_pago]);
        if(metodo.nombre.trim().toLowerCase()!=='efectivo'&&!p.referencia?.trim())
            throw error('Indica referencia del reembolso externo',400);
        await r.exec(db,`INSERT INTO reembolsos_apartado(id_apartado,id_pago_apartado,id_usuario,monto,referencia)
            VALUES(?,?,?,?,?)`,[id,p.id_pago_apartado,userId(u),m(c(p.monto)),p.referencia?.trim()||null]);
        await r.exec(db,"UPDATE pagos_apartados SET estado='reembolsado' WHERE id_pago_apartado=?",[p.id_pago_apartado]);
    }
    await r.event(db,id,userId(u),'reembolsado',b.motivo.trim(),{pagos:b.reembolsos.map(p=>p.id_pago_apartado)});
    return id;
});
