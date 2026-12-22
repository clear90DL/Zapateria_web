import {useEffect,useState,type FormEvent,type ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {BarChart,Bar,CartesianGrid,ResponsiveContainer,XAxis,YAxis,Tooltip,Legend} from 'recharts'
import {Wallet,TrendingUp,Undo2,Package,CalendarDays,RefreshCw,ArrowUpRight,ShoppingCart,ClipboardList,PackageCheck,AlertTriangle,ShieldCheck,CircleDollarSign} from 'lucide-react'
import {api,errorMessage,isCancelled,unwrap,type Envelope} from '../api/client'
import type {Dashboard as Data,Sale} from '../api/types'
import {amount,dayLabel,dateText,money,originLabel,Status,Empty,Loading,ErrorBox} from '../components/common'
import {useAuth} from '../auth/AuthProvider'
type Filters={desde?:string;hasta?:string;umbral_stock?:number}
function Card({icon,title,value,detail,tone='teal'}:{icon:ReactNode;title:string;value:string;detail:string;tone?:string}){
  return <article className="metric-card"><div className="metric-top"><span className={'metric-icon '+tone}>{icon}</span><span className="metric-label">{title}</span></div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></article>
}
function SalesTable({sales}:{sales:Sale[]}){
  if(!sales.length)return <Empty>No hay ventas en este periodo.</Empty>
  return <div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Origen</th><th>Fecha</th><th>Estado</th><th className="num">Total</th><th className="num">Neto</th></tr></thead>
  <tbody>{sales.map(s=><tr key={s.id_venta}><td><strong>#{s.id_venta}</strong><small className="table-sub" title={s.numero_ticket}>{s.numero_ticket.slice(0,12)}…</small></td><td>{originLabel(s.origen)}</td><td className="nowrap">{dateText(s.fecha_venta)}<small className="table-sub">{s.fecha_venta.slice(11,16)}</small></td><td><Status value={s.estado}/>{Number(s.reembolsado)>0&&<small className="table-sub">{Number(s.neto)===0?'Reembolso total':'Reembolso parcial'}</small>}</td><td className="num">{money(s.total)}</td><td className="num strong">{money(s.neto)}</td></tr>)}</tbody></table></div>
}
export function DashboardPage(){
  const {user}=useAuth()
  const [data,setData]=useState<Data|null>(null)
  const [applied,setApplied]=useState<Filters>({})
  const [desde,setDesde]=useState(''),[hasta,setHasta]=useState(''),[threshold,setThreshold]=useState(5),[rev,setRev]=useState(0)
  const [busy,setBusy]=useState(true),[error,setError]=useState('')
  const [formError,setFormError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    setBusy(true);setError('')
    api.get<Envelope<Data>>('/dashboard/resumen',{params:applied,signal:controller.signal}).then(r=>{
      const d=unwrap(r.data);setData(d);setDesde(d.periodo.desde);setHasta(d.periodo.hasta);setThreshold(d.periodo.umbral_stock)
    }).catch(e=>{if(!isCancelled(e))setError(errorMessage(e))}).finally(()=>{if(!controller.signal.aborted)setBusy(false)})
    return()=>controller.abort()
  },[applied,rev])
  const submit=(e:FormEvent)=>{
    e.preventDefault();setFormError('')
    if(!desde||!hasta||hasta<desde){setFormError('Selecciona un intervalo de fechas válido.');return}
    if((Date.parse(hasta)-Date.parse(desde))/86400000>365){setFormError('Selecciona un periodo de hasta 366 días.');return}
    if(!Number.isInteger(threshold)||threshold<0||threshold>1000){setFormError('El umbral debe estar entre 0 y 1000.');return}
    setApplied({desde,hasta,umbral_stock:threshold})
  }
  const trend=data?.serie_diaria.map(x=>({fecha:x.fecha,Bruto:Number(x.bruto),Neto:Number(x.neto)}))??[]
  const activeOrders=data?data.pedidos.pendientes+data.pedidos.confirmados+data.pedidos.preparando+data.pedidos.enviados:0
  return <>
    <div className="page-title-row"><div><h1>Dashboard</h1><p className="muted">Resumen comercial de CHINO'S SHOES</p></div><button className="btn secondary refresh" disabled={busy} onClick={()=>setRev(x=>x+1)}><RefreshCw size={16} className={busy?'spin':''}/>Actualizar</button></div>
    <form className="filter-bar" onSubmit={submit}><div className="filter-icon"><CalendarDays size={20}/></div>
      <label>Desde<input type="date" value={desde} onChange={e=>setDesde(e.target.value)} required disabled={busy}/></label>
      <label>Hasta<input type="date" value={hasta} onChange={e=>setHasta(e.target.value)} required disabled={busy}/></label>
      <label className="threshold">Alerta de stock<input type="number" min={0} max={1000} step={1} value={threshold} onChange={e=>setThreshold(Number(e.target.value))} required disabled={busy}/></label>
      <button className="btn primary" disabled={busy}>Aplicar filtros</button>
      {data&&<span className="period-tag">{dateText(data.periodo.desde)} — {dateText(data.periodo.hasta)}</span>}
    </form>
    {formError&&<div className="inline-error" role="alert">{formError}</div>}
    {error&&<ErrorBox message={error} onRetry={()=>setRev(x=>x+1)}/>}
    {busy&&!data&&<Loading label="Consultando indicadores…"/>}
    {data&&<div className={busy?'dashboard-content loading-content':'dashboard-content'} aria-busy={busy}>
      <div className="metric-grid">
        <Card icon={<Wallet size={21}/>} title="Ventas netas" value={money(data.ventas.neto)} detail="Bruto menos devoluciones aprobadas"/>
        <Card icon={<TrendingUp size={21}/>} title="Ventas brutas" value={money(data.ventas.bruto)} detail={amount(data.ventas.tickets_completados)+' tickets completados'} tone="blue"/>
        <Card icon={<Undo2 size={21}/>} title="Devoluciones posventa" value={money(data.ventas.reembolsado)} detail={amount(data.unidades.devueltas)+' unidades devueltas'} tone="orange"/>
        <Card icon={<Package size={21}/>} title="Stock disponible" value={amount(data.inventario.stock_disponible)} detail={amount(data.inventario.stock_reservado)+' reservadas · inventario actual'} tone="purple"/>
      </div>
      {(!data.integridad.pagos_coinciden||!data.integridad.inventario_coincide)&&<div className="inline-error" role="alert"><AlertTriangle size={20}/>Existe una diferencia de conciliación. Revisa la base de datos antes de usar estas cifras.</div>}
      <div className="dash-grid main-grid">
        <section className="panel chart-panel"><div className="panel-head"><div><h2>Comportamiento de ventas</h2><p>Por fecha de venta · MXN</p></div><span className="panel-icon"><TrendingUp size={19}/></span></div>
          <div className="chart" aria-label="Gráfica de ventas brutas y netas por día">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={trend} margin={{top:8,right:12,left:1,bottom:3}} barGap={4}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e6eced"/>
                <XAxis dataKey="fecha" tickFormatter={dayLabel} tick={{fontSize:11,fill:'#65757c'}} axisLine={false} tickLine={false} minTickGap={24}/>
                <YAxis tick={{fontSize:11,fill:'#65757c'}} axisLine={false} tickLine={false} width={62} tickFormatter={v=>'$'+Number(v).toLocaleString('es-MX',{notation:'compact'})}/>
                <Tooltip labelFormatter={v=>dateText(String(v))} formatter={(v)=>money(Number(v))} contentStyle={{border:'1px solid #e2e8ec',borderRadius:12,boxShadow:'0 6px 25px #14232b14',fontSize:12}} cursor={{fill:'#e9f3f0'}}/>
                <Legend verticalAlign="top" align="right" iconType="circle" iconSize={9} wrapperStyle={{fontSize:12,paddingBottom:10}}/>
                <Bar dataKey="Bruto" name="Bruto" fill="#b8dcd1" radius={[5,5,0,0]} maxBarSize={32} isAnimationActive={false}/>
                <Bar dataKey="Neto" name="Neto" fill="#14795f" radius={[5,5,0,0]} maxBarSize={32} isAnimationActive={false}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-foot"><span>Las devoluciones se descuentan de la venta original.</span><strong>{amount(data.unidades.netas)} unidades netas</strong></div>
        </section>
        <section className="panel origin-panel"><div className="panel-head"><div><h2>Ventas por origen</h2><p>Importe neto del periodo</p></div><CircleDollarSign size={21} className="muted"/></div>
          <div className="origin-total"><span>Total neto</span><strong>{money(data.ventas.neto)}</strong></div>
          {data.origenes.map((o,i)=>{
            const divisor=Number(data.ventas.neto),width=divisor>0?Math.max(0,Math.min(100,Number(o.neto)/divisor*100)):0
            return <div className="origin-item" key={o.origen}><div className="origin-row"><span><span className={'origin-dot color-'+i}/>{originLabel(o.origen)}</span><strong>{money(o.neto)}</strong></div><div className="progress-track"><div className={'progress-fill color-'+i} style={{width:width+'%'}}/></div><small>{o.ventas} tickets · {money(o.bruto)} bruto</small></div>
          })}
        </section>
      </div>
      <section className="operation-row">
        <div className="operation-card"><span className="operation-icon"><ClipboardList size={21}/></span><div><strong>{activeOrders}</strong><p>Pedidos en proceso</p></div>{user?.permisos.includes('pedidos.gestionar')&&<Link aria-label="Ver pedidos" to="/admin/pedidos"><ArrowUpRight size={17}/></Link>}</div>
        <div className="operation-card"><span className="operation-icon"><PackageCheck size={21}/></span><div><strong>{data.apartados.activos+data.apartados.liquidados}</strong><p>Apartados abiertos</p></div>{user?.permisos.includes('apartados.gestionar')&&<Link aria-label="Ver apartados" to="/admin/apartados"><ArrowUpRight size={17}/></Link>}</div>
        <div className="operation-card"><span className="operation-icon"><Undo2 size={20}/></span><div><strong>{data.devoluciones_pendientes.solicitudes}</strong><p>Devoluciones pendientes</p></div>{user?.permisos.includes('devoluciones.gestionar')&&<Link aria-label="Ver devoluciones" to="/admin/devoluciones"><ArrowUpRight size={17}/></Link>}</div>
      </section>
      <div className="dash-grid lower-grid">
        <section className="panel table-panel"><div className="panel-head"><div><h2>Ventas recientes</h2><p>Últimos tickets del periodo</p></div>{user?.permisos.includes('ventas.ver')&&<Link className="text-link" to="/admin/ventas">Ver ventas <ArrowUpRight size={15}/></Link>}</div><SalesTable sales={data.ventas_recientes}/></section>
        <section className="panel stock-panel"><div className="panel-head"><div><h2>Alertas de stock</h2><p>Disponibilidad de {data.periodo.umbral_stock} o menos</p></div><AlertTriangle size={20} className="warning-icon"/></div>
          <div className="stock-count"><strong>{data.inventario.agotados_activos+data.inventario.bajo_stock_activos}</strong><span>registros con disponibilidad crítica</span></div>
          {data.alertas_stock.length?<div className="stock-list">{data.alertas_stock.map(i=><div className="stock-row" key={i.id_inventario}><div className="product-icon"><Package size={20}/></div><div><strong>{i.producto}</strong><small>{i.sku} · {i.talla} {i.sistema}</small><small>{i.almacen}</small></div><span className={'stock-badge '+(i.stock_disponible===0?'out':'low')}>{i.stock_disponible} uds.</span></div>)}</div>:<Empty>No hay alertas para este umbral.</Empty>}
          <div className="stock-foot"><span>Stock físico</span><strong>{amount(data.inventario.stock_actual)}</strong></div><div className="stock-foot"><span>Stock reservado</span><strong>{amount(data.inventario.stock_reservado)}</strong></div>
        </section>
      </div>
      <div className="dash-grid equal-grid">
        <section className="panel"><div className="panel-head"><div><h2>Productos más vendidos</h2><p>Unidades netas del periodo</p></div><ShoppingCart size={20} className="muted"/></div>{data.top_productos.length?data.top_productos.slice(0,5).map((p,i)=><div className="rank-row" key={p.id_producto}><span className="rank">{i+1}</span><div><strong>{p.producto}</strong><small>{p.unidades_vendidas} vendidas · {p.unidades_devueltas} devueltas</small></div><b>{amount(p.unidades_netas)}</b></div>):<Empty>Sin productos con unidades netas positivas.</Empty>}</section>
        <section className="panel"><div className="panel-head"><div><h2>Métodos de pago</h2><p>Ventas netas por método</p></div><Wallet size={20} className="muted"/></div>{data.metodos_pago.length?data.metodos_pago.map(p=><div className="rank-row" key={p.id_metodo_pago}><span className="operation-icon"><CircleDollarSign size={19}/></span><div><strong>{p.metodo}</strong><small>{p.pagos} pagos · {money(p.reembolsado)} devuelto</small></div><b>{money(p.neto)}</b></div>):<Empty>No hay pagos en el periodo.</Empty>}</section>
      </div>
      <div className="dashboard-footer"><span><ShieldCheck size={17}/> {data.integridad.pagos_coinciden&&data.integridad.inventario_coincide?'Conciliación de pagos e inventario correcta':'Conciliación pendiente de revisión'}</span><span>Actualizado: {dateText(data.generado_en)} {data.generado_en.slice(11,16)}</span></div>
    </div>}
  </>
}
