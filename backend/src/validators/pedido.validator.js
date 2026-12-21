import {body,param,query,validationResult} from 'express-validator';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const campos=(v,ks)=>obj(v)&&Object.keys(v).every(k=>ks.includes(k));
const int=(v,max=2147483647)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=max;
const dinero=v=>['string','number'].includes(typeof v)&&/^\d{1,10}(\.\d{1,2})?$/.test(String(v));
const texto=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const keys=ks=>body().custom(v=>campos(v,ks)).withMessage('Campos no permitidos');
const uuid=body('id_operacion').isString().bail().matches(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i).withMessage('UUID v4 requerido');
export const id=[param('id').isInt({min:1,max:2147483647})];
const pagoId=param('idPago').isInt({min:1,max:2147483647});
const op=(...ks)=>[...id,keys(['id_operacion',...ks]),uuid];
const motivo=body('motivo').custom(v=>texto(v,5,1000));
const obs=body('observaciones').optional().custom(v=>texto(v,1,1000));
export const create=[
    keys(['id_operacion','id_cliente','id_almacen','id_direccion','tipo_entrega','descuento','detalles','observaciones']),uuid,
    body('id_cliente').optional().custom(v=>int(v)),
    body('id_almacen').custom(v=>int(v)),
    body('id_direccion').optional().custom(v=>int(v)),
    body('tipo_entrega').isIn(['recoger','envio']),
    body('descuento').optional().custom(dinero),obs,
    body('detalles').isArray({min:1,max:100}),
    body('detalles.*').custom(v=>campos(v,['id_variante','cantidad'])),
    body('detalles.*.id_variante').custom(v=>int(v)),
    body('detalles.*.cantidad').custom(v=>int(v,1000000))
];
export const pago=[...op('id_metodo_pago','monto','referencia'),
    body('id_metodo_pago').custom(v=>int(v)),
    body('monto').custom(dinero),body('referencia').optional().custom(v=>texto(v,1,150))];
export const pagoConfirmar=[...op('pago_recibido','observaciones'),pagoId,
    body('pago_recibido').custom(v=>v===true).withMessage('Confirma recepción del dinero'),obs];
export const pagoRechazar=[...op('dinero_no_recibido','motivo'),pagoId,
    body('dinero_no_recibido').custom(v=>v===true).withMessage('Confirma que no se recibió el dinero'),motivo];
export const cambio=[...op('observaciones'),obs];
export const enviar=[...op('mercancia_enviada','referencia_envio','observaciones'),obs,
    body('mercancia_enviada').custom(v=>v===true),body('referencia_envio').optional().custom(v=>texto(v,1,150))];
export const entregar=[...op('mercancia_entregada','observaciones'),obs,
    body('mercancia_entregada').custom(v=>v===true)];
export const cancelar=[...op('motivo'),motivo];
export const prorrogar=[...op('horas','motivo'),motivo,body('horas').custom(v=>int(v,720))];
export const reembolsar=[...op('motivo','reembolso_confirmado','reembolsos'),motivo,
    body('reembolso_confirmado').custom(v=>v===true),
    body('reembolsos').isArray({min:1,max:100}),
    body('reembolsos.*').custom(v=>campos(v,['id_pago','monto','referencia'])),
    body('reembolsos.*.id_pago').custom(v=>int(v)),
    body('reembolsos.*.monto').custom(dinero),
    body('reembolsos.*.referencia').optional().custom(v=>texto(v,1,150))];
export const vencimientos=[keys(['limite']),body('limite').optional().custom(v=>int(v,100))];
export const politicas=[
    keys(['plazo_horas','envio_habilitado','costo_envio','envio_municipio','envio_estado']),
    body('plazo_horas').custom(v=>int(v,720)),
    body('envio_habilitado').custom(v=>typeof v==='boolean'),
    body('costo_envio').custom(dinero),
    body('envio_municipio').custom(v=>texto(v,0,100)),
    body('envio_estado').custom(v=>texto(v,0,100)),
    body().custom(v=>!v||v.envio_habilitado!==true||(texto(v.envio_municipio,1,100)&&texto(v.envio_estado,1,100)))
        .withMessage('Configura cobertura al habilitar el envío')
];
export const list=[
    query('pagina').optional().isInt({min:1,max:1000000}),
    query('limite').optional().isInt({min:1,max:100}),
    query('buscar').optional().isString().bail().trim().isLength({max:150}),
    query('estado').optional().isIn(['pendiente','confirmado','preparando','enviado','entregado','cancelado'])
];
export const validate=(req,res,next)=>{
    const e=validationResult(req);
    if(!e.isEmpty())return res.status(400).json({success:false,message:'Error de validación',
        errors:e.array().map(x=>({campo:x.path||'body',mensaje:x.msg}))});
    next();
};
