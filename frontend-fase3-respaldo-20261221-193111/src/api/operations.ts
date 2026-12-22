import {api,unwrap,type Envelope} from './client'
import {fetchList,type Variant} from './catalog'
export type Num=string|number
export type Warehouse={id_almacen:number;nombre:string;ubicacion:string|null;estado:number|boolean}
export type Provider={id_proveedor:number;nombre:string;contacto:string|null;telefono:string|null;correo:string|null;direccion:string|null;ciudad:string|null;estado:string|null;estado_registro:'activo'|'inactivo';fecha_registro?:string}
export type StockState='agotado'|'stock_bajo'|'disponible'
export type Stock={id_inventario:number;id_variante:number;id_almacen:number;id_producto:number;producto:string;modelo:string|null;sku:string;codigo_barras:string|null;talla:string;sistema:string;color:string;codigo_hex:string|null;almacen:string;precio_venta:Num;estado_variante:string;stock_actual:Num;stock_reservado:Num;stock_disponible:Num;stock_minimo:Num;fecha_actualizacion:string;estado_stock:StockState}
export type StockSummary={total_registros:Num;stock_actual:Num;stock_reservado:Num;stock_disponible:Num;agotados:Num;stock_bajo:Num;disponibles:Num}
export type Movement={id_movimiento:number;id_inventario:number;id_usuario:number;usuario:string;producto:string;sku:string;almacen:string;tipo_movimiento:string;cantidad:Num;stock_anterior:Num;stock_nuevo:Num;reservado_anterior:Num;reservado_nuevo:Num;observaciones:string|null;fecha_movimiento:string}
export type PurchaseState='pendiente'|'recibida'|'cancelada'
export type PurchaseLine={id_detalle_compra:number;id_variante:number;producto:string;sku:string;talla:string;sistema:string;color:string;cantidad:Num;costo_unitario:Num;subtotal:Num}
export type Purchase={id_compra:number;id_proveedor:number;proveedor:string;id_usuario:number;usuario:string;id_almacen:number;almacen:string;fecha_compra:string;subtotal:Num;descuento:Num;total:Num;estado:PurchaseState;observaciones:string|null;detalles?:PurchaseLine[]}
export type PurchaseSummary={total_compras:Num;pendientes:Num;recibidas:Num;canceladas:Num;total_invertido:Num;total_pendiente:Num}
export type ProviderSummary={total_proveedores:Num;activos:Num;inactivos:Num}
export type SelectVariant=Variant&{producto:string;modelo?:string|null;estado_producto:string}
export function count(v:Num|null|undefined){return v==null||!Number.isFinite(Number(v))?'—':new Intl.NumberFormat('es-MX').format(Number(v))}
export function dateTime(v:string|null|undefined){
  if(!v)return '—'
  // MySQL strings are local database time; ISO strings represent an instant.
  if(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(v)){const [d,t]=v.split(' ');return d.split('-').reverse().join('/')+' '+t.slice(0,5)}
  const d=new Date(v)
  return Number.isNaN(d.valueOf())?'—':new Intl.DateTimeFormat('es-MX',{dateStyle:'short',timeStyle:'short',timeZone:'America/Mexico_City'}).format(d)
}
export async function getData<T>(path:string,signal?:AbortSignal){return unwrap((await api.get<Envelope<T>>(path,{signal})).data)}
export async function allOptions<T>(path:string,params:Record<string,string|number|undefined>,signal?:AbortSignal){
  const rows:T[]=[]
  let page=1,last=1
  do{const result=await fetchList<T>(path,{...params,pagina:page,limite:100},signal);rows.push(...result.rows);last=result.pagination.total_paginas;page++}while(page<=last)
  return rows
}
export const warehouses=(signal?:AbortSignal,activeOnly=true)=>allOptions<Warehouse>('/almacenes',{estado:activeOnly?'1':undefined},signal)
export const providers=(signal?:AbortSignal,activeOnly=true)=>allOptions<Provider>('/proveedores',{estado_registro:activeOnly?'activo':undefined},signal)
export const MAX_CENTS=999999999999n
export function cents(v:string){if(!/^\d{1,10}(\.\d{1,2})?$/.test(v))return null;const [whole,dec='']=v.split('.');return BigInt(whole)*100n+BigInt(dec.padEnd(2,'0'))}
export function fromCents(v:bigint){const negative=v<0n;const x=negative?-v:v;return (negative?'-':'')+String(x/100n)+'.'+String(x%100n).padStart(2,'0')}
export function integer(v:string,min:number,max:number){return /^\d+$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>=min&&Number(v)<=max}
export const movementLabel=(v:string)=>({entrada_inicial:'Entrada inicial',entrada_ajuste:'Entrada por ajuste',salida_ajuste:'Salida por ajuste',entrada_compra:'Entrada por compra',salida_venta:'Salida por venta',entrada_devolucion:'Entrada por devolución',reserva:'Reserva',liberacion_reserva:'Liberación de reserva'}[v]||v.replaceAll('_',' '))
