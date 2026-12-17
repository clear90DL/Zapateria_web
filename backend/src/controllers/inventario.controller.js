import * as inventarioService
    from '../services/inventario.service.js';

// Listar inventario
export const listarInventario = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await inventarioService.getInventory({
                buscar: req.query.buscar || '',

                id_almacen: req.query.id_almacen
                    ? Number(req.query.id_almacen)
                    : undefined,

                id_producto: req.query.id_producto
                    ? Number(req.query.id_producto)
                    : undefined,

                id_variante: req.query.id_variante
                    ? Number(req.query.id_variante)
                    : undefined,

                estado_stock: req.query.estado_stock,

                pagina: Number(req.query.pagina || 1),
                limite: Number(req.query.limite || 10)
            });

        res.json({
            success: true,
            data: resultado.inventario,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};

// Obtener inventario
export const obtenerInventario = async (
    req,
    res,
    next
) => {

    try {

        const inventario =
            await inventarioService.getInventoryById(
                Number(req.params.id)
            );

        res.json({
            success: true,
            data: inventario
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

        const resumen =
            await inventarioService.getSummary();

        res.json({
            success: true,
            data: resumen
        });

    } catch (error) {

        next(error);

    }

};

// Registrar inventario
export const registrarInventario = async (
    req,
    res,
    next
) => {

    try {

        const inventario =
            await inventarioService.registerInventory(
                req.body,
                req.usuario.id_usuario
            );

        res.status(201).json({
            success: true,
            message: 'Inventario registrado correctamente',
            data: inventario
        });

    } catch (error) {

        next(error);

    }

};

// Ajustar existencias
export const ajustarInventario = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await inventarioService.adjustStock(
                Number(req.params.id),
                req.body,
                req.usuario.id_usuario
            );

        res.json({
            success: true,
            message: 'Inventario ajustado correctamente',
            data: resultado
        });

    } catch (error) {

        next(error);

    }

};

// Actualizar stock mínimo
export const actualizarStockMinimo = async (
    req,
    res,
    next
) => {

    try {

        const inventario =
            await inventarioService.changeMinimumStock(
                Number(req.params.id),
                req.body.stock_minimo
            );

        res.json({
            success: true,
            message: 'Stock mínimo actualizado correctamente',
            data: inventario
        });

    } catch (error) {

        next(error);

    }

};

// Consultar movimientos
export const listarMovimientos = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await inventarioService.getMovements({

                id_inventario: req.query.id_inventario
                    ? Number(req.query.id_inventario)
                    : undefined,

                pagina: Number(req.query.pagina || 1),
                limite: Number(req.query.limite || 10)

            });

        res.json({
            success: true,
            data: resultado.movimientos,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};