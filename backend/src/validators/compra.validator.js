import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

const MAX_INT = 2147483647;

const estadosCompra = [
    'pendiente',
    'recibida',
    'cancelada'
];

export const validateCompraRequest = (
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
export const idCompraValidator = [

    param('id')
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Identificador de compra inválido')

];

// Validar registro de compra
export const createCompraValidator = [

    body('id_proveedor')
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Proveedor inválido')
        .toInt(),

    body('id_almacen')
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Almacén inválido')
        .toInt(),

    body('descuento')
        .optional()
        .isDecimal({
            decimal_digits: '0,2',
            force_decimal: false
        })
        .withMessage('Descuento inválido')
        .bail()
        .isFloat({ min: 0, max: 9999999999.99 })
        .withMessage('El descuento está fuera de rango'),

    body('observaciones')
        .optional({ nullable: true })
        .isString()
        .withMessage('Las observaciones deben ser texto')
        .bail()
        .trim()
        .isLength({ max: 2000 })
        .withMessage('Máximo 2000 caracteres'),

    body('detalles')
        .isArray({ min: 1, max: 100 })
        .withMessage(
            'La compra debe contener entre 1 y 100 variantes'
        )
        .bail()
        .custom(detalles => {

            const ids = detalles.map(
                detalle => Number(detalle?.id_variante)
            );

            if (new Set(ids).size !== ids.length) {
                throw new Error(
                    'No se permiten variantes duplicadas'
                );
            }

            return true;

        }),

    body('detalles.*.id_variante')
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Variante inválida')
        .toInt(),

    body('detalles.*.cantidad')
        .isInt({ min: 1, max: 100000 })
        .withMessage(
            'La cantidad debe estar entre 1 y 100000'
        )
        .toInt(),

    body('detalles.*.costo_unitario')
        .isDecimal({
            decimal_digits: '0,2',
            force_decimal: false
        })
        .withMessage('Costo unitario inválido')
        .bail()
        .isFloat({ min: 0, max: 9999999999.99 })
        .withMessage('El costo unitario está fuera de rango'),

    body('estado')
        .not()
        .exists()
        .withMessage('No se permite asignar el estado'),

    body('id_usuario')
        .not()
        .exists()
        .withMessage('No se permite asignar el usuario'),

    body('subtotal')
        .not()
        .exists()
        .withMessage('El subtotal se calcula automáticamente'),

    body('total')
        .not()
        .exists()
        .withMessage('El total se calcula automáticamente')

];

// Validar filtros
export const listComprasValidator = [

    query('buscar')
        .optional()
        .isString()
        .bail()
        .isLength({ max: 150 })
        .withMessage('Búsqueda demasiado extensa'),

    query('estado')
        .optional()
        .isIn(estadosCompra)
        .withMessage('Estado de compra inválido'),

    query('id_proveedor')
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Proveedor inválido'),

    query('id_almacen')
        .optional()
        .isInt({ min: 1, max: MAX_INT })
        .withMessage('Almacén inválido'),

    query('fecha_inicio')
        .optional()
        .isISO8601({ strict: true })
        .bail()
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Fecha inicial inválida'),

    query('fecha_fin')
        .optional()
        .isISO8601({ strict: true })
        .bail()
        .matches(/^\d{4}-\d{2}-\d{2}$/)
        .withMessage('Fecha final inválida')
        .bail()
        .custom((valor, { req }) => {

            if (
                req.query.fecha_inicio &&
                valor < req.query.fecha_inicio
            ) {
                throw new Error(
                    'La fecha final no puede ser menor a la inicial'
                );
            }

            return true;

        }),

    query('pagina')
        .optional()
        .isInt({ min: 1, max: 1000000 })
        .withMessage('Página inválida'),

    query('limite')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage('El límite debe estar entre 1 y 100')

];