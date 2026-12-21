import {useState,useRef,type FormEvent} from 'react'
import {Link,useNavigate,useParams,useLocation} from 'react-router-dom'
import {ShoppingBag,Clock,PackageCheck,Wallet,Plus,Eye,ArrowLeft,Trash2,XCircle,ClipboardCheck} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {fetchList,formError,moneyPattern,useResource} from '../api/catalog'
import {cents,count,dateTime,fromCents,getData,integer,MAX_CENTS,providers,warehouses,type Purchase,type PurchaseSummary,type SelectVariant} from '../api/operations'
import {useAuth} from '../auth/AuthProvider'
import {money,Status,Loading,ErrorBox,Empty,statusLabel} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ConfirmAction,Notice} from '../components/CatalogUI'
import {Hint,SummaryCards,SearchInput,ProviderSelect,WarehouseSelect,VariantPicker} from '../components/OperationsUI'

const states=['pendiente','recibida','cancelada']
function usePurchaseAccess(){
 const {user}=useAuth(),permissions=user?.permisos||[]
 const supplier=permissions.includes('proveedores.gestionar'),warehouse=permissions.includes('almacenes.ver'),variant=permissions.includes('productos.ver')||permissions.includes('catalogo.ver')
 return {supplier,warehouse,variant,canView:permissions.includes('compras.ver'),canCreate:permissions.includes('compras.crear'),canReceive:permissions.includes('compras.recibir'),required:supplier&&warehouse&&variant}
}
export function PurchasesPage(){
 const access=usePurchaseAccess()
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[state,setState]=useState(''),[provider,setProvider]=useState(''),[warehouse,setWarehouse]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[dates,setDates]=useState({start:'',end:''}),[page,setPage]=useState(1),[filterError,setFilterError]=useState('')
 const opts=useResource(async signal=>{const [suppliers,stores]=await Promise.all([access.supplier?providers(signal,false):Promise.resolve([]),access.warehouse?warehouses(signal,false):Promise.resolve([])]);return {suppliers,stores}},[access.supplier,access.warehouse])
 const list=useResource(signal=>fetchList<Purchase>('/compras',{pagina:page,limite:10,buscar:search||undefined,estado:state||undefined,id_proveedor:provider||undefined,id_almacen:warehouse||undefined,fecha_inicio:dates.start||undefined,fecha_fin:dates.end||undefined},signal),[page,search,state,provider,warehouse,dates.start,dates.end])
 const summary=useResource(signal=>getData<PurchaseSummary>('/compras/resumen',signal),[])
 function refresh(){list.reload();summary.reload();opts.reload()}
 function filter(e:FormEvent){e.preventDefault();if(from&&to&&to<from){setFilterError('La fecha final no puede ser anterior a la inicial.');return}setFilterError('');setSearch(draft.trim());setDates({start:from,end:to});setPage(1);list.reload()}
 function clear(){setDraft('');setSearch('');setState('');setProvider('');setWarehouse('');setFrom('');setTo('');setDates({start:'',end:''});setPage(1);setFilterError('');list.reload()}
 const s=summary.data
 return <>
 <PageTitle title="Compras" description="Registra pedidos a proveedores y recibe mercancía en inventario."><Reload busy={list.busy||summary.busy} onClick={refresh}/>{access.canCreate&&(access.required?<Link className="btn primary" to="/admin/compras/nueva"><Plus size={18}/>Nueva compra</Link>:<button className="btn primary" disabled><Plus size={18}/>Nueva compra</button>)}</PageTitle>
 {access.canCreate&&!access.required&&<Hint>Para crear compras la cuenta necesita consultar almacenes y productos, y gestionar proveedores. Solicita esos permisos si faltan.</Hint>}
 {summary.error?<ErrorBox message={summary.error} onRetry={summary.reload}/>:<SummaryCards loading={summary.busy} items={[{label:'Compras registradas',value:count(s?.total_compras),icon:ShoppingBag,detail:count(s?.canceladas)+' canceladas'},{label:'Pendientes de recepción',value:count(s?.pendientes),icon:Clock,tone:'amber',detail:money(s?.total_pendiente)+' por recibir'},{label:'Compras recibidas',value:count(s?.recibidas),icon:PackageCheck,detail:'Mercancía ingresada en inventario'},{label:'Importe de compras recibidas',value:money(s?.total_invertido),icon:Wallet,tone:'blue',detail:'Importe neto histórico, no flujo de caja'}]}/>}
 <section className="panel records-panel ops-list"><div className="section-heading"><div><h2>Historial de compras</h2><p className="muted">Resumen global de compras; aplica filtros para consultar registros específicos.</p></div></div>
  <form className="record-filters" onSubmit={filter}><SearchInput value={draft} onChange={setDraft} placeholder="Folio o proveedor"/><label>Estado<select aria-label="Estado" value={state} onChange={e=>{setState(e.target.value);setPage(1)}}><option value="">Todos</option>{states.map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select></label>{access.supplier&&<ProviderSelect items={opts.data?.suppliers||[]} value={provider} onChange={v=>{setProvider(v);setPage(1)}} disabled={!opts.data} all/>}{access.warehouse&&<WarehouseSelect items={opts.data?.stores||[]} value={warehouse} onChange={v=>{setWarehouse(v);setPage(1)}} disabled={!opts.data} all/>}<label>Desde<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Hasta<input type="date" value={to} min={from||undefined} onChange={e=>setTo(e.target.value)}/></label><button className="btn primary">Buscar</button><button className="btn secondary" type="button" onClick={clear}>Limpiar</button></form>
  {filterError&&<div className="inline-error" role="alert">{filterError}</div>}{opts.error&&<ErrorBox message={opts.error} onRetry={opts.reload}/>}
  <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Folio / fecha</th><th>Proveedor</th><th>Almacén</th><th>Usuario</th><th>Estado</th><th className="num">Total</th><th className="num">Detalle</th></tr></thead><tbody>{list.data?.rows.map(c=><tr key={c.id_compra}><td><strong>#{c.id_compra}</strong><small className="table-sub">{dateTime(c.fecha_compra)}</small></td><td>{c.proveedor}</td><td>{c.almacen}</td><td>{c.usuario}</td><td><Status value={c.estado}/></td><td className="num strong">{money(c.total)}</td><td className="num"><Link className="btn secondary small" to={'/admin/compras/'+c.id_compra}><Eye size={16}/>Ver</Link></td></tr>)}</tbody></table></div></DataState>
  <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
 </section>
 </>
}
type DraftLine={variant:SelectVariant;quantity:string;cost:string}
export function NewPurchasePage(){
 const access=usePurchaseAccess(),navigate=useNavigate(),busyRef=useRef(false)
 const [vendor,setVendor]=useState(''),[warehouse,setWarehouse]=useState(''),[lines,setLines]=useState<DraftLine[]>([]),[discount,setDiscount]=useState('0.00'),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const opts=useResource(async signal=>{if(!access.required)return {suppliers:[],stores:[]};const [suppliers,stores]=await Promise.all([providers(signal),warehouses(signal)]);return {suppliers,stores}},[access.required])
 const selected=lines.map(l=>l.variant.id_variante)
 const validLines=lines.length>0&&lines.length<=100&&lines.every(l=>integer(l.quantity,1,100000)&&cents(l.cost)!==null)
 const subtotal=lines.reduce((sum,l)=>sum+(integer(l.quantity,1,100000)?BigInt(l.quantity)*(cents(l.cost)??0n):0n),0n)
 const discountCents=cents(discount),total=discountCents===null?null:subtotal-discountCents
 const validTotals=validLines&&discountCents!==null&&discountCents<=subtotal&&subtotal<=MAX_CENTS
 const ready=access.required&&!!opts.data&&opts.data.suppliers.some(x=>x.id_proveedor===Number(vendor)&&x.estado_registro==='activo')&&opts.data.stores.some(x=>x.id_almacen===Number(warehouse)&&Number(x.estado)===1)&&validTotals
 function add(v:SelectVariant){setLines(current=>current.length>=100||current.some(l=>l.variant.id_variante===v.id_variante)?current:[...current,{variant:v,quantity:'1',cost:v.costo===undefined?'':String(v.costo)}])}
 function change(id:number,field:'quantity'|'cost',v:string){setLines(rows=>rows.map(l=>l.variant.id_variante===id?{...l,[field]:v}:l))}
 async function save(e:FormEvent){
  e.preventDefault();if(busyRef.current)return
  if(!ready){setError('Verifica proveedor, almacén, cantidades, costos y descuento.');return}
  busyRef.current=true;setBusy(true);setError('')
  try{
    const r=await api.post<Envelope<Purchase>>('/compras',{id_proveedor:Number(vendor),id_almacen:Number(warehouse),descuento:fromCents(discountCents!),observaciones:note.trim()||null,detalles:lines.map(l=>({id_variante:l.variant.id_variante,cantidad:Number(l.quantity),costo_unitario:fromCents(cents(l.cost)!)}))})
    const c=unwrap(r.data);navigate(access.canView?'/admin/compras/'+c.id_compra:'/admin',{replace:true,state:{notice:r.data.message||'Compra registrada correctamente.'}})
  }catch(e){setError(formError(e)+' Si la conexión se interrumpió, revisa el historial antes de volver a registrar la compra.')}finally{busyRef.current=false;setBusy(false)}
 }
 return <>
 <Link className="back-link" to="/admin/compras"><ArrowLeft size={17}/>Volver a compras</Link>
 <PageTitle title="Nueva compra" description="Registra una compra pendiente. La mercancía se ingresa al recibirla."/>
 {!access.required?<Hint>Necesitas los permisos almacenes.ver, proveedores.gestionar y consulta de productos o catálogo para seleccionar las referencias.</Hint>:opts.busy?<Loading label="Cargando proveedores y almacenes…"/>:opts.error?<ErrorBox message={opts.error} onRetry={opts.reload}/>:<>
  {(!opts.data?.suppliers.length||!opts.data?.stores.length)&&<Hint>Se necesita al menos un proveedor y un almacén activos. Regístralos o actívalos antes de crear una compra.</Hint>}
  <form className="purchase-form" onSubmit={save}>
   <fieldset disabled={busy} className="purchase-fields">
   <section className="panel purchase-origin"><h2>Datos de compra</h2><div className="form-grid form-fields"><ProviderSelect items={opts.data?.suppliers||[]} value={vendor} onChange={setVendor} required/><WarehouseSelect items={opts.data?.stores||[]} value={warehouse} onChange={setWarehouse} required/><label className="wide-field">Observaciones (opcional)<textarea rows={2} value={note} onChange={e=>setNote(e.target.value)} maxLength={2000} placeholder="Datos de referencia de la compra"/></label></div></section>
   <div className="purchase-workspace">
    <section className="panel purchase-catalog"><h2>Agregar mercancía</h2><p className="muted">Busca y agrega las variantes que vas a comprar.</p><VariantPicker selected={selected} onPick={add} disabled={busy||lines.length>=100}/></section>
    <section className="panel purchase-cart"><div className="section-heading"><div><h2>Detalle de la compra</h2><p className="muted">{lines.length} de 100 variantes · {count(lines.reduce((sum,l)=>sum+(integer(l.quantity,1,100000)?Number(l.quantity):0),0))} unidades</p></div></div>
     {lines.length===0?<Empty>Agrega una variante para comenzar.</Empty>:<div className="purchase-lines">{lines.map(l=>{
      const id=l.variant.id_variante,cost=cents(l.cost),lineTotal=cost!==null&&integer(l.quantity,1,100000)?cost*BigInt(l.quantity):null
      return <div className="purchase-line" key={id}><div className="purchase-line-title"><div><strong>{l.variant.producto}</strong><small className="table-sub">{l.variant.sku} · {l.variant.sistema_talla} {l.variant.talla} · {l.variant.color}</small></div><button type="button" className="icon-btn danger-icon" aria-label={'Quitar '+l.variant.sku} title="Quitar variante" onClick={()=>setLines(rows=>rows.filter(r=>r.variant.id_variante!==id))}><Trash2 size={17}/></button></div><div className="line-fields form-fields"><label>Cantidad<input aria-label={'Cantidad '+l.variant.sku} type="number" min={1} max={100000} step={1} required value={l.quantity} onChange={e=>change(id,'quantity',e.target.value)}/></label><label>Costo unitario (MXN)<input aria-label={'Costo '+l.variant.sku} inputMode="decimal" pattern={moneyPattern} required value={l.cost} onChange={e=>change(id,'cost',e.target.value)}/></label><div className="line-total"><small>Importe</small><strong>{lineTotal!==null?money(fromCents(lineTotal)):'—'}</strong></div></div></div>
     })}</div>}
     <div className="purchase-totals form-fields"><div className="total-row"><span>Subtotal</span><strong>{validLines?money(fromCents(subtotal)):'—'}</strong></div><label>Descuento de la compra (MXN)<input inputMode="decimal" pattern={moneyPattern} required value={discount} onChange={e=>setDiscount(e.target.value)}/></label>{discountCents!==null&&discountCents>subtotal&&<Hint>El descuento no puede superar el subtotal.</Hint>}{subtotal>MAX_CENTS&&<Hint>El subtotal excede el límite monetario admitido por la base de datos.</Hint>}<div className="total-row grand-total"><span>Total estimado</span><strong>{validTotals&&total!==null?money(fromCents(total)):'—'}</strong></div>
      <p className="muted">Los importes definitivos los calcula el servidor. El inventario no cambia al registrar la compra.</p>
     </div>
    </section>
   </div>
   </fieldset>
   {error&&<div role="alert" className="inline-error">{error}</div>}
   <div className="form-action-bar"><Link className={'btn secondary'+(busy?' disabled-link':'')} to="/admin/compras" onClick={e=>{if(busy)e.preventDefault()}}>Cancelar</Link><button className="btn primary" disabled={busy||!ready}><ShoppingBag size={17}/>{busy?'Registrando…':'Registrar compra pendiente'}</button></div>
  </form>
 </>}
 </>
}
export function PurchaseDetailPage(){
 const access=usePurchaseAccess(),id=Number(useParams().id),location=useLocation()
 const [action,setAction]=useState<'recibir'|'cancelar'|null>(null),[notice,setNotice]=useState(typeof location.state?.notice==='string'?location.state.notice:''),[override,setOverride]=useState<Purchase|null>(null)
 const query=useResource(signal=>Number.isInteger(id)&&id>0&&id<=2147483647?getData<Purchase>('/compras/'+id,signal):Promise.reject(new Error('Identificador de compra inválido.')),[id])
 const purchase=override?.id_compra===id?override:query.data
 const refresh=()=>{setOverride(null);query.reload()}
 async function confirm(){
  if(!action||!purchase||purchase.estado!=='pendiente')throw new Error('La compra ya no está pendiente.')
  const r=await api.patch<Envelope<Purchase>>('/compras/'+id+'/'+action,undefined,{timeout:60000})
  setOverride(unwrap(r.data));setNotice(r.data.message||'Compra actualizada.');setAction(null)
 }
 return <>
 <Link className="back-link" to="/admin/compras"><ArrowLeft size={17}/>Volver a compras</Link>
 {query.busy?<Loading/>:query.error?<ErrorBox message={query.error} onRetry={refresh}/>:purchase&&<>
  <PageTitle title={'Compra #'+purchase.id_compra} description={dateTime(purchase.fecha_compra)+' · '+purchase.proveedor}><Reload busy={query.busy} onClick={refresh}/>{purchase.estado==='pendiente'&&access.canCreate&&<button className="btn secondary" onClick={()=>setAction('cancelar')}><XCircle size={17}/>Cancelar compra</button>}{purchase.estado==='pendiente'&&access.canReceive&&<button className="btn primary" onClick={()=>setAction('recibir')}><ClipboardCheck size={17}/>Recibir mercancía</button>}</PageTitle>
  <Notice message={notice}/>
  <div className={'purchase-status '+purchase.estado}><Status value={purchase.estado}/><span>{purchase.estado==='pendiente'?'La mercancía aún no ha ingresado al inventario.':purchase.estado==='recibida'?'La compra fue recibida; el backend registró la entrada de mercancía.':'Compra cancelada sin recepción.'}</span></div>
  <section className="panel"><div className="purchase-detail-meta"><div><small>Proveedor</small><strong>{purchase.proveedor}</strong></div><div><small>Almacén</small><strong>{purchase.almacen}</strong></div><div><small>Usuario</small><strong>{purchase.usuario}</strong></div><div><small>Fecha de compra</small><strong>{dateTime(purchase.fecha_compra)}</strong></div></div>{purchase.observaciones&&<div className="detail-note"><strong>Observaciones</strong><p>{purchase.observaciones}</p></div>}</section>
  <section className="panel records-panel ops-list purchase-detail-lines"><div className="section-heading"><div><h2>Mercancía registrada</h2><p className="muted">{purchase.detalles?.length??0} variantes</p></div></div>
  {!purchase.detalles?.length?<Empty>No hay detalles de compra.</Empty>:<div className="table-scroll"><table><thead><tr><th>Producto</th><th>Talla</th><th>Color</th><th className="num">Cantidad</th><th className="num">Costo unitario</th><th className="num">Importe</th></tr></thead><tbody>{purchase.detalles.map(l=><tr key={l.id_detalle_compra}><td><strong>{l.producto}</strong><small className="table-sub">{l.sku}</small></td><td>{l.sistema} {l.talla}</td><td>{l.color}</td><td className="num">{count(l.cantidad)}</td><td className="num">{money(l.costo_unitario)}</td><td className="num strong">{money(l.subtotal)}</td></tr>)}</tbody></table></div>}
  <div className="purchase-final-totals"><div className="total-row"><span>Subtotal</span><strong>{money(purchase.subtotal)}</strong></div><div className="total-row"><span>Descuento</span><strong>{money(purchase.descuento)}</strong></div><div className="total-row grand-total"><span>Total</span><strong>{money(purchase.total)}</strong></div></div>
  </section>
  {action&&<ConfirmAction title={action==='recibir'?'Confirmar recepción':'Cancelar compra'} text={action==='recibir'?`¿Confirmas que llegó toda la mercancía de la compra #${id} a ${purchase.almacen}? El servidor registrará las entradas de stock, movimientos y costo promedio. Esta acción solo se permite una vez.`:`¿Deseas cancelar la compra pendiente #${id}? El inventario no se modificará. La compra conservará su historial.`} actionLabel={action==='recibir'?'Confirmar recepción':'Cancelar compra'} onClose={()=>setAction(null)} onSave={confirm}/>}
 </>}
 </>
}
