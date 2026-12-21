import PDFDocument from 'pdfkit';
import * as s from '../services/apartado.service.js';
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e);}};
const ok=(res,data)=>res.json({success:true,data});
const id=req=>Number(req.params.id);
export const listar=wrap(async(req,res)=>res.json({success:true,...await s.list(req.query)}));
export const resumen=wrap(async(req,res)=>ok(res,await s.summary()));
export const consultar=wrap(async(req,res)=>ok(res,await s.detail(id(req))));
export const historial=wrap(async(req,res)=>{const d=await s.detail(id(req));ok(res,{pagos:d.pagos,reembolsos:d.reembolsos,devoluciones:d.devoluciones,total_reembolsado_posventa:d.total_reembolsado_posventa});});
export const obtenerPoliticas=wrap(async(req,res)=>ok(res,await s.policies()));
export const actualizarPoliticas=wrap(async(req,res)=>ok(res,await s.setPolicies(req.body)));
const mutate=(fn,message,create=false)=>wrap(async(req,res)=>{
    const r=await (create?fn(req.body,req.usuario):fn(id(req),req.body,req.usuario));
    return res.status(create&&!r.repetida?201:200).json({success:true,message,repetida:r.repetida,data:r.data});
});
export const crear=mutate(s.create,'Apartado registrado correctamente',true);
export const abonar=mutate(s.addPayment,'Abono registrado correctamente');
export const convertir=mutate(s.convert,'Apartado convertido en venta correctamente');
export const cancelar=mutate(s.cancel,'Apartado cancelado; revisa los reembolsos pendientes');
export const prorrogar=mutate(s.extend,'Plazo extendido correctamente');
export const reembolsar=mutate(s.refund,'Reembolso registrado correctamente');
export const vencer=wrap(async(req,res)=>ok(res,await s.processExpired(req.body.limite??50,req.usuario)));
const fecha=v=>v instanceof Date?new Intl.DateTimeFormat('es-MX',{
    dateStyle:'short',timeStyle:'short',timeZone:process.env.TICKET_TIME_ZONE||'America/Mexico_City'}).format(v):String(v);
export const comprobante=wrap(async(req,res)=>{
    const d=await s.detail(id(req));
    const doc=new PDFDocument({size:[226.77,720],margins:{top:14,bottom:14,left:12,right:12}});
    const terminado=new Promise((resolve,reject)=>{
        const chunks=[];doc.on('data',x=>chunks.push(x));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
    });
    try{
        doc.font('Helvetica-Bold').fontSize(14).text("CHINO'S SHOES",{align:'center'});
        doc.font('Helvetica').fontSize(9).text('Comprobante de apartado',{align:'center'}).moveDown();
        doc.text(d.numero_apartado).text('Estado: '+d.estado.toUpperCase())
            .text('Cliente: '+d.cliente).text('Almacén: '+d.almacen)
            .text('Registro: '+fecha(d.fecha_apartado)).text('Vencimiento: '+fecha(d.fecha_vencimiento)).moveDown();
        for(const l of d.detalles) doc.font('Helvetica-Bold').text(l.producto+' / '+l.sku)
            .font('Helvetica').text('Talla '+l.talla+' '+l.sistema+' / '+l.color)
            .text(l.cantidad+' x $'+l.precio_unitario+' = $'+l.subtotal).moveDown(0.5);
        doc.text('Subtotal: $'+d.subtotal).text('Descuento: $'+d.descuento)
            .font('Helvetica-Bold').text('Total: $'+d.total+' MXN')
            .font('Helvetica').text('Abonos confirmados: $'+d.total_abonado)
            .text('Saldo por pagar: $'+d.saldo_pendiente)
            .text('Reembolsado: $'+d.total_reembolsado).text('Reembolso pendiente: $'+d.reembolso_pendiente).moveDown();
        for(const p of d.pagos) doc.text(p.metodo_pago+' | $'+p.monto+' | '+p.estado+' | '+fecha(p.fecha_pago));
        if(d.numero_ticket)doc.moveDown().text('Venta: '+d.numero_ticket).text('Devuelto posventa: $'+d.total_reembolsado_posventa).text('Venta neta: $'+d.total_neto_venta);
        doc.moveDown().fontSize(8).text('Comprobante interno; no es factura fiscal.',{align:'center'});
        doc.end();
        const buffer=await terminado;
        res.setHeader('Content-Type','application/pdf');
        res.setHeader('Content-Disposition','attachment; filename="apartado-'+d.id_apartado+'.pdf"');
        res.setHeader('Cache-Control','private, no-store');res.send(buffer);
    }catch(e){terminado.catch(()=>{});doc.destroy();throw e;}
});
