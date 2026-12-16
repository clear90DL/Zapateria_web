import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';


// Procesar errores de validación
export const validateCategoryRequest = (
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
export const categoryIdValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'Identificador de categoría inválido'
        )

];


// Validar datos de categoría
export const categoryDataValidator = [

    body('nombre')
        .isString()
        .withMessage('El nombre es obligatorio')
        .bail()
        .trim()
        .isLength({
            min: 2,
            max: 100
        })
        .withMessage(
            'El nombre debe contener entre 2 y 100 caracteres'
        ),

    body('descripcion')
        .optional({ values: 'null' })
        .isString()
        .withMessage(
            'La descripción debe ser texto'
        )
        .bail()
        .trim()
        .isLength({ max: 255 })
        .withMessage(
            'La descripción no debe superar los 255 caracteres'
        ),

    body('id_categoria')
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
export const categoryStatusValidator = [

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
export const listCategoriesValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage(
            'La búsqueda no debe superar los 100 caracteres'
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
        .withMessage('Número de página inválido'),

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