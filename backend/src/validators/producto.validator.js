
import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

const GENEROS = [
    'caballero',
    'dama',
    'unisex',
    'infantil'
];

const ESTADOS = [
    'activo',
    'inactivo',
    'descontinuado'
];

// DECIMAL(12,2): máximo 10 enteros y 2 decimales
const FORMATO_PRECIO = /^\d{1,10}(\.\d{1,2})?$/;

// Procesar errores
export const validateProductRequest = (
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

// Validar ID del producto
export const idProductValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'El ID del producto no es válido'
        )
        .toInt()

];

// Validaciones generales
const datosProducto = [

    body('id_categoria')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'La categoría es obligatoria y debe ser válida'
        )
        .toInt(),

    body('id_marca')
        .optional({ nullable: true })
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'La marca seleccionada no es válida'
        )
        .toInt(),

    body('nombre')
        .isString()
        .withMessage(
            'El nombre debe ser una cadena de texto'
        )
        .bail()
        .trim()
        .isLength({
            min: 2,
            max: 150
        })
        .withMessage(
            'El nombre debe contener entre 2 y 150 caracteres'
        ),

    body('modelo')
        .optional({ nullable: true })
        .isString()
        .withMessage(
            'El modelo debe ser una cadena de texto'
        )
        .bail()
        .trim()
        .isLength({
            max: 100
        })
        .withMessage(
            'El modelo no debe superar los 100 caracteres'
        ),

    body('descripcion')
        .optional({ nullable: true })
        .isString()
        .withMessage(
            'La descripción debe ser una cadena de texto'
        )
        .bail()
        .trim()
        .isLength({
            max: 5000
        })
        .withMessage(
            'La descripción no debe superar los 5000 caracteres'
        ),

    body('genero')
        .optional()
        .isIn(GENEROS)
        .withMessage(
            'El género debe ser caballero, dama, unisex o infantil'
        ),

    body('precio_referencia')
        .optional()
        .custom(valor => {

            if (
                typeof valor !== 'number' &&
                typeof valor !== 'string'
            ) {

                throw new Error(
                    'El precio debe ser numérico'
                );

            }

            if (!FORMATO_PRECIO.test(String(valor))) {

                throw new Error(
                    'El precio debe ser positivo o cero y tener máximo dos decimales'
                );

            }

            return true;

        }),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'El estado debe modificarse mediante su ruta correspondiente'
        )

];

// Registrar producto
export const createProductValidator = [
    ...datosProducto
];

// Actualizar producto
export const updateProductValidator = [

    ...idProductValidator,

    ...datosProducto

];

// Cambiar estado
export const statusProductValidator = [

    ...idProductValidator,

    body('estado')
        .isIn(ESTADOS)
        .withMessage(
            'El estado debe ser activo, inactivo o descontinuado'
        )

];

// Validar filtros de consulta
export const listProductsValidator = [

    query('buscar')
        .optional()
        .isString()
        .withMessage(
            'La búsqueda debe ser una cadena de texto'
        )
        .bail()
        .isLength({
            max: 150
        })
        .withMessage(
            'La búsqueda no debe superar los 150 caracteres'
        ),

    query('id_categoria')
        .optional()
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'El ID de categoría no es válido'
        ),

    query('id_marca')
        .optional()
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage(
            'El ID de marca no es válido'
        ),

    query('genero')
        .optional()
        .isIn(GENEROS)
        .withMessage(
            'El género seleccionado no es válido'
        ),

    query('estado')
        .optional()
        .isIn(ESTADOS)
        .withMessage(
            'El estado seleccionado no es válido'
        ),

    query('precio_min')
        .optional()
        .isString()
        .bail()
        .matches(FORMATO_PRECIO)
        .withMessage(
            'El precio mínimo no es válido'
        ),

    query('precio_max')
        .optional()
        .isString()
        .bail()
        .matches(FORMATO_PRECIO)
        .withMessage(
            'El precio máximo no es válido'
        ),

    query('pagina')
        .optional()
        .isInt({
            min: 1,
            max: 1000000
        })
        .withMessage(
            'La página no es válida'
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
