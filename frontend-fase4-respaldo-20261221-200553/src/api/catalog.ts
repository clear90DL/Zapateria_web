import {useEffect,useState} from 'react'
import axios from 'axios'
import {api,errorMessage,unwrap,type Envelope} from './client'

export type ProductState='activo'|'inactivo'|'descontinuado'
export type Gender='caballero'|'dama'|'unisex'|'infantil'
export type Product={id_producto:number;id_categoria:number;categoria:string;id_marca:number|null;marca:string|null;nombre:string;modelo:string|null;descripcion:string|null;genero:Gender;precio_referencia:string|number;estado:ProductState;total_variantes:number;imagen_principal:string|null}
export type Variant={id_variante:number;id_producto:number;id_talla:number;id_color:number;talla:string;sistema_talla:string;color:string;codigo_hex:string|null;sku:string;codigo_barras:string|null;precio_venta:string|number;costo?:string|number;estado:'activo'|'inactivo'}
export type ImageRecord={id_imagen:number;id_producto:number;url_imagen:string;es_principal:number|boolean}
export type CatalogKind='categorias'|'marcas'|'colores'|'tallas'
export type CatalogItem={id_categoria?:number;id_marca?:number;id_color?:number;id_talla?:number;nombre?:string;descripcion?:string|null;codigo_hex?:string|null;sistema?:string;valor?:string;estado:number|boolean}
export type Pagination={pagina:number;limite:number;total:number;total_paginas:number}
export const catalogInfo={
  categorias:{label:'Categorías',singular:'Categoría',id:'id_categoria' as const,max:100},
  marcas:{label:'Marcas',singular:'Marca',id:'id_marca' as const,max:100},
  colores:{label:'Colores',singular:'Color',id:'id_color' as const,max:50},
  tallas:{label:'Tallas',singular:'Talla',id:'id_talla' as const,max:10}
}
export const genders:Gender[]=['caballero','dama','unisex','infantil']
export const variantPath=import.meta.env.VITE_VARIANTS_PATH||'/variantes'
export const imagesPath=import.meta.env.VITE_IMAGES_PATH||'/imagenes'
export const productStates:ProductState[]=['activo','inactivo','descontinuado']
export const capitalize=(v:string)=>v.charAt(0).toUpperCase()+v.slice(1)
export const catalogLabel=(kind:CatalogKind,item:CatalogItem)=>kind==='tallas'?`${item.sistema} ${item.valor}`:item.nombre||'—'
export const catalogId=(kind:CatalogKind,item:CatalogItem)=>Number(item[catalogInfo[kind].id])
export const active=(item:CatalogItem)=>Number(item.estado)===1
export const moneyPattern='[0-9]{1,10}(\\.[0-9]{1,2})?'
export function formError(e:unknown){
  const errors=axios.isAxiosError(e)?e.response?.data?.errors:null
  if(Array.isArray(errors)&&errors.length)return errors.map(x=>typeof x.mensaje==='string'?x.mensaje:typeof x.msg==='string'?x.msg:'Dato inválido').join(' · ')
  return errorMessage(e)
}
export function imageUrl(path:string|null|undefined){
  if(!path)return undefined
  // El backend guarda rutas relativas /uploads/productos/...; las URL absolutas
  // se resuelven únicamente si usan HTTP(S).
  if(path.startsWith('/uploads/')){
    const base=import.meta.env.VITE_API_BASE_URL||'/api/v1'
    return new URL(path,new URL(base,window.location.origin).origin).href
  }
  try{const url=new URL(path);return ['http:','https:'].includes(url.protocol)?url.href:undefined}catch{return undefined}
}
type Params=Record<string,string|number|undefined>
export async function fetchList<T>(path:string,params:Params,signal?:AbortSignal){
  const r=await api.get<Envelope<T[]>&{paginacion:Pagination}>(path,{params,signal})
  const rows=unwrap(r.data)
  if(!Array.isArray(rows)||!r.data.paginacion)throw new Error('La API no devolvió la lista y paginación esperadas.')
  return {rows,pagination:r.data.paginacion}
}
export async function fetchAll(kind:CatalogKind,signal?:AbortSignal){
  const results:CatalogItem[]=[]
  let p=1,total=1
  do{
    const r=await fetchList<CatalogItem>('/'+kind,{pagina:p,limite:100},signal)
    results.push(...r.rows);total=r.pagination.total_paginas;p++
  }while(p<=total)
  return results
}
export function useResource<T>(loader:(signal:AbortSignal)=>Promise<T>,deps:unknown[]){
  const [data,setData]=useState<T|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0)
  useEffect(()=>{
    const c=new AbortController()
    setData(null);setBusy(true);setError('')
    loader(c.signal).then(d=>{if(!c.signal.aborted)setData(d)}).catch(e=>{if(!c.signal.aborted)setError(formError(e))}).finally(()=>{if(!c.signal.aborted)setBusy(false)})
    return()=>c.abort()
  // Consumers pass all values that determine the request.
  },[...deps,revision])
  return {data,busy,error,reload:()=>setRevision(r=>r+1)}
}
export async function getProduct(id:number,signal?:AbortSignal){return unwrap((await api.get<Envelope<Product>>('/productos/'+id,{signal})).data)}
