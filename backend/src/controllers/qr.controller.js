import * as qrService
    from '../services/qr.service.js';

// Descargar imagen QR
export const descargarQR = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await qrService.generateVariantQR(
                Number(req.params.id)
            );

        res.setHeader(
            'Content-Type',
            'image/png'
        );

        res.setHeader(
            'Content-Disposition',
            `attachment; filename="QR-variante-${resultado.id_variante}.png"`
        );

        res.setHeader(
            'Cache-Control',
            'no-store'
        );

        res.send(resultado.imagen);

    } catch (error) {

        next(error);

    }

};

// Resolver código QR escaneado
export const resolverQR = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await qrService.resolveQRCode(
                req.body.codigo
            );

        res.json({

            success: true,

            message: 'Producto identificado correctamente',

            data: variante

        });

    } catch (error) {

        next(error);

    }

};

// Descargar etiqueta individual
export const descargarEtiqueta = async (
    req,
    res,
    next
) => {

    try {

        const idVariante = Number(
            req.params.id
        );

        const cantidad = Number(
            req.query.cantidad ?? 1
        );

        const pdf =
            await qrService.generateLabelsPDF([

                {
                    id_variante: idVariante,
                    cantidad
                }

            ]);

        res.setHeader(
            'Content-Type',
            'application/pdf'
        );

        res.setHeader(
            'Content-Disposition',
            `attachment; filename="Etiqueta-variante-${idVariante}.pdf"`
        );

        res.setHeader(
            'Cache-Control',
            'no-store'
        );

        res.send(pdf);

    } catch (error) {

        next(error);

    }

};

// Descargar etiquetas masivas
export const descargarEtiquetasMasivas = async (
    req,
    res,
    next
) => {

    try {

        const pdf =
            await qrService.generateLabelsPDF(
                req.body.etiquetas
            );

        res.setHeader(
            'Content-Type',
            'application/pdf'
        );

        res.setHeader(
            'Content-Disposition',
            'attachment; filename="Etiquetas-CHINOS-SHOES.pdf"'
        );

        res.setHeader(
            'Cache-Control',
            'no-store'
        );

        res.send(pdf);

    } catch (error) {

        next(error);

    }

};