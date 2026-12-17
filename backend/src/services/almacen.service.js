import {
    findAllAlmacenes,
    findAlmacenById,
    findAlmacenByNombre,
    createAlmacen,
    updateAlmacen,
    updateAlmacenEstado
} from '../repositories/almacen.repository.js';


// Crear error personalizado
const crearError = (mensaje, statusCode) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};


// Listar almacenes
export const getAlmacenes = async (
    filtros,
    puedeGestionar
) => {

    // Los vendedores solo consultan almacenes activos
    if (!puedeGestionar) {

        filtros = {
            ...filtros,
            estado: 1
        };

    }

    return await findAllAlmacenes(filtros);

};


// Obtener almacén por ID
export const getAlmacenById = async (
    id,
    puedeGestionar = false
) => {

    const almacen = await findAlmacenById(id);

    if (!almacen) {

        throw crearError(
            'Almacén no encontrado',
            404
        );

    }

    if (
        !puedeGestionar &&
        Number(almacen.estado) !== 1
    ) {

        throw crearError(
            'Almacén no encontrado',
            404
        );

    }

    return almacen;

};


// Registrar almacén
export const registerAlmacen = async (datos) => {

    const nombre = datos.nombre.trim();

    const ubicacion = datos.ubicacion?.trim() || null;

    const existente = await findAlmacenByNombre(nombre);

    if (existente) {

        throw crearError(
            'Ya existe un almacén con ese nombre',
            409
        );

    }

    try {

        const id = await createAlmacen({
            nombre,
            ubicacion
        });

        return await findAlmacenById(id);

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            throw crearError(
                'Ya existe un almacén con ese nombre',
                409
            );

        }

        throw error;

    }

};


// Actualizar almacén
export const editAlmacen = async (id, datos) => {

    await getAlmacenById(id, true);

    const nombre = datos.nombre.trim();

    const ubicacion = datos.ubicacion?.trim() || null;

    const existente = await findAlmacenByNombre(
        nombre,
        id
    );

    if (existente) {

        throw crearError(
            'Ya existe otro almacén con ese nombre',
            409
        );

    }

    try {

        await updateAlmacen(id, {
            nombre,
            ubicacion
        });

        return await findAlmacenById(id);

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            throw crearError(
                'Ya existe otro almacén con ese nombre',
                409
            );

        }

        throw error;

    }

};


// Cambiar estado del almacén
export const changeAlmacenEstado = async (
    id,
    estado
) => {

    await updateAlmacenEstado(id, estado);

    return await findAlmacenById(id);

};