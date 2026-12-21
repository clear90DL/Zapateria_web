import {useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react'
import {ChevronLeft,ChevronRight,FileText,ImageOff,X,CheckCircle2,RefreshCw} from 'lucide-react'
import {formError,imageUrl,type Pagination} from '../api/catalog'
import {Loading,ErrorBox,Empty} from './common'
export function PageTitle({title,description,children}:{title:string;description:string;children?:ReactNode}){
  return <div className="page-title-row catalog-title"><div><h1>{title}</h1><p className="muted">{description}</p></div><div className="action-group">{children}</div></div>
}
export function Reload({busy,onClick}:{busy:boolean;onClick:()=>void}){return <button className="btn secondary" disabled={busy} onClick={onClick}><RefreshCw size={16} className={busy?'spin':''}/>Actualizar</button>}
export function Pager({page,pagination,busy,onPage}:{page:number;pagination:Pagination|null|undefined;busy:boolean;onPage:(page:number)=>void}){
  return <div className="pager"><span><FileText size={15}/>{pagination?.total??'—'} registros</span><div><button type="button" className="icon-btn" aria-label="Página anterior" disabled={busy||page<=1} onClick={()=>onPage(page-1)}><ChevronLeft size={20}/></button><span>Página {page} de {Math.max(1,pagination?.total_paginas??page)}</span><button type="button" className="icon-btn" aria-label="Página siguiente" disabled={busy||page>=(pagination?.total_paginas??page)} onClick={()=>onPage(page+1)}><ChevronRight size={20}/></button></div></div>
}
export function DataState({busy,error,retry,empty,children}:{busy:boolean;error:string;retry:()=>void;empty?:boolean;children:ReactNode}){
  return busy?<Loading/>:error?<ErrorBox message={error} onRetry={retry}/>:empty?<Empty>No hay registros que coincidan con los filtros.</Empty>:<>{children}</>
}
export function Photo({path,alt,className=''}:{path?:string|null;alt:string;className?:string}){
  const [failed,setFailed]=useState(false),src=imageUrl(path)
  useEffect(()=>setFailed(false),[src])
  return <div className={'product-photo '+className}>{src&&!failed?<img src={src} alt={alt} onError={()=>setFailed(true)} loading="lazy"/>:<span className="photo-placeholder"><ImageOff size={24}/><span>Sin imagen</span></span>}</div>
}
export function Notice({message}:{message:string}){return message?<div className="success-notice" role="status"><CheckCircle2 size={19}/>{message}</div>:null}
export function ModalForm({title,subtitle,children,submitLabel='Guardar cambios',onSave,onClose,disabled=false,wide=false,readOnly=false}:{title:string;subtitle?:string;children:ReactNode;submitLabel?:string;onSave:()=>Promise<void>;onClose:()=>void;disabled?:boolean;wide?:boolean;readOnly?:boolean}){
  const ref=useRef<HTMLDialogElement>(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>{if(dialog?.open)dialog.close()}},[])
  async function submit(e:FormEvent){
    e.preventDefault();if(busy||disabled||readOnly)return
    setBusy(true);setError('')
    try{await onSave()}catch(e){setError(formError(e));setBusy(false)}
  }
  return <dialog ref={ref} className={"record-dialog catalog-dialog"+(wide?" wide-dialog":"")} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
    <form onSubmit={submit}>
      <div className="dialog-head"><div><h2>{title}</h2>{subtitle&&<p className="muted">{subtitle}</p>}</div><button type="button" className="icon-btn" aria-label="Cerrar formulario" onClick={onClose} disabled={busy}><X size={22}/></button></div>
      <div className="dialog-body"><fieldset className="form-fields" disabled={busy}>{children}</fieldset>{error&&<p role="alert" className="inline-error">{error}</p>}</div>
      <div className="dialog-footer">{readOnly?<button type="button" className="btn secondary" onClick={onClose}>Cerrar</button>:<><button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancelar</button><button className="btn primary" disabled={busy||disabled}>{busy?'Guardando…':submitLabel}</button></>}</div>
    </form>
  </dialog>
}
export function ConfirmAction({title,text,actionLabel,onSave,onClose}:{title:string;text:string;actionLabel:string;onSave:()=>Promise<void>;onClose:()=>void}){
  return <ModalForm title={title} submitLabel={actionLabel} onSave={onSave} onClose={onClose}><p className="confirm-copy">{text}</p></ModalForm>
}
