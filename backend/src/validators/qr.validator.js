import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

// Procesar errores de validación
export const validateQRRequest = (
    req,
    res,
    next
) => {

    const errors = validationResult(req);

    if (!errors.isEmpty()) {

        return res.status(400).json({

            success: false,

            message: 'Error de validación',

            errors: errors.array().map(error => ({

                campo: error.path,

                mensaje: error.msg

            }))

        });

    }

    next();

};

// Validar identificador
export const qrVariantIdValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'Identificador de variante inválido'
        )

];

// Validar código escaneado
export const resolveQRValidator = [

    body('codigo')
        .isString()
        .withMessage(
            'El código QR debe ser texto'
        )
        .bail()
        .trim()
        .isLength({
            min: 1,
            max: 100
        })
        .withMessage(
            'Longitud del código QR inválida'
        )

];

// Validar cantidad de etiquetas individuales
export const individualLabelValidator = [

    query('cantidad')
        .optional()
        .isInt({
            min: 1,
            max: 200
        })
        .withMessage(
            'La cantidad debe estar entre 1 y 200'
        )

];

// Validar etiquetas masivas
export const bulkLabelsValidator = [

    body('etiquetas')
        .isArray({
            min: 1,
            max: 100
        })
        .withMessage(
            'Debes proporcionar entre 1 y 100 registros'
        )
        .bail()
        .custom(etiquetas => {

            const total = etiquetas.reduce(
                (suma, item) =>
                    suma + Number(item?.cantidad),
                0
            );

            if (
                !Number.isSafeInteger(total) ||
                total < 1 ||
                total > 200
            ) {

                throw new Error(
                    'El total no puede superar 200 etiquetas'
                );

            }

            return true;

        }),

    body('etiquetas.*.id_variante')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'Identificador de variante inválido'
        ),

    body('etiquetas.*.cantidad')
        .isInt({
            min: 1,
            max: 200
        })
        .withMessage(
            'Cantidad de etiquetas inválida'
        )

];