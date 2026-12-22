import React,{lazy,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter,Navigate,Outlet,Route,Routes} from 'react-router-dom'
import {AuthProvider,useAuth} from './auth/AuthProvider'
import {Login} from './pages/Login'
import {AdminLayout,links} from './components/Layout'
import {Loading,ErrorBox} from './components/common'
import './styles.css'
const DashboardPage=lazy(()=>import('./pages/Dashboard').then(m=>({default:m.DashboardPage})))
const ProductsPage=lazy(()=>import('./pages/Products').then(m=>({default:m.ProductsPage})))
const ProductDetailPage=lazy(()=>import('./pages/Products').then(m=>({default:m.ProductDetailPage})))
const CatalogPage=lazy(()=>import('./pages/Catalogs').then(m=>({default:m.CatalogPage})))
const InventoryPage=lazy(()=>import('./pages/Inventory').then(m=>({default:m.InventoryPage})))
const MovementsPage=lazy(()=>import('./pages/Inventory').then(m=>({default:m.MovementsPage})))
const SuppliersPage=lazy(()=>import('./pages/Suppliers').then(m=>({default:m.SuppliersPage})))
const WarehousesPage=lazy(()=>import('./pages/Suppliers').then(m=>({default:m.WarehousesPage})))
const PurchasesPage=lazy(()=>import('./pages/Purchases').then(m=>({default:m.PurchasesPage})))
const NewPurchasePage=lazy(()=>import('./pages/Purchases').then(m=>({default:m.NewPurchasePage})))
const PurchaseDetailPage=lazy(()=>import('./pages/Purchases').then(m=>({default:m.PurchaseDetailPage})))
const POSPage=lazy(()=>import('./pages/POS').then(m=>({default:m.POSPage})))
const CustomersPage=lazy(()=>import('./pages/Customers').then(m=>({default:m.CustomersPage})))
const RecordsPage=lazy(()=>import('./pages/Records').then(m=>({default:m.RecordsPage})))
function Protected(){
  const {user,checking,problem,retry,logout}=useAuth()
  if(checking)return <div className="full-center"><Loading label="Verificando sesión…"/></div>
  if(problem)return <div className="full-center"><ErrorBox message={problem} onRetry={retry}/><button className="btn secondary" onClick={logout}>Cerrar sesión</button></div>
  return user?<Outlet/>:<Navigate to="/login" replace/>
}
function Landing(){
  const {user}=useAuth()
  const link=links.find(x=>user?.permisos.includes(x.permission))
  return link?<Navigate to={link.to} replace/>:<div className="panel"><h1>Sin permisos asignados</h1><p>Solicita al administrador los permisos necesarios para acceder a los módulos del panel.</p></div>
}
function Allowed({permission,children}:{permission:string;children:React.ReactNode}){
  const {user}=useAuth()
  return user?.permisos.includes(permission)?children:<div className="panel"><h1>Acceso restringido</h1><p>Tu cuenta no tiene permiso para consultar este módulo.</p></div>
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><AuthProvider><Suspense fallback={<div className="full-center"><Loading/></div>}><Routes>
    <Route path="/login" element={<Login/>}/>
    <Route element={<Protected/>}>
      <Route path="/admin" element={<AdminLayout/>}>
        <Route index element={<Landing/>}/>
        <Route path="dashboard" element={<Allowed permission="dashboard.ver"><DashboardPage/></Allowed>}/>
        <Route path="pos" element={<Allowed permission="ventas.crear"><POSPage/></Allowed>}/>
        <Route path="clientes" element={<Allowed permission="clientes.ver"><CustomersPage/></Allowed>}/>
        <Route path="ventas" element={<Allowed permission="ventas.ver"><RecordsPage key="ventas" kind="ventas"/></Allowed>}/>
        <Route path="pedidos" element={<Allowed permission="pedidos.gestionar"><RecordsPage key="pedidos" kind="pedidos"/></Allowed>}/>
        <Route path="apartados" element={<Allowed permission="apartados.gestionar"><RecordsPage key="apartados" kind="apartados"/></Allowed>}/>
        <Route path="devoluciones" element={<Allowed permission="devoluciones.gestionar"><RecordsPage key="devoluciones" kind="devoluciones"/></Allowed>}/>
        <Route path="productos" element={<Allowed permission="productos.ver"><ProductsPage/></Allowed>}/>
        <Route path="productos/:id" element={<Allowed permission="productos.ver"><ProductDetailPage/></Allowed>}/>
        {(['categorias','marcas','colores','tallas'] as const).map(kind=><Route key={kind} path={kind} element={<Allowed permission={kind+'.gestionar'}><CatalogPage key={kind} kind={kind}/></Allowed>}/>)}
        <Route path="inventario" element={<Allowed permission="inventario.ver"><InventoryPage/></Allowed>}/>
        <Route path="inventario/movimientos" element={<Allowed permission="inventario.ver"><Allowed permission="inventario.ajustar"><MovementsPage/></Allowed></Allowed>}/>
        <Route path="almacenes" element={<Allowed permission="almacenes.ver"><WarehousesPage/></Allowed>}/>
        <Route path="proveedores" element={<Allowed permission="proveedores.gestionar"><SuppliersPage/></Allowed>}/>
        <Route path="compras" element={<Allowed permission="compras.ver"><PurchasesPage/></Allowed>}/>
        <Route path="compras/nueva" element={<Allowed permission="compras.crear"><NewPurchasePage/></Allowed>}/>
        <Route path="compras/:id" element={<Allowed permission="compras.ver"><PurchaseDetailPage/></Allowed>}/>
        <Route path="*" element={<Landing/>}/>
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/admin" replace/>}/>
  </Routes></Suspense></AuthProvider></BrowserRouter></React.StrictMode>
)
