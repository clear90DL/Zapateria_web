# CHINO'S SHOES — Frontend administrativo (fase 1)

Aplicación React + TypeScript + Vite. Utiliza Axios, React Router, Lucide y Recharts. El diseño original usa CSS propio y se adapta a escritorio y móvil. Los datos que muestra proceden de la API del backend; no se incluyen credenciales, ventas ficticias ni un modo de demostración en la aplicación. Las pruebas durante la preparación utilizaron una API simulada temporal.

## Instalar junto al backend existente

Extrae el ZIP en la raíz CHINOS-SHOES, de modo que la estructura sea:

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

No necesitas agregar CORS durante el desarrollo porque Vite reenvía /api a http://127.0.0.1:3000. Esta configuración no cambia el backend. Si usas otro puerto, crea .env.local copiando .env.example y cambia VITE_PROXY_TARGET. Se confirmó que el login acepta los campos correo y password; si el contrato cambia, puedes ajustar VITE_LOGIN_PASSWORD_FIELD. Las variables VITE_* son públicas, nunca guardes secretos en ellas.

## Funcionalidades
- Autenticación con POST /api/v1/auth/login y comprobación de GET /api/v1/auth/me. El token Bearer se conserva únicamente en sessionStorage (sesión de la pestaña), no se almacena la contraseña. Al cerrar sesión o recibir 401 se elimina el token local. Una pérdida de la conexión durante la restauración de sesión ofrece reintentar o cerrar sesión.
- Navegación condicionada a permisos de la API; el backend sigue siendo el único control de acceso definitivo.
- Dashboard: fecha desde/hasta, umbral de stock, actualización, valores originales/netos/reembolsados, serie de ventas, orígenes, pedidos/apartados/devoluciones pendientes, alertas de stock, ventas recientes, top de productos, métodos de pago y conciliación.
- Consultas de ventas, pedidos, apartados y devoluciones: búsqueda, filtro por estado, paginación, detalle, PDF según las rutas existentes (ventas/:id/ticket; demás módulos /:id/comprobante). El contenido real de los PDFs se produce en el backend.
- Diseño adaptable con menú móvil, indicadores de carga, errores, estados vacíos y permisos restringidos.

## Validación realizada antes de empaquetar
- npm run build: TypeScript y compilación de producción correctos.
- Prueba de navegador Chromium con API simulada temporal usando el contrato real del dashboard compartido por Claudio: rechazo de contraseña incorrecta, login correcto, gráficos y totales, filtro con alerta de stock, lista de ventas, detalle, descarga PDF simulada, restauración de sesión, navegación móvil sin desbordamiento de página, logout y bloqueo del rol Comprador. Sin errores JavaScript durante esa prueba.
- Revisión visual de login y dashboard en escritorio (1440 px) y móvil (390 px).
- La descarga simulada solo prueba el transporte y el nombre; no certifica que los PDF reales de la API sean visualmente correctos.
- No se ha ejecutado esta aplicación en tu PC ni contra tu servidor MySQL real. La primera prueba debe usar el backend que acabamos de validar.

## Alcance y seguridad
Esta fase es navegable y de consulta. No hay todavía formulario de venta POS, altas/ediciones de productos, mutaciones de pedidos o apartados, devoluciones desde el frontend, administración de usuarios, reportes exportables ni tienda de compradores. Se implementarán por etapas; no hay botones que pretendan ejecutar funcionalidades no implementadas.
- Se eligió CSS propio para controlar el diseño sin añadir otra herramienta CSS. El proyecto no usa Tailwind en esta fase.
- El token en sessionStorage resulta práctico con la API Bearer existente, pero no protege contra XSS. Para producción se debe evaluar sesiones con cookies HttpOnly/Secure/SameSite o una estrategia equivalente, HTTPS, renovación/revocación y despliegue con proxy de origen único. No se añade soporte de revocación backend que no existe.
- Los datos de ventas netas son los de la cohorte de ventas del periodo; no son flujo de caja, utilidad ni información fiscal. Las tarjetas monetarias conservan los decimales del API; la conversión a número en las gráficas es solamente para la visualización.
- El build local se puede generar con `npm run build`; se guarda en dist. En producción el servidor debe servir la SPA con fallback a index.html para /admin/* y /login y reenviar /api/v1 al backend (el proxy de Vite es solo para desarrollo/previsualización).

## Prueba inicial esperada
En Dashboard elige 21/12/2026 a 21/12/2026, umbral 10. Con los datos ficticios probados anteriormente se esperan bruto 16342.00, reembolsado 14343.00, neto 1999.00, 49 unidades disponibles y una alerta de variante con 8 unidades. Si has cambiado los datos, los valores se actualizarán dinámicamente. 
