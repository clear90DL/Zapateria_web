import axios from 'axios'
import {api,unwrap,type Envelope} from './client'
import {fetchList,getProduct} from './catalog'
import {cents,fromCents,type Stock,type Num} from './operations'
export type Customer={id_cliente:number;id_usuario:number|null;nombre:string;apellido:string|null;correo:string|null;telefono:string|null;estado:'activo'|'inactivo';fecha_registro:string;tipo_cliente:'presencial'|'web'}
export type CustomerSummary={total_clientes:number;activos:number;inactivos:number;presenciales:number;web:number}
export type PaymentMethod={id_metodo_pago:number;nombre:string;estado:number|boolean}
export type PaymentInput={id_metodo_pago:number;monto:string;efectivo_recibido?:string;referencia?:string;confirmado_externamente?:boolean}
export type SalePayload={id_operacion:string;id_cliente:number|null;id_almacen:number;descuento:string;observaciones:string;detalles:{id_variante:number;cantidad:number}[];pagos:PaymentInput[]}
export type SaleDetail={id_venta:number;numero_ticket:string;cliente:string;almacen:string;id_almacen:number;id_usuario:number;usuario:string;fecha_venta:string;estado:string;origen:string;id_pedido:number|null;id_apartado:number|null;total:Num;subtotal:Num;descuento:Num;total_neto:Num;total_reembolsado_posventa:Num;efectivo_recibido?:Num;cambio?:Num;detalles?:{id_detalle_venta:number;producto:string;sku:string;cantidad:Num;precio_unitario:Num;subtotal:Num;talla:string;sistema:string;color:string}[];pagos?:{id_pago:number;metodo_pago:string;monto:Num;estado:string}[]}
export type SaleStock=Stock&{estado_producto:string;imagen_principal?:string|null}
export const customerName=(c:Customer)=>[c.nombre,c.apellido].filter(Boolean).join(' ')
export const cashMethod=(m:PaymentMethod|undefined)=>m?.nombre.trim().toLowerCase()==='efectivo'
export const operationTicket=(p:SalePayload)=>'POS-'+p.id_operacion.toLowerCase()
// For Vendedores, inactive products and hidden catalog entries return 404.
 // Mark that individual row unsellable rather than failing the entire inventory page.
export async function saleProduct(id:number,signal?:AbortSignal){
  try{return await getProduct(id,signal)}catch(e){
    if(axios.isAxiosError(e)&&e.response?.status===404)return {id_producto:id,estado:'inactivo' as const,imagen_principal:null}
    throw e
  }
}
export async function saleStock(warehouse:string,search:string,page:number,signal:AbortSignal){
  const result=await fetchList<Stock>('/inventario',{id_almacen:warehouse,buscar:search||undefined,pagina:page,limite:8},signal)
  // Inventario includes variant state but not product state. Fetch each distinct product once per page.
  const products=await Promise.all([...new Set(result.rows.map(r=>r.id_producto))].map(id=>saleProduct(id,signal)))
  const map=new Map(products.map(p=>[p.id_producto,p]))
  return {...result,rows:result.rows.map(r=>({...r,estado_producto:map.get(r.id_producto)?.estado||'inactivo',imagen_principal:map.get(r.id_producto)?.imagen_principal})) as SaleStock[]}
}
export const sellable=(r:SaleStock)=>r.estado_variante==='activo'&&r.estado_producto==='activo'&&Number.isSafeInteger(Number(r.stock_disponible))&&Number(r.stock_disponible)>0&&(cents(String(r.precio_venta))??0n)>0n
export async function findRecordedSale(payload:SalePayload){
  const ticket=operationTicket(payload)
  const list=await fetchList<SaleDetail>('/ventas',{buscar:ticket,pagina:1,limite:10})
  const row=list.rows.find(v=>v.numero_ticket===ticket)
  if(!row)return null
  const sale=unwrap((await api.get<Envelope<SaleDetail>>('/ventas/'+row.id_venta)).data)
  // Cash received and change are returned on creation but are not persisted in sale data.
  // For an exact recovered UUID they can be reconstructed from the same submitted amounts.
  const received=payload.pagos.reduce((s,p)=>s+(p.efectivo_recibido===undefined?0n:cents(p.efectivo_recibido)||0n),0n)
  const cash=payload.pagos.reduce((s,p)=>s+(p.efectivo_recibido===undefined?0n:cents(p.monto)||0n),0n)
  return {...sale,efectivo_recibido:fromCents(received),cambio:fromCents(received-cash)}
}
export async function downloadTicket(id:number){
  const r=await api.get('/ventas/'+id+'/ticket',{responseType:'blob'})
  if(!String(r.headers['content-type']||'').includes('application/pdf'))throw new Error('El servidor no devolvió un PDF.')
  const url=URL.createObjectURL(r.data),a=document.createElement('a')
  a.href=url;a.download='ticket-'+id+'.pdf';document.body.appendChild(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
