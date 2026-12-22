import {AlertCircle,LoaderCircle,RefreshCw,ShoppingBag,CheckCircle2} from 'lucide-react'
import type {ReactNode} from 'react'
const fmtMoney=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:2})
export const money=(v:string|number|null|undefined)=>{
  if(typeof v==='number')return Number.isFinite(v)?fmtMoney.format(v):'—'
  if(typeof v!=='string')return '—'
  const m=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(v)
  if(!m)return '—'
  const parts=fmtMoney.formatToParts(BigInt(m[2])).map(p=>p.type==='fraction'?(m[3]||'').padEnd(2,'0'):p.value).join('')
  return (m[1]?'-':'')+parts
}
export const amount=(v:number)=>new Intl.NumberFormat('es-MX').format(v)
export const dateText=(v:string)=>{
  if(v.includes('T')&&!Number.isNaN(Date.parse(v)))return new Intl.DateTimeFormat('es-MX',{timeZone:'America/Mexico_City',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(v))
  const s=v.slice(0,10).split('-')
  return s.length===3?s[2]+'/'+s[1]+'/'+s[0]:v
}
export const dayLabel=(v:string)=>{const [,m,d]=v.split('-');return d+'/'+m}
export const originLabel=(x:string)=>({pos:'Presencial',pedido:'Pedido',apartado:'Apartado'}[x]||x)
export const statusLabel=(x:string)=>({completada:'Completada',recibida:'Recibida',cancelada:'Cancelada',cancelado:'Cancelado',pendiente:'Pendiente',confirmado:'Confirmado',preparando:'Preparando',enviado:'Enviado',entregado:'Entregado',activo:'Activo',inactivo:'Inactivo',descontinuado:'Descontinuado',liquidado:'Liquidado',convertido_venta:'Convertido',vencido:'Vencido',aprobada:'Aprobada',rechazada:'Rechazada',reembolsado:'Reembolsado',rechazado:'Rechazado',activa:'Activa',consumida:'Consumida',liberada:'Liberada',vencida:'Vencida'}[x]||x)
export function Status({value}:{value:string}){
  const tone=['completada','recibida','entregado','confirmado','convertido_venta','aprobada','liquidado','activo','activa','consumida'].includes(value)?'positive':['cancelada','cancelado','rechazada','rechazado','vencido','vencida','liberada'].includes(value)?'neutral':['pendiente','preparando','enviado'].includes(value)?'warning':'neutral'
  return <span className={'status '+tone}><span aria-hidden="true" className="dot"/>{statusLabel(value)}</span>
}
export function Brand({dark=false}:{dark?:boolean}){return <div className={'brand '+(dark?'brand-dark':'')}><span className="brand-icon"><ShoppingBag size={22} strokeWidth={2.4}/></span><div><strong>CHINO'S<span className="brand-strong"> SHOES</span></strong><small>Administración</small></div></div>}
export function Loading({label='Cargando información…'}:{label?:string}){return <div role="status" className="loading"><LoaderCircle className="spin" size={24}/>{label}</div>}
export function ErrorBox({message,onRetry}:{message:string;onRetry?:()=>void}){return <div role="alert" className="error-box"><AlertCircle size={22}/><div><strong>No se pudo completar la consulta</strong><p>{message}</p>{onRetry&&<button type="button" className="btn secondary" onClick={onRetry}><RefreshCw size={15}/>Reintentar</button>}</div></div>}
export function Empty({children}:{children:ReactNode}){return <div className="empty"><CheckCircle2 size={26}/><p>{children}</p></div>}
