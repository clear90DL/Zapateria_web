import {
    findAllSizes,
    findSizeById,
    findSizeByValue,
    findSizeExceptId,
    createSize,
    updateSize,
    updateSizeStatus
} from '../repositories/talla.repository.js';


// Generar errores controlados
const crearError = (message, statusCode) => {

    return Object.assign(
        new Error(message),
        { statusCode }
    );

};


// Controlar registros duplicados
const controlarDuplicado = (error) => {

    if (error.code === 'ER_DUP_ENTRY') {

        throw crearError(
            'Ya existe esa talla en el sistema seleccionado',
            409
        );

    }

    throw error;

};


// Normalizar valor de talla
const normalizarValor = (valor) => {

    const resultado = valor.trim().toUpperCase();

    if (/^\d+(\.\d+)?$/.test(resultado)) {

        return String(Number(resultado));

    }

    return resultado;

};


// Listar tallas
export const getSizes = async (
    filtros,
    usuario
) => {

    const puedeGestionar = usuario.permisos.includes(
        'tallas.gestionar'
    );

    if (!puedeGestionar) {

        filtros = {
            ...filtros,
            estado: 1
        };

    }

    return await findAllSizes(filtros);

};


// Consultar talla por ID
export const getSizeById = async (
    idTalla,
    usuario
) => {

    const talla = await findSizeById(idTalla);

    if (!talla) {

        throw crearError(
            'Talla no encontrada',
            404
        );

    }

    const puedeGestionar = usuario.permisos.includes(
        'tallas.gestionar'
    );

    if (
        !puedeGestionar &&
        Number(talla.estado) !== 1
    ) {

        throw crearError(
            'Talla no encontrada',
            404
        );

    }

    return talla;

};


// Registrar talla
export const registerSize = async (datos) => {

    const valor = normalizarValor(datos.valor);

    const sistema = datos.sistema
        .trim()
        .toUpperCase();

    const existente = await findSizeByValue(
        sistema,
        valor
    );

    if (existente) {

        throw crearError(
            'Ya existe esa talla en el sistema seleccionado',
            409
        );

    }

    try {

        const idTalla = await createSize({

            valor,

            sistema,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findSizeById(idTalla);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Actualizar talla
export const editSize = async (
    idTalla,
    datos
) => {

    const talla = await findSizeById(idTalla);

    if (!talla) {

        throw crearError(
            'Talla no encontrada',
            404
        );

    }

    const valor = normalizarValor(datos.valor);

    const sistema = datos.sistema
        .trim()
        .toUpperCase();

    const duplicado = await findSizeExceptId(
        sistema,
        valor,
        idTalla
    );

    if (duplicado) {

        throw crearError(
            'Ya existe esa talla en el sistema seleccionado',
            409
        );

    }

    try {

        await updateSize(idTalla, {

            valor,

            sistema,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findSizeById(idTalla);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Activar o desactivar talla
export const changeSizeStatus = async (
    idTalla,
    estado
) => {

    const talla = await findSizeById(idTalla);

    if (!talla) {

        throw crearError(
            'Talla no encontrada',
            404
        );

    }

    if (Number(talla.estado) === Number(estado)) {

        return talla;

    }

    await updateSizeStatus(
        idTalla,
        estado
    );

    return await findSizeById(idTalla);

};