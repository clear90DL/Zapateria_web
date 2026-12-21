import * as direccionService
    from '../services/direccion.service.js';

// Determinar el cliente según la ruta utilizada
const obtenerCriterio = (req) => {

    // Ruta administrativa
    if (req.params.idCliente !== undefined) {

        return {
            idCliente: Number(req.params.idCliente)
        };
    }

    // Ruta privada del comprador
    return {
        idUsuario: req.usuario.id_usuario
    };
};

// Listar direcciones
export const listar = async (req, res, next) => {

    try {

        const direcciones =
            await direccionService.listarDirecciones(
                obtenerCriterio(req)
            );

        res.status(200).json({
            success: true,
            total: direcciones.length,
            data: direcciones
        });

    } catch (error) {
        next(error);
    }
};

// Obtener dirección
export const obtener = async (req, res, next) => {

    try {

        const direccion =
            await direccionService.obtenerDireccion(
                obtenerCriterio(req),
                Number(req.params.idDireccion)
            );

        res.status(200).json({
            success: true,
            data: direccion
        });

    } catch (error) {
        next(error);
    }
};

// Registrar dirección
export const crear = async (req, res, next) => {

    try {

        const direccion =
            await direccionService.registrarDireccion(
                obtenerCriterio(req),
                req.datosDireccion
            );

        res.status(201).json({
            success: true,
            message: 'Dirección registrada correctamente',
            data: direccion
        });

    } catch (error) {
        next(error);
    }
};

// Actualizar dirección
export const actualizar = async (req, res, next) => {

    try {

        const direccion =
            await direccionService.actualizarDireccion(
                obtenerCriterio(req),
                Number(req.params.idDireccion),
                req.datosDireccion
            );

        res.status(200).json({
            success: true,
            message: 'Dirección actualizada correctamente',
            data: direccion
        });

    } catch (error) {
        next(error);
    }
};

// Cambiar dirección principal
export const principal = async (req, res, next) => {

    try {

        const direccion =
            await direccionService.establecerPrincipal(
                obtenerCriterio(req),
                Number(req.params.idDireccion)
            );

        res.status(200).json({
            success: true,
            message: 'Dirección principal establecida correctamente',
            data: direccion
        });

    } catch (error) {
        next(error);
    }
};

// Eliminar dirección
export const eliminar = async (req, res, next) => {

    try {

        const resultado =
            await direccionService.eliminarDireccion(
                obtenerCriterio(req),
                Number(req.params.idDireccion)
            );

        res.status(200).json({
            success: true,
            message: 'Dirección eliminada correctamente',
            data: resultado
        });

    } catch (error) {
        next(error);
    }
};