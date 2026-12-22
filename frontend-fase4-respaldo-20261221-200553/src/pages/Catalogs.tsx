import {useState,type FormEvent} from 'react'
import {Plus,Search,Pencil,Power} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {active,catalogId,catalogInfo,catalogLabel,fetchList,useResource,type CatalogKind,type CatalogItem} from '../api/catalog'
import {Status} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ModalForm,ConfirmAction,Notice} from '../components/CatalogUI'

const systems=['MX','US','EU','OTRO']
function CatalogForm({kind,item,onClose,onSaved}:{kind:CatalogKind;item:CatalogItem|null;onClose:()=>void;onSaved:(message:string)=>void}){
  const cfg=catalogInfo[kind]
  const [name,setName]=useState(item?.nombre||''),[desc,setDesc]=useState(item?.descripcion||''),[hex,setHex]=useState(item?.codigo_hex||''),[size,setSize]=useState(item?.valor||''),[system,setSystem]=useState(item?.sistema||'MX')
  const save=async()=>{
    const payload=kind==='tallas'?{valor:size.trim(),sistema:system,descripcion:desc.trim()||null}:kind==='colores'?{nombre:name.trim(),codigo_hex:hex.trim()||null}:{nombre:name.trim(),descripcion:desc.trim()||null}
    if(kind==='tallas'){
      const numeric=/^\d+(\.\d+)?$/.test(size.trim())
      if((system!=='OTRO'&&!numeric)||(numeric&&Number(size)<=0))throw new Error('La talla debe ser un número mayor que cero para MX, US y EU.')
    }
    const response=item?await api.put<Envelope<CatalogItem>>('/'+kind+'/'+catalogId(kind,item),payload):await api.post<Envelope<CatalogItem>>('/'+kind,payload)
    unwrap(response.data);onSaved(response.data.message||'Registro guardado correctamente.')
  }
  return <ModalForm title={(item?'Editar ':kind==='colores'?'Nuevo ':'Nueva ')+cfg.singular.toLowerCase()} subtitle="Los cambios se guardan en el catálogo del sistema." onClose={onClose} onSave={save}>
    {kind==='tallas'?<div className="form-grid"><label>Sistema<select value={system} onChange={e=>setSystem(e.target.value)}>{systems.map(s=><option key={s}>{s}</option>)}</select></label><label>Talla<input required maxLength={10} value={size} onChange={e=>setSize(e.target.value)} placeholder="Ej. 26.5"/></label></div>:<label>Nombre<input required minLength={2} maxLength={cfg.max} value={name} onChange={e=>setName(e.target.value)} placeholder={'Nombre de '+cfg.singular.toLowerCase()}/></label>}
    {kind==='colores'?<label>Código de color (opcional)<div className="color-editor"><input value={hex} onChange={e=>setHex(e.target.value)} pattern="#[0-9A-Fa-f]{6}" maxLength={7} placeholder="#FFFFFF"/><input type="color" aria-label="Elegir color" value={/^#[0-9A-Fa-f]{6}$/.test(hex)?hex:'#ffffff'} onChange={e=>setHex(e.target.value.toUpperCase())}/></div></label>:<label>Descripción (opcional)<textarea maxLength={kind==='tallas'?100:255} rows={3} value={desc} onChange={e=>setDesc(e.target.value)}/></label>}
  </ModalForm>
}
export function CatalogPage({kind}:{kind:CatalogKind}){
  const cfg=catalogInfo[kind]
  const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[estado,setEstado]=useState(''),[system,setSystem]=useState(''),[page,setPage]=useState(1)
  const [editing,setEditing]=useState<CatalogItem|null|undefined>(undefined),[changing,setChanging]=useState<CatalogItem|null>(null),[notice,setNotice]=useState('')
  const list=useResource(signal=>fetchList<CatalogItem>('/'+kind,{pagina:page,limite:10,buscar:search||undefined,estado:estado||undefined,sistema:kind==='tallas'?system||undefined:undefined},signal),[kind,page,search,estado,system])
  const submit=(e:FormEvent)=>{e.preventDefault();setPage(1);setSearch(draft.trim());list.reload()}
  function saved(message:string){setNotice(message);setEditing(undefined);setChanging(null);setPage(1);list.reload()}
  return <>
    <PageTitle title={cfg.label} description="Administra los datos de referencia de tus productos."><Reload busy={list.busy} onClick={list.reload}/><button className="btn primary" onClick={()=>setEditing(null)}><Plus size={18}/>{kind==='colores'?'Nuevo color':'Nueva '+cfg.singular.toLowerCase()}</button></PageTitle>
    <Notice message={notice}/>
    <section className="panel records-panel">
      <form className="record-filters" onSubmit={submit}><label className="record-search">Buscar<div className="input-icon"><Search size={17}/><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={kind==='colores'?50:100} placeholder={'Buscar '+cfg.label.toLowerCase()}/></div></label><label>Estado<select value={estado} onChange={e=>{setEstado(e.target.value);setPage(1)}}><option value="">Todos los estados</option><option value="1">Activo</option><option value="0">Inactivo</option></select></label>{kind==='tallas'&&<label>Sistema<select value={system} onChange={e=>{setSystem(e.target.value);setPage(1)}}><option value="">Todos</option>{systems.map(s=><option key={s}>{s}</option>)}</select></label>}<button className="btn primary">Buscar</button></form>
      <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>ID</th><th>{kind==='tallas'?'Talla':'Nombre'}</th><th>{kind==='colores'?'Código HEX':'Descripción'}</th><th>Estado</th><th className="num">Acciones</th></tr></thead><tbody>{list.data?.rows.map(r=><tr key={catalogId(kind,r)}><td>#{catalogId(kind,r)}</td><td><strong>{catalogLabel(kind,r)}</strong></td><td>{kind==='colores'?<span className="color-value">{r.codigo_hex&&<span className="color-swatch" style={{backgroundColor:/^#[0-9a-f]{6}$/i.test(r.codigo_hex)?r.codigo_hex:'transparent'}}/>}{r.codigo_hex||'—'}</span>:r.descripcion||'—'}</td><td><Status value={active(r)?'activo':'inactivo'}/></td><td><div className="action-group table-actions"><button className="btn secondary small" onClick={()=>setEditing(r)}><Pencil size={15}/>Editar</button><button className="btn secondary small" onClick={()=>setChanging(r)}><Power size={15}/>{active(r)?'Desactivar':'Activar'}</button></div></td></tr>)}</tbody></table></div></DataState>
      <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
    </section>
    {editing!==undefined&&<CatalogForm kind={kind} item={editing} onClose={()=>setEditing(undefined)} onSaved={saved}/>}
    {changing&&<ConfirmAction title={active(changing)?'Desactivar registro':'Activar registro'} text={`¿Deseas ${active(changing)?'desactivar':'activar'} ${catalogLabel(kind,changing)}? Los registros históricos no se eliminarán.`} actionLabel={active(changing)?'Desactivar':'Activar'} onClose={()=>setChanging(null)} onSave={async()=>{const r=await api.patch<Envelope<CatalogItem>>('/'+kind+'/'+catalogId(kind,changing)+'/estado',{estado:active(changing)?0:1});unwrap(r.data);saved(r.data.message||'Estado actualizado.')}}/>}
  </>
}
