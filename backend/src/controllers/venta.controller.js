import PDFDocument from 'pdfkit';
import * as service from '../services/venta.service.js';

export const listarVentas = async (req, res, next) => {
    try {
        const resultado = await service.getSales({
            buscar: req.query.buscar || '',
            estado: req.query.estado,
            id_almacen: req.query.id_almacen,
            desde: req.query.desde,
            hasta: req.query.hasta,
            pagina: Number(req.query.pagina || 1),
            limite: Number(req.query.limite || 10)
        });
        res.json({ success: true, data: resultado.ventas, paginacion: resultado.paginacion });
    } catch (error) { next(error); }
};

export const obtenerVenta = async (req, res, next) => {
    try {
        const venta = await service.getSaleById(Number(req.params.id));
        res.json({ success: true, data: venta });
    } catch (error) { next(error); }
};

export const obtenerResumen = async (req, res, next) => {
    try {
        const resumen = await service.getSummary();
        res.json({ success: true, data: resumen });
    } catch (error) { next(error); }
};

export const listarMetodosPago = async (req, res, next) => {
    try {
        const metodos = await service.getPaymentMethods();
        res.json({ success: true, data: metodos });
    } catch (error) { next(error); }
};

export const registrarVenta = async (req, res, next) => {
    try {
        const venta = await service.createSale(req.body, req.usuario);
        res.status(201).json({ success: true, message: 'Venta registrada correctamente', data: venta });
    } catch (error) { next(error); }
};

export const cancelarVenta = async (req, res, next) => {
    try {
        const venta = await service.cancelSale(Number(req.params.id), req.body, req.usuario);
        res.json({ success: true, message: 'Venta cancelada correctamente', data: venta });
    } catch (error) { next(error); }
};

const dinero = valor => '$' + String(valor);

const construirTicket = async venta => {
    const doc = new PDFDocument({
        size: [226.77, 720], // Ancho de papel de 80 mm; puede continuar en otra página.
        margins: { top: 14, right: 12, bottom: 14, left: 12 },
        info: { Title: 'Ticket ' + venta.numero_ticket, Author: "CHINO'S SHOES" }
    });

    const terminado = new Promise((resolve, reject) => {
        const chunks = [];
        doc.on('data', chunk => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
    });

    const ancho = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const linea = () => {
        // Evitar dibujar un separador fuera del área imprimible.
        if (doc.y + 8 > doc.page.height - doc.page.margins.bottom) doc.addPage();
        const x = doc.page.margins.left;
        doc.moveTo(x, doc.y).lineTo(x + ancho, doc.y).strokeColor('#666666').stroke();
        doc.moveDown(0.5);
    };

    try {
        doc.fillColor('#111111').font('Helvetica-Bold').fontSize(15)
            .text("CHINO'S SHOES", { align: 'center' });
        doc.font('Helvetica').fontSize(9)
            .text('Tlapa de Comonfort, Guerrero', { align: 'center' })
            .text('Comprobante de venta', { align: 'center' }).moveDown(0.5);
        linea();

        doc.font('Helvetica-Bold').text(venta.estado.toUpperCase(), { align: 'center' });
        doc.font('Helvetica').fontSize(9);
        doc.text('Ticket: ' + venta.numero_ticket);
        const fecha = venta.fecha_venta instanceof Date
            ? new Intl.DateTimeFormat('es-MX', { dateStyle: 'short', timeStyle: 'short',
                timeZone: process.env.TICKET_TIME_ZONE || 'America/Mexico_City' }).format(venta.fecha_venta)
            : String(venta.fecha_venta);
        doc.text('Fecha: ' + fecha);
        doc.text('Cliente: ' + venta.cliente);
        doc.text('Atendió: ' + venta.usuario);
        doc.text('Almacén: ' + venta.almacen).moveDown(0.5);
        linea();

        for (const d of venta.detalles) {
            doc.font('Helvetica-Bold').text(d.producto);
            doc.font('Helvetica').fontSize(9)
                .text(d.sku + ' | Talla ' + d.talla + ' ' + (d.sistema || '') + ' | ' + d.color)
                .text(d.cantidad + ' x ' + dinero(d.precio_unitario) + ' = ' + dinero(d.subtotal), { align: 'right' });
            if (Number(d.descuento) > 0) doc.text('Descuento: ' + dinero(d.descuento), { align: 'right' });
            doc.moveDown(0.5);
        }
        linea();
        doc.text('Subtotal: ' + dinero(venta.subtotal), { align: 'right' });
        doc.text('Descuento: ' + dinero(venta.descuento), { align: 'right' });
        if (Number(venta.costo_envio) > 0) doc.text('Envío: ' + dinero(venta.costo_envio), { align: 'right' });
        doc.font('Helvetica-Bold').fontSize(13).text('TOTAL: ' + dinero(venta.total) + ' MXN', { align: 'right' });
        doc.font('Helvetica').fontSize(9).moveDown(0.5);
        linea();

        for (const pago of venta.pagos) {
            doc.text(pago.metodo_pago + ': ' + dinero(pago.monto));
            doc.text('Estado: ' + pago.estado);
            if(Number(pago.monto_reembolsado_posventa)>0)doc.text('Devuelto: '+dinero(pago.monto_reembolsado_posventa));
        }
        if(Number(venta.total_reembolsado_posventa)>0)doc.moveDown().text('Devoluciones: '+dinero(venta.total_reembolsado_posventa)).text('Total neto: '+dinero(venta.total_neto));
        doc.moveDown();
        if (venta.estado === 'cancelada') {
            doc.font('Helvetica-Bold').text('VENTA CANCELADA', { align: 'center' });
        } else if (venta.estado === 'completada') {
            doc.text('¡Gracias por su compra!', { align: 'center' });
        }
        doc.font('Helvetica').fontSize(8).text('Este comprobante no es una factura fiscal.', { align: 'center' });
        doc.end();
        return await terminado;
    } catch (error) {
        // Consumir un posible rechazo del stream incluso si falla la composición.
        terminado.catch(() => {});
        doc.destroy();
        throw error;
    }
};

export const descargarTicket = async (req, res, next) => {
    try {
        const venta = await service.getSaleById(Number(req.params.id));
        if (venta.estado === 'pendiente') {
            const error = new Error('La venta aún no está completada');
            error.statusCode = 409;
            throw error;
        }
        const pdf = await construirTicket(venta);
        // Nombre seguro, independiente de texto libre ingresado por usuarios.
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename="ticket-' + venta.id_venta + '.pdf"');
        res.setHeader('Cache-Control', 'private, no-store');
        res.send(pdf);
    } catch (error) { next(error); }
};
