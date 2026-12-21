import {useState,type FormEvent} from 'react'
import {Building2,CheckCircle2,UserX,Plus,Pencil,Power,Eye} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {fetchList,useResource} from '../api/catalog'
import {count,getData,dateTime,type Warehouse,type Provider,type ProviderSummary} from '../api/operations'
import {useAuth} from '../auth/AuthProvider'
import {Status,ErrorBox} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ModalForm,ConfirmAction,Notice} from '../components/CatalogUI'
import {SummaryCards,SearchInput} from '../components/OperationsUI'

function ProviderForm({provider,onClose,onSaved}:{provider:Provider|null;onClose:()=>void;onSaved:(m:string)=>void}){
 const [fields,setFields]=useState({nombre:provider?.nombre||'',contacto:provider?.contacto||'',telefono:provider?.telefono||'',correo:provider?.correo||'',direccion:provider?.direccion||'',ciudad:provider?.ciudad||'',estado:provider?.estado||''})
 const set=(key:keyof typeof fields,value:string)=>setFields(f=>({...f,[key]:value}))
 async function save(){
  const payload={nombre:fields.nombre.trim(),contacto:fields.contacto.trim()||null,telefono:fields.telefono.trim()||null,correo:fields.correo.trim()||null,direccion:fields.direccion.trim()||null,ciudad:fields.ciudad.trim()||null,estado:fields.estado.trim()||null}
  if(payload.nombre.length<2)throw new Error('El nombre debe tener al menos dos caracteres.')
  if(payload.telefono&&!/^[0-9+()\s-]*$/.test(payload.telefono))throw new Error('El teléfono contiene caracteres inválidos.')
  const r=provider?await api.put<Envelope<Provider>>('/proveedores/'+provider.id_proveedor,payload):await api.post<Envelope<Provider>>('/proveedores',payload)
  unwrap(r.data);onSaved(r.data.message||'Proveedor guardado.')
 }
 return <ModalForm title={provider?'Editar proveedor':'Nuevo proveedor'} subtitle="Información comercial y de contacto." onClose={onClose} onSave={save}>
  <label>Nombre o razón social<input required minLength={2} maxLength={150} value={fields.nombre} onChange={e=>set('nombre',e.target.value)}/></label>
  <label>Contacto (opcional)<input maxLength={100} value={fields.contacto} onChange={e=>set('contacto',e.target.value)}/></label>
  <div className="form-grid"><label>Teléfono<input type="tel" maxLength={20} value={fields.telefono} onChange={e=>set('telefono',e.target.value)}/></label><label>Correo electrónico<input type="email" maxLength={150} value={fields.correo} onChange={e=>set('correo',e.target.value)}/></label></div>
  <div className="form-grid"><label>Ciudad<input maxLength={100} value={fields.ciudad} onChange={e=>set('ciudad',e.target.value)}/></label><label>Estado (entidad federativa)<input maxLength={100} value={fields.estado} onChange={e=>set('estado',e.target.value)}/></label></div>
  <label>Dirección<textarea rows={3} maxLength={1000} value={fields.direccion} onChange={e=>set('direccion',e.target.value)}/></label>
 </ModalForm>
}
function ProviderDetails({provider,onClose}:{provider:Provider;onClose:()=>void}){
 return <ModalForm title="Datos del proveedor" subtitle={provider.nombre} onClose={onClose} onSave={async()=>{onClose()}} readOnly><div className="detail-summary"><div><small>Estado del registro</small><Status value={provider.estado_registro}/></div><div><small>Fecha de registro</small><strong>{dateTime(provider.fecha_registro)}</strong></div>{[['Contacto',provider.contacto],['Teléfono',provider.telefono],['Correo electrónico',provider.correo],['Ciudad',provider.ciudad],['Estado',provider.estado],['Dirección',provider.direccion]].map(([label,v])=><div key={label}><small>{label}</small><strong>{v||'—'}</strong></div>)}</div></ModalForm>
}
export function SuppliersPage(){
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[city,setCity]=useState(''),[state,setState]=useState(''),[filters,setFilters]=useState({ciudad:'',estado:''}),[page,setPage]=useState(1)
 const [editing,setEditing]=useState<Provider|null|undefined>(undefined),[changing,setChanging]=useState<Provider|null>(null),[detail,setDetail]=useState<Provider|null>(null),[notice,setNotice]=useState('')
 const summary=useResource(signal=>getData<ProviderSummary>('/proveedores/resumen',signal),[])
 const list=useResource(signal=>fetchList<Provider>('/proveedores',{pagina:page,limite:10,buscar:search||undefined,estado_registro:status||undefined,ciudad:filters.ciudad||undefined,estado:filters.estado||undefined},signal),[page,search,status,filters.ciudad,filters.estado])
 const refresh=()=>{summary.reload();list.reload()}
 const submit=(e:FormEvent)=>{e.preventDefault();setSearch(draft.trim());setFilters({ciudad:city.trim(),estado:state.trim()});setPage(1);list.reload()}
 const clear=()=>{setDraft('');setSearch('');setStatus('');setCity('');setState('');setFilters({ciudad:'',estado:''});setPage(1);list.reload()}
 function saved(message:string){setNotice(message);setEditing(undefined);setChanging(null);setPage(1);refresh()}
 return <>
  <PageTitle title="Proveedores" description="Administra proveedores y sus datos de contacto."><Reload busy={summary.busy||list.busy} onClick={refresh}/><button className="btn primary" onClick={()=>setEditing(null)}><Plus size={18}/>Nuevo proveedor</button></PageTitle>
  <Notice message={notice}/>
  {summary.error?<ErrorBox message={summary.error} onRetry={summary.reload}/>:<SummaryCards loading={summary.busy} items={[{label:'Proveedores registrados',value:count(summary.data?.total_proveedores),icon:Building2},{label:'Activos',value:count(summary.data?.activos),icon:CheckCircle2,detail:'Disponibles para compras'},{label:'Inactivos',value:count(summary.data?.inactivos),icon:UserX,tone:'amber'}]}/>}
  <section className="panel records-panel ops-list"><form className="record-filters" onSubmit={submit}><SearchInput value={draft} onChange={setDraft} placeholder="Nombre, contacto, teléfono o correo"/><label>Estado del registro<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label><label>Ciudad<input maxLength={100} value={city} onChange={e=>setCity(e.target.value)}/></label><label>Entidad federativa<input maxLength={100} value={state} onChange={e=>setState(e.target.value)}/></label><button className="btn primary">Buscar</button><button className="btn secondary" type="button" onClick={clear}>Limpiar</button></form>
   <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Proveedor</th><th>Contacto</th><th>Teléfono / correo</th><th>Ubicación</th><th>Estado</th><th className="num">Acciones</th></tr></thead><tbody>{list.data?.rows.map(p=><tr key={p.id_proveedor}><td><strong>{p.nombre}</strong><small className="table-sub">#{p.id_proveedor}</small></td><td>{p.contacto||'—'}</td><td>{p.telefono||'—'}<small className="table-sub">{p.correo||'Sin correo'}</small></td><td>{[p.ciudad,p.estado].filter(Boolean).join(', ')||'—'}</td><td><Status value={p.estado_registro}/></td><td><div className="action-group table-actions"><button className="btn secondary small" onClick={()=>setDetail(p)}><Eye size={15}/>Ver</button><button className="btn secondary small" onClick={()=>setEditing(p)}><Pencil size={15}/>Editar</button><button className="btn secondary small" onClick={()=>setChanging(p)}><Power size={15}/>{p.estado_registro==='activo'?'Desactivar':'Activar'}</button></div></td></tr>)}</tbody></table></div></DataState>
   <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
  </section>
  {editing!==undefined&&<ProviderForm provider={editing} onClose={()=>setEditing(undefined)} onSaved={saved}/>}
  {detail&&<ProviderDetails provider={detail} onClose={()=>setDetail(null)}/>}
  {changing&&<ConfirmAction title="Cambiar estado del proveedor" text={`¿Deseas ${changing.estado_registro==='activo'?'desactivar':'activar'} ${changing.nombre}? Los registros históricos de compras se conservan. Un proveedor inactivo no podrá utilizarse al recibir una compra pendiente.`} actionLabel={changing.estado_registro==='activo'?'Desactivar':'Activar'} onClose={()=>setChanging(null)} onSave={async()=>{const r=await api.patch<Envelope<Provider>>('/proveedores/'+changing.id_proveedor+'/estado',{estado_registro:changing.estado_registro==='activo'?'inactivo':'activo'});unwrap(r.data);saved(r.data.message||'Estado actualizado.')}}/>}
 </>
}
function WarehouseForm({warehouse,onClose,onSaved}:{warehouse:Warehouse|null;onClose:()=>void;onSaved:(message:string)=>void}){
 const [name,setName]=useState(warehouse?.nombre||''),[place,setPlace]=useState(warehouse?.ubicacion||'')
 return <ModalForm title={warehouse?'Editar almacén':'Nuevo almacén'} subtitle="Define dónde se almacenan las existencias." onClose={onClose} onSave={async()=>{const payload={nombre:name.trim(),ubicacion:place.trim()||null};if(payload.nombre.length<2)throw new Error('Escribe un nombre de al menos dos caracteres.');const r=warehouse?await api.put<Envelope<Warehouse>>('/almacenes/'+warehouse.id_almacen,payload):await api.post<Envelope<Warehouse>>('/almacenes',payload);unwrap(r.data);onSaved(r.data.message||'Almacén guardado.')}}>
 <label>Nombre<input minLength={2} maxLength={100} required value={name} onChange={e=>setName(e.target.value)}/></label><label>Ubicación (opcional)<textarea rows={3} maxLength={255} value={place} onChange={e=>setPlace(e.target.value)}/></label>
 </ModalForm>
}
export function WarehousesPage(){
 const {user}=useAuth(),canManage=user?.permisos.includes('almacenes.gestionar')
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1)
 const [editing,setEditing]=useState<Warehouse|null|undefined>(undefined),[changing,setChanging]=useState<Warehouse|null>(null),[notice,setNotice]=useState('')
 const list=useResource(signal=>fetchList<Warehouse>('/almacenes',{pagina:page,limite:10,buscar:search||undefined,estado:canManage?status||undefined:undefined},signal),[page,search,status,canManage])
 const saved=(m:string)=>{setNotice(m);setEditing(undefined);setChanging(null);setPage(1);list.reload()}
 return <>
  <PageTitle title="Almacenes" description="Ubicaciones físicas para inventario y recepción de compras."><Reload busy={list.busy} onClick={list.reload}/>{canManage&&<button className="btn primary" onClick={()=>setEditing(null)}><Plus size={18}/>Nuevo almacén</button>}</PageTitle>
  <Notice message={notice}/>
  <section className="panel records-panel ops-list"><form className="record-filters" onSubmit={e=>{e.preventDefault();setSearch(draft.trim());setPage(1);list.reload()}}><SearchInput value={draft} onChange={setDraft} placeholder="Nombre o ubicación" max={100}/>{canManage&&<label>Estado<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Todos</option><option value="1">Activo</option><option value="0">Inactivo</option></select></label>}<button className="btn primary">Buscar</button></form>
   <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Almacén</th><th>Ubicación</th><th>Estado</th>{canManage&&<th className="num">Acciones</th>}</tr></thead><tbody>{list.data?.rows.map(a=><tr key={a.id_almacen}><td><strong>{a.nombre}</strong><small className="table-sub">#{a.id_almacen}</small></td><td>{a.ubicacion||'—'}</td><td><Status value={Number(a.estado)===1?'activo':'inactivo'}/></td>{canManage&&<td><div className="action-group table-actions"><button className="btn secondary small" onClick={()=>setEditing(a)}><Pencil size={15}/>Editar</button><button className="btn secondary small" onClick={()=>setChanging(a)}><Power size={15}/>{Number(a.estado)===1?'Desactivar':'Activar'}</button></div></td>}</tr>)}</tbody></table></div></DataState>
   <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
  </section>
  {editing!==undefined&&<WarehouseForm warehouse={editing} onClose={()=>setEditing(undefined)} onSaved={saved}/>}
  {changing&&<ConfirmAction title="Cambiar estado del almacén" text={Number(changing.estado)===1?'Desactivar '+changing.nombre+'. El backend requiere que no tenga existencias ni reservas y que permanezca al menos otro almacén activo.':'Activar '+changing.nombre+' para nuevas operaciones.'} actionLabel={Number(changing.estado)===1?'Desactivar':'Activar'} onClose={()=>setChanging(null)} onSave={async()=>{const r=await api.patch<Envelope<Warehouse>>('/almacenes/'+changing.id_almacen+'/estado',{estado:Number(changing.estado)===1?0:1});unwrap(r.data);saved(r.data.message||'Estado actualizado.')}}/>}
 </>
}
