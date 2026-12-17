import {
    param,
    validationResult
} from 'express-validator';

// Validar identificador de producto
export const idProductoValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'El identificador del producto no es válido'
        )
        .toInt()

];

// Validar identificador de imagen
export const idImagenValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'El identificador de la imagen no es válido'
        )
        .toInt()

];

// Procesar errores de validación
export const validateImageRequest = (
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