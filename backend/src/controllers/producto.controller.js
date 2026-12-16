
import {
    getProducts,
    getProductById,
    registerProduct,
    editProduct,
    changeProductStatus
} from '../services/producto.service.js';

// Extraer campos permitidos
const obtenerDatosProducto = (body) => {

    return {

        id_categoria: body.id_categoria,
        id_marca: body.id_marca,
        nombre: body.nombre,
        modelo: body.modelo,
        descripcion: body.descripcion,
        genero: body.genero,
        precio_referencia: body.precio_referencia

    };

};

// Listar productos
export const listarProductos = async (
    req,
    res,
    next
) => {

    try {

        const filtros = {

            buscar: req.query.buscar?.trim() || '',

            id_categoria:
                req.query.id_categoria !== undefined
                    ? Number(req.query.id_categoria)
                    : undefined,

            id_marca:
                req.query.id_marca !== undefined
                    ? Number(req.query.id_marca)
                    : undefined,

            genero: req.query.genero,

            estado: req.query.estado,

            precio_min: req.query.precio_min,

            precio_max: req.query.precio_max,

            pagina: Number(
                req.query.pagina ?? 1
            ),

            limite: Number(
                req.query.limite ?? 10
            )

        };

        const resultado = await getProducts(
            filtros,
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: resultado.productos,

            paginacion: resultado.paginacion

        });

    } catch (error) {

        next(error);

    }

};

// Consultar producto
export const obtenerProducto = async (
    req,
    res,
    next
) => {

    try {

        const producto = await getProductById(
            Number(req.params.id),
            req.usuario
        );

        return res.status(200).json({

            success: true,

            data: producto

        });

    } catch (error) {

        next(error);

    }

};

// Registrar producto
export const crearProducto = async (
    req,
    res,
    next
) => {

    try {

        const producto = await registerProduct(
            obtenerDatosProducto(req.body)
        );

        return res.status(201).json({

            success: true,

            message: 'Producto registrado correctamente',

            data: producto

        });

    } catch (error) {

        next(error);

    }

};

// Actualizar producto
export const actualizarProducto = async (
    req,
    res,
    next
) => {

    try {

        const producto = await editProduct(

            Number(req.params.id),

            obtenerDatosProducto(req.body)

        );

        return res.status(200).json({

            success: true,

            message: 'Producto actualizado correctamente',

            data: producto

        });

    } catch (error) {

        next(error);

    }

};

// Cambiar estado
export const cambiarEstadoProducto = async (
    req,
    res,
    next
) => {

    try {

        const estado = req.body.estado;

        const producto = await changeProductStatus(
            Number(req.params.id),
            estado
        );

        const mensajes = {

            activo:
                'Producto activado correctamente',

            inactivo:
                'Producto desactivado correctamente',

            descontinuado:
                'Producto descontinuado correctamente'

        };

        return res.status(200).json({

            success: true,

            message: mensajes[estado],

            data: producto

        });

    } catch (error) {

        next(error);

    }

};
