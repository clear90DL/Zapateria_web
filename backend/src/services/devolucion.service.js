import * as repo from '../repositories/devolucion.repository.js';

const error = repo.crearError;
const MAX = 999999999999n; // DECIMAL(12,2)
export const centavos = valor => {
    if (!['string','number'].includes(typeof valor) || !/^\d{1,10}(\.\d{1,2})?$/.test(String(valor)))
        throw error('Importe monetario inválido',400);
    const [e,d='']=String(valor).split('.');
    return BigInt(e)*100n+BigInt(d.padEnd(2,'0'));
};
export const moneda = n => {
    if(n<0n||n>MAX) throw error('Importe fuera del rango permitido',409);
    return String(n/100n)+'.'+String(n%100n).padStart(2,'0');
};
const sum = valores => valores.reduce((a,b)=>a+b,0n);

// Distribución exacta del descuento global por mayor residuo;
// empate: menor id_detalle_venta. El precio y subtotal son históricos.
export const allocateDiscount = (venta,detalles) => {
    const bruto=centavos(venta.subtotal), descuento=centavos(venta.descuento), total=centavos(venta.total);
    if(centavos(venta.costo_envio)!==0n || descuento>bruto || total!==bruto-descuento)
        throw error('La venta no tiene importes compatibles con una devolución POS',409);
    if(!detalles.length) throw error('Venta sin detalles',409);
    const lineas=detalles.map(d=>{
        const subtotal=centavos(d.subtotal);
        if(!Number.isSafeInteger(Number(d.cantidad)) || Number(d.cantidad)<1 ||
            centavos(d.precio_unitario)*BigInt(d.cantidad)-centavos(d.descuento)!==subtotal)
            throw error('Detalle original inconsistente',409);
        return {...d,id_detalle_venta:Number(d.id_detalle_venta),cantidad:Number(d.cantidad),subtotalCent:subtotal};
    });
    if(sum(lineas.map(d=>d.subtotalCent))!==bruto || bruto<=0n || total<=0n)
        throw error('Los detalles no coinciden con la venta original',409);
    for(const l of lineas) {
        l.descuentoCent=descuento*l.subtotalCent/bruto;
        l.residuo=descuento*l.subtotalCent%bruto;
    }
    let sobrante=descuento-sum(lineas.map(l=>l.descuentoCent));
    const orden=[...lineas].sort((a,b)=>a.residuo===b.residuo ? a.id_detalle_venta-b.id_detalle_venta : (a.residuo>b.residuo?-1:1));
    for(const l of orden) {
        if(sobrante===0n) break;
        l.descuentoCent+=1n; sobrante-=1n;
    }
    return lineas.map(l=>({...l,neto:l.subtotalCent-l.descuentoCent}));
};

// Importe de un tramo de unidades. Se calcula por diferencia acumulada,
// de modo que todas las devoluciones parciales sumen exactamente el importe neto.
export const refundChunk = (neto,vendidas,aprobadas,cantidad) => {
    if(![vendidas,aprobadas,cantidad].every(Number.isSafeInteger) ||
        vendidas<=0||aprobadas<0||cantidad<=0||aprobadas+cantidad>vendidas)
        throw error('Cantidad de devolución supera las unidades disponibles',409);
    const acumulado=q=>neto*BigInt(q)/BigInt(vendidas);
    const importe=acumulado(aprobadas+cantidad)-acumulado(aprobadas);
    const base=importe/BigInt(cantidad), ajuste=importe%BigInt(cantidad);
    return {importe, monto_unitario:moneda(base), ajuste_redondeo:moneda(ajuste)};
};

const assertPOS = venta => {
    if(venta.estado!=='completada') throw error('Solo se pueden devolver ventas completadas',409);
    if(venta.id_pedido!==null || venta.id_apartado!==null)
        throw error('Esta versión solo admite devoluciones de ventas presenciales',409);
};

// Todas las devoluciones de una venta se serializan bajo los mismos bloqueos.
const loadContext = async (db,idVenta) => {
    const venta=await repo.lockSale(db,idVenta);
    assertPOS(venta);
    const lineas=allocateDiscount(venta,await repo.lockSaleDetails(db,idVenta));
    const historial=await repo.lockReturns(db,idVenta);
    const fondos=await repo.lockPayments(db,idVenta);
    const pendientes=historial.cabeceras.filter(d=>d.estado==='pendiente');
    if(pendientes.length>1) throw error('Hay más de una solicitud pendiente para esta venta; revisa el historial',409);

    const aprobadas=historial.cabeceras.filter(d=>d.estado==='aprobada');
    let totalAprobado=0n;
    const detallesAprobados=historial.detalles.filter(d=>d.estado==='aprobada');
    for(const d of aprobadas) {
        const monto=sum(detallesAprobados.filter(l=>l.id_devolucion===d.id_devolucion).map(l=>centavos(l.subtotal)));
        if(monto!==centavos(d.total_devolucion)) throw error('Devolución histórica inconsistente',409);
        totalAprobado+=monto;
    }

    const mapa=new Map();
    for(const l of lineas) {
        const previos=detallesAprobados.filter(d=>Number(d.id_detalle_venta)===l.id_detalle_venta);
        const usadas=previos.reduce((a,d)=>a+Number(d.cantidad),0);
        if(!Number.isSafeInteger(usadas)||usadas<0||usadas>l.cantidad)
            throw error('Las devoluciones históricas exceden la cantidad vendida',409);
        const importePrevio=sum(previos.map(d=>centavos(d.subtotal)));
        if(importePrevio!==l.neto*BigInt(usadas)/BigInt(l.cantidad))
            throw error('El historial de reembolsos de la línea no coincide con la distribución',409);
        const pendientesLinea=historial.detalles.filter(d=>d.estado==='pendiente'&&Number(d.id_detalle_venta)===l.id_detalle_venta);
        const reservadas=pendientesLinea.reduce((a,d)=>a+Number(d.cantidad),0);
        if(usadas+reservadas>l.cantidad) throw error('Las solicitudes pendientes exceden la cantidad vendida',409);
        mapa.set(l.id_detalle_venta,{...l,usadas,reservadas,importePrevio});
    }

    const pagos=new Map();
    if(!fondos.pagos.length || sum(fondos.pagos.map(p=>centavos(p.monto)))!==centavos(venta.total))
        throw error('Los pagos originales no coinciden con la venta',409);
    if(fondos.reembolsos.some(r=>r.estado!=='aprobada')) throw error('Hay reembolsos sin una devolución aprobada',409);
    if(sum(fondos.reembolsos.map(r=>centavos(r.monto)))!==totalAprobado)
        throw error('El historial de pagos reembolsados no coincide con las devoluciones',409);
    for(const p of fondos.pagos) {
        const importe=centavos(p.monto);
        const devuelto=sum(fondos.reembolsos.filter(r=>r.id_pago===p.id_pago).map(r=>centavos(r.monto)));
        if(importe<=0n||devuelto>importe||p.estado!==(devuelto===importe?'reembolsado':'confirmado'))
            throw error('El estado o saldo del pago '+p.id_pago+' no permite devolver',409);
        pagos.set(Number(p.id_pago),{...p,devuelto,saldo:importe-devuelto});
    }
    return {venta,mapa,historial,pendientes,pagos,totalAprobado};
};

export const getReturns = filtros=>repo.findAll(filtros);
export const getSummary = ()=>repo.getSummary();
export const getReturn = id=>repo.transaction(async db=>{
    const r=await repo.findById(id,db);
    if(!r) throw error('Devolución no encontrada',404);
    return r;
});

export const getEligible = id=>repo.transaction(async db=>{
    const ctx=await loadContext(db,id);
    return {
        id_venta:ctx.venta.id_venta,numero_ticket:ctx.venta.numero_ticket,total_venta:ctx.venta.total,
        total_devuelto:moneda(ctx.totalAprobado),solicitud_pendiente:ctx.pendientes.length?ctx.pendientes[0].id_devolucion:null,
        detalles:[...ctx.mapa.values()].map(l=>({
            id_detalle_venta:l.id_detalle_venta,id_variante:l.id_variante,producto:l.producto,sku:l.sku,
            talla:l.talla,sistema:l.sistema,color:l.color,cantidad_vendida:l.cantidad,cantidad_devuelta:l.usadas,
            cantidad_pendiente:l.reservadas,cantidad_disponible:l.cantidad-l.usadas-l.reservadas,
            precio_unitario:l.precio_unitario,importe_neto:moneda(l.neto),
            importe_devuelto:moneda(l.importePrevio),
            importe_disponible:moneda(l.neto-l.neto*BigInt(l.usadas+l.reservadas)/BigInt(l.cantidad))
        })),
        pagos:[...ctx.pagos.values()].map(p=>({
            id_pago:p.id_pago,metodo_pago:p.metodo_pago,monto:p.monto,estado:p.estado,
            monto_reembolsado:moneda(p.devuelto),saldo_reembolsable:moneda(p.saldo)
        }))
    };
});

export const createReturn = async (datos,usuario)=>{
    const numero='DEV-'+datos.id_operacion.toLowerCase();
    try {
        return await repo.transaction(async db=>{
            const ctx=await loadContext(db,Number(datos.id_venta));
            if(ctx.historial.cabeceras.some(d=>d.numero_devolucion===numero))
                throw error('Operación de devolución ya registrada: '+numero,409);
            if(ctx.pendientes.length) throw error('Resuelve la devolución pendiente de esta venta antes de crear otra',409);
            const vistos=new Set(), detalles=[];
            for(const d of datos.detalles) {
                const id=Number(d.id_detalle_venta), cantidad=Number(d.cantidad);
                if(vistos.has(id)) throw error('No se permiten detalles de venta repetidos',400);
                vistos.add(id);
                const l=ctx.mapa.get(id);
                if(!l) throw error('El detalle '+id+' no pertenece a la venta',409);
                const calc=refundChunk(l.neto,l.cantidad,l.usadas,cantidad);
                detalles.push({...calc,id_detalle_venta:id,cantidad,reingresa_inventario:d.reingresa_inventario,motivo:d.motivo?.trim()||null});
            }
            const total=sum(detalles.map(d=>d.importe));
            const idDev=await repo.insertReturn(db,{
                id_venta:ctx.venta.id_venta,id_usuario:usuario.id_usuario,numero_devolucion:numero,
                motivo:datos.motivo.trim(),total_devolucion:moneda(total)
            });
            for(const d of detalles) await repo.insertDetail(db,idDev,ctx.venta.id_venta,d);
            const resultado=await repo.findById(idDev,db);
            if(!resultado) throw error('No se pudo consultar la devolución',500);
            return resultado;
        });
    } catch(e) {
        if(e.code==='ER_DUP_ENTRY') throw error('Operación de devolución duplicada. Consulta '+numero,409);
        throw e;
    }
};

const checkApprover = usuario => {
    if(usuario.rol!=='Administrador') throw error('Solo un administrador puede resolver devoluciones',403);
};

export const approveReturn = (idDev,datos,usuario)=>repo.transaction(async db=>{
    checkApprover(usuario);
    const idVenta=await repo.findSaleId(db,idDev);
    const ctx=await loadContext(db,idVenta);
    const dev=ctx.historial.cabeceras.find(d=>Number(d.id_devolucion)===idDev);
    if(!dev||dev.estado!=='pendiente') throw error('Solo se pueden aprobar devoluciones pendientes',409);
    if(datos.mercancia_recibida!==true) throw error('Debes confirmar la recepción de mercancía',400);
    const detalles=ctx.historial.detalles.filter(d=>Number(d.id_devolucion)===idDev);
    if(!detalles.length) throw error('Devolución sin detalles',409);

    const montoTotal=centavos(dev.total_devolucion);
    const inventario=new Map();
    let total=0n;
    for(const d of detalles) {
        const l=ctx.mapa.get(Number(d.id_detalle_venta));
        if(!l||![0,1].includes(Number(d.reingresa_inventario))) throw error('Detalle de devolución inválido',409);
        const cantidad=Number(d.cantidad), calc=refundChunk(l.neto,l.cantidad,l.usadas,cantidad);
        if(calc.importe!==centavos(d.subtotal) || calc.monto_unitario!==moneda(centavos(d.monto_unitario)) ||
            calc.ajuste_redondeo!==moneda(centavos(d.ajuste_redondeo))) throw error('Importe pendiente inconsistente',409);
        total+=calc.importe;
        if(Number(d.reingresa_inventario)===1)
            inventario.set(Number(l.id_variante),(inventario.get(Number(l.id_variante))||0)+cantidad);
    }
    if(total!==montoTotal) throw error('El total de devolución no coincide con sus detalles',409);
    if(total>0n && datos.reembolso_confirmado!==true)
        throw error('Confirma que los reembolsos se realizaron fuera del sistema',400);

    const vistos=new Set(), reembolsos=[];
    for(const p of datos.reembolsos) {
        const id=Number(p.id_pago), pago=ctx.pagos.get(id), monto=centavos(p.monto);
        if(vistos.has(id)) throw error('Agrupa los importes por pago original',400);
        vistos.add(id);
        if(!pago || pago.estado!=='confirmado' || monto<=0n || monto>pago.saldo)
            throw error('Importe superior al saldo reembolsable o pago no válido: '+id,409);
        if(pago.metodo_pago.trim().toLowerCase()!=='efectivo' && !p.referencia?.trim())
            throw error('El reembolso no efectivo requiere referencia externa',400);
        reembolsos.push({id_pago:id,importe:monto,monto:moneda(monto),referencia:p.referencia?.trim()||null,saldo:pago.saldo});
    }
    if(sum(reembolsos.map(p=>p.importe))!==total)
        throw error('La suma de los reembolsos debe coincidir con '+moneda(total),400);

    for(const p of reembolsos.sort((a,b)=>a.id_pago-b.id_pago)) {
        await repo.insertRefund(db,idDev,idVenta,usuario.id_usuario,p);
        // Un pago parcialmente reembolsado conserva estado confirmado.
        if(p.importe===p.saldo) await repo.markPaymentRefunded(db,p.id_pago);
    }
    for(const [idVariante,cantidad] of [...inventario].sort((a,b)=>a[0]-b[0])) {
        await repo.restoreStock(db,{idVariante,idAlmacen:ctx.venta.id_almacen,cantidad,
            idVenta,idDev,idUsuario:usuario.id_usuario,numero:dev.numero_devolucion});
    }
    await repo.resolveReturn(db,idDev,'aprobada',usuario.id_usuario,datos.observaciones?.trim()||'Mercancía recibida y reembolso verificado');
    const resultado=await repo.findById(idDev,db);
    if(!resultado) throw error('No se pudo consultar la devolución resuelta',500);
    return resultado;
});

export const rejectReturn = (idDev,datos,usuario)=>repo.transaction(async db=>{
    checkApprover(usuario);
    const idVenta=await repo.findSaleId(db,idDev);
    await repo.lockSale(db,idVenta);
    const historial=await repo.lockReturns(db,idVenta);
    const dev=historial.cabeceras.find(d=>Number(d.id_devolucion)===idDev);
    if(!dev||dev.estado!=='pendiente') throw error('Solo se pueden rechazar devoluciones pendientes',409);
    await repo.resolveReturn(db,idDev,'rechazada',usuario.id_usuario,datos.motivo.trim());
    const resultado=await repo.findById(idDev,db);
    if(!resultado) throw error('No se pudo consultar la devolución resuelta',500);
    return resultado;
});
