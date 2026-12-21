import PDFDocument from 'pdfkit';
import * as s from '../services/pedido.service.js';
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e);}};
const ok=(res,data)=>res.json({success:true,data});
const id=req=>Number(req.params.id);
const mutate=(fn,message,modo='normal')=>wrap(async(req,res)=>{
    const r=await (modo==='crear'?fn(req.body,req.usuario):
        modo==='pago'?fn(id(req),Number(req.params.idPago),req.body,req.usuario):fn(id(req),req.body,req.usuario));
    res.status(modo==='crear'&&!r.repetida?201:200).json({success:true,message,repetida:r.repetida,data:r.data});
});
export const listar=wrap(async(req,res)=>res.json({success:true,...await s.list(req.query,req.usuario)}));
export const resumen=wrap(async(req,res)=>ok(res,await s.summary()));
export const consultar=wrap(async(req,res)=>ok(res,await s.detail(id(req),req.usuario)));
export const historialPagos=wrap(async(req,res)=>{const d=await s.detail(id(req),req.usuario);ok(res,{pagos:d.pagos,reembolsos:d.reembolsos,devoluciones:d.devoluciones,total_reembolsado_posventa:d.total_reembolsado_posventa});});
export const obtenerPoliticas=wrap(async(req,res)=>ok(res,await s.policies()));
export const actualizarPoliticas=wrap(async(req,res)=>ok(res,await s.setPolicies(req.body)));
export const crear=mutate(s.create,'Pedido registrado correctamente','crear');
export const registrarPago=mutate(s.addPayment,'Pago registrado; pendiente de verificación');
export const confirmarPago=mutate(s.approvePayment,'Pago confirmado correctamente','pago');
export const rechazarPago=mutate(s.rejectPayment,'Pago rechazado correctamente','pago');
export const confirmar=mutate(s.confirm,'Pedido confirmado correctamente');
export const preparar=mutate(s.prepare,'Pedido en preparación');
export const enviar=mutate(s.ship,'Pedido enviado correctamente');
export const entregar=mutate(s.deliver,'Pedido entregado y convertido en venta');
export const cancelar=mutate(s.cancel,'Pedido cancelado; revisa reembolsos pendientes');
export const prorrogar=mutate(s.extend,'Plazo del pedido extendido');
export const reembolsar=mutate(s.refund,'Reembolso registrado correctamente');
export const vencer=wrap(async(req,res)=>ok(res,await s.processExpired(req.body.limite??50,req.usuario)));
const fecha=v=>v instanceof Date?new Intl.DateTimeFormat('es-MX',{dateStyle:'short',timeStyle:'short',
    timeZone:process.env.TICKET_TIME_ZONE||'America/Mexico_City'}).format(v):String(v);
export const comprobante=wrap(async(req,res)=>{
    const p=await s.detail(id(req),req.usuario);
    const doc=new PDFDocument({size:[226.77,720],margins:{top:14,bottom:14,left:12,right:12}});
    const terminado=new Promise((resolve,reject)=>{
        const chunks=[];doc.on('data',x=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
    });
    try{
        doc.font('Helvetica-Bold').fontSize(14).text("CHINO'S SHOES",{align:'center'});
        doc.font('Helvetica').fontSize(9).text('Comprobante de pedido',{align:'center'}).moveDown();
        doc.text(p.numero_pedido).text('Estado: '+p.estado.toUpperCase())
            .text('Cliente: '+p.cliente).text('Almacén: '+p.almacen)
            .text('Registro: '+fecha(p.fecha_pedido)).text('Plazo: '+fecha(p.fecha_vencimiento))
            .text('Entrega: '+(p.tipo_entrega==='recoger'?'Recoger en tienda':'Envío'));
        if(p.direccion_entrega)doc.text('Dirección: '+p.direccion_entrega);
        doc.moveDown();
        for(const d of p.detalles)doc.font('Helvetica-Bold').text(d.producto+' / '+d.sku).font('Helvetica')
            .text('Talla '+d.talla+' '+d.sistema+' / '+d.color)
            .text(d.cantidad+' x $'+d.precio_unitario+' = $'+d.subtotal).moveDown(.5);
        doc.text('Subtotal: $'+p.subtotal).text('Descuento: $'+p.descuento).text('Envío: $'+p.costo_envio)
            .font('Helvetica-Bold').text('Total: $'+p.total+' MXN').font('Helvetica')
            .text('Pagos confirmados: $'+p.total_pagado).text('Pagos en revisión: $'+p.pago_en_revision)
            .text('Saldo: $'+p.saldo_pendiente).text('Reembolsado: $'+p.total_reembolsado)
            .text('Reembolso pendiente: $'+p.reembolso_pendiente).moveDown();
        for(const x of p.pagos)doc.text(x.metodo_pago+' | $'+x.monto+' | '+x.estado+' | '+fecha(x.fecha_pago));
        if(p.numero_ticket)doc.moveDown().text('Venta: '+p.numero_ticket).text('Devuelto posventa: $'+p.total_reembolsado_posventa).text('Venta neta: $'+p.total_neto_venta);
        doc.moveDown().fontSize(8).text('Comprobante interno; no es factura fiscal.',{align:'center'});doc.end();
        const buffer=await terminado;
        res.setHeader('Content-Type','application/pdf');res.setHeader('Cache-Control','private, no-store');
        res.setHeader('Content-Disposition','attachment; filename="pedido-'+p.id_pedido+'.pdf"');res.send(buffer);
    }catch(e){terminado.catch(()=>{});doc.destroy();throw e;}
});
