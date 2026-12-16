
import {
    findAllColors,
    findColorById,
    findColorByName,
    findColorNameExceptId,
    createColor,
    updateColor,
    updateColorStatus
} from '../repositories/color.repository.js';

// Generar errores de negocio
const crearError = (mensaje, statusCode) => {

    const error = new Error(mensaje);
    error.statusCode = statusCode;

    return error;

};

// Verificar permiso de administración
const puedeGestionarColores = (usuario) => {

    return usuario.permisos?.includes(
        'colores.gestionar'
    ) === true;

};

// Normalizar datos
const normalizarColor = (datos) => {

    return {
        nombre: datos.nombre.trim().replace(/\s+/g, ' '),

        codigo_hex: datos.codigo_hex
            ? datos.codigo_hex.trim().toUpperCase()
            : null
    };

};

// Listar colores
export const getColors = async (
    filtros,
    usuario
) => {

    const puedeGestionar = puedeGestionarColores(usuario);

    return await findAllColors({
        ...filtros,

        estado: puedeGestionar
            ? filtros.estado
            : 1
    });

};

// Consultar color por ID
export const getColorById = async (
    idColor,
    usuario
) => {

    const color = await findColorById(idColor);

    if (!color) {

        throw crearError(
            'Color no encontrado',
            404
        );

    }

    if (
        !puedeGestionarColores(usuario) &&
        Number(color.estado) !== 1
    ) {

        throw crearError(
            'Color no encontrado',
            404
        );

    }

    return color;

};

// Registrar color
export const registerColor = async (datos) => {

    const color = normalizarColor(datos);

    const existente = await findColorByName(
        color.nombre
    );

    if (existente) {

        throw crearError(
            'Ya existe un color con ese nombre',
            409
        );

    }

    try {

        const idColor = await createColor(color);

        return await findColorById(idColor);

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            throw crearError(
                'Ya existe un color con ese nombre',
                409
            );

        }

        throw error;

    }

};

// Actualizar color
export const editColor = async (
    idColor,
    datos
) => {

    const existente = await findColorById(idColor);

    if (!existente) {

        throw crearError(
            'Color no encontrado',
            404
        );

    }

    const color = normalizarColor(datos);

    const duplicado = await findColorNameExceptId(
        color.nombre,
        idColor
    );

    if (duplicado) {

        throw crearError(
            'Ya existe otro color con ese nombre',
            409
        );

    }

    try {

        await updateColor(idColor, color);

        return await findColorById(idColor);

    } catch (error) {

        if (error.code === 'ER_DUP_ENTRY') {

            throw crearError(
                'Ya existe otro color con ese nombre',
                409
            );

        }

        throw error;

    }

};

// Cambiar estado
export const changeColorStatus = async (
    idColor,
    estado
) => {

    const existente = await findColorById(idColor);

    if (!existente) {

        throw crearError(
            'Color no encontrado',
            404
        );

    }

    if (Number(existente.estado) === estado) {

        return existente;

    }

    await updateColorStatus(
        idColor,
        estado
    );

    return await findColorById(idColor);

};
