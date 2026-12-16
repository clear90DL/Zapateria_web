import {
    findAllBrands,
    findBrandById,
    findBrandByName,
    findBrandNameExceptId,
    createBrand,
    updateBrand,
    updateBrandStatus
} from '../repositories/marca.repository.js';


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
            'Ya existe una marca con ese nombre',
            409
        );

    }

    throw error;

};


// Listar marcas
export const getBrands = async (
    filtros,
    usuario
) => {

    const puedeGestionar = usuario.permisos.includes(
        'marcas.gestionar'
    );

    // Los usuarios sin permiso de gestión
    // solamente pueden consultar marcas activas
    if (!puedeGestionar) {

        filtros = {
            ...filtros,
            estado: 1
        };

    }

    return await findAllBrands(filtros);

};


// Consultar marca por ID
export const getBrandById = async (
    idMarca,
    usuario
) => {

    const marca = await findBrandById(idMarca);

    if (!marca) {

        throw crearError(
            'Marca no encontrada',
            404
        );

    }

    const puedeGestionar = usuario.permisos.includes(
        'marcas.gestionar'
    );

    if (
        !puedeGestionar &&
        Number(marca.estado) !== 1
    ) {

        throw crearError(
            'Marca no encontrada',
            404
        );

    }

    return marca;

};


// Registrar marca
export const registerBrand = async (datos) => {

    const nombre = datos.nombre.trim();

    const existente = await findBrandByName(
        nombre
    );

    if (existente) {

        throw crearError(
            'Ya existe una marca con ese nombre',
            409
        );

    }

    try {

        const idMarca = await createBrand({

            nombre,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findBrandById(idMarca);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Actualizar marca
export const editBrand = async (
    idMarca,
    datos
) => {

    const marca = await findBrandById(idMarca);

    if (!marca) {

        throw crearError(
            'Marca no encontrada',
            404
        );

    }

    const nombre = datos.nombre.trim();

    const duplicado = await findBrandNameExceptId(
        nombre,
        idMarca
    );

    if (duplicado) {

        throw crearError(
            'Ya existe una marca con ese nombre',
            409
        );

    }

    try {

        await updateBrand(idMarca, {

            nombre,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findBrandById(idMarca);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Activar o desactivar marca
export const changeBrandStatus = async (
    idMarca,
    estado
) => {

    const marca = await findBrandById(idMarca);

    if (!marca) {

        throw crearError(
            'Marca no encontrada',
            404
        );

    }

    // Evitar actualizaciones innecesarias
    if (Number(marca.estado) === Number(estado)) {

        return marca;

    }

    await updateBrandStatus(
        idMarca,
        estado
    );

    return await findBrandById(idMarca);

};