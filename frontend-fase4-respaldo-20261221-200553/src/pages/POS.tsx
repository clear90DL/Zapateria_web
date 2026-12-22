import {useEffect,useRef,useState,type FormEvent} from 'react'
import {Link} from 'react-router-dom'
import axios from 'axios'
import {ScanBarcode,ShoppingCart,Plus,Minus,Trash2,UserRound,UserPlus,Wallet,ReceiptText,CheckCircle2,RefreshCw,ArrowRight,Download,Search,AlertTriangle,Package,RotateCcw} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {formError,useResource,moneyPattern} from '../api/catalog'
import {cents,count,dateTime,fromCents,integer,MAX_CENTS,getData,warehouses,type Stock} from '../api/operations'
import {cashMethod,customerName,downloadTicket,findRecordedSale,operationTicket,saleProduct,saleStock,sellable,type Customer,type PaymentMethod,type PaymentInput,type SaleDetail,type SalePayload,type SaleStock} from '../api/sales'
import {useAuth} from '../auth/AuthProvider'
import {money,Status,ErrorBox,Empty,Loading} from '../components/common'
import {PageTitle,Photo,Pager,DataState,ModalForm,ConfirmAction,Notice} from '../components/CatalogUI'
import {WarehouseSelect,Hint} from '../components/OperationsUI'
import {CustomerEditor,CustomerPicker} from './Customers'

type Line={stock:SaleStock;quantity:string}
type PaymentDraft={key:number;method:string;amount:string;received:string;reference:string;confirmed:boolean}
function showCents(n:bigint){return money(fromCents(n))}
function uuid(){
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128
  const hex=Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('')
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20)
}
function storageKey(id:number){return 'chinos.pos.pending.'+id}
function readPending(id:number):SalePayload|null{
  try{const v=sessionStorage.getItem(storageKey(id));if(!v)return null;const p=JSON.parse(v);if(typeof p.id_operacion==='string'&&Array.isArray(p.detalles)&&Array.isArray(p.pagos))return p}catch{}
  return null
}
function PaymentDialog({total,methods,onClose,onSubmit}:{total:bigint;methods:PaymentMethod[];onClose:()=>void;onSubmit:(p:PaymentInput[])=>Promise<void>}){
  const first=methods.find(cashMethod)||methods[0],sequence=useRef(1)
  const [rows,setRows]=useState<PaymentDraft[]>([{key:0,method:String(first?.id_metodo_pago||''),amount:fromCents(total),received:'',reference:'',confirmed:false}])
  const methodsById=new Map(methods.map(m=>[String(m.id_metodo_pago),m]))
  const sum=rows.reduce((n,r)=>n+(cents(r.amount)||0n),0n),left=total-sum
  const received=rows.reduce((n,r)=>n+(cashMethod(methodsById.get(r.method))?cents(r.received)||0n:0n),0n)
  const cash=rows.reduce((n,r)=>n+(cashMethod(methodsById.get(r.method))?cents(r.amount)||0n:0n),0n)
  const valid=rows.length>0&&rows.length<=10&&sum===total&&received<=MAX_CENTS&&rows.every(r=>{
    const m=methodsById.get(r.method),amount=cents(r.amount),tender=cents(r.received)
    return m&&amount!==null&&amount>0n&&(cashMethod(m)?tender!==null&&tender>=amount:r.confirmed&&!!r.reference.trim()&&r.reference.trim().length<=150)
  })
  function update(key:number,patch:Partial<PaymentDraft>){setRows(a=>a.map(r=>r.key===key?{...r,...patch}:r))}
  function add(){const amount=left>0n?fromCents(left):'';setRows(a=>[...a,{key:sequence.current++,method:String(first?.id_metodo_pago||''),amount,received:'',reference:'',confirmed:false}])}
  return <ModalForm title="Cobrar venta" subtitle="Registra los pagos recibidos. El sistema no ejecuta cargos bancarios." wide onClose={onClose} disabled={!valid} submitLabel="Confirmar y registrar venta" onSave={async()=>{
    if(!valid)throw new Error('Completa y verifica todos los pagos.')
    await onSubmit(rows.map(r=>({id_metodo_pago:Number(r.method),monto:fromCents(cents(r.amount)!),...(cashMethod(methodsById.get(r.method))?{efectivo_recibido:fromCents(cents(r.received)!)}:{referencia:r.reference.trim(),confirmado_externamente:true})})))
  }}>
    <div className="pos-payment-total"><span>Total a cobrar</span><strong>{showCents(total)}</strong></div>
    <div className="pos-payment-list">{rows.map((r,i)=>{
      const cashRow=cashMethod(methodsById.get(r.method)),a=cents(r.amount),b=cents(r.received)
      return <section className="pos-payment-row" key={r.key}><div className="pos-payment-head"><strong>Pago {i+1}</strong>{rows.length>1&&<button type="button" aria-label={'Quitar pago '+(i+1)} className="icon-btn danger-icon" onClick={()=>setRows(p=>p.filter(x=>x.key!==r.key))}><Trash2 size={16}/></button>}</div>
       <div className="form-grid"><label>Método de pago<select aria-label={'Método de pago '+(i+1)} value={r.method} onChange={e=>update(r.key,{method:e.target.value,reference:'',confirmed:false,received:''})}>{methods.map(m=><option key={m.id_metodo_pago} value={m.id_metodo_pago}>{m.nombre}</option>)}</select></label><label>Importe del pago (MXN)<input aria-label={'Importe del pago '+(i+1)} required inputMode="decimal" pattern={moneyPattern} value={r.amount} onChange={e=>update(r.key,{amount:e.target.value,confirmed:false})}/></label></div>
       {cashRow?<><div className="pos-tender"><label>Efectivo recibido (MXN)<input aria-label={'Efectivo recibido '+(i+1)} required inputMode="decimal" pattern={moneyPattern} value={r.received} onChange={e=>update(r.key,{received:e.target.value})}/></label><button type="button" className="btn secondary" disabled={a===null||a<=0n} onClick={()=>update(r.key,{received:fromCents(a!)})}>Importe exacto</button></div><small className={b!==null&&a!==null&&b<a?'pos-invalid':'muted'}>{a!==null&&b!==null?(b>=a?'Cambio: '+showCents(b-a):'Efectivo insuficiente'):'Captura el efectivo entregado.'}</small></>:<><label>Referencia de pago<input aria-label={'Referencia de pago '+(i+1)} value={r.reference} required maxLength={150} onChange={e=>update(r.key,{reference:e.target.value,confirmed:false})}/></label><label className="check-line"><input type="checkbox" checked={r.confirmed} onChange={e=>update(r.key,{confirmed:e.target.checked})}/>Verifiqué que el pago fue recibido y confirmado externamente.</label></>}
      </section>
    })}</div>
    {rows.length<10&&<button type="button" className="btn secondary" onClick={add}><Plus size={17}/>Agregar otro pago</button>}
    <div className="pos-payment-summary"><div className="total-row"><span>Pagos capturados</span><strong>{showCents(sum)}</strong></div><div className={'total-row '+(left!==0n?'pos-invalid':'')}><span>{left<0n?'Exceso en pagos':'Pendiente por cubrir'}</span><strong>{showCents(left<0n?-left:left)}</strong></div><div className="total-row"><span>Cambio en efectivo</span><strong>{showCents(received>cash?received-cash:0n)}</strong></div></div>
    <small className="muted">Al confirmar, el servidor comprobará precios, pagos y existencias; solo entonces descontará el inventario.</small>
  </ModalForm>
}
function Receipt({sale,onNew,canRead}:{sale:SaleDetail;onNew:()=>void;canRead:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 async function pdf(){setBusy(true);setError('');try{await downloadTicket(sale.id_venta)}catch(e){setError(formError(e))}finally{setBusy(false)}}
 return <div className="pos-receipt"><section className="panel receipt-card"><span className="receipt-icon"><CheckCircle2 size={36}/></span><h1>{sale.estado==='completada'?'¡Venta registrada!':'Operación localizada'}</h1><p className="muted">Ticket #{sale.id_venta} · {dateTime(sale.fecha_venta)}</p><Status value={sale.estado}/><div className="receipt-total"><small>Total de la venta</small><strong>{money(sale.total)}</strong></div><div className="receipt-details"><div><small>Cliente</small><strong>{sale.cliente}</strong></div><div><small>Almacén</small><strong>{sale.almacen}</strong></div>{sale.efectivo_recibido!==undefined&&<div><small>Efectivo recibido</small><strong>{money(sale.efectivo_recibido)}</strong></div>}{sale.cambio!==undefined&&<div className="receipt-change"><small>Cambio</small><strong>{money(sale.cambio)}</strong></div>}</div><small className="folio-full muted">{sale.numero_ticket}</small>{error&&<p role="alert" className="inline-error">{error}</p>}<div className="receipt-buttons">{canRead&&sale.estado!=='pendiente'&&<button className="btn secondary" disabled={busy} onClick={pdf}><Download size={18}/> {busy?'Descargando…':'Descargar ticket PDF'}</button>}<button className="btn primary" onClick={onNew}><Plus size={18}/>Nueva venta</button></div>{canRead&&<Link to="/admin/ventas" className="back-link">Consultar historial de ventas <ArrowRight size={15}/></Link>}</section></div>
}
export function POSPage(){
 const {user}=useAuth()
 const uid=user!.id_usuario,permissions=user!.permisos,canRead=permissions.includes('ventas.ver'),canCustomer=permissions.includes('clientes.ver'),canNewCustomer=permissions.includes('clientes.crear'),isAdmin=user!.rol==='Administrador'
 const missing=[!permissions.includes('almacenes.ver')?'almacenes.ver':'',!permissions.includes('inventario.ver')?'inventario.ver':'',!(permissions.includes('productos.ver')||permissions.includes('catalogo.ver'))?'productos.ver o catalogo.ver':''].filter(Boolean)
 const allowed=missing.length===0
 const [warehouse,setWarehouse]=useState(''),[customer,setCustomer]=useState<Customer|null>(null),[customerModal,setCustomerModal]=useState<'select'|'new'|null>(null),[lines,setLines]=useState<Line[]>([]),[discount,setDiscount]=useState('0.00'),[note,setNote]=useState(''),[draft,setDraft]=useState(''),[search,setSearch]=useState(''),[page,setPage]=useState(1)
 const [checkout,setCheckout]=useState(false),[pending,setPending]=useState<SalePayload|null>(()=>readPending(uid)),[receipt,setReceipt]=useState<SaleDetail|null>(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[refreshing,setRefreshing]=useState(false),[needsRefresh,setNeedsRefresh]=useState(false),[clearConfirm,setClearConfirm]=useState(false)
 const lock=useRef(false),searchRef=useRef<HTMLInputElement>(null)
 const options=useResource(signal=>allowed?warehouses(signal):Promise.resolve([]),[allowed])
 const methods=useResource(signal=>getData<PaymentMethod[]>('/ventas/metodos-pago',signal),[])
 const activeMethods=(methods.data||[]).filter(x=>Number(x.estado)===1)
 useEffect(()=>{if(!warehouse&&options.data?.length===1)setWarehouse(String(options.data[0].id_almacen))},[options.data,warehouse])
 const products=useResource(signal=>allowed&&warehouse?saleStock(warehouse,search,page,signal):Promise.resolve({rows:[] as SaleStock[],pagination:{pagina:1,limite:8,total:0,total_paginas:0}}),[allowed,warehouse,search,page])
 useEffect(()=>{if(warehouse&&!pending&&!receipt)searchRef.current?.focus()},[warehouse,pending,receipt])
 useEffect(()=>{if(!busy)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[busy])
 const subtotal=lines.reduce((sum,l)=>sum+(integer(l.quantity,1,1000000)?(cents(String(l.stock.precio_venta))||0n)*BigInt(l.quantity):0n),0n)
 const d=isAdmin?cents(discount):0n,total=d===null?null:subtotal-d
 const validLines=lines.length>0&&lines.length<=100&&lines.every(l=>sellable(l.stock)&&String(l.stock.id_almacen)===warehouse&&integer(l.quantity,1,Math.min(1000000,Number(l.stock.stock_disponible))))
 const valid=allowed&&!!warehouse&&!!options.data?.some(w=>String(w.id_almacen)===warehouse&&Number(w.estado)===1)&&validLines&&d!==null&&total!==null&&total>0n&&subtotal<=MAX_CENTS&&activeMethods.length>0&&!refreshing&&!needsRefresh
 const units=lines.reduce((s,l)=>s+(integer(l.quantity,1,1000000)?Number(l.quantity):0),0)
 function searchNow(e:FormEvent){e.preventDefault();setSearch(draft.trim());setPage(1);products.reload()}
 function add(stock:SaleStock){
   if(!sellable(stock)||String(stock.id_almacen)!==warehouse||lines.length>=100&&!lines.some(l=>l.stock.id_variante===stock.id_variante))return
   setError('');setNotice('')
   setLines(prev=>{const existing=prev.find(l=>l.stock.id_variante===stock.id_variante);if(!existing)return [...prev,{stock,quantity:'1'}];const qty=Number(existing.quantity)+1;return integer(String(qty),1,Math.min(1000000,Number(stock.stock_disponible)))?prev.map(l=>l===existing?{stock,quantity:String(qty)}:l):prev})
 }
 function change(id:number,qty:string){setLines(prev=>prev.map(l=>l.stock.id_variante===id?{...l,quantity:qty}:l))}
 function reset(){setLines([]);setDiscount('0.00');setNote('');setCustomer(null);setError('');setNotice('');setCheckout(false);setNeedsRefresh(false)}
 async function refreshCart(){
   setRefreshing(true);setError('');try{
     const updated=await Promise.all(lines.map(async l=>{
       const [stock,product]=await Promise.all([getData<Stock>('/inventario/'+l.stock.id_inventario),saleProduct(l.stock.id_producto)])
       return {...l,stock:{...stock,estado_producto:product.estado,imagen_principal:product.imagen_principal}}
     }))
     setLines(updated);setNeedsRefresh(false);setNotice('Se actualizaron las existencias y los precios. Revisa las cantidades antes de cobrar.');products.reload();options.reload();methods.reload()
   }catch(e){setError(formError(e))}finally{setRefreshing(false)}
 }
 function clearPending(){sessionStorage.removeItem(storageKey(uid));setPending(null)}
 function finish(s:SaleDetail){clearPending();setReceipt(s);setError('');setNotice('');setCheckout(false)}
 async function lookup(p:SalePayload){
   if(!canRead)return false
   const sale=await findRecordedSale(p)
   if(sale){finish(sale);return true}
   return false
 }
 async function queryPending(){
   if(!pending||lock.current)return;lock.current=true;setBusy(true);setError('')
   try{if(!await lookup(pending))setError('El ticket aún no aparece. Conserva la operación y reintenta con el mismo identificador; no cobres nuevamente.')}
   catch(e){setError(formError(e))}finally{lock.current=false;setBusy(false)}
 }
 async function send(p:SalePayload,first:boolean){
   if(lock.current)return
   lock.current=true;setBusy(true);setError('');setNotice('')
   try{
     // Persist the exact request before making a network call. Never generate a new UUID on retry.
     sessionStorage.setItem(storageKey(uid),JSON.stringify(p));setPending(p);setCheckout(false)
   }catch{setError('No se pudo conservar el identificador de la venta. No se envió la operación. Habilita el almacenamiento de sesión.');setCheckout(false);lock.current=false;setBusy(false);return}
   try{
     const r=await api.post<Envelope<SaleDetail>>('/ventas',p,{timeout:60000})
     const s=unwrap(r.data)
     if(s.numero_ticket!==operationTicket(p)||!s.id_venta)throw new Error('Respuesta de venta no verificable.')
     finish(s)
   }catch(e){
     const msg=formError(e),status=axios.isAxiosError(e)?e.response?.status:undefined
     const definite=first&&axios.isAxiosError(e)&&e.response?.data?.success===false&&[400,403,404,409,422].includes(status||0)&&!/operaci[oó]n ya registrada|conflicto|consulta (el )?ticket|reintenta/i.test(msg)
     if(definite){clearPending();setNeedsRefresh(true);setError(msg+' — Actualiza existencias y precios antes de volver a cobrar.');products.reload()}
     else{
       try{if(await lookup(p))return}catch{}
       setError(msg+' — No se ha podido confirmar el resultado. Conserva el mismo folio y verifica la operación antes de cobrar otra vez.')
     }
   }finally{lock.current=false;setBusy(false)}
 }
 function submitPayment(pagos:PaymentInput[]){
   if(!valid||total===null)throw new Error('La venta contiene datos inválidos. Actualiza existencias y precios.')
   return send({id_operacion:uuid(),id_cliente:customer?.id_cliente??null,id_almacen:Number(warehouse),descuento:fromCents(d!),observaciones:note.trim(),detalles:lines.map(l=>({id_variante:l.stock.id_variante,cantidad:Number(l.quantity)})),pagos},true)
 }
 if(receipt)return <Receipt sale={receipt} canRead={canRead} onNew={()=>{setReceipt(null);reset();products.reload();options.reload();methods.reload()}}/>
 if(pending)return <><PageTitle title="Verificación de venta" description="Protección contra registros duplicados."/><section className="panel pending-sale"><div className="pending-sale-icon"><AlertTriangle size={27}/></div><h2>{busy?'Verificando la operación…':'Resultado de venta pendiente de verificar'}</h2><p>El resultado no está confirmado. No vuelvas a cobrar al cliente ni crees otra venta con los mismos productos.</p><div className="pending-ticket"><small>Folio de la operación</small><strong>{operationTicket(pending)}</strong><span>{pending.detalles.reduce((s,l)=>s+l.cantidad,0)} unidades · {showCents(pending.pagos.reduce((s,p)=>s+(cents(p.monto)||0n),0n))}</span></div>{error&&<div role="alert" className="inline-error">{error}</div>}<div className="action-group">{canRead&&<button className="btn secondary" disabled={busy} onClick={queryPending}><Search size={17}/>Consultar ticket</button>}<button className="btn primary" disabled={busy} onClick={()=>send(pending,false)}><RotateCcw size={17}/>{busy?'Procesando…':'Reintentar misma operación'}</button></div><p className="muted">Si el backend sigue rechazando la operación, revisa el folio con el administrador. No cierres la pestaña hasta resolverla.</p></section></>
 return <>
 <PageTitle title="Punto de venta" description="Registro de ventas en mostrador."><button className="btn secondary" disabled={refreshing||busy} onClick={refreshCart}><RefreshCw size={16} className={refreshing?'spin':''}/>Actualizar existencias</button>{canRead&&<Link className="btn secondary" to="/admin/ventas"><ReceiptText size={17}/>Historial de ventas</Link>}</PageTitle>
 {!allowed&&<Hint>La cuenta necesita los siguientes permisos para consultar mercancía y almacenes: {missing.join(', ')}. El backend conserva la autorización definitiva.</Hint>}
 {options.error&&<ErrorBox message={options.error} onRetry={options.reload}/>}
 {methods.error&&<ErrorBox message={methods.error} onRetry={methods.reload}/>}
 {methods.data&&activeMethods.length===0&&<Hint>No hay métodos de pago habilitados en el backend.</Hint>}
 {error&&<div role="alert" className="inline-error pos-error">{error}</div>}<Notice message={notice}/>
 <section className="panel pos-context form-fields"><div className="pos-context-cell"><WarehouseSelect items={options.data||[]} value={warehouse} required disabled={!allowed||options.busy||refreshing||!!lines.length} onChange={v=>{setWarehouse(v);setPage(1);setDraft('');setSearch('');setNotice('')}}/>{!!lines.length&&<small className="muted">Vacía el carrito para cambiar de almacén.</small>}</div><div className="pos-context-cell"><span className="field-heading">Cliente</span><div className="pos-customer"><UserRound size={19}/><div><strong>{customer?customerName(customer):'Público general'}</strong><small className="muted">{customer?customer.telefono||'Cliente registrado':'Venta sin cliente registrado'}</small></div>{canCustomer&&<button type="button" className="btn secondary small" disabled={refreshing} onClick={()=>setCustomerModal('select')}>Elegir</button>}{customer&&!canCustomer&&<button type="button" className="btn secondary small" disabled={refreshing} onClick={()=>setCustomer(null)}>Quitar</button>}{canNewCustomer&&<button type="button" className="icon-btn" aria-label="Nuevo cliente" title="Nuevo cliente" disabled={refreshing} onClick={()=>setCustomerModal('new')}><UserPlus size={19}/></button>}</div></div></section>
 <div className="pos-workspace">
  <section className="panel pos-catalog"><div className="section-heading"><div><h2>Buscar mercancía</h2><p className="muted">Por nombre, SKU o código de barras del almacén seleccionado.</p></div><span className="ops-icon"><ScanBarcode size={22}/></span></div><form className="pos-search" onSubmit={searchNow}><div className="input-icon"><Search size={20}/><input ref={searchRef} aria-label="Buscar mercancía" placeholder="Nombre, SKU o código de barras" value={draft} maxLength={150} disabled={!warehouse||!allowed||refreshing} onChange={e=>setDraft(e.target.value)}/></div><button className="btn primary" disabled={!warehouse||!allowed||refreshing}>Buscar</button></form>
  {!warehouse?<Empty>Selecciona un almacén para consultar las existencias.</Empty>:<><DataState {...products} retry={products.reload} empty={!products.data?.rows.length}><div className="pos-stock-list">{products.data?.rows.map(s=>{
    const selected=lines.find(l=>l.stock.id_variante===s.id_variante),remaining=Number(s.stock_disponible)-(selected?Number(selected.quantity):0),ok=sellable(s),blocked=refreshing||!ok||remaining<=0||lines.length>=100&&!selected
    return <article key={s.id_inventario} className="pos-product"><Photo path={s.imagen_principal} alt={s.producto}/><div className="pos-product-info"><strong>{s.producto}</strong><small>{s.sku}</small><div className="pos-variant"><span>{s.sistema} {s.talla}</span><span><i className="color-swatch" style={{background:s.codigo_hex||'#fff'}}/>{s.color}</span></div><small className={ok?'pos-stock-ok':'pos-invalid'}>{ok?count(s.stock_disponible)+' disponibles':Number(s.stock_disponible)<=0?'Agotado':'No disponible para venta'}{selected?' · '+selected.quantity+' en carrito':''}</small></div><div className="pos-product-price"><strong>{money(s.precio_venta)}</strong><button className="btn primary small" disabled={blocked} onClick={()=>add(s)} aria-label={'Agregar '+s.sku}><Plus size={16}/>Agregar</button></div></article>
  })}</div></DataState><Pager page={page} pagination={products.data?.pagination} busy={products.busy||refreshing} onPage={setPage}/></>}
  </section>
  <section className="panel pos-cart"><div className="section-heading"><div><h2><ShoppingCart size={19}/>Carrito de venta</h2><p className="muted">{lines.length} variantes · {count(units)} unidades</p></div>{!!lines.length&&<button className="btn secondary small" disabled={refreshing} onClick={()=>setClearConfirm(true)}><Trash2 size={15}/>Vaciar</button>}</div>
  {needsRefresh&&<div className="ops-hint" style={{margin:'10px'}}><AlertTriangle size={17}/><span>Actualiza existencias y precios antes de confirmar otro intento.</span></div>}
  {lines.length===0?<div className="pos-cart-empty"><ShoppingCart size={35}/><strong>Carrito vacío</strong><span>Agrega mercancía para comenzar.</span></div>:<div className="pos-cart-lines">{lines.map(l=>{
    const s=l.stock,id=s.id_variante,max=Math.min(1000000,Number(s.stock_disponible)),ok=sellable(s)&&integer(l.quantity,1,max),price=cents(String(s.precio_venta))
    return <div className="pos-line" key={id}><div className="pos-line-main"><div><strong>{s.producto}</strong><small className="table-sub">{s.sku} · {s.sistema} {s.talla} · {s.color}</small></div><button className="icon-btn danger-icon" aria-label={'Quitar '+s.sku} disabled={refreshing} onClick={()=>setLines(prev=>prev.filter(x=>x.stock.id_variante!==id))}><Trash2 size={17}/></button></div><div className="pos-line-bottom"><div className="quantity-stepper"><button type="button" aria-label={'Disminuir '+s.sku} disabled={refreshing||Number(l.quantity)<=1} onClick={()=>change(id,String(Number(l.quantity)-1))}><Minus size={15}/></button><input aria-label={'Cantidad '+s.sku} type="number" min={1} step={1} max={max} disabled={refreshing} value={l.quantity} onChange={e=>change(id,e.target.value)}/><button type="button" aria-label={'Aumentar '+s.sku} disabled={refreshing||!ok||Number(l.quantity)>=max} onClick={()=>change(id,String(Number(l.quantity)+1))}><Plus size={15}/></button></div><span className="muted pos-unit-price">{money(s.precio_venta)} c/u</span><strong>{ok&&price!==null?showCents(price*BigInt(l.quantity)):'—'}</strong></div>{!ok&&<small className="pos-invalid">Cantidad o variante no disponible. Existencias actuales: {count(s.stock_disponible)}.</small>}</div>
  })}</div>}
  <div className="pos-cart-totals form-fields"><div className="total-row"><span>Subtotal</span><strong>{showCents(subtotal)}</strong></div>{isAdmin&&<label>Descuento (MXN)<input aria-label="Descuento de venta" value={discount} inputMode="decimal" pattern={moneyPattern} disabled={refreshing} onChange={e=>setDiscount(e.target.value)}/>{d===null||d>subtotal&&lines.length>0?<small className="pos-invalid">Descuento inválido.</small>:null}</label>}<label>Observaciones (opcional)<textarea rows={2} value={note} maxLength={1000} disabled={refreshing} onChange={e=>setNote(e.target.value)}/></label><div className="total-row grand-total"><span>Total</span><strong>{total!==null&&total>=0n?showCents(total):'—'}</strong></div>{lines.length>0&&(subtotal>MAX_CENTS||total!==null&&total<=0n)&&<small className="pos-invalid">El total debe ser positivo y estar dentro del rango admitido.</small>}<button className="btn primary pos-pay-button" disabled={!valid||busy} onClick={()=>setCheckout(true)}><Wallet size={19}/>Cobrar venta<ArrowRight size={18}/></button><small className="muted">El inventario se descontará únicamente al confirmar la venta en el servidor.</small></div>
  </section>
 </div>
 {customerModal==='select'&&<CustomerPicker selected={customer} onClose={()=>setCustomerModal(null)} onPick={c=>{setCustomer(c);setCustomerModal(null)}}/>}
 {customerModal==='new'&&<CustomerEditor onClose={()=>setCustomerModal(null)} onSaved={(c,msg)=>{setCustomer(c);setNotice(msg);setCustomerModal(null)}}/>}
 {checkout&&valid&&total!==null&&<PaymentDialog total={total} methods={activeMethods} onClose={()=>setCheckout(false)} onSubmit={submitPayment}/>}
 {clearConfirm&&<ConfirmAction title="Vaciar carrito" text="Se quitarán todos los productos de esta venta sin modificar el inventario." actionLabel="Vaciar carrito" onClose={()=>setClearConfirm(false)} onSave={async()=>{setLines([]);setDiscount('0.00');setClearConfirm(false)}}/>}
 </>
}
