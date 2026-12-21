import * as repository from '../repositories/venta.repository.js';

const error = repository.crearError;
const MAX_CENTAVOS = 999999999999n; // DECIMAL(12,2)

// Convertimos importes exactos a enteros: nunca usamos punto flotante para sumar dinero.
export const centavos = (valor, campo = 'Importe') => {
    if (typeof valor !== 'number' && typeof valor !== 'string') {
        throw error(campo + ' inválido');
    }
    const texto = String(valor);
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(texto)) {
        throw error(campo + ' debe ser un importe no negativo con hasta dos decimales');
    }
    const [entero, decimal = ''] = texto.split('.');
    return BigInt(entero) * 100n + BigInt(decimal.padEnd(2, '0'));
};

export const moneda = valor => {
    if (valor < 0n || valor > MAX_CENTAVOS) throw error('El importe supera el rango permitido', 400);
    return (valor / 100n).toString() + '.' + (valor % 100n).toString().padStart(2, '0');
};

export const getSales = filtros => repository.findAll(filtros);
export const getSummary = () => repository.getSummary();
export const getPaymentMethods = () => repository.listPaymentMethods();

export const getSaleById = async (id) => repository.transaction(async db => {
    const venta = await repository.findById(id, db);
    if (!venta) throw error('Venta no encontrada', 404);
    return venta;
});

// Una misma operación siempre usa el mismo UUID y el mismo número de ticket.
export const createSale = async (datos, usuario) => {
    const ticket = 'POS-' + datos.id_operacion.toLowerCase();
    const idAlmacen = Number(datos.id_almacen);
    const idCliente = datos.id_cliente == null ? null : Number(datos.id_cliente);
    const descuento = centavos(datos.descuento ?? 0, 'Descuento');

    // Protección adicional: el permiso de crear ventas no concede descuentos libres.
    if (descuento > 0n && usuario.rol !== 'Administrador') {
        throw error('Solo el administrador puede aplicar descuentos', 403);
    }

    // Rechazamos cantidades duplicadas para que cada variante tenga una sola línea.
    const detalles = datos.detalles.map(d => ({
        id_variante: Number(d.id_variante), cantidad: Number(d.cantidad)
    })).sort((a, b) => a.id_variante - b.id_variante);
    if (new Set(detalles.map(d => d.id_variante)).size !== detalles.length) {
        throw error('No se permiten variantes repetidas; agrupa sus cantidades');
    }

    try {
        return await repository.transaction(async db => {
            const almacen = await repository.lockWarehouse(db, idAlmacen);
            if (!almacen) throw error('Almacén no encontrado', 404);
            if (await repository.findTicket(db, ticket)) {
                throw error('Operación ya registrada. Consulta el ticket ' + ticket, 409);
            }
            if (Number(almacen.estado) !== 1) throw error('El almacén está inactivo', 409);

            if (idCliente !== null) {
                const cliente = await repository.lockClient(db, idCliente);
                if (!cliente) throw error('Cliente no encontrado', 404);
                if (cliente.estado !== 'activo') throw error('El cliente está inactivo', 409);
            }

            // Bloqueos en orden fijo para reducir conflictos entre transacciones.
            const idsMetodos = [...new Set(datos.pagos.map(p => Number(p.id_metodo_pago)))].sort((a, b) => a - b);
            const metodos = new Map();
            for (const id of idsMetodos) {
                const metodo = await repository.lockMethod(db, id);
                if (!metodo || Number(metodo.estado) !== 1) throw error('Método de pago no disponible: ' + id, 409);
                metodos.set(id, metodo);
            }

            let subtotal = 0n;
            const lineas = [];

            for (const d of detalles) {
                const variante = await repository.lockVariant(db, d.id_variante);
                if (!variante || variante.estado !== 'activo' ||
                    variante.estado_producto !== 'activo' || Number(variante.estado_talla) !== 1 ||
                    Number(variante.estado_color) !== 1) {
                    throw error('La variante ' + d.id_variante + ' no está disponible', 409);
                }
                const inventario = await repository.lockInventory(db, d.id_variante, idAlmacen);
                if (!inventario || Number(inventario.stock_disponible) < d.cantidad) {
                    throw error('Stock disponible insuficiente para la variante ' + d.id_variante, 409);
                }

                const precio = centavos(variante.precio_venta, 'Precio de venta');
                const costo = centavos(variante.costo, 'Costo');
                subtotal += precio * BigInt(d.cantidad);
                moneda(subtotal); // evita exceder el DECIMAL de la cabecera o del detalle
                lineas.push({ ...d, precio_unitario: moneda(precio),
                    costo_unitario: moneda(costo), inventario });
            }

            if (descuento > subtotal) throw error('El descuento no puede superar el subtotal');
            const total = subtotal - descuento;
            if (total <= 0n) throw error('El total de la venta debe ser mayor que cero');

            let sumaPagos = 0n;
            let efectivoRecibido = 0n;
            let cambio = 0n;
            const pagos = [];

            for (const p of datos.pagos) {
                const id = Number(p.id_metodo_pago);
                const metodo = metodos.get(id);
                const monto = centavos(p.monto, 'Monto del pago');
                if (monto <= 0n) throw error('El monto de cada pago debe ser mayor que cero');

                const esEfectivo = metodo.nombre.trim().toLowerCase() === 'efectivo';
                if (esEfectivo) {
                    const recibido = centavos(p.efectivo_recibido ?? p.monto, 'Efectivo recibido');
                    if (recibido < monto) throw error('El efectivo recibido es insuficiente');
                    efectivoRecibido += recibido;
                    cambio += recibido - monto;
                    moneda(efectivoRecibido);
                    moneda(cambio);
                } else {
                    if (p.efectivo_recibido !== undefined) throw error('El efectivo recibido solo corresponde a pagos en efectivo');
                    if (!p.referencia?.trim() || p.confirmado_externamente !== true) {
                        throw error('Los pagos no efectivos requieren referencia y confirmación externa');
                    }
                }
                sumaPagos += monto;
                pagos.push({ id_metodo_pago: id, monto: moneda(monto), referencia: p.referencia?.trim() || null });
            }
            if (sumaPagos !== total) throw error('La suma de los pagos debe coincidir con el total de ' + moneda(total));

            const idVenta = await repository.insertSale(db, {
                id_cliente: idCliente, id_usuario: usuario.id_usuario, id_almacen: idAlmacen,
                numero_ticket: ticket, subtotal: moneda(subtotal), descuento: moneda(descuento),
                observaciones: datos.observaciones?.trim() || null
            });

            for (const d of lineas) {
                await repository.insertDetail(db, idVenta, d);
                await repository.moveStock(db, {
                    inventario: d.inventario, idUsuario: usuario.id_usuario, idVenta,
                    cantidad: d.cantidad, tipo: 'salida_venta',
                    observaciones: 'Venta presencial ' + ticket
                });
            }
            for (const pago of pagos) await repository.insertPayment(db, idVenta, pago);
            await repository.completeSale(db, idVenta);

            const venta = await repository.findById(idVenta, db);
            if (!venta) throw error('No se pudo consultar la venta registrada', 500);
            return { ...venta, efectivo_recibido: moneda(efectivoRecibido), cambio: moneda(cambio) };
        });
    } catch (e) {
        if (e.code === 'ER_DUP_ENTRY') throw error('Conflicto de registro. Consulta el ticket ' + ticket + ' antes de reintentar', 409);
        throw e;
    }
};

