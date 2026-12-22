import axios, {type AxiosError} from 'axios'
export const TOKEN_KEY='chinos.admin.session'
export const SESSION_EVENT='chinos:session-expired'
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'/api/v1',timeout:20000,headers:{Accept:'application/json'}})
api.interceptors.request.use(config=>{
  const token=sessionStorage.getItem(TOKEN_KEY)
  if(token)config.headers.Authorization='Bearer '+token
  return config
})
api.interceptors.response.use(r=>r,(err:AxiosError)=>{
  if(err.response?.status===401 && sessionStorage.getItem(TOKEN_KEY)){
    sessionStorage.removeItem(TOKEN_KEY)
    window.dispatchEvent(new Event(SESSION_EVENT))
  }
  return Promise.reject(err)
})
export type Envelope<T>={success:boolean;message?:string;data:T}
export function unwrap<T>(r:Envelope<T>):T{
  if(!r.success)throw new Error(r.message||'El servidor no pudo completar la consulta.')
  return r.data
}
export function errorMessage(e:unknown):string{
  if(axios.isAxiosError(e)){
    if(e.response?.status===403)return 'Tu cuenta no tiene permiso para realizar esta operación.'
    const data=e.response?.data
    if(data&&typeof data.message==='string')return data.message
    if(!e.response||[502,503,504].includes(e.response.status))return 'No se pudo conectar con el backend. Comprueba que esté ejecutándose en el puerto 3000.'
    return 'No se pudo completar la solicitud ('+e.response.status+').'
  }
  return e instanceof Error?e.message:'Ocurrió un error inesperado.'
}
export const isCancelled=(e:unknown)=>axios.isCancel(e)
