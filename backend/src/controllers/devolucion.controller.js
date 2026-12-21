import PDFDocument from 'pdfkit';
import * as service from '../services/devolucion.service.js';

export const listarDevoluciones=async(req,res,next)=>{
    try {
        const r=await service.getReturns({
            buscar:req.query.buscar||'',estado:req.query.estado,id_venta:req.query.id_venta,
            pagina:Number(req.query.pagina||1),limite:Number(req.query.limite||10)
        });
        res.json({success:true,data:r.devoluciones,paginacion:r.paginacion});
    } catch(e){next(e);}
};
export const obtenerResumen=async(req,res,next)=>{
    try {res.json({success:true,data:await service.getSummary()});}catch(e){next(e);}
};
export const obtenerDevolucion=async(req,res,next)=>{
    try {res.json({success:true,data:await service.getReturn(Number(req.params.id))});}catch(e){next(e);}
};
export const consultarVenta=async(req,res,next)=>{
    try {res.json({success:true,data:await service.getEligible(Number(req.params.id))});}catch(e){next(e);}
};
export const registrarDevolucion=async(req,res,next)=>{
    try {res.status(201).json({success:true,message:'Devolución registrada correctamente',data:await service.createReturn(req.body,req.usuario)});}catch(e){next(e);}
};
export const aprobarDevolucion=async(req,res,next)=>{
    try {res.json({success:true,message:'Devolución aprobada correctamente',data:await service.approveReturn(Number(req.params.id),req.body,req.usuario)});}catch(e){next(e);}
};
export const rechazarDevolucion=async(req,res,next)=>{
    try {res.json({success:true,message:'Devolución rechazada correctamente',data:await service.rejectReturn(Number(req.params.id),req.body,req.usuario)});}catch(e){next(e);}
};

const fecha=valor=>valor instanceof Date?new Intl.DateTimeFormat('es-MX',{
    dateStyle:'short',timeStyle:'short',timeZone:process.env.TICKET_TIME_ZONE||'America/Mexico_City'
}).format(valor):String(valor);
const comprobante=async d=>{
    const doc=new PDFDocument({size:[226.77,720],margins:{top:14,bottom:14,left:12,right:12},
        info:{Title:'Devolución '+d.numero_devolucion,Author:"CHINO'S SHOES"}});
    const terminado=new Promise((resolve,reject)=>{
        const chunks=[];doc.on('data',c=>chunks.push(c));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
    });
    try {
        doc.font('Helvetica-Bold').fontSize(14).text("CHINO'S SHOES",{align:'center'});
        doc.font('Helvetica').fontSize(9).text('Comprobante de devolución',{align:'center'}).moveDown();
        doc.text('Estado: '+d.estado.toUpperCase()).text('Folio: '+d.numero_devolucion)
            .text('Venta: '+d.numero_ticket).text('Origen: '+d.origen).text('Fecha: '+fecha(d.fecha_devolucion))
            .text('Cliente: '+d.cliente).text('Autorizó: '+(d.usuario_resolucion||'')).text('Motivo: '+d.motivo).moveDown();
        for(const l of d.detalles){
            doc.font('Helvetica-Bold').text(l.producto+' / '+l.sku)
                .font('Helvetica').text('Talla '+l.talla+' '+(l.sistema||'')+' / '+l.color)
                .text('Cantidad: '+l.cantidad+' | Importe: $'+l.subtotal)
                .text(Number(l.reingresa_inventario)?'Reingresó al inventario':'Sin reingreso al inventario').moveDown(0.5);
        }
        if(Number(d.reembolso_envio)>0)doc.text('Envío reembolsado: $'+d.reembolso_envio);
        doc.font('Helvetica-Bold').fontSize(12).text('Total reembolsado: $'+d.total_devolucion+' MXN',{align:'right'}).moveDown();
        doc.font('Helvetica').fontSize(9);
        for(const p of d.reembolsos) doc.text(p.metodo_pago+': $'+p.monto);
        doc.moveDown().fontSize(8).text('Comprobante interno; no es una factura fiscal.',{align:'center'});
        doc.end();
        return await terminado;
    }catch(e){terminado.catch(()=>{});doc.destroy();throw e;}
};
export const descargarComprobante=async(req,res,next)=>{
    try {
        const d=await service.getReturn(Number(req.params.id));
        if(d.estado!=='aprobada') {const e=new Error('Solo las devoluciones aprobadas tienen comprobante de reembolso');e.statusCode=409;throw e;}
        const pdf=await comprobante(d);
        res.setHeader('Content-Type','application/pdf');
        res.setHeader('Content-Disposition','attachment; filename="devolucion-'+d.id_devolucion+'.pdf"');
        res.setHeader('Cache-Control','private, no-store');
        res.send(pdf);
    }catch(e){next(e);}
};
