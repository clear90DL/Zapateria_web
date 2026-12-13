-- CHINO'S SHOES | v2.0 | MySQL >= 8.0.16
-- Instalacion nueva. No elimina bases ni tablas existentes.
-- Ejecutar con un usuario autorizado para crear tablas y vistas.
CREATE DATABASE IF NOT EXISTS chinos_shoes CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE chinos_shoes;
SET NAMES utf8mb4;

CREATE TABLE roles (
 id_rol INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(50) NOT NULL UNIQUE,
 descripcion VARCHAR(255), estado BOOLEAN NOT NULL DEFAULT TRUE,
 fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE permisos (
 id_permiso INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(80) NOT NULL UNIQUE,
 descripcion VARCHAR(255), modulo VARCHAR(50) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE rol_permisos (
 id_rol INT NOT NULL, id_permiso INT NOT NULL, PRIMARY KEY(id_rol,id_permiso),
 FOREIGN KEY(id_rol) REFERENCES roles(id_rol), FOREIGN KEY(id_permiso) REFERENCES permisos(id_permiso)
) ENGINE=InnoDB;
CREATE TABLE usuarios (
 id_usuario INT AUTO_INCREMENT PRIMARY KEY, id_rol INT NOT NULL,
 nombre VARCHAR(100) NOT NULL, apellido VARCHAR(100) NOT NULL,
 correo VARCHAR(150) NOT NULL UNIQUE, telefono VARCHAR(20), password_hash VARCHAR(255) NOT NULL,
 estado ENUM('activo','inactivo','bloqueado') NOT NULL DEFAULT 'activo', ultimo_acceso DATETIME,
 fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP, fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(id_rol) REFERENCES roles(id_rol), INDEX(nombre,apellido)
) ENGINE=InnoDB;
CREATE TABLE categorias (
 id_categoria INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL UNIQUE,
 descripcion VARCHAR(255), estado BOOLEAN NOT NULL DEFAULT TRUE, fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE marcas (
 id_marca INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL UNIQUE, descripcion VARCHAR(255), estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;
CREATE TABLE tallas (
 id_talla INT AUTO_INCREMENT PRIMARY KEY, valor VARCHAR(10) NOT NULL, sistema ENUM('MX','US','EU','OTRO') NOT NULL DEFAULT 'MX',
 descripcion VARCHAR(100), estado BOOLEAN NOT NULL DEFAULT TRUE, UNIQUE(sistema,valor)
) ENGINE=InnoDB;
CREATE TABLE colores (
 id_color INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(50) NOT NULL UNIQUE, codigo_hex CHAR(7), estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;
CREATE TABLE productos (
 id_producto INT AUTO_INCREMENT PRIMARY KEY, id_categoria INT NOT NULL, id_marca INT,
 nombre VARCHAR(150) NOT NULL, modelo VARCHAR(100), descripcion TEXT,
 genero ENUM('caballero','dama','unisex','infantil') NOT NULL DEFAULT 'unisex',
 precio_referencia DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK(precio_referencia>=0),
 estado ENUM('activo','inactivo','descontinuado') NOT NULL DEFAULT 'activo',
 fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP, fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(id_categoria) REFERENCES categorias(id_categoria), FOREIGN KEY(id_marca) REFERENCES marcas(id_marca), INDEX(nombre), INDEX(modelo)
) ENGINE=InnoDB;
CREATE TABLE producto_variantes (
 id_variante INT AUTO_INCREMENT PRIMARY KEY, id_producto INT NOT NULL, id_talla INT NOT NULL, id_color INT NOT NULL,
 sku VARCHAR(60) NOT NULL UNIQUE, codigo_barras VARCHAR(80) UNIQUE,
 precio_venta DECIMAL(12,2) NOT NULL CHECK(precio_venta>=0), costo DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK(costo>=0),
 estado ENUM('activo','inactivo') NOT NULL DEFAULT 'activo', UNIQUE(id_producto,id_talla,id_color),
 FOREIGN KEY(id_producto) REFERENCES productos(id_producto), FOREIGN KEY(id_talla) REFERENCES tallas(id_talla), FOREIGN KEY(id_color) REFERENCES colores(id_color)
) ENGINE=InnoDB;
CREATE TABLE producto_imagenes (
 id_imagen INT AUTO_INCREMENT PRIMARY KEY, id_producto INT NOT NULL, url_imagen VARCHAR(500) NOT NULL,
 es_principal BOOLEAN NOT NULL DEFAULT FALSE, fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 principal_unica INT GENERATED ALWAYS AS (CASE WHEN es_principal=1 THEN id_producto ELSE NULL END) STORED UNIQUE,
 FOREIGN KEY(id_producto) REFERENCES productos(id_producto) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE clientes (
 id_cliente INT AUTO_INCREMENT PRIMARY KEY, id_usuario INT UNIQUE, nombre VARCHAR(100) NOT NULL, apellido VARCHAR(100), correo VARCHAR(150), telefono VARCHAR(20),
 estado ENUM('activo','inactivo') NOT NULL DEFAULT 'activo', fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL, INDEX(nombre,apellido), INDEX(telefono)
) ENGINE=InnoDB;
CREATE TABLE direcciones_cliente (
 id_direccion INT AUTO_INCREMENT PRIMARY KEY, id_cliente INT NOT NULL, alias VARCHAR(50), calle VARCHAR(150) NOT NULL, numero VARCHAR(20), colonia VARCHAR(100), ciudad VARCHAR(100), municipio VARCHAR(100), estado VARCHAR(100), codigo_postal VARCHAR(10), referencias TEXT, es_principal BOOLEAN NOT NULL DEFAULT FALSE,
 UNIQUE(id_cliente,id_direccion), FOREIGN KEY(id_cliente) REFERENCES clientes(id_cliente)
) ENGINE=InnoDB;
CREATE TABLE proveedores (
 id_proveedor INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(150) NOT NULL, contacto VARCHAR(100), telefono VARCHAR(20), correo VARCHAR(150), direccion TEXT, ciudad VARCHAR(100), estado VARCHAR(100), estado_registro ENUM('activo','inactivo') NOT NULL DEFAULT 'activo', fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP, INDEX(nombre)
) ENGINE=InnoDB;
CREATE TABLE almacenes (
 id_almacen INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(100) NOT NULL UNIQUE, ubicacion VARCHAR(255), estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;
CREATE TABLE inventario (
 id_inventario INT AUTO_INCREMENT PRIMARY KEY, id_variante INT NOT NULL, id_almacen INT NOT NULL,
 stock_actual INT NOT NULL DEFAULT 0, stock_reservado INT NOT NULL DEFAULT 0, stock_minimo INT NOT NULL DEFAULT 2,
 stock_disponible INT GENERATED ALWAYS AS (stock_actual-stock_reservado) STORED,
 fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CHECK(stock_actual>=0 AND stock_reservado>=0 AND stock_reservado<=stock_actual AND stock_minimo>=0),
 UNIQUE(id_variante,id_almacen), UNIQUE(id_inventario,id_variante,id_almacen),
 FOREIGN KEY(id_variante) REFERENCES producto_variantes(id_variante), FOREIGN KEY(id_almacen) REFERENCES almacenes(id_almacen)
) ENGINE=InnoDB;
CREATE TABLE compras (
 id_compra INT AUTO_INCREMENT PRIMARY KEY, id_proveedor INT NOT NULL, id_usuario INT NOT NULL, id_almacen INT NOT NULL,
 fecha_compra DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, subtotal DECIMAL(12,2) NOT NULL DEFAULT 0, descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
 total DECIMAL(12,2) GENERATED ALWAYS AS (subtotal-descuento) STORED,
 estado ENUM('pendiente','recibida','cancelada') NOT NULL DEFAULT 'pendiente', observaciones TEXT,
 CHECK(subtotal>=0 AND descuento BETWEEN 0 AND subtotal),
 FOREIGN KEY(id_proveedor) REFERENCES proveedores(id_proveedor), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario), FOREIGN KEY(id_almacen) REFERENCES almacenes(id_almacen), INDEX(estado,fecha_compra)
) ENGINE=InnoDB;
CREATE TABLE detalle_compras (
 id_detalle_compra INT AUTO_INCREMENT PRIMARY KEY, id_compra INT NOT NULL, id_variante INT NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), costo_unitario DECIMAL(12,2) NOT NULL CHECK(costo_unitario>=0),
 subtotal DECIMAL(12,2) GENERATED ALWAYS AS (cantidad*costo_unitario) STORED,
 FOREIGN KEY(id_compra) REFERENCES compras(id_compra), FOREIGN KEY(id_variante) REFERENCES producto_variantes(id_variante)
) ENGINE=InnoDB;
CREATE TABLE metodos_pago (
 id_metodo_pago INT AUTO_INCREMENT PRIMARY KEY, nombre VARCHAR(60) NOT NULL UNIQUE, estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;
CREATE TABLE pedidos (
 id_pedido INT AUTO_INCREMENT PRIMARY KEY, id_cliente INT NOT NULL, id_direccion INT, id_almacen INT NOT NULL,
 numero_pedido VARCHAR(30) NOT NULL UNIQUE, fecha_pedido DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 subtotal DECIMAL(12,2) NOT NULL DEFAULT 0, descuento DECIMAL(12,2) NOT NULL DEFAULT 0, costo_envio DECIMAL(12,2) NOT NULL DEFAULT 0,
 total DECIMAL(12,2) GENERATED ALWAYS AS (subtotal-descuento+costo_envio) STORED,
 estado ENUM('pendiente','confirmado','preparando','enviado','entregado','cancelado') NOT NULL DEFAULT 'pendiente',
 tipo_entrega ENUM('recoger','envio') NOT NULL DEFAULT 'recoger', direccion_entrega TEXT, observaciones TEXT,
 CHECK(subtotal>=0 AND descuento BETWEEN 0 AND subtotal AND costo_envio>=0),
 CHECK(tipo_entrega='recoger' OR (id_direccion IS NOT NULL AND direccion_entrega IS NOT NULL)),
 UNIQUE(id_pedido,id_almacen), UNIQUE(id_pedido,id_cliente,id_almacen),
 FOREIGN KEY(id_cliente) REFERENCES clientes(id_cliente), FOREIGN KEY(id_cliente,id_direccion) REFERENCES direcciones_cliente(id_cliente,id_direccion), FOREIGN KEY(id_almacen) REFERENCES almacenes(id_almacen), INDEX(estado,fecha_pedido)
) ENGINE=InnoDB;
CREATE TABLE detalle_pedidos (
 id_detalle_pedido INT AUTO_INCREMENT PRIMARY KEY, id_pedido INT NOT NULL, id_variante INT NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), precio_unitario DECIMAL(12,2) NOT NULL CHECK(precio_unitario>=0),
 subtotal DECIMAL(12,2) GENERATED ALWAYS AS (cantidad*precio_unitario) STORED,
 UNIQUE(id_pedido,id_variante), FOREIGN KEY(id_pedido) REFERENCES pedidos(id_pedido), FOREIGN KEY(id_variante) REFERENCES producto_variantes(id_variante)
) ENGINE=InnoDB;
CREATE TABLE apartados (
 id_apartado INT AUTO_INCREMENT PRIMARY KEY, id_cliente INT NOT NULL, id_usuario INT NOT NULL, id_almacen INT NOT NULL,
 numero_apartado VARCHAR(40) NOT NULL UNIQUE, fecha_apartado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, fecha_vencimiento DATETIME NOT NULL,
 subtotal DECIMAL(12,2) NOT NULL DEFAULT 0, descuento DECIMAL(12,2) NOT NULL DEFAULT 0,
 total DECIMAL(12,2) GENERATED ALWAYS AS (subtotal-descuento) STORED,
 estado ENUM('activo','liquidado','convertido_venta','cancelado','vencido') NOT NULL DEFAULT 'activo',
 CHECK(subtotal>=0 AND descuento BETWEEN 0 AND subtotal), CHECK(fecha_vencimiento>fecha_apartado),
 UNIQUE(id_apartado,id_almacen), UNIQUE(id_apartado,id_cliente,id_almacen),
 FOREIGN KEY(id_cliente) REFERENCES clientes(id_cliente), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario), FOREIGN KEY(id_almacen) REFERENCES almacenes(id_almacen), INDEX(estado,fecha_vencimiento)
) ENGINE=InnoDB;
CREATE TABLE detalle_apartados (
 id_detalle_apartado INT AUTO_INCREMENT PRIMARY KEY, id_apartado INT NOT NULL, id_variante INT NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), precio_unitario DECIMAL(12,2) NOT NULL CHECK(precio_unitario>=0),
 subtotal DECIMAL(12,2) GENERATED ALWAYS AS (cantidad*precio_unitario) STORED,
 UNIQUE(id_apartado,id_variante), FOREIGN KEY(id_apartado) REFERENCES apartados(id_apartado), FOREIGN KEY(id_variante) REFERENCES producto_variantes(id_variante)
) ENGINE=InnoDB;
CREATE TABLE ventas (
 id_venta INT AUTO_INCREMENT PRIMARY KEY, id_cliente INT, id_usuario INT NOT NULL, id_pedido INT UNIQUE, id_apartado INT UNIQUE, id_almacen INT NOT NULL,
 numero_ticket VARCHAR(40) NOT NULL UNIQUE, fecha_venta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 subtotal DECIMAL(12,2) NOT NULL DEFAULT 0, descuento DECIMAL(12,2) NOT NULL DEFAULT 0, costo_envio DECIMAL(12,2) NOT NULL DEFAULT 0,
 total DECIMAL(12,2) GENERATED ALWAYS AS (subtotal-descuento+costo_envio) STORED,
 estado ENUM('pendiente','completada','cancelada') NOT NULL DEFAULT 'pendiente', observaciones TEXT,
 CHECK(subtotal>=0 AND descuento BETWEEN 0 AND subtotal AND costo_envio>=0),
 CHECK(id_pedido IS NULL OR id_apartado IS NULL), CHECK((id_pedido IS NULL AND id_apartado IS NULL) OR id_cliente IS NOT NULL),
 FOREIGN KEY(id_cliente) REFERENCES clientes(id_cliente), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario), FOREIGN KEY(id_almacen) REFERENCES almacenes(id_almacen),
 FOREIGN KEY(id_pedido,id_cliente,id_almacen) REFERENCES pedidos(id_pedido,id_cliente,id_almacen),
 FOREIGN KEY(id_apartado,id_cliente,id_almacen) REFERENCES apartados(id_apartado,id_cliente,id_almacen), INDEX(estado,fecha_venta)
) ENGINE=InnoDB;
CREATE TABLE detalle_ventas (
 id_detalle_venta INT AUTO_INCREMENT PRIMARY KEY, id_venta INT NOT NULL, id_variante INT NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), precio_unitario DECIMAL(12,2) NOT NULL CHECK(precio_unitario>=0), costo_unitario DECIMAL(12,2) NOT NULL CHECK(costo_unitario>=0),
 descuento DECIMAL(12,2) NOT NULL DEFAULT 0, subtotal DECIMAL(12,2) GENERATED ALWAYS AS (cantidad*precio_unitario-descuento) STORED,
 CHECK(descuento BETWEEN 0 AND cantidad*precio_unitario), UNIQUE(id_venta,id_detalle_venta),
 FOREIGN KEY(id_venta) REFERENCES ventas(id_venta), FOREIGN KEY(id_variante) REFERENCES producto_variantes(id_variante)
) ENGINE=InnoDB;
CREATE TABLE pagos (
 id_pago INT AUTO_INCREMENT PRIMARY KEY, id_venta INT, id_pedido INT, id_metodo_pago INT NOT NULL,
 referencia VARCHAR(150), monto DECIMAL(12,2) NOT NULL CHECK(monto>0), fecha_pago DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 estado ENUM('confirmado','pendiente','rechazado','reembolsado') NOT NULL DEFAULT 'pendiente',
 CHECK((id_venta IS NOT NULL)+(id_pedido IS NOT NULL)=1),
 FOREIGN KEY(id_venta) REFERENCES ventas(id_venta), FOREIGN KEY(id_pedido) REFERENCES pedidos(id_pedido), FOREIGN KEY(id_metodo_pago) REFERENCES metodos_pago(id_metodo_pago)
) ENGINE=InnoDB;
CREATE TABLE pagos_apartados (
 id_pago_apartado INT AUTO_INCREMENT PRIMARY KEY, id_apartado INT NOT NULL, id_metodo_pago INT NOT NULL, id_usuario INT NOT NULL,
 monto DECIMAL(12,2) NOT NULL CHECK(monto>0), referencia VARCHAR(150), fecha_pago DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 estado ENUM('confirmado','pendiente','rechazado','reembolsado') NOT NULL DEFAULT 'pendiente',
 FOREIGN KEY(id_apartado) REFERENCES apartados(id_apartado), FOREIGN KEY(id_metodo_pago) REFERENCES metodos_pago(id_metodo_pago), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario)
) ENGINE=InnoDB;
CREATE TABLE devoluciones (
 id_devolucion INT AUTO_INCREMENT PRIMARY KEY, id_venta INT NOT NULL, id_usuario INT NOT NULL,
 numero_devolucion VARCHAR(40) NOT NULL UNIQUE, fecha_devolucion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, motivo TEXT,
 total_devolucion DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK(total_devolucion>=0), estado ENUM('pendiente','aprobada','rechazada') NOT NULL DEFAULT 'pendiente',
 UNIQUE(id_devolucion,id_venta), FOREIGN KEY(id_venta) REFERENCES ventas(id_venta), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario), INDEX(estado,fecha_devolucion)
) ENGINE=InnoDB;
CREATE TABLE detalle_devoluciones (
 id_detalle_devolucion INT AUTO_INCREMENT PRIMARY KEY, id_devolucion INT NOT NULL, id_venta INT NOT NULL, id_detalle_venta INT NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), monto_unitario DECIMAL(12,2) NOT NULL CHECK(monto_unitario>=0),
 subtotal DECIMAL(12,2) GENERATED ALWAYS AS (cantidad*monto_unitario) STORED, motivo VARCHAR(255), reingresa_inventario BOOLEAN NOT NULL DEFAULT TRUE,
 UNIQUE(id_devolucion,id_detalle_venta), FOREIGN KEY(id_devolucion,id_venta) REFERENCES devoluciones(id_devolucion,id_venta), FOREIGN KEY(id_venta,id_detalle_venta) REFERENCES detalle_ventas(id_venta,id_detalle_venta)
) ENGINE=InnoDB;
CREATE TABLE reservas_inventario (
 id_reserva BIGINT AUTO_INCREMENT PRIMARY KEY, id_inventario INT NOT NULL, id_variante INT NOT NULL, id_almacen INT NOT NULL,
 id_pedido INT, id_apartado INT, cantidad INT NOT NULL CHECK(cantidad>0),
 fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, fecha_vencimiento DATETIME NOT NULL,
 estado ENUM('activa','consumida','liberada','vencida') NOT NULL DEFAULT 'activa',
 CHECK((id_pedido IS NOT NULL)+(id_apartado IS NOT NULL)=1), CHECK(fecha_vencimiento>fecha_creacion),
 UNIQUE(id_pedido,id_variante), UNIQUE(id_apartado,id_variante),
 FOREIGN KEY(id_inventario,id_variante,id_almacen) REFERENCES inventario(id_inventario,id_variante,id_almacen),
 FOREIGN KEY(id_pedido,id_almacen) REFERENCES pedidos(id_pedido,id_almacen), FOREIGN KEY(id_apartado,id_almacen) REFERENCES apartados(id_apartado,id_almacen),
 FOREIGN KEY(id_pedido,id_variante) REFERENCES detalle_pedidos(id_pedido,id_variante), FOREIGN KEY(id_apartado,id_variante) REFERENCES detalle_apartados(id_apartado,id_variante), INDEX(estado,fecha_vencimiento)
) ENGINE=InnoDB;
CREATE TABLE movimientos_inventario (
 id_movimiento BIGINT AUTO_INCREMENT PRIMARY KEY, id_inventario INT NOT NULL, id_usuario INT NOT NULL,
 tipo_movimiento ENUM('entrada_compra','salida_venta','entrada_devolucion','salida_devolucion','entrada_ajuste','salida_ajuste','entrada_inicial','reserva','liberacion_reserva','consumo_reserva','cancelacion_venta') NOT NULL,
 cantidad INT NOT NULL CHECK(cantidad>0), stock_anterior INT NOT NULL, stock_nuevo INT NOT NULL,
 reservado_anterior INT NOT NULL DEFAULT 0, reservado_nuevo INT NOT NULL DEFAULT 0,
 id_compra INT, id_venta INT, id_devolucion INT, id_reserva BIGINT, observaciones TEXT,
 fecha_movimiento DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK(stock_anterior>=0 AND stock_nuevo>=0 AND reservado_anterior BETWEEN 0 AND stock_anterior AND reservado_nuevo BETWEEN 0 AND stock_nuevo),
 FOREIGN KEY(id_inventario) REFERENCES inventario(id_inventario), FOREIGN KEY(id_usuario) REFERENCES usuarios(id_usuario),
 FOREIGN KEY(id_compra) REFERENCES compras(id_compra), FOREIGN KEY(id_venta) REFERENCES ventas(id_venta), FOREIGN KEY(id_devolucion) REFERENCES devoluciones(id_devolucion), FOREIGN KEY(id_reserva) REFERENCES reservas_inventario(id_reserva), INDEX(id_inventario,fecha_movimiento), INDEX(tipo_movimiento,fecha_movimiento)
) ENGINE=InnoDB;
CREATE TABLE configuracion (
 id_configuracion INT AUTO_INCREMENT PRIMARY KEY, clave VARCHAR(100) NOT NULL UNIQUE, valor TEXT, descripcion VARCHAR(255), fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Reservas: el motor mantiene el contador y el stock fisico de forma atomica.
-- El servicio debe envolver documento, reserva y auditoria en una transaccion.
-- Una reserva consumida descuenta stock; no volver a descontarlo al vender.
DELIMITER $$
CREATE TRIGGER reserva_insert BEFORE INSERT ON reservas_inventario FOR EACH ROW
BEGIN
 IF NEW.estado <> 'activa' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='La reserva debe iniciar activa'; END IF;
 UPDATE inventario SET stock_reservado=stock_reservado+NEW.cantidad
 WHERE id_inventario=NEW.id_inventario AND stock_actual-stock_reservado>=NEW.cantidad;
 IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Stock insuficiente para reserva'; END IF;
END$$
CREATE TRIGGER reserva_update BEFORE UPDATE ON reservas_inventario FOR EACH ROW
BEGIN
 IF NEW.id_inventario<>OLD.id_inventario OR NEW.id_variante<>OLD.id_variante OR NEW.id_almacen<>OLD.id_almacen OR NEW.cantidad<>OLD.cantidad OR NOT (NEW.id_pedido <=> OLD.id_pedido) OR NOT (NEW.id_apartado <=> OLD.id_apartado) OR NEW.id_reserva<>OLD.id_reserva THEN
 SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='No se permite cambiar el origen o cantidad de una reserva'; END IF;
 IF OLD.estado<>NEW.estado THEN
  IF OLD.estado<>'activa' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Reserva ya finalizada'; END IF;
  IF NEW.estado='consumida' AND OLD.fecha_vencimiento<=CURRENT_TIMESTAMP THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Reserva expirada'; END IF;
  IF NEW.estado='vencida' AND OLD.fecha_vencimiento>CURRENT_TIMESTAMP THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Reserva aun vigente'; END IF;
  UPDATE inventario SET stock_reservado=stock_reservado-OLD.cantidad,
   stock_actual=stock_actual-IF(NEW.estado='consumida',OLD.cantidad,0)
  WHERE id_inventario=OLD.id_inventario AND stock_reservado>=OLD.cantidad;
  IF ROW_COUNT()<>1 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Contador de reservas inconsistente'; END IF;
 END IF;
END$$
CREATE TRIGGER reserva_delete BEFORE DELETE ON reservas_inventario FOR EACH ROW
BEGIN
 SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Conservar historial de reservas';
END$$
DELIMITER ;

CREATE VIEW vista_inventario_disponible AS
SELECT i.id_inventario,p.id_producto,p.nombre producto,p.modelo,m.nombre marca,t.valor talla,t.sistema,c.nombre color,pv.id_variante,pv.sku,a.id_almacen,a.nombre almacen,i.stock_actual,i.stock_reservado,i.stock_disponible,i.stock_minimo
FROM inventario i JOIN producto_variantes pv USING(id_variante) JOIN productos p USING(id_producto)
LEFT JOIN marcas m USING(id_marca) JOIN tallas t USING(id_talla) JOIN colores c USING(id_color) JOIN almacenes a USING(id_almacen);
CREATE VIEW vista_stock_bajo AS SELECT * FROM vista_inventario_disponible WHERE stock_disponible<=stock_minimo;
CREATE VIEW vista_ventas_diarias AS SELECT DATE(fecha_venta) fecha,COUNT(*) cantidad_ventas,SUM(total) total_vendido FROM ventas WHERE estado='completada' GROUP BY DATE(fecha_venta);
CREATE VIEW vista_productos_mas_vendidos AS SELECT p.id_producto,p.nombre producto,p.modelo,SUM(d.cantidad) unidades_vendidas,SUM(d.subtotal) importe_vendido FROM detalle_ventas d JOIN ventas v USING(id_venta) JOIN producto_variantes pv USING(id_variante) JOIN productos p USING(id_producto) WHERE v.estado='completada' GROUP BY p.id_producto,p.nombre,p.modelo;
CREATE VIEW vista_apartados_saldo AS SELECT a.id_apartado,a.numero_apartado,a.total,a.estado,COALESCE(p.abonado,0) abonado,a.total-COALESCE(p.abonado,0) saldo FROM apartados a LEFT JOIN (SELECT id_apartado,SUM(monto) abonado FROM pagos_apartados WHERE estado='confirmado' GROUP BY id_apartado) p USING(id_apartado);
CREATE VIEW vista_reservas_vencidas AS SELECT * FROM reservas_inventario WHERE estado='activa' AND fecha_vencimiento<=CURRENT_TIMESTAMP;
CREATE VIEW vista_control_reservas AS SELECT i.id_inventario,i.stock_reservado,COALESCE(r.cantidad,0) reservado_documentos FROM inventario i LEFT JOIN (SELECT id_inventario,SUM(cantidad) cantidad FROM reservas_inventario WHERE estado='activa' GROUP BY id_inventario) r USING(id_inventario) WHERE i.stock_reservado<>COALESCE(r.cantidad,0);

START TRANSACTION;
INSERT INTO roles(nombre,descripcion) VALUES ('Administrador','Control general'),('Vendedor','Operaciones comerciales'),('Comprador','Compras en linea');
INSERT INTO permisos(nombre,modulo) VALUES
('dashboard.ver','Dashboard'),('usuarios.ver','Usuarios'),('usuarios.crear','Usuarios'),('usuarios.editar','Usuarios'),('usuarios.eliminar','Usuarios'),('roles.gestionar','Usuarios'),
('productos.ver','Productos'),('productos.crear','Productos'),('productos.editar','Productos'),('productos.eliminar','Productos'),('categorias.gestionar','Catalogo'),('marcas.gestionar','Catalogo'),('tallas.gestionar','Catalogo'),('colores.gestionar','Catalogo'),
('inventario.ver','Inventario'),('inventario.ajustar','Inventario'),('ventas.ver','Ventas'),('ventas.crear','Ventas'),('ventas.cancelar','Ventas'),('compras.ver','Compras'),('compras.crear','Compras'),('compras.recibir','Compras'),('clientes.ver','Clientes'),('clientes.crear','Clientes'),('clientes.editar','Clientes'),('reportes.ver','Reportes'),('proveedores.gestionar','Proveedores'),('pedidos.gestionar','Pedidos'),('apartados.gestionar','Apartados'),('devoluciones.gestionar','Devoluciones'),('devoluciones.aprobar','Devoluciones'),('configuracion.gestionar','Configuracion'),('catalogo.ver','Tienda'),('pedidos.crear','Tienda'),('pedidos.propios','Tienda'),('perfil.propio','Tienda');
INSERT INTO rol_permisos SELECT r.id_rol,p.id_permiso FROM roles r CROSS JOIN permisos p WHERE r.nombre='Administrador';
INSERT INTO rol_permisos SELECT r.id_rol,p.id_permiso FROM roles r CROSS JOIN permisos p WHERE r.nombre='Vendedor' AND p.nombre IN ('dashboard.ver','productos.ver','inventario.ver','ventas.ver','ventas.crear','clientes.ver','clientes.crear','clientes.editar','apartados.gestionar','devoluciones.gestionar','pedidos.gestionar');
INSERT INTO rol_permisos SELECT r.id_rol,p.id_permiso FROM roles r CROSS JOIN permisos p WHERE r.nombre='Comprador' AND p.nombre IN ('catalogo.ver','pedidos.crear','pedidos.propios','perfil.propio');
INSERT INTO metodos_pago(nombre) VALUES ('Efectivo'),('Tarjeta'),('Transferencia'),('Deposito');
INSERT INTO almacenes(nombre,ubicacion) VALUES ('Almacen principal','Tlapa de Comonfort, Guerrero');
INSERT INTO categorias(nombre) VALUES ('Tenis'),('Zapatos'),('Sandalias'),('Botas'),('Pantuflas');
INSERT INTO colores(nombre,codigo_hex) VALUES ('Negro','#000000'),('Blanco','#FFFFFF'),('Cafe','#795548'),('Azul','#0000FF'),('Gris','#808080'),('Rojo','#FF0000');
INSERT INTO tallas(valor) VALUES ('18'),('19'),('20'),('21'),('22'),('22.5'),('23'),('23.5'),('24'),('24.5'),('25'),('25.5'),('26'),('26.5'),('27'),('27.5'),('28'),('28.5'),('29'),('30');
INSERT INTO configuracion(clave,valor,descripcion) VALUES ('nombre_comercial','CHINO''S SHOES','Nombre comercial'),('moneda','MXN','Moneda'),('ciudad','Tlapa de Comonfort','Ciudad'),('estado','Guerrero','Estado'),('pais','Mexico','Pais'),('stock_minimo_default','2','Umbral inicial'),('ticket_encabezado','Gracias por su compra','Mensaje de ticket');
COMMIT;
-- No se crean usuarios con contrasenas predeterminadas.
-- El backend debe crear el primer administrador con Argon2id.
-- Pendiente en servicios: totales de encabezados, limites de devolucion,
-- autorizacion, auditoria, conciliacion de pagos, expiracion de reservas,
-- estados de documentos, validacion de cantidad reservada contra detalle,
-- y transacciones de compra/venta/devolucion. No editar stock_reservado directamente.
-- Las vistas de ventas muestran importes brutos, sin descontar devoluciones.
SELECT COUNT(*) AS tablas FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
