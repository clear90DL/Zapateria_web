import {api,unwrap,type Envelope} from './client'
import {cents,fromCents} from './operations'
import {formError,fetchList} from './catalog'
export type CommercialKind='pedidos'|'apartados'|'devoluciones'
export type Row=Record<string,unknown>
export const listRows=(x:unknown):Row[]=>Array.isArray(x)?x.filter(y=>y&&typeof y==='object') as Row[]:[]
export const text=(v:unknown)=>typeof v==='string'||typeof v==='number'?String(v):''
export const amount=(v:unknown)=>cents(text(v))??0n
export const cash=(v:unknown)=>text(v).trim().toLowerCase()==='efectivo'
export const uuid=()=>{
 const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128
 const s=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')
 return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20)
}
export type Attempt={body:string;id:string}
export function operation(draft:Row,attempt:{current:Attempt|null}){
 const body=JSON.stringify(draft)
 if(attempt.current&&attempt.current.body!==body)throw new Error('Ya se intentó guardar otra versión. Cierra y consulta el estado del registro antes de modificar los datos.')
 if(!attempt.current)attempt.current={body,id:uuid()}
 return {...draft,id_operacion:attempt.current.id}
}
export async function mutate(path:string,method:'post'|'patch',draft:Row,attempt?:{current:Attempt|null}):Promise<Row>{
 const body=attempt?operation(draft,attempt):draft
 try{return unwrap((await api[method]<Envelope<Row>>(path,body,{timeout:60000})).data)}
 catch(e){
   // Definitive validation/conflict responses permit correction; uncertain writes retain UUID.
   const status=(e as {response?:{status?:number}})?.response?.status
   if(attempt&&status&&[400,403,404,422].includes(status))attempt.current=null
   throw new Error(formError(e)+((!status||status>=500)?' Consulta el registro antes de repetir cualquier movimiento de dinero. Si reintentas, conserva los mismos datos.':''))
 }
}
export async function createCommercial(kind:CommercialKind,draft:Row,attempt:{current:Attempt|null}){
 try{return await mutate('/'+kind,'post',draft,attempt)}
 catch(e){
   // Returns detect duplicate UUID rather than returning the previous response.
   if(kind==='devoluciones'&&attempt.current){
     const folio='DEV-'+attempt.current.id
     try{const list=await fetchList<Row>('/devoluciones',{buscar:folio,pagina:1,limite:10});const existing=list.rows.find(r=>r.numero_devolucion===folio);if(existing)return unwrap((await api.get<Envelope<Row>>('/devoluciones/'+existing.id_devolucion)).data)}catch{}
   }
   throw e
 }
}
export function estimateReturn(line:Row,qty:number){
 if(!Number.isSafeInteger(qty)||qty<0||!Number.isSafeInteger(Number(line.cantidad_vendida))||!Number.isSafeInteger(Number(line.cantidad_devuelta)))return 0n
 const n=BigInt(Number(line.cantidad_vendida)),used=BigInt(Number(line.cantidad_devuelta)),q=BigInt(qty),net=amount(line.importe_neto)
 if(n<=0n||q<0n||q+used>n)return 0n
 return net*(used+q)/n-net*used/n
}
export const validAmount=(v:string,max:bigint,min=1n)=>{const n=cents(v);return n!==null&&n>=min&&n<=max}
export const moneyValue=(v:bigint)=>fromCents(v)
