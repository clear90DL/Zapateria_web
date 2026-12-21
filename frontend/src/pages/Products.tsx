import {useState,type FormEvent} from 'react'
import {Link,useNavigate,useParams} from 'react-router-dom'
import {Plus,Search,Eye,Pencil,ArrowLeft,Package,ImagePlus,Star,Trash2,Power} from 'lucide-react'
import {api,unwrap,type Envelope} from '../api/client'
import {active,capitalize,catalogId,catalogLabel,fetchAll,fetchList,getProduct,genders,productStates,moneyPattern,useResource,type Product,type ProductState,type Gender,type Variant,type ImageRecord,type CatalogItem,type CatalogKind,formError,variantPath,imagesPath} from '../api/catalog'
import {money,Status,Loading,ErrorBox,Empty} from '../components/common'
import {PageTitle,Reload,Pager,DataState,ModalForm,ConfirmAction,Photo,Notice} from '../components/CatalogUI'
import {useAuth} from '../auth/AuthProvider'

function CatalogOptions({kind,items,activeOnly=false}:{kind:CatalogKind;items:CatalogItem[];activeOnly?:boolean}){
  return <>{items.map(it=><option key={catalogId(kind,it)} value={catalogId(kind,it)} disabled={activeOnly&&!active(it)}>{catalogLabel(kind,it)}{!active(it)?' (inactivo)':''}</option>)}</>
}
function ProductForm({product,onClose,onSaved}:{product:Product|null;onClose:()=>void;onSaved:(p:Product,m:string)=>void}){
  const options=useResource(async signal=>{const [categorias,marcas]=await Promise.all([fetchAll('categorias',signal),fetchAll('marcas',signal)]);return {categorias,marcas}},[])
  const [nombre,setNombre]=useState(product?.nombre||''),[modelo,setModelo]=useState(product?.modelo||''),[descripcion,setDescripcion]=useState(product?.descripcion||''),[genero,setGenero]=useState<Gender>(product?.genero||'unisex'),[categoria,setCategoria]=useState(String(product?.id_categoria||'')),[marca,setMarca]=useState(String(product?.id_marca||'')),[precio,setPrecio]=useState(String(product?.precio_referencia??'0.00'))
  async function save(){
    if(!options.data?.categorias.some(c=>catalogId('categorias',c)===Number(categoria)&&active(c)))throw new Error('Selecciona una categoría activa.')
    if(marca&&!options.data?.marcas.some(c=>catalogId('marcas',c)===Number(marca)&&active(c)))throw new Error('Selecciona una marca activa.')
    const payload={nombre:nombre.trim(),modelo:modelo.trim()||null,descripcion:descripcion.trim()||null,genero,id_categoria:Number(categoria),id_marca:marca?Number(marca):null,precio_referencia:precio}
    const r=product?await api.put<Envelope<Product>>('/productos/'+product.id_producto,payload):await api.post<Envelope<Product>>('/productos',payload)
    onSaved(unwrap(r.data),r.data.message||'Producto guardado correctamente.')
  }
  return <ModalForm title={product?'Editar producto':'Nuevo producto'} subtitle="Define la información general del modelo. Las tallas y colores se registran como variantes." onClose={onClose} onSave={save} disabled={!options.data} submitLabel={product?'Guardar cambios':'Crear producto'}>
    {options.busy?<Loading label="Cargando categorías y marcas…"/>:options.error?<ErrorBox message={options.error} onRetry={options.reload}/>:<>
      <label>Nombre del producto<input required minLength={2} maxLength={150} value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Ej. Tenis urbano"/></label>
      <div className="form-grid"><label>Categoría<select required value={categoria} onChange={e=>setCategoria(e.target.value)}><option value="">Selecciona una categoría</option><CatalogOptions kind="categorias" items={options.data?.categorias||[]} activeOnly/></select></label><label>Marca<select value={marca} onChange={e=>setMarca(e.target.value)}><option value="">Sin marca</option><CatalogOptions kind="marcas" items={options.data?.marcas||[]} activeOnly/></select></label></div>
      <div className="form-grid"><label>Modelo (opcional)<input maxLength={100} value={modelo} onChange={e=>setModelo(e.target.value)} placeholder="Código o referencia"/></label><label>Género<select value={genero} onChange={e=>setGenero(e.target.value as Gender)}>{genders.map(g=><option value={g} key={g}>{capitalize(g)}</option>)}</select></label></div>
      <label>Precio de referencia (MXN)<input required inputMode="decimal" pattern={moneyPattern} value={precio} onChange={e=>setPrecio(e.target.value)}/><small className="muted">Mayor o igual que cero, hasta dos decimales. El precio de venta real pertenece a cada variante.</small></label>
      <label>Descripción (opcional)<textarea rows={4} maxLength={5000} value={descripcion} onChange={e=>setDescripcion(e.target.value)}/></label>
    </>}
  </ModalForm>
}
export function ProductsPage(){
  const {user}=useAuth(),navigate=useNavigate(),admin=user?.rol==='Administrador'
  const canCreate=user?.permisos.includes('productos.crear')
  const [draft,setDraft]=useState(''),[search,setSearch]=useState(''),[estado,setEstado]=useState(''),[categoria,setCategoria]=useState(''),[marca,setMarca]=useState(''),[genero,setGenero]=useState(''),[page,setPage]=useState(1),[creating,setCreating]=useState(false)
  const opts=useResource(async signal=>{const [categorias,marcas]=await Promise.all([fetchAll('categorias',signal),fetchAll('marcas',signal)]);return {categorias,marcas}},[])
  const list=useResource(signal=>fetchList<Product>('/productos',{pagina:page,limite:10,buscar:search||undefined,estado:admin?estado||undefined:undefined,id_categoria:categoria||undefined,id_marca:marca||undefined,genero:genero||undefined},signal),[page,search,estado,categoria,marca,genero,admin])
  function submit(e:FormEvent){e.preventDefault();setSearch(draft.trim());setPage(1);list.reload()}
  const reset=()=>{setDraft('');setSearch('');setCategoria('');setMarca('');setGenero('');setEstado('');setPage(1);list.reload()}
  return <>
    <PageTitle title="Productos" description="Administra modelos, precios, variantes e imágenes."><Reload busy={list.busy} onClick={()=>{list.reload();opts.reload()}}/>{canCreate&&<button className="btn primary" onClick={()=>setCreating(true)}><Plus size={18}/>Nuevo producto</button>}</PageTitle>
    <section className="panel records-panel product-list">
      <form className="record-filters product-filters" onSubmit={submit}><label className="record-search">Buscar<div className="input-icon"><Search size={17}/><input value={draft} maxLength={150} onChange={e=>setDraft(e.target.value)} placeholder="Nombre, modelo o descripción"/></div></label>
        <label>Categoría<select value={categoria} disabled={!opts.data} onChange={e=>{setCategoria(e.target.value);setPage(1)}}><option value="">Todas</option><CatalogOptions kind="categorias" items={opts.data?.categorias||[]}/></select></label>
        <label>Marca<select value={marca} disabled={!opts.data} onChange={e=>{setMarca(e.target.value);setPage(1)}}><option value="">Todas</option><CatalogOptions kind="marcas" items={opts.data?.marcas||[]}/></select></label>
        <label>Género<select value={genero} onChange={e=>{setGenero(e.target.value);setPage(1)}}><option value="">Todos</option>{genders.map(g=><option key={g} value={g}>{capitalize(g)}</option>)}</select></label>
        {admin&&<label>Estado<select value={estado} onChange={e=>{setEstado(e.target.value);setPage(1)}}><option value="">Todos</option>{productStates.map(s=><option key={s} value={s}>{capitalize(s)}</option>)}</select></label>}
        <button className="btn primary">Buscar</button><button type="button" className="btn secondary" onClick={reset}>Limpiar</button>
      </form>
      {opts.error&&<ErrorBox message={'No se pudieron cargar los filtros: '+opts.error} onRetry={opts.reload}/>}
      <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>Producto</th><th>Categoría / marca</th><th>Género</th><th className="num">Precio ref.</th><th className="num">Variantes</th><th>Estado</th><th className="num">Detalle</th></tr></thead><tbody>{list.data?.rows.map(p=><tr key={p.id_producto}><td><Link className="product-cell" to={'/admin/productos/'+p.id_producto}><Photo path={p.imagen_principal} alt={p.nombre}/><div><strong>{p.nombre}</strong><small className="table-sub">{p.modelo||'Modelo sin especificar'} · #{p.id_producto}</small></div></Link></td><td>{p.categoria}<small className="table-sub">{p.marca||'Sin marca'}</small></td><td>{capitalize(p.genero)}</td><td className="num strong">{money(p.precio_referencia)}</td><td className="num">{p.total_variantes}</td><td><Status value={p.estado}/></td><td className="num"><Link className="btn secondary small" to={'/admin/productos/'+p.id_producto}><Eye size={16}/>Ver</Link></td></tr>)}</tbody></table></div></DataState>
      <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
    </section>
    {creating&&<ProductForm product={null} onClose={()=>setCreating(false)} onSaved={p=>{setCreating(false);navigate('/admin/productos/'+p.id_producto)}}/>}
  </>
}
function ProductStatusForm({product,onClose,onSaved}:{product:Product;onClose:()=>void;onSaved:(message:string)=>void}){
  const [state,setState]=useState<ProductState>(product.estado)
  return <ModalForm title="Cambiar estado del producto" subtitle={product.nombre} onClose={onClose} disabled={state===product.estado} onSave={async()=>{const r=await api.patch<Envelope<Product>>('/productos/'+product.id_producto+'/estado',{estado:state});unwrap(r.data);onSaved(r.data.message||'Estado actualizado.')}}>
    <label>Nuevo estado<select value={state} onChange={e=>setState(e.target.value as ProductState)}>{productStates.map(s=><option key={s} value={s}>{capitalize(s)}</option>)}</select></label><p className="confirm-copy">El estado afecta la disponibilidad en el catálogo. No se eliminarán las ventas ni los registros históricos del producto.</p>
  </ModalForm>
}
function VariantForm({product,variant,onClose,onSaved}:{product:Product;variant:Variant|null;onClose:()=>void;onSaved:(m:string)=>void}){
  const opts=useResource(async signal=>{if(variant)return {tallas:[],colores:[]};const [tallas,colores]=await Promise.all([fetchAll('tallas',signal),fetchAll('colores',signal)]);return {tallas,colores}},[])
  const [talla,setTalla]=useState(''),[color,setColor]=useState(''),[sku,setSku]=useState(variant?.sku||''),[barcode,setBarcode]=useState(variant?.codigo_barras||''),[price,setPrice]=useState(String(variant?.precio_venta??product.precio_referencia??'')),[cost,setCost]=useState(String(variant?.costo??'0.00'))
  async function save(){
    if(Number(price)<=0)throw new Error('El precio de venta debe ser mayor que cero.')
    const commercial={codigo_barras:barcode.trim()||null,precio_venta:price,costo:cost}
    const payload=variant?{...commercial,sku:sku.trim()}:{...commercial,id_producto:product.id_producto,id_talla:Number(talla),id_color:Number(color),...(sku.trim()?{sku:sku.trim()}:{})}
    const r=variant?await api.put<Envelope<Variant>>(variantPath+'/'+variant.id_variante,payload):await api.post<Envelope<Variant>>(variantPath,payload)
    unwrap(r.data);onSaved(r.data.message||'Variante guardada correctamente.')
  }
  return <ModalForm title={variant?'Editar variante':'Nueva variante'} subtitle={product.nombre} onClose={onClose} onSave={save} disabled={!opts.data}>
    {opts.busy?<Loading/>:opts.error?<ErrorBox message={opts.error} onRetry={opts.reload}/>:<>
      {variant?<div className="detail-summary"><div><small>Talla fija</small><strong>{variant.sistema_talla} {variant.talla}</strong></div><div><small>Color fijo</small><strong>{variant.color}</strong></div></div>:<div className="form-grid"><label>Talla<select required value={talla} onChange={e=>setTalla(e.target.value)}><option value="">Selecciona</option><CatalogOptions kind="tallas" items={opts.data?.tallas||[]} activeOnly/></select></label><label>Color<select required value={color} onChange={e=>setColor(e.target.value)}><option value="">Selecciona</option><CatalogOptions kind="colores" items={opts.data?.colores||[]} activeOnly/></select></label></div>}
      <label>SKU {variant?'':'(opcional)'}<input required={!!variant} pattern="[A-Za-z0-9._\\-]{1,60}" maxLength={60} value={sku} onChange={e=>setSku(e.target.value)} placeholder={variant?'':'Generación automática'}/>{!variant&&<small className="muted">Déjalo vacío para que el backend genere el código por producto, talla y color.</small>}</label>
      <label>Código de barras (opcional)<input maxLength={80} value={barcode} onChange={e=>setBarcode(e.target.value)}/></label>
      <div className="form-grid"><label>Precio de venta (MXN)<input required inputMode="decimal" pattern={moneyPattern} value={price} onChange={e=>setPrice(e.target.value)}/></label><label>Costo unitario (MXN)<input required inputMode="decimal" pattern={moneyPattern} value={cost} onChange={e=>setCost(e.target.value)}/></label></div>
    </>}
  </ModalForm>
}
function Variants({product,onChange}:{product:Product;onChange:()=>void}){
  const {user}=useAuth(),admin=user?.rol==='Administrador',canCreate=admin&&user?.permisos.includes('productos.crear'),canEdit=admin&&user?.permisos.includes('productos.editar'),canChange=admin&&user?.permisos.includes('productos.eliminar')
  const [page,setPage]=useState(1),[draft,setDraft]=useState(''),[search,setSearch]=useState(''),[estado,setEstado]=useState(''),[editing,setEditing]=useState<Variant|null|undefined>(undefined),[changing,setChanging]=useState<Variant|null>(null),[notice,setNotice]=useState('')
  const list=useResource(signal=>fetchList<Variant>(variantPath+'/producto/'+product.id_producto,{pagina:page,limite:10,buscar:search||undefined,estado:admin?estado||undefined:undefined},signal),[product.id_producto,page,search,estado,admin])
  function saved(message:string){setNotice(message);setEditing(undefined);setChanging(null);setPage(1);list.reload();onChange()}
  return <section className="panel records-panel variant-section"><div className="section-heading"><div><h2>Variantes</h2><p className="muted">Cada combinación de talla y color tiene su propio SKU y precio.</p></div>{canCreate&&<button className="btn primary" disabled={product.estado!=='activo'} title={product.estado!=='activo'?'Activa el producto antes de crear variantes':undefined} onClick={()=>setEditing(null)}><Plus size={16}/>Nueva variante</button>}</div>
    <Notice message={notice}/>
    <form className="record-filters" onSubmit={e=>{e.preventDefault();setSearch(draft.trim());setPage(1);list.reload()}}><label className="record-search">Buscar variante<div className="input-icon"><Search size={16}/><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={150} placeholder="SKU o código de barras"/></div></label>{admin&&<label>Estado<select value={estado} onChange={e=>{setEstado(e.target.value);setPage(1)}}><option value="">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label>}<button className="btn primary">Buscar</button></form>
    <DataState {...list} retry={list.reload} empty={!list.data?.rows.length}><div className="table-scroll"><table><thead><tr><th>SKU / Código</th><th>Talla</th><th>Color</th><th className="num">Venta</th>{admin&&<th className="num">Costo</th>}<th>Estado</th>{(canEdit||canChange)&&<th className="num">Acciones</th>}</tr></thead><tbody>{list.data?.rows.map(v=><tr key={v.id_variante}><td><strong>{v.sku}</strong><small className="table-sub">{v.codigo_barras||'Sin código de barras'}</small></td><td>{v.sistema_talla} {v.talla}</td><td><span className="color-value">{v.codigo_hex&&<span className="color-swatch" style={{backgroundColor:/^#[0-9a-f]{6}$/i.test(v.codigo_hex)?v.codigo_hex:'transparent'}}/>}{v.color}</span></td><td className="num strong">{money(v.precio_venta)}</td>{admin&&<td className="num">{money(v.costo)}</td>}<td><Status value={v.estado}/></td>{(canEdit||canChange)&&<td><div className="action-group table-actions">{canEdit&&<button className="btn secondary small" onClick={()=>setEditing(v)}><Pencil size={14}/>Editar</button>}{canChange&&<button className="btn secondary small" onClick={()=>setChanging(v)}><Power size={14}/>{v.estado==='activo'?'Desactivar':'Activar'}</button>}</div></td>}</tr>)}</tbody></table></div></DataState>
    <Pager page={page} pagination={list.data?.pagination} busy={list.busy} onPage={setPage}/>
    {editing!==undefined&&<VariantForm product={product} variant={editing} onClose={()=>setEditing(undefined)} onSaved={saved}/>}
    {changing&&<ConfirmAction title="Cambiar estado de variante" text={`¿Deseas ${changing.estado==='activo'?'desactivar':'activar'} la variante ${changing.sku}?`} actionLabel={changing.estado==='activo'?'Desactivar':'Activar'} onClose={()=>setChanging(null)} onSave={async()=>{const r=await api.patch<Envelope<Variant>>(variantPath+'/'+changing.id_variante+'/estado',{estado:changing.estado==='activo'?'inactivo':'activo'});unwrap(r.data);saved(r.data.message||'Estado actualizado.')}}/>}
  </section>
}
function Images({product,onChange}:{product:Product;onChange:()=>void}){
  const {user}=useAuth(),canEdit=user?.rol==='Administrador'&&user.permisos.includes('productos.editar')
  const list=useResource(async signal=>unwrap((await api.get<Envelope<ImageRecord[]>>(imagesPath+'/producto/'+product.id_producto,{signal})).data),[product.id_producto])
  const [files,setFiles]=useState<File[]>([]),[inputKey,setInputKey]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[deleting,setDeleting]=useState<ImageRecord|null>(null)
  function saved(message:string){setNotice(message);setDeleting(null);list.reload();onChange()}
  async function upload(e:FormEvent){
    e.preventDefault();if(busy||!files.length)return
    setError('');if(files.length+(list.data?.length??0)>8){setError('El producto solo puede tener ocho imágenes.');return}
    if(files.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024)){setError('Selecciona archivos JPEG, PNG o WebP de hasta 5 MB cada uno.');return}
    setBusy(true)
    try{const data=new FormData();files.forEach(f=>data.append('imagenes',f));const r=await api.post<Envelope<ImageRecord[]>>(imagesPath+'/producto/'+product.id_producto,data,{timeout:90000});unwrap(r.data);setFiles([]);setInputKey(k=>k+1);saved(r.data.message||'Imágenes cargadas correctamente.')}
    catch(e){setError(formError(e))}finally{setBusy(false)}
  }
  async function setPrimary(im:ImageRecord){
    if(busy)return;setBusy(true);setError('')
    try{const r=await api.patch<Envelope<ImageRecord>>(imagesPath+'/'+im.id_imagen+'/principal');unwrap(r.data);saved(r.data.message||'Imagen principal actualizada.')}
    catch(e){setError(formError(e))}finally{setBusy(false)}
  }
  return <section className="panel images-panel"><div className="section-heading"><div><h2>Imágenes del producto</h2><p className="muted">{list.data?list.data.length+' de 8 imágenes':'Fotografías del catálogo'}</p></div><Reload busy={list.busy||busy} onClick={list.reload}/></div>
    <Notice message={notice}/>{error&&<p role="alert" className="inline-error">{error}</p>}
    {list.busy?<Loading/>:list.error?<ErrorBox message={list.error} onRetry={list.reload}/>:<>
      {canEdit&&(list.data?.length??0)<8&&<form className="upload-zone" onSubmit={upload}><ImagePlus size={25}/><div><label>Seleccionar imágenes<input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e=>setFiles(Array.from(e.target.files||[]))}/></label><small className="muted">JPEG, PNG, WebP · máximo 5 MB por archivo · hasta 8 por producto.</small></div><button className="btn primary" disabled={busy||!files.length}>{busy?'Procesando…':'Subir imágenes'}</button></form>}
      {!list.data?.length?<Empty>Este producto todavía no tiene imágenes.</Empty>:<div className="image-gallery">{list.data.map(im=><article className="image-card" key={im.id_imagen}><Photo path={im.url_imagen} alt={product.nombre}/><div className="image-actions">{Number(im.es_principal)===1?<span className="status positive"><Star size={13}/>Principal</span>:canEdit?<button className="btn secondary small" disabled={busy} onClick={()=>setPrimary(im)}><Star size={14}/>Hacer principal</button>:<span className="muted">Imagen adicional</span>}{canEdit&&<button className="icon-btn danger-icon" disabled={busy} title="Eliminar imagen" aria-label={'Eliminar imagen '+im.id_imagen} onClick={()=>setDeleting(im)}><Trash2 size={16}/></button>}</div></article>)}</div>}
    </>}
    {deleting&&<ConfirmAction title="Eliminar imagen" text="Esta fotografía se eliminará del producto y del almacenamiento del servidor. ¿Deseas continuar?" actionLabel="Eliminar imagen" onClose={()=>setDeleting(null)} onSave={async()=>{const r=await api.delete<Envelope<unknown>>(imagesPath+'/'+deleting.id_imagen);unwrap(r.data);saved(r.data.message||'Imagen eliminada.')}}/>}
  </section>
}
export function ProductDetailPage(){
  const id=Number(useParams().id),navigate=useNavigate(),{user}=useAuth()
  const [editing,setEditing]=useState(false),[changing,setChanging]=useState(false),[notice,setNotice]=useState(''),[tab,setTab]=useState<'variantes'|'imagenes'>('variantes')
  const data=useResource(signal=>Number.isInteger(id)&&id>0&&id<=2147483647?getProduct(id,signal):Promise.reject(new Error('El identificador del producto no es válido.')),[id])
  const p=data.data
  // Keep the detail mounted during variant/image mutations (only refresh summary).
  const [override,setOverride]=useState<Product|null>(null)
  const product=override?.id_producto===id?override:p
  async function refreshSummary(){try{setOverride(await getProduct(id))}catch{setNotice('Los cambios se guardaron. Actualiza para volver a consultar el resumen del producto.')}}
  function saved(message:string){setNotice(message);setEditing(false);setChanging(false);void refreshSummary()}
  return <>
    <button className="back-link" onClick={()=>navigate('/admin/productos')}><ArrowLeft size={17}/>Volver a productos</button>
    {data.busy?<Loading/>:data.error?<ErrorBox message={data.error} onRetry={data.reload}/>:product&&<>
      <PageTitle title={product.nombre} description={`Producto #${product.id_producto} · ${product.categoria}`}><Reload busy={false} onClick={()=>{setOverride(null);data.reload()}}/>{user?.permisos.includes('productos.eliminar')&&<button className="btn secondary" onClick={()=>setChanging(true)}><Power size={16}/>Cambiar estado</button>}{user?.permisos.includes('productos.editar')&&<button className="btn primary" onClick={()=>setEditing(true)}><Pencil size={16}/>Editar producto</button>}</PageTitle>
      <Notice message={notice}/>
      <section className="panel product-overview"><Photo path={product.imagen_principal} alt={product.nombre}/><div className="overview-info"><div className="product-overview-top"><div><div className="muted">Precio de referencia</div><strong className="reference-price">{money(product.precio_referencia)}</strong></div><Status value={product.estado}/></div><dl className="product-meta"><div><dt>Marca</dt><dd>{product.marca||'Sin marca'}</dd></div><div><dt>Modelo</dt><dd>{product.modelo||'—'}</dd></div><div><dt>Género</dt><dd>{capitalize(product.genero)}</dd></div><div><dt>Variantes registradas</dt><dd>{product.total_variantes}</dd></div></dl>{product.descripcion&&<p className="product-description">{product.descripcion}</p>}</div></section>
      <div className="product-tabs" role="group" aria-label="Información del producto"><button className={tab==='variantes'?'active':''} aria-pressed={tab==='variantes'} onClick={()=>setTab('variantes')}><Package size={17}/>Variantes</button><button className={tab==='imagenes'?'active':''} aria-pressed={tab==='imagenes'} onClick={()=>setTab('imagenes')}><ImagePlus size={17}/>Imágenes</button></div>
      {tab==='variantes'?<Variants product={product} onChange={()=>void refreshSummary()}/>:<Images product={product} onChange={()=>void refreshSummary()}/>}
      {editing&&<ProductForm product={product} onClose={()=>setEditing(false)} onSaved={(p,m)=>{setOverride(p);saved(m)}}/>}
      {changing&&<ProductStatusForm product={product} onClose={()=>setChanging(false)} onSaved={saved}/>}
    </>}
  </>
}
