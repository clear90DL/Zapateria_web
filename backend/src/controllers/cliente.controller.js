import * as clienteService
    from '../services/cliente.service.js';

// GET /clientes
export const listar = async (req, res, next) => {

    try {

        const resultado =
            await clienteService.listarClientes(
                req.filtrosClientes
            );

        res.status(200).json({
            success: true,
            ...resultado
        });

    } catch (error) {
        next(error);
    }

};

// GET /clientes/:id
export const obtener = async (req, res, next) => {

    try {

        const cliente = await clienteService.obtenerCliente(
            Number(req.params.id)
        );

        res.status(200).json({
            success: true,
            data: cliente
        });

    } catch (error) {
        next(error);
    }

};

// POST /clientes
export const crear = async (req, res, next) => {

    try {

        const cliente = await clienteService.registrarCliente(
            req.datosCliente
        );

        res.status(201).json({
            success: true,
            message: 'Cliente registrado correctamente',
            data: cliente
        });

    } catch (error) {
        next(error);
    }

};

// PUT /clientes/:id
export const actualizar = async (req, res, next) => {

    try {

        const cliente = await clienteService.actualizarCliente(
            Number(req.params.id),
            req.datosCliente
        );

        res.status(200).json({
            success: true,
            message: 'Cliente actualizado correctamente',
            data: cliente
        });

    } catch (error) {
        next(error);
    }

};

// PATCH /clientes/:id/estado
export const cambiarEstado = async (req, res, next) => {

    try {

        const cliente =
            await clienteService.cambiarEstadoCliente(
                Number(req.params.id),
                req.body.estado
            );

        res.status(200).json({
            success: true,
            message: cliente.estado === 'activo'
                ? 'Cliente activado correctamente'
                : 'Cliente desactivado correctamente',
            data: cliente
        });

    } catch (error) {
        next(error);
    }

};

// GET /clientes/resumen
export const resumen = async (req, res, next) => {

    try {

        const resultado =
            await clienteService.obtenerResumen();

        res.status(200).json({
            success: true,
            data: resultado
        });

    } catch (error) {
        next(error);
    }

};