import {
    getBrands,
    getBrandById,
    registerBrand,
    editBrand,
    changeBrandStatus
} from '../services/marca.service.js';


// Listar marcas
export const listarMarcas = async (
    req,
    res,
    next
) => {

    try {

        const filtros = {

            buscar: req.query.buscar || '',

            estado:
                req.query.estado !== undefined
                    ? Number(req.query.estado)
                    : undefined,

            pagina: Number(req.query.pagina || 1),

            limite: Number(req.query.limite || 10)

        };

        const resultado = await getBrands(
            filtros,
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: resultado.marcas,

            paginacion: resultado.paginacion

        });

    } catch (error) {

        next(error);

    }

};


// Consultar marca por ID
export const obtenerMarca = async (
    req,
    res,
    next
) => {

    try {

        const marca = await getBrandById(
            Number(req.params.id),
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: marca

        });

    } catch (error) {

        next(error);

    }

};


// Registrar marca
export const crearMarca = async (
    req,
    res,
    next
) => {

    try {

        const marca = await registerBrand({

            nombre: req.body.nombre,

            descripcion: req.body.descripcion

        });

        return res.status(201).json({

            success: true,

            message: 'Marca registrada correctamente',

            data: marca

        });

    } catch (error) {

        next(error);

    }

};


// Actualizar marca
export const actualizarMarca = async (
    req,
    res,
    next
) => {

    try {

        const marca = await editBrand(

            Number(req.params.id),

            {
                nombre: req.body.nombre,
                descripcion: req.body.descripcion
            }

        );

        return res.status(200).json({

            success: true,

            message: 'Marca actualizada correctamente',

            data: marca

        });

    } catch (error) {

        next(error);

    }

};


// Activar o desactivar marca
export const cambiarEstadoMarca = async (
    req,
    res,
    next
) => {

    try {

        const marca = await changeBrandStatus(

            Number(req.params.id),

            req.body.estado

        );

        return res.status(200).json({

            success: true,

            message: Number(marca.estado) === 1
                ? 'Marca activada correctamente'
                : 'Marca desactivada correctamente',

            data: marca

        });

    } catch (error) {

        next(error);

    }

};