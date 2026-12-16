import {
    getCategories,
    getCategoryById,
    registerCategory,
    editCategory,
    changeCategoryStatus
} from '../services/categoria.service.js';


// Listar categorías
export const listarCategorias = async (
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

        const resultado = await getCategories(
            filtros,
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: resultado.categorias,

            paginacion: resultado.paginacion

        });

    } catch (error) {

        next(error);

    }

};


// Consultar categoría
export const obtenerCategoria = async (
    req,
    res,
    next
) => {

    try {

        const categoria = await getCategoryById(
            Number(req.params.id),
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: categoria

        });

    } catch (error) {

        next(error);

    }

};


// Registrar categoría
export const crearCategoria = async (
    req,
    res,
    next
) => {

    try {

        const categoria = await registerCategory({

            nombre: req.body.nombre,

            descripcion: req.body.descripcion

        });

        return res.status(201).json({

            success: true,

            message: 'Categoría registrada correctamente',

            data: categoria

        });

    } catch (error) {

        next(error);

    }

};


// Actualizar categoría
export const actualizarCategoria = async (
    req,
    res,
    next
) => {

    try {

        const categoria = await editCategory(

            Number(req.params.id),

            {
                nombre: req.body.nombre,
                descripcion: req.body.descripcion
            }

        );

        return res.status(200).json({

            success: true,

            message: 'Categoría actualizada correctamente',

            data: categoria

        });

    } catch (error) {

        next(error);

    }

};


// Cambiar estado
export const cambiarEstadoCategoria = async (
    req,
    res,
    next
) => {

    try {

        const categoria = await changeCategoryStatus(

            Number(req.params.id),

            req.body.estado

        );

        return res.status(200).json({

            success: true,

            message: Number(categoria.estado) === 1
                ? 'Categoría activada correctamente'
                : 'Categoría desactivada correctamente',

            data: categoria

        });

    } catch (error) {

        next(error);

    }

};