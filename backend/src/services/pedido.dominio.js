import {createHash} from 'node:crypto';
export const error=(mensaje,statusCode=409)=>Object.assign(new Error(mensaje),{statusCode});
export const MAX=999999999999n;
export function centavos(v){
    if(!['string','number'].includes(typeof v)||!/^\d{1,10}(\.\d{1,2})?$/.test(String(v)))throw error('Importe inválido',400);
    const [e,d='']=String(v).split('.');
    return BigInt(e)*100n+BigInt(d.padEnd(2,'0'));
}
export function moneda(v){
    if(v<0n||v>MAX)throw error('Importe fuera de rango');
    return String(v/100n)+'.'+String(v%100n).padStart(2,'0');
}
export const suma=xs=>xs.reduce((a,b)=>a+b,0n);
export function presupuesto(lineas,descuento=0,envio=0){
    const subtotal=suma(lineas.map(l=>centavos(l.precio_venta)*BigInt(l.cantidad)));
    const dto=centavos(descuento),costo=centavos(envio);
    if(subtotal<=0n||dto>=subtotal)throw error('Subtotal o descuento inválido');
    const total=subtotal-dto+costo;
    moneda(subtotal);moneda(total);
    return {subtotal,descuento:dto,costo_envio:costo,total};
}
export function saldos(p,pagos){
    const total=centavos(p.total);
    const confirmado=suma(pagos.filter(x=>x.estado==='confirmado').map(x=>centavos(x.monto)));
    const pendiente=suma(pagos.filter(x=>x.estado==='pendiente').map(x=>centavos(x.monto)));
    if(confirmado+pendiente>total)throw error('Importes del pedido inconsistentes');
    return {total,confirmado,pendiente,porPagar:total-confirmado,disponible:total-confirmado-pendiente};
}
export function exigirMonto(monto,limite){
    if(monto<=0n||monto>limite)throw error('Monto supera el saldo disponible o es cero');
}
export const exigirLiquidado=s=>{if(s.confirmado!==s.total||s.pendiente!==0n)throw error('El pedido requiere pago completo confirmado');};
export function unicos(xs,clave){
    if(new Set(xs.map(x=>Number(x[clave]))).size!==xs.length)throw error('No se permiten registros duplicados',400);
}
export const vigente=p=>{if(Number(p.expiro))throw error('Reserva expirada; requiere revisión o procesamiento de vencimiento');};
export const estadosAbiertos=['pendiente','confirmado','preparando','enviado'];
export const estado=(p,...estados)=>{if(!estados.includes(p.estado))throw error('Estado del pedido no permite esta operación');};
export const normalizar=v=>String(v??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function costoEnvio(tipo,dir,config){
    if(tipo==='recoger')return '0.00';
    if(!config.envio_habilitado)throw error('Envío no habilitado');
    if(!dir||!normalizar(dir.municipio)||!normalizar(dir.estado)||
        normalizar(dir.municipio)!==normalizar(config.envio_municipio)||
        normalizar(dir.estado)!==normalizar(config.envio_estado))throw error('Dirección fuera de cobertura de envío');
    return moneda(centavos(config.costo_envio));
}
export function direccionSnapshot(d){
    return [d.calle,d.numero,d.colonia,d.ciudad,d.municipio,d.estado,d.codigo_postal,
        d.referencias?'Referencias: '+d.referencias:null].filter(Boolean).join(', ');
}
const canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?
    Object.fromEntries(Object.keys(v).sort().map(k=>[k,canon(v[k])])):v;
export const huella=(accion,id,body)=>createHash('sha256').update(JSON.stringify(canon({accion,id,body}))).digest('hex');
