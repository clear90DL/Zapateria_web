import {body,param,query,validationResult} from 'express-validator';
const objeto=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const campos=(v,lista)=>objeto(v)&&Object.keys(v).every(k=>lista.includes(k));
const entero=(v,max=2147483647)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=max;
const importe=v=>['string','number'].includes(typeof v)&&/^\d{1,10}(\.\d{1,2})?$/.test(String(v));
const texto=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const bool=v=>typeof v==='boolean';

export const validateReturnRequest=(req,res,next)=>{
    const errors=validationResult(req);
    if(!errors.isEmpty()) return res.status(400).json({success:false,message:'Error de validación',
        errors:errors.array().map(e=>({campo:e.path||'body',mensaje:e.msg}))});
    next();
};
export const returnIdValidator=[param('id').isInt({min:1,max:2147483647}).withMessage('Identificador inválido')];
export const listReturnsValidator=[
    query('pagina').optional().isInt({min:1,max:1000000}),
    query('limite').optional().isInt({min:1,max:100}),
    query('buscar').optional().isString().bail().trim().isLength({max:150}),
    query('id_venta').optional().isInt({min:1,max:2147483647}),
    query('estado').optional().isIn(['pendiente','aprobada','rechazada'])
];
export const createReturnValidator=[
    body().custom(v=>campos(v,['id_operacion','id_venta','motivo','detalles','reembolsar_envio'])).withMessage('Campos de devolución no permitidos'),
    body('id_operacion').isString().bail().matches(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i).withMessage('UUID v4 requerido'),
    body('id_venta').custom(v=>entero(v)).withMessage('Venta inválida'),
    body('motivo').custom(v=>texto(v,5,1000)).withMessage('Motivo inválido'),
    body('reembolsar_envio').optional().custom(bool).withMessage('Indica si se solicita reembolso de envío'),
    body('detalles').isArray({min:1,max:100}).withMessage('Entre 1 y 100 detalles'),
    body('detalles.*').custom(v=>campos(v,['id_detalle_venta','cantidad','motivo','reingresa_inventario'])).withMessage('Campos de detalle no permitidos; el importe se calcula en el backend'),
    body('detalles.*.id_detalle_venta').custom(v=>entero(v)).withMessage('Detalle original inválido'),
    body('detalles.*.cantidad').custom(v=>entero(v,1000000)).withMessage('Cantidad inválida'),
    body('detalles.*.reingresa_inventario').custom(bool).withMessage('Indica si el producto es apto para reingresar'),
    body('detalles.*.motivo').optional().custom(v=>texto(v,1,255)).withMessage('Motivo de detalle inválido')
];
export const approveReturnValidator=[
    ...returnIdValidator,
    body().custom(v=>campos(v,['mercancia_recibida','reembolso_confirmado','observaciones','reembolsos'])).withMessage('Campos de aprobación no permitidos'),
    body('mercancia_recibida').custom(v=>v===true).withMessage('Confirma la recepción de mercancía'),
    body('reembolso_confirmado').custom(bool).withMessage('Confirmación de reembolso inválida'),
    body('observaciones').optional().custom(v=>texto(v,1,1000)).withMessage('Observaciones inválidas'),
    body('reembolsos').isArray({min:0,max:1000}).withMessage('Hasta 1000 reembolsos de pagos originales'),
    body('reembolsos.*').custom(v=>campos(v,['id_pago','monto','referencia'])).withMessage('Campos de reembolso no permitidos'),
    body('reembolsos.*.id_pago').custom(v=>entero(v)).withMessage('Pago original inválido'),
    body('reembolsos.*.monto').custom(importe).withMessage('Importe inválido'),
    body('reembolsos.*.referencia').optional().custom(v=>texto(v,1,150)).withMessage('Referencia inválida')
];
export const rejectReturnValidator=[
    ...returnIdValidator,
    body().custom(v=>campos(v,['motivo'])).withMessage('Campos no permitidos'),
    body('motivo').custom(v=>texto(v,5,1000)).withMessage('Motivo de rechazo obligatorio')
];
