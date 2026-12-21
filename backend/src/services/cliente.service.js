import pool from '../config/database.js';

import * as clienteRepository
    from '../repositories/cliente.repository.js';

// Generar errores de negocio
const crearError = (mensaje, codigoHTTP) => {

    const error = new Error(mensaje);

    error.statusCode = codigoHTTP;
    error.status = codigoHTTP;

    return error;
};

// Listar clientes
export const listarClientes = async (filtros) => {

    return await clienteRepository.findAll(filtros);
};

// Obtener cliente
export const obtenerCliente = async (idCliente) => {

    const cliente = await clienteRepository.findById(
        idCliente
    );

    if (!cliente) {
        throw crearError('Cliente no encontrado', 404);
    }

    return cliente;
};

// Registrar cliente presencial
export const registrarCliente = async (datos) => {

    const idCliente = await clienteRepository.create({
        nombre: datos.nombre,
        apellido: datos.apellido ?? null,
        correo: datos.correo ?? null,
        telefono: datos.telefono ?? null
    });

    return await obtenerCliente(idCliente);
};

// Actualizar cliente
export const actualizarCliente = async (
    idCliente,
    datos
) => {

    const conexion = await pool.getConnection();

    try {

        await conexion.beginTransaction();

        const referencia = await clienteRepository.findById(
            idCliente,
            conexion
        );

        if (!referencia) {
            throw crearError('Cliente no encontrado', 404);
        }

        let usuario = null;

        // Bloquear primero el usuario cuando exista vinculación
        if (referencia.id_usuario !== null) {

            usuario = await clienteRepository.lockLinkedUser(
                referencia.id_usuario,
                conexion
            );

            if (!usuario) {

                throw crearError(
                    'Usuario vinculado no encontrado',
                    409
                );
            }
        }

        // Bloquear el cliente
        const cliente = await clienteRepository.findById(
            idCliente,
            conexion,
            true
        );

        if (!cliente) {
            throw crearError('Cliente no encontrado', 404);
        }

        if (cliente.id_usuario !== referencia.id_usuario) {

            throw crearError(
                'El cliente fue modificado. Intenta nuevamente',
                409
            );
        }

        const datosActualizados = {
            nombre: datos.nombre,
            apellido: datos.apellido ?? null,
            correo: datos.correo ?? null,
            telefono: datos.telefono ?? null
        };

        // Si el cliente tiene una cuenta de comprador
        if (usuario) {

            if (!datosActualizados.apellido) {

                throw crearError(
                    'El apellido es obligatorio para clientes vinculados',
                    400
                );
            }

            // Proteger el correo utilizado para iniciar sesión
            if (
                datos.correo !== undefined &&
                datos.correo !== usuario.correo
            ) {

                throw crearError(
                    'El correo de una cuenta vinculada no puede modificarse desde este módulo',
                    409
                );
            }

            datosActualizados.correo = usuario.correo;

            // Sincronizar tabla usuarios
            await clienteRepository.updateLinkedUser(
                usuario.id_usuario,
                datosActualizados,
                conexion
            );
        }

        // Actualizar tabla clientes
        await clienteRepository.update(
            idCliente,
            datosActualizados,
            conexion
        );

        const resultado = await clienteRepository.findById(
            idCliente,
            conexion
        );

        await conexion.commit();

        return resultado;

    } catch (error) {

        await conexion.rollback();

        throw error;

    } finally {

        conexion.release();

    }
};

// Cambiar estado del cliente
export const cambiarEstadoCliente = async (
    idCliente,
    estado
) => {

    const conexion = await pool.getConnection();

    try {

        await conexion.beginTransaction();

        const cliente = await clienteRepository.findById(
            idCliente,
            conexion,
            true
        );

        if (!cliente) {
            throw crearError('Cliente no encontrado', 404);
        }

        await clienteRepository.updateStatus(
            idCliente,
            estado,
            conexion
        );

        const resultado = await clienteRepository.findById(
            idCliente,
            conexion
        );

        await conexion.commit();

        return resultado;

    } catch (error) {

        await conexion.rollback();

        throw error;

    } finally {

        conexion.release();

    }
};

// Estadísticas de clientes
export const obtenerResumen = async () => {

    return await clienteRepository.getSummary();

};