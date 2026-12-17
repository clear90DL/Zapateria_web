import {
    getAlmacenes,
    getAlmacenById,
    registerAlmacen,
    editAlmacen,
    changeAlmacenEstado
} from '../services/almacen.service.js';


// Verificar permiso de gestión
const puedeGestionarAlmacenes = (req) => {

    return req.usuario.permisos.includes(
        'almacenes.gestionar'
    );

};


// Listar almacenes
export const listarAlmacenes = async (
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

            pagina: Number(req.query.pagina || 1),

            limite: Number(req.query.limite || 10)

        };

        const resultado = await getAlmacenes(
            filtros,
            puedeGestionarAlmacenes(req)
        );

        res.status(200).json({
            success: true,
            data: resultado.almacenes,
            paginacion: resultado.paginacion
        });

    } catch (error) {

        next(error);

    }

};


// Obtener almacén por ID
export const obtenerAlmacen = async (
    req,
    res,
    next
) => {

    try {

        const almacen = await getAlmacenById(
            Number(req.params.id),
            puedeGestionarAlmacenes(req)
        );

        res.status(200).json({
            success: true,
            data: almacen
        });

    } catch (error) {

        next(error);

    }

};


// Registrar almacén
export const crearAlmacen = async (
    req,
    res,
    next
) => {

    try {

        const almacen = await registerAlmacen({
            nombre: req.body.nombre,
            ubicacion: req.body.ubicacion
        });

        res.status(201).json({
            success: true,
            message: 'Almacén registrado correctamente',
            data: almacen
        });

    } catch (error) {

        next(error);

    }

};


// Actualizar almacén
export const actualizarAlmacen = async (
    req,
    res,
    next
) => {

    try {

        const almacen = await editAlmacen(
            Number(req.params.id),
            {
                nombre: req.body.nombre,
                ubicacion: req.body.ubicacion
            }
        );

        res.status(200).json({
            success: true,
            message: 'Almacén actualizado correctamente',
            data: almacen
        });

    } catch (error) {

        next(error);

    }

};


// Cambiar estado
export const cambiarEstadoAlmacen = async (
    req,
    res,
    next
) => {

    try {

        const estado = Number(req.body.estado);

        const almacen = await changeAlmacenEstado(
            Number(req.params.id),
            estado
        );

        res.status(200).json({
            success: true,
            message: estado === 1
                ? 'Almacén activado correctamente'
                : 'Almacén desactivado correctamente',
            data: almacen
        });

    } catch (error) {

        next(error);

    }

};