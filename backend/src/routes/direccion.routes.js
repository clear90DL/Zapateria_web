import { Router } from 'express';

import * as direccionController
    from '../controllers/direccion.controller.js';

import {
    requirePermission,
    requireRole
} from '../middlewares/permission.middleware.js';

import {
    validarIds,
    validarDireccion
} from '../validators/direccion.validator.js';

const router = Router();

// Registrar las operaciones de direcciones
const registrarRutas = (ruta, permisos) => {

    router.get(
        ruta,
        ...permisos,
        validarIds,
        direccionController.listar
    );

    router.post(
        ruta,
        ...permisos,
        validarIds,
        validarDireccion,
        direccionController.crear
    );

    router.get(
        `${ruta}/:idDireccion`,
        ...permisos,
        validarIds,
        direccionController.obtener
    );

    router.put(
        `${ruta}/:idDireccion`,
        ...permisos,
        validarIds,
        validarDireccion,
        direccionController.actualizar
    );

    router.patch(
        `${ruta}/:idDireccion/principal`,
        ...permisos,
        validarIds,
        direccionController.principal
    );

    router.delete(
        `${ruta}/:idDireccion`,
        ...permisos,
        validarIds,
        direccionController.eliminar
    );
};

// Rutas privadas del comprador
registrarRutas('/me/direcciones', [
    requireRole('Comprador'),
    requirePermission('perfil.propio')
]);

// Rutas administrativas
registrarRutas('/:idCliente/direcciones', [
    requireRole('Administrador', 'Vendedor'),
    requirePermission('clientes.direcciones')
]);

export default router;