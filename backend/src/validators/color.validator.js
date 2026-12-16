import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

// Procesar errores de validación
export const validateColorRequest = (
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

// Validar ID
export const idColorValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('El ID del color no es válido')
        .toInt()

];

// Validaciones comunes
const datosColor = [

    body('nombre')
        .isString()
        .withMessage('El nombre debe ser una cadena de texto')
        .bail()
        .trim()
        .isLength({
            min: 2,
            max: 50
        })
        .withMessage(
            'El nombre debe contener entre 2 y 50 caracteres'
        ),

    body('codigo_hex')
        .optional({ nullable: true })
        .isString()
        .withMessage(
            'El código hexadecimal debe ser una cadena de texto'
        )
        .bail()
        .trim()
        .matches(/^#[0-9A-Fa-f]{6}$/)
        .withMessage(
            'El código hexadecimal debe tener el formato #RRGGBB'
        ),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'El estado debe modificarse mediante su ruta correspondiente'
        )

];

// Registrar color
export const createColorValidator = [
    ...datosColor
];

// Actualizar color
export const updateColorValidator = [
    ...idColorValidator,
    ...datosColor
];

// Cambiar estado
export const statusColorValidator = [

    ...idColorValidator,

    body('estado')
        .isInt({
            min: 0,
            max: 1
        })
        .withMessage('El estado debe ser 0 o 1')
        .toInt()

];

// Validar filtros y paginación
export const listColorsValidator = [

    query('buscar')
        .optional()
        .isString()
        .withMessage('La búsqueda debe ser texto')
        .bail()
        .trim()
        .isLength({
            max: 50
        })
        .withMessage(
            'La búsqueda no debe superar los 50 caracteres'
        ),

    query('estado')
        .optional()
        .isInt({
            min: 0,
            max: 1
        })
        .withMessage('El estado debe ser 0 o 1'),

    query('pagina')
        .optional()
        .isInt({
            min: 1,
            max: 1000000
        })
        .withMessage('La página no es válida'),

    query('limite')
        .optional()
        .isInt({
            min: 1,
            max: 100
        })
        .withMessage(
            'El límite debe estar entre 1 y 100'
        )

];
