import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';


// Validar resultados
export const validateAlmacenRequest = (
    req,
    res,
    next
) => {

    const errores = validationResult(req);

    if (!errores.isEmpty()) {

        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: errores.array().map(error => ({
                campo: error.path,
                mensaje: error.msg
            }))
        });

    }

    next();

};


// Validar ID
export const idAlmacenValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('El ID del almacén no es válido')

];


// Datos del almacén
const datosAlmacen = [

    body('nombre')
        .isString()
        .withMessage('El nombre debe ser texto')
        .bail()
        .trim()
        .isLength({
            min: 2,
            max: 100
        })
        .withMessage(
            'El nombre debe contener entre 2 y 100 caracteres'
        ),

    body('ubicacion')
        .optional({ nullable: true })
        .isString()
        .withMessage('La ubicación debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 255 })
        .withMessage(
            'La ubicación no debe superar 255 caracteres'
        ),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'El estado debe modificarse desde su endpoint correspondiente'
        )

];


// Validar registro
export const createAlmacenValidator = [
    ...datosAlmacen
];


// Validar actualización
export const updateAlmacenValidator = [
    ...datosAlmacen
];


// Validar cambio de estado
export const estadoAlmacenValidator = [

    body('estado')
        .custom(valor => valor === 0 || valor === 1)
        .withMessage('El estado debe ser 0 o 1')

];


// Validar filtros de búsqueda
export const listAlmacenesValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 100 })
        .withMessage(
            'La búsqueda no debe superar 100 caracteres'
        ),

    query('estado')
        .optional()
        .isIn(['0', '1'])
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