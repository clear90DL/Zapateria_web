const CAMPOS = `
    id_direccion,
    id_cliente,
    alias,
    calle,
    numero,
    colonia,
    ciudad,
    municipio,
    estado,
    codigo_postal,
    referencias,
    es_principal
`;

const CAMPOS_EDITABLES = [
    'alias',
    'calle',
    'numero',
    'colonia',
    'ciudad',
    'municipio',
    'estado',
    'codigo_postal',
    'referencias'
];

// Buscar y bloquear cliente
export const lockCliente = async (
    conexion,
    { idCliente, idUsuario }
) => {

    const porId = idCliente !== undefined;

    const [rows] = await conexion.execute(`
        SELECT
            id_cliente,
            id_usuario,
            estado
        FROM clientes
        WHERE ${porId ? 'id_cliente' : 'id_usuario'} = ?
        FOR UPDATE
    `, [porId ? idCliente : idUsuario]);

    return rows[0] || null;
};

// Listar direcciones de un cliente
export const findAll = async (
    conexion,
    idCliente
) => {

    const [rows] = await conexion.execute(`
        SELECT ${CAMPOS}
        FROM direcciones_cliente
        WHERE id_cliente = ?
        ORDER BY es_principal DESC, id_direccion ASC
    `, [idCliente]);

    return rows;
};

// Buscar y bloquear una dirección
export const findById = async (
    conexion,
    idCliente,
    idDireccion
) => {

    const [rows] = await conexion.execute(`
        SELECT ${CAMPOS}
        FROM direcciones_cliente
        FORCE INDEX (id_cliente)
        WHERE id_cliente = ?
            AND id_direccion = ?
        FOR UPDATE
    `, [
        idCliente,
        idDireccion
    ]);

    return rows[0] || null;
};

// Quitar dirección principal
export const clearPrincipal = async (
    conexion,
    idCliente
) => {

    await conexion.execute(`
        UPDATE direcciones_cliente
        SET es_principal = 0
        WHERE id_cliente = ?
            AND es_principal = 1
    `, [idCliente]);
};

// Establecer dirección principal
export const setPrincipal = async (
    conexion,
    idCliente,
    idDireccion
) => {

    await conexion.execute(`
        UPDATE direcciones_cliente
        SET es_principal = 1
        WHERE id_cliente = ?
            AND id_direccion = ?
    `, [
        idCliente,
        idDireccion
    ]);
};

// Registrar dirección
export const create = async (
    conexion,
    idCliente,
    direccion,
    esPrincipal
) => {

    const campos = CAMPOS_EDITABLES.join(', ');

    const valores = CAMPOS_EDITABLES.map(
        campo => direccion[campo] ?? null
    );

    const [result] = await conexion.execute(`
        INSERT INTO direcciones_cliente (
            id_cliente,
            ${campos},
            es_principal
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
        idCliente,
        ...valores,
        esPrincipal ? 1 : 0
    ]);

    return result.insertId;
};

// Actualizar dirección
export const update = async (
    conexion,
    idCliente,
    idDireccion,
    direccion
) => {

    const asignaciones = CAMPOS_EDITABLES.map(
        campo => `${campo} = ?`
    ).join(', ');

    const valores = CAMPOS_EDITABLES.map(
        campo => direccion[campo] ?? null
    );

    await conexion.execute(`
        UPDATE direcciones_cliente
        SET ${asignaciones}
        WHERE id_cliente = ?
            AND id_direccion = ?
    `, [
        ...valores,
        idCliente,
        idDireccion
    ]);
};

// Verificar relación con pedidos
export const hasOrders = async (
    conexion,
    idCliente,
    idDireccion
) => {

    const [rows] = await conexion.execute(`
        SELECT id_direccion
        FROM pedidos
        WHERE id_cliente = ?
            AND id_direccion = ?
        LIMIT 1
        FOR UPDATE
    `, [
        idCliente,
        idDireccion
    ]);

    return rows.length > 0;
};

// Eliminar dirección
export const remove = async (
    conexion,
    idCliente,
    idDireccion
) => {

    await conexion.execute(`
        DELETE FROM direcciones_cliente
        WHERE id_cliente = ?
            AND id_direccion = ?
    `, [
        idCliente,
        idDireccion
    ]);
};