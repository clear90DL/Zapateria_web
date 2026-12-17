
import {
    getProviders,
    getProviderById,
    registerProvider,
    editProvider,
    changeProviderStatus,
    getProvidersSummary
} from '../services/proveedor.service.js';

// ======================================================
// LISTAR PROVEEDORES
// ======================================================

export const listarProveedores = async (
    req,
    res,
    next
) => {

    try {

        const resultado = await getProviders({

            buscar: req.query.buscar?.trim() || '',

            estado_registro: req.query.estado_registro,

            ciudad: req.query.ciudad?.trim(),

            estado: req.query.estado?.trim(),

            pagina: Number(req.query.pagina || 1),

            limite: Number(req.query.limite || 10)

        });

        return res.status(200).json({
            success: true,
            data: resultado.proveedores,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};

// ======================================================
// OBTENER PROVEEDOR
// ======================================================

export const obtenerProveedor = async (
    req,
    res,
    next
) => {

    try {

        const proveedor = await getProviderById(
            Number(req.params.id)
        );

        return res.status(200).json({
            success: true,
            data: proveedor
        });

    } catch (error) {

        next(error);

    }

};

// ======================================================
// REGISTRAR PROVEEDOR
// ======================================================

export const crearProveedor = async (
    req,
    res,
    next
) => {

    try {

        const proveedor = await registerProvider(
            req.body
        );

        return res.status(201).json({
            success: true,
            message: 'Proveedor registrado correctamente',
            data: proveedor
        });

    } catch (error) {

        next(error);

    }

};

// ======================================================
// ACTUALIZAR PROVEEDOR
// ======================================================

export const actualizarProveedor = async (
    req,
    res,
    next
) => {

    try {

        const proveedor = await editProvider(
            Number(req.params.id),
            req.body
        );

        return res.status(200).json({
            success: true,
            message: 'Proveedor actualizado correctamente',
            data: proveedor
        });

    } catch (error) {

        next(error);

    }

};

// ======================================================
// CAMBIAR ESTADO
// ======================================================

export const cambiarEstadoProveedor = async (
    req,
    res,
    next
) => {

    try {

        const proveedor = await changeProviderStatus(
            Number(req.params.id),
            req.body.estado_registro
        );

        const mensaje =
            req.body.estado_registro === 'activo'
                ? 'Proveedor activado correctamente'
                : 'Proveedor desactivado correctamente';

        return res.status(200).json({
            success: true,
            message: mensaje,
            data: proveedor
        });

    } catch (error) {

        next(error);

    }

};

// ======================================================
// RESUMEN
// ======================================================

export const obtenerResumenProveedores = async (
    req,
    res,
    next
) => {

    try {

        const resumen = await getProvidersSummary();

        return res.status(200).json({
            success: true,
            data: resumen
        });

    } catch (error) {

        next(error);

    }

};
