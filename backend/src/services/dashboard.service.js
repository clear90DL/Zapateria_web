import * as repo from '../repositories/dashboard.repository.js';
import {rango,contar,completarSerie,completarOrigenes,reconciliar} from './dashboard.dominio.js';
const contadores=(obj,keys)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,keys.includes(k)?contar(v):v]));
const todos=obj=>contadores(obj,Object.keys(obj));
export const obtenerDashboard=q=>repo.snapshot(async db=>{
    const reloj=await repo.hoy(db);
    const periodo=rango(q,reloj.hoy);
    const ventas=contadores(await repo.ventas(db,periodo),['tickets_registrados','tickets_completados','tickets_cancelados','tickets_pendientes','tickets_totalmente_reembolsados']);
    const unidades=todos(await repo.unidades(db,periodo));
    const serie_diaria=completarSerie(periodo,await repo.serie(db,periodo));
    const origenes=completarOrigenes(await repo.origenes(db,periodo));
    const metodos_pago=(await repo.metodos(db,periodo)).map(x=>contadores(x,['id_metodo_pago','pagos']));
    const devoluciones_aprobadas_periodo=contadores(await repo.devolucionesPeriodo(db,periodo),['aprobadas']);
    const top_productos=(await repo.topProductos(db,periodo)).map(x=>contadores(x,['id_producto','unidades_vendidas','unidades_devueltas','unidades_netas']));
    const ventas_recientes=await repo.recientes(db,periodo);
    const inventario=todos(await repo.inventario(db,periodo.umbral_stock));
    const alertas_stock=await repo.alertas(db,periodo.umbral_stock);
    const pedidos=todos(await repo.pedidos(db)),apartados=todos(await repo.apartado(db));
    const devoluciones_pendientes=contadores(await repo.devolucionesPendientes(db),['solicitudes']);
    const fondos_pedidos=await repo.fondosPedidos(db),fondos_apartados=await repo.fondosApartados(db);
    const catalogo=todos(await repo.catalogo(db));
    return {periodo,generado_en:reloj.generado_en,moneda:'MXN',
        ventas,unidades,serie_diaria,origenes,metodos_pago,devoluciones_aprobadas_periodo,top_productos,ventas_recientes,
        inventario,alertas_stock,pedidos,apartados,devoluciones_pendientes,fondos_pedidos,fondos_apartados,catalogo,
        integridad:{...reconciliar(ventas,metodos_pago),inventario_coincide:inventario.inconsistencias===0&&inventario.diferencias_reservas===0}};
});
