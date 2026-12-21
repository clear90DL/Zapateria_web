import {createHash} from 'node:crypto';
export const error=(mensaje,statusCode=409)=>Object.assign(new Error(mensaje),{statusCode});
export const MAX=999999999999n;
export function centavos(v){
    if(!['string','number'].includes(typeof v)||!/^\d{1,10}(\.\d{1,2})?$/.test(String(v)))
        throw error('Importe inválido',400);
    const [e,d='']=String(v).split('.');
    return BigInt(e)*100n+BigInt(d.padEnd(2,'0'));
}
export function moneda(v){
    if(v<0n||v>MAX) throw error('Importe fuera de rango');
    return String(v/100n)+'.'+String(v%100n).padStart(2,'0');
}
export const suma=xs=>xs.reduce((a,b)=>a+b,0n);
export const minimo=(total,pct)=>(total*BigInt(pct)+99n)/100n;
export function presupuesto(lineas,descuento){
    const bruto=suma(lineas.map(l=>centavos(l.precio_venta)*BigInt(l.cantidad)));
    moneda(bruto);
    const dto=centavos(descuento??0);
    if(dto>=bruto) throw error('El descuento debe ser menor al subtotal');
    return {subtotal:bruto,descuento:dto,total:bruto-dto};
}
export function saldo(a,pagos){
    const total=centavos(a.total);
    const confirmados=suma(pagos.filter(p=>p.estado==='confirmado').map(p=>centavos(p.monto)));
    if(confirmados>total) throw error('Saldo inconsistente');
    return {total,confirmados,pendiente:total-confirmados};
}
export function exigirAbono(monto,pendiente,anticipo=1n){
    if(monto<anticipo||monto<=0n) throw error('El abono no alcanza el importe mínimo');
    if(monto>pendiente) throw error('El abono supera el saldo pendiente');
}
export function unicos(xs,clave){
    const set=new Set(xs.map(x=>Number(x[clave])));
    if(set.size!==xs.length) throw error('No se permiten registros duplicados',400);
}
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'
    ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
export const huella=(accion,id,body)=>createHash('sha256')
    .update(JSON.stringify(canonical({accion,id,body}))).digest('hex');
