import {
    getCompras,
    getCompra,
    registerCompra,
    recibirCompra,
    cancelarCompra,
    resumenCompras
} from '../services/compra.service.js';

// Listar compras
export const listarCompras = async (
    req,
    res,
    next
) => {

    try {

        const resultado = await getCompras({

            buscar: req.query.buscar || '',

            estado: req.query.estado,

            id_proveedor: req.query.id_proveedor
                ? Number(req.query.id_proveedor)
                : undefined,

            id_almacen: req.query.id_almacen
                ? Number(req.query.id_almacen)
                : undefined,

            fecha_inicio: req.query.fecha_inicio,

            fecha_fin: req.query.fecha_fin,

            pagina: Number(req.query.pagina || 1),

            limite: Number(req.query.limite || 10)

        });

        res.json({
            success: true,
            data: resultado.compras,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};

// Obtener compra
export const obtenerCompra = async (
    req,
    res,
    next
) => {

    try {

        const compra = await getCompra(
            Number(req.params.id)
        );

        res.json({
            success: true,
            data: compra
        });

    } catch (error) {

        next(error);

    }

};

// Registrar compra
export const crearCompra = async (
    req,
    res,
    next
) => {

    try {

        const compra = await registerCompra(
            req.body,
            req.usuario.id_usuario
        );

        res.status(201).json({
            success: true,
            message: 'Compra registrada correctamente',
            data: compra
        });

    } catch (error) {

        next(error);

    }

};

// Recibir mercancía
export const recibirMercancia = async (
    req,
    res,
    next
) => {

    try {

        const compra = await recibirCompra(
            Number(req.params.id),
            req.usuario.id_usuario
        );

        res.json({
            success: true,
            message: 'Mercancía recibida correctamente',
            data: compra
        });

    } catch (error) {

        next(error);

    }

};

// Cancelar compra
export const cancelarCompraController = async (
    req,
    res,
    next
) => {

    try {

        const compra = await cancelarCompra(
            Number(req.params.id)
        );

        res.json({
            success: true,
            message: 'Compra cancelada correctamente',
            data: compra
        });

    } catch (error) {

        next(error);

    }

};

// Resumen
export const obtenerResumen = async (
    req,
    res,
    next
) => {

    try {

        const resumen = await resumenCompras();

        res.json({
            success: true,
            data: resumen
        });

    } catch (error) {

        next(error);

    }

};