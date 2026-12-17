import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

// ======================================================
// PROCESAR ERRORES DE VALIDACION
// ======================================================

export const validateProviderRequest = (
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

// ======================================================
// VALIDAR ID
// ======================================================

export const idProveedorValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('El ID del proveedor no es válido')

];

// ======================================================
// DATOS GENERALES DEL PROVEEDOR
// ======================================================

const datosProveedor = [

    body('nombre')
        .isString()
        .withMessage('El nombre debe ser texto')
        .bail()
        .trim()
        .isLength({
            min: 2,
            max: 150
        })
        .withMessage(
            'El nombre debe contener entre 2 y 150 caracteres'
        ),

    body('contacto')
        .optional({ nullable: true })
        .isString()
        .withMessage('El contacto debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage(
            'El contacto no puede superar los 100 caracteres'
        ),

    body('telefono')
        .optional({ nullable: true })
        .isString()
        .withMessage('El teléfono debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 20 })
        .withMessage(
            'El teléfono no puede superar los 20 caracteres'
        )
        .matches(/^[0-9+()\s-]*$/)
        .withMessage('El teléfono contiene caracteres inválidos'),

    body('correo')
        .optional({ nullable: true })
        .isString()
        .withMessage('El correo debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage(
            'El correo no puede superar los 150 caracteres'
        )
        .bail()
        .custom(valor => {

            if (valor === '') {
                return true;
            }

            return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

        })
        .withMessage('El correo electrónico no es válido'),

    body('direccion')
        .optional({ nullable: true })
        .isString()
        .withMessage('La dirección debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 1000 })
        .withMessage(
            'La dirección no puede superar los 1000 caracteres'
        ),

    body('ciudad')
        .optional({ nullable: true })
        .isString()
        .withMessage('La ciudad debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage(
            'La ciudad no puede superar los 100 caracteres'
        ),

    body('estado')
        .optional({ nullable: true })
        .isString()
        .withMessage('El estado debe ser texto')
        .bail()
        .trim()
        .isLength({ max: 100 })
        .withMessage(
            'El estado no puede superar los 100 caracteres'
        ),

    body('estado_registro')
        .not()
        .exists()
        .withMessage(
            'Utiliza la ruta correspondiente para cambiar el estado del proveedor'
        )

];

// ======================================================
// REGISTRAR PROVEEDOR
// ======================================================

export const createProviderValidator = [
    ...datosProveedor
];

// ======================================================
// ACTUALIZAR PROVEEDOR
// ======================================================

export const updateProviderValidator = [
    ...idProveedorValidator,
    ...datosProveedor
];

// ======================================================
// CAMBIAR ESTADO
// ======================================================

export const statusProviderValidator = [

    ...idProveedorValidator,

    body('estado_registro')
        .isIn(['activo', 'inactivo'])
        .withMessage(
            'El estado del registro debe ser activo o inactivo'
        )

];

// ======================================================
// FILTROS Y PAGINACION
// ======================================================

export const listProvidersValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 150 })
        .withMessage('La búsqueda no puede superar 150 caracteres'),

    query('estado_registro')
        .optional()
        .isIn(['activo', 'inactivo'])
        .withMessage('El estado del registro no es válido'),

    query('ciudad')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 100 })
        .withMessage('La ciudad no es válida'),

    query('estado')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 100 })
        .withMessage('El estado no es válido'),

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
        .withMessage('El límite debe estar entre 1 y 100')

];
