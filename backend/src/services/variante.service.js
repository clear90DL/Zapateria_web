import pool from '../config/database.js';

import * as varianteRepository
    from '../repositories/variante.repository.js';

const crearError = (mensaje, statusCode = 400) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;
};

// Determinar si el usuario es administrador
const esAdministrador = (usuario) => {

    return usuario.rol === 'Administrador';
};

// Proteger el costo de adquisición
const protegerVariante = (variante, usuario) => {

    if (!variante) {
        return null;
    }

    if (esAdministrador(usuario)) {
        return variante;
    }

    const {
        costo,
        ...datosPublicos
    } = variante;

    return datosPublicos;
};

// Administrar transacciones
const ejecutarTransaccion = async (operacion) => {

    const connection = await pool.getConnection();

    try {

        await connection.beginTransaction();

        const resultado = await operacion(connection);

        await connection.commit();

        return resultado;

    } catch (error) {

        await connection.rollback();

        if (error.code === 'ER_DUP_ENTRY') {

            throw crearError(
                'Ya existe una variante con ese SKU, código de barras o combinación de producto, talla y color',
                409
            );

        }

        throw error;

    } finally {

        connection.release();

    }
};

// Verificar relaciones y estados
const validarRelaciones = async (db, datos) => {

    const producto =
        await varianteRepository.findProductForUpdate(
            db,
            datos.id_producto
        );

    if (!producto) {

        throw crearError(
            'El producto seleccionado no existe',
            404
        );
    }

    if (producto.estado !== 'activo') {

        throw crearError(
            'El producto seleccionado no está activo',
            409
        );
    }

    const talla =
        await varianteRepository.findSizeForUpdate(
            db,
            datos.id_talla
        );

    if (!talla) {

        throw crearError(
            'La talla seleccionada no existe',
            404
        );
    }

    if (Number(talla.estado) !== 1) {

        throw crearError(
            'La talla seleccionada está inactiva',
            409
        );
    }

    const color =
        await varianteRepository.findColorForUpdate(
            db,
            datos.id_color
        );

    if (!color) {

        throw crearError(
            'El color seleccionado no existe',
            404
        );
    }

    if (Number(color.estado) !== 1) {

        throw crearError(
            'El color seleccionado está inactivo',
            409
        );
    }
};

// Generar SKU determinista y único por combinación
const generarSku = (datos) => {

    return [
        'CS',
        `P${datos.id_producto}`,
        `T${datos.id_talla}`,
        `C${datos.id_color}`
    ].join('-');
};

// Listar variantes
export const getVariants = async (filtros, usuario) => {

    const resultado =
        await varianteRepository.findAllVariants({
            ...filtros,
            soloActivas: !esAdministrador(usuario)
        });

    return {
        variantes: resultado.variantes.map(
            variante => protegerVariante(variante, usuario)
        ),
        paginacion: resultado.paginacion
    };
};

// Consultar variante por ID
export const getVariantById = async (id, usuario) => {

    const variante =
        await varianteRepository.findVariantById(
            id,
            !esAdministrador(usuario)
        );

    if (!variante) {

        throw crearError(
            'Variante no encontrada',
            404
        );
    }

    return protegerVariante(variante, usuario);
};

// Consultar por SKU
export const getVariantBySku = async (sku, usuario) => {

    const variante =
        await varianteRepository.findVariantBySku(
            sku.trim().toUpperCase(),
            !esAdministrador(usuario)
        );

    if (!variante) {

        throw crearError(
            'Variante no encontrada',
            404
        );
    }

    return protegerVariante(variante, usuario);
};

// Consultar por código de barras
export const getVariantByBarcode = async (
    codigo,
    usuario
) => {

    const variante =
        await varianteRepository.findVariantByBarcode(
            codigo.trim(),
            !esAdministrador(usuario)
        );

    if (!variante) {

        throw crearError(
            'Variante no encontrada',
            404
        );
    }

    return protegerVariante(variante, usuario);
};

// Registrar nueva variante
export const registerVariant = async (datos) => {

    return ejecutarTransaccion(async (db) => {

        await validarRelaciones(db, datos);

        const nuevaVariante = {

            id_producto: Number(datos.id_producto),

            id_talla: Number(datos.id_talla),

            id_color: Number(datos.id_color),

            sku: datos.sku?.trim().toUpperCase()
                || generarSku(datos),

            codigo_barras:
                datos.codigo_barras?.trim() || null,

            precio_venta: datos.precio_venta,

            costo: datos.costo ?? '0.00'
        };

        const id =
            await varianteRepository.createVariant(
                db,
                nuevaVariante
            );

        return varianteRepository.findVariantById(
            id,
            false,
            db
        );

    });
};

// Actualizar información comercial
export const editVariant = async (id, datos) => {

    return ejecutarTransaccion(async (db) => {

        const variante =
            await varianteRepository.lockVariant(
                db,
                id
            );

        if (!variante) {

            throw crearError(
                'Variante no encontrada',
                404
            );
        }

        await varianteRepository.updateVariant(
            db,
            id,
            {
                sku: datos.sku.trim().toUpperCase(),

                codigo_barras:
                    datos.codigo_barras?.trim() || null,

                precio_venta: datos.precio_venta,

                costo: datos.costo
            }
        );

        return varianteRepository.findVariantById(
            id,
            false,
            db
        );

    });
};

// Activar o desactivar variante
export const changeVariantStatus = async (
    id,
    estado
) => {

    return ejecutarTransaccion(async (db) => {

        const variante =
            await varianteRepository.lockVariant(
                db,
                id
            );

        if (!variante) {

            throw crearError(
                'Variante no encontrada',
                404
            );
        }

        if (estado === 'activo') {

            await validarRelaciones(db, variante);

        }

        await varianteRepository.updateVariantStatus(
            db,
            id,
            estado
        );

        return varianteRepository.findVariantById(
            id,
            false,
            db
        );

    });
};