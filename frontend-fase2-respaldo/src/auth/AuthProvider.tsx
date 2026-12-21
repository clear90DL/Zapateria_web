import {createContext,useContext,useEffect,useState,useCallback,type ReactNode} from 'react'
import {api,errorMessage,SESSION_EVENT,TOKEN_KEY,unwrap,type Envelope} from '../api/client'
import type {User} from '../api/types'
type AuthValue={user:User|null;checking:boolean;problem:string|null;login:(correo:string,password:string)=>Promise<User>;logout:()=>void;retry:()=>void}
const AuthContext=createContext<AuthValue|null>(null)
const isStaff=(u:User)=>['Administrador','Vendedor'].includes(u.rol)&&u.estado==='activo'&&Array.isArray(u.permisos)
export function AuthProvider({children}:{children:ReactNode}){
  const [user,setUser]=useState<User|null>(null)
  const [checking,setChecking]=useState(()=>Boolean(sessionStorage.getItem(TOKEN_KEY)))
  const [problem,setProblem]=useState<string|null>(null)
  const [attempt,setAttempt]=useState(0)
  const logout=useCallback(()=>{
    sessionStorage.removeItem(TOKEN_KEY);setUser(null);setChecking(false);setProblem(null)
  },[])
  useEffect(()=>{
    const expired=()=>{logout()}
    window.addEventListener(SESSION_EVENT,expired)
    return()=>window.removeEventListener(SESSION_EVENT,expired)
  },[logout])
  useEffect(()=>{
    if(!sessionStorage.getItem(TOKEN_KEY)){setChecking(false);return}
    const controller=new AbortController()
    setChecking(true);setProblem(null)
    api.get<Envelope<User>>('/auth/me',{signal:controller.signal}).then(r=>{
      const u=unwrap(r.data)
      if(!isStaff(u)){logout();return}
      setUser(u)
    }).catch(e=>{
      if(controller.signal.aborted)return
      if(!sessionStorage.getItem(TOKEN_KEY)){logout();return}
      setProblem(errorMessage(e))
    }).finally(()=>{if(!controller.signal.aborted)setChecking(false)})
    return()=>controller.abort()
  },[attempt,logout])
  const login=async(correo:string,password:string)=>{
    setProblem(null);sessionStorage.removeItem(TOKEN_KEY)
    const field=import.meta.env.VITE_LOGIN_PASSWORD_FIELD||'password'
    const r=await api.post<Envelope<{token:string;usuario?:User}>>('/auth/login',{correo:correo.trim(),[field]:password})
    const data=unwrap(r.data)
    if(typeof data.token!=='string'||!data.token)throw new Error('El servidor no devolvió un token válido.')
    sessionStorage.setItem(TOKEN_KEY,data.token)
    try{
      const me=unwrap((await api.get<Envelope<User>>('/auth/me')).data)
      if(!isStaff(me))throw new Error('Esta aplicación es para el personal administrativo. El panel de compradores se desarrollará por separado.')
      setUser(me)
      return me
    }catch(e){logout();throw e}
  }
  return <AuthContext.Provider value={{user,checking,problem,login,logout,retry:()=>setAttempt(a=>a+1)}}>{children}</AuthContext.Provider>
}
export function useAuth(){const a=useContext(AuthContext);if(!a)throw new Error('AuthProvider requerido');return a}
