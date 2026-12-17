import {
    findAllProviders,
    findProviderById,
    createProvider,
    updateProvider,
    updateProviderStatus,
    findProvidersSummary
} from '../repositories/proveedor.repository.js';

// ======================================================
// GENERAR ERROR
// ======================================================

const crearError = (mensaje, statusCode) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};

// ======================================================
// NORMALIZAR DATOS
// ======================================================

const normalizarProveedor = (datos) => {

    return {
        nombre: datos.nombre.trim(),
        contacto: datos.contacto?.trim() || null,
        telefono: datos.telefono?.trim() || null,
        correo: datos.correo?.trim().toLowerCase() || null,
        direccion: datos.direccion?.trim() || null,
        ciudad: datos.ciudad?.trim() || null,
        estado: datos.estado?.trim() || null
    };

};

// ======================================================
// LISTAR PROVEEDORES
// ======================================================

export const getProviders = async (filtros) => {

    return await findAllProviders(filtros);

};

// ======================================================
// OBTENER PROVEEDOR
// ======================================================

export const getProviderById = async (idProveedor) => {

    const proveedor = await findProviderById(idProveedor);

    if (!proveedor) {

        throw crearError(
            'Proveedor no encontrado',
            404
        );

    }

    return proveedor;

};

// ======================================================
// REGISTRAR PROVEEDOR
// ======================================================

export const registerProvider = async (datos) => {

    const proveedor = normalizarProveedor(datos);

    const idProveedor = await createProvider(proveedor);

    return await getProviderById(idProveedor);

};

// ======================================================
// ACTUALIZAR PROVEEDOR
// ======================================================

export const editProvider = async (
    idProveedor,
    datos
) => {

    await getProviderById(idProveedor);

    const proveedor = normalizarProveedor(datos);

    await updateProvider(
        idProveedor,
        proveedor
    );

    return await getProviderById(idProveedor);

};

// ======================================================
// ACTIVAR O DESACTIVAR PROVEEDOR
// ======================================================

export const changeProviderStatus = async (
    idProveedor,
    estadoRegistro
) => {

    const proveedor = await getProviderById(idProveedor);

    if (proveedor.estado_registro === estadoRegistro) {

        return proveedor;

    }

    await updateProviderStatus(
        idProveedor,
        estadoRegistro
    );

    return await getProviderById(idProveedor);

};

// ======================================================
// RESUMEN DE PROVEEDORES
// ======================================================

export const getProvidersSummary = async () => {

    return await findProvidersSummary();

};
