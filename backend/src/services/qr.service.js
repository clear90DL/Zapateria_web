import QRCode from 'qrcode';
import PDFDocument from 'pdfkit';

import {
    findVariantById
} from '../repositories/variante.repository.js';

const PREFIJO_QR = 'CHINOS:VARIANTE:';

// Generar errores personalizados
const crearError = (mensaje, statusCode = 400) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};

// Generar contenido permanente del QR
const generarContenidoQR = (idVariante) => {

    return `${PREFIJO_QR}${idVariante}`;

};

// Consultar variante activa
const consultarVariante = async (idVariante) => {

    const variante = await findVariantById(
        idVariante,
        true
    );

    if (!variante) {

        throw crearError(
            'Variante no encontrada o inactiva',
            404
        );

    }

    return variante;

};

// Generar imagen QR
const generarImagenQR = async (contenido) => {

    return QRCode.toBuffer(contenido, {

        type: 'png',

        width: 400,

        margin: 4,

        errorCorrectionLevel: 'M',

        color: {
            dark: '#000000',
            light: '#FFFFFF'
        }

    });

};

// Generar código QR individual
export const generateVariantQR = async (idVariante) => {

    const variante = await consultarVariante(
        idVariante
    );

    const contenido = generarContenidoQR(
        variante.id_variante
    );

    const imagen = await generarImagenQR(
        contenido
    );

    return {
        id_variante: variante.id_variante,
        sku: variante.sku,
        contenido,
        imagen
    };

};

// Obtener información del código escaneado
export const resolveQRCode = async (codigo) => {

    const coincidencia =
        /^CHINOS:VARIANTE:([1-9]\d{0,9})$/.exec(
            codigo.trim()
        );

    if (!coincidencia) {

        throw crearError(
            'Código QR inválido o ajeno al sistema',
            400
        );

    }

    const idVariante = Number(coincidencia[1]);

    if (
        !Number.isSafeInteger(idVariante) ||
        idVariante > 2147483647
    ) {

        throw crearError(
            'Identificador de variante inválido',
            400
        );

    }

    const variante = await consultarVariante(
        idVariante
    );

    // No exponer costos de adquisición
    return {

        id_variante: variante.id_variante,

        id_producto: variante.id_producto,

        producto: variante.producto,

        modelo: variante.modelo,

        id_talla: variante.id_talla,

        talla: variante.talla,

        sistema_talla: variante.sistema_talla,

        id_color: variante.id_color,

        color: variante.color,

        codigo_hex: variante.codigo_hex,

        sku: variante.sku,

        codigo_barras: variante.codigo_barras,

        precio_venta: variante.precio_venta,

        estado: variante.estado

    };

};

// Dibujar una etiqueta dentro del PDF
const dibujarEtiqueta = (
    doc,
    variante,
    imagenQR,
    x,
    y,
    ancho,
    alto
) => {

    // Borde de corte
    doc.save();

    doc
        .roundedRect(x, y, ancho, alto, 5)
        .lineWidth(0.5)
        .strokeColor('#999999')
        .stroke();

    doc.restore();

    // Nombre de la empresa
    doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor('#111111')
        .text(
            "CHINO'S SHOES",
            x + 8,
            y + 10,
            {
                width: ancho - 16,
                align: 'center',
                lineBreak: false
            }
        );

    // Nombre del producto
    doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .text(
            variante.producto,
            x + 8,
            y + 30,
            {
                width: ancho - 16,
                height: 24,
                align: 'center',
                ellipsis: true
            }
        );

    // Talla y color
    doc
        .font('Helvetica')
        .fontSize(8)
        .text(
            `Talla: ${variante.talla} ${variante.sistema_talla}`,
            x + 8,
            y + 57,
            {
                width: ancho - 16,
                align: 'center'
            }
        );

    doc.text(
        `Color: ${variante.color}`,
        x + 8,
        y + 69,
        {
            width: ancho - 16,
            align: 'center',
            lineBreak: false
        }
    );

    // Imagen QR
    const tamanoQR = 104;

    doc.image(
        imagenQR,
        x + (ancho - tamanoQR) / 2,
        y + 84,
        {
            width: tamanoQR,
            height: tamanoQR
        }
    );

    // SKU
    doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(
            variante.sku,
            x + 8,
            y + 194,
            {
                width: ancho - 16,
                height: 22,
                align: 'center',
                ellipsis: true
            }
        );

    // Identificador
    doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor('#555555')
        .text(
            `Variante: ${variante.id_variante}`,
            x + 8,
            y + 220,
            {
                width: ancho - 16,
                align: 'center'
            }
        );

};

// Generar documento PDF
const construirPDF = async (etiquetas) => {

    return new Promise((resolve, reject) => {

        const doc = new PDFDocument({

            size: 'LETTER',

            margin: 24,

            info: {
                Title: "Etiquetas QR - CHINO'S SHOES",
                Author: "CHINO'S SHOES",
                Subject: 'Identificación de variantes'
            }

        });

        const chunks = [];

        doc.on('data', chunk => {

            chunks.push(chunk);

        });

        doc.on('end', () => {

            resolve(Buffer.concat(chunks));

        });

        doc.on('error', reject);

        try {

            const margen = 24;

            const separacion = 10;

            const columnas = 3;

            const filas = 3;

            const etiquetasPorPagina =
                columnas * filas;

            const ancho =
                (
                    doc.page.width -
                    margen * 2 -
                    separacion * (columnas - 1)
                ) / columnas;

            const alto = 236;

            let posicion = 0;

            for (const etiqueta of etiquetas) {

                for (
                    let copia = 0;
                    copia < etiqueta.cantidad;
                    copia++
                ) {

                    if (
                        posicion > 0 &&
                        posicion % etiquetasPorPagina === 0
                    ) {

                        doc.addPage();

                    }

                    const indice =
                        posicion % etiquetasPorPagina;

                    const columna =
                        indice % columnas;

                    const fila =
                        Math.floor(indice / columnas);

                    const x =
                        margen +
                        columna * (ancho + separacion);

                    const y =
                        margen +
                        fila * (alto + separacion);

                    dibujarEtiqueta(
                        doc,
                        etiqueta.variante,
                        etiqueta.imagenQR,
                        x,
                        y,
                        ancho,
                        alto
                    );

                    posicion++;

                }

            }

            doc.end();

        } catch (error) {

            doc.destroy();

            reject(error);

        }

    });

};

// Generar etiquetas individuales o masivas
export const generateLabelsPDF = async (solicitudes) => {

    if (
        !Array.isArray(solicitudes) ||
        solicitudes.length === 0
    ) {

        throw crearError(
            'Debes proporcionar al menos una variante'
        );

    }

    const totalEtiquetas = solicitudes.reduce(
        (total, item) => total + Number(item.cantidad),
        0
    );

    if (
        !Number.isSafeInteger(totalEtiquetas) ||
        totalEtiquetas < 1 ||
        totalEtiquetas > 200
    ) {

        throw crearError(
            'Solo se permiten hasta 200 etiquetas por documento'
        );

    }

    const etiquetas = [];

    for (const solicitud of solicitudes) {

        const variante = await consultarVariante(
            Number(solicitud.id_variante)
        );

        const contenido = generarContenidoQR(
            variante.id_variante
        );

        const imagenQR = await generarImagenQR(
            contenido
        );

        etiquetas.push({

            variante,

            imagenQR,

            cantidad: Number(solicitud.cantidad)

        });

    }

    return construirPDF(etiquetas);

};