import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

// Validar resultados
export const validateInventoryRequest = (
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
export const inventoryIdValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('ID de inventario inválido')

];

// Validación de paginación
const paginationValidator = [

    query('pagina')
        .optional()
        .isInt({
            min: 1,
            max: 1000000
        })
        .withMessage('Página inválida'),

    query('limite')
        .optional()
        .isInt({
            min: 1,
            max: 100
        })
        .withMessage('El límite debe estar entre 1 y 100')

];

// Listar inventario
export const listInventoryValidator = [

    ...paginationValidator,

    query('buscar')
        .optional()
        .isString()
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage('Búsqueda inválida'),

    query('id_almacen')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Almacén inválido'),

    query('id_producto')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Producto inválido'),

    query('id_variante')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Variante inválida'),

    query('estado_stock')
        .optional()
        .isIn([
            'agotado',
            'stock_bajo',
            'disponible'
        ])
        .withMessage('Estado de stock inválido')

];

// Registrar inventario
export const createInventoryValidator = [

    body('id_variante')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Variante inválida'),

    body('id_almacen')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Almacén inválido'),

    body('stock_actual')
        .optional()
        .isInt({
            min: 0,
            max: 1000000
        })
        .withMessage('Stock inicial inválido'),

    body('stock_minimo')
        .optional()
        .isInt({
            min: 0,
            max: 1000000
        })
        .withMessage('Stock mínimo inválido'),

    body('observaciones')
        .optional()
        .isString()
        .bail()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Observaciones inválidas'),

    body('stock_reservado')
        .not()
        .exists()
        .withMessage(
            'No está permitido asignar stock reservado'
        ),

    body('stock_disponible')
        .not()
        .exists()
        .withMessage(
            'El stock disponible se calcula automáticamente'
        )

];

// Ajustar inventario
export const adjustInventoryValidator = [

    ...inventoryIdValidator,

    body('tipo')
        .isIn(['entrada', 'salida'])
        .withMessage(
            'El tipo debe ser entrada o salida'
        ),

    body('cantidad')
        .isInt({
            min: 1,
            max: 1000000
        })
        .withMessage(
            'La cantidad debe ser un entero positivo'
        ),

    body('observaciones')
        .isString()
        .bail()
        .trim()
        .isLength({
            min: 5,
            max: 1000
        })
        .withMessage(
            'Debes indicar el motivo del ajuste'
        )

];

// Stock mínimo
export const minimumStockValidator = [

    ...inventoryIdValidator,

    body('stock_minimo')
        .isInt({
            min: 0,
            max: 1000000
        })
        .withMessage('Stock mínimo inválido')

];

// Consultar movimientos
export const movementsValidator = [

    ...paginationValidator,

    query('id_inventario')
        .optional()
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('ID de inventario inválido')

];