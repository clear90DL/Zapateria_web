import {body,param,query,validationResult} from 'express-validator';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const campos=(v,ks)=>obj(v)&&Object.keys(v).every(k=>ks.includes(k));
const int=(v,max=2147483647)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=max;
const dinero=v=>['string','number'].includes(typeof v)&&/^\d{1,10}(\.\d{1,2})?$/.test(String(v));
const texto=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const keys=ks=>body().custom(v=>campos(v,ks)).withMessage('Campos no permitidos');
const uuid=body('id_operacion').isString().bail().matches(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i).withMessage('UUID v4 requerido');
export const id=[param('id').isInt({min:1,max:2147483647})];
const op=(...ks)=>[...id,keys(['id_operacion',...ks]),uuid];
const motivo=body('motivo').custom(v=>texto(v,5,1000));
const pay=p=>[
    body(p).custom(v=>campos(v,['id_metodo_pago','monto','referencia','confirmado'])),
    body(p+'.id_metodo_pago').custom(v=>int(v)),
    body(p+'.monto').custom(dinero),
    body(p+'.confirmado').custom(v=>v===true).withMessage('Confirma recepción de dinero'),
    body(p+'.referencia').optional().custom(v=>texto(v,1,150))
];
export const create=[
    keys(['id_operacion','id_cliente','id_almacen','descuento','detalles','anticipo']),uuid,
    body('id_cliente').custom(v=>int(v)),body('id_almacen').custom(v=>int(v)),
    body('descuento').optional().custom(dinero),
    body('detalles').isArray({min:1,max:100}),
    body('detalles.*').custom(v=>campos(v,['id_variante','cantidad'])),
    body('detalles.*.id_variante').custom(v=>int(v)),
    body('detalles.*.cantidad').custom(v=>int(v,1000000)),
    ...pay('anticipo')
];
export const abono=[...op('pago'),...pay('pago')];
export const convertir=[...op('mercancia_entregada','observaciones'),
    body('mercancia_entregada').custom(v=>v===true),
    body('observaciones').optional().custom(v=>texto(v,1,1000))];
export const cancelar=[...op('motivo'),motivo];
export const prorrogar=[...op('motivo','dias'),motivo,body('dias').custom(v=>int(v,365))];
export const reembolsar=[...op('motivo','reembolso_confirmado','reembolsos'),motivo,
    body('reembolso_confirmado').custom(v=>v===true),
    body('reembolsos').isArray({min:1,max:100}),
    body('reembolsos.*').custom(v=>campos(v,['id_pago_apartado','monto','referencia'])),
    body('reembolsos.*.id_pago_apartado').custom(v=>int(v)),
    body('reembolsos.*.monto').custom(dinero),
    body('reembolsos.*.referencia').optional().custom(v=>texto(v,1,150))
];
export const vencimientos=[keys(['limite']),body('limite').optional().custom(v=>int(v,100))];
export const politicas=[keys(['anticipo_minimo_pct','plazo_dias']),
    body('anticipo_minimo_pct').custom(v=>int(v,100)),body('plazo_dias').custom(v=>int(v,365))];
export const list=[
    query('pagina').optional().isInt({min:1,max:1000000}),
    query('limite').optional().isInt({min:1,max:100}),
    query('buscar').optional().isString().bail().trim().isLength({max:150}),
    query('estado').optional().isIn(['activo','liquidado','convertido_venta','cancelado','vencido'])
];
export const validate=(req,res,next)=>{
    const e=validationResult(req);
    if(!e.isEmpty()) return res.status(400).json({success:false,message:'Error de validación',
        errors:e.array().map(x=>({campo:x.path||'body',mensaje:x.msg}))});
    next();
};
