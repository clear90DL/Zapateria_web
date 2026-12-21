# CHINO'S SHOES — Frontend administrativo (fases 1 y 2)

Aplicación React + TypeScript + Vite. Utiliza Axios, React Router, Lucide y Recharts. El diseño original usa CSS propio y se adapta a escritorio y móvil. Los datos que muestra proceden de la API del backend; no se incluyen credenciales, ventas ficticias ni un modo de demostración en la aplicación. Las pruebas durante la preparación utilizaron una API simulada temporal.

## Instalar junto al backend existente

Si ya tienes el frontend de fase 1, detén Vite y renombra la carpeta frontend para conservar un respaldo. Extrae este ZIP en la raíz CHINOS-SHOES. Conserva cualquier .env.local personalizado del respaldo (no se distribuyen secretos). La estructura será:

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
- Diseño adaptable con menú móvil, indicadores de carga, errores, estados vacíos y permisos restringidos.

## Validación realizada antes de empaquetar
- npm run build: TypeScript y compilación de producción correctos.
- Prueba de navegador Chromium con API simulada temporal usando el contrato real del dashboard compartido por Claudio: rechazo de contraseña incorrecta, login correcto, gráficos y totales, filtro con alerta de stock, lista de ventas, detalle, descarga PDF simulada, restauración de sesión, navegación móvil sin desbordamiento de página, logout y bloqueo del rol Comprador. Sin errores JavaScript durante esa prueba.
- Revisión visual de login y dashboard en escritorio (1440 px) y móvil (390 px), y de la lista de productos en ambas resoluciones.
- Fase 2: prueba automatizada Chromium con API simulada temporal: altas y ediciones de producto, variantes (incluidos SKU automático y estados), carga multipart, selección de imagen principal y eliminación, alta/edición/cambio de estado de los cuatro catálogos, búsqueda de productos, ausencia de desbordamiento horizontal de página en móvil, vendedor sin costo ni botones de mutación y bloqueo de ruta administrativa sin permiso. 87 solicitudes de prueba completadas. Los archivos de prueba y dependencias temporales no forman parte del ZIP.
- La descarga simulada solo prueba el transporte y el nombre; no certifica que los PDF reales de la API sean visualmente correctos.
- No se ha ejecutado esta aplicación en tu PC ni contra tu servidor MySQL real. La primera prueba debe usar el backend que acabamos de validar.

## Alcance y seguridad
Las fases 1 y 2 incluyen consultas y administración de productos/catálogos. Todavía no hay formulario de venta POS, ajustes de inventario, mutaciones de pedidos o apartados, gestión de devoluciones desde el frontend, administración de usuarios, reportes exportables ni tienda de compradores. Se implementarán por etapas; no hay botones que pretendan ejecutar funcionalidades no implementadas.
- Se eligió CSS propio para controlar el diseño sin añadir otra herramienta CSS. El proyecto no usa Tailwind en esta fase.
- El token en sessionStorage resulta práctico con la API Bearer existente, pero no protege contra XSS. Para producción se debe evaluar sesiones con cookies HttpOnly/Secure/SameSite o una estrategia equivalente, HTTPS, renovación/revocación y despliegue con proxy de origen único. No se añade soporte de revocación backend que no existe.
- Los datos de ventas netas son los de la cohorte de ventas del periodo; no son flujo de caja, utilidad ni información fiscal. Las tarjetas monetarias conservan los decimales del API; la conversión a número en las gráficas es solamente para la visualización.
- El build local se puede generar con `npm run build`; se guarda en dist. En producción el servidor debe servir la SPA con fallback a index.html para /admin/* y /login y reenviar /api/v1 y /uploads al backend (el proxy de Vite es solo para desarrollo/previsualización).

## Prueba inicial esperada
En Dashboard elige 21/12/2026 a 21/12/2026, umbral 10. Con los datos ficticios probados anteriormente se esperan bruto 16342.00, reembolsado 14343.00, neto 1999.00, 49 unidades disponibles y una alerta de variante con 8 unidades. Si has cambiado los datos, los valores se actualizarán dinámicamente. 


## Contratos de la fase 2
El código fue adaptado a los 36 archivos de productos y catálogos suministrados. Se respetan las respuestas data y paginacion devueltas por los controladores, los estados numéricos 0/1 de catálogos y los estados de texto de productos/variantes. Las altas y ediciones no envían estado; los cambios de estado usan PATCH. No se altera MySQL, el backend ni sus reglas de inventario.
- GET/POST /productos; GET/PUT /productos/:id; PATCH /productos/:id/estado.
- GET /variantes/producto/:id; POST /variantes; PUT /variantes/:id; PATCH /variantes/:id/estado.
- GET y POST multipart /imagenes/producto/:id; PATCH /imagenes/:id/principal; DELETE /imagenes/:id.
- GET/POST /categorias, /marcas, /colores, /tallas; GET/PUT /:id y PATCH /:id/estado para cada catálogo.
- Los prefijos /variantes y /imagenes son los esperados por las rutas relativas y nombres de módulos del ZIP; app.js no fue incluido. Si los montaste con otra ruta, configura VITE_VARIANTS_PATH y VITE_IMAGES_PATH en .env.local, relativos a /api/v1. Reinicia Vite. Verifica también que Express sirva la carpeta uploads (las rutas de imagen vienen de la base de datos).

## Prueba de integración recomendada en tu PC
1. Inicia sesión como administrador y abre Productos. Comprueba el listado y fotografía principal si existe.
2. Crea un producto de prueba con categoría y marca activas. En su detalle agrega una variante (talla/color activos, venta > 0, costo >= 0). Verifica que el SKU generado sea correcto.
3. Edita precio, costo o código de barras, sin cambiar talla/color. Cambia estado de la variante y vuelve a activarla.
4. Sube dos imágenes reales JPG/PNG/WebP, selecciona otra principal y elimina una imagen de prueba; actualiza la página para verificar que persistió.
5. Crea, edita y cambia estado de un registro de prueba en cada catálogo. No desactives registros reales durante la prueba.
6. Inicia sesión como vendedor; comprueba que no aparezcan botones o costo de adquisición sin los permisos correspondientes.
7. Regresa al dashboard y comprueba que las consultas existentes siguen disponibles.
Los cambios guardados en el frontend se envían al backend real; usa registros de prueba.
