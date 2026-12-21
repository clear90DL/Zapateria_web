import { body, param, query, validationResult } from 'express-validator';

const esObjeto = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const camposPermitidos = (objeto, campos) =>
    esObjeto(objeto) && Object.keys(objeto).every(campo => campos.includes(campo));
const entero = (valor, min = 1, max = 2147483647) =>
    typeof valor === 'number' && Number.isInteger(valor) && valor >= min && valor <= max;
const importe = valor => (typeof valor === 'number' || typeof valor === 'string') &&
    /^\d{1,10}(\.\d{1,2})?$/.test(String(valor));
const texto = (valor, max) => typeof valor === 'string' && valor.trim().length <= max;
const fecha = valor => {
    if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
    const d = new Date(valor + 'T00:00:00Z');
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === valor &&
        valor >= '1000-01-01' && valor <= '9999-12-30';
};

export const validateSaleRequest = (req, res, next) => {
    const errores = validationResult(req);
    if (!errores.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Error de validación',
            errors: errores.array().map(e => ({ campo: e.path || 'body', mensaje: e.msg }))
        });
    }
    next();
};

export const saleIdValidator = [
    param('id').isInt({ min: 1, max: 2147483647 }).withMessage('ID de venta inválido')
];

export const listSalesValidator = [
    query('pagina').optional().isInt({ min: 1, max: 1000000 }).withMessage('Página inválida'),
    query('limite').optional().isInt({ min: 1, max: 100 }).withMessage('Límite inválido'),
    query('buscar').optional().isString().bail().trim().isLength({ max: 150 }),
    query('estado').optional().isIn(['pendiente', 'completada', 'cancelada']).withMessage('Estado inválido'),
    query('id_almacen').optional().isInt({ min: 1, max: 2147483647 }),
    query('desde').optional().custom(fecha).withMessage('Fecha inicial inválida (AAAA-MM-DD)'),
    query('hasta').optional().custom((valor, { req }) => fecha(valor) &&
        (!req.query.desde || valor >= req.query.desde)).withMessage('Fecha final inválida')
];

export const createSaleValidator = [
    body().custom(valor => camposPermitidos(valor, [
        'id_operacion', 'id_cliente', 'id_almacen', 'descuento', 'observaciones', 'detalles', 'pagos'
    ])).withMessage('El cuerpo contiene campos no permitidos'),
    body('id_operacion').isString().bail()
        .matches(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
        .withMessage('Se requiere un UUID v4 para identificar la operación'),
    body('id_cliente').optional({ values: 'null' }).custom(valor => entero(valor)).withMessage('Cliente inválido'),
    body('id_almacen').custom(valor => entero(valor)).withMessage('Almacén inválido'),
    body('descuento').optional().custom(importe).withMessage('Descuento inválido'),
    body('observaciones').optional().custom(valor => texto(valor, 1000)).withMessage('Observaciones inválidas'),
    body('detalles').isArray({ min: 1, max: 100 }).withMessage('Se requieren entre 1 y 100 detalles'),
    body('detalles.*').custom(valor => camposPermitidos(valor, ['id_variante', 'cantidad']))
        .withMessage('Detalle con campos no permitidos; el precio se obtiene de la base de datos'),
    body('detalles.*.id_variante').custom(valor => entero(valor)).withMessage('Variante inválida'),
    body('detalles.*.cantidad').custom(valor => entero(valor, 1, 1000000)).withMessage('Cantidad inválida'),
    body('pagos').isArray({ min: 1, max: 10 }).withMessage('Se requieren entre 1 y 10 pagos'),
    body('pagos.*').custom(valor => camposPermitidos(valor, [
        'id_metodo_pago', 'monto', 'referencia', 'efectivo_recibido', 'confirmado_externamente'
    ])).withMessage('Pago con campos no permitidos'),
    body('pagos.*.id_metodo_pago').custom(valor => entero(valor)).withMessage('Método de pago inválido'),
    body('pagos.*.monto').custom(importe).withMessage('Monto inválido'),
    body('pagos.*.referencia').optional().custom(valor => texto(valor, 150)).withMessage('Referencia inválida'),
    body('pagos.*.efectivo_recibido').optional().custom(importe).withMessage('Efectivo recibido inválido'),
    body('pagos.*.confirmado_externamente').optional().custom(valor => typeof valor === 'boolean')
        .withMessage('Confirmación externa inválida')
];

export const cancelSaleValidator = [
    ...saleIdValidator,
    body().custom(valor => camposPermitidos(valor, ['motivo', 'reembolso_confirmado']))
        .withMessage('El cuerpo contiene campos no permitidos'),
    body('motivo').isString().bail().trim().isLength({ min: 5, max: 1000 })
        .withMessage('Indica el motivo de la cancelación'),
    body('reembolso_confirmado').custom(valor => valor === true)
        .withMessage('Confirma el reembolso y el retorno físico de la mercancía')
];
