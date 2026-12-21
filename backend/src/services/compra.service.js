import {
    findAllCompras,
    findCompraById,
    createCompra,
    receiveCompra,
    cancelCompra,
    getResumenCompras
} from '../repositories/compra.repository.js';

const crearError = (mensaje, statusCode = 400) => {

    const error = new Error(mensaje);

    error.statusCode = statusCode;

    return error;

};

// Listar compras
export const getCompras = async (filtros) => {

    return findAllCompras(filtros);

};

// Obtener compra por ID
export const getCompra = async (idCompra) => {

    const compra = await findCompraById(idCompra);

    if (!compra) {
        throw crearError('Compra no encontrada', 404);
    }

    return compra;

};

// Registrar compra
export const registerCompra = async (
    datos,
    idUsuario
) => {

    const idCompra = await createCompra(
        datos,
        idUsuario
    );

    return getCompra(idCompra);

};

// Recibir mercancía
export const recibirCompra = async (
    idCompra,
    idUsuario
) => {

    await receiveCompra(
        idCompra,
        idUsuario
    );

    return getCompra(idCompra);

};

// Cancelar compra
export const cancelarCompra = async (idCompra) => {

    await cancelCompra(idCompra);

    return getCompra(idCompra);

};

// Resumen de compras
export const resumenCompras = async () => {

    return getResumenCompras();

};