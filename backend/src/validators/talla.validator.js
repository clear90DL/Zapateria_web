import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';


// Sistemas permitidos
const SISTEMAS_VALIDOS = [
    'MX',
    'US',
    'EU',
    'OTRO'
];


// Procesar errores de validación
export const validateSizeRequest = (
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


// Validar identificador
export const sizeIdValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'Identificador de talla inválido'
        )

];


// Validar datos de talla
export const sizeDataValidator = [

    body('sistema')
        .isString()
        .withMessage(
            'El sistema de talla es obligatorio'
        )
        .bail()
        .trim()
        .toUpperCase()
        .isIn(SISTEMAS_VALIDOS)
        .withMessage(
            'El sistema debe ser MX, US, EU u OTRO'
        ),

    body('valor')
        .isString()
        .withMessage(
            'El valor de la talla debe ser texto'
        )
        .bail()
        .trim()
        .isLength({
            min: 1,
            max: 10
        })
        .withMessage(
            'La talla debe contener entre 1 y 10 caracteres'
        )
        .bail()
        .custom((valor, { req }) => {

            const sistema = String(
                req.body.sistema || ''
            ).trim().toUpperCase();

            if (sistema === 'OTRO') {

                if (!/^[\p{L}0-9][\p{L}0-9 .+\/-]*$/u.test(valor)) {

                    throw new Error(
                        'La talla contiene caracteres no permitidos'
                    );

                }

                if (
                    /^\d+(\.\d+)?$/.test(valor) &&
                    Number(valor) <= 0
                ) {

                    throw new Error(
                        'La talla debe ser mayor que cero'
                    );

                }

                return true;

            }

            if (!/^\d+(\.\d+)?$/.test(valor)) {

                throw new Error(
                    'La talla debe ser un número válido'
                );

            }

            if (Number(valor) <= 0) {

                throw new Error(
                    'La talla debe ser mayor que cero'
                );

            }

            return true;

        }),

    body('descripcion')
        .optional({ values: 'null' })
        .isString()
        .withMessage(
            'La descripción debe ser texto'
        )
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage(
            'La descripción no debe superar los 100 caracteres'
        ),

    body('id_talla')
        .not()
        .exists()
        .withMessage(
            'No está permitido especificar el identificador'
        ),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'Utiliza la ruta correspondiente para cambiar el estado'
        )

];


// Validar cambio de estado
export const sizeStatusValidator = [

    body('estado')
        .custom(value => {

            if (value !== 0 && value !== 1) {

                throw new Error(
                    'El estado debe ser 0 o 1'
                );

            }

            return true;

        })

];


// Validar filtros y paginación
export const listSizesValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 100 })
        .withMessage(
            'La búsqueda no debe superar los 100 caracteres'
        ),

    query('sistema')
        .optional()
        .isIn(SISTEMAS_VALIDOS)
        .withMessage(
            'El sistema debe ser MX, US, EU u OTRO'
        ),

    query('estado')
        .optional()
        .isIn(['0', '1'])
        .withMessage(
            'El estado debe ser 0 o 1'
        ),

    query('pagina')
        .optional()
        .isInt({
            min: 1,
            max: 1000000
        })
        .withMessage(
            'Número de página inválido'
        ),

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