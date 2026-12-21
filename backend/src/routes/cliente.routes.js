import { Router } from 'express';
import direccionRoutes from './direccion.routes.js';

import * as clienteController
    from '../controllers/cliente.controller.js';

import {
    authenticate
} from '../middlewares/auth.middleware.js';

import {
    requirePermission
} from '../middlewares/permission.middleware.js';

import {
    validarId,
    validarFiltros,
    validarCliente,
    validarEstado
} from '../validators/cliente.validator.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(authenticate);
router.use(direccionRoutes);
// Consultar estadísticas
router.get(
    '/resumen',
    requirePermission('clientes.ver'),
    clienteController.resumen
);

// Listar clientes
router.get(
    '/',
    requirePermission('clientes.ver'),
    validarFiltros,
    clienteController.listar
);

// Consultar cliente
router.get(
    '/:id',
    requirePermission('clientes.ver'),
    validarId,
    clienteController.obtener
);

// Registrar cliente
router.post(
    '/',
    requirePermission('clientes.crear'),
    validarCliente,
    clienteController.crear
);

// Actualizar cliente
router.put(
    '/:id',
    requirePermission('clientes.editar'),
    validarId,
    validarCliente,
    clienteController.actualizar
);

// Activar o desactivar cliente
router.patch(
    '/:id/estado',
    requirePermission('clientes.estado'),
    validarId,
    validarEstado,
    clienteController.cambiarEstado
);

export default router;