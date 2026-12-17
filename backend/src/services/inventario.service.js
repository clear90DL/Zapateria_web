import * as inventarioRepository
    from '../repositories/inventario.repository.js';

const crearError = (mensaje, statusCode = 400) => {

    const error = new Error(mensaje);
    error.statusCode = statusCode;

    return error;

};

// Listar inventario
export const getInventory = async (filtros) => {

    return await inventarioRepository.findAllInventory(
        filtros
    );

};

// Obtener inventario por ID
export const getInventoryById = async (idInventario) => {

    const inventario =
        await inventarioRepository.findInventoryById(
            idInventario
        );

    if (!inventario) {

        throw crearError(
            'Inventario no encontrado',
            404
        );

    }

    return inventario;

};

// Resumen general
export const getSummary = async () => {

    return await inventarioRepository.getInventorySummary();

};

// Registrar inventario
export const registerInventory = async (
    datos,
    idUsuario
) => {

    const idInventario =
        await inventarioRepository.createInventory(
            {
                id_variante: Number(datos.id_variante),
                id_almacen: Number(datos.id_almacen),
                stock_actual: Number(datos.stock_actual ?? 0),
                stock_minimo: Number(datos.stock_minimo ?? 2),
                observaciones: datos.observaciones
            },
            idUsuario
        );

    return await getInventoryById(idInventario);

};

// Ajustar existencias
export const adjustStock = async (
    idInventario,
    datos,
    idUsuario
) => {

    return await inventarioRepository.adjustInventory(
        idInventario,
        {
            tipo: datos.tipo,
            cantidad: Number(datos.cantidad),
            observaciones: datos.observaciones
        },
        idUsuario
    );

};

// Actualizar stock mínimo
export const changeMinimumStock = async (
    idInventario,
    stockMinimo
) => {

    await getInventoryById(idInventario);

    await inventarioRepository.updateMinimumStock(
        idInventario,
        Number(stockMinimo)
    );

    return await getInventoryById(idInventario);

};

// Consultar movimientos
export const getMovements = async (filtros) => {

    return await inventarioRepository.findInventoryMovements(
        filtros
    );

};