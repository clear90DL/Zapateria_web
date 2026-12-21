import authRoutes from './routes/auth.routes.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

import healthRoutes from './routes/health.routes.js';
import rolRoutes from './routes/rol.routes.js';
import usuarioRoutes from './routes/usuario.routes.js';
import categoriaRoutes from './routes/categoria.routes.js';
import marcaRoutes from './routes/marca.routes.js';
import tallaRoutes from './routes/talla.routes.js';
import colorRoutes from './routes/color.routes.js';
import productoRoutes from './routes/producto.routes.js';
import varianteRoutes from './routes/variante.routes.js';
import qrRoutes from './routes/qr.routes.js';

import imagenRoutes from './routes/imagen.routes.js';
import almacenRoutes from './routes/almacen.routes.js';
import inventarioRoutes from './routes/inventario.routes.js';
import proveedorRoutes from './routes/proveedor.routes.js';
import compraRoutes from './routes/compra.routes.js';
import clienteRoutes from './routes/cliente.routes.js';
import perfilRoutes from './routes/perfil.routes.js';
import ventaRoutes from './routes/venta.routes.js';
import devolucionRoutes from './routes/devolucion.routes.js';
import apartadoRoutes from './routes/apartado.routes.js';
import pedidoRoutes from './routes/pedido.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';

import {
    notFound,
    errorHandler
} from './middlewares/error.middleware.js';

dotenv.config();

const app = express();

// ==========================================
// MIDDLEWARES
// ==========================================

// Seguridad HTTP
app.use(helmet());

// Configuracion CORS
app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
    methods: [
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE'
    ],
    allowedHeaders: [
        'Content-Type',
        'Authorization'
    ]
}));

// Procesar JSON
app.use(express.json({
    limit: '1mb'
}));

// Procesar formularios
app.use(express.urlencoded({
    extended: true,
    limit: '1mb'
}));

// Procesar cookies
app.use(cookieParser());

// Registro de solicitudes HTTP
app.use(morgan(
    process.env.NODE_ENV === 'development'
        ? 'dev'
        : 'combined'
));

// ==========================================
// RUTA PRINCIPAL
// ==========================================

app.get('/', (req, res) => {

    res.json({
        success: true,
        application: "CHINO'S SHOES",
        description: 'Sistema web de punto de venta e inventario',
        version: '1.0.0',
        status: 'online'
    });
});

const directorioImagenes = fileURLToPath(
    new URL('../uploads/productos/', import.meta.url)
);

app.use(
    '/uploads/productos',

    (req, res, next) => {

        res.setHeader(
            'Cross-Origin-Resource-Policy',
            'cross-origin'
        );

        next();

    },

    express.static(directorioImagenes, {
        index: false,
        dotfiles: 'deny',
        maxAge: '1d'
    })
);

// ==========================================
// RUTAS API REST
// ==========================================

app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);

// Nueva ruta
app.use('/api/v1/roles', rolRoutes);
app.use('/api/v1/usuarios', usuarioRoutes);
app.use('/api/v1/categorias', categoriaRoutes);
app.use('/api/v1/marcas', marcaRoutes);
app.use('/api/v1/tallas', tallaRoutes);
app.use('/api/v1/colores', colorRoutes);
app.use('/api/v1/productos', productoRoutes);
app.use('/api/v1/variantes', varianteRoutes);
app.use('/api/v1/qr', qrRoutes);
app.use('/api/v1/imagenes', imagenRoutes);
app.use('/api/v1/almacenes', almacenRoutes);
app.use('/api/v1/inventario', inventarioRoutes);
app.use('/api/v1/proveedores', proveedorRoutes);
app.use('/api/v1/compras', compraRoutes);
app.use('/api/v1/clientes', clienteRoutes);
app.use('/api/v1/perfil', perfilRoutes);
app.use('/api/v1/ventas', ventaRoutes);
app.use('/api/v1/devoluciones', devolucionRoutes);
app.use('/api/v1/apartados', apartadoRoutes);
app.use('/api/v1/pedidos', pedidoRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
// Aqui agregaremos los modulos:
// app.use('/api/v1/auth', authRoutes);
// app.use('/api/v1/usuarios', usuariosRoutes);
// app.use('/api/v1/productos', productosRoutes);
// app.use('/api/v1/inventario', inventarioRoutes);
// app.use('/api/v1/ventas', ventasRoutes);

// ==========================================
// MANEJO DE ERRORES
// ==========================================

app.use(notFound);
app.use(errorHandler);

export default app;

