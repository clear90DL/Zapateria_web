import {
    body,
    param,
    query,
    validationResult
} from 'express-validator';

// Validar resultados
export const validateVariantRequest = (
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

// Validar identificadores
export const variantIdValidator = [

    param('id')
        .isInt({
            min: 1,
            max: 2147483647
        })
        .withMessage('Identificador de variante inválido')

];

// Validar importes DECIMAL(12,2)
const validarImporte = (valor) => {

    if (
        typeof valor !== 'string' &&
        typeof valor !== 'number'
    ) {
        return false;
    }

    return /^\d{1,10}(\.\d{1,2})?$/.test(
        String(valor)
    );
};

// Validar campos comerciales
const datosComerciales = [

    body('codigo_barras')
        .optional({ values: 'null' })
        .isString()
        .withMessage('El código de barras debe ser texto')
        .bail()
        .trim()
        .isLength({ min: 1, max: 80 })
        .withMessage(
            'El código de barras debe contener entre 1 y 80 caracteres'
        ),

    body('precio_venta')
        .custom(valor =>
            validarImporte(valor) && Number(valor) > 0
        )
        .withMessage(
            'El precio de venta debe ser mayor a cero y tener máximo dos decimales'
        )

];

// Registrar variante
export const createVariantValidator = [

    body('id_producto')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Producto inválido'),

    body('id_talla')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Talla inválida'),

    body('id_color')
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Color inválido'),

    body('sku')
        .optional()
        .isString()
        .bail()
        .trim()
        .matches(/^[A-Za-z0-9._-]{1,60}$/)
        .withMessage(
            'El SKU debe contener entre 1 y 60 caracteres alfanuméricos, puntos, guiones o guiones bajos'
        ),

    body('costo')
        .optional()
        .custom(validarImporte)
        .withMessage(
            'El costo debe ser positivo o cero y tener máximo dos decimales'
        ),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'El estado inicial se asigna automáticamente'
        ),

    ...datosComerciales

];

// Actualizar variante
export const updateVariantValidator = [

    body('sku')
        .isString()
        .bail()
        .trim()
        .matches(/^[A-Za-z0-9._-]{1,60}$/)
        .withMessage('SKU inválido'),

    body('costo')
        .custom(validarImporte)
        .withMessage('Costo inválido'),

    body('id_producto')
        .not()
        .exists()
        .withMessage(
            'No se permite modificar el producto de una variante'
        ),

    body('id_talla')
        .not()
        .exists()
        .withMessage(
            'No se permite modificar la talla de una variante'
        ),

    body('id_color')
        .not()
        .exists()
        .withMessage(
            'No se permite modificar el color de una variante'
        ),

    body('estado')
        .not()
        .exists()
        .withMessage(
            'Utiliza el endpoint de actualización de estado'
        ),

    ...datosComerciales

];

// Cambiar estado
export const statusVariantValidator = [

    body('estado')
        .isIn(['activo', 'inactivo'])
        .withMessage(
            'El estado debe ser activo o inactivo'
        )

];

// Buscar por SKU
export const skuVariantValidator = [

    param('sku')
        .matches(/^[A-Za-z0-9._-]{1,60}$/)
        .withMessage('SKU inválido')

];

// Buscar por código de barras
export const barcodeVariantValidator = [

    param('codigo')
        .trim()
        .isLength({ min: 1, max: 80 })
        .withMessage('Código de barras inválido')

];

// Listado y filtros
export const listVariantsValidator = [

    query('buscar')
        .optional()
        .isString()
        .isLength({ max: 150 })
        .withMessage(
            'La búsqueda no puede superar 150 caracteres'
        ),

    query('id_producto')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Producto inválido'),

    query('id_talla')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Talla inválida'),

    query('id_color')
        .optional()
        .isInt({ min: 1, max: 2147483647 })
        .withMessage('Color inválido'),

    query('estado')
        .optional()
        .isIn(['activo', 'inactivo'])
        .withMessage('Estado inválido'),

    query('pagina')
        .optional()
        .isInt({ min: 1, max: 1000000 })
        .withMessage('Página inválida'),

    query('limite')
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage(
            'El límite debe estar entre 1 y 100'
        )

];