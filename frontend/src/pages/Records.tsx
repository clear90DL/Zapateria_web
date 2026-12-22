import {useEffect,useRef,useState,type FormEvent} from 'react'
import {Search,Eye,Download,ChevronLeft,ChevronRight,X,RefreshCw,FileText,Plus,XCircle,Clock,Settings,Undo2} from 'lucide-react'
import {Link} from 'react-router-dom'
import {useAuth} from '../auth/AuthProvider'
import {ModalForm,Notice} from '../components/CatalogUI'
import {cents,dateTime} from '../api/operations'
import {CommercialSummary,ReservationCreate,ReturnCreate,CommercialActionDialog,availableActions,ExpiredDialog,PoliciesDialog,type CommercialAction} from './CommercialForms'
import {api,errorMessage,isCancelled,unwrap,type Envelope} from '../api/client'
import {dateText,money,Status,statusLabel,Loading,ErrorBox,Empty} from '../components/common'
type RecordData=Record<string,unknown>
type Pagination={pagina:number;limite:number;total:number;total_paginas:number}
export type RecordKind='ventas'|'pedidos'|'apartados'|'devoluciones'
type Config={title:string;single:string;id:string;folio:string;date:string;total:string;statuses:string[];pdf:string}
const configs:Record<RecordKind,Config>={
  ventas:{title:'Ventas',single:'Venta',id:'id_venta',folio:'numero_ticket',date:'fecha_venta',total:'total',statuses:['completada','pendiente','cancelada'],pdf:'ticket'},
  pedidos:{title:'Pedidos',single:'Pedido',id:'id_pedido',folio:'numero_pedido',date:'fecha_pedido',total:'total',statuses:['pendiente','confirmado','preparando','enviado','entregado','cancelado'],pdf:'comprobante'},
  apartados:{title:'Apartados',single:'Apartado',id:'id_apartado',folio:'numero_apartado',date:'fecha_apartado',total:'total',statuses:['activo','liquidado','convertido_venta','cancelado','vencido'],pdf:'comprobante'},
  devoluciones:{title:'Devoluciones',single:'Devolución',id:'id_devolucion',folio:'numero_devolucion',date:'fecha_devolucion',total:'total_devolucion',statuses:['pendiente','aprobada','rechazada'],pdf:'comprobante'}
}
const str=(x:unknown)=>typeof x==='string'||typeof x==='number'?String(x):'—'
const monetary=(x:unknown)=>typeof x==='string'||typeof x==='number'?money(x):'—'
const objects=(x:unknown):RecordData[]=>Array.isArray(x)?x.filter(y=>typeof y==='object'&&y!==null) as RecordData[]:[]
const fmtDate=(x:unknown)=>typeof x==='string'?dateText(x):'—'
const canPDF=(k:RecordKind,r:RecordData)=>k==='devoluciones'?r.estado==='aprobada':k==='ventas'?r.estado!=='pendiente':true
const pagInitial:Pagination={pagina:1,limite:10,total:0,total_paginas:0}
function DetailDialog({kind,id,onClose,onChanged}:{kind:RecordKind;id:number;onClose:()=>void;onChanged:()=>void}){
  const {user}=useAuth()
  const [cancel,setCancel]=useState(false),[notice,setNotice]=useState(''),[action,setAction]=useState<CommercialAction|null>(null),[returnOpen,setReturnOpen]=useState(false)
  const modal=useRef<HTMLDialogElement>(null), cfg=configs[kind]
  const [record,setRecord]=useState<RecordData|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(''),[pdfBusy,setPdfBusy]=useState(false),[pdfError,setPdfError]=useState('')
  useEffect(()=>{modal.current?.showModal();return()=>{if(modal.current?.open)modal.current.close()}},[])
  useEffect(()=>{
    const c=new AbortController()
    setBusy(true);setError('')
    api.get<Envelope<RecordData>>('/'+kind+'/'+id,{signal:c.signal}).then(r=>setRecord(unwrap(r.data))).catch(e=>{if(!isCancelled(e))setError(errorMessage(e))}).finally(()=>{if(!c.signal.aborted)setBusy(false)})
    return()=>c.abort()
  },[kind,id])
  const download=async()=>{
    setPdfBusy(true);setPdfError('')
    try{
      const response=await api.get('/'+kind+'/'+id+'/'+cfg.pdf,{responseType:'blob'})
      if(!String(response.headers['content-type']||'').includes('application/pdf'))throw new Error('El servidor no devolvió un documento PDF.')
      const url=URL.createObjectURL(response.data)
      const a=document.createElement('a');a.href=url;a.download=cfg.pdf+'-'+id+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
    }catch(e){setPdfError(errorMessage(e))}finally{setPdfBusy(false)}
  }
  const detalles=objects(record?.detalles),pagos=objects(record?.pagos),reembolsos=objects(record?.reembolsos)
  const returns=objects(record?.devoluciones)
  const actions=kind!=='ventas'&&record&&user?availableActions(kind,record,user):[]
  const saveAction=(r:RecordData)=>{setRecord(r);setAction(null);setNotice('Operación registrada correctamente.');onChanged()}
  const canCancel=kind==='ventas'&&record?.estado==='completada'&&record.origen==='pos'&&user?.rol==='Administrador'&&user.permisos.includes('ventas.cancelar')&&!returns.some(d=>d.estado==='aprobada'||d.estado==='pendiente')&&pagos.length>0&&pagos.every(p=>p.estado==='confirmado')&&pagos.reduce((n,p)=>n+(cents(str(p.monto))??0n),0n)===cents(str(record.total))
  return <><dialog className="record-dialog" ref={modal} onCancel={e=>{e.preventDefault();onClose()}} aria-labelledby="dialog-title">
    <div className="dialog-head"><div><h2 id="dialog-title">{cfg.single} #{id}</h2>{record&&<span className="muted folio-full">{str(record[cfg.folio])}</span>}</div><button className="icon-btn" onClick={onClose} aria-label="Cerrar detalle"><X size={22}/></button></div>
    <div className="dialog-body">
      {busy&&<Loading/>}{error&&<ErrorBox message={error}/>}
      <Notice message={notice}/>
      {record&&<><div className="detail-summary"><div><small>Estado</small><Status value={str(record.estado)}/></div><div><small>Total</small><strong>{monetary(record[cfg.total])}</strong></div><div><small>Fecha</small><strong>{fmtDate(record[cfg.date])}</strong></div><div><small>Cliente</small><strong>{str(record.cliente)}</strong></div>
      {kind!=='ventas'&&<><div><small>Almacén</small><strong>{str(record.almacen)}</strong></div>{record.fecha_vencimiento!=null&&<div><small>Vencimiento</small><strong>{dateTime(str(record.fecha_vencimiento))}</strong></div>}{kind==='pedidos'&&<div><small>Entrega</small><strong>{record.tipo_entrega==='envio'?'Envío a domicilio':'Recoger en tienda'}</strong></div>}{record.id_venta!=null&&<div><small>Venta vinculada</small><strong>#{str(record.id_venta)}</strong><small className="folio-full">{str(record.numero_ticket)}</small></div>}{record.total_pagado!=null&&<div><small>Pagos confirmados</small><strong>{monetary(record.total_pagado)}</strong></div>}{record.total_abonado!=null&&<div><small>Abonos confirmados</small><strong>{monetary(record.total_abonado)}</strong></div>}{record.pago_en_revision!=null&&<div><small>Pagos en revisión</small><strong>{monetary(record.pago_en_revision)}</strong></div>}{record.reembolso_pendiente!=null&&<div><small>Reembolso pendiente</small><strong>{monetary(record.reembolso_pendiente)}</strong></div>}{record.total_reembolsado!=null&&<div><small>Reembolsado</small><strong>{monetary(record.total_reembolsado)}</strong></div>}{record.costo_envio!=null&&<div><small>Costo de envío</small><strong>{monetary(record.costo_envio)}</strong></div>}</>}
      {kind==='ventas'&&<><div><small>Origen</small><strong>{record.origen==='pos'?'Presencial':record.origen==='pedido'?'Pedido':record.origen==='apartado'?'Apartado':'—'}</strong></div><div><small>Almacén</small><strong>{str(record.almacen)}</strong></div></>}
      {typeof record.total_neto==='string'&&<div><small>Total neto</small><strong>{money(record.total_neto)}</strong></div>}
      {typeof record.total_neto_venta==='string'&&<div><small>Total neto venta</small><strong>{money(record.total_neto_venta)}</strong></div>}
      {record.saldo_pendiente!=null&&<div><small>Saldo pendiente</small><strong>{monetary(record.saldo_pendiente)}</strong></div>}
      {typeof record.reembolso_envio==='string'&&<div><small>Envío reembolsado</small><strong>{money(record.reembolso_envio)}</strong></div>}
      {typeof record.total_reembolsado_posventa==='string'&&<div><small>Devuelto posventa</small><strong>{money(record.total_reembolsado_posventa)}</strong></div>}
      </div>
      {kind!=='ventas'&&Number(record.plazo_agotado)===1&&['pendiente','confirmado','preparando','enviado','activo','liquidado'].includes(str(record.estado))&&<div className="ops-hint">Plazo agotado: revisa el estado antes de continuar.</div>}
      {record.direccion_entrega!=null&&<div className="detail-note"><strong>Dirección de entrega</strong><p>{str(record.direccion_entrega)}</p></div>}
      {record.motivo_resolucion!=null&&<div className="detail-note"><strong>Motivo de resolución</strong><p>{str(record.motivo_resolucion)}</p></div>}
      {record.motivo&&typeof record.motivo==='string'?<div className="detail-note"><strong>Motivo</strong><p>{record.motivo}</p></div>:null}
      <h3>Productos</h3>
      {detalles.length?<div className="table-scroll"><table><thead><tr><th>Producto</th><th>Cantidad</th>{kind==="devoluciones"&&<th>Reingreso</th>}{(kind==="pedidos"||kind==="apartados")&&<th>Reserva</th>}<th className="num">Subtotal</th></tr></thead><tbody>{detalles.map((d,i)=><tr key={i}><td><strong>{str(d.producto)}</strong><small className="table-sub">{str(d.sku)} · {str(d.talla)} {str(d.color)}</small></td><td>{str(d.cantidad)}</td>{kind==="devoluciones"&&<td>{Number(d.reingresa_inventario)===1?"Sí, apto":"No, sin reingreso"}</td>}{(kind==="pedidos"||kind==="apartados")&&<td><Status value={str(d.estado_reserva)}/></td>}<td className="num">{monetary(d.subtotal)}</td></tr>)}</tbody></table></div>:<Empty>No hay productos registrados.</Empty>}
      {!!pagos.length&&<><h3>Pagos</h3><div className="table-scroll"><table><thead><tr><th>Método</th><th>Estado</th><th className="num">Importe</th></tr></thead><tbody>{pagos.map((p,i)=><tr key={i}><td>{str(p.metodo_pago)}<small className="table-sub">Pago #{str(kind==="apartados"?p.id_pago_apartado:p.id_pago)}{p.referencia!=null&&<> · Ref. {str(p.referencia)}</>}</small></td><td><Status value={str(p.estado_pago_venta??p.estado)}/></td><td className="num">{monetary(p.monto)}</td></tr>)}</tbody></table></div></>}
      {!!reembolsos.length&&<><h3>Reembolsos</h3><div className="table-scroll"><table><thead><tr><th>Pago</th><th className="num">Importe</th></tr></thead><tbody>{reembolsos.map((r,i)=><tr key={i}><td>#{str(kind==='apartados'?r.id_pago_apartado:r.id_pago)}{r.referencia!=null&&<small className="table-sub">Ref. {str(r.referencia)}</small>}</td><td className="num">{monetary(r.monto)}</td></tr>)}</tbody></table></div></>}
      {!!returns.length&&<><h3>Devoluciones relacionadas</h3><div className="table-scroll"><table><thead><tr><th>Folio</th><th>Estado</th><th className="num">Importe</th></tr></thead><tbody>{returns.map((r,i)=><tr key={i}><td>#{str(r.id_devolucion)}</td><td><Status value={str(r.estado)}/></td><td className="num">{monetary(r.total_devolucion)}</td></tr>)}</tbody></table></div></>}
      {!!objects(record.eventos).length&&<><h3>Historial de operaciones</h3><div className="commercial-events">{objects(record.eventos).slice().reverse().map((ev,i)=><div key={i}><strong>{str(ev.accion).replaceAll('_',' ')}</strong><small className="table-sub">{dateTime(str(ev.fecha))}{ev.id_usuario!=null?' · Usuario #'+str(ev.id_usuario):''}</small>{ev.motivo!=null&&<p>{str(ev.motivo)}</p>}</div>)}</div></>}
      {!!actions.length&&<><h3>Operaciones disponibles</h3><div className="commercial-actions">{actions.map(a=><button type="button" key={a.code+str(a.payment?.id_pago)} className={'btn '+(['entregar','convertir-venta','approveReturn'].includes(a.code)?'primary':'secondary')} onClick={()=>setAction(a)}>{a.label}</button>)}</div></>}
      </>}
      {pdfError&&<div className="inline-error" role="alert">{pdfError}</div>}
    </div>
    <div className="dialog-footer"><button className="btn secondary" onClick={onClose}>Cerrar</button>{canCancel&&<button className="btn secondary" onClick={()=>setCancel(true)}><XCircle size={16}/>Cancelar venta</button>}{kind==='ventas'&&record?.estado==='completada'&&user?.permisos.includes('devoluciones.gestionar')&&!returns.some(d=>d.estado==='pendiente')&&<button className="btn secondary" onClick={()=>setReturnOpen(true)}><Undo2 size={16}/>Nueva devolución</button>}{record&&canPDF(kind,record)&&<button className="btn primary" onClick={download} disabled={pdfBusy}><Download size={17}/>{pdfBusy?'Descargando…':'Descargar PDF'}</button>}</div>
  </dialog>{cancel&&record&&<CancelSaleDialog id={id} total={monetary(record.total)} onClose={()=>setCancel(false)} onSaved={r=>{setRecord(r);setCancel(false);setNotice('Venta cancelada correctamente.');onChanged()}}/>}{action&&record&&kind!=='ventas'&&<CommercialActionDialog kind={kind} id={id} record={record} action={action} onClose={()=>setAction(null)} onSaved={saveAction}/>} {returnOpen&&<ReturnCreate initialSale={id} onClose={()=>setReturnOpen(false)} onSaved={()=>{setReturnOpen(false);setNotice('Solicitud de devolución registrada. Consulta el módulo Devoluciones.');onChanged();onClose()}}/>}</>
}
function CancelSaleDialog({id,total,onClose,onSaved}:{id:number;total:string;onClose:()=>void;onSaved:(r:RecordData)=>void}){
 const [reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false)
 return <ModalForm title={'Cancelar venta #'+id} subtitle="Solo para ventas presenciales completadas sin devoluciones pendientes o aprobadas." onClose={onClose} submitLabel="Confirmar cancelación" disabled={reason.trim().length<5||!confirmed} onSave={async()=>{
  if(!confirmed||reason.trim().length<5)throw new Error('Indica el motivo y confirma el reembolso y retorno físico.')
  try{const r=await api.patch<Envelope<RecordData>>('/ventas/'+id+'/cancelar',{motivo:reason.trim(),reembolso_confirmado:true},{timeout:60000});onSaved(unwrap(r.data))}catch(e){throw new Error(errorMessage(e)+' Verifica el estado en el historial antes de reintentar. No vuelvas a reembolsar al cliente.')}
 }}>
 <div className="ops-hint"><span>Importe a reembolsar: <strong>{total}</strong>. El sistema no efectúa reembolsos bancarios; registra el reembolso realizado y repone la mercancía del almacén de origen.</span></div>
 <label>Motivo de cancelación<textarea required minLength={5} maxLength={1000} rows={3} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 <label className="check-line"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>Confirmo que se realizó el reembolso completo por los medios correspondientes y se recibió físicamente la mercancía.</label>
 </ModalForm>
}
export function RecordsPage({kind}:{kind:RecordKind}){
  const cfg=configs[kind],{user}=useAuth()
  const [text,setText]=useState(''),[search,setSearch]=useState(''),[estado,setEstado]=useState(''),[page,setPage]=useState(1),[refresh,setRefresh]=useState(0)
  const [rows,setRows]=useState<RecordData[]>([]),[pagination,setPagination]=useState<Pagination>(pagInitial),[busy,setBusy]=useState(true),[error,setError]=useState('')
  const [detail,setDetail]=useState<number|null>(null),[create,setCreate]=useState(false),[expired,setExpired]=useState(false),[policies,setPolicies]=useState(false)
  const admin=user?.rol==='Administrador',has=(p:string)=>!!user?.permisos.includes(p),canCreateReservation=has('clientes.ver')&&has('almacenes.ver')&&has('inventario.ver')&&(has('productos.ver')||has('catalogo.ver'))
  const canCreate=kind==='devoluciones'||kind==='apartados'&&canCreateReservation&&has('ventas.crear')||kind==='pedidos'&&admin&&has('pedidos.crear')&&canCreateReservation
  const created=(r:RecordData)=>{setCreate(false);setPage(1);setText('');setSearch('');setEstado('');setRefresh(n=>n+1);setDetail(Number(r[cfg.id]))}
  useEffect(()=>{
    const c=new AbortController()
    setBusy(true);setError('')
    const params:RecordData={pagina:page,limite:10}
    if(search)params.buscar=search
    if(estado)params.estado=estado
    api.get<Envelope<RecordData[]>&{paginacion:Pagination}>('/'+kind,{params,signal:c.signal}).then(r=>{
      const result=unwrap(r.data)
      if(!Array.isArray(result))throw new Error('La API no devolvió una lista.')
      setRows(result);setPagination(r.data.paginacion??pagInitial)
    }).catch(e=>{if(!isCancelled(e))setError(errorMessage(e))}).finally(()=>{if(!c.signal.aborted)setBusy(false)})
    return()=>c.abort()
  },[page,search,estado,refresh,kind])
  const submit=(e:FormEvent)=>{e.preventDefault();setPage(1);setSearch(text.trim())}
  return <>
    <div className="page-title-row"><div><h1>{cfg.title}</h1><p className="muted">{kind==='ventas'?'Consulta los registros y sus comprobantes.':kind==='pedidos'?'Gestiona reservas, pagos y entrega de pedidos.':kind==='apartados'?'Controla anticipos, saldos y entrega de mercancía.':'Registra solicitudes y resuelve devoluciones posventa.'}</p></div><div className="action-group"><button className="btn secondary" onClick={()=>setRefresh(r=>r+1)} disabled={busy}><RefreshCw size={16} className={busy?'spin':''}/>Actualizar</button>{kind==='ventas'&&user?.permisos.includes('ventas.crear')&&<Link to="/admin/pos" className="btn primary"><Plus size={17}/>Nueva venta</Link>}{kind!=='ventas'&&canCreate&&<button className="btn primary" onClick={()=>setCreate(true)}><Plus size={17}/>{kind==='pedidos'?'Nuevo pedido':kind==='apartados'?'Nuevo apartado':'Nueva devolución'}</button>}{(kind==='pedidos'||kind==='apartados')&&admin&&<><button className="btn secondary" onClick={()=>setExpired(true)}><Clock size={16}/>Procesar vencidos</button>{has('configuracion.gestionar')&&<button className="btn secondary" onClick={()=>setPolicies(true)}><Settings size={16}/>Políticas</button>}</>}</div></div>
    {kind!=='ventas'&&<CommercialSummary kind={kind} revision={refresh}/>}
    <section className="panel records-panel">
      <form className="record-filters" onSubmit={submit}><label className="record-search"><span>Buscar</span><div className="input-icon"><Search size={17}/><input placeholder="Folio o cliente" value={text} onChange={e=>setText(e.target.value)} maxLength={150}/></div></label><label>Estado<select value={estado} onChange={e=>{setEstado(e.target.value);setPage(1)}}><option value="">Todos los estados</option>{cfg.statuses.map(s=><option value={s} key={s}>{statusLabel(s)}</option>)}</select></label><button className="btn primary" disabled={busy}>Buscar</button></form>
      {error?<ErrorBox message={error} onRetry={()=>setRefresh(r=>r+1)}/>:busy?<Loading/>:rows.length===0?<Empty>No hay registros que coincidan con los filtros.</Empty>:<div className="table-scroll"><table><thead><tr><th>Folio</th><th>Cliente</th>{kind==='ventas'&&<th>Origen</th>}<th>Fecha</th><th>Estado</th><th className="num">Total</th>{(kind==='pedidos'||kind==='apartados')&&<><th className="num">Saldo</th><th className="num">Reembolso pendiente</th></>}{kind==='ventas'&&<th className="num">Neto</th>}<th className="num">Detalle</th></tr></thead><tbody>{rows.map(r=><tr key={str(r[cfg.id])}><td><strong>#{str(r[cfg.id])}</strong><small className="table-sub" title={str(r[cfg.folio])}>{str(r[cfg.folio]).slice(0,20)}…</small></td><td>{str(r.cliente)}</td>{kind==='ventas'&&<td>{r.origen==='pos'?'Presencial':r.origen==='pedido'?'Pedido':r.origen==='apartado'?'Apartado':'—'}</td>}<td>{fmtDate(r[cfg.date])}</td><td><Status value={str(r.estado)}/></td><td className="num strong">{monetary(r[cfg.total])}</td>{(kind==='pedidos'||kind==='apartados')&&<><td className="num">{monetary(r.saldo_pendiente)}</td><td className="num">{monetary(r.reembolso_pendiente)}</td></>}{kind==='ventas'&&<td className="num strong">{monetary(r.total_neto)}</td>}<td className="num"><button className="btn secondary small" aria-label={'Ver '+cfg.single.toLowerCase()+' '+str(r[cfg.id])} onClick={()=>setDetail(Number(r[cfg.id]))}><Eye size={16}/>Ver</button></td></tr>)}</tbody></table></div>}
      <div className="pager"><span><FileText size={15}/>{pagination.total} registros</span><div><button className="icon-btn" aria-label="Página anterior" disabled={busy||page<=1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={20}/></button><span>Página {page} de {Math.max(1,pagination.total_paginas)}</span><button className="icon-btn" aria-label="Página siguiente" disabled={busy||page>=pagination.total_paginas} onClick={()=>setPage(p=>p+1)}><ChevronRight size={20}/></button></div></div>
    </section>
    {create&&(kind==='pedidos'||kind==='apartados')&&<ReservationCreate kind={kind} onClose={()=>setCreate(false)} onSaved={created}/>}
    {create&&kind==='devoluciones'&&<ReturnCreate onClose={()=>setCreate(false)} onSaved={created}/>}
    {expired&&(kind==='pedidos'||kind==='apartados')&&<ExpiredDialog kind={kind} onClose={()=>setExpired(false)} onDone={()=>setRefresh(r=>r+1)}/>}
    {policies&&(kind==='pedidos'||kind==='apartados')&&<PoliciesDialog kind={kind} onClose={()=>setPolicies(false)} onDone={()=>setRefresh(r=>r+1)}/>}
    {detail!==null&&<DetailDialog kind={kind} id={detail} onClose={()=>setDetail(null)} onChanged={()=>setRefresh(r=>r+1)}/>}
  </>
}
