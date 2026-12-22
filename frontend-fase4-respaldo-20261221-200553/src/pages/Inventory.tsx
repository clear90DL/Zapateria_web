import {useState,type FormEvent} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {Archive,PackageCheck,PackageOpen,Layers,AlertTriangle,History,Plus,SlidersHorizontal,ArrowLeft,ArrowUpDown} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {fetchList,useResource} from '../api/catalog'
import {count,dateTime,getData,integer,movementLabel,warehouses,type Stock,type StockSummary,type SelectVariant,type Movement} from '../api/operations'
import {useAuth} from '../auth/AuthProvider'
import {ErrorBox,Loading,Status} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ModalForm,Notice} from '../components/CatalogUI'
import {Hint,StockBadge,StockNumbers,SummaryCards,SearchInput,WarehouseSelect,VariantPicker} from '../components/OperationsUI'

function InitialInventory({onClose,onSaved}:{onClose:()=>void;onSaved:(message:string)=>void}){
  const opts=useResource(signal=>warehouses(signal),[])
  const [warehouse,setWarehouse]=useState(''),[variant,setVariant]=useState<SelectVariant|null>(null),[initial,setInitial]=useState('0'),[minimum,setMinimum]=useState('2'),[note,setNote]=useState('')
  async function save(){
    if(!variant||!warehouse||!integer(initial,0,1000000)||!integer(minimum,0,1000000))throw new Error('Selecciona una variante, un almacén y cantidades enteras válidas.')
    const r=await api.post<Envelope<Stock>>('/inventario',{id_variante:variant.id_variante,id_almacen:Number(warehouse),stock_actual:Number(initial),stock_minimo:Number(minimum),observaciones:note.trim()})
    unwrap(r.data);onSaved(r.data.message||'Inventario registrado.')
  }
  return <ModalForm wide title="Registrar inventario inicial" subtitle="Crea el registro de una variante en un almacén. Para mercancía nueva de proveedor usa Compras." onClose={onClose} onSave={save} submitLabel="Registrar inventario" disabled={!opts.data||!variant||!warehouse}>
    {opts.busy?<Loading/>:opts.error?<ErrorBox message={opts.error} onRetry={opts.reload}/>:<>
      <WarehouseSelect items={opts.data||[]} value={warehouse} onChange={setWarehouse} required/>
      <div><strong className="field-heading">Seleccionar variante</strong><VariantPicker single selected={variant?[variant.id_variante]:[]} onPick={setVariant}/></div>
      {variant&&<div className="selected-variant"><strong>{variant.producto} · {variant.sku}</strong><small>{variant.sistema_talla} {variant.talla} · {variant.color}</small></div>}
      <div className="form-grid"><label>Stock inicial<input type="number" min={0} max={1000000} step={1} required value={initial} onChange={e=>setInitial(e.target.value)}/></label><label>Stock mínimo<input type="number" min={0} max={1000000} step={1} required value={minimum} onChange={e=>setMinimum(e.target.value)}/></label></div>
      <label>Observaciones (opcional)<textarea rows={3} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <Hint>Solo se admite un registro por combinación de variante y almacén. El stock reservado comienza en cero.</Hint>
    </>}
  </ModalForm>
}
function AdjustmentForm({stock,onClose,onSaved}:{stock:Stock;onClose:()=>void;onSaved:(message:string)=>void}){
  const [type,setType]=useState<'entrada'|'salida'>('entrada'),[qty,setQty]=useState('1'),[note,setNote]=useState('')
  const valid=integer(qty,1,1000000),delta=valid?(type==='entrada'?Number(qty):-Number(qty)):0
  const notEnough=type==='salida'&&valid&&Number(qty)>Number(stock.stock_disponible),tooMuch=type==='entrada'&&valid&&Number(stock.stock_actual)+delta>2147483647
  const inactive=type==='entrada'&&stock.estado_variante!=='activo'
  const permitted=valid&&!notEnough&&!tooMuch&&!inactive&&note.trim().length>=5
  async function save(){
    if(!permitted)throw new Error('Verifica la cantidad, disponibilidad y motivo del ajuste.')
    const r=await api.post<Envelope<unknown>>('/inventario/'+stock.id_inventario+'/ajustes',{tipo:type,cantidad:Number(qty),observaciones:note.trim()})
    unwrap(r.data);onSaved(r.data.message||'Inventario ajustado.')
  }
  return <ModalForm title="Ajustar existencias" subtitle={stock.producto+' · '+stock.sku+' · '+stock.almacen} onClose={onClose} onSave={save} disabled={!permitted} submitLabel="Confirmar ajuste">
    <StockNumbers actual={stock.stock_actual} reserved={stock.stock_reservado} available={stock.stock_disponible}/>
    <div className="form-grid"><label>Tipo de ajuste<select aria-label="Tipo de ajuste" value={type} onChange={e=>setType(e.target.value as 'entrada'|'salida')}><option value="entrada">Entrada</option><option value="salida">Salida</option></select></label><label>Cantidad<input type="number" min={1} max={1000000} step={1} required value={qty} onChange={e=>setQty(e.target.value)}/></label></div>
    <label>Motivo del ajuste<textarea rows={3} required minLength={5} maxLength={1000} value={note} placeholder="Ej. Corrección por conteo físico" onChange={e=>setNote(e.target.value)}/></label>
    {notEnough?<Hint>No se puede retirar más del stock disponible ni afectar reservas.</Hint>:tooMuch?<Hint>El ajuste excede el límite de existencias.</Hint>:inactive?<Hint>Las variantes inactivas no admiten entradas.</Hint>:valid&&<div className="adjust-preview"><span>Stock físico estimado después del ajuste</span><strong>{count(Number(stock.stock_actual)+delta)}</strong><small>El servidor vuelve a validar las existencias al confirmar.</small></div>}
    <small className="muted">Si se interrumpe la conexión durante el guardado, consulta el historial de movimientos antes de repetir el ajuste.</small>
  </ModalForm>
}
function MinimumForm({stock,onClose,onSaved}:{stock:Stock;onClose:()=>void;onSaved:(message:string)=>void}){
 const [minimum,setMinimum]=useState(String(stock.stock_minimo))
 return <ModalForm title="Actualizar stock mínimo" subtitle={stock.sku+' · '+stock.almacen} onClose={onClose} disabled={!integer(minimum,0,1000000)} onSave={async()=>{const r=await api.patch<Envelope<Stock>>('/inventario/'+stock.id_inventario+'/stock-minimo',{stock_minimo:Number(minimum)});unwrap(r.data);onSaved(r.data.message||'Stock mínimo actualizado.')}}>
   <label>Stock mínimo<input required type="number" min={0} max={1000000} step={1} value={minimum} onChange={e=>setMinimum(e.target.value)}/></label><small className="muted">Define el umbral de alerta de esta variante en este almacén. No modifica la existencia física.</small>
 </ModalForm>
}
export function InventoryPage(){
 const {user}=useAuth(),perm=user?.permisos||[],canAdjust=perm.includes('inventario.ajustar'),canWarehouse=perm.includes('almacenes.ver'),canVariant=perm.includes('productos.ver')||perm.includes('catalogo.ver')
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[warehouse,setWarehouse]=useState(''),[stockState,setStockState]=useState(''),[page,setPage]=useState(1)
 const [initial,setInitial]=useState(false),[adjusting,setAdjusting]=useState<Stock|null>(null),[minimum,setMinimum]=useState<Stock|null>(null),[notice,setNotice]=useState('')
 const list=useResource(signal=>fetchList<Stock>('/inventario',{pagina:page,limite:10,buscar:search||undefined,id_almacen:warehouse||undefined,estado_stock:stockState||undefined},signal),[page,search,warehouse,stockState])
 const summary=useResource(signal=>getData<StockSummary>('/inventario/resumen',signal),[])
 const opts=useResource(signal=>canWarehouse?warehouses(signal,false):Promise.resolve([]),[canWarehouse])
 const refresh=()=>{list.reload();summary.reload();opts.reload()}
 function saved(message:string){setNotice(message);setInitial(false);setAdjusting(null);setMinimum(null);refresh()}
 const s=summary.data
 const filter=(e:FormEvent)=>{e.preventDefault();setSearch(draft.trim());setPage(1);list.reload()}
 const clear=()=>{setDraft('');setSearch('');setWarehouse('');setStockState('');setPage(1);list.reload()}
 return <>
  <PageTitle title="Inventario" description="Control de existencias por variante y almacén."><Reload busy={list.busy||summary.busy} onClick={refresh}/>{canAdjust&&<Link className="btn secondary" to="/admin/inventario/movimientos"><History size={17}/>Movimientos</Link>}{canAdjust&&<button className="btn primary" disabled={!canWarehouse||!canVariant} onClick={()=>setInitial(true)}><Plus size={18}/>Inventario inicial</button>}</PageTitle>
  {canAdjust&&(!canWarehouse||!canVariant)&&<Hint>Para registrar inventario, la cuenta necesita almacenes.ver y permiso de consulta de productos o catálogo.</Hint>}
  <Notice message={notice}/>
  {summary.error?<ErrorBox message={summary.error} onRetry={summary.reload}/>:<SummaryCards loading={summary.busy} items={[{label:'Stock físico',value:count(s?.stock_actual),icon:Archive,detail:count(s?.total_registros)+' registros de inventario'},{label:'Stock reservado',value:count(s?.stock_reservado),icon:Layers,tone:'blue',detail:'Comprometido con pedidos y apartados'},{label:'Stock disponible',value:count(s?.stock_disponible),icon:PackageCheck,detail:'Unidades disponibles para venta'},{label:'Stock bajo / agotado',value:s?count(Number(s.stock_bajo)+Number(s.agotados)):'—',icon:AlertTriangle,tone:'amber',detail:count(s?.stock_bajo)+' bajo · '+count(s?.agotados)+' agotado'}]}/>}
  <section className="panel records-panel ops-list"><div className="section-heading"><div><h2>Existencias</h2><p className="muted">Indicadores superiores globales; la tabla responde a los filtros.</p></div></div>
   <form className="record-filters" onSubmit={filter}><SearchInput value={draft} onChange={setDraft} placeholder="Producto, SKU, código de barras"/>{canWarehouse&&<WarehouseSelect items={opts.data||[]} value={warehouse} onChange={v=>{setWarehouse(v);setPage(1)}} all disabled={!opts.data}/>}<label>Disponibilidad<select aria-label="Disponibilidad" value={stockState} onChange={e=>{setStockState(e.target.value);setPage(1)}}><option value="">Todas</option><option value="disponible">Disponible</option><option value="stock_bajo">Stock bajo</option><option value="agotado">Agotado</option></select></label><button className="btn primary">Buscar</button><button className="btn secondary" type="button" onClick={clear}>Limpiar</button></form>
   {opts.error&&<ErrorBox message={opts.error} onRetry={opts.reload}/>}
   <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Producto / variante</th><th>Almacén</th><th className="num">Físico</th><th className="num">Reservado</th><th className="num">Disponible</th><th className="num">Mínimo</th><th>Estado stock</th>{canAdjust&&<th className="num">Acciones</th>}</tr></thead><tbody>{list.data?.rows.map(s=><tr key={s.id_inventario}><td><strong>{s.producto}</strong><small className="table-sub">{s.sku} · {s.sistema} {s.talla} · {s.color}</small>{s.estado_variante!=='activo'&&<small className="table-sub"><Status value={s.estado_variante}/></small>}</td><td>{s.almacen}</td><td className="num">{count(s.stock_actual)}</td><td className="num">{count(s.stock_reservado)}</td><td className="num strong">{count(s.stock_disponible)}</td><td className="num">{count(s.stock_minimo)}</td><td><StockBadge state={s.estado_stock}/></td>{canAdjust&&<td><div className="action-group table-actions"><button className="btn secondary small" onClick={()=>setAdjusting(s)}><ArrowUpDown size={15}/>Ajustar</button><button className="btn secondary small" onClick={()=>setMinimum(s)} title="Modificar stock mínimo"><SlidersHorizontal size={15}/>Mínimo</button><Link className="icon-btn" aria-label={'Movimientos de '+s.sku} title="Historial de movimientos" to={'/admin/inventario/movimientos?id_inventario='+s.id_inventario}><History size={17}/></Link></div></td>}</tr>)}</tbody></table></div></DataState>
   <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
  </section>
  {initial&&<InitialInventory onClose={()=>setInitial(false)} onSaved={saved}/>}
  {adjusting&&<AdjustmentForm stock={adjusting} onClose={()=>setAdjusting(null)} onSaved={saved}/>}
  {minimum&&<MinimumForm stock={minimum} onClose={()=>setMinimum(null)} onSaved={saved}/>}
 </>
}
export function MovementsPage(){
 const [params,setParams]=useSearchParams(),id=params.get('id_inventario')||'', [page,setPage]=useState(1)
 const [draft,setDraft]=useState(id)
 const valid=!id||integer(id,1,2147483647)
 const list=useResource(signal=>valid?fetchList<Movement>('/inventario/movimientos',{pagina:page,limite:10,id_inventario:id||undefined},signal):Promise.reject(new Error('Identificador de inventario inválido.')),[id,page,valid])
 return <>
  <Link className="back-link" to="/admin/inventario"><ArrowLeft size={17}/>Volver a inventario</Link>
  <PageTitle title="Movimientos de inventario" description="Historial de cambios de existencias y reservas."><Reload busy={list.busy} onClick={list.reload}/></PageTitle>
  <section className="panel records-panel ops-list"><form className="record-filters" onSubmit={e=>{e.preventDefault();setPage(1);setParams(draft?{id_inventario:draft}:{});list.reload()}}><label>ID de inventario<input type="number" min={1} max={2147483647} step={1} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="Todos"/></label><button className="btn primary">Filtrar</button><button className="btn secondary" type="button" onClick={()=>{setDraft('');setParams({});setPage(1)}}>Todos los movimientos</button></form>
  <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Fecha / usuario</th><th>Producto / almacén</th><th>Movimiento</th><th className="num">Cantidad</th><th>Stock anterior → nuevo</th><th>Reservado anterior → nuevo</th><th>Observaciones</th></tr></thead><tbody>{list.data?.rows.map(m=><tr key={m.id_movimiento}><td><strong>{dateTime(m.fecha_movimiento)}</strong><small className="table-sub">{m.usuario} · #{m.id_movimiento}</small></td><td><strong>{m.producto}</strong><small className="table-sub">{m.sku} · {m.almacen} · Inv. #{m.id_inventario}</small></td><td><span className={'movement-tag '+(m.tipo_movimiento.startsWith('entrada')?'entry':m.tipo_movimiento.startsWith('salida')?'exit':'')}>{movementLabel(m.tipo_movimiento)}</span></td><td className="num">{count(m.cantidad)}</td><td>{count(m.stock_anterior)} → <strong>{count(m.stock_nuevo)}</strong></td><td>{count(m.reservado_anterior)} → <strong>{count(m.reservado_nuevo)}</strong></td><td className="movement-note">{m.observaciones||'—'}</td></tr>)}</tbody></table></div></DataState>
  <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/></section>
 </>
}
