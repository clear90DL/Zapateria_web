export type User={id_usuario:number;id_rol:number;nombre:string;apellido?:string;correo:string;estado:string;rol:string;permisos:string[]}
export type Money=string
export type Amounts={ventas:number;bruto:Money;reembolsado:Money;neto:Money}
export type Sale={id_venta:number;numero_ticket:string;origen:'pos'|'pedido'|'apartado';estado:string;fecha_venta:string;total:Money;reembolsado:Money;neto:Money}
export type StockAlert={id_inventario:number;id_variante:number;id_almacen:number;almacen:string;sku:string;producto:string;talla:string;sistema:string;color:string;stock_actual:number;stock_reservado:number;stock_disponible:number}
export type Dashboard={
  periodo:{desde:string;hasta:string;hasta_exclusiva:string;dias:number;umbral_stock:number}
  generado_en:string;moneda:string
  ventas:{tickets_registrados:number;tickets_completados:number;tickets_cancelados:number;tickets_pendientes:number;tickets_totalmente_reembolsados:number;bruto:Money;reembolsado:Money;neto:Money;importe_cancelado:Money;envio_bruto:Money;envio_reembolsado:Money;envio_neto:Money;mercancia_neta:Money}
  unidades:{vendidas:number;devueltas:number;netas:number}
  serie_diaria:(Amounts&{fecha:string})[]
  origenes:(Amounts&{origen:string})[]
  metodos_pago:{id_metodo_pago:number;metodo:string;pagos:number;bruto:Money;reembolsado:Money;neto:Money}[]
  devoluciones_aprobadas_periodo:{aprobadas:number;importe:Money;envio:Money}
  top_productos:{id_producto:number;producto:string;unidades_vendidas:number;unidades_devueltas:number;unidades_netas:number}[]
  ventas_recientes:Sale[]
  inventario:{registros:number;stock_actual:number;stock_reservado:number;stock_disponible:number;agotados_activos:number;bajo_stock_activos:number;inconsistencias:number;diferencias_reservas:number}
  alertas_stock:StockAlert[]
  pedidos:{total:number;pendientes:number;confirmados:number;preparando:number;enviados:number;entregados:number;cancelados:number;vencidos:number;requieren_revision:number}
  apartados:{total:number;activos:number;liquidados:number;convertidos:number;cancelados:number;vencidos:number;requieren_revision:number}
  devoluciones_pendientes:{solicitudes:number;importe:Money}
  fondos_pedidos:{custodia:Money;en_revision:Money;reembolso_pendiente:Money}
  fondos_apartados:{custodia:Money;reembolso_pendiente:Money}
  catalogo:{productos_activos:number;variantes_activas:number;clientes_activos:number}
  integridad:{pagos_coinciden:boolean;inventario_coincide:boolean}
}
