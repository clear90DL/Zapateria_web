import {useState} from 'react'
import {NavLink,Outlet,useLocation} from 'react-router-dom'
import {LayoutDashboard,ShoppingCart,PackageCheck,ClipboardList,Undo2,LogOut,Menu,X,ChevronLeft,ChevronRight,UserCircle2,Package,Tags,Tag,Palette,Ruler,Warehouse,Boxes,Truck,ShoppingBag,ScanBarcode,Users} from 'lucide-react'
import {Brand} from './common'
import {useAuth} from '../auth/AuthProvider'
export const links=[
  {to:'/admin/dashboard',label:'Dashboard',icon:LayoutDashboard,permission:'dashboard.ver'},
  {to:'/admin/pos',label:'Punto de venta',icon:ScanBarcode,permission:'ventas.crear'},
  {to:'/admin/ventas',label:'Ventas',icon:ShoppingCart,permission:'ventas.ver'},
  {to:'/admin/pedidos',label:'Pedidos',icon:ClipboardList,permission:'pedidos.gestionar'},
  {to:'/admin/apartados',label:'Apartados',icon:PackageCheck,permission:'apartados.gestionar'},
  {to:'/admin/devoluciones',label:'Devoluciones',icon:Undo2,permission:'devoluciones.gestionar'},
  {to:'/admin/clientes',label:'Clientes',icon:Users,permission:'clientes.ver'},
  {to:'/admin/productos',label:'Productos',icon:Package,permission:'productos.ver'},
  {to:'/admin/categorias',label:'Categorías',icon:Tags,permission:'categorias.gestionar'},
  {to:'/admin/marcas',label:'Marcas',icon:Tag,permission:'marcas.gestionar'},
  {to:'/admin/colores',label:'Colores',icon:Palette,permission:'colores.gestionar'},
  {to:'/admin/tallas',label:'Tallas',icon:Ruler,permission:'tallas.gestionar'},
  {to:'/admin/inventario',label:'Inventario',icon:Boxes,permission:'inventario.ver'},
  {to:'/admin/almacenes',label:'Almacenes',icon:Warehouse,permission:'almacenes.ver'},
  {to:'/admin/proveedores',label:'Proveedores',icon:Truck,permission:'proveedores.gestionar'},
  {to:'/admin/compras',label:'Compras',icon:ShoppingBag,permission:'compras.ver'}
]
export function AdminLayout(){
  const {user,logout}=useAuth(),location=useLocation()
  const [open,setOpen]=useState(false),[collapsed,setCollapsed]=useState(false)
  const current=links.find(x=>location.pathname===x.to||location.pathname.startsWith(x.to+'/'))
  const visible=links.filter(l=>user?.permisos.includes(l.permission))
  const commerce=visible.filter(l=>links.indexOf(l)<7),catalog=visible.filter(l=>links.indexOf(l)>=7&&links.indexOf(l)<12),operations=visible.filter(l=>links.indexOf(l)>=12)
  const renderLink=(l:typeof links[number])=><NavLink title={l.label} to={l.to} key={l.to} onClick={()=>setOpen(false)} className={({isActive})=>'nav-link '+(isActive?'active':'')}><l.icon size={20}/><span>{l.label}</span></NavLink>
  return <div className={'admin-shell '+(collapsed?'sidebar-collapsed':'')}>
    {open&&<button aria-label="Cerrar menú" className="mobile-overlay" onClick={()=>setOpen(false)}/>}
    <aside className={'sidebar '+(open?'sidebar-open':'')}>
      <div className="sidebar-top"><Brand dark/><button className="icon-btn mobile-close" onClick={()=>setOpen(false)} aria-label="Cerrar menú"><X size={21}/></button></div>
      <nav aria-label="Navegación administrativa">{!!commerce.length&&<><div className="nav-caption">MENÚ PRINCIPAL</div>{commerce.map(renderLink)}</>}{!!catalog.length&&<><div className="nav-caption catalog-nav-caption">CATÁLOGO</div>{catalog.map(renderLink)}</>}{!!operations.length&&<><div className="nav-caption catalog-nav-caption">ABASTECIMIENTO</div>{operations.map(renderLink)}</>}</nav>
      <div className="sidebar-bottom"><button className="nav-link logout" onClick={logout} title="Cerrar sesión"><LogOut size={19}/><span>Cerrar sesión</span></button><button className="nav-link collapse-toggle" onClick={()=>setCollapsed(c=>!c)} title={collapsed?'Expandir menú':'Contraer menú'}>{collapsed?<ChevronRight size={20}/>:<ChevronLeft size={20}/>}<span>Contraer menú</span></button></div>
    </aside>
    <main className="main-shell">
      <header className="topbar"><div className="topbar-left"><button className="icon-btn mobile-menu" onClick={()=>setOpen(true)} aria-label="Abrir menú"><Menu size={23}/></button><span className="breadcrumb">Administración <ChevronRight size={14}/> <strong>{current?.label||'Panel'}</strong></span></div>
        <div className="topbar-profile"><div className="avatar">{user?.nombre?.charAt(0).toUpperCase()||<UserCircle2 size={20}/>}</div><div><strong>{user?.nombre} {user?.apellido}</strong><small>{user?.rol}</small></div></div>
      </header>
      <div className="page"><Outlet/></div>
    </main>
  </div>
}
