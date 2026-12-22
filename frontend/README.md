# CHINO'S SHOES — Frontend administrativo (fases 1 a 5)

Aplicación React + TypeScript + Vite. Utiliza Axios, React Router, Lucide y Recharts. El diseño original usa CSS propio y se adapta a escritorio y móvil. Los datos que muestra proceden de la API del backend; no se incluyen credenciales, ventas ficticias ni un modo de demostración en la aplicación. Las pruebas durante la preparación utilizaron una API simulada temporal.

## Instalar junto al backend existente

Si ya tienes el frontend de una fase anterior, detén Vite y renombra la carpeta frontend para conservar un respaldo. Extrae este ZIP en la raíz CHINOS-SHOES. Conserva cualquier .env.local personalizado del respaldo (no se distribuyen secretos). La estructura será:

```text
CHINOS-SHOES/
├── backend/
└── frontend/
    ├── package.json
    ├── package-lock.json
    ├── index.html
    ├── vite.config.ts
    ├── .env.example
    └── src/
```

No reemplaces el backend. Usa Node.js 22 o 24. Abre dos terminales de PowerShell.

Terminal 1, desde backend:

```powershell
npm run dev
```

Terminal 2, desde la raíz CHINOS-SHOES:

```powershell
cd frontend
npm ci
npm run dev
```

En el navegador abre http://localhost:5173. Inicia sesión con las credenciales existentes de administrador o vendedor (no se crean usuarios con este frontend). El vendedor solo puede acceder a los módulos para los que tiene permiso. La cuenta Comprador se bloquea en este panel: el frontend de compradores es una fase distinta.

No necesitas agregar CORS durante el desarrollo porque Vite reenvía /api y /uploads a http://127.0.0.1:3000. Esta configuración no cambia el backend. Si usas otro puerto, crea .env.local copiando .env.example y cambia VITE_PROXY_TARGET. Se confirmó que el login acepta los campos correo y password; si el contrato cambia, puedes ajustar VITE_LOGIN_PASSWORD_FIELD. Las variables VITE_* son públicas, nunca guardes secretos en ellas.

## Funcionalidades
- Autenticación con POST /api/v1/auth/login y comprobación de GET /api/v1/auth/me. El token Bearer se conserva únicamente en sessionStorage (sesión de la pestaña), no se almacena la contraseña. Al cerrar sesión o recibir 401 se elimina el token local. Una pérdida de la conexión durante la restauración de sesión ofrece reintentar o cerrar sesión.
- Navegación condicionada a permisos de la API; el backend sigue siendo el único control de acceso definitivo.
- Dashboard: fecha desde/hasta, umbral de stock, actualización, valores originales/netos/reembolsados, serie de ventas, orígenes, pedidos/apartados/devoluciones pendientes, alertas de stock, ventas recientes, top de productos, métodos de pago y conciliación.
- Consultas de ventas, pedidos, apartados y devoluciones: búsqueda, filtro por estado, paginación, detalle, PDF según las rutas existentes (ventas/:id/ticket; demás módulos /:id/comprobante). El contenido real de los PDFs se produce en el backend.
- Productos: listado paginado, filtros por categoría/marca/género/estado, alta, edición, detalle y cambio de estado lógico.
- Variantes: talla, color, SKU, código de barras, costo y precio de venta. El SKU se genera en el backend si queda vacío. Talla, color y producto son inmutables tras el alta; las mutaciones de variantes requieren rol Administrador más el permiso correspondiente.
- Imágenes: carga multipart con campo imagenes, 8 por producto, máximo 5 MB por archivo JPEG/PNG/WebP; marcar principal y eliminar con confirmación. Las rutas relativas /uploads se reenvían al backend.
- Catálogos independientes: categorías, marcas, colores y tallas; registro, edición, estado activo/inactivo, filtros y paginación.
- Inventario por variante y almacén, cantidades físicas, reservadas, disponibles y umbral mínimo. Resumen global, filtros, detalle, alta inicial, ajustes de entrada/salida con motivo, actualización del mínimo e historial de movimientos.
- Almacenes y proveedores: registro, consulta, edición, cambios de estado y filtros. Se utiliza el estado lógico, sin eliminación física.
- Compras: resumen e historial, búsqueda por proveedor o folio, filtros de fecha, proveedor, almacén y estado; registro con selección de variantes, cantidades, costos y descuento; recepción y cancelación de compras pendientes con confirmación. Los importes estimados se calculan en centavos enteros y el backend determina los definitivos.
- Punto de venta presencial: selector de almacén, consulta de inventario y precio vigente, búsqueda de producto/SKU/código de barras, carrito con cantidades agrupadas por variante, validación de disponible (no físico), selección y registro de cliente, descuento solo Administrador, pagos combinados con cálculo exacto en centavos, efectivo recibido, cambio, confirmación externa de pagos distintos de efectivo, comprobante PDF real servido por el backend y protección contra reintentos duplicados.
- Clientes: alta presencial, consulta, búsqueda, filtros, edición y estado lógico según permisos; el correo de una cuenta vinculada es de solo lectura. No crea cuentas de compradores ni administra sus direcciones.
- Ventas: enlace a POS, información de origen y total neto, cancelación completa de venta presencial con motivo y confirmación de reembolso y devolución física conforme al backend.
- Diseño adaptable con menú móvil, indicadores de carga, errores, estados vacíos y permisos restringidos.

## Validación realizada antes de empaquetar
- npm run build: TypeScript y compilación de producción correctos.
- Prueba de navegador Chromium con API simulada temporal usando el contrato real del dashboard compartido por Claudio: rechazo de contraseña incorrecta, login correcto, gráficos y totales, filtro con alerta de stock, lista de ventas, detalle, descarga PDF simulada, restauración de sesión, navegación móvil sin desbordamiento de página, logout y bloqueo del rol Comprador. Sin errores JavaScript durante esa prueba.
- Revisión visual de login y dashboard en escritorio (1440 px) y móvil (390 px), y de la lista de productos en ambas resoluciones.
- Fase 2: prueba automatizada Chromium con API simulada temporal: altas y ediciones de producto, variantes (incluidos SKU automático y estados), carga multipart, selección de imagen principal y eliminación, alta/edición/cambio de estado de los cuatro catálogos, búsqueda de productos, ausencia de desbordamiento horizontal de página en móvil, vendedor sin costo ni botones de mutación y bloqueo de ruta administrativa sin permiso. 87 solicitudes de prueba completadas. Los archivos de prueba y dependencias temporales no forman parte del ZIP.
- Fase 3: prueba automatizada Chromium con API simulada basada en los 21 archivos entregados. Se comprobó el alta inicial, ajustes con protección de reservas, historial, stock mínimo, altas/ediciones/desactivaciones de almacenes y proveedores, compra de varias variantes con total exacto, recepción, cancelación, permisos de vendedor y adaptación móvil: 68 solicitudes completadas. No se conecta al MySQL real en esta prueba.
- Fase 4: Chromium con API simulada basada en los contratos de clientes, inventario, productos y ventas. 64 solicitudes completadas; 3 ventas registradas desde 5 POST (uno rechazado por existencias y un reintento de UUID ya registrado). Se comprobó alta/edición/estado de clientes, correo web protegido, búsqueda por código de barras, producto inactivo no vendible incluso ante 404 del vendedor, protección de reservas, pago mixto exacto, confirmación externa, cambio, descarga de ticket, cancelación, rechazo por stock, recuperación tras desconexión y recarga sin duplicar, vendedor y ancho móvil de 390px. Sin errores JavaScript.
- La descarga simulada solo prueba el transporte y el nombre; no certifica que los PDF reales de la API sean visualmente correctos.
- Claudio ya confirmó integración real de las fases anteriores, incluida la compra #5 (69 a 74 unidades y movimiento #49). La fase 4 aún debe validarse con su backend y MySQL reales.

## Alcance y seguridad
Las fases 1 a 4 incluyen consultas, administración de productos/catálogos, inventario, almacenes, proveedores, compras, clientes y punto de venta presencial. Todavía no hay apertura/cierre o arqueo de caja, mutaciones de pedidos o apartados, gestión de devoluciones desde el frontend, administración de usuarios, reportes exportables ni tienda de compradores. Se implementarán por etapas; no hay botones que pretendan ejecutar funcionalidades no implementadas.
- Se eligió CSS propio para controlar el diseño sin añadir otra herramienta CSS. El proyecto no usa Tailwind en esta fase.
- El token en sessionStorage resulta práctico con la API Bearer existente, pero no protege contra XSS. Para producción se debe evaluar sesiones con cookies HttpOnly/Secure/SameSite o una estrategia equivalente, HTTPS, renovación/revocación y despliegue con proxy de origen único. No se añade soporte de revocación backend que no existe.
- Los datos de ventas netas son los de la cohorte de ventas del periodo; no son flujo de caja, utilidad ni información fiscal. Las tarjetas monetarias conservan los decimales del API; la conversión a número en las gráficas es solamente para la visualización.
- El build local se puede generar con `npm run build`; se guarda en dist. En producción el servidor debe servir la SPA con fallback a index.html para /admin/* y /login y reenviar /api/v1 y /uploads al backend (el proxy de Vite es solo para desarrollo/previsualización).

## Prueba inicial esperada
Los datos de Dashboard cambian con las operaciones reales. Antes de probar POS, confirma las existencias actuales; la última captura de Claudio mostró 74 unidades, 0 reservadas y cuatro registros de inventario tras recibir la compra #5. 


## Contratos de la fase 2
El código fue adaptado a los 36 archivos de productos y catálogos suministrados. Se respetan las respuestas data y paginacion devueltas por los controladores, los estados numéricos 0/1 de catálogos y los estados de texto de productos/variantes. Las altas y ediciones no envían estado; los cambios de estado usan PATCH. No se altera MySQL, el backend ni sus reglas de inventario.
- GET/POST /productos; GET/PUT /productos/:id; PATCH /productos/:id/estado.
- GET /variantes/producto/:id; POST /variantes; PUT /variantes/:id; PATCH /variantes/:id/estado.
- GET y POST multipart /imagenes/producto/:id; PATCH /imagenes/:id/principal; DELETE /imagenes/:id.
- GET/POST /categorias, /marcas, /colores, /tallas; GET/PUT /:id y PATCH /:id/estado para cada catálogo.
- El app.js incluido en el ZIP de la fase 3 confirma los prefijos /variantes y /imagenes. Si los montaste con otra ruta, configura VITE_VARIANTS_PATH y VITE_IMAGES_PATH en .env.local, relativos a /api/v1. Reinicia Vite. Verifica también que Express sirva la carpeta uploads (las rutas de imagen vienen de la base de datos).

## Prueba de integración recomendada en tu PC
1. Inicia sesión como administrador y abre Productos. Comprueba el listado y fotografía principal si existe.
2. Crea un producto de prueba con categoría y marca activas. En su detalle agrega una variante (talla/color activos, venta > 0, costo >= 0). Verifica que el SKU generado sea correcto.
3. Edita precio, costo o código de barras, sin cambiar talla/color. Cambia estado de la variante y vuelve a activarla.
4. Sube dos imágenes reales JPG/PNG/WebP, selecciona otra principal y elimina una imagen de prueba; actualiza la página para verificar que persistió.
5. Crea, edita y cambia estado de un registro de prueba en cada catálogo. No desactives registros reales durante la prueba.
6. Inicia sesión como vendedor; comprueba que no aparezcan botones o costo de adquisición sin los permisos correspondientes.
7. Regresa al dashboard y comprueba que las consultas existentes siguen disponibles.
Los cambios guardados en el frontend se envían al backend real; usa registros de prueba.

## Contratos y permisos de la fase 3

El app.js confirma los siguientes prefijos bajo /api/v1. Se respetan los validadores, respuestas y estados de los controladores suministrados:
- GET/POST /almacenes; GET/PUT /almacenes/:id; PATCH /almacenes/:id/estado.
- GET /inventario/resumen y /inventario/movimientos; GET/POST /inventario; GET /inventario/:id; POST /inventario/:id/ajustes; PATCH /inventario/:id/stock-minimo.
- GET/POST /proveedores; GET /proveedores/resumen; GET/PUT /proveedores/:id; PATCH /proveedores/:id/estado.
- GET/POST /compras; GET /compras/resumen y /compras/:id; PATCH /compras/:id/recibir y /compras/:id/cancelar.

Permisos esperados en /auth/me: almacenes.ver, almacenes.gestionar, inventario.ver, inventario.ajustar, proveedores.gestionar, compras.ver, compras.crear, compras.recibir y productos.ver o catalogo.ver para el selector de variantes. Los movimientos requieren inventario.ver e inventario.ajustar. El registro de compras necesita acceso a proveedores, almacenes y variantes para completar los formularios. Si algún módulo no aparece, confirma los permisos actuales del administrador y vuelve a iniciar sesión cuando se modifiquen. El frontend nunca asigna permisos automáticamente.

## Validación de la fase 3 en tu PC
1. Abre Inventario y comprueba que el stock actual menos el reservado coincida con el disponible de cada registro. Comprueba el resumen global y los filtros.
2. Crea un almacén y proveedor de prueba; edítalos y comprueba la persistencia con Actualizar.
3. Para una variante de prueba sin registro en ese almacén, registra existencias iniciales y stock mínimo. Ajusta la entrada y salida con motivo. Comprueba el historial y que una salida superior al stock disponible no pueda ejecutarse.
4. Registra una compra con proveedor y almacén activos y una o más variantes activas. Revisa cantidades, costos, descuento y total. La compra debe quedar pendiente: las existencias no cambian.
5. En el detalle utiliza Recibir mercancía y confirma. Debe quedar recibida. Actualiza Inventario y comprueba el incremento y los movimientos de entrada por compra. El costo promedio lo determina el backend. No debe existir opción para recibir nuevamente.
6. Registra otra compra de prueba, cancélala mientras está pendiente y verifica que el stock no cambie.
7. Comprueba los permisos de vendedor y revisa que el dashboard y catálogos existentes sigan funcionando.

La recepción es completa; no se agregan recepciones parciales ni edición de compras registradas porque las rutas proporcionadas no incluyen esas operaciones. La base de datos y el backend no se modifican con esta entrega. Las operaciones que realices desde el frontend sí guardan cambios en el backend conectado: utiliza una base de pruebas.

## Contratos de fase 4

El frontend usa los archivos de clientes del ZIP entregado y los contratos de venta previamente compartidos y revisados durante posventa:
- GET /clientes, GET /clientes/resumen, GET /clientes/:id, POST /clientes, PUT /clientes/:id, PATCH /clientes/:id/estado. Los datos permitidos de registro/edición son nombre, apellido, correo y teléfono. El correo no se envía cuando el cliente está vinculado a una cuenta web. El estado viaja en una operación aparte.
- GET /ventas/metodos-pago, POST /ventas, GET /ventas, GET /ventas/:id, GET /ventas/:id/ticket y PATCH /ventas/:id/cancelar.
- POST /ventas envía exclusivamente id_operacion (UUID v4), id_almacen, id_cliente (nulo para público general), descuento, observaciones, detalles [{id_variante,cantidad}] y pagos. El backend calcula el precio a partir de la variante, comprueba existencias bajo bloqueo, realiza el movimiento y registra pagos en una transacción. El frontend no envía precio, costo, total, usuario ni estados.
- Los métodos de pago se consultan al backend, no se fijan por ID. Se distingue efectivo por el nombre normalizado "Efectivo", tal como hace la lógica del servidor. Para el pago no efectivo, exige referencia externa y confirmación; no captura número de tarjeta, CVV, contraseña o cuentas bancarias. Usar únicamente un folio o referencia no sensible.
- Cancelación: solo Administrador con ventas.cancelar; venta presencial completada, pagos confirmados y sin devolución pendiente/aprobada. Enviar motivo y reembolso_confirmado true después de reembolsar efectivamente y recibir mercancía. El backend realiza la reposición; no transfiere dinero ni procesa cobros/reembolsos bancarios.

### Permisos
POS requiere ventas.crear, almacenes.ver, inventario.ver y productos.ver o catalogo.ver; ventas.ver permite consultar el historial, recuperar el ticket y descargarlo. Clientes requiere clientes.ver, clientes.crear, clientes.editar y clientes.estado para cada operación correspondiente. Si faltan permisos, las acciones se ocultan o se deshabilitan. Si cambian los permisos, cerrar sesión y volver a entrar. El servidor mantiene la autorización definitiva; no se agregan permisos automáticamente.

### Protección contra operaciones duplicadas
En cada confirmación nueva se crea un UUID v4. Antes de enviar se guarda temporalmente la solicitud de esa operación por usuario en sessionStorage, incluyendo identificadores, cantidades, importes y referencias no sensibles, para poder reintentar con los mismos datos incluso tras recargar la misma pestaña. En caso de error incierto, se busca el ticket exacto mediante el listado cuando la cuenta tiene ventas.ver. Si no se localiza, se conserva el folio y se puede reintentar idéntica operación; el backend impide duplicar el ticket. El POS bloquea otra venta en esa pestaña hasta resolver la solicitud. No vuelvas a cobrar al cliente. Si el servidor rechaza una operación nueva con un error de negocio inequívoco, se permite corregirla después de actualizar inventario y precios.

Esta recuperación no es un registro durable entre dispositivos o pestañas cerradas; no cierres ni borres los datos de la pestaña con una venta no verificada. Si se pierde el estado local, consulta la venta en el servidor antes de iniciar otra operación. La protección definitiva contra duplicados del mismo UUID es responsabilidad del índice único y la transacción del backend. El importe de cambio recuperado se reconstruye desde la solicitud original, porque no se persiste en la consulta de venta.

## Validación de fase 4 en tu PC

1. Abre Clientes y registra un cliente de prueba. Comprueba edición, filtros y estado si tu cuenta tiene permiso clientes.estado.
2. En Punto de venta selecciona Almacén principal. Busca por SKU o nombre; prueba seleccionar una variante con stock disponible y verifica talla, color y precio.
3. Captura una cantidad mayor a las existencias disponibles para confirmar que se bloquea el cobro. Corrige a una unidad. El stock no cambia por agregar al carrito.
4. Realiza una venta de prueba con efectivo exacto o superior al total; verifica cambio y ticket. En el historial debe verse origen Presencial y estado Completada. La descarga del ticket permite imprimir desde el visor PDF del navegador.
5. Comprueba la entrada de movimiento de salida por venta; 74 unidades pasarían a 73 si vendes una unidad y no hay otras operaciones. La reserva no debe modificarse.
6. Prueba una venta con pagos combinados usando exclusivamente una base de pruebas y referencias ficticias verificadas en ese contexto. La suma de importes debe coincidir con el total.
7. Para cancelar una venta de prueba completada sin devoluciones, abre el detalle, confirma motivo, devolución física y reembolso de prueba; actualiza inventario y verifica que se reponga la unidad. No confundas la cancelación con el reembolso de una venta que proviene de pedido/apartado.
8. Inicia sesión como vendedor; no debe poder capturar descuentos ni cancelar ventas; comprueba sus permisos de lectura y creación.

No se simula un cargo real ni se integra terminal bancaria o pasarela; no se agregó apertura/cierre/arqueo de caja porque no se aportó un contrato backend para esas operaciones. No se modifican el backend ni la base de datos. En fase de pruebas se usa una base de datos de desarrollo.


## Fase 5 — Gestión comercial

Esta versión conserva el dashboard, catálogo, inventario, compras, clientes, punto de venta y ventas de las fases anteriores e incorpora operaciones de **pedidos**, **apartados** y **devoluciones**. No sustituye el backend ni el esquema de MySQL. Se utilizan los contratos de los paquetes de pedidos/apartados y la actualización posventa entregados en las fases anteriores.

### Pedidos
- Resumen global, búsqueda, estados, saldo pendiente y reembolso pendiente; detalle con historial de eventos, pagos, reservas y comprobante original emitido por la API.
- Nuevo pedido administrativo para un cliente activo y mercancía disponible del almacén seleccionado. Recogida en tienda o envío si la política lo habilita y existe una dirección registrada dentro de la cobertura; la API valida la dirección y determina el costo.
- Registrar pago pendiente de verificación, confirmar recepción real o rechazar si no se recibió; confirmar, preparar, enviar y entregar conforme a los estados y plazos definidos por el backend. La entrega exige liquidación completa y el permiso ventas.crear. No se registra una venta antes de entregar.
- Administrador: cancelar, prorrogar cuando corresponda, registrar reembolsos íntegros de pagos confirmados, procesar vencidos y consultar pedidos pendientes de revisión. Los vencimientos con pagos o referencias en revisión no se cancelan automáticamente.

### Apartados
- Selección obligatoria de cliente, almacén, variantes y cantidades disponibles; anticipo mínimo y plazo consultados desde la API. Descuento solo para administrador; anticipo y abonos requieren dinero realmente recibido.
- El saldo se calcula en centavos y el servidor confirma los importes. Al liquidar, el estado cambia a liquidado. Entregar y convertir en venta consume la reserva; no descuenta dos veces.
- Cancelación, reembolso íntegro por abono, prórroga y procesamiento de vencimientos sujetos a permisos y al estado. Los liquidados fuera de plazo se conservan para revisión.

### Devoluciones posventa
- Nueva solicitud desde Devoluciones o desde el detalle de una venta completada. Buscar por folio/cliente o consultar ID de venta; selección de unidades elegibles según devoluciones aprobadas y pendientes.
- Se calcula una estimación en centavos con el descuento prorrateado según el contrato; la API determina el importe definitivo. El envío solo es seleccionable por administrador al completar toda la devolución de mercancía de un pedido con saldo de envío reembolsable.
- El reingreso a stock requiere marcar específicamente que el producto está en condiciones de volver a venderse. Para productos dañados deja la casilla desmarcada.
- Aprobar únicamente como administrador con devoluciones.aprobar, previa recepción física y asignación exacta del reembolso a los fondos originales. Los pagos no en efectivo requieren referencias; el sistema registra transacciones ya realizadas externamente, nunca efectúa transferencias. Rechazar exige motivo y no modifica inventario. El comprobante de devolución se descarga únicamente cuando se aprueba.

### Permisos y operación segura
- Para crear reservas desde el formulario son necesarios clientes.ver, almacenes.ver, inventario.ver y productos.ver o catalogo.ver, además de los permisos del módulo; crear pedido exige rol Administrador y pedidos.crear. La lista de métodos de pago del backend usa ventas.crear, por lo que registrar abonos/anticipos/pagos exige ese permiso adicional en el frontend. El backend conserva la autoridad sobre cada acción.
- Las políticas comerciales requieren configuracion.gestionar y Administrador. No se modifican automáticamente reservas existentes.
- Los cambios de pedidos/apartados llevan UUID v4. Mientras el formulario permanece abierto, un reintento conserva el UUID y el cuerpo original. Si se pierde la conexión, consulta el historial antes de abandonar el formulario o iniciar una nueva operación; no efectúes dos veces un pago/reembolso. La devolución recupera por folio una solicitud ya registrada si el servidor responde con conflicto de UUID.
- No se incluyeron dependencias, mocks ni credenciales de prueba. La gestión de direcciones no se agregó en este módulo: usa direcciones ya registradas en el backend. La tienda/panel de compradores sigue fuera de esta fase.

### Pruebas recomendadas con tu backend real
1. Registra pedido de recogida con un cliente activo y una variante en stock. Comprueba inventario físico sin cambio y reservado incrementado, paga/confirmar, preparar, entregar y PDF. Inspecciona la venta creada y la salida/consumo de reserva.
2. Crea un apartado con anticipo mínimo, verifica saldo y reserva, registra abono y convierte en venta al entregar. Prueba también cancelación y reembolso total por abono.
3. Registra una devolución desde una venta real de prueba. Comprueba el importe, aprueba solo después de una recepción y reembolso de prueba, verifica los movimientos de inventario y la venta neta. Prueba reingreso marcado y desmarcado en ventas diferentes, rechazo y descarga del comprobante.
4. Comprueba permisos del vendedor, políticas, cancelación con pagos y procesamiento de vencimientos sobre datos de prueba; revisa pedidos con pago en revisión y apartados liquidados vencidos. Verifica que no se duplique ninguna operación ni se realice un reembolso externo dos veces.
5. Para pedidos con envío habilitado, utiliza una dirección de prueba dentro de cobertura, confirma el total con envío, prepara, registra envío y finalmente entrega. Verifica el reembolso de envío al devolver todas las unidades.

### Verificación de esta fase

Compilación TypeScript y Vite correcta. En Chromium con API simulada se ejecutaron 111 solicitudes en dos pruebas: pedido de recogida (alta, registro y confirmación de pago, preparación, entrega), apartado (anticipo, abono, liquidación, conversión), devolución de mercancía dañada sin reingreso y aprobación con reembolso exacto, además de cancelación, reembolso íntegro y vencimientos en pedidos/apartados. Se verificaron los cuerpos de las solicitudes y los UUID. No hubo errores JavaScript en ambas ejecuciones. Las pruebas de envío a domicilio, políticas, rechazo de devoluciones y roles con tu base de datos real quedan por validar.
