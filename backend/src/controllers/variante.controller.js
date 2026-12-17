import * as varianteService
    from '../services/variante.service.js';

// Convertir filtros de consulta
const obtenerFiltros = (query) => ({

    buscar: query.buscar || '',

    id_producto: query.id_producto !== undefined
        ? Number(query.id_producto)
        : undefined,

    id_talla: query.id_talla !== undefined
        ? Number(query.id_talla)
        : undefined,

    id_color: query.id_color !== undefined
        ? Number(query.id_color)
        : undefined,

    estado: query.estado,

    pagina: Number(query.pagina ?? 1),

    limite: Number(query.limite ?? 10)

});

// Listar variantes
export const listarVariantes = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await varianteService.getVariants(
                obtenerFiltros(req.query),
                req.usuario
            );

        res.json({
            success: true,
            data: resultado.variantes,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }
};

// Listar variantes de un producto
export const listarVariantesProducto = async (
    req,
    res,
    next
) => {

    try {

        const resultado =
            await varianteService.getVariants(
                {
                    ...obtenerFiltros(req.query),
                    id_producto: Number(req.params.id)
                },
                req.usuario
            );

        res.json({
            success: true,
            data: resultado.variantes,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }
};

// Consultar variante
export const obtenerVariante = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.getVariantById(
                Number(req.params.id),
                req.usuario
            );

        res.json({
            success: true,
            data: variante
        });

    } catch (error) {

        next(error);

    }
};

// Buscar por SKU
export const obtenerVarianteSku = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.getVariantBySku(
                req.params.sku,
                req.usuario
            );

        res.json({
            success: true,
            data: variante
        });

    } catch (error) {

        next(error);

    }
};

// Buscar por código de barras
export const obtenerVarianteCodigo = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.getVariantByBarcode(
                req.params.codigo,
                req.usuario
            );

        res.json({
            success: true,
            data: variante
        });

    } catch (error) {

        next(error);

    }
};

// Registrar variante
export const crearVariante = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.registerVariant(
                req.body
            );

        res.status(201).json({
            success: true,
            message: 'Variante registrada correctamente',
            data: variante
        });

    } catch (error) {

        next(error);

    }
};

// Actualizar variante
export const actualizarVariante = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.editVariant(
                Number(req.params.id),
                req.body
            );

        res.json({
            success: true,
            message: 'Variante actualizada correctamente',
            data: variante
        });

    } catch (error) {

        next(error);

    }
};

// Actualizar estado
export const cambiarEstadoVariante = async (
    req,
    res,
    next
) => {

    try {

        const variante =
            await varianteService.changeVariantStatus(
                Number(req.params.id),
                req.body.estado
            );

        res.json({
            success: true,

            message: req.body.estado === 'activo'
                ? 'Variante activada correctamente'
                : 'Variante desactivada correctamente',

            data: variante
        });

    } catch (error) {

        next(error);

    }
};