import {useState,type ReactNode,type FormEvent} from 'react'
import {Search,Plus,Check,AlertTriangle,type LucideIcon} from 'lucide-react'
import {fetchList,useResource,variantPath} from '../api/catalog'
import {count,type SelectVariant,type Warehouse,type Provider} from '../api/operations'
import {DataState,Pager} from './CatalogUI'
import {money} from './common'

export function SummaryCards({items,loading=false}:{items:{label:string;value:string;icon:LucideIcon;detail?:string;tone?:string}[];loading?:boolean}){
  return <div className="ops-summary">{items.map(({label,value,icon:Icon,detail,tone})=><article className="panel ops-card" key={label}><div className="ops-card-top"><span className={'ops-icon '+(tone||'')}><Icon size={20}/></span><span>{label}</span></div><strong>{loading?'…':value}</strong>{detail&&<small className="muted">{detail}</small>}</article>)}</div>
}
export function Hint({children}:{children:ReactNode}){return <div className="ops-hint"><AlertTriangle size={17}/><span>{children}</span></div>}
export function StockBadge({state}:{state:string}){return <span className={'status '+(state==='disponible'?'positive':state==='stock_bajo'?'warning':'stock-out')}><span className="dot"/>{{disponible:'Disponible',stock_bajo:'Stock bajo',agotado:'Agotado'}[state]||state}</span>}
export function SearchInput({value,onChange,placeholder,max=150}:{value:string;onChange:(v:string)=>void;placeholder:string;max?:number}){return <label className="record-search">Buscar<div className="input-icon"><Search size={17}/><input aria-label="Buscar" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={max}/></div></label>}
export function WarehouseSelect({items,value,onChange,required=false,disabled=false,all=false}:{items:Warehouse[];value:string;onChange:(v:string)=>void;required?:boolean;disabled?:boolean;all?:boolean}){
  return <label>Almacén<select aria-label="Almacén" required={required} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}><option value="">{all?'Todos los almacenes':'Selecciona almacén'}</option>{items.map(x=><option key={x.id_almacen} value={x.id_almacen} disabled={!all&&Number(x.estado)!==1}>{x.nombre}{Number(x.estado)!==1?' (inactivo)':''}</option>)}</select></label>
}
export function ProviderSelect({items,value,onChange,required=false,disabled=false,all=false}:{items:Provider[];value:string;onChange:(v:string)=>void;required?:boolean;disabled?:boolean;all?:boolean}){
  return <label>Proveedor<select aria-label="Proveedor" required={required} disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}><option value="">{all?'Todos los proveedores':'Selecciona proveedor'}</option>{items.map(x=><option key={x.id_proveedor} value={x.id_proveedor} disabled={!all&&x.estado_registro!=='activo'}>{x.nombre}{x.estado_registro!=='activo'?' (inactivo)':''}</option>)}</select></label>
}
export function VariantPicker({selected,onPick,single=false,disabled=false}:{selected:number[];onPick:(v:SelectVariant)=>void;single?:boolean;disabled?:boolean}){
  const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1)
  const result=useResource(signal=>fetchList<SelectVariant>(variantPath,{pagina:page,limite:6,buscar:search||undefined,estado:'activo'},signal),[page,search])
  const searchNow=()=>{setSearch(draft.trim());setPage(1);result.reload()}
  // Do not nest forms; use buttons and handle Enter locally instead.
  const handleEnter=(e:FormEvent)=>{e.preventDefault();searchNow()}
  return <div className="variant-picker">
    <div className="picker-search"><label className="input-icon"><Search size={17}/><input aria-label="Buscar variante" placeholder="Producto, SKU o código de barras" value={draft} maxLength={150} disabled={disabled} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')handleEnter(e)}}/></label><button type="button" className="btn secondary" disabled={disabled} onClick={searchNow}>Buscar variante</button></div>
    <DataState {...result} retry={result.reload} empty={!result.data?.rows.length}><div className="picker-results">{result.data?.rows.map(v=>{
      const picked=selected.includes(v.id_variante),inactive=v.estado!=='activo'||v.estado_producto!=='activo'
      return <div className="picker-row" key={v.id_variante}><div><strong>{v.producto||'Variante #'+v.id_variante}</strong><small className="table-sub">{v.sku} · {v.sistema_talla} {v.talla} · {v.color}</small>{inactive&&<small className="muted">Producto inactivo</small>}</div><div className="picker-action">{v.costo!==undefined&&<small className="muted">Costo: {money(v.costo)}</small>}<button type="button" className={'btn '+(picked?'secondary':'primary')+' small'} disabled={disabled||picked||inactive} aria-label={(single?'Seleccionar ':'Agregar ')+v.sku} onClick={()=>onPick(v)}>{picked?<Check size={15}/>:<Plus size={15}/>} {picked?'Elegida':single?'Seleccionar':'Agregar'}</button></div></div>
    })}</div></DataState>
    <Pager page={page} pagination={result.data?.pagination} busy={disabled||result.busy} onPage={setPage}/>
  </div>
}
export function StockNumbers({actual,reserved,available}:{actual:string|number;reserved:string|number;available:string|number}){
 return <div className="stock-number-grid"><div><small>Stock físico</small><strong>{count(actual)}</strong></div><div><small>Reservado</small><strong>{count(reserved)}</strong></div><div><small>Disponible</small><strong>{count(available)}</strong></div></div>
}
