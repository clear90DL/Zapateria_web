import {useState,useRef} from 'react'
import {Plus,Trash2,Search,ClipboardList,Clock,Wallet,Undo2,PackageCheck} from 'lucide-react'
import {useAuth} from '../auth/AuthProvider'
import {ModalForm,DataState,Pager,Photo} from '../components/CatalogUI'
import {SummaryCards} from '../components/OperationsUI'
import {money,ErrorBox,Status,Empty} from '../components/common'
import {useResource,fetchList,moneyPattern} from '../api/catalog'
import {getData,warehouses,cents,fromCents,integer,MAX_CENTS} from '../api/operations'
import {saleStock,sellable,customerName,type SaleStock,type PaymentMethod,type Customer,type SaleDetail} from '../api/sales'
import {CustomerPicker} from './Customers'
import {type CommercialKind,type Row,type Attempt,listRows,text,amount,cash,mutate,createCommercial,estimateReturn,validAmount} from '../api/commercial'

const fmt=(v:bigint)=>money(fromCents(v))
const val=(x:unknown)=>text(x)||'—'
const moneyRow=(x:unknown)=>money(text(x))
const norm=(v:unknown)=>text(v).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const methodList=(signal:AbortSignal)=>getData<PaymentMethod[]>('/ventas/metodos-pago',signal).then(x=>x.filter(m=>Number(m.estado)))
const check=(label:string,value:boolean,set:(b:boolean)=>void)=><label className="check-line"><input type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/>{label}</label>
const reasonInput=(label:string,value:string,set:(s:string)=>void)=><label>{label}<textarea required minLength={5} maxLength={1000} rows={3} value={value} onChange={e=>set(e.target.value)}/></label>
const referenceInput=(value:string,set:(s:string)=>void,required:boolean)=><label>Referencia {required?'(obligatoria)':'(opcional)'}<input maxLength={150} required={required} value={value} onChange={e=>set(e.target.value)}/></label>
type PaymentDraft={method:string;amount:string;reference:string;confirmed:boolean}
const cleanPayment:PaymentDraft={method:'',amount:'',reference:'',confirmed:false}
const paymentBody=(p:PaymentDraft)=>({id_metodo_pago:Number(p.method),monto:fromCents(cents(p.amount)!),...(p.reference.trim()?{referencia:p.reference.trim()}:{})})
function PaymentFields({draft,set,methods,max,min=1n,confirm,showExact=true}:{draft:PaymentDraft;set:(p:PaymentDraft)=>void;methods:PaymentMethod[];max:bigint;min?:bigint;confirm:boolean;showExact?:boolean}){
 const m=methods.find(m=>String(m.id_metodo_pago)===draft.method)
 return <><div className="form-grid"><label>Método de pago<select required value={draft.method} onChange={e=>set({...draft,method:e.target.value,reference:'',confirmed:false})}><option value="">Selecciona método</option>{methods.map(m=><option value={m.id_metodo_pago} key={m.id_metodo_pago}>{m.nombre}</option>)}</select></label><label>Importe (MXN)<input required inputMode="decimal" pattern={moneyPattern} value={draft.amount} onChange={e=>set({...draft,amount:e.target.value,confirmed:false})}/></label></div>
 <div className="commercial-inline"><small className="muted">Mínimo {fmt(min)} · Máximo {fmt(max)}</small>{showExact&&max>0n&&<button type="button" className="btn secondary small" onClick={()=>set({...draft,amount:fromCents(max),confirmed:false})}>Cubrir saldo</button>}</div>
 {m&&referenceInput(draft.reference,v=>set({...draft,reference:v,confirmed:false}),!cash(m.nombre))}
 {confirm&&check('Confirmo que el dinero fue recibido por el medio seleccionado.',draft.confirmed,v=>set({...draft,confirmed:v}))}</>
}
function validPayment(p:PaymentDraft,methods:PaymentMethod[],max:bigint,min=1n,confirm=false){
 const m=methods.find(m=>String(m.id_metodo_pago)===p.method)
 return !!m&&validAmount(p.amount,max,min)&&(cash(m.nombre)||p.reference.trim().length>0)&&(!confirm||p.confirmed)
}
export function CommercialSummary({kind,revision}:{kind:CommercialKind;revision:number}){
 const query=useResource(signal=>getData<Row>('/'+kind+'/resumen',signal),[kind,revision]),s=query.data
 const n=(k:string)=>s?val(s[k]):'—',m=(k:string)=>s?moneyRow(s[k]):'—'
 const items=kind==='pedidos'?[{label:'Pedidos registrados',value:n('total_pedidos'),icon:ClipboardList,detail:n('entregados')+' entregados'},{label:'Pagos en revisión',value:m('pagos_en_revision'),icon:Clock,tone:'amber' as const},{label:'Saldo por cobrar',value:m('saldo_pendiente'),icon:Wallet},{label:'Reembolsos pendientes',value:m('reembolso_pendiente'),icon:Undo2,tone:'amber' as const,detail:n('plazo_agotado_activos')+' con plazo agotado'}]:kind==='apartados'?[{label:'Apartados registrados',value:n('total_apartados'),icon:ClipboardList,detail:n('activos')+' activos · '+n('liquidados')+' liquidados'},{label:'Anticipos en custodia',value:m('anticipos_en_custodia'),icon:Wallet},{label:'Saldo por cobrar',value:m('saldo_pendiente'),icon:Clock},{label:'Reembolsos pendientes',value:m('reembolso_pendiente'),icon:Undo2,tone:'amber' as const,detail:n('liquidados_para_revision')+' liquidados fuera de plazo'}]:[{label:'Devoluciones registradas',value:n('total_devoluciones'),icon:ClipboardList,detail:n('rechazadas')+' rechazadas'},{label:'Pendientes',value:n('pendientes'),icon:Clock,tone:'amber' as const,detail:m('total_pendiente')+' por resolver'},{label:'Aprobadas',value:n('aprobadas'),icon:PackageCheck},{label:'Total reembolsado',value:m('total_reembolsado'),icon:Undo2}]
 return query.error?<ErrorBox message={query.error} onRetry={query.reload}/>:<SummaryCards loading={query.busy} items={items}/>
}
type Line={row:SaleStock;qty:string}
export function ReservationCreate({kind,onClose,onSaved}:{kind:'pedidos'|'apartados';onClose:()=>void;onSaved:(r:Row)=>void}){
 const {user}=useAuth(),admin=user?.rol==='Administrador',apartado=kind==='apartados'
 const [customer,setCustomer]=useState<Customer|null>(null),[picker,setPicker]=useState(false),[warehouse,setWarehouse]=useState(''),[lines,setLines]=useState<Line[]>([]),[discount,setDiscount]=useState('0.00'),[note,setNote]=useState(''),[delivery,setDelivery]=useState('recoger'),[address,setAddress]=useState(''),[draft,setDraft]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1),[payment,setPayment]=useState(cleanPayment),attempt=useRef<Attempt|null>(null)
 const stores=useResource(signal=>warehouses(signal),[]),policy=useResource(signal=>getData<Row>('/'+kind+'/politicas',signal),[kind])
 const methods=useResource(signal=>apartado?methodList(signal):Promise.resolve([]),[apartado])
 const addresses=useResource(signal=>!apartado&&customer&&delivery==='envio'?getData<Row[]>('/clientes/'+customer.id_cliente+'/direcciones',signal):Promise.resolve([]),[apartado,customer?.id_cliente,delivery])
 const products=useResource(signal=>warehouse?saleStock(warehouse,search,page,signal):Promise.resolve({rows:[] as SaleStock[],pagination:{pagina:1,limite:8,total:0,total_paginas:0}}),[warehouse,search,page])
 const subtotal=lines.reduce((sum,l)=>sum+amount(l.row.precio_venta)*BigInt(integer(l.qty,1,1000000)?Number(l.qty):0),0n),disc=cents(discount),shipping=delivery==='envio'&&!apartado?amount(policy.data?.costo_envio):0n,total=subtotal-(disc??0n)+shipping
 const min=apartado&&policy.data?(total*BigInt(Number(policy.data.anticipo_minimo_pct))+99n)/100n:1n
 const eligibleAddresses=addresses.data?.filter(d=>norm(d.municipio)===norm(policy.data?.envio_municipio)&&norm(d.estado)===norm(policy.data?.envio_estado))??[]
 const valid=!!customer&&!!warehouse&&!!policy.data&&lines.length>0&&lines.length<=100&&lines.every(l=>integer(l.qty,1,Math.min(1000000,Number(l.row.stock_disponible))))&&disc!==null&&disc<subtotal&&subtotal<=MAX_CENTS&&total>0n&&total<=MAX_CENTS&&(!apartado?(delivery==='recoger'||eligibleAddresses.some(d=>text(d.id_direccion)===address)):validPayment(payment,methods.data??[],total,min,true))
 const find=()=>{setSearch(draft.trim());setPage(1);products.reload()}
 return <><ModalForm title={apartado?'Nuevo apartado':'Nuevo pedido'} subtitle={apartado?'Reserva mercancía con un anticipo confirmado.':'Reserva mercancía para un cliente registrado.'} wide disabled={!valid} submitLabel={apartado?'Registrar apartado':'Registrar pedido'} onClose={onClose} onSave={async()=>{
 if(!valid||!customer)throw new Error('Completa los datos y verifica importes y existencias.')
 const common={id_cliente:customer.id_cliente,id_almacen:Number(warehouse),descuento:fromCents(disc!),detalles:lines.map(l=>({id_variante:l.row.id_variante,cantidad:Number(l.qty)}))}
 const body=apartado?{...common,anticipo:{...paymentBody(payment),confirmado:true}}:{...common,tipo_entrega:delivery,...(delivery==='envio'?{id_direccion:Number(address)}:{}),...(note.trim()?{observaciones:note.trim()}:{})}
 onSaved(await createCommercial(kind,body,attempt))
 }}>
 <div className="form-grid"><label>Almacén<select required value={warehouse} onChange={e=>{if(lines.length&&!window.confirm('Cambiar almacén vaciará la selección. ¿Continuar?'))return;setWarehouse(e.target.value);setLines([]);setPage(1)}}><option value="">Selecciona almacén</option>{stores.data?.map(w=><option key={w.id_almacen} value={w.id_almacen}>{w.nombre}</option>)}</select></label><div><label>Cliente registrado</label><button type="button" className="btn secondary commercial-customer" onClick={()=>setPicker(true)}>{customer?customerName(customer):'Elegir cliente'}</button></div></div>
 {stores.error&&<ErrorBox message={stores.error} onRetry={stores.reload}/>}
 {policy.error&&<ErrorBox message={policy.error} onRetry={policy.reload}/>}
 {!apartado&&<><div className="form-grid"><label>Tipo de entrega<select value={delivery} onChange={e=>{setDelivery(e.target.value);setAddress('')}}><option value="recoger">Recoger en tienda</option>{policy.data?.envio_habilitado===true&&<option value="envio">Envío</option>}</select></label>{delivery==='envio'&&<label>Dirección del cliente<select required value={address} onChange={e=>setAddress(e.target.value)}><option value="">Selecciona dirección en cobertura</option>{eligibleAddresses.map(d=><option key={text(d.id_direccion)} value={text(d.id_direccion)}>{[d.alias,d.calle,d.numero,d.colonia].map(text).join(' · ')}</option>)}</select></label>}</div>{delivery==='envio'&&(addresses.error?<ErrorBox message={addresses.error} onRetry={addresses.reload}/>:<small className="muted">Cobertura: {text(policy.data?.envio_municipio)}, {text(policy.data?.envio_estado)}. {addresses.busy?'Consultando direcciones…':eligibleAddresses.length?'':'No hay direcciones registradas en cobertura.'}</small>)}<label>Observaciones (opcional)<textarea rows={2} maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label></>}
 <h3>Seleccionar mercancía</h3><div className="picker-search"><div className="input-icon"><Search size={17}/><input aria-label="Buscar mercancía" placeholder="Producto, SKU, código de barras" disabled={!warehouse} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find()}}}/></div><button type="button" className="btn secondary" disabled={!warehouse} onClick={find}>Buscar</button></div>
 {!warehouse?<Empty>Selecciona un almacén para consultar existencias.</Empty>:<><DataState {...products} retry={products.reload} empty={!products.data?.rows.length}><div className="commercial-pick-list">{products.data?.rows.map(r=>{const chosen=lines.some(l=>l.row.id_variante===r.id_variante);return <div className="commercial-pick-row" key={r.id_variante}><Photo path={r.imagen_principal} alt={r.producto}/><div><strong>{r.producto}</strong><small className="table-sub">{r.sku} · {r.sistema} {r.talla} · {r.color}</small><small className="muted">{r.stock_disponible} disponibles · {money(r.precio_venta)}</small></div><button type="button" className="btn primary small" disabled={chosen||!sellable(r)||lines.length>=100} onClick={()=>setLines(l=>[...l,{row:r,qty:'1'}])}><Plus size={15}/>{chosen?'Elegido':'Agregar'}</button></div>})}</div></DataState><Pager page={page} pagination={products.data?.pagination} busy={products.busy} onPage={setPage}/></>}
 <h3>Mercancía a reservar</h3>{!lines.length?<Empty>Agrega las variantes que se reservarán.</Empty>:<div className="commercial-lines">{lines.map(l=><div className="commercial-line" key={l.row.id_variante}><div><strong>{l.row.producto}</strong><small className="table-sub">{l.row.sku} · {l.row.talla} {l.row.color}</small></div><label>Cantidad<input type="number" required min={1} max={Number(l.row.stock_disponible)} value={l.qty} onChange={e=>setLines(a=>a.map(x=>x.row.id_variante===l.row.id_variante?{...x,qty:e.target.value}:x))}/></label><strong>{fmt(amount(l.row.precio_venta)*BigInt(integer(l.qty,1,1000000)?Number(l.qty):0))}</strong><button type="button" className="icon-btn danger-icon" aria-label="Quitar variante" onClick={()=>setLines(a=>a.filter(x=>x.row.id_variante!==l.row.id_variante))}><Trash2 size={16}/></button></div>)}</div>}
 <div className="form-grid"><label>Descuento (MXN)<input inputMode="decimal" pattern={moneyPattern} value={discount} readOnly={!admin} onChange={e=>{setDiscount(e.target.value);setPayment(p=>({...p,confirmed:false}))}}/></label><div className="pos-payment-total"><span>Total estimado</span><strong>{fmt(total)}</strong></div></div>
 {shipping>0n&&<small className="muted">Incluye envío: {fmt(shipping)}</small>}
 {apartado&&<><h3>Anticipo</h3>{policy.data&&<div className="ops-hint">Política: anticipo mínimo {text(policy.data.anticipo_minimo_pct)}% · Plazo {text(policy.data.plazo_dias)} días.</div>}{methods.error?<ErrorBox message={methods.error} onRetry={methods.reload}/>:<PaymentFields draft={payment} set={setPayment} methods={methods.data??[]} max={total} min={min>0n?min:1n} confirm/>}<div className="total-row"><span>Saldo estimado</span><strong>{fmt(total-amount(payment.amount))}</strong></div></>}
 <small className="muted">El servidor recalcula los importes y valida el stock. Se reserva mercancía, no se descuenta el stock físico hasta la entrega y conversión en venta.</small></ModalForm>{picker&&<CustomerPicker selected={customer} requiredCustomer onClose={()=>setPicker(false)} onPick={c=>{setCustomer(c);setAddress('');setPicker(false)}}/>}</>
}

export type CommercialAction={code:string;label:string;payment?:Row}
export function availableActions(kind:CommercialKind,r:Row,user:{rol:string;permisos:string[]}):CommercialAction[]{
 const admin=user.rol==='Administrador',permission=(p:string)=>user.permisos.includes(p),state=text(r.estado),expired=Number(r.plazo_agotado)===1,paid=amount(r.saldo_pendiente)===0n,review=amount(r.pago_en_revision)>0n,actions:CommercialAction[]=[]
 const add=(code:string,label:string,payment?:Row)=>actions.push({code,label,payment})
 if(kind==='pedidos'){
  const open=['pendiente','confirmado','preparando'].includes(state),active=open||state==='enviado'
  if(open&&!expired&&permission('ventas.crear')&&amount(r.saldo_pendiente)>amount(r.pago_en_revision))add('pay','Registrar pago')
  if(open)for(const p of listRows(r.pagos).filter(p=>p.estado==='pendiente')){add('approvePay','Confirmar pago #'+text(p.id_pago),p);add('rejectPay','Rechazar pago #'+text(p.id_pago),p)}
  if(!expired&&state==='pendiente')add('confirmar','Confirmar pedido')
  if(!expired&&state==='confirmado')add('preparar','Preparar pedido')
  if(!expired&&paid&&!review&&state==='preparando'&&r.tipo_entrega==='envio')add('enviar','Registrar envío')
  if(!expired&&paid&&!review&&permission('ventas.crear')&&((state==='preparando'&&r.tipo_entrega==='recoger')||(state==='enviado'&&r.tipo_entrega==='envio')))add('entregar','Entregar y generar venta')
  if(admin&&open)add('cancelar','Cancelar pedido')
  if(admin&&active&&(!expired||state==='enviado'||amount(r.total_pagado)>0n||review))add('prorrogar','Prorrogar plazo')
  if(admin&&state==='cancelado'&&amount(r.reembolso_pendiente)>0n)add('refund','Registrar reembolso')
 }else if(kind==='apartados'){
  if(state==='activo'&&!expired&&permission('ventas.crear')&&amount(r.saldo_pendiente)>0n)add('pay','Registrar abono')
  if(state==='liquidado'&&!expired&&permission('ventas.crear')&&paid)add('convertir-venta','Entregar y convertir en venta')
  if(admin&&['activo','liquidado'].includes(state))add('cancelar','Cancelar apartado')
  if(admin&&(state==='liquidado'||state==='activo'&&!expired))add('prorrogar','Prorrogar plazo')
  if(admin&&['cancelado','vencido'].includes(state)&&amount(r.reembolso_pendiente)>0n)add('refund','Registrar reembolso')
 }else if(state==='pendiente'&&admin&&permission('devoluciones.aprobar')){add('approveReturn','Aprobar devolución');add('rechazar','Rechazar devolución')}
 return actions
}
function RefundEditor({payments,total,full,idKey,onChange}:{payments:Row[];total:bigint;full:boolean;idKey:string;onChange:(drafts:Row[],valid:boolean)=>void}){
 const [rows,setRows]=useState<Record<string,{value:string;reference:string}>>({})
 const maximum=(p:Row)=>amount(full?p.monto:p.saldo_reembolsable)
 function update(id:string,patch:Partial<{value:string;reference:string}>){
  const next={...rows,[id]:{...(rows[id]??{value:'',reference:''}),...patch}};setRows(next)
  let valid=true,sum=0n;const drafts:Row[]=[]
  for(const p of payments){const r=next[text(p[idKey])];if(!r||!r.value||r.value==='0'||r.value==='0.00')continue
   const n=cents(r.value),max=maximum(p)
   if(n===null||n<=0n||n>max||(full&&n!==max)||(!cash(p.metodo_pago)&&!r.reference.trim())){valid=false;continue}
   sum+=n;drafts.push({[idKey]:Number(p[idKey]),monto:fromCents(n),...(r.reference.trim()?{referencia:r.reference.trim()}:{})})
  }
  onChange(drafts,valid&&(full?sum>0n&&sum<=total:sum===total))
 }
 const sum=Object.values(rows).reduce((n,r)=>n+amount(r.value),0n)
 return <><div className="ops-hint">El sistema registra el dinero devuelto fuera de la plataforma. No ejecuta transferencias ni reembolsos bancarios.</div>
 {payments.filter(p=>maximum(p)>0n).map(p=>{const id=text(p[idKey]),r=rows[id]??{value:'',reference:''},max=maximum(p);return <section className="commercial-refund-row" key={id}><div className="commercial-inline"><div><strong>{val(p.metodo_pago)} · Pago #{id}</strong><small className="table-sub">Saldo reembolsable {fmt(max)}</small></div>{full?<button type="button" className="btn secondary small" onClick={()=>update(id,{value:r.value?'':fromCents(max)})}>{r.value?'Quitar':'Reembolsar íntegro'}</button>:<button type="button" className="btn secondary small" onClick={()=>update(id,{value:fromCents((total-sum+amount(r.value))<max?(total-sum+amount(r.value)>0n?total-sum+amount(r.value):0n):max)})}>Aplicar saldo</button>}</div>{!full&&<label>Importe a devolver (MXN)<input inputMode="decimal" pattern={moneyPattern} value={r.value} onChange={e=>update(id,{value:e.target.value})}/></label>}{r.value&&amount(r.value)>0n&&referenceInput(r.reference,v=>update(id,{reference:v}),!cash(p.metodo_pago))}</section>})}
 <div className="total-row"><span>Reembolso a registrar</span><strong>{fmt(sum)}</strong></div><div className="total-row"><span>{full?'Pendiente después de esta operación':'Importe pendiente de asignar'}</span><strong>{fmt(total-sum)}</strong></div></>
}
export function CommercialActionDialog({kind,id,record,action,onClose,onSaved}:{kind:CommercialKind;id:number;record:Row;action:CommercialAction;onClose:()=>void;onSaved:(r:Row)=>void}){
 const code=action.code,apartado=kind==='apartados',isReturn=kind==='devoluciones',attempt=useRef<Attempt|null>(null)
 const [reason,setReason]=useState(''),[note,setNote]=useState(''),[reference,setReference]=useState(''),[confirmed,setConfirmed]=useState(false),[received,setReceived]=useState(false),[duration,setDuration]=useState(''),[payment,setPayment]=useState(cleanPayment),[refunds,setRefunds]=useState<Row[]>([]),[refundValid,setRefundValid]=useState(false)
 const methods=useResource(signal=>code==='pay'?methodList(signal):Promise.resolve([]),[code])
 const eligible=useResource(signal=>code==='approveReturn'?getData<Row>('/devoluciones/venta/'+record.id_venta,signal):Promise.resolve({} as Row),[code,record.id_venta])
 const payMethods=methods.data?.filter(m=>apartado||(['transferencia','deposito'].includes(norm(m.nombre))||(record.tipo_entrega==='recoger'&&['efectivo','tarjeta'].includes(norm(m.nombre)))))??[]
 const available=amount(record.saldo_pendiente)-(apartado?0n:amount(record.pago_en_revision)),refundTotal=amount(code==='approveReturn'?record.total_devolucion:record.reembolso_pendiente)
 const paymentId=apartado?'id_pago_apartado':'id_pago'
 const refundPayments=code==='approveReturn'?listRows(eligible.data?.pagos).filter(p=>p.estado==='confirmado'):listRows(record.pagos).filter(p=>p.estado==='confirmado')
 const needsReason=['cancelar','prorrogar','refund','rejectPay','rechazar'].includes(code)
 let valid=!needsReason||reason.trim().length>=5
 if(code==='pay')valid=valid&&validPayment(payment,payMethods,available,1n,apartado)
 if(['approvePay','rejectPay','enviar','entregar','convertir-venta','refund'].includes(code))valid=valid&&confirmed
 if(code==='prorrogar')valid=valid&&integer(duration,1,apartado?365:720)
 if(code==='refund')valid=valid&&refundValid
 if(code==='approveReturn')valid=valid&&received&&!!eligible.data&&!eligible.error&&(refundTotal===0n||(confirmed&&refundValid))
 async function save(){
  if(!valid)throw new Error('Completa la información requerida.')
  let path='/'+kind+'/'+id,method:'post'|'patch'='patch',body:Row={}
  const obs=note.trim()?{observaciones:note.trim()}:{}
  if(code==='pay'){path+=apartado?'/abonos':'/pagos';method='post';body=apartado?{pago:{...paymentBody(payment),confirmado:true}}:paymentBody(payment)}
  else if(code==='approvePay'){path+='/pagos/'+action.payment?.id_pago+'/confirmar';body={pago_recibido:true,...obs}}
  else if(code==='rejectPay'){path+='/pagos/'+action.payment?.id_pago+'/rechazar';body={dinero_no_recibido:true,motivo:reason.trim()}}
  else if(code==='confirmar'||code==='preparar'){path+='/'+code;body=obs}
  else if(code==='enviar'){path+='/enviar';body={mercancia_enviada:true,...obs,...(reference.trim()?{referencia_envio:reference.trim()}:{})}}
  else if(code==='entregar'||code==='convertir-venta'){path+='/'+code;body={mercancia_entregada:true,...obs}}
  else if(code==='cancelar'||code==='rechazar'){path+='/'+code;body={motivo:reason.trim()}}
  else if(code==='prorrogar'){path+='/prorrogar';body={motivo:reason.trim(),[apartado?'dias':'horas']:Number(duration)}}
  else if(code==='refund'){path+='/reembolsos';method='post';body={motivo:reason.trim(),reembolso_confirmado:true,reembolsos:refunds}}
  else if(code==='approveReturn'){path+='/aprobar';body={mercancia_recibida:true,reembolso_confirmado:refundTotal>0n&&confirmed,...obs,reembolsos:refundTotal===0n?[]:refunds}}
  onSaved(await mutate(path,method,body,isReturn?undefined:attempt))
 }
 return <ModalForm title={action.label} subtitle={kind==='pedidos'?'Pedido #'+id:apartado?'Apartado #'+id:'Devolución #'+id} onClose={onClose} onSave={save} disabled={!valid} submitLabel={code==='pay'?'Registrar pago':'Confirmar operación'} wide={['refund','approveReturn'].includes(code)}>
 {code==='pay'&&<>{!apartado&&<div className="ops-hint">El pago queda pendiente de revisión. No se considera recibido hasta confirmarlo.</div>}{methods.error?<ErrorBox message={methods.error} onRetry={methods.reload}/>:<PaymentFields draft={payment} set={setPayment} methods={payMethods} max={available} confirm={apartado}/>}</>}
 {action.payment&&<div className="pos-payment-total"><span>{val(action.payment.metodo_pago)} · {val(action.payment.referencia)}</span><strong>{moneyRow(action.payment.monto)}</strong></div>}
 {code==='approvePay'&&check('Confirmo que el dinero fue recibido y verifiqué la referencia.',confirmed,setConfirmed)}
 {code==='rejectPay'&&check('Confirmo que no se recibió el dinero.',confirmed,setConfirmed)}
 {code==='confirmar'&&<p>Confirma el pedido para iniciar su procesamiento. Se conserva la reserva del inventario.</p>}
 {code==='preparar'&&<p>Marca el pedido como en preparación. Todavía no se ha descontado la mercancía.</p>}
 {code==='cancelar'&&<div className="ops-hint">Se liberará la reserva. Los pagos confirmados quedarán pendientes de reembolso; no se devuelve dinero automáticamente.</div>}
 {code==='enviar'&&<>{check('Confirmo que la mercancía salió para envío.',confirmed,setConfirmed)}<label>Referencia de envío (opcional)<input value={reference} maxLength={150} onChange={e=>setReference(e.target.value)}/></label></>}
 {['entregar','convertir-venta'].includes(code)&&<><div className="ops-hint">Se registrará una venta completada, se transferirán los pagos y se consumirá el stock reservado.</div>{check('Confirmo que la mercancía fue entregada físicamente al cliente.',confirmed,setConfirmed)}</>}
 {code==='prorrogar'&&<label>Ampliar plazo ({apartado?'días':'horas'})<input required type="number" min={1} max={apartado?365:720} value={duration} onChange={e=>setDuration(e.target.value)}/></label>}
 {needsReason&&reasonInput('Motivo',reason,setReason)}
 {['confirmar','preparar','enviar','entregar','convertir-venta','approvePay','approveReturn'].includes(code)&&<label>Observaciones (opcional)<textarea maxLength={1000} rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label>}
 {code==='approveReturn'&&<><div className="pos-payment-total"><span>Importe autorizado por el servidor</span><strong>{fmt(refundTotal)}</strong></div>{check('Confirmo que recibí físicamente la mercancía indicada.',received,setReceived)}{eligible.error&&<ErrorBox message={eligible.error} onRetry={eligible.reload}/>}</>}
 {(code==='refund'||code==='approveReturn'&&refundTotal>0n)&&<>{(code==='refund'||eligible.data)&&<RefundEditor payments={refundPayments} total={refundTotal} full={code==='refund'} idKey={code==='refund'?paymentId:'id_pago'} onChange={(r,v)=>{setRefunds(r);setRefundValid(v);setConfirmed(false)}}/>}{check('Confirmo que los reembolsos indicados ya fueron realizados por los medios correspondientes.',confirmed,setConfirmed)}</>}
 {code==='rechazar'&&<p>Se conservará la solicitud en el historial sin registrar reembolso ni modificar existencias.</p>}
 </ModalForm>
}
type ReturnSelection={qty:string;restock:boolean;reason:string}
export function ReturnCreate({onClose,onSaved,initialSale}:{onClose:()=>void;onSaved:(r:Row)=>void;initialSale?:number}){
 const {user}=useAuth(),admin=user?.rol==='Administrador',canSearch=user?.permisos.includes('ventas.ver')
 const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1),[saleId,setSaleId]=useState(initialSale?String(initialSale):''),[selected,setSelected]=useState<Record<string,ReturnSelection>>({}),[reason,setReason]=useState(''),[shipping,setShipping]=useState(false),attempt=useRef<Attempt|null>(null)
 const sales=useResource(signal=>canSearch?fetchList<SaleDetail>('/ventas',{estado:'completada',buscar:search||undefined,pagina:page,limite:5},signal):Promise.resolve({rows:[],pagination:{pagina:1,limite:5,total:0,total_paginas:0}}),[search,page,canSearch])
 const eligible=useResource(signal=>integer(saleId,1,2147483647)?getData<Row>('/devoluciones/venta/'+saleId,signal):Promise.resolve({} as Row),[saleId])
 const details=listRows(eligible.data?.detalles),pending=!!eligible.data?.solicitud_pendiente,chosen=details.filter(l=>Number(selected[text(l.id_detalle_venta)]?.qty)>0)
 const allReturned=details.length>0&&details.every(l=>Number(selected[text(l.id_detalle_venta)]?.qty||0)+Number(l.cantidad_devuelta)===Number(l.cantidad_vendida))
 const canShip=admin&&eligible.data?.origen==='pedido'&&amount(eligible.data?.envio_saldo)>0n&&allReturned
 const est=chosen.reduce((n,l)=>n+estimateReturn(l,Number(selected[text(l.id_detalle_venta)].qty)),0n)+(shipping&&canShip?amount(eligible.data?.envio_saldo):0n)
 const valid=!!eligible.data?.id_venta&&!pending&&chosen.length>0&&chosen.every(l=>integer(selected[text(l.id_detalle_venta)].qty,1,Number(l.cantidad_disponible)))&&reason.trim().length>=5
 function choose(id:string){setSaleId(id);setSelected({});setShipping(false)}
 function update(id:string,patch:Partial<ReturnSelection>){setSelected(a=>({...a,[id]:{...(a[id]??{qty:'0',restock:false,reason:''}),...patch}}));setShipping(false)}
 return <ModalForm title="Nueva devolución" subtitle="Consulta la venta original y registra únicamente las unidades que corresponden." wide onClose={onClose} disabled={!valid} submitLabel="Registrar solicitud" onSave={async()=>{
 if(!valid)throw new Error('Verifica las cantidades y el motivo.')
 onSaved(await createCommercial('devoluciones',{id_venta:Number(saleId),motivo:reason.trim(),detalles:chosen.map(l=>{const r=selected[text(l.id_detalle_venta)];return {id_detalle_venta:Number(l.id_detalle_venta),cantidad:Number(r.qty),reingresa_inventario:r.restock,...(r.reason.trim()?{motivo:r.reason.trim()}:{})}}),reembolsar_envio:shipping&&canShip},attempt))
 }}>
 <label>ID de la venta original<input type="number" min={1} max={2147483647} value={saleId} placeholder="Ej. 11" onChange={e=>choose(e.target.value)}/></label>
 {canSearch&&<><div className="picker-search"><div className="input-icon"><Search size={17}/><input placeholder="Folio o cliente" value={draft} maxLength={150} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setSearch(draft.trim());setPage(1);sales.reload()}}}/></div><button type="button" className="btn secondary" onClick={()=>{setSearch(draft.trim());setPage(1);sales.reload()}}>Buscar venta</button></div><DataState {...sales} retry={sales.reload} empty={!sales.data?.rows.length}><div className="commercial-pick-list">{sales.data?.rows.map(v=><div key={v.id_venta} className="commercial-pick-row"><div><strong>Venta #{v.id_venta} · {v.cliente}</strong><small className="table-sub">{v.numero_ticket} · {money(v.total)}</small></div><button type="button" className="btn secondary small" onClick={()=>choose(String(v.id_venta))} disabled={saleId===String(v.id_venta)}>{saleId===String(v.id_venta)?'Elegida':'Elegir'}</button></div>)}</div></DataState><Pager page={page} pagination={sales.data?.pagination} busy={sales.busy} onPage={setPage}/></>}
 {saleId&&<DataState {...eligible} retry={eligible.reload}><div className="detail-summary"><div><small>Venta original</small><strong>{val(eligible.data?.numero_ticket)}</strong></div><div><small>Importe neto actual</small><strong>{moneyRow(eligible.data?.total_neto)}</strong></div></div>{pending?<div className="ops-hint">Ya existe la devolución pendiente #{val(eligible.data?.solicitud_pendiente)}. Resuélvela primero.</div>:<>{details.map(l=>{const id=text(l.id_detalle_venta),v=selected[id]??{qty:'0',restock:false,reason:''};return <section className="commercial-refund-row" key={id}><div className="commercial-inline"><div><strong>{val(l.producto)}</strong><small className="table-sub">{val(l.sku)} · {val(l.talla)} {val(l.color)}</small><small className="muted">{val(l.cantidad_vendida)} vendidas · {val(l.cantidad_devuelta)} devueltas · {val(l.cantidad_disponible)} elegibles</small></div><label>Cantidad a devolver<input type="number" min={0} max={Number(l.cantidad_disponible)} value={v.qty} disabled={Number(l.cantidad_disponible)<=0} onChange={e=>update(id,{qty:e.target.value})}/></label></div>{Number(v.qty)>0&&<>{check('Mercancía apta para regresar al inventario (no dañada).',v.restock,restock=>update(id,{restock}))}<label>Motivo específico (opcional)<input maxLength={255} value={v.reason} onChange={e=>update(id,{reason:e.target.value})}/></label></>}</section>})}{canShip&&check('Incluir reembolso del envío: '+moneyRow(eligible.data?.envio_saldo),shipping,setShipping)}{reasonInput('Motivo general de devolución',reason,setReason)}<div className="pos-payment-total"><span>Importe estimado</span><strong>{fmt(est)}</strong></div><small className="muted">La solicitud queda pendiente. El servidor calcula los importes exactos y solo al aprobarla modifica existencias y registra reembolsos.</small></>}</DataState>}
 </ModalForm>
}
export function ExpiredDialog({kind,onClose,onDone}:{kind:'pedidos'|'apartados';onClose:()=>void;onDone:()=>void}){
 const [result,setResult]=useState<Row|null>(null),[limit,setLimit]=useState('50'),[confirmed,setConfirmed]=useState(false)
 return <ModalForm title="Procesar vencimientos" subtitle={kind==='pedidos'?'Cancela pedidos vencidos sin pagos; identifica los que requieren revisión.':'Marca apartados activos vencidos y conserva liquidados para revisión.'} readOnly={!!result} onClose={()=>{if(result)onDone();onClose()}} submitLabel="Procesar vencidos" disabled={!confirmed||!integer(limit,1,100)} onSave={async()=>{setResult(await mutate('/'+kind+'/vencidos/procesar','patch',{limite:Number(limit)}))}}>
 {result?<><div className="detail-summary"><div><small>Procesados</small><strong>{Array.isArray(result.procesados)?result.procesados.length:0}</strong></div><div><small>Omitidos</small><strong>{Array.isArray(result.omitidos)?result.omitidos.length:0}</strong></div></div>{listRows(result.errores).map((r,i)=><p key={i} className="inline-error">#{val(r.id_pedido??r.id_apartado)}: {val(r.mensaje)}</p>)}{listRows(result.para_revision).length>0&&<><h3>Requieren revisión</h3>{listRows(result.para_revision).map((r,i)=><p key={i}>Pedido #{val(r.id_pedido)} · {val(r.estado)}</p>)}</>}</>:<><label>Máximo de registros a procesar<input type="number" min={1} max={100} value={limit} onChange={e=>setLimit(e.target.value)}/></label><div className="ops-hint">Las reservas vencidas elegibles se liberan. Los reembolsos se registran manualmente.</div>{check('Confirmo que deseo procesar los vencimientos elegibles.',confirmed,setConfirmed)}</>}
 </ModalForm>
}
export function PoliciesDialog({kind,onClose,onDone}:{kind:'pedidos'|'apartados';onClose:()=>void;onDone:()=>void}){
 const query=useResource(signal=>getData<Row>('/'+kind+'/politicas',signal),[kind])
 return query.data?<PolicyForm kind={kind} initial={query.data} onClose={onClose} onDone={onDone}/>:<ModalForm title="Políticas comerciales" readOnly onClose={onClose} onSave={async()=>{}}><DataState {...query} retry={query.reload}><Empty>Consultando políticas.</Empty></DataState></ModalForm>
}
function PolicyForm({kind,initial,onClose,onDone}:{kind:'pedidos'|'apartados';initial:Row;onClose:()=>void;onDone:()=>void}){
 const apartado=kind==='apartados',[duration,setDuration]=useState(text(initial[apartado?'plazo_dias':'plazo_horas'])),[pct,setPct]=useState(text(initial.anticipo_minimo_pct)),[shipping,setShipping]=useState(initial.envio_habilitado===true),[cost,setCost]=useState(text(initial.costo_envio)),[municipality,setMunicipality]=useState(text(initial.envio_municipio)),[state,setState]=useState(text(initial.envio_estado))
 const valid=integer(duration,1,apartado?365:720)&&(apartado?integer(pct,1,100):cents(cost)!==null&&(!shipping||!!municipality.trim()&&!!state.trim()))
 return <ModalForm title="Políticas comerciales" subtitle="Se aplican a registros nuevos; las reservas existentes conservan su vencimiento." disabled={!valid} onClose={onClose} onSave={async()=>{await mutate('/'+kind+'/politicas','patch',apartado?{plazo_dias:Number(duration),anticipo_minimo_pct:Number(pct)}:{plazo_horas:Number(duration),envio_habilitado:shipping,costo_envio:fromCents(cents(cost)!),envio_municipio:municipality.trim(),envio_estado:state.trim()});onDone();onClose()}}>
 <label>Plazo ({apartado?'días':'horas'})<input type="number" min={1} max={apartado?365:720} value={duration} onChange={e=>setDuration(e.target.value)}/></label>{apartado?<label>Anticipo mínimo (%)<input type="number" min={1} max={100} value={pct} onChange={e=>setPct(e.target.value)}/></label>:<>{check('Habilitar envío a domicilio',shipping,setShipping)}<label>Costo de envío (MXN)<input inputMode="decimal" pattern={moneyPattern} value={cost} onChange={e=>setCost(e.target.value)}/></label><div className="form-grid"><label>Municipio<input maxLength={100} value={municipality} onChange={e=>setMunicipality(e.target.value)}/></label><label>Estado<input maxLength={100} value={state} onChange={e=>setState(e.target.value)}/></label></div></>}
 </ModalForm>
}