export const cancelSale = async (idVenta, datos, usuario) => repository.transaction(async db => {
    if (usuario.rol !== 'Administrador' || datos.reembolso_confirmado !== true) {
        throw error('La cancelación requiere autorización y confirmación del reembolso', 403);
    }
    // Leer el almacén de la venta y bloquearlo antes de bloquear las existencias.
    const idAlmacen = await repository.getWarehouseForSale(db, idVenta);
    if (idAlmacen === null) throw error('Venta no encontrada', 404);
    if (!await repository.lockWarehouse(db, idAlmacen)) throw error('Almacén no encontrado', 409);

    const venta = await repository.lockSale(db, idVenta);
    if (!venta) throw error('Venta no encontrada', 404);
    if (venta.estado !== 'completada') throw error('Solo se pueden cancelar ventas completadas', 409);
    if (venta.id_pedido !== null || venta.id_apartado !== null) {
        throw error('La venta entregada de un pedido o apartado debe tramitarse mediante /devoluciones; no se reabre ni cancela el origen', 409);
    }
    if (await repository.hasReturns(db, idVenta)) throw error('La venta tiene devoluciones pendientes o aprobadas', 409);

    const pagos = await repository.lockSalePayments(db, idVenta);
    if (!pagos.length || pagos.some(p => p.estado !== 'confirmado') ||
        pagos.reduce((total, p) => total + centavos(p.monto), 0n) !== centavos(venta.total)) {
        throw error('Los pagos no permiten una cancelación completa', 409);
    }

    const detalles = await repository.lockSaleDetails(db, idVenta);
    if (!detalles.length) throw error('La venta no tiene detalles', 409);
    const cantidades = new Map();
    for (const d of detalles) {
        const id = Number(d.id_variante);
        cantidades.set(id, (cantidades.get(id) || 0) + Number(d.cantidad));
    }
    for (const [id, cantidad] of [...cantidades.entries()].sort((a, b) => a[0] - b[0])) {
        // Se permite reponer stock de productos/almacenes inactivos: refleja una devolución física.
        const inventario = await repository.lockInventory(db, id, idAlmacen);
        if (!inventario) throw error('No existe el inventario original de la variante ' + id, 409);
        await repository.moveStock(db, {
            inventario, idUsuario: usuario.id_usuario, idVenta, cantidad, tipo: 'cancelacion_venta',
            observaciones: datos.motivo.trim()
        });
    }
    // Solo refleja un reembolso efectuado por el personal fuera del sistema.
    await repository.cancelSale(db, idVenta, datos.motivo.trim(), usuario.id_usuario, pagos.length);
    return await repository.findById(idVenta, db);
});
