import {useState,type FormEvent} from 'react'
import {useNavigate,Navigate} from 'react-router-dom'
import {Eye,EyeOff,ArrowRight,LockKeyhole,Mail,AlertCircle,ShoppingBag} from 'lucide-react'
import {Brand,Loading} from '../components/common'
import {useAuth} from '../auth/AuthProvider'
import {errorMessage} from '../api/client'

export function Login(){
  const {login,user,checking}=useAuth(),navigate=useNavigate()
  const [correo,setCorreo]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false)
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  if(checking)return <div className="full-center"><Loading label="Verificando sesión…"/></div>
  if(user)return <Navigate to="/admin" replace/>
  const submit=async(e:FormEvent)=>{
    e.preventDefault();setError('');setBusy(true)
    try{await login(correo,password);setPassword('');navigate('/admin',{replace:true})}catch(e){setError(errorMessage(e))}finally{setBusy(false)}
  }
  return <div className="login-page">
    <section className="login-brand-panel">
      <Brand dark/>
      <div className="login-brand-content">
        <div className="login-brand-illustration" aria-hidden="true"><ShoppingBag size={88} strokeWidth={1.4}/></div>
        <h2>Gestiona tu<br/>zapatería.</h2>
        <p>Ventas, pedidos e inventario en un mismo lugar.</p>
      </div>
      <span className="login-location">Tlapa de Comonfort, Guerrero</span>
    </section>
    <section className="login-form-panel"><div className="login-form-inner">
      <div className="mobile-brand"><Brand/></div>
      <div className="login-kicker"><LockKeyhole size={19}/></div>
      <h1>Iniciar sesión</h1>
      <p className="muted login-subtitle">Accede con tu cuenta de administrador o vendedor.</p>
      <form onSubmit={submit} className="login-form">
        <label htmlFor="correo">Correo electrónico</label>
        <div className="input-icon"><Mail size={18}/><input id="correo" type="email" value={correo} onChange={e=>setCorreo(e.target.value)} placeholder="nombre@ejemplo.com" autoComplete="username" required disabled={busy}/></div>
        <label htmlFor="password">Contraseña</label>
        <div className="input-icon"><LockKeyhole size={18}/><input id="password" type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Ingresa tu contraseña" autoComplete="current-password" required disabled={busy}/><button type="button" className="icon-btn" aria-label={show?'Ocultar contraseña':'Mostrar contraseña'} onClick={()=>setShow(s=>!s)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div>
        {error&&<div className="inline-error" role="alert"><AlertCircle size={17}/>{error}</div>}
        <button type="submit" className="btn primary login-submit" disabled={busy}>{busy?'Iniciando sesión…':'Entrar al panel'} {!busy&&<ArrowRight size={19}/>}</button>
      </form>
      <div className="login-footer"><LockKeyhole size={14}/> Acceso para personal autorizado</div>
    </div></section>
  </div>
}
