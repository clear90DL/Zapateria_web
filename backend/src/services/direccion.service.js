import pool from '../config/database.js';

import * as direccionRepository
    from '../repositories/direccion.repository.js';

// Generar error de negocio
const crearError = (mensaje, codigoHTTP) => {

    const error = new Error(mensaje);

    error.status = codigoHTTP;
    error.statusCode = codigoHTTP;

    return error;
};

// Ejecutar operación dentro de una transacción
const conCliente = async (
    criterio,
    escritura,
    operacion
) => {

    const conexion = await pool.getConnection();

    try {

        await conexion.beginTransaction();

        // Bloquear el cliente para serializar operaciones
        const cliente = await direccionRepository.lockCliente(
            conexion,
            criterio
        );

        if (!cliente) {

            throw crearError(
                'Cliente no encontrado',
                404
            );
        }

        if (
            escritura &&
            cliente.estado !== 'activo'
        ) {

            throw crearError(
                'El cliente se encuentra inactivo',
                409
            );
        }

        const resultado = await operacion(
            conexion,
            cliente.id_cliente
        );

        await conexion.commit();

        return resultado;

    } catch (error) {

        await conexion.rollback();

        if (error.code === 'ER_ROW_IS_REFERENCED_2') {

            throw crearError(
                'La dirección está relacionada con otros registros',
                409
            );
        }

        throw error;

    } finally {

        conexion.release();

    }
};

// Verificar que la dirección pertenezca al cliente
const obtenerDireccionExistente = async (
    conexion,
    idCliente,
    idDireccion
) => {

    const direccion = await direccionRepository.findById(
        conexion,
        idCliente,
        idDireccion
    );

    if (!direccion) {

        throw crearError(
            'Dirección no encontrada',
            404
        );
    }

    return direccion;
};

// Listar direcciones
export const listarDirecciones = async (criterio) => {

    return await conCliente(
        criterio,
        false,
        async (conexion, idCliente) => {

            return await direccionRepository.findAll(
                conexion,
                idCliente
            );
        }
    );
};

// Obtener dirección
export const obtenerDireccion = async (
    criterio,
    idDireccion
) => {

    return await conCliente(
        criterio,
        false,
        async (conexion, idCliente) => {

            return await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );
        }
    );
};

// Registrar dirección
export const registrarDireccion = async (
    criterio,
    datos
) => {

    return await conCliente(
        criterio,
        true,
        async (conexion, idCliente) => {

            const direcciones =
                await direccionRepository.findAll(
                    conexion,
                    idCliente
                );

            const existePrincipal = direcciones.some(
                direccion =>
                    Number(direccion.es_principal) === 1
            );

            // La primera dirección siempre será principal
            const esPrincipal =
                !existePrincipal || datos.es_principal === 1;

            if (esPrincipal) {

                await direccionRepository.clearPrincipal(
                    conexion,
                    idCliente
                );
            }

            const idDireccion =
                await direccionRepository.create(
                    conexion,
                    idCliente,
                    datos,
                    esPrincipal
                );

            return await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );
        }
    );
};

// Actualizar dirección
export const actualizarDireccion = async (
    criterio,
    idDireccion,
    datos
) => {

    return await conCliente(
        criterio,
        true,
        async (conexion, idCliente) => {

            await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );

            const tienePedidos =
                await direccionRepository.hasOrders(
                    conexion,
                    idCliente,
                    idDireccion
                );

            if (tienePedidos) {

                throw crearError(
                    'La dirección está asociada a pedidos. Registra una nueva dirección para conservar el historial',
                    409
                );
            }

            await direccionRepository.update(
                conexion,
                idCliente,
                idDireccion,
                datos
            );

            return await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );
        }
    );
};

// Establecer dirección principal
export const establecerPrincipal = async (
    criterio,
    idDireccion
) => {

    return await conCliente(
        criterio,
        true,
        async (conexion, idCliente) => {

            const direccion =
                await obtenerDireccionExistente(
                    conexion,
                    idCliente,
                    idDireccion
                );

            if (Number(direccion.es_principal) === 1) {
                return direccion;
            }

            await direccionRepository.clearPrincipal(
                conexion,
                idCliente
            );

            await direccionRepository.setPrincipal(
                conexion,
                idCliente,
                idDireccion
            );

            return await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );
        }
    );
};

// Eliminar dirección
export const eliminarDireccion = async (
    criterio,
    idDireccion
) => {

    return await conCliente(
        criterio,
        true,
        async (conexion, idCliente) => {

            await obtenerDireccionExistente(
                conexion,
                idCliente,
                idDireccion
            );

            const tienePedidos =
                await direccionRepository.hasOrders(
                    conexion,
                    idCliente,
                    idDireccion
                );

            if (tienePedidos) {

                throw crearError(
                    'No se puede eliminar una dirección asociada a pedidos',
                    409
                );
            }

            await direccionRepository.remove(
                conexion,
                idCliente,
                idDireccion
            );

            const restantes =
                await direccionRepository.findAll(
                    conexion,
                    idCliente
                );

            let principal = restantes.find(
                direccion =>
                    Number(direccion.es_principal) === 1
            );

            // Promover otra dirección si no existe principal
            if (!principal && restantes.length > 0) {

                principal = restantes[0];

                await direccionRepository.setPrincipal(
                    conexion,
                    idCliente,
                    principal.id_direccion
                );
            }

            return {
                id_direccion: idDireccion,
                id_cliente: idCliente,
                id_direccion_principal:
                    principal?.id_direccion ?? null
            };
        }
    );
};