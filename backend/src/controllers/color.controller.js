
import {
    getColors,
    getColorById,
    registerColor,
    editColor,
    changeColorStatus
} from '../services/color.service.js';

// Listar colores
export const listarColores = async (
    req,
    res,
    next
) => {

    try {

        const filtros = {

            buscar: req.query.buscar?.trim() || '',

            estado: req.query.estado !== undefined
                ? Number(req.query.estado)
                : undefined,

            pagina: Number(req.query.pagina ?? 1),

            limite: Number(req.query.limite ?? 10)

        };

        const resultado = await getColors(
            filtros,
            req.usuario
        );

        return res.status(200).json({
            success: true,
            data: resultado.colores,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};

// Consultar color
export const obtenerColor = async (
    req,
    res,
    next
) => {

    try {

        const color = await getColorById(
            Number(req.params.id),
            req.usuario
        );

        return res.status(200).json({
            success: true,
            data: color
        });

    } catch (error) {

        next(error);

    }

};

// Registrar color
export const crearColor = async (
    req,
    res,
    next
) => {

    try {

        const color = await registerColor({
            nombre: req.body.nombre,
            codigo_hex: req.body.codigo_hex
        });

        return res.status(201).json({
            success: true,
            message: 'Color registrado correctamente',
            data: color
        });

    } catch (error) {

        next(error);

    }

};

// Actualizar color
export const actualizarColor = async (
    req,
    res,
    next
) => {

    try {

        const color = await editColor(
            Number(req.params.id),
            {
                nombre: req.body.nombre,
                codigo_hex: req.body.codigo_hex
            }
        );

        return res.status(200).json({
            success: true,
            message: 'Color actualizado correctamente',
            data: color
        });

    } catch (error) {

        next(error);

    }

};

// Cambiar estado
export const cambiarEstadoColor = async (
    req,
    res,
    next
) => {

    try {

        const estado = Number(req.body.estado);

        const color = await changeColorStatus(
            Number(req.params.id),
            estado
        );

        return res.status(200).json({
            success: true,

            message: estado === 1
                ? 'Color activado correctamente'
                : 'Color desactivado correctamente',

            data: color
        });

    } catch (error) {

        next(error);

    }

};
