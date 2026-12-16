import {
    findAllCategories,
    findCategoryById,
    findCategoryByName,
    findCategoryNameExceptId,
    createCategory,
    updateCategory,
    updateCategoryStatus
} from '../repositories/categoria.repository.js';


// Generar errores controlados
const crearError = (message, statusCode) => {

    return Object.assign(
        new Error(message),
        { statusCode }
    );

};


// Controlar nombres duplicados en MySQL
const controlarDuplicado = (error) => {

    if (error.code === 'ER_DUP_ENTRY') {

        throw crearError(
            'Ya existe una categoría con ese nombre',
            409
        );

    }

    throw error;

};


// Listar categorías
export const getCategories = async (
    filtros,
    usuario
) => {

    const puedeGestionar = usuario.permisos.includes(
        'categorias.gestionar'
    );

    // Los usuarios sin permiso de gestión
    // únicamente pueden consultar categorías activas
    if (!puedeGestionar) {

        filtros = {
            ...filtros,
            estado: 1
        };

    }

    return await findAllCategories(filtros);

};


// Consultar categoría por ID
export const getCategoryById = async (
    idCategoria,
    usuario
) => {

    const categoria = await findCategoryById(
        idCategoria
    );

    if (!categoria) {

        throw crearError(
            'Categoría no encontrada',
            404
        );

    }

    const puedeGestionar = usuario.permisos.includes(
        'categorias.gestionar'
    );

    if (
        !puedeGestionar &&
        Number(categoria.estado) !== 1
    ) {

        throw crearError(
            'Categoría no encontrada',
            404
        );

    }

    return categoria;

};


// Registrar categoría
export const registerCategory = async (datos) => {

    const nombre = datos.nombre.trim();

    const existente = await findCategoryByName(
        nombre
    );

    if (existente) {

        throw crearError(
            'Ya existe una categoría con ese nombre',
            409
        );

    }

    try {

        const idCategoria = await createCategory({

            nombre,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findCategoryById(idCategoria);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Actualizar categoría
export const editCategory = async (
    idCategoria,
    datos
) => {

    const categoria = await findCategoryById(
        idCategoria
    );

    if (!categoria) {

        throw crearError(
            'Categoría no encontrada',
            404
        );

    }

    const nombre = datos.nombre.trim();

    const duplicado = await findCategoryNameExceptId(
        nombre,
        idCategoria
    );

    if (duplicado) {

        throw crearError(
            'Ya existe una categoría con ese nombre',
            409
        );

    }

    try {

        await updateCategory(idCategoria, {

            nombre,

            descripcion:
                datos.descripcion?.trim() || null

        });

        return await findCategoryById(idCategoria);

    } catch (error) {

        controlarDuplicado(error);

    }

};


// Activar o desactivar categoría
export const changeCategoryStatus = async (
    idCategoria,
    estado
) => {

    const categoria = await findCategoryById(
        idCategoria
    );

    if (!categoria) {

        throw crearError(
            'Categoría no encontrada',
            404
        );

    }

    // Evitar actualizaciones innecesarias
    if (Number(categoria.estado) === Number(estado)) {

        return categoria;

    }

    await updateCategoryStatus(
        idCategoria,
        estado
    );

    return await findCategoryById(idCategoria);

};