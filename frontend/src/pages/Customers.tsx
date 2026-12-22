import {useState,type FormEvent} from 'react'
import {Users,UserCheck,UserX,Plus,Eye,Pencil,Power,Search,Check} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {fetchList,useResource} from '../api/catalog'
import {getData,count,dateTime} from '../api/operations'
import {customerName,type Customer,type CustomerSummary} from '../api/sales'
import {useAuth} from '../auth/AuthProvider'
import {Status,ErrorBox} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ModalForm,ConfirmAction,Notice} from '../components/CatalogUI'
import {SummaryCards,SearchInput,Hint} from '../components/OperationsUI'

export function CustomerEditor({customer,onClose,onSaved}:{customer?:Customer;onClose:()=>void;onSaved:(c:Customer,message:string)=>void}){
  const [name,setName]=useState(customer?.nombre||''),[last,setLast]=useState(customer?.apellido||''),[email,setEmail]=useState(customer?.correo||''),[phone,setPhone]=useState(customer?.telefono||'')
  const linked=customer?.id_usuario!=null
  async function save(){
    const payload={nombre:name.trim(),apellido:last.trim()||null,telefono:phone.trim()||null,...(!linked?{correo:email.trim()||null}:{})}
    if(payload.nombre.length<2)throw new Error('Escribe un nombre de al menos dos caracteres.')
    if(linked&&!payload.apellido)throw new Error('El apellido es obligatorio para cuentas vinculadas.')
    if(payload.telefono&&(!/^\+?[\d\s().-]+$/.test(payload.telefono)||payload.telefono.replace(/\D/g,'').length<7||payload.telefono.replace(/\D/g,'').length>15))throw new Error('El teléfono debe contener entre 7 y 15 dígitos.')
    const r=customer?await api.put<Envelope<Customer>>('/clientes/'+customer.id_cliente,payload):await api.post<Envelope<Customer>>('/clientes',payload)
    onSaved(unwrap(r.data),r.data.message||'Cliente guardado.')
  }
  return <ModalForm title={customer?'Editar cliente':'Nuevo cliente'} subtitle={linked?'Cliente vinculado a una cuenta web.':'Registro de cliente presencial.'} onSave={save} onClose={onClose} submitLabel={customer?'Guardar cambios':'Registrar cliente'}>
    <div className="form-grid"><label>Nombre<input value={name} required minLength={2} maxLength={100} onChange={e=>setName(e.target.value)} autoFocus/></label><label>Apellido<input value={last} required={linked} maxLength={100} onChange={e=>setLast(e.target.value)}/></label></div>
    <label>Correo electrónico<input value={email} type="email" maxLength={150} readOnly={linked} onChange={e=>setEmail(e.target.value)}/>{linked&&<small className="muted">Protegido: el correo de acceso no se modifica en este módulo.</small>}</label>
    <label>Teléfono<input type="tel" maxLength={20} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="Número de contacto"/></label>
  </ModalForm>
}
export function CustomerPicker({onClose,onPick,selected,requiredCustomer=false}:{onClose:()=>void;onPick:(c:Customer|null)=>void;selected:Customer|null;requiredCustomer?:boolean}){
  const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1)
  const list=useResource(signal=>fetchList<Customer>('/clientes',{estado:'activo',buscar:search||undefined,pagina:page,limite:6},signal),[search,page])
  function find(){setSearch(draft.trim());setPage(1);list.reload()}
  return <ModalForm title="Seleccionar cliente" subtitle={requiredCustomer?"Elige un cliente registrado y activo.":"Usa un registro activo o público general."} readOnly onSave={async()=>{}} onClose={onClose} wide>
    <div className="picker-search customer-picker-search"><label className="input-icon"><Search size={17}/><input aria-label="Buscar cliente" placeholder="Nombre, correo o teléfono" maxLength={150} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find()}}}/></label><button type="button" className="btn secondary" onClick={find}>Buscar cliente</button></div>
    {!requiredCustomer&&<button type="button" className="customer-choice generic" onClick={()=>onPick(null)}><div><strong>Público general</strong><small>Venta sin cliente registrado</small></div>{!selected&&<Check size={18}/>}</button>}
    <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="customer-choices">{list.data?.rows.map(c=><button type="button" key={c.id_cliente} className="customer-choice" onClick={()=>onPick(c)}><div><strong>{customerName(c)}</strong><small>{[c.telefono,c.correo].filter(Boolean).join(' · ')||'Sin contacto registrado'}</small></div><span>{selected?.id_cliente===c.id_cliente?<Check size={18}/>:'Elegir'}</span></button>)}</div></DataState>
    <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
  </ModalForm>
}
export function CustomersPage(){
  const {user}=useAuth(),permissions=user?.permisos||[]
  const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[status,setStatus]=useState(''),[type,setType]=useState(''),[page,setPage]=useState(1),[notice,setNotice]=useState('')
  const [editor,setEditor]=useState<Customer|'new'|null>(null),[detail,setDetail]=useState<number|null>(null),[change,setChange]=useState<Customer|null>(null)
  const list=useResource(signal=>fetchList<Customer>('/clientes',{buscar:search||undefined,estado:status||undefined,tipo:type||undefined,pagina:page,limite:10},signal),[search,status,type,page])
  const summary=useResource(signal=>getData<CustomerSummary>('/clientes/resumen',signal),[])
  function reload(){list.reload();summary.reload()}
  function filter(e:FormEvent){e.preventDefault();setSearch(draft.trim());setPage(1);list.reload()}
  const s=summary.data
  return <><PageTitle title="Clientes" description="Administra los datos de clientes presenciales y compradores."><Reload busy={list.busy||summary.busy} onClick={reload}/>{permissions.includes('clientes.crear')&&<button className="btn primary" onClick={()=>setEditor('new')}><Plus size={18}/>Nuevo cliente</button>}</PageTitle>
  <Notice message={notice}/>
  {summary.error?<ErrorBox message={summary.error} onRetry={summary.reload}/>:<SummaryCards loading={summary.busy} items={[{label:'Clientes registrados',value:count(s?.total_clientes),icon:Users,detail:count(s?.presenciales)+' presenciales · '+count(s?.web)+' web'},{label:'Activos',value:count(s?.activos),icon:UserCheck,detail:'Disponibles para nuevas ventas'},{label:'Inactivos',value:count(s?.inactivos),icon:UserX,tone:'amber'}]}/>}
  <section className="panel records-panel ops-list"><form className="record-filters" onSubmit={filter}><SearchInput value={draft} onChange={setDraft} placeholder="Nombre, teléfono o correo"/><label>Estado<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label><label>Tipo<select value={type} onChange={e=>{setType(e.target.value);setPage(1)}}><option value="">Todos</option><option value="presencial">Presencial</option><option value="web">Web</option></select></label><button className="btn primary">Buscar</button><button type="button" className="btn secondary" onClick={()=>{setDraft('');setSearch('');setStatus('');setType('');setPage(1);list.reload()}}>Limpiar</button></form>
  <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Cliente</th><th>Contacto</th><th>Tipo</th><th>Registro</th><th>Estado</th><th className="num">Acciones</th></tr></thead><tbody>{list.data?.rows.map(c=><tr key={c.id_cliente}><td><strong>{customerName(c)}</strong><small className="table-sub">#{c.id_cliente}</small></td><td>{c.telefono||'—'}<small className="table-sub">{c.correo||'—'}</small></td><td>{c.tipo_cliente==='web'?'Web':'Presencial'}</td><td>{dateTime(c.fecha_registro)}</td><td><Status value={c.estado}/></td><td><div className="action-group table-actions"><button className="btn secondary small" onClick={()=>setDetail(c.id_cliente)}><Eye size={15}/>Ver</button>{permissions.includes('clientes.editar')&&<button className="btn secondary small" onClick={()=>setEditor(c)}><Pencil size={15}/>Editar</button>}{permissions.includes('clientes.estado')&&<button className="btn secondary small" onClick={()=>setChange(c)}><Power size={15}/>{c.estado==='activo'?'Desactivar':'Activar'}</button>}</div></td></tr>)}</tbody></table></div></DataState><Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/></section>
  {editor&&<CustomerEditor customer={editor==='new'?undefined:editor} onClose={()=>setEditor(null)} onSaved={(_,msg)=>{setEditor(null);setNotice(msg);reload()}}/>}
  {detail!==null&&<CustomerDetail id={detail} onClose={()=>setDetail(null)}/>}
  {change&&<ConfirmAction title={change.estado==='activo'?'Desactivar cliente':'Activar cliente'} text={customerName(change)+': '+(change.estado==='activo'?'ya no podrá seleccionarse para nuevas ventas. Su historial permanecerá.':'volverá a estar disponible para nuevas ventas.')} actionLabel={change.estado==='activo'?'Desactivar':'Activar'} onClose={()=>setChange(null)} onSave={async()=>{const r=await api.patch<Envelope<Customer>>('/clientes/'+change.id_cliente+'/estado',{estado:change.estado==='activo'?'inactivo':'activo'});unwrap(r.data);setChange(null);setNotice(r.data.message||'Estado actualizado.');reload()}}/>}
  </>
}
function CustomerDetail({id,onClose}:{id:number;onClose:()=>void}){
  const query=useResource(signal=>getData<Customer>('/clientes/'+id,signal),[id]),c=query.data
  return <ModalForm title="Datos del cliente" onClose={onClose} onSave={async()=>{}} readOnly><DataState {...query} retry={query.reload} empty={!c}>{c&&<><div className="detail-summary"><div><small>Nombre</small><strong>{customerName(c)}</strong></div><div><small>Estado</small><Status value={c.estado}/></div><div><small>Correo</small><strong>{c.correo||'—'}</strong></div><div><small>Teléfono</small><strong>{c.telefono||'—'}</strong></div><div><small>Tipo</small><strong>{c.tipo_cliente==='web'?'Web':'Presencial'}</strong></div><div><small>Registro</small><strong>{dateTime(c.fecha_registro)}</strong></div></div>{c.id_usuario!==null&&<Hint>Cliente vinculado a una cuenta web. El correo de acceso está protegido.</Hint>}</>}</DataState></ModalForm>
}
