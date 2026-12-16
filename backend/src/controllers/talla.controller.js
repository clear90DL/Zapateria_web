import {
    getSizes,
    getSizeById,
    registerSize,
    editSize,
    changeSizeStatus
} from '../services/talla.service.js';


// Listar tallas
export const listarTallas = async (
    req,
    res,
    next
) => {

    try {

        const filtros = {

            buscar: (req.query.buscar || '').trim(),

            sistema: req.query.sistema,

            estado:
                req.query.estado !== undefined
                    ? Number(req.query.estado)
                    : undefined,

            pagina: Number(req.query.pagina || 1),

            limite: Number(req.query.limite || 10)

        };

        const resultado = await getSizes(
            filtros,
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: resultado.tallas,

            paginacion: resultado.paginacion

        });

    } catch (error) {

        next(error);

    }

};


// Consultar talla por ID
export const obtenerTalla = async (
    req,
    res,
    next
) => {

    try {

        const talla = await getSizeById(
            Number(req.params.id),
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: talla

        });

    } catch (error) {

        next(error);

    }

};


// Registrar talla
export const crearTalla = async (
    req,
    res,
    next
) => {

    try {

        const talla = await registerSize({

            valor: req.body.valor,

            sistema: req.body.sistema,

            descripcion: req.body.descripcion

        });

        return res.status(201).json({

            success: true,

            message: 'Talla registrada correctamente',

            data: talla

        });

    } catch (error) {

        next(error);

    }

};


// Actualizar talla
export const actualizarTalla = async (
    req,
    res,
    next
) => {

    try {

        const talla = await editSize(

            Number(req.params.id),

            {
                valor: req.body.valor,
                sistema: req.body.sistema,
                descripcion: req.body.descripcion
            }

        );

        return res.status(200).json({

            success: true,

            message: 'Talla actualizada correctamente',

            data: talla

        });

    } catch (error) {

        next(error);

    }

};


// Activar o desactivar talla
export const cambiarEstadoTalla = async (
    req,
    res,
    next
) => {

    try {

        const talla = await changeSizeStatus(

            Number(req.params.id),

            req.body.estado

        );

        return res.status(200).json({

            success: true,

            message: Number(talla.estado) === 1
                ? 'Talla activada correctamente'
                : 'Talla desactivada correctamente',

            data: talla

        });

    } catch (error) {

        next(error);

    }

};