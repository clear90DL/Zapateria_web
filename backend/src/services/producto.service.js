
import {
    findAllProducts,
    findProductById,
    findProductCategory,
    findProductBrand,
    createProduct,
    updateProduct,
    updateProductStatus
} from '../repositories/producto.repository.js';

// Crear errores de negocio
const crearError = (mensaje, statusCode) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};

// Verificar si es administrador
const esAdministrador = (usuario) => {

    return usuario.rol === 'Administrador';

};

// Normalizar texto opcional
const textoOpcional = (valor) => {

    if (valor === undefined || valor === null) {

        return null;

    }

    const texto = valor.trim();

    return texto || null;

};

// Normalizar información del producto
const normalizarProducto = (datos) => {

    return {

        id_categoria: Number(datos.id_categoria),

        id_marca: datos.id_marca == null
            ? null
            : Number(datos.id_marca),

        nombre: datos.nombre
            .trim()
            .replace(/\s+/g, ' '),

        modelo: textoOpcional(datos.modelo),

        descripcion: textoOpcional(
            datos.descripcion
        ),

        genero: datos.genero ?? 'unisex',

        precio_referencia: String(
            datos.precio_referencia ?? '0.00'
        )

    };

};

// Validar categoría y marca
const validarRelaciones = async (producto) => {

    const categoria = await findProductCategory(
        producto.id_categoria
    );

    if (!categoria) {

        throw crearError(
            'La categoría seleccionada no existe',
            404
        );

    }

    if (Number(categoria.estado) !== 1) {

        throw crearError(
            'La categoría seleccionada está inactiva',
            409
        );

    }

    if (producto.id_marca !== null) {

        const marca = await findProductBrand(
            producto.id_marca
        );

        if (!marca) {

            throw crearError(
                'La marca seleccionada no existe',
                404
            );

        }

        if (Number(marca.estado) !== 1) {

            throw crearError(
                'La marca seleccionada está inactiva',
                409
            );

        }

    }

};

// Listar productos
export const getProducts = async (
    filtros,
    usuario
) => {

    const administrador = esAdministrador(usuario);

    if (
        filtros.precio_min !== undefined &&
        filtros.precio_max !== undefined &&
        Number(filtros.precio_min) >
        Number(filtros.precio_max)
    ) {

        throw crearError(
            'El precio mínimo no puede superar al precio máximo',
            400
        );

    }

    return await findAllProducts({

        ...filtros,

        estado: administrador
            ? filtros.estado
            : 'activo',

        soloVisibles: !administrador

    });

};

// Consultar producto por ID
export const getProductById = async (
    idProducto,
    usuario
) => {

    const producto = await findProductById(
        idProducto,
        !esAdministrador(usuario)
    );

    if (!producto) {

        throw crearError(
            'Producto no encontrado',
            404
        );

    }

    return producto;

};

// Registrar producto
export const registerProduct = async (datos) => {

    const producto = normalizarProducto(datos);

    await validarRelaciones(producto);

    try {

        const idProducto = await createProduct(
            producto
        );

        return await findProductById(idProducto);

    } catch (error) {

        if (error.code === 'ER_NO_REFERENCED_ROW_2') {

            throw crearError(
                'La categoría o marca seleccionada ya no existe',
                409
            );

        }

        throw error;

    }

};

// Actualizar producto
export const editProduct = async (
    idProducto,
    datos
) => {

    const existente = await findProductById(
        idProducto
    );

    if (!existente) {

        throw crearError(
            'Producto no encontrado',
            404
        );

    }

    const producto = normalizarProducto(datos);

    await validarRelaciones(producto);

    try {

        await updateProduct(
            idProducto,
            producto
        );

        return await findProductById(idProducto);

    } catch (error) {

        if (error.code === 'ER_NO_REFERENCED_ROW_2') {

            throw crearError(
                'La categoría o marca seleccionada ya no existe',
                409
            );

        }

        throw error;

    }

};

// Cambiar estado
export const changeProductStatus = async (
    idProducto,
    estado
) => {

    const existente = await findProductById(
        idProducto
    );

    if (!existente) {

        throw crearError(
            'Producto no encontrado',
            404
        );

    }

    if (existente.estado === estado) {

        return existente;

    }

    // Verificar relaciones antes de reactivar
    if (estado === 'activo') {

        await validarRelaciones(existente);

    }

    await updateProductStatus(
        idProducto,
        estado
    );

    return await findProductById(idProducto);

};
