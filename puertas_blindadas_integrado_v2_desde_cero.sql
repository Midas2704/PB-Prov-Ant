-- ============================================================

-- Sistema Puertas Blindadas - Base de datos integrada

-- Paso 12: SQL PostgreSQL

-- Version integrada actualizada con cambios minimos acordados
-- Generado desde Paso 11 Modelo fisico PostgreSQL y ajustado para ejecucion desde cero

-- Nota: el draw.io queda pendiente por instrucción de la usuaria.

-- ============================================================


BEGIN;


DROP SCHEMA IF EXISTS puertas_blindadas_integrado CASCADE;

CREATE SCHEMA puertas_blindadas_integrado;

SET search_path TO puertas_blindadas_integrado;


-- =========================

-- 1. Tablas base

-- =========================


-- ---- A. Seguridad, usuarios, perfiles y auditoría ----


-- Tabla: perfil

-- Trazabilidad: RN-PB-001, RN-PB-004, RN-PB-005

CREATE TABLE perfil (
    id_perfil BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_perfil VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_perfil_id_perfil PRIMARY KEY (id_perfil),
    CONSTRAINT uk_perfil_nombre_perfil UNIQUE (nombre_perfil)
);


-- Tabla: permiso

-- Trazabilidad: RN-PB-004, RN-PB-005

CREATE TABLE permiso (
    id_permiso BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    modulo VARCHAR(150) NOT NULL,
    accion VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_permiso_id_permiso PRIMARY KEY (id_permiso),
    CONSTRAINT uk_permiso_modulo_accion UNIQUE (modulo, accion)
);


-- Tabla: perfil_permiso

-- Trazabilidad: RN-PB-004, RN-PB-005

CREATE TABLE perfil_permiso (
    id_perfil BIGINT NOT NULL,
    id_permiso BIGINT NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_perfil_permiso_id_perfil_id_permiso PRIMARY KEY (id_perfil, id_permiso)
);


-- Tabla: empleado

-- Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-105

CREATE TABLE empleado (
    rut_empleado VARCHAR(12) NOT NULL,
    nombres_empleado VARCHAR(150) NOT NULL,
    apellido_paterno_empleado VARCHAR(150) NOT NULL,
    apellido_materno_empleado VARCHAR(150),
    fecha_nacimiento DATE,
    cargo VARCHAR(150),
    sueldo_base NUMERIC(14,2),
    fecha_ingreso DATE DEFAULT CURRENT_DATE,
    tipo_vinculo_laboral VARCHAR(80),
    prevision_salud VARCHAR(120),
    afp VARCHAR(120),
    seguro_cesantia BOOLEAN DEFAULT FALSE,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_empleado_rut_empleado PRIMARY KEY (rut_empleado),
    CONSTRAINT ck_empleado_rut_empleado CHECK (length(rut_empleado) >= 7),
    CONSTRAINT ck_empleado_sueldo_base CHECK (sueldo_base IS NULL OR sueldo_base >= 0),
    CONSTRAINT ck_empleado_fecha_nacimiento CHECK (fecha_nacimiento IS NULL OR fecha_nacimiento <= CURRENT_DATE),
    CONSTRAINT ck_empleado_fecha_ingreso CHECK (fecha_ingreso IS NULL OR fecha_ingreso <= CURRENT_DATE),
    CONSTRAINT ck_empleado_tipo_vinculo CHECK (tipo_vinculo_laboral IS NULL OR tipo_vinculo_laboral IN ('contrato','boleta','honorarios','externo','otro'))
);


-- Tabla: especialidad

-- Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-103, RN-PB-105

CREATE TABLE especialidad (
    id_especialidad BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_especialidad VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_especialidad_id_especialidad PRIMARY KEY (id_especialidad)
);


-- Tabla: empleado_especialidad

-- Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-103

CREATE TABLE empleado_especialidad (
    rut_empleado VARCHAR(12) NOT NULL,
    id_especialidad BIGINT NOT NULL,
    fecha_desde DATE,
    fecha_hasta DATE,
    vigente BOOLEAN DEFAULT TRUE,
    observacion TEXT,
    CONSTRAINT pk_empleado_especialidad_rut_empleado_id_especialidad PRIMARY KEY (rut_empleado, id_especialidad),
    CONSTRAINT ck_empleado_especialidad_rut_empleado CHECK (length(rut_empleado) >= 7)
);


-- Tabla: usuario

-- Trazabilidad: RN-PB-001, RN-PB-002, RN-PB-006

CREATE TABLE usuario (
    id_usuario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_usuario VARCHAR(12),
    nombre_usuario VARCHAR(150),
    correo VARCHAR(150),
    username TEXT,
    password_hash VARCHAR(255),
    estado_cuenta VARCHAR(150) NOT NULL,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_ultima_conexion TIMESTAMPTZ,
    id_perfil BIGINT,
    rut_empleado VARCHAR(12),
    CONSTRAINT pk_usuario_id_usuario PRIMARY KEY (id_usuario),
    CONSTRAINT uk_usuario_username UNIQUE (username),
    CONSTRAINT uk_usuario_correo UNIQUE (correo),
    CONSTRAINT uk_usuario_rut_usuario UNIQUE (rut_usuario),
    CONSTRAINT ck_usuario_rut_usuario CHECK (length(rut_usuario) >= 7),
    CONSTRAINT ck_usuario_correo CHECK (correo IS NULL OR correo LIKE '%@%'),
    CONSTRAINT ck_usuario_rut_empleado CHECK (length(rut_empleado) >= 7)
);


-- Tabla: recuperacion_contrasena

-- Trazabilidad: RN-PB-003

CREATE TABLE recuperacion_contrasena (
    id_recuperacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario BIGINT,
    codigo_o_token VARCHAR(255),
    fecha_generacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_expiracion TIMESTAMPTZ,
    intentos_fallidos INTEGER DEFAULT 0,
    estado VARCHAR(150) NOT NULL,
    bloqueado_hasta TIMESTAMPTZ,
    CONSTRAINT pk_recuperacion_contrasena_id_recuperacion PRIMARY KEY (id_recuperacion),
    CONSTRAINT ck_recuperacion_contrasena_general CHECK (fecha_expiracion > fecha_generacion)
);


-- Tabla: sesion_usuario

-- Trazabilidad: RN-PB-002, RN-PB-109

CREATE TABLE sesion_usuario (
    id_sesion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario BIGINT,
    token_sesion VARCHAR(255),
    fecha_inicio TIMESTAMPTZ,
    fecha_expiracion DATE,
    fecha_cierre TIMESTAMPTZ,
    estado VARCHAR(150) NOT NULL,
    origen VARCHAR(150),
    CONSTRAINT pk_sesion_usuario_id_sesion PRIMARY KEY (id_sesion)
);


-- Tabla: evento_auditoria

-- Trazabilidad: RN-PB-007, RN-PB-008, RN-PB-009, RN-PB-112

CREATE TABLE evento_auditoria (
    id_evento BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario BIGINT,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    accion_realizada VARCHAR(150),
    entidad_afectada TEXT,
    registro_afectado TEXT,
    motivo TEXT,
    observacion TEXT,
    ip_origen INET,
    CONSTRAINT pk_evento_auditoria_id_evento PRIMARY KEY (id_evento)
);


-- Tabla: detalle_evento_auditoria

-- Trazabilidad: RN-PB-007, RN-PB-008, RN-PB-019

CREATE TABLE detalle_evento_auditoria (
    id_detalle_evento BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_evento BIGINT,
    campo_modificado VARCHAR(150),
    valor_anterior TEXT,
    valor_nuevo TEXT,
    observacion TEXT,
    CONSTRAINT pk_detalle_evento_auditoria_id_detalle_evento PRIMARY KEY (id_detalle_evento)
);


-- Tabla: documento_respaldo

-- Trazabilidad: RN-PB-010, RN-PB-034, RN-PB-048, RN-PB-051, RN-PB-084

CREATE TABLE documento_respaldo (
    id_respaldo BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    tipo_respaldo VARCHAR(150),
    archivo_url TEXT,
    fecha_carga TIMESTAMPTZ NOT NULL DEFAULT now(),
    estado_validacion VARCHAR(150) NOT NULL,
    observacion TEXT,
    es_inmutable BOOLEAN DEFAULT FALSE,
    id_usuario_carga BIGINT,
    id_usuario_valida BIGINT,
    id_proyecto BIGINT,
    id_nota_venta BIGINT,
    id_pago_cliente BIGINT,
    id_factura_compra BIGINT,
    id_pago_proveedor BIGINT,
    id_gasto_caja BIGINT,
    id_documento_tributario BIGINT,
    id_servicio_terreno BIGINT,
    id_liquidacion BIGINT,
    CONSTRAINT pk_documento_respaldo_id_respaldo PRIMARY KEY (id_respaldo)
);


-- ---- B. Clientes, contactos, obras y ficha financiera ----


-- Tabla: tipo_cliente

-- Trazabilidad: RN-PB-011, RN-PB-012

CREATE TABLE tipo_cliente (
    id_tipo_cliente BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_tipo_cliente VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tipo_cliente_id_tipo_cliente PRIMARY KEY (id_tipo_cliente),
    CONSTRAINT uk_tipo_cliente_nombre_tipo_cliente UNIQUE (nombre_tipo_cliente)
);


-- Tabla: cliente

-- Trazabilidad: RN-PB-011, RN-PB-012, RN-PB-017, RN-PB-020

CREATE TABLE cliente (
    rut_cliente VARCHAR(12) NOT NULL,
    id_tipo_cliente BIGINT,
    razon_social VARCHAR(150),
    nombres_cliente VARCHAR(150),
    apellido_paterno_cliente VARCHAR(150),
    apellido_materno_cliente VARCHAR(150),
    telefono_principal VARCHAR(30),
    correo_principal VARCHAR(150),
    calle_principal VARCHAR(150),
    numero_principal VARCHAR(80),
    depto_oficina_principal VARCHAR(150),
    complemento_direccion_principal TEXT,
    comuna VARCHAR(150),
    region VARCHAR(150),
    estado_cliente VARCHAR(150),
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT now(),
    observaciones TEXT,
    CONSTRAINT pk_cliente_rut_cliente PRIMARY KEY (rut_cliente),
    CONSTRAINT ck_cliente_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_cliente_correo_principal CHECK (correo_principal IS NULL OR correo_principal LIKE '%@%')
);


-- Tabla: contacto_cliente

-- Trazabilidad: RN-PB-012, RN-PB-013

CREATE TABLE contacto_cliente (
    id_contacto BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    nombres_contacto VARCHAR(150),
    apellido_paterno_contacto VARCHAR(150),
    apellido_materno_contacto VARCHAR(150),
    cargo VARCHAR(150),
    telefono VARCHAR(30),
    correo VARCHAR(150),
    tipo_contacto VARCHAR(150),
    es_principal BOOLEAN DEFAULT FALSE,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_contacto_cliente_id_contacto PRIMARY KEY (id_contacto),
    CONSTRAINT ck_contacto_cliente_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_contacto_cliente_correo CHECK (correo IS NULL OR correo LIKE '%@%')
);


-- Tabla: representante_legal

-- Trazabilidad: RN-PB-012, RN-PB-013

CREATE TABLE representante_legal (
    id_representante BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    rut_representante VARCHAR(12),
    nombres_representante VARCHAR(150),
    apellido_paterno_representante VARCHAR(150),
    apellido_materno_representante VARCHAR(150),
    telefono VARCHAR(30),
    correo VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_representante_legal_id_representante PRIMARY KEY (id_representante),
    CONSTRAINT ck_representante_legal_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_representante_legal_rut_representante CHECK (length(rut_representante) >= 7),
    CONSTRAINT ck_representante_legal_correo CHECK (correo IS NULL OR correo LIKE '%@%')
);


-- Tabla: ficha_cliente

-- Trazabilidad: RN-PB-016, RN-PB-017, RN-PB-092, RN-PB-108

CREATE TABLE ficha_cliente (
    rut_cliente VARCHAR(12) NOT NULL,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    observaciones TEXT,
    CONSTRAINT pk_ficha_cliente_rut_cliente PRIMARY KEY (rut_cliente),
    CONSTRAINT ck_ficha_cliente_rut_cliente CHECK (length(rut_cliente) >= 7)
);


-- Tabla: obra

-- Trazabilidad: RN-PB-014, RN-PB-015, RN-PB-039

CREATE TABLE obra (
    id_obra BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    nombre_obra VARCHAR(150),
    calle_obra VARCHAR(150),
    numero_obra VARCHAR(80),
    depto_oficina_obra VARCHAR(150),
    complemento_direccion_obra TEXT,
    comuna VARCHAR(150),
    region VARCHAR(150),
    referencia TEXT,
    tipo_obra VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    observaciones TEXT,
    CONSTRAINT pk_obra_id_obra PRIMARY KEY (id_obra),
    CONSTRAINT ck_obra_rut_cliente CHECK (length(rut_cliente) >= 7)
);


-- Tabla: proyecto_obra

-- Trazabilidad: RN-PB-014, RN-PB-021, RN-PB-039

CREATE TABLE proyecto_obra (
    id_proyecto BIGINT NOT NULL,
    id_obra BIGINT NOT NULL,
    rol_obra TEXT,
    observacion TEXT,
    CONSTRAINT pk_proyecto_obra_id_proyecto_id_obra PRIMARY KEY (id_proyecto, id_obra)
);


-- Tabla: medicion_obra

-- Trazabilidad: RN-PB-015, RN-PB-030, RN-PB-052

CREATE TABLE medicion_obra (
    id_medicion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_obra BIGINT,
    id_especificacion_puerta BIGINT,
    id_servicio_terreno BIGINT,
    zona VARCHAR(150),
    ancho_vano NUMERIC(12,4),
    alto_vano NUMERIC(12,4),
    ancho_alojamiento NUMERIC(12,4),
    alto_alojamiento NUMERIC(12,4),
    material_marco_actual VARCHAR(150),
    material_vano VARCHAR(150),
    observaciones TEXT,
    CONSTRAINT pk_medicion_obra_id_medicion PRIMARY KEY (id_medicion),
    CONSTRAINT ck_medicion_obra_ancho_vano CHECK (ancho_vano >= 0),
    CONSTRAINT ck_medicion_obra_alto_vano CHECK (alto_vano >= 0),
    CONSTRAINT ck_medicion_obra_ancho_alojamiento CHECK (ancho_alojamiento >= 0),
    CONSTRAINT ck_medicion_obra_alto_alojamiento CHECK (alto_alojamiento >= 0)
);


-- ---- C. Comercial, proyectos, cotizaciones, ventas e ítems ----


-- Tabla: proyecto

-- Trazabilidad: RN-PB-021, RN-PB-022, RN-PB-023, RN-PB-085, RN-PB-091

CREATE TABLE proyecto (
    id_proyecto BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    codigo_proyecto VARCHAR(80),
    nombre_referencia TEXT,
    fecha_ingreso DATE DEFAULT CURRENT_DATE,
    gatillante_ingreso TEXT,
    estado_operacional VARCHAR(150),
    estado_produccion VARCHAR(150),
    estado_instalacion VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_proyecto_id_proyecto PRIMARY KEY (id_proyecto),
    CONSTRAINT ck_proyecto_rut_cliente CHECK (length(rut_cliente) >= 7)
);


-- Tabla: cotizacion

-- Trazabilidad: RN-PB-024, RN-PB-025, RN-PB-026

CREATE TABLE cotizacion (
    id_cotizacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_proyecto BIGINT,
    id_usuario_creador BIGINT,
    numero_cotizacion VARCHAR(80) NOT NULL,
    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vigencia DATE,
    moneda VARCHAR(150) DEFAULT 'CLP',
    tipo_cambio NUMERIC(12,4) DEFAULT 1,
    margen_pct NUMERIC(12,4),
    estado VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_cotizacion_id_cotizacion PRIMARY KEY (id_cotizacion),
    CONSTRAINT uk_cotizacion_numero_cotizacion UNIQUE (numero_cotizacion),
    CONSTRAINT ck_cotizacion_general CHECK (margen_pct >= 0),
    CONSTRAINT ck_cotizacion_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_cotizacion_tipo_cambio CHECK (tipo_cambio > 0),
    CONSTRAINT ck_cotizacion_margen_pct CHECK (margen_pct >= 0)
);


-- Tabla: detalle_cotizacion

-- Trazabilidad: RN-PB-024, RN-PB-025, RN-PB-029

CREATE TABLE detalle_cotizacion (
    id_detalle_cotizacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_cotizacion BIGINT,
    id_producto_terminado BIGINT,
    descripcion_item TEXT,
    cantidad NUMERIC(12,4),
    alto NUMERIC(12,4),
    ancho NUMERIC(12,4),
    espesor NUMERIC(12,4),
    precio_unitario NUMERIC(14,2),
    costo_estimado_unitario NUMERIC(14,2),
    descuento NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_detalle_cotizacion_id_detalle_cotizacion PRIMARY KEY (id_detalle_cotizacion),
    CONSTRAINT ck_detalle_cotizacion_cantidad CHECK (cantidad >= 0),
    CONSTRAINT ck_detalle_cotizacion_alto CHECK (alto >= 0),
    CONSTRAINT ck_detalle_cotizacion_ancho CHECK (ancho >= 0),
    CONSTRAINT ck_detalle_cotizacion_espesor CHECK (espesor >= 0),
    CONSTRAINT ck_detalle_cotizacion_precio_unitario CHECK (precio_unitario >= 0),
    CONSTRAINT ck_detalle_cotizacion_costo_estimado_unitario CHECK (costo_estimado_unitario >= 0),
    CONSTRAINT ck_detalle_cotizacion_descuento CHECK (descuento >= 0)
);


-- Tabla: nota_venta

-- Trazabilidad: RN-PB-027, RN-PB-028, RN-PB-032, RN-PB-033, RN-PB-036

CREATE TABLE nota_venta (
    id_nota_venta BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_proyecto BIGINT,
    id_cotizacion_origen BIGINT,
    id_nota_origen BIGINT,
    numero_nota_venta VARCHAR(80) NOT NULL,
    tipo_nota_venta VARCHAR(150),
    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_max_entrega DATE,
    moneda VARCHAR(150) DEFAULT 'CLP',
    tipo_cambio NUMERIC(12,4) DEFAULT 1,
    descuento NUMERIC(14,2),
    estado_pedido VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_nota_venta_id_nota_venta PRIMARY KEY (id_nota_venta),
    CONSTRAINT uk_nota_venta_numero_nota_venta UNIQUE (numero_nota_venta),
    CONSTRAINT ck_nota_venta_general CHECK (descuento >= 0),
    CONSTRAINT ck_nota_venta_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_nota_venta_tipo_cambio CHECK (tipo_cambio > 0),
    CONSTRAINT ck_nota_venta_descuento CHECK (descuento >= 0)
);


-- Tabla: item_comercial

-- Trazabilidad: RN-PB-029, RN-PB-030, RN-PB-037, RN-PB-039

CREATE TABLE item_comercial (
    id_item_comercial BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_nota_venta BIGINT,
    id_producto_terminado BIGINT,
    descripcion_item TEXT,
    cantidad NUMERIC(12,4),
    alto NUMERIC(12,4),
    ancho NUMERIC(12,4),
    espesor NUMERIC(12,4),
    precio_unitario NUMERIC(14,2),
    descuento NUMERIC(14,2),
    requiere_produccion BOOLEAN DEFAULT FALSE,
    requiere_instalacion BOOLEAN DEFAULT FALSE,
    estado_item VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_item_comercial_id_item_comercial PRIMARY KEY (id_item_comercial),
    CONSTRAINT ck_item_comercial_cantidad CHECK (cantidad >= 0),
    CONSTRAINT ck_item_comercial_alto CHECK (alto >= 0),
    CONSTRAINT ck_item_comercial_ancho CHECK (ancho >= 0),
    CONSTRAINT ck_item_comercial_espesor CHECK (espesor >= 0),
    CONSTRAINT ck_item_comercial_precio_unitario CHECK (precio_unitario >= 0),
    CONSTRAINT ck_item_comercial_descuento CHECK (descuento >= 0)
);


-- Tabla: tipo_producto_terminado

-- Trazabilidad: RN-PB-029, RN-PB-057

CREATE TABLE tipo_producto_terminado (
    id_tipo_producto_terminado BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_tipo VARCHAR(150),
    descripcion TEXT,
    requiere_medidas BOOLEAN DEFAULT TRUE,
    requiere_certificacion BOOLEAN DEFAULT TRUE,
    requiere_produccion BOOLEAN DEFAULT TRUE,
    requiere_instalacion BOOLEAN DEFAULT TRUE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tipo_producto_terminado_id_tipo_producto_terminado PRIMARY KEY (id_tipo_producto_terminado)
);


-- Tabla: producto_terminado

-- Trazabilidad: RN-PB-057, RN-PB-029, RN-PB-085

CREATE TABLE producto_terminado (
    id_producto_terminado BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_tipo_producto_terminado BIGINT,
    id_unidad_medida BIGINT,
    codigo_producto VARCHAR(80) NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_producto_terminado_id_producto_terminado PRIMARY KEY (id_producto_terminado),
    CONSTRAINT uk_producto_terminado_codigo_producto UNIQUE (codigo_producto)
);


-- Tabla: material_producto_terminado

-- Trazabilidad: RN-PB-025, RN-PB-057, RN-PB-075, RN-PB-085

CREATE TABLE material_producto_terminado (
    id_producto_terminado BIGINT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    cantidad_estimada NUMERIC(12,4),
    merma_estimada NUMERIC(12,4),
    observacion TEXT,
    CONSTRAINT pk_material_producto_terminado_id_producto_terminado_sku PRIMARY KEY (id_producto_terminado, sku),
    CONSTRAINT ck_material_producto_terminado_cantidad_estimada CHECK (cantidad_estimada >= 0),
    CONSTRAINT ck_material_producto_terminado_merma_estimada CHECK (merma_estimada >= 0)
);


-- Tabla: especificacion_puerta

-- Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-052

CREATE TABLE especificacion_puerta (
    id_especificacion_puerta BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_item_comercial BIGINT,
    modelo_puerta VARCHAR(150),
    sentido_apertura VARCHAR(150),
    ancho_puerta NUMERIC(12,4),
    alto_puerta NUMERIC(12,4),
    espesor_puerta NUMERIC(12,4),
    ancho_marco NUMERIC(12,4),
    alto_marco NUMERIC(12,4),
    material_marco_actual VARCHAR(150),
    material_vano VARCHAR(150),
    solucion_marco_seguridad VARCHAR(150),
    color VARCHAR(150),
    observaciones TEXT,
    CONSTRAINT pk_especificacion_puerta_id_especificacion_puerta PRIMARY KEY (id_especificacion_puerta),
    CONSTRAINT ck_especificacion_puerta_ancho_puerta CHECK (ancho_puerta >= 0),
    CONSTRAINT ck_especificacion_puerta_alto_puerta CHECK (alto_puerta >= 0),
    CONSTRAINT ck_especificacion_puerta_espesor_puerta CHECK (espesor_puerta >= 0),
    CONSTRAINT ck_especificacion_puerta_ancho_marco CHECK (ancho_marco >= 0),
    CONSTRAINT ck_especificacion_puerta_alto_marco CHECK (alto_marco >= 0)
);


-- Tabla: herraje

-- Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-057

CREATE TABLE herraje (
    id_herraje BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    nombre_herraje VARCHAR(150),
    tipo_herraje VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_herraje_id_herraje PRIMARY KEY (id_herraje)
);


-- Tabla: especificacion_puerta_herraje

-- Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-052

CREATE TABLE especificacion_puerta_herraje (
    id_especificacion_puerta BIGINT NOT NULL,
    id_herraje BIGINT NOT NULL,
    ubicacion TEXT,
    altura NUMERIC(12,4),
    cantidad NUMERIC(12,4),
    observacion TEXT,
    CONSTRAINT pk_especificacion_puerta_herraje_id_especificacion_puerta_id_he PRIMARY KEY (id_especificacion_puerta, id_herraje),
    CONSTRAINT ck_especificacion_puerta_herraje_altura CHECK (altura >= 0),
    CONSTRAINT ck_especificacion_puerta_herraje_cantidad CHECK (cantidad >= 0)
);


-- Tabla: documento_tributario

-- Trazabilidad: RN-PB-034, RN-PB-035, RN-PB-092, RN-PB-100

CREATE TABLE documento_tributario (
    id_documento_tributario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_proyecto BIGINT,
    tipo_documento VARCHAR(150) NOT NULL,
    numero_documento VARCHAR(80) NOT NULL,
    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vencimiento DATE,
    monto_neto NUMERIC(14,2),
    tasa_iva_aplicada NUMERIC(14,2),
    es_exento BOOLEAN DEFAULT FALSE,
    estado_documento VARCHAR(150),
    archivo_url TEXT,
    CONSTRAINT pk_documento_tributario_id_documento_tributario PRIMARY KEY (id_documento_tributario),
    CONSTRAINT uk_documento_tributario_tipo_documento_numero_documento UNIQUE (tipo_documento, numero_documento),
    CONSTRAINT ck_documento_tributario_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_documento_tributario_monto_neto CHECK (monto_neto >= 0),
    CONSTRAINT ck_documento_tributario_tasa_iva_aplicada CHECK (tasa_iva_aplicada >= 0)
);


-- Tabla: documento_nota_venta

-- Trazabilidad: RN-PB-034, RN-PB-035

CREATE TABLE documento_nota_venta (
    id_documento_tributario BIGINT NOT NULL,
    id_nota_venta BIGINT NOT NULL,
    monto_asociado NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_documento_nota_venta_id_documento_tributario_id_nota_venta PRIMARY KEY (id_documento_tributario, id_nota_venta),
    CONSTRAINT ck_documento_nota_venta_general CHECK (monto_asociado >= 0),
    CONSTRAINT ck_documento_nota_venta_monto_asociado CHECK (monto_asociado >= 0)
);


-- ---- D. Terreno, tickets, planificación, producción y cierre ----


-- Tabla: area_trabajo

-- Trazabilidad: RN-PB-075, RN-PB-101, RN-PB-106

CREATE TABLE area_trabajo (
    id_area_trabajo BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_area VARCHAR(150),
    clasificacion VARCHAR(150),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_area_trabajo_id_area_trabajo PRIMARY KEY (id_area_trabajo)
);


-- Tabla: orden_trabajo

-- Trazabilidad: RN-PB-037, RN-PB-038, RN-PB-075, RN-PB-101

CREATE TABLE orden_trabajo (
    id_orden_trabajo BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proyecto BIGINT,
    id_item_comercial BIGINT,
    id_area_trabajo BIGINT,
    id_usuario_creador BIGINT,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    tipo_orden VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    alto_requerido NUMERIC(12,4),
    ancho_requerido NUMERIC(12,4),
    espesor_requerido NUMERIC(12,4),
    observacion TEXT,
    CONSTRAINT pk_orden_trabajo_id_orden_trabajo PRIMARY KEY (id_orden_trabajo),
    CONSTRAINT ck_orden_trabajo_alto_requerido CHECK (alto_requerido >= 0),
    CONSTRAINT ck_orden_trabajo_ancho_requerido CHECK (ancho_requerido >= 0),
    CONSTRAINT ck_orden_trabajo_espesor_requerido CHECK (espesor_requerido >= 0)
);


-- Tabla: orden_trabajo_material

-- Trazabilidad: RN-PB-075, RN-PB-067, RN-PB-070

CREATE TABLE orden_trabajo_material (
    id_orden_trabajo BIGINT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    consumo_estimado NUMERIC(12,4),
    consumo_real NUMERIC(12,4),
    observacion TEXT,
    CONSTRAINT pk_orden_trabajo_material_id_orden_trabajo_sku PRIMARY KEY (id_orden_trabajo, sku),
    CONSTRAINT ck_orden_trabajo_material_consumo_estimado CHECK (consumo_estimado >= 0),
    CONSTRAINT ck_orden_trabajo_material_consumo_real CHECK (consumo_real >= 0)
);


-- Tabla: servicio_terreno

-- Trazabilidad: RN-PB-039, RN-PB-040, RN-PB-041, RN-PB-048, RN-PB-055

CREATE TABLE servicio_terreno (
    id_servicio_terreno BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_obra BIGINT,
    id_proyecto BIGINT,
    id_item_comercial BIGINT,
    id_orden_trabajo BIGINT,
    id_tipo_servicio BIGINT,
    fecha_programada DATE,
    fecha_real DATE,
    bloque_horario TEXT,
    estado VARCHAR(150) NOT NULL,
    prioridad VARCHAR(150),
    observaciones TEXT,
    CONSTRAINT pk_servicio_terreno_id_servicio_terreno PRIMARY KEY (id_servicio_terreno)
);


-- Tabla: tipo_servicio_terreno

-- Trazabilidad: RN-PB-040, RN-PB-046, RN-PB-048, RN-PB-050

CREATE TABLE tipo_servicio_terreno (
    id_tipo_servicio BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_tipo_servicio VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tipo_servicio_terreno_id_tipo_servicio PRIMARY KEY (id_tipo_servicio)
);


-- Tabla: ticket_servicio

-- Trazabilidad: RN-PB-041, RN-PB-042, RN-PB-043, RN-PB-046, RN-PB-047

CREATE TABLE ticket_servicio (
    id_ticket BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_servicio_terreno BIGINT,
    id_usuario_tecnico BIGINT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_visita DATE,
    bloque_horario TEXT,
    estado VARCHAR(150) NOT NULL,
    prioridad VARCHAR(150),
    codigo_vinculacion VARCHAR(80),
    observaciones TEXT,
    CONSTRAINT pk_ticket_servicio_id_ticket PRIMARY KEY (id_ticket)
);


-- Tabla: historial_asignacion_tecnico

-- Trazabilidad: RN-PB-043, RN-PB-044, RN-PB-045

CREATE TABLE historial_asignacion_tecnico (
    id_historial_asignacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_ticket BIGINT,
    id_usuario_tecnico_anterior BIGINT,
    id_usuario_tecnico_nuevo BIGINT,
    id_usuario_responsable BIGINT,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    motivo TEXT,
    CONSTRAINT pk_historial_asignacion_tecnico_id_historial_asignacion PRIMARY KEY (id_historial_asignacion)
);


-- Tabla: receptor_servicio

-- Trazabilidad: RN-PB-049

CREATE TABLE receptor_servicio (
    id_receptor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_servicio_terreno BIGINT,
    rut_receptor VARCHAR(12),
    nombre_receptor VARCHAR(150),
    telefono_receptor VARCHAR(30),
    correo_receptor VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_receptor_servicio_id_receptor PRIMARY KEY (id_receptor),
    CONSTRAINT ck_receptor_servicio_rut_receptor CHECK (length(rut_receptor) >= 7),
    CONSTRAINT ck_receptor_servicio_correo_receptor CHECK (correo_receptor IS NULL OR correo_receptor LIKE '%@%')
);


-- Tabla: checklist_servicio

-- Trazabilidad: RN-PB-048, RN-PB-050

CREATE TABLE checklist_servicio (
    id_checklist BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_servicio_terreno BIGINT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    estado_checklist VARCHAR(150),
    observacion TEXT,
    tipo_checklist VARCHAR(150),
    CONSTRAINT pk_checklist_servicio_id_checklist PRIMARY KEY (id_checklist)
);


-- Tabla: item_checklist

-- Trazabilidad: RN-PB-048, RN-PB-050

CREATE TABLE item_checklist (
    id_item_checklist BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    descripcion_item TEXT,
    obligatorio BOOLEAN DEFAULT TRUE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_item_checklist_id_item_checklist PRIMARY KEY (id_item_checklist)
);


-- Tabla: item_checklist_tipo_servicio

-- Trazabilidad: RN-PB-040, RN-PB-048, RN-PB-050

CREATE TABLE item_checklist_tipo_servicio (
    id_item_checklist BIGINT NOT NULL,
    id_tipo_servicio BIGINT NOT NULL,
    CONSTRAINT pk_item_checklist_tipo_servicio_id_item_checklist_id_tipo_servi PRIMARY KEY (id_item_checklist, id_tipo_servicio)
);


-- Tabla: respuesta_checklist

-- Trazabilidad: RN-PB-048, RN-PB-050

CREATE TABLE respuesta_checklist (
    id_checklist BIGINT NOT NULL,
    id_item_checklist BIGINT NOT NULL,
    valor_respuesta TEXT,
    detalle_observacion TEXT,
    fecha_respuesta TIMESTAMPTZ,
    CONSTRAINT pk_respuesta_checklist_id_checklist_id_item_checklist PRIMARY KEY (id_checklist, id_item_checklist),
    CONSTRAINT ck_respuesta_checklist_valor_no_vacio CHECK (valor_respuesta IS NULL OR length(valor_respuesta) >= 0)
);


-- Tabla: evidencia_terreno

-- Trazabilidad: RN-PB-048, RN-PB-051, RN-PB-053

CREATE TABLE evidencia_terreno (
    id_evidencia BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_servicio_terreno BIGINT,
    id_usuario_registra BIGINT,
    id_respaldo BIGINT,
    tipo_evidencia VARCHAR(150),
    archivo_o_vector TEXT,
    fecha_captura TIMESTAMPTZ DEFAULT now(),
    estado_temporal VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_evidencia_terreno_id_evidencia PRIMARY KEY (id_evidencia)
);


-- Tabla: evidencia_metadata

-- Trazabilidad: RN-PB-010, RN-PB-051, RN-PB-053, RN-PB-109, RN-PB-112

CREATE TABLE evidencia_metadata (
    id_evidencia BIGINT NOT NULL,
    dispositivo VARCHAR(150),
    sistema_operativo VARCHAR(150),
    app_version VARCHAR(150),
    latitud NUMERIC(10,7),
    longitud NUMERIC(10,7),
    precision_gps NUMERIC(10,2),
    hash_archivo VARCHAR(255),
    CONSTRAINT pk_evidencia_metadata_id_evidencia PRIMARY KEY (id_evidencia)
);


-- Tabla: tarea

-- Trazabilidad: RN-PB-101, RN-PB-102, RN-PB-103, RN-PB-104

CREATE TABLE tarea (
    id_tarea BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_empleado VARCHAR(12),
    id_tarifa_tarea BIGINT,
    id_proyecto BIGINT,
    id_item_comercial BIGINT,
    id_orden_trabajo BIGINT,
    id_servicio_terreno BIGINT,
    fecha_inicio TIMESTAMPTZ,
    fecha_termino TIMESTAMPTZ,
    descripcion_tarea TEXT,
    cantidad NUMERIC(12,4),
    horas NUMERIC(12,4),
    estado_tarea VARCHAR(150),
    estado_validacion VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_tarea_id_tarea PRIMARY KEY (id_tarea),
    CONSTRAINT ck_tarea_general CHECK (cantidad >= 0),
    CONSTRAINT ck_tarea_rut_empleado CHECK (length(rut_empleado) >= 7),
    CONSTRAINT ck_tarea_cantidad CHECK (cantidad >= 0),
    CONSTRAINT ck_tarea_horas CHECK (horas >= 0)
);


-- Tabla: notificacion

-- Trazabilidad: RN-PB-054, RN-PB-077, RN-PB-098

CREATE TABLE notificacion (
    id_notificacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario_destinatario BIGINT,
    id_ticket BIGINT,
    id_servicio_terreno BIGINT,
    id_alerta_inventario BIGINT,
    id_alerta_financiera BIGINT,
    tipo_notificacion VARCHAR(150),
    mensaje TEXT,
    fecha_generacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_lectura DATE,
    estado_lectura VARCHAR(150),
    origen VARCHAR(150),
    CONSTRAINT pk_notificacion_id_notificacion PRIMARY KEY (id_notificacion)
);


-- ---- E. Inventario, materiales, bodegas, stock, movimientos y lotes ----


-- Tabla: unidad_medida

-- Trazabilidad: RN-PB-059, RN-PB-066, RN-PB-075

CREATE TABLE unidad_medida (
    id_unidad_medida BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_unidad VARCHAR(150) NOT NULL,
    abreviatura VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_unidad_medida_id_unidad_medida PRIMARY KEY (id_unidad_medida)
);


-- Tabla: categoria_general_material

-- Trazabilidad: RN-PB-058, RN-PB-060

CREATE TABLE categoria_general_material (
    id_categoria_general BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_categoria_general VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_categoria_general_material_id_categoria_general PRIMARY KEY (id_categoria_general)
);


-- Tabla: categoria_funcional_material

-- Trazabilidad: RN-PB-058

CREATE TABLE categoria_funcional_material (
    id_categoria_funcional BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_categoria_funcional VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_categoria_funcional_material_id_categoria_funcional PRIMARY KEY (id_categoria_funcional)
);


-- Tabla: clasificacion_jerarquica_material

-- Trazabilidad: RN-PB-058

CREATE TABLE clasificacion_jerarquica_material (
    id_clasificacion_material BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_clasificacion_padre BIGINT,
    nombre_clasificacion VARCHAR(150),
    nivel_clasificacion VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_clasificacion_jerarquica_material_id_clasificacion_material PRIMARY KEY (id_clasificacion_material)
);


-- Tabla: material

-- Trazabilidad: RN-PB-056, RN-PB-057, RN-PB-058, RN-PB-059, RN-PB-060, RN-PB-061

CREATE TABLE material (
    sku VARCHAR(50) NOT NULL,
    id_categoria_general BIGINT,
    id_categoria_funcional BIGINT,
    id_clasificacion_material BIGINT,
    id_unidad_medida BIGINT,
    nombre_material VARCHAR(150) NOT NULL,
    descripcion TEXT,
    presentacion TEXT,
    material_critico BOOLEAN DEFAULT FALSE,
    stock_minimo TEXT,
    stock_maximo TEXT,
    stock_critico TEXT,
    es_rotativo BOOLEAN DEFAULT FALSE,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_material_sku PRIMARY KEY (sku)
);


-- Tabla: codigo_barras

-- Trazabilidad: RN-PB-062

CREATE TABLE codigo_barras (
    id_codigo_barras BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    codigo VARCHAR(80),
    tipo_codigo VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_codigo_barras_id_codigo_barras PRIMARY KEY (id_codigo_barras),
    CONSTRAINT uk_codigo_barras_codigo UNIQUE (codigo)
);


-- Tabla: bodega

-- Trazabilidad: RN-PB-065, RN-PB-066

CREATE TABLE bodega (
    id_bodega BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_bodega VARCHAR(150),
    codigo_bodega VARCHAR(80),
    descripcion TEXT,
    calle_bodega VARCHAR(150),
    numero_bodega VARCHAR(80),
    comuna_bodega VARCHAR(150),
    region_bodega VARCHAR(150),
    referencia_ubicacion TEXT,
    tipo_bodega VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_bodega_id_bodega PRIMARY KEY (id_bodega),
    CONSTRAINT uk_bodega_codigo_bodega UNIQUE (codigo_bodega)
);


-- Tabla: anaquel

-- Trazabilidad: RN-PB-065, RN-PB-066

CREATE TABLE anaquel (
    id_anaquel BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_bodega BIGINT,
    codigo_ubicacion VARCHAR(80),
    descripcion TEXT,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_anaquel_id_anaquel PRIMARY KEY (id_anaquel),
    CONSTRAINT uk_anaquel_id_bodega_codigo_ubicacion UNIQUE (id_bodega, codigo_ubicacion)
);


-- Tabla: lote

-- Trazabilidad: RN-PB-071, RN-PB-076, RN-PB-080

CREATE TABLE lote (
    id_lote BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_proveedor BIGINT,
    id_factura_compra BIGINT,
    numero_lote VARCHAR(80),
    fecha_ingreso DATE DEFAULT CURRENT_DATE,
    fecha_recepcion DATE,
    fecha_vencimiento DATE,
    precio_unitario NUMERIC(14,2),
    estado VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_lote_id_lote PRIMARY KEY (id_lote),
    CONSTRAINT uk_lote_sku_numero_lote UNIQUE (sku, numero_lote),
    CONSTRAINT ck_lote_general CHECK (precio_unitario >= 0),
    CONSTRAINT ck_lote_precio_unitario CHECK (precio_unitario >= 0)
);


-- Tabla: inventario_bodega

-- Trazabilidad: RN-PB-066, RN-PB-067, RN-PB-077

CREATE TABLE inventario_bodega (
    id_inventario_bodega BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_lote BIGINT,
    id_bodega BIGINT,
    id_anaquel BIGINT,
    cantidad_fisica NUMERIC(12,4),
    cantidad_reservada NUMERIC(12,4),
    fecha_actualizacion TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT pk_inventario_bodega_id_inventario_bodega PRIMARY KEY (id_inventario_bodega),
    CONSTRAINT ck_inventario_bodega_cantidad_fisica CHECK (cantidad_fisica >= 0),
    CONSTRAINT ck_inventario_bodega_cantidad_reservada CHECK (cantidad_reservada >= 0)
);



-- Tabla: tipo_movimiento_inventario

-- Trazabilidad: RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070, RN-PB-072, RN-PB-073, RN-PB-076, RN-PB-107

CREATE TABLE tipo_movimiento_inventario (
    id_tipo_movimiento BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    codigo_tipo_movimiento VARCHAR(30) NOT NULL,
    nombre_tipo_movimiento VARCHAR(150) NOT NULL,
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tipo_movimiento_inventario PRIMARY KEY (id_tipo_movimiento),
    CONSTRAINT uk_tipo_movimiento_inventario_codigo UNIQUE (codigo_tipo_movimiento),
    CONSTRAINT uk_tipo_movimiento_inventario_nombre UNIQUE (nombre_tipo_movimiento)
);

INSERT INTO tipo_movimiento_inventario (codigo_tipo_movimiento, nombre_tipo_movimiento, descripcion) VALUES
('ENTRADA', 'Entrada de inventario', 'Ingreso de material a inventario por compra, recepción, devolución o regularización positiva.'),
('SALIDA', 'Salida de inventario', 'Salida de material desde inventario por uso en proyecto, instalación, consumo u otra justificación operacional.'),
('TRANSFERENCIA', 'Transferencia entre bodegas', 'Traslado de material entre bodegas o ubicaciones internas.'),
('AJUSTE', 'Ajuste de inventario', 'Corrección de stock por conteo, diferencia física o regularización.'),
('DEVOLUCION', 'Devolución de inventario', 'Retorno de material a inventario desde proyecto, servicio, cliente o proveedor.'),
('REVERSO', 'Reverso de movimiento', 'Movimiento que anula o revierte un movimiento de inventario previo manteniendo trazabilidad.'),
('OTRO', 'Otro movimiento', 'Tipo residual para casos autorizados no clasificados en las categorías principales.');


-- Tabla: movimiento_inventario

-- Trazabilidad: RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070, RN-PB-072, RN-PB-073, RN-PB-076

CREATE TABLE movimiento_inventario (
    id_movimiento_inventario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_tipo_movimiento BIGINT NOT NULL,
    id_usuario BIGINT,
    id_lote BIGINT,
    id_bodega_origen BIGINT,
    id_bodega_destino BIGINT,
    id_orden_trabajo BIGINT,
    id_proyecto BIGINT,
    id_servicio_terreno BIGINT,
    id_factura_compra BIGINT,
    id_nota_venta BIGINT,
    id_movimiento_original BIGINT,
    id_usuario_autorizador BIGINT,
    cantidad NUMERIC(12,4) NOT NULL,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    motivo TEXT,
    estado VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_movimiento_inventario_id_movimiento_inventario PRIMARY KEY (id_movimiento_inventario),
    CONSTRAINT ck_movimiento_inventario_cantidad CHECK (cantidad >= 0)
);


-- Tabla: reserva_inventario

-- Trazabilidad: RN-PB-074, RN-PB-091

CREATE TABLE reserva_inventario (
    id_reserva BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_inventario_bodega BIGINT,
    id_proyecto BIGINT,
    id_orden_trabajo BIGINT,
    id_servicio_terreno BIGINT,
    id_item_comercial BIGINT,
    cantidad_reservada NUMERIC(12,4),
    fecha_reserva TIMESTAMPTZ,
    fecha_liberacion TIMESTAMPTZ,
    estado_reserva VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_reserva_inventario_id_reserva PRIMARY KEY (id_reserva),
    CONSTRAINT ck_reserva_inventario_general CHECK (cantidad_reservada >= 0),
    CONSTRAINT ck_reserva_inventario_cantidad_reservada CHECK (cantidad_reservada >= 0)
);


-- Tabla: alerta_inventario

-- Trazabilidad: RN-PB-060, RN-PB-061, RN-PB-077

CREATE TABLE alerta_inventario (
    id_alerta_inventario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_inventario_bodega BIGINT,
    id_proveedor BIGINT,
    tipo_alerta VARCHAR(150) NOT NULL,
    nivel_prioridad VARCHAR(150) NOT NULL,
    fecha_generacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_estimada_agotamiento DATE,
    estado VARCHAR(150) NOT NULL,
    mensaje TEXT,
    CONSTRAINT pk_alerta_inventario_id_alerta_inventario PRIMARY KEY (id_alerta_inventario)
);


-- Tabla: historial_alerta_inventario

-- Trazabilidad: RN-PB-008, RN-PB-077

CREATE TABLE historial_alerta_inventario (
    id_historial_alerta_inventario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_alerta_inventario BIGINT,
    id_usuario BIGINT,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    estado_anterior VARCHAR(150),
    estado_nuevo VARCHAR(150),
    comentario TEXT,
    CONSTRAINT pk_historial_alerta_inventario_id_historial_alerta_inventario PRIMARY KEY (id_historial_alerta_inventario)
);


-- ---- F. Proveedores, compras, egresos y costos ----


-- Tabla: proveedor

-- Trazabilidad: RN-PB-063, RN-PB-078, RN-PB-079, RN-PB-082

CREATE TABLE proveedor (
    id_proveedor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_proveedor VARCHAR(150),
    razon_social VARCHAR(150),
    pais VARCHAR(150),
    tipo_proveedor VARCHAR(150),
    correo VARCHAR(150),
    telefono VARCHAR(30),
    calle_comercial VARCHAR(150),
    numero_comercial VARCHAR(80),
    ciudad_comercial VARCHAR(150),
    region_comercial VARCHAR(150),
    codigo_postal_comercial VARCHAR(80),
    rubro TEXT,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_proveedor_id_proveedor PRIMARY KEY (id_proveedor),
    CONSTRAINT ck_proveedor_correo CHECK (correo IS NULL OR correo LIKE '%@%')
);


-- Tabla: documento_identidad_proveedor

-- Trazabilidad: RN-PB-078

CREATE TABLE documento_identidad_proveedor (
    id_documento_identidad_proveedor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proveedor BIGINT,
    tipo_documento VARCHAR(150) NOT NULL,
    numero_documento VARCHAR(80) NOT NULL,
    pais_emision VARCHAR(150),
    vigente BOOLEAN DEFAULT TRUE,
    CONSTRAINT pk_documento_identidad_proveedor_id_documento_identidad_proveed PRIMARY KEY (id_documento_identidad_proveedor),
    CONSTRAINT uk_documento_identidad_proveedor_tipo_documento_numero_document UNIQUE (tipo_documento, numero_documento, pais_emision)
);

-- Tabla: tipo_documento_compra_proveedor

-- Trazabilidad: RN-PB-010, RN-PB-078, RN-PB-079, RN-PB-080, RN-PB-082, RN-PB-084

CREATE TABLE tipo_documento_compra_proveedor (
    id_tipo_documento_compra BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    codigo_tipo_documento VARCHAR(40) NOT NULL,
    nombre_tipo_documento VARCHAR(150) NOT NULL,
    descripcion TEXT,
    es_preliminar BOOLEAN NOT NULL DEFAULT FALSE,
    genera_obligacion_pago BOOLEAN NOT NULL DEFAULT FALSE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tipo_documento_compra_proveedor PRIMARY KEY (id_tipo_documento_compra),
    CONSTRAINT uk_tipo_documento_compra_codigo UNIQUE (codigo_tipo_documento),
    CONSTRAINT uk_tipo_documento_compra_nombre UNIQUE (nombre_tipo_documento)
);

INSERT INTO tipo_documento_compra_proveedor
(codigo_tipo_documento, nombre_tipo_documento, descripcion, es_preliminar, genera_obligacion_pago)
VALUES
('PROFORMA', 'Factura proforma', 'Documento comercial preliminar o informativo emitido antes de la factura definitiva.', TRUE, FALSE),
('FACTURA_COMPRA', 'Factura de compra', 'Documento final de compra usado como respaldo de obligación de pago.', FALSE, TRUE),
('COTIZACION_PROVEEDOR', 'Cotización de proveedor', 'Oferta o cotización emitida por proveedor antes de confirmar la compra.', TRUE, FALSE),
('ORDEN_COMPRA', 'Orden de compra', 'Documento interno o externo que formaliza la solicitud de compra.', TRUE, FALSE),
('GUIA_DESPACHO', 'Guía de despacho', 'Documento asociado al traslado o entrega de productos/materiales.', FALSE, FALSE),
('DOCUMENTO_EQUIVALENTE', 'Documento equivalente', 'Documento extranjero o equivalente aceptado para compras internacionales o casos especiales.', FALSE, TRUE),
('OTRO', 'Otro documento de compra', 'Documento de compra no clasificado en los tipos anteriores.', FALSE, FALSE);

-- Tabla: documento_compra_proveedor

-- Trazabilidad: RN-PB-010, RN-PB-078, RN-PB-079, RN-PB-080, RN-PB-082, RN-PB-084

CREATE TABLE documento_compra_proveedor (
    id_documento_compra_proveedor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proveedor BIGINT NOT NULL,
    id_tipo_documento_compra BIGINT NOT NULL,
    numero_documento VARCHAR(80) NOT NULL,
    fecha_emision DATE,
    fecha_vencimiento DATE,
    moneda VARCHAR(150) DEFAULT 'CLP',
    tipo_cambio NUMERIC(12,4) DEFAULT 1,
    monto_neto_estimado NUMERIC(14,2),
    tasa_iva_aplicada NUMERIC(14,2),
    tasa_retencion_aplicada NUMERIC(14,2),
    estado_documento VARCHAR(150) NOT NULL,
    archivo_url TEXT,
    observacion TEXT,
    CONSTRAINT pk_documento_compra_proveedor PRIMARY KEY (id_documento_compra_proveedor),
    CONSTRAINT uk_doc_compra_proveedor_tipo_numero UNIQUE (id_proveedor, id_tipo_documento_compra, numero_documento),
    CONSTRAINT ck_doc_compra_tipo_cambio CHECK (tipo_cambio IS NULL OR tipo_cambio > 0),
    CONSTRAINT ck_doc_compra_monto_neto CHECK (monto_neto_estimado IS NULL OR monto_neto_estimado >= 0),
    CONSTRAINT ck_doc_compra_tasa_iva CHECK (tasa_iva_aplicada IS NULL OR tasa_iva_aplicada >= 0),
    CONSTRAINT ck_doc_compra_tasa_retencion CHECK (tasa_retencion_aplicada IS NULL OR tasa_retencion_aplicada >= 0)
);



-- Tabla: proveedor_material

-- Trazabilidad: RN-PB-063, RN-PB-064

CREATE TABLE proveedor_material (
    id_proveedor BIGINT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    precio_referencial NUMERIC(14,2),
    tiempo_reposicion TEXT,
    proveedor_principal BOOLEAN DEFAULT TRUE,
    condiciones TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_proveedor_material_id_proveedor_sku PRIMARY KEY (id_proveedor, sku),
    CONSTRAINT ck_proveedor_material_precio_referencial CHECK (precio_referencial >= 0)
);


-- Tabla: precio_historico_material

-- Trazabilidad: RN-PB-064, RN-PB-025

CREATE TABLE precio_historico_material (
    id_precio_historico BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    sku VARCHAR(50) NOT NULL,
    id_proveedor BIGINT,
    id_factura_compra BIGINT,
    id_unidad_medida BIGINT,
    precio_unitario NUMERIC(14,2),
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT now(),
    origen_precio NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_precio_historico_material_id_precio_historico PRIMARY KEY (id_precio_historico),
    CONSTRAINT ck_precio_historico_material_precio_unitario CHECK (precio_unitario >= 0),
    CONSTRAINT ck_precio_historico_material_origen_precio CHECK (origen_precio >= 0)
);


-- Tabla: categoria_gasto

-- Trazabilidad: RN-PB-083, RN-PB-084, RN-PB-085

CREATE TABLE categoria_gasto (
    id_categoria_gasto BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_categoria VARCHAR(150),
    tipo_categoria VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_categoria_gasto_id_categoria_gasto PRIMARY KEY (id_categoria_gasto)
);


-- Tabla: factura_compra

-- Trazabilidad: RN-PB-079, RN-PB-080, RN-PB-081, RN-PB-086

CREATE TABLE factura_compra (
    id_factura_compra BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proveedor BIGINT,
    id_categoria_gasto BIGINT,
    numero_factura VARCHAR(80) NOT NULL,
    fecha_emision DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_vencimiento DATE,
    moneda VARCHAR(150) DEFAULT 'CLP',
    tipo_cambio NUMERIC(12,4) DEFAULT 1,
    monto_neto NUMERIC(14,2),
    tasa_iva_aplicada NUMERIC(14,2),
    tasa_retencion_aplicada NUMERIC(14,2),
    tipo_compra VARCHAR(150),
    archivo_url TEXT,
    CONSTRAINT pk_factura_compra_id_factura_compra PRIMARY KEY (id_factura_compra),
    CONSTRAINT uk_factura_compra_id_proveedor_numero_factura UNIQUE (id_proveedor, numero_factura),
    CONSTRAINT ck_factura_compra_tipo_cambio CHECK (tipo_cambio > 0),
    CONSTRAINT ck_factura_compra_monto_neto CHECK (monto_neto >= 0),
    CONSTRAINT ck_factura_compra_tasa_iva_aplicada CHECK (tasa_iva_aplicada >= 0),
    CONSTRAINT ck_factura_compra_tasa_retencion_aplicada CHECK (tasa_retencion_aplicada >= 0)
);


-- Tabla: detalle_factura_compra

-- Trazabilidad: RN-PB-080, RN-PB-071

CREATE TABLE detalle_factura_compra (
    id_detalle_factura_compra BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_factura_compra BIGINT,
    sku VARCHAR(50) NOT NULL,
    cantidad NUMERIC(12,4),
    precio_unitario NUMERIC(14,2),
    CONSTRAINT pk_detalle_factura_compra_id_detalle_factura_compra PRIMARY KEY (id_detalle_factura_compra),
    CONSTRAINT ck_detalle_factura_compra_cantidad CHECK (cantidad >= 0),
    CONSTRAINT ck_detalle_factura_compra_precio_unitario CHECK (precio_unitario >= 0)
);

-- Tabla: documento_factura_compra

-- Trazabilidad: RN-PB-010, RN-PB-079, RN-PB-080, RN-PB-082, RN-PB-084

CREATE TABLE documento_factura_compra (
    id_documento_compra_proveedor BIGINT NOT NULL,
    id_factura_compra BIGINT NOT NULL,
    rol_documento VARCHAR(80) DEFAULT 'origen',
    observacion TEXT,
    CONSTRAINT pk_documento_factura_compra PRIMARY KEY (id_documento_compra_proveedor, id_factura_compra),
    CONSTRAINT ck_documento_factura_rol CHECK (rol_documento IN ('origen','respaldo','referencia','reemplaza','otro'))
);



-- Tabla: costo_proyecto

-- Trazabilidad: RN-PB-081, RN-PB-083, RN-PB-085, RN-PB-099

CREATE TABLE costo_proyecto (
    id_costo_proyecto BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proyecto BIGINT,
    id_categoria_gasto BIGINT,
    id_factura_compra BIGINT,
    id_item_comercial BIGINT,
    id_tarea BIGINT,
    id_movimiento_inventario BIGINT,
    id_gasto_caja BIGINT,
    monto_asignado NUMERIC(14,2),
    fecha_costo DATE,
    descripcion TEXT,
    observacion TEXT,
    CONSTRAINT pk_costo_proyecto_id_costo_proyecto PRIMARY KEY (id_costo_proyecto),
    CONSTRAINT ck_costo_proyecto_monto_asignado CHECK (monto_asignado >= 0),
    CONSTRAINT ck_costo_proyecto_fecha_costo CHECK (fecha_costo IS NULL OR fecha_costo <= CURRENT_DATE)
);


-- Tabla: gasto_caja_chica

-- Trazabilidad: RN-PB-084, RN-PB-093

CREATE TABLE gasto_caja_chica (
    id_gasto_caja BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_categoria_gasto BIGINT,
    id_usuario_registra BIGINT,
    id_usuario_valida BIGINT,
    fecha_gasto DATE,
    descripcion TEXT,
    monto NUMERIC(14,2),
    respaldo_url TEXT,
    rendido BOOLEAN DEFAULT FALSE,
    estado_validacion VARCHAR(150) NOT NULL,
    CONSTRAINT pk_gasto_caja_chica_id_gasto_caja PRIMARY KEY (id_gasto_caja),
    CONSTRAINT ck_gasto_caja_chica_general CHECK (monto >= 0)
);


-- ---- G. Pagos, cobranza, crédito, conciliación y finanzas ----


-- Tabla: medio_pago

-- Trazabilidad: RN-PB-088

CREATE TABLE medio_pago (
    id_medio_pago BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_medio VARCHAR(150),
    requiere_fecha_cobro BOOLEAN DEFAULT TRUE,
    requiere_cuotas BOOLEAN DEFAULT TRUE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_medio_pago_id_medio_pago PRIMARY KEY (id_medio_pago)
);


-- Tabla: pago_cliente

-- Trazabilidad: RN-PB-087, RN-PB-088, RN-PB-089, RN-PB-093

CREATE TABLE pago_cliente (
    id_pago_cliente BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_medio_pago BIGINT,
    id_usuario_registra BIGINT,
    fecha_pago DATE,
    monto_pago NUMERIC(14,2),
    tipo_pago VARCHAR(150),
    comprobante_url TEXT,
    estado_pago VARCHAR(150) NOT NULL,
    nro_cuotas TEXT,
    fecha_cobro DATE,
    observacion TEXT,
    CONSTRAINT pk_pago_cliente_id_pago_cliente PRIMARY KEY (id_pago_cliente),
    CONSTRAINT ck_pago_cliente_general CHECK (monto_pago >= 0),
    CONSTRAINT ck_pago_cliente_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_pago_cliente_monto_pago CHECK (monto_pago >= 0)
);


-- Tabla: asignacion_pago_cliente

-- Trazabilidad: RN-PB-087, RN-PB-089, RN-PB-090

CREATE TABLE asignacion_pago_cliente (
    id_asignacion_pago_cliente BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_pago_cliente BIGINT,
    id_proyecto BIGINT,
    id_nota_venta BIGINT,
    id_documento_tributario BIGINT,
    id_hito_cobro BIGINT,
    monto_asignado NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_asignacion_pago_cliente_id_asignacion_pago_cliente PRIMARY KEY (id_asignacion_pago_cliente),
    CONSTRAINT ck_asignacion_pago_cliente_monto_asignado CHECK (monto_asignado >= 0)
);


-- Tabla: hito_cobro

-- Trazabilidad: RN-PB-090, RN-PB-091, RN-PB-092

CREATE TABLE hito_cobro (
    id_hito_cobro BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proyecto BIGINT,
    tipo_hito VARCHAR(150),
    descripcion TEXT,
    porcentaje_estimado NUMERIC(12,4),
    monto_estimado NUMERIC(14,2),
    fecha_comprometida DATE,
    condicion_cobro TEXT,
    condicion_liberacion TEXT,
    estado_hito VARCHAR(150),
    orden_hito TEXT,
    CONSTRAINT pk_hito_cobro_id_hito_cobro PRIMARY KEY (id_hito_cobro),
    CONSTRAINT ck_hito_cobro_porcentaje_estimado CHECK (porcentaje_estimado >= 0),
    CONSTRAINT ck_hito_cobro_monto_estimado CHECK (monto_estimado >= 0)
);


-- Tabla: pago_proveedor

-- Trazabilidad: RN-PB-082, RN-PB-093

CREATE TABLE pago_proveedor (
    id_pago_proveedor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proveedor BIGINT,
    id_medio_pago BIGINT,
    id_usuario_registra BIGINT,
    fecha_pago DATE,
    monto_pago NUMERIC(14,2),
    comprobante_url TEXT,
    estado_pago VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_pago_proveedor_id_pago_proveedor PRIMARY KEY (id_pago_proveedor),
    CONSTRAINT ck_pago_proveedor_general CHECK (monto_pago >= 0),
    CONSTRAINT ck_pago_proveedor_monto_pago CHECK (monto_pago >= 0)
);


-- Tabla: asignacion_pago_proveedor

-- Trazabilidad: RN-PB-082

CREATE TABLE asignacion_pago_proveedor (
    id_asignacion_pago_proveedor BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_pago_proveedor BIGINT,
    id_factura_compra BIGINT,
    id_documento_compra_proveedor BIGINT,
    monto_asignado NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_asignacion_pago_proveedor_id_asignacion_pago_proveedor PRIMARY KEY (id_asignacion_pago_proveedor),
    CONSTRAINT ck_asignacion_pago_proveedor_monto CHECK (monto_asignado IS NULL OR monto_asignado >= 0),
    CONSTRAINT ck_asignacion_pago_proveedor_destino CHECK (id_factura_compra IS NOT NULL OR id_documento_compra_proveedor IS NOT NULL)
);


-- Tabla: movimiento_financiero

-- Trazabilidad: RN-PB-093, RN-PB-094

CREATE TABLE movimiento_financiero (
    id_movimiento_financiero BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_pago_cliente BIGINT,
    id_pago_proveedor BIGINT,
    id_gasto_caja BIGINT,
    id_liquidacion BIGINT,
    id_usuario_registra BIGINT,
    fecha_movimiento DATE,
    naturaleza VARCHAR(150),
    monto NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_movimiento_financiero_id_movimiento_financiero PRIMARY KEY (id_movimiento_financiero)
);


-- Tabla: movimiento_bancario

-- Trazabilidad: RN-PB-094

CREATE TABLE movimiento_bancario (
    id_movimiento_bancario BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    fecha_banco DATE,
    banco VARCHAR(150),
    cuenta VARCHAR(150),
    glosa VARCHAR(150),
    monto NUMERIC(14,2),
    cargo_abono NUMERIC(14,2),
    numero_operacion VARCHAR(80),
    archivo_origen TEXT,
    CONSTRAINT pk_movimiento_bancario_id_movimiento_bancario PRIMARY KEY (id_movimiento_bancario),
    CONSTRAINT ck_movimiento_bancario_general CHECK (monto >= 0)
);


-- Tabla: conciliacion

-- Trazabilidad: RN-PB-094, RN-PB-098

CREATE TABLE conciliacion (
    id_conciliacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario_responsable BIGINT,
    fecha_conciliacion DATE,
    estado VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_conciliacion_id_conciliacion PRIMARY KEY (id_conciliacion)
);


-- Tabla: detalle_conciliacion

-- Trazabilidad: RN-PB-094

CREATE TABLE detalle_conciliacion (
    id_conciliacion BIGINT NOT NULL,
    id_movimiento_financiero BIGINT NOT NULL,
    id_movimiento_bancario BIGINT NOT NULL,
    monto_conciliado NUMERIC(14,2),
    observacion TEXT,
    CONSTRAINT pk_detalle_conciliacion_id_conciliacion_id_movimiento_financier PRIMARY KEY (id_conciliacion, id_movimiento_financiero, id_movimiento_bancario),
    CONSTRAINT ck_detalle_conciliacion_general CHECK (monto_conciliado >= 0),
    CONSTRAINT ck_detalle_conciliacion_monto_conciliado CHECK (monto_conciliado >= 0)
);


-- Tabla: parametro_riesgo_financiero

-- Trazabilidad: RN-PB-095, RN-PB-096, RN-PB-097

CREATE TABLE parametro_riesgo_financiero (
    id_parametro_riesgo BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    reserva_emergencia TEXT,
    ratio_minimo NUMERIC(12,4),
    monto_credito_por_proyecto_defecto NUMERIC(14,2),
    fecha_vigencia DATE,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_parametro_riesgo_financiero_id_parametro_riesgo PRIMARY KEY (id_parametro_riesgo),
    CONSTRAINT ck_parametro_riesgo_financiero_monto_credito_por_proyecto_defec CHECK (monto_credito_por_proyecto_defecto >= 0)
);


-- Tabla: limite_credito_cliente

-- Trazabilidad: RN-PB-096, RN-PB-097

CREATE TABLE limite_credito_cliente (
    id_limite_credito_cliente BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    monto_limite NUMERIC(14,2),
    plazo_dias TEXT,
    fecha_inicio_vigencia DATE,
    fecha_fin_vigencia DATE,
    estado VARCHAR(150) NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_limite_credito_cliente_id_limite_credito_cliente PRIMARY KEY (id_limite_credito_cliente),
    CONSTRAINT ck_limite_credito_cliente_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_limite_credito_cliente_monto_limite CHECK (monto_limite >= 0)
);


-- Tabla: evaluacion_credito

-- Trazabilidad: RN-PB-096

CREATE TABLE evaluacion_credito (
    id_evaluacion_credito BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_parametro_riesgo BIGINT,
    id_usuario_autorizador BIGINT,
    fecha_evaluacion DATE,
    score_confianza NUMERIC(12,4),
    resultado TEXT,
    causa_rechazo TEXT,
    aprobacion_excepcional BOOLEAN,
    observacion TEXT,
    CONSTRAINT pk_evaluacion_credito_id_evaluacion_credito PRIMARY KEY (id_evaluacion_credito),
    CONSTRAINT ck_evaluacion_credito_score CHECK (score_confianza IS NULL OR score_confianza >= 0),
    CONSTRAINT ck_evaluacion_credito_rut_cliente CHECK (length(rut_cliente) >= 7)
);


-- Tabla: credito_proyecto

-- Trazabilidad: RN-PB-095, RN-PB-096, RN-PB-097

CREATE TABLE credito_proyecto (
    id_credito_proyecto BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_proyecto BIGINT,
    rut_cliente VARCHAR(12),
    id_parametro_riesgo BIGINT,
    id_limite_credito_cliente BIGINT,
    id_usuario_autorizador BIGINT,
    monto_credito_aprobado NUMERIC(14,2),
    monto_bloqueado NUMERIC(14,2),
    fecha_aprobacion DATE,
    estado_credito VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_credito_proyecto_id_credito_proyecto PRIMARY KEY (id_credito_proyecto),
    CONSTRAINT ck_credito_proyecto_rut_cliente CHECK (length(rut_cliente) >= 7),
    CONSTRAINT ck_credito_proyecto_monto_credito_aprobado CHECK (monto_credito_aprobado >= 0),
    CONSTRAINT ck_credito_proyecto_monto_bloqueado CHECK (monto_bloqueado >= 0)
);


-- Tabla: alerta_financiera

-- Trazabilidad: RN-PB-092, RN-PB-098

CREATE TABLE alerta_financiera (
    id_alerta_financiera BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_cliente VARCHAR(12),
    id_proyecto BIGINT,
    id_documento_tributario BIGINT,
    id_factura_compra BIGINT,
    id_costo_proyecto BIGINT,
    id_conciliacion BIGINT,
    id_credito_proyecto BIGINT,
    tipo_alerta VARCHAR(150) NOT NULL,
    nivel_alerta VARCHAR(150),
    fecha_generacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    prioridad VARCHAR(150),
    estado VARCHAR(150) NOT NULL,
    mensaje TEXT,
    CONSTRAINT pk_alerta_financiera_id_alerta_financiera PRIMARY KEY (id_alerta_financiera),
    CONSTRAINT ck_alerta_financiera_rut_cliente CHECK (length(rut_cliente) >= 7)
);


-- Tabla: historial_alerta_financiera

-- Trazabilidad: RN-PB-008, RN-PB-098

CREATE TABLE historial_alerta_financiera (
    id_historial_alerta_financiera BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_alerta_financiera BIGINT,
    id_usuario BIGINT,
    fecha_hora TIMESTAMPTZ NOT NULL DEFAULT now(),
    estado_anterior VARCHAR(150),
    estado_nuevo VARCHAR(150),
    comentario TEXT,
    CONSTRAINT pk_historial_alerta_financiera_id_historial_alerta_financiera PRIMARY KEY (id_historial_alerta_financiera)
);


-- ---- H. Producción, tareas, bonos y remuneraciones ----


-- Tabla: catalogo_tarea

-- Trazabilidad: RN-PB-102, RN-PB-103

CREATE TABLE catalogo_tarea (
    id_catalogo_tarea BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    nombre_tarea VARCHAR(150),
    tipo_tarea VARCHAR(150),
    descripcion TEXT,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_catalogo_tarea_id_catalogo_tarea PRIMARY KEY (id_catalogo_tarea)
);


-- Tabla: tarifa_tarea

-- Trazabilidad: RN-PB-102, RN-PB-103, RN-PB-104

CREATE TABLE tarifa_tarea (
    id_tarifa_tarea BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_catalogo_tarea BIGINT,
    valor_unitario NUMERIC(14,2),
    vigencia_desde DATE,
    vigencia_hasta DATE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_tarifa_tarea_id_tarifa_tarea PRIMARY KEY (id_tarifa_tarea),
    CONSTRAINT ck_tarifa_tarea_valor_unitario CHECK (valor_unitario >= 0)
);


-- Tabla: liquidacion_remuneracion

-- Trazabilidad: RN-PB-104, RN-PB-105, RN-PB-093

CREATE TABLE liquidacion_remuneracion (
    id_liquidacion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    rut_empleado VARCHAR(12),
    id_usuario_cierra BIGINT,
    periodo_inicio DATE,
    periodo_fin DATE,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_liquidacion_remuneracion_id_liquidacion PRIMARY KEY (id_liquidacion),
    CONSTRAINT ck_liquidacion_remuneracion_rut_empleado CHECK (length(rut_empleado) >= 7)
);


-- Tabla: concepto_remuneracion

-- Trazabilidad: RN-PB-104, RN-PB-105

CREATE TABLE concepto_remuneracion (
    id_concepto_remuneracion BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_liquidacion BIGINT,
    id_tarea BIGINT,
    tipo_concepto VARCHAR(150) NOT NULL,
    nombre_concepto VARCHAR(150),
    monto NUMERIC(14,2),
    origen VARCHAR(150),
    observacion TEXT,
    CONSTRAINT pk_concepto_remuneracion_id_concepto_remuneracion PRIMARY KEY (id_concepto_remuneracion),
    CONSTRAINT ck_concepto_remuneracion_general CHECK (monto >= 0)
);


-- ---- I. Reportes, soporte técnico y trazabilidad metodológica ----


-- Tabla: reporte

-- Trazabilidad: RN-PB-106, RN-PB-107, RN-PB-108

CREATE TABLE reporte (
    id_reporte BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario BIGINT,
    tipo_reporte VARCHAR(150),
    periodo_inicio DATE,
    periodo_fin DATE,
    fecha_generacion TIMESTAMPTZ NOT NULL DEFAULT now(),
    formato_exportacion TEXT,
    estado VARCHAR(150) NOT NULL,
    CONSTRAINT pk_reporte_id_reporte PRIMARY KEY (id_reporte)
);


-- Tabla: parametro_reporte

-- Trazabilidad: RN-PB-107, RN-PB-112

CREATE TABLE parametro_reporte (
    id_parametro_reporte BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_reporte BIGINT,
    nombre_parametro VARCHAR(150),
    valor_parametro TEXT,
    CONSTRAINT pk_parametro_reporte_id_parametro_reporte PRIMARY KEY (id_parametro_reporte),
    CONSTRAINT ck_parametro_reporte_valor_no_vacio CHECK (valor_parametro IS NULL OR length(valor_parametro) >= 0)
);


-- Tabla: reporte_movimiento

-- Trazabilidad: RN-PB-106, RN-PB-107

CREATE TABLE reporte_movimiento (
    id_reporte BIGINT NOT NULL,
    id_movimiento_financiero BIGINT NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_reporte_movimiento_id_reporte_id_movimiento_financiero PRIMARY KEY (id_reporte, id_movimiento_financiero)
);

-- Tabla: reporte_movimiento_inventario

-- Trazabilidad: RN-PB-106, RN-PB-107, RN-PB-108, RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070

CREATE TABLE reporte_movimiento_inventario (
    id_reporte BIGINT NOT NULL,
    id_movimiento_inventario BIGINT NOT NULL,
    observacion TEXT,
    CONSTRAINT pk_reporte_movimiento_inventario PRIMARY KEY (id_reporte, id_movimiento_inventario)
);



-- Tabla: registro_respaldo_bd

-- Trazabilidad: RN-PB-111

CREATE TABLE registro_respaldo_bd (
    id_registro_respaldo BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    id_usuario_supervisor BIGINT,
    fecha_respaldo TIMESTAMPTZ DEFAULT now(),
    tipo_respaldo VARCHAR(150),
    ubicacion_respaldo TEXT,
    estado VARCHAR(150) NOT NULL,
    resultado_validacion TEXT,
    observacion TEXT,
    CONSTRAINT pk_registro_respaldo_bd_id_registro_respaldo PRIMARY KEY (id_registro_respaldo)
);


-- Tabla: trazabilidad_modelado

-- Trazabilidad: RN-PB-016, RN-PB-092, RN-PB-108

CREATE TABLE trazabilidad_modelado (
    id_trazabilidad_modelado BIGINT GENERATED ALWAYS AS IDENTITY NOT NULL,
    codigo_fuente VARCHAR(80),
    tipo_elemento VARCHAR(150),
    elemento_modelado VARCHAR(150),
    decision VARCHAR(150),
    justificacion TEXT,
    fecha_revision TIMESTAMPTZ DEFAULT now(),
    CONSTRAINT pk_trazabilidad_modelado_id_trazabilidad_modelado PRIMARY KEY (id_trazabilidad_modelado)
);


-- =========================

-- 2. Llaves foráneas

-- =========================

ALTER TABLE perfil_permiso
    ADD CONSTRAINT fk_perfil_permiso_id_perfil
    FOREIGN KEY (id_perfil) REFERENCES perfil(id_perfil)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE perfil_permiso
    ADD CONSTRAINT fk_perfil_permiso_id_permiso
    FOREIGN KEY (id_permiso) REFERENCES permiso(id_permiso)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE empleado_especialidad
    ADD CONSTRAINT fk_empleado_especialidad_rut_empleado
    FOREIGN KEY (rut_empleado) REFERENCES empleado(rut_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE empleado_especialidad
    ADD CONSTRAINT fk_empleado_especialidad_id_especialidad
    FOREIGN KEY (id_especialidad) REFERENCES especialidad(id_especialidad)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE usuario
    ADD CONSTRAINT fk_usuario_id_perfil
    FOREIGN KEY (id_perfil) REFERENCES perfil(id_perfil)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE usuario
    ADD CONSTRAINT fk_usuario_rut_empleado
    FOREIGN KEY (rut_empleado) REFERENCES empleado(rut_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE recuperacion_contrasena
    ADD CONSTRAINT fk_recuperacion_contrasena_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE sesion_usuario
    ADD CONSTRAINT fk_sesion_usuario_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evento_auditoria
    ADD CONSTRAINT fk_evento_auditoria_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_evento_auditoria
    ADD CONSTRAINT fk_detalle_evento_auditoria_id_evento
    FOREIGN KEY (id_evento) REFERENCES evento_auditoria(id_evento)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_usuario_carga
    FOREIGN KEY (id_usuario_carga) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_usuario_valida
    FOREIGN KEY (id_usuario_valida) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_nota_venta
    FOREIGN KEY (id_nota_venta) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_pago_cliente
    FOREIGN KEY (id_pago_cliente) REFERENCES pago_cliente(id_pago_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_pago_proveedor
    FOREIGN KEY (id_pago_proveedor) REFERENCES pago_proveedor(id_pago_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_gasto_caja
    FOREIGN KEY (id_gasto_caja) REFERENCES gasto_caja_chica(id_gasto_caja)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_documento_tributario
    FOREIGN KEY (id_documento_tributario) REFERENCES documento_tributario(id_documento_tributario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_respaldo
    ADD CONSTRAINT fk_documento_respaldo_id_liquidacion
    FOREIGN KEY (id_liquidacion) REFERENCES liquidacion_remuneracion(id_liquidacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE cliente
    ADD CONSTRAINT fk_cliente_id_tipo_cliente
    FOREIGN KEY (id_tipo_cliente) REFERENCES tipo_cliente(id_tipo_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE contacto_cliente
    ADD CONSTRAINT fk_contacto_cliente_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE representante_legal
    ADD CONSTRAINT fk_representante_legal_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ficha_cliente
    ADD CONSTRAINT fk_ficha_cliente_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE obra
    ADD CONSTRAINT fk_obra_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE proyecto_obra
    ADD CONSTRAINT fk_proyecto_obra_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE proyecto_obra
    ADD CONSTRAINT fk_proyecto_obra_id_obra
    FOREIGN KEY (id_obra) REFERENCES obra(id_obra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE medicion_obra
    ADD CONSTRAINT fk_medicion_obra_id_obra
    FOREIGN KEY (id_obra) REFERENCES obra(id_obra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE medicion_obra
    ADD CONSTRAINT fk_medicion_obra_id_especificacion_puerta
    FOREIGN KEY (id_especificacion_puerta) REFERENCES especificacion_puerta(id_especificacion_puerta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE medicion_obra
    ADD CONSTRAINT fk_medicion_obra_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE proyecto
    ADD CONSTRAINT fk_proyecto_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE cotizacion
    ADD CONSTRAINT fk_cotizacion_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE cotizacion
    ADD CONSTRAINT fk_cotizacion_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE cotizacion
    ADD CONSTRAINT fk_cotizacion_id_usuario_creador
    FOREIGN KEY (id_usuario_creador) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_cotizacion
    ADD CONSTRAINT fk_detalle_cotizacion_id_cotizacion
    FOREIGN KEY (id_cotizacion) REFERENCES cotizacion(id_cotizacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_cotizacion
    ADD CONSTRAINT fk_detalle_cotizacion_id_producto_terminado
    FOREIGN KEY (id_producto_terminado) REFERENCES producto_terminado(id_producto_terminado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE nota_venta
    ADD CONSTRAINT fk_nota_venta_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE nota_venta
    ADD CONSTRAINT fk_nota_venta_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE nota_venta
    ADD CONSTRAINT fk_nota_venta_id_cotizacion_origen
    FOREIGN KEY (id_cotizacion_origen) REFERENCES cotizacion(id_cotizacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE nota_venta
    ADD CONSTRAINT fk_nota_venta_id_nota_origen
    FOREIGN KEY (id_nota_origen) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE item_comercial
    ADD CONSTRAINT fk_item_comercial_id_nota_venta
    FOREIGN KEY (id_nota_venta) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE item_comercial
    ADD CONSTRAINT fk_item_comercial_id_producto_terminado
    FOREIGN KEY (id_producto_terminado) REFERENCES producto_terminado(id_producto_terminado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE producto_terminado
    ADD CONSTRAINT fk_producto_terminado_id_tipo_producto_terminado
    FOREIGN KEY (id_tipo_producto_terminado) REFERENCES tipo_producto_terminado(id_tipo_producto_terminado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE producto_terminado
    ADD CONSTRAINT fk_producto_terminado_id_unidad_medida
    FOREIGN KEY (id_unidad_medida) REFERENCES unidad_medida(id_unidad_medida)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material_producto_terminado
    ADD CONSTRAINT fk_material_producto_terminado_id_producto_terminado
    FOREIGN KEY (id_producto_terminado) REFERENCES producto_terminado(id_producto_terminado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material_producto_terminado
    ADD CONSTRAINT fk_material_producto_terminado_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE especificacion_puerta
    ADD CONSTRAINT fk_especificacion_puerta_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE herraje
    ADD CONSTRAINT fk_herraje_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE especificacion_puerta_herraje
    ADD CONSTRAINT fk_especificacion_puerta_herraje_id_especificacion_puerta
    FOREIGN KEY (id_especificacion_puerta) REFERENCES especificacion_puerta(id_especificacion_puerta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE especificacion_puerta_herraje
    ADD CONSTRAINT fk_especificacion_puerta_herraje_id_herraje
    FOREIGN KEY (id_herraje) REFERENCES herraje(id_herraje)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_tributario
    ADD CONSTRAINT fk_documento_tributario_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_tributario
    ADD CONSTRAINT fk_documento_tributario_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_nota_venta
    ADD CONSTRAINT fk_documento_nota_venta_id_documento_tributario
    FOREIGN KEY (id_documento_tributario) REFERENCES documento_tributario(id_documento_tributario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_nota_venta
    ADD CONSTRAINT fk_documento_nota_venta_id_nota_venta
    FOREIGN KEY (id_nota_venta) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo
    ADD CONSTRAINT fk_orden_trabajo_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo
    ADD CONSTRAINT fk_orden_trabajo_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo
    ADD CONSTRAINT fk_orden_trabajo_id_area_trabajo
    FOREIGN KEY (id_area_trabajo) REFERENCES area_trabajo(id_area_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo
    ADD CONSTRAINT fk_orden_trabajo_id_usuario_creador
    FOREIGN KEY (id_usuario_creador) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo_material
    ADD CONSTRAINT fk_orden_trabajo_material_id_orden_trabajo
    FOREIGN KEY (id_orden_trabajo) REFERENCES orden_trabajo(id_orden_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE orden_trabajo_material
    ADD CONSTRAINT fk_orden_trabajo_material_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE servicio_terreno
    ADD CONSTRAINT fk_servicio_terreno_id_obra
    FOREIGN KEY (id_obra) REFERENCES obra(id_obra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE servicio_terreno
    ADD CONSTRAINT fk_servicio_terreno_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE servicio_terreno
    ADD CONSTRAINT fk_servicio_terreno_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE servicio_terreno
    ADD CONSTRAINT fk_servicio_terreno_id_orden_trabajo
    FOREIGN KEY (id_orden_trabajo) REFERENCES orden_trabajo(id_orden_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE servicio_terreno
    ADD CONSTRAINT fk_servicio_terreno_id_tipo_servicio
    FOREIGN KEY (id_tipo_servicio) REFERENCES tipo_servicio_terreno(id_tipo_servicio)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ticket_servicio
    ADD CONSTRAINT fk_ticket_servicio_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ticket_servicio
    ADD CONSTRAINT fk_ticket_servicio_id_usuario_tecnico
    FOREIGN KEY (id_usuario_tecnico) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_asignacion_tecnico
    ADD CONSTRAINT fk_historial_asignacion_tecnico_id_ticket
    FOREIGN KEY (id_ticket) REFERENCES ticket_servicio(id_ticket)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_asignacion_tecnico
    ADD CONSTRAINT fk_historial_asignacion_tecnico_id_usuario_tecnico_anterior
    FOREIGN KEY (id_usuario_tecnico_anterior) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_asignacion_tecnico
    ADD CONSTRAINT fk_historial_asignacion_tecnico_id_usuario_tecnico_nuevo
    FOREIGN KEY (id_usuario_tecnico_nuevo) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_asignacion_tecnico
    ADD CONSTRAINT fk_historial_asignacion_tecnico_id_usuario_responsable
    FOREIGN KEY (id_usuario_responsable) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE receptor_servicio
    ADD CONSTRAINT fk_receptor_servicio_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE checklist_servicio
    ADD CONSTRAINT fk_checklist_servicio_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE item_checklist_tipo_servicio
    ADD CONSTRAINT fk_item_checklist_tipo_servicio_id_item_checklist
    FOREIGN KEY (id_item_checklist) REFERENCES item_checklist(id_item_checklist)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE item_checklist_tipo_servicio
    ADD CONSTRAINT fk_item_checklist_tipo_servicio_id_tipo_servicio
    FOREIGN KEY (id_tipo_servicio) REFERENCES tipo_servicio_terreno(id_tipo_servicio)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE respuesta_checklist
    ADD CONSTRAINT fk_respuesta_checklist_id_checklist
    FOREIGN KEY (id_checklist) REFERENCES checklist_servicio(id_checklist)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE respuesta_checklist
    ADD CONSTRAINT fk_respuesta_checklist_id_item_checklist
    FOREIGN KEY (id_item_checklist) REFERENCES item_checklist(id_item_checklist)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evidencia_terreno
    ADD CONSTRAINT fk_evidencia_terreno_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evidencia_terreno
    ADD CONSTRAINT fk_evidencia_terreno_id_usuario_registra
    FOREIGN KEY (id_usuario_registra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evidencia_terreno
    ADD CONSTRAINT fk_evidencia_terreno_id_respaldo
    FOREIGN KEY (id_respaldo) REFERENCES documento_respaldo(id_respaldo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evidencia_metadata
    ADD CONSTRAINT fk_evidencia_metadata_id_evidencia
    FOREIGN KEY (id_evidencia) REFERENCES evidencia_terreno(id_evidencia)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_rut_empleado
    FOREIGN KEY (rut_empleado) REFERENCES empleado(rut_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_id_tarifa_tarea
    FOREIGN KEY (id_tarifa_tarea) REFERENCES tarifa_tarea(id_tarifa_tarea)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_id_orden_trabajo
    FOREIGN KEY (id_orden_trabajo) REFERENCES orden_trabajo(id_orden_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarea
    ADD CONSTRAINT fk_tarea_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE notificacion
    ADD CONSTRAINT fk_notificacion_id_usuario_destinatario
    FOREIGN KEY (id_usuario_destinatario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE notificacion
    ADD CONSTRAINT fk_notificacion_id_ticket
    FOREIGN KEY (id_ticket) REFERENCES ticket_servicio(id_ticket)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE notificacion
    ADD CONSTRAINT fk_notificacion_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE notificacion
    ADD CONSTRAINT fk_notificacion_id_alerta_inventario
    FOREIGN KEY (id_alerta_inventario) REFERENCES alerta_inventario(id_alerta_inventario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE notificacion
    ADD CONSTRAINT fk_notificacion_id_alerta_financiera
    FOREIGN KEY (id_alerta_financiera) REFERENCES alerta_financiera(id_alerta_financiera)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE clasificacion_jerarquica_material
    ADD CONSTRAINT fk_clasificacion_jerarquica_material_id_clasificacion_padre
    FOREIGN KEY (id_clasificacion_padre) REFERENCES clasificacion_jerarquica_material(id_clasificacion_material)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material
    ADD CONSTRAINT fk_material_id_categoria_general
    FOREIGN KEY (id_categoria_general) REFERENCES categoria_general_material(id_categoria_general)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material
    ADD CONSTRAINT fk_material_id_categoria_funcional
    FOREIGN KEY (id_categoria_funcional) REFERENCES categoria_funcional_material(id_categoria_funcional)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material
    ADD CONSTRAINT fk_material_id_clasificacion_material
    FOREIGN KEY (id_clasificacion_material) REFERENCES clasificacion_jerarquica_material(id_clasificacion_material)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE material
    ADD CONSTRAINT fk_material_id_unidad_medida
    FOREIGN KEY (id_unidad_medida) REFERENCES unidad_medida(id_unidad_medida)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE codigo_barras
    ADD CONSTRAINT fk_codigo_barras_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE anaquel
    ADD CONSTRAINT fk_anaquel_id_bodega
    FOREIGN KEY (id_bodega) REFERENCES bodega(id_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE lote
    ADD CONSTRAINT fk_lote_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE lote
    ADD CONSTRAINT fk_lote_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE lote
    ADD CONSTRAINT fk_lote_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE inventario_bodega
    ADD CONSTRAINT fk_inventario_bodega_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE inventario_bodega
    ADD CONSTRAINT fk_inventario_bodega_id_lote
    FOREIGN KEY (id_lote) REFERENCES lote(id_lote)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE inventario_bodega
    ADD CONSTRAINT fk_inventario_bodega_id_bodega
    FOREIGN KEY (id_bodega) REFERENCES bodega(id_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE inventario_bodega
    ADD CONSTRAINT fk_inventario_bodega_id_anaquel
    FOREIGN KEY (id_anaquel) REFERENCES anaquel(id_anaquel)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_tipo
    FOREIGN KEY (id_tipo_movimiento) REFERENCES tipo_movimiento_inventario(id_tipo_movimiento)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_lote
    FOREIGN KEY (id_lote) REFERENCES lote(id_lote)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_bodega_origen
    FOREIGN KEY (id_bodega_origen) REFERENCES bodega(id_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_bodega_destino
    FOREIGN KEY (id_bodega_destino) REFERENCES bodega(id_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_orden_trabajo
    FOREIGN KEY (id_orden_trabajo) REFERENCES orden_trabajo(id_orden_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_nota_venta
    FOREIGN KEY (id_nota_venta) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_movimiento_original
    FOREIGN KEY (id_movimiento_original) REFERENCES movimiento_inventario(id_movimiento_inventario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_inventario
    ADD CONSTRAINT fk_movimiento_inventario_id_usuario_autorizador
    FOREIGN KEY (id_usuario_autorizador) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_id_inventario_bodega
    FOREIGN KEY (id_inventario_bodega) REFERENCES inventario_bodega(id_inventario_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_id_orden_trabajo
    FOREIGN KEY (id_orden_trabajo) REFERENCES orden_trabajo(id_orden_trabajo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_id_servicio_terreno
    FOREIGN KEY (id_servicio_terreno) REFERENCES servicio_terreno(id_servicio_terreno)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reserva_inventario
    ADD CONSTRAINT fk_reserva_inventario_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_inventario
    ADD CONSTRAINT fk_alerta_inventario_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_inventario
    ADD CONSTRAINT fk_alerta_inventario_id_inventario_bodega
    FOREIGN KEY (id_inventario_bodega) REFERENCES inventario_bodega(id_inventario_bodega)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_inventario
    ADD CONSTRAINT fk_alerta_inventario_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_alerta_inventario
    ADD CONSTRAINT fk_historial_alerta_inventario_id_alerta_inventario
    FOREIGN KEY (id_alerta_inventario) REFERENCES alerta_inventario(id_alerta_inventario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_alerta_inventario
    ADD CONSTRAINT fk_historial_alerta_inventario_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_identidad_proveedor
    ADD CONSTRAINT fk_documento_identidad_proveedor_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_compra_proveedor
    ADD CONSTRAINT fk_doc_compra_proveedor_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_compra_proveedor
    ADD CONSTRAINT fk_doc_compra_proveedor_tipo
    FOREIGN KEY (id_tipo_documento_compra) REFERENCES tipo_documento_compra_proveedor(id_tipo_documento_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE proveedor_material
    ADD CONSTRAINT fk_proveedor_material_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE proveedor_material
    ADD CONSTRAINT fk_proveedor_material_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE precio_historico_material
    ADD CONSTRAINT fk_precio_historico_material_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE precio_historico_material
    ADD CONSTRAINT fk_precio_historico_material_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE precio_historico_material
    ADD CONSTRAINT fk_precio_historico_material_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE precio_historico_material
    ADD CONSTRAINT fk_precio_historico_material_id_unidad_medida
    FOREIGN KEY (id_unidad_medida) REFERENCES unidad_medida(id_unidad_medida)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE factura_compra
    ADD CONSTRAINT fk_factura_compra_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE factura_compra
    ADD CONSTRAINT fk_factura_compra_id_categoria_gasto
    FOREIGN KEY (id_categoria_gasto) REFERENCES categoria_gasto(id_categoria_gasto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_factura_compra
    ADD CONSTRAINT fk_detalle_factura_compra_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_factura_compra
    ADD CONSTRAINT fk_detalle_factura_compra_sku
    FOREIGN KEY (sku) REFERENCES material(sku)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_factura_compra
    ADD CONSTRAINT fk_doc_factura_compra_documento
    FOREIGN KEY (id_documento_compra_proveedor) REFERENCES documento_compra_proveedor(id_documento_compra_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE documento_factura_compra
    ADD CONSTRAINT fk_doc_factura_compra_factura
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_categoria_gasto
    FOREIGN KEY (id_categoria_gasto) REFERENCES categoria_gasto(id_categoria_gasto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_item_comercial
    FOREIGN KEY (id_item_comercial) REFERENCES item_comercial(id_item_comercial)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_tarea
    FOREIGN KEY (id_tarea) REFERENCES tarea(id_tarea)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_movimiento_inventario
    FOREIGN KEY (id_movimiento_inventario) REFERENCES movimiento_inventario(id_movimiento_inventario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE costo_proyecto
    ADD CONSTRAINT fk_costo_proyecto_id_gasto_caja
    FOREIGN KEY (id_gasto_caja) REFERENCES gasto_caja_chica(id_gasto_caja)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE gasto_caja_chica
    ADD CONSTRAINT fk_gasto_caja_chica_id_categoria_gasto
    FOREIGN KEY (id_categoria_gasto) REFERENCES categoria_gasto(id_categoria_gasto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE gasto_caja_chica
    ADD CONSTRAINT fk_gasto_caja_chica_id_usuario_registra
    FOREIGN KEY (id_usuario_registra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE gasto_caja_chica
    ADD CONSTRAINT fk_gasto_caja_chica_id_usuario_valida
    FOREIGN KEY (id_usuario_valida) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_cliente
    ADD CONSTRAINT fk_pago_cliente_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_cliente
    ADD CONSTRAINT fk_pago_cliente_id_medio_pago
    FOREIGN KEY (id_medio_pago) REFERENCES medio_pago(id_medio_pago)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_cliente
    ADD CONSTRAINT fk_pago_cliente_id_usuario_registra
    FOREIGN KEY (id_usuario_registra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_cliente
    ADD CONSTRAINT fk_asignacion_pago_cliente_id_pago_cliente
    FOREIGN KEY (id_pago_cliente) REFERENCES pago_cliente(id_pago_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_cliente
    ADD CONSTRAINT fk_asignacion_pago_cliente_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_cliente
    ADD CONSTRAINT fk_asignacion_pago_cliente_id_nota_venta
    FOREIGN KEY (id_nota_venta) REFERENCES nota_venta(id_nota_venta)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_cliente
    ADD CONSTRAINT fk_asignacion_pago_cliente_id_documento_tributario
    FOREIGN KEY (id_documento_tributario) REFERENCES documento_tributario(id_documento_tributario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_cliente
    ADD CONSTRAINT fk_asignacion_pago_cliente_id_hito_cobro
    FOREIGN KEY (id_hito_cobro) REFERENCES hito_cobro(id_hito_cobro)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE hito_cobro
    ADD CONSTRAINT fk_hito_cobro_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_proveedor
    ADD CONSTRAINT fk_pago_proveedor_id_proveedor
    FOREIGN KEY (id_proveedor) REFERENCES proveedor(id_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_proveedor
    ADD CONSTRAINT fk_pago_proveedor_id_medio_pago
    FOREIGN KEY (id_medio_pago) REFERENCES medio_pago(id_medio_pago)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE pago_proveedor
    ADD CONSTRAINT fk_pago_proveedor_id_usuario_registra
    FOREIGN KEY (id_usuario_registra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_proveedor
    ADD CONSTRAINT fk_asignacion_pago_proveedor_id_pago_proveedor
    FOREIGN KEY (id_pago_proveedor) REFERENCES pago_proveedor(id_pago_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_proveedor
    ADD CONSTRAINT fk_asignacion_pago_proveedor_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE asignacion_pago_proveedor
    ADD CONSTRAINT fk_asignacion_pago_proveedor_doc_compra
    FOREIGN KEY (id_documento_compra_proveedor) REFERENCES documento_compra_proveedor(id_documento_compra_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_financiero
    ADD CONSTRAINT fk_movimiento_financiero_id_pago_cliente
    FOREIGN KEY (id_pago_cliente) REFERENCES pago_cliente(id_pago_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_financiero
    ADD CONSTRAINT fk_movimiento_financiero_id_pago_proveedor
    FOREIGN KEY (id_pago_proveedor) REFERENCES pago_proveedor(id_pago_proveedor)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_financiero
    ADD CONSTRAINT fk_movimiento_financiero_id_gasto_caja
    FOREIGN KEY (id_gasto_caja) REFERENCES gasto_caja_chica(id_gasto_caja)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_financiero
    ADD CONSTRAINT fk_movimiento_financiero_id_liquidacion
    FOREIGN KEY (id_liquidacion) REFERENCES liquidacion_remuneracion(id_liquidacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE movimiento_financiero
    ADD CONSTRAINT fk_movimiento_financiero_id_usuario_registra
    FOREIGN KEY (id_usuario_registra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE conciliacion
    ADD CONSTRAINT fk_conciliacion_id_usuario_responsable
    FOREIGN KEY (id_usuario_responsable) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_conciliacion
    ADD CONSTRAINT fk_detalle_conciliacion_id_conciliacion
    FOREIGN KEY (id_conciliacion) REFERENCES conciliacion(id_conciliacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_conciliacion
    ADD CONSTRAINT fk_detalle_conciliacion_id_movimiento_financiero
    FOREIGN KEY (id_movimiento_financiero) REFERENCES movimiento_financiero(id_movimiento_financiero)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE detalle_conciliacion
    ADD CONSTRAINT fk_detalle_conciliacion_id_movimiento_bancario
    FOREIGN KEY (id_movimiento_bancario) REFERENCES movimiento_bancario(id_movimiento_bancario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE limite_credito_cliente
    ADD CONSTRAINT fk_limite_credito_cliente_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evaluacion_credito
    ADD CONSTRAINT fk_evaluacion_credito_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evaluacion_credito
    ADD CONSTRAINT fk_evaluacion_credito_id_parametro_riesgo
    FOREIGN KEY (id_parametro_riesgo) REFERENCES parametro_riesgo_financiero(id_parametro_riesgo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE evaluacion_credito
    ADD CONSTRAINT fk_evaluacion_credito_id_usuario_autorizador
    FOREIGN KEY (id_usuario_autorizador) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE credito_proyecto
    ADD CONSTRAINT fk_credito_proyecto_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE credito_proyecto
    ADD CONSTRAINT fk_credito_proyecto_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE credito_proyecto
    ADD CONSTRAINT fk_credito_proyecto_id_parametro_riesgo
    FOREIGN KEY (id_parametro_riesgo) REFERENCES parametro_riesgo_financiero(id_parametro_riesgo)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE credito_proyecto
    ADD CONSTRAINT fk_credito_proyecto_id_limite_credito_cliente
    FOREIGN KEY (id_limite_credito_cliente) REFERENCES limite_credito_cliente(id_limite_credito_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE credito_proyecto
    ADD CONSTRAINT fk_credito_proyecto_id_usuario_autorizador
    FOREIGN KEY (id_usuario_autorizador) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_rut_cliente
    FOREIGN KEY (rut_cliente) REFERENCES cliente(rut_cliente)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_proyecto
    FOREIGN KEY (id_proyecto) REFERENCES proyecto(id_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_documento_tributario
    FOREIGN KEY (id_documento_tributario) REFERENCES documento_tributario(id_documento_tributario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_factura_compra
    FOREIGN KEY (id_factura_compra) REFERENCES factura_compra(id_factura_compra)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_costo_proyecto
    FOREIGN KEY (id_costo_proyecto) REFERENCES costo_proyecto(id_costo_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_conciliacion
    FOREIGN KEY (id_conciliacion) REFERENCES conciliacion(id_conciliacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE alerta_financiera
    ADD CONSTRAINT fk_alerta_financiera_id_credito_proyecto
    FOREIGN KEY (id_credito_proyecto) REFERENCES credito_proyecto(id_credito_proyecto)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_alerta_financiera
    ADD CONSTRAINT fk_historial_alerta_financiera_id_alerta_financiera
    FOREIGN KEY (id_alerta_financiera) REFERENCES alerta_financiera(id_alerta_financiera)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE historial_alerta_financiera
    ADD CONSTRAINT fk_historial_alerta_financiera_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE tarifa_tarea
    ADD CONSTRAINT fk_tarifa_tarea_id_catalogo_tarea
    FOREIGN KEY (id_catalogo_tarea) REFERENCES catalogo_tarea(id_catalogo_tarea)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE liquidacion_remuneracion
    ADD CONSTRAINT fk_liquidacion_remuneracion_rut_empleado
    FOREIGN KEY (rut_empleado) REFERENCES empleado(rut_empleado)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE liquidacion_remuneracion
    ADD CONSTRAINT fk_liquidacion_remuneracion_id_usuario_cierra
    FOREIGN KEY (id_usuario_cierra) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE concepto_remuneracion
    ADD CONSTRAINT fk_concepto_remuneracion_id_liquidacion
    FOREIGN KEY (id_liquidacion) REFERENCES liquidacion_remuneracion(id_liquidacion)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE concepto_remuneracion
    ADD CONSTRAINT fk_concepto_remuneracion_id_tarea
    FOREIGN KEY (id_tarea) REFERENCES tarea(id_tarea)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reporte
    ADD CONSTRAINT fk_reporte_id_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE parametro_reporte
    ADD CONSTRAINT fk_parametro_reporte_id_reporte
    FOREIGN KEY (id_reporte) REFERENCES reporte(id_reporte)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reporte_movimiento
    ADD CONSTRAINT fk_reporte_movimiento_id_reporte
    FOREIGN KEY (id_reporte) REFERENCES reporte(id_reporte)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reporte_movimiento
    ADD CONSTRAINT fk_reporte_movimiento_id_movimiento_financiero
    FOREIGN KEY (id_movimiento_financiero) REFERENCES movimiento_financiero(id_movimiento_financiero)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reporte_movimiento_inventario
    ADD CONSTRAINT fk_reporte_mov_inv_id_reporte
    FOREIGN KEY (id_reporte) REFERENCES reporte(id_reporte)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE reporte_movimiento_inventario
    ADD CONSTRAINT fk_reporte_mov_inv_id_movimiento
    FOREIGN KEY (id_movimiento_inventario) REFERENCES movimiento_inventario(id_movimiento_inventario)
    ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE registro_respaldo_bd
    ADD CONSTRAINT fk_registro_respaldo_bd_id_usuario_supervisor
    FOREIGN KEY (id_usuario_supervisor) REFERENCES usuario(id_usuario)
    ON UPDATE CASCADE ON DELETE RESTRICT;


-- =========================

-- 3. Índices recomendados

-- =========================

CREATE INDEX idx_perfil_permiso_id_perfil ON perfil_permiso (id_perfil);

CREATE INDEX idx_perfil_permiso_id_permiso ON perfil_permiso (id_permiso);

CREATE INDEX idx_empleado_rut_empleado ON empleado (rut_empleado);

CREATE INDEX idx_empleado_fecha_ingreso ON empleado (fecha_ingreso);

CREATE INDEX idx_empleado_estado ON empleado (estado);

CREATE INDEX idx_empleado_especialidad_rut_empleado ON empleado_especialidad (rut_empleado);

CREATE INDEX idx_empleado_especialidad_id_especialidad ON empleado_especialidad (id_especialidad);

CREATE INDEX idx_empleado_especialidad_fecha_desde ON empleado_especialidad (fecha_desde);

CREATE INDEX idx_empleado_especialidad_fecha_hasta ON empleado_especialidad (fecha_hasta);

CREATE INDEX idx_usuario_id_perfil ON usuario (id_perfil);

CREATE INDEX idx_usuario_rut_empleado ON usuario (rut_empleado);

CREATE INDEX idx_usuario_estado_cuenta ON usuario (estado_cuenta);

CREATE INDEX idx_usuario_fecha_creacion ON usuario (fecha_creacion);

CREATE INDEX idx_usuario_fecha_ultima_conexion ON usuario (fecha_ultima_conexion);

CREATE INDEX idx_recuperacion_contrasena_id_usuario ON recuperacion_contrasena (id_usuario);

CREATE INDEX idx_recuperacion_contrasena_fecha_generacion ON recuperacion_contrasena (fecha_generacion);

CREATE INDEX idx_recuperacion_contrasena_fecha_expiracion ON recuperacion_contrasena (fecha_expiracion);

CREATE INDEX idx_recuperacion_contrasena_estado ON recuperacion_contrasena (estado);

CREATE INDEX idx_sesion_usuario_id_usuario ON sesion_usuario (id_usuario);

CREATE INDEX idx_sesion_usuario_fecha_inicio ON sesion_usuario (fecha_inicio);

CREATE INDEX idx_sesion_usuario_fecha_expiracion ON sesion_usuario (fecha_expiracion);

CREATE INDEX idx_sesion_usuario_fecha_cierre ON sesion_usuario (fecha_cierre);

CREATE INDEX idx_sesion_usuario_estado ON sesion_usuario (estado);

CREATE INDEX idx_evento_auditoria_id_usuario ON evento_auditoria (id_usuario);

CREATE INDEX idx_evento_auditoria_fecha_hora ON evento_auditoria (fecha_hora);

CREATE INDEX idx_detalle_evento_auditoria_id_evento ON detalle_evento_auditoria (id_evento);

CREATE INDEX idx_documento_respaldo_id_usuario_carga ON documento_respaldo (id_usuario_carga);

CREATE INDEX idx_documento_respaldo_id_usuario_valida ON documento_respaldo (id_usuario_valida);

CREATE INDEX idx_documento_respaldo_id_proyecto ON documento_respaldo (id_proyecto);

CREATE INDEX idx_documento_respaldo_id_nota_venta ON documento_respaldo (id_nota_venta);

CREATE INDEX idx_documento_respaldo_id_pago_cliente ON documento_respaldo (id_pago_cliente);

CREATE INDEX idx_documento_respaldo_id_factura_compra ON documento_respaldo (id_factura_compra);

CREATE INDEX idx_documento_respaldo_id_pago_proveedor ON documento_respaldo (id_pago_proveedor);

CREATE INDEX idx_documento_respaldo_id_gasto_caja ON documento_respaldo (id_gasto_caja);

CREATE INDEX idx_documento_respaldo_id_documento_tributario ON documento_respaldo (id_documento_tributario);

CREATE INDEX idx_documento_respaldo_id_servicio_terreno ON documento_respaldo (id_servicio_terreno);

CREATE INDEX idx_documento_respaldo_id_liquidacion ON documento_respaldo (id_liquidacion);

CREATE INDEX idx_cliente_id_tipo_cliente ON cliente (id_tipo_cliente);

CREATE INDEX idx_cliente_rut_cliente ON cliente (rut_cliente);

CREATE INDEX idx_cliente_estado_cliente ON cliente (estado_cliente);

CREATE INDEX idx_cliente_fecha_registro ON cliente (fecha_registro);

CREATE INDEX idx_contacto_cliente_rut_cliente ON contacto_cliente (rut_cliente);

CREATE INDEX idx_contacto_cliente_estado ON contacto_cliente (estado);

CREATE INDEX idx_representante_legal_rut_cliente ON representante_legal (rut_cliente);

CREATE INDEX idx_representante_legal_estado ON representante_legal (estado);

CREATE INDEX idx_ficha_cliente_rut_cliente ON ficha_cliente (rut_cliente);

CREATE INDEX idx_ficha_cliente_fecha_creacion ON ficha_cliente (fecha_creacion);

CREATE INDEX idx_obra_rut_cliente ON obra (rut_cliente);

CREATE INDEX idx_obra_estado ON obra (estado);

CREATE INDEX idx_proyecto_obra_id_proyecto ON proyecto_obra (id_proyecto);

CREATE INDEX idx_proyecto_obra_id_obra ON proyecto_obra (id_obra);

CREATE INDEX idx_medicion_obra_id_obra ON medicion_obra (id_obra);

CREATE INDEX idx_medicion_obra_id_especificacion_puerta ON medicion_obra (id_especificacion_puerta);

CREATE INDEX idx_medicion_obra_id_servicio_terreno ON medicion_obra (id_servicio_terreno);

CREATE INDEX idx_proyecto_rut_cliente ON proyecto (rut_cliente);

CREATE INDEX idx_proyecto_fecha_ingreso ON proyecto (fecha_ingreso);

CREATE INDEX idx_proyecto_estado_operacional ON proyecto (estado_operacional);

CREATE INDEX idx_proyecto_estado_produccion ON proyecto (estado_produccion);

CREATE INDEX idx_proyecto_estado_instalacion ON proyecto (estado_instalacion);

CREATE INDEX idx_cotizacion_rut_cliente ON cotizacion (rut_cliente);

CREATE INDEX idx_cotizacion_id_proyecto ON cotizacion (id_proyecto);

CREATE INDEX idx_cotizacion_id_usuario_creador ON cotizacion (id_usuario_creador);

CREATE INDEX idx_cotizacion_numero_cotizacion ON cotizacion (numero_cotizacion);

CREATE INDEX idx_cotizacion_fecha_emision ON cotizacion (fecha_emision);

CREATE INDEX idx_cotizacion_fecha_vigencia ON cotizacion (fecha_vigencia);

CREATE INDEX idx_cotizacion_estado ON cotizacion (estado);

CREATE INDEX idx_detalle_cotizacion_id_cotizacion ON detalle_cotizacion (id_cotizacion);

CREATE INDEX idx_detalle_cotizacion_id_producto_terminado ON detalle_cotizacion (id_producto_terminado);

CREATE INDEX idx_nota_venta_rut_cliente ON nota_venta (rut_cliente);

CREATE INDEX idx_nota_venta_id_proyecto ON nota_venta (id_proyecto);

CREATE INDEX idx_nota_venta_id_cotizacion_origen ON nota_venta (id_cotizacion_origen);

CREATE INDEX idx_nota_venta_id_nota_origen ON nota_venta (id_nota_origen);

CREATE INDEX idx_nota_venta_numero_nota_venta ON nota_venta (numero_nota_venta);

CREATE INDEX idx_nota_venta_fecha_emision ON nota_venta (fecha_emision);

CREATE INDEX idx_nota_venta_fecha_max_entrega ON nota_venta (fecha_max_entrega);

CREATE INDEX idx_nota_venta_estado_pedido ON nota_venta (estado_pedido);

CREATE INDEX idx_item_comercial_id_nota_venta ON item_comercial (id_nota_venta);

CREATE INDEX idx_item_comercial_id_producto_terminado ON item_comercial (id_producto_terminado);

CREATE INDEX idx_item_comercial_estado_item ON item_comercial (estado_item);

CREATE INDEX idx_producto_terminado_id_tipo_producto_terminado ON producto_terminado (id_tipo_producto_terminado);

CREATE INDEX idx_producto_terminado_id_unidad_medida ON producto_terminado (id_unidad_medida);

CREATE INDEX idx_producto_terminado_codigo_producto ON producto_terminado (codigo_producto);

CREATE INDEX idx_material_producto_terminado_id_producto_terminado ON material_producto_terminado (id_producto_terminado);

CREATE INDEX idx_material_producto_terminado_sku ON material_producto_terminado (sku);

CREATE INDEX idx_especificacion_puerta_id_item_comercial ON especificacion_puerta (id_item_comercial);

CREATE INDEX idx_herraje_sku ON herraje (sku);

CREATE INDEX idx_especificacion_puerta_herraje_id_especificacion_puerta ON especificacion_puerta_herraje (id_especificacion_puerta);

CREATE INDEX idx_especificacion_puerta_herraje_id_herraje ON especificacion_puerta_herraje (id_herraje);

CREATE INDEX idx_documento_tributario_rut_cliente ON documento_tributario (rut_cliente);

CREATE INDEX idx_documento_tributario_id_proyecto ON documento_tributario (id_proyecto);

CREATE INDEX idx_documento_tributario_fecha_emision ON documento_tributario (fecha_emision);

CREATE INDEX idx_documento_tributario_fecha_vencimiento ON documento_tributario (fecha_vencimiento);

CREATE INDEX idx_documento_tributario_estado_documento ON documento_tributario (estado_documento);

CREATE INDEX idx_documento_nota_venta_id_documento_tributario ON documento_nota_venta (id_documento_tributario);

CREATE INDEX idx_documento_nota_venta_id_nota_venta ON documento_nota_venta (id_nota_venta);

CREATE INDEX idx_orden_trabajo_id_proyecto ON orden_trabajo (id_proyecto);

CREATE INDEX idx_orden_trabajo_id_item_comercial ON orden_trabajo (id_item_comercial);

CREATE INDEX idx_orden_trabajo_id_area_trabajo ON orden_trabajo (id_area_trabajo);

CREATE INDEX idx_orden_trabajo_id_usuario_creador ON orden_trabajo (id_usuario_creador);

CREATE INDEX idx_orden_trabajo_fecha_hora ON orden_trabajo (fecha_hora);

CREATE INDEX idx_orden_trabajo_estado ON orden_trabajo (estado);

CREATE INDEX idx_orden_trabajo_material_id_orden_trabajo ON orden_trabajo_material (id_orden_trabajo);

CREATE INDEX idx_orden_trabajo_material_sku ON orden_trabajo_material (sku);

CREATE INDEX idx_servicio_terreno_id_obra ON servicio_terreno (id_obra);

CREATE INDEX idx_servicio_terreno_id_proyecto ON servicio_terreno (id_proyecto);

CREATE INDEX idx_servicio_terreno_id_item_comercial ON servicio_terreno (id_item_comercial);

CREATE INDEX idx_servicio_terreno_id_orden_trabajo ON servicio_terreno (id_orden_trabajo);

CREATE INDEX idx_servicio_terreno_id_tipo_servicio ON servicio_terreno (id_tipo_servicio);

CREATE INDEX idx_servicio_terreno_fecha_programada ON servicio_terreno (fecha_programada);

CREATE INDEX idx_servicio_terreno_fecha_real ON servicio_terreno (fecha_real);

CREATE INDEX idx_servicio_terreno_estado ON servicio_terreno (estado);

CREATE INDEX idx_ticket_servicio_id_servicio_terreno ON ticket_servicio (id_servicio_terreno);

CREATE INDEX idx_ticket_servicio_id_usuario_tecnico ON ticket_servicio (id_usuario_tecnico);

CREATE INDEX idx_ticket_servicio_fecha_creacion ON ticket_servicio (fecha_creacion);

CREATE INDEX idx_ticket_servicio_fecha_visita ON ticket_servicio (fecha_visita);

CREATE INDEX idx_ticket_servicio_estado ON ticket_servicio (estado);

CREATE INDEX idx_historial_asignacion_tecnico_id_ticket ON historial_asignacion_tecnico (id_ticket);

CREATE INDEX idx_historial_asignacion_tecnico_id_usuario_tecnico_anterior ON historial_asignacion_tecnico (id_usuario_tecnico_anterior);

CREATE INDEX idx_historial_asignacion_tecnico_id_usuario_tecnico_nuevo ON historial_asignacion_tecnico (id_usuario_tecnico_nuevo);

CREATE INDEX idx_historial_asignacion_tecnico_id_usuario_responsable ON historial_asignacion_tecnico (id_usuario_responsable);

CREATE INDEX idx_historial_asignacion_tecnico_fecha_hora ON historial_asignacion_tecnico (fecha_hora);

CREATE INDEX idx_receptor_servicio_id_servicio_terreno ON receptor_servicio (id_servicio_terreno);

CREATE INDEX idx_checklist_servicio_id_servicio_terreno ON checklist_servicio (id_servicio_terreno);

CREATE INDEX idx_checklist_servicio_fecha_creacion ON checklist_servicio (fecha_creacion);

CREATE INDEX idx_checklist_servicio_estado_checklist ON checklist_servicio (estado_checklist);

CREATE INDEX idx_item_checklist_tipo_servicio_id_item_checklist ON item_checklist_tipo_servicio (id_item_checklist);

CREATE INDEX idx_item_checklist_tipo_servicio_id_tipo_servicio ON item_checklist_tipo_servicio (id_tipo_servicio);

CREATE INDEX idx_respuesta_checklist_id_checklist ON respuesta_checklist (id_checklist);

CREATE INDEX idx_respuesta_checklist_id_item_checklist ON respuesta_checklist (id_item_checklist);

CREATE INDEX idx_respuesta_checklist_fecha_respuesta ON respuesta_checklist (fecha_respuesta);

CREATE INDEX idx_evidencia_terreno_id_servicio_terreno ON evidencia_terreno (id_servicio_terreno);

CREATE INDEX idx_evidencia_terreno_id_usuario_registra ON evidencia_terreno (id_usuario_registra);

CREATE INDEX idx_evidencia_terreno_id_respaldo ON evidencia_terreno (id_respaldo);

CREATE INDEX idx_evidencia_terreno_fecha_captura ON evidencia_terreno (fecha_captura);

CREATE INDEX idx_evidencia_terreno_estado_temporal ON evidencia_terreno (estado_temporal);

CREATE INDEX idx_evidencia_metadata_id_evidencia ON evidencia_metadata (id_evidencia);

CREATE INDEX idx_tarea_rut_empleado ON tarea (rut_empleado);

CREATE INDEX idx_tarea_id_tarifa_tarea ON tarea (id_tarifa_tarea);

CREATE INDEX idx_tarea_id_proyecto ON tarea (id_proyecto);

CREATE INDEX idx_tarea_id_item_comercial ON tarea (id_item_comercial);

CREATE INDEX idx_tarea_id_orden_trabajo ON tarea (id_orden_trabajo);

CREATE INDEX idx_tarea_id_servicio_terreno ON tarea (id_servicio_terreno);

CREATE INDEX idx_tarea_fecha_inicio ON tarea (fecha_inicio);

CREATE INDEX idx_tarea_fecha_termino ON tarea (fecha_termino);

CREATE INDEX idx_tarea_estado_tarea ON tarea (estado_tarea);

CREATE INDEX idx_tarea_estado_validacion ON tarea (estado_validacion);

CREATE INDEX idx_notificacion_id_usuario_destinatario ON notificacion (id_usuario_destinatario);

CREATE INDEX idx_notificacion_id_ticket ON notificacion (id_ticket);

CREATE INDEX idx_notificacion_id_servicio_terreno ON notificacion (id_servicio_terreno);

CREATE INDEX idx_notificacion_id_alerta_inventario ON notificacion (id_alerta_inventario);

CREATE INDEX idx_notificacion_id_alerta_financiera ON notificacion (id_alerta_financiera);

CREATE INDEX idx_notificacion_fecha_generacion ON notificacion (fecha_generacion);

CREATE INDEX idx_notificacion_fecha_lectura ON notificacion (fecha_lectura);

CREATE INDEX idx_notificacion_estado_lectura ON notificacion (estado_lectura);

CREATE INDEX idx_clasificacion_jerarquica_material_id_clasificacion_padre ON clasificacion_jerarquica_material (id_clasificacion_padre);

CREATE INDEX idx_material_id_categoria_general ON material (id_categoria_general);

CREATE INDEX idx_material_id_categoria_funcional ON material (id_categoria_funcional);

CREATE INDEX idx_material_id_clasificacion_material ON material (id_clasificacion_material);

CREATE INDEX idx_material_id_unidad_medida ON material (id_unidad_medida);

CREATE INDEX idx_material_sku ON material (sku);

CREATE INDEX idx_material_estado ON material (estado);

CREATE INDEX idx_codigo_barras_sku ON codigo_barras (sku);

CREATE INDEX idx_codigo_barras_estado ON codigo_barras (estado);

CREATE INDEX idx_bodega_codigo_bodega ON bodega (codigo_bodega);

CREATE INDEX idx_bodega_estado ON bodega (estado);

CREATE INDEX idx_anaquel_id_bodega ON anaquel (id_bodega);

CREATE INDEX idx_anaquel_estado ON anaquel (estado);

CREATE INDEX idx_lote_sku ON lote (sku);

CREATE INDEX idx_lote_id_proveedor ON lote (id_proveedor);

CREATE INDEX idx_lote_id_factura_compra ON lote (id_factura_compra);

CREATE INDEX idx_lote_fecha_ingreso ON lote (fecha_ingreso);

CREATE INDEX idx_lote_fecha_recepcion ON lote (fecha_recepcion);

CREATE INDEX idx_lote_fecha_vencimiento ON lote (fecha_vencimiento);

CREATE INDEX idx_lote_estado ON lote (estado);

CREATE INDEX idx_inventario_bodega_sku ON inventario_bodega (sku);

CREATE INDEX idx_inventario_bodega_id_lote ON inventario_bodega (id_lote);

CREATE INDEX idx_inventario_bodega_id_bodega ON inventario_bodega (id_bodega);

CREATE INDEX idx_inventario_bodega_id_anaquel ON inventario_bodega (id_anaquel);

CREATE INDEX idx_inventario_bodega_fecha_actualizacion ON inventario_bodega (fecha_actualizacion);

CREATE INDEX idx_movimiento_inventario_sku ON movimiento_inventario (sku);

CREATE INDEX idx_movimiento_inventario_id_usuario ON movimiento_inventario (id_usuario);

CREATE INDEX idx_movimiento_inventario_id_lote ON movimiento_inventario (id_lote);

CREATE INDEX idx_movimiento_inventario_id_bodega_origen ON movimiento_inventario (id_bodega_origen);

CREATE INDEX idx_movimiento_inventario_id_bodega_destino ON movimiento_inventario (id_bodega_destino);

CREATE INDEX idx_movimiento_inventario_id_orden_trabajo ON movimiento_inventario (id_orden_trabajo);

CREATE INDEX idx_movimiento_inventario_id_proyecto ON movimiento_inventario (id_proyecto);

CREATE INDEX idx_movimiento_inventario_id_servicio_terreno ON movimiento_inventario (id_servicio_terreno);

CREATE INDEX idx_movimiento_inventario_id_factura_compra ON movimiento_inventario (id_factura_compra);

CREATE INDEX idx_movimiento_inventario_id_nota_venta ON movimiento_inventario (id_nota_venta);

CREATE INDEX idx_movimiento_inventario_id_movimiento_original ON movimiento_inventario (id_movimiento_original);

CREATE INDEX idx_movimiento_inventario_id_usuario_autorizador ON movimiento_inventario (id_usuario_autorizador);

CREATE INDEX idx_reserva_inventario_sku ON reserva_inventario (sku);

CREATE INDEX idx_reserva_inventario_id_inventario_bodega ON reserva_inventario (id_inventario_bodega);

CREATE INDEX idx_reserva_inventario_id_proyecto ON reserva_inventario (id_proyecto);

CREATE INDEX idx_reserva_inventario_id_orden_trabajo ON reserva_inventario (id_orden_trabajo);

CREATE INDEX idx_reserva_inventario_id_servicio_terreno ON reserva_inventario (id_servicio_terreno);

CREATE INDEX idx_reserva_inventario_id_item_comercial ON reserva_inventario (id_item_comercial);

CREATE INDEX idx_reserva_inventario_fecha_reserva ON reserva_inventario (fecha_reserva);

CREATE INDEX idx_reserva_inventario_fecha_liberacion ON reserva_inventario (fecha_liberacion);

CREATE INDEX idx_reserva_inventario_estado_reserva ON reserva_inventario (estado_reserva);

CREATE INDEX idx_alerta_inventario_sku ON alerta_inventario (sku);

CREATE INDEX idx_alerta_inventario_id_inventario_bodega ON alerta_inventario (id_inventario_bodega);

CREATE INDEX idx_alerta_inventario_id_proveedor ON alerta_inventario (id_proveedor);

CREATE INDEX idx_alerta_inventario_fecha_generacion ON alerta_inventario (fecha_generacion);

CREATE INDEX idx_alerta_inventario_fecha_estimada_agotamiento ON alerta_inventario (fecha_estimada_agotamiento);

CREATE INDEX idx_alerta_inventario_estado ON alerta_inventario (estado);

CREATE INDEX idx_historial_alerta_inventario_id_alerta_inventario ON historial_alerta_inventario (id_alerta_inventario);

CREATE INDEX idx_historial_alerta_inventario_id_usuario ON historial_alerta_inventario (id_usuario);

CREATE INDEX idx_historial_alerta_inventario_fecha_hora ON historial_alerta_inventario (fecha_hora);

CREATE INDEX idx_historial_alerta_inventario_estado_anterior ON historial_alerta_inventario (estado_anterior);

CREATE INDEX idx_historial_alerta_inventario_estado_nuevo ON historial_alerta_inventario (estado_nuevo);

CREATE INDEX idx_proveedor_estado ON proveedor (estado);

CREATE INDEX idx_documento_identidad_proveedor_id_proveedor ON documento_identidad_proveedor (id_proveedor);

CREATE INDEX idx_proveedor_material_id_proveedor ON proveedor_material (id_proveedor);

CREATE INDEX idx_proveedor_material_sku ON proveedor_material (sku);

CREATE INDEX idx_precio_historico_material_sku ON precio_historico_material (sku);

CREATE INDEX idx_precio_historico_material_id_proveedor ON precio_historico_material (id_proveedor);

CREATE INDEX idx_precio_historico_material_id_factura_compra ON precio_historico_material (id_factura_compra);

CREATE INDEX idx_precio_historico_material_id_unidad_medida ON precio_historico_material (id_unidad_medida);

CREATE INDEX idx_precio_historico_material_fecha_registro ON precio_historico_material (fecha_registro);

CREATE INDEX idx_factura_compra_id_proveedor ON factura_compra (id_proveedor);

CREATE INDEX idx_factura_compra_id_categoria_gasto ON factura_compra (id_categoria_gasto);

CREATE INDEX idx_factura_compra_numero_factura ON factura_compra (numero_factura);

CREATE INDEX idx_factura_compra_fecha_emision ON factura_compra (fecha_emision);

CREATE INDEX idx_factura_compra_fecha_vencimiento ON factura_compra (fecha_vencimiento);

CREATE INDEX idx_detalle_factura_compra_id_factura_compra ON detalle_factura_compra (id_factura_compra);

CREATE INDEX idx_detalle_factura_compra_sku ON detalle_factura_compra (sku);

CREATE INDEX idx_costo_proyecto_id_proyecto ON costo_proyecto (id_proyecto);

CREATE INDEX idx_costo_proyecto_id_categoria_gasto ON costo_proyecto (id_categoria_gasto);

CREATE INDEX idx_costo_proyecto_id_factura_compra ON costo_proyecto (id_factura_compra);

CREATE INDEX idx_costo_proyecto_id_item_comercial ON costo_proyecto (id_item_comercial);

CREATE INDEX idx_costo_proyecto_id_tarea ON costo_proyecto (id_tarea);

CREATE INDEX idx_costo_proyecto_id_movimiento_inventario ON costo_proyecto (id_movimiento_inventario);

CREATE INDEX idx_costo_proyecto_id_gasto_caja ON costo_proyecto (id_gasto_caja);

CREATE INDEX idx_costo_proyecto_fecha_costo ON costo_proyecto (fecha_costo);

CREATE INDEX idx_gasto_caja_chica_id_categoria_gasto ON gasto_caja_chica (id_categoria_gasto);

CREATE INDEX idx_gasto_caja_chica_id_usuario_registra ON gasto_caja_chica (id_usuario_registra);

CREATE INDEX idx_gasto_caja_chica_id_usuario_valida ON gasto_caja_chica (id_usuario_valida);

CREATE INDEX idx_gasto_caja_chica_fecha_gasto ON gasto_caja_chica (fecha_gasto);

CREATE INDEX idx_gasto_caja_chica_estado_validacion ON gasto_caja_chica (estado_validacion);

CREATE INDEX idx_pago_cliente_rut_cliente ON pago_cliente (rut_cliente);

CREATE INDEX idx_pago_cliente_id_medio_pago ON pago_cliente (id_medio_pago);

CREATE INDEX idx_pago_cliente_id_usuario_registra ON pago_cliente (id_usuario_registra);

CREATE INDEX idx_pago_cliente_fecha_pago ON pago_cliente (fecha_pago);

CREATE INDEX idx_pago_cliente_estado_pago ON pago_cliente (estado_pago);

CREATE INDEX idx_pago_cliente_fecha_cobro ON pago_cliente (fecha_cobro);

CREATE INDEX idx_asignacion_pago_cliente_id_pago_cliente ON asignacion_pago_cliente (id_pago_cliente);

CREATE INDEX idx_asignacion_pago_cliente_id_proyecto ON asignacion_pago_cliente (id_proyecto);

CREATE INDEX idx_asignacion_pago_cliente_id_nota_venta ON asignacion_pago_cliente (id_nota_venta);

CREATE INDEX idx_asignacion_pago_cliente_id_documento_tributario ON asignacion_pago_cliente (id_documento_tributario);

CREATE INDEX idx_asignacion_pago_cliente_id_hito_cobro ON asignacion_pago_cliente (id_hito_cobro);

CREATE INDEX idx_hito_cobro_id_proyecto ON hito_cobro (id_proyecto);

CREATE INDEX idx_hito_cobro_fecha_comprometida ON hito_cobro (fecha_comprometida);

CREATE INDEX idx_hito_cobro_estado_hito ON hito_cobro (estado_hito);

CREATE INDEX idx_pago_proveedor_id_proveedor ON pago_proveedor (id_proveedor);

CREATE INDEX idx_pago_proveedor_id_medio_pago ON pago_proveedor (id_medio_pago);

CREATE INDEX idx_pago_proveedor_id_usuario_registra ON pago_proveedor (id_usuario_registra);

CREATE INDEX idx_pago_proveedor_fecha_pago ON pago_proveedor (fecha_pago);

CREATE INDEX idx_pago_proveedor_estado_pago ON pago_proveedor (estado_pago);

CREATE INDEX idx_asignacion_pago_proveedor_id_pago_proveedor ON asignacion_pago_proveedor (id_pago_proveedor);

CREATE INDEX idx_asignacion_pago_proveedor_id_factura_compra ON asignacion_pago_proveedor (id_factura_compra);

CREATE INDEX idx_movimiento_financiero_id_pago_cliente ON movimiento_financiero (id_pago_cliente);

CREATE INDEX idx_movimiento_financiero_id_pago_proveedor ON movimiento_financiero (id_pago_proveedor);

CREATE INDEX idx_movimiento_financiero_id_gasto_caja ON movimiento_financiero (id_gasto_caja);

CREATE INDEX idx_movimiento_financiero_id_liquidacion ON movimiento_financiero (id_liquidacion);

CREATE INDEX idx_movimiento_financiero_id_usuario_registra ON movimiento_financiero (id_usuario_registra);

CREATE INDEX idx_movimiento_financiero_fecha_movimiento ON movimiento_financiero (fecha_movimiento);

CREATE INDEX idx_movimiento_bancario_fecha_banco ON movimiento_bancario (fecha_banco);

CREATE INDEX idx_conciliacion_id_usuario_responsable ON conciliacion (id_usuario_responsable);

CREATE INDEX idx_conciliacion_fecha_conciliacion ON conciliacion (fecha_conciliacion);

CREATE INDEX idx_conciliacion_estado ON conciliacion (estado);

CREATE INDEX idx_detalle_conciliacion_id_conciliacion ON detalle_conciliacion (id_conciliacion);

CREATE INDEX idx_detalle_conciliacion_id_movimiento_financiero ON detalle_conciliacion (id_movimiento_financiero);

CREATE INDEX idx_detalle_conciliacion_id_movimiento_bancario ON detalle_conciliacion (id_movimiento_bancario);

CREATE INDEX idx_parametro_riesgo_financiero_fecha_vigencia ON parametro_riesgo_financiero (fecha_vigencia);

CREATE INDEX idx_parametro_riesgo_financiero_estado ON parametro_riesgo_financiero (estado);

CREATE INDEX idx_limite_credito_cliente_rut_cliente ON limite_credito_cliente (rut_cliente);

CREATE INDEX idx_limite_credito_cliente_fecha_inicio_vigencia ON limite_credito_cliente (fecha_inicio_vigencia);

CREATE INDEX idx_limite_credito_cliente_fecha_fin_vigencia ON limite_credito_cliente (fecha_fin_vigencia);

CREATE INDEX idx_limite_credito_cliente_estado ON limite_credito_cliente (estado);

CREATE INDEX idx_evaluacion_credito_rut_cliente ON evaluacion_credito (rut_cliente);

CREATE INDEX idx_evaluacion_credito_id_parametro_riesgo ON evaluacion_credito (id_parametro_riesgo);

CREATE INDEX idx_evaluacion_credito_id_usuario_autorizador ON evaluacion_credito (id_usuario_autorizador);

CREATE INDEX idx_evaluacion_credito_fecha_evaluacion ON evaluacion_credito (fecha_evaluacion);

CREATE INDEX idx_credito_proyecto_id_proyecto ON credito_proyecto (id_proyecto);

CREATE INDEX idx_credito_proyecto_rut_cliente ON credito_proyecto (rut_cliente);

CREATE INDEX idx_credito_proyecto_id_parametro_riesgo ON credito_proyecto (id_parametro_riesgo);

CREATE INDEX idx_credito_proyecto_id_limite_credito_cliente ON credito_proyecto (id_limite_credito_cliente);

CREATE INDEX idx_credito_proyecto_id_usuario_autorizador ON credito_proyecto (id_usuario_autorizador);

CREATE INDEX idx_credito_proyecto_fecha_aprobacion ON credito_proyecto (fecha_aprobacion);

CREATE INDEX idx_credito_proyecto_estado_credito ON credito_proyecto (estado_credito);

CREATE INDEX idx_alerta_financiera_rut_cliente ON alerta_financiera (rut_cliente);

CREATE INDEX idx_alerta_financiera_id_proyecto ON alerta_financiera (id_proyecto);

CREATE INDEX idx_alerta_financiera_id_documento_tributario ON alerta_financiera (id_documento_tributario);

CREATE INDEX idx_alerta_financiera_id_factura_compra ON alerta_financiera (id_factura_compra);

CREATE INDEX idx_alerta_financiera_id_costo_proyecto ON alerta_financiera (id_costo_proyecto);

CREATE INDEX idx_alerta_financiera_id_conciliacion ON alerta_financiera (id_conciliacion);

CREATE INDEX idx_alerta_financiera_id_credito_proyecto ON alerta_financiera (id_credito_proyecto);

CREATE INDEX idx_alerta_financiera_fecha_generacion ON alerta_financiera (fecha_generacion);

CREATE INDEX idx_alerta_financiera_estado ON alerta_financiera (estado);

CREATE INDEX idx_historial_alerta_financiera_id_alerta_financiera ON historial_alerta_financiera (id_alerta_financiera);

CREATE INDEX idx_historial_alerta_financiera_id_usuario ON historial_alerta_financiera (id_usuario);

CREATE INDEX idx_historial_alerta_financiera_fecha_hora ON historial_alerta_financiera (fecha_hora);

CREATE INDEX idx_historial_alerta_financiera_estado_anterior ON historial_alerta_financiera (estado_anterior);

CREATE INDEX idx_historial_alerta_financiera_estado_nuevo ON historial_alerta_financiera (estado_nuevo);

CREATE INDEX idx_tarifa_tarea_id_catalogo_tarea ON tarifa_tarea (id_catalogo_tarea);

CREATE INDEX idx_liquidacion_remuneracion_rut_empleado ON liquidacion_remuneracion (rut_empleado);

CREATE INDEX idx_liquidacion_remuneracion_id_usuario_cierra ON liquidacion_remuneracion (id_usuario_cierra);

CREATE INDEX idx_liquidacion_remuneracion_estado ON liquidacion_remuneracion (estado);

CREATE INDEX idx_concepto_remuneracion_id_liquidacion ON concepto_remuneracion (id_liquidacion);

CREATE INDEX idx_concepto_remuneracion_id_tarea ON concepto_remuneracion (id_tarea);

CREATE INDEX idx_reporte_id_usuario ON reporte (id_usuario);

CREATE INDEX idx_reporte_fecha_generacion ON reporte (fecha_generacion);

CREATE INDEX idx_reporte_estado ON reporte (estado);

CREATE INDEX idx_parametro_reporte_id_reporte ON parametro_reporte (id_reporte);

CREATE INDEX idx_reporte_movimiento_id_reporte ON reporte_movimiento (id_reporte);

CREATE INDEX idx_reporte_movimiento_id_movimiento_financiero ON reporte_movimiento (id_movimiento_financiero);



CREATE INDEX idx_tipo_movimiento_inventario_codigo ON tipo_movimiento_inventario (codigo_tipo_movimiento);

CREATE INDEX idx_movimiento_inventario_id_tipo_mov ON movimiento_inventario (id_tipo_movimiento);

CREATE INDEX idx_empleado_fecha_nacimiento ON empleado (fecha_nacimiento);

CREATE INDEX idx_empleado_tipo_vinculo ON empleado (tipo_vinculo_laboral);

CREATE INDEX idx_empleado_afp ON empleado (afp);

CREATE INDEX idx_empleado_prevision_salud ON empleado (prevision_salud);

CREATE INDEX idx_tipo_doc_compra_codigo ON tipo_documento_compra_proveedor (codigo_tipo_documento);

CREATE INDEX idx_doc_compra_proveedor_id_proveedor ON documento_compra_proveedor (id_proveedor);

CREATE INDEX idx_doc_compra_proveedor_tipo ON documento_compra_proveedor (id_tipo_documento_compra);

CREATE INDEX idx_doc_compra_proveedor_fecha_emision ON documento_compra_proveedor (fecha_emision);

CREATE INDEX idx_doc_compra_proveedor_estado ON documento_compra_proveedor (estado_documento);

CREATE INDEX idx_doc_factura_compra_documento ON documento_factura_compra (id_documento_compra_proveedor);

CREATE INDEX idx_doc_factura_compra_factura ON documento_factura_compra (id_factura_compra);

CREATE INDEX idx_asig_pago_prov_doc_compra ON asignacion_pago_proveedor (id_documento_compra_proveedor);

CREATE INDEX idx_reporte_mov_inv_id_reporte ON reporte_movimiento_inventario (id_reporte);

CREATE INDEX idx_reporte_mov_inv_id_movimiento ON reporte_movimiento_inventario (id_movimiento_inventario);

CREATE INDEX idx_registro_respaldo_bd_id_usuario_supervisor ON registro_respaldo_bd (id_usuario_supervisor);

CREATE INDEX idx_registro_respaldo_bd_fecha_respaldo ON registro_respaldo_bd (fecha_respaldo);

CREATE INDEX idx_registro_respaldo_bd_estado ON registro_respaldo_bd (estado);

CREATE INDEX idx_trazabilidad_modelado_fecha_revision ON trazabilidad_modelado (fecha_revision);


-- =========================

-- 4. Comentarios de trazabilidad

-- =========================

COMMENT ON TABLE perfil IS 'PERFIL como catálogo de roles/perfiles. Cardinalidad PERFIL 1:N USUARIO y PERFIL N:M PERMISO. | Trazabilidad: RN-PB-001, RN-PB-004, RN-PB-005';

COMMENT ON TABLE permiso IS 'PERMISO como catálogo de acciones autorizables. | Trazabilidad: RN-PB-004, RN-PB-005';

COMMENT ON TABLE perfil_permiso IS 'Transformación de PERFIL N:M PERMISO. | Trazabilidad: RN-PB-004, RN-PB-005';

COMMENT ON TABLE empleado IS 'EMPLEADO como trabajador u operario, separado de USUARIO, con datos laborales base necesarios para remuneraciones. Edad y antigüedad se calculan por vista, no se almacenan como atributos base. | Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-105';

COMMENT ON TABLE especialidad IS 'Catálogo de especialidades laborales u operativas de los empleados. Nace para que EMPLEADO no guarde una lista de especialidades dentro de un solo atributo. | Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-103, RN-PB-105';

COMMENT ON TABLE empleado_especialidad IS 'Relación asociativa entre EMPLEADO y ESPECIALIDAD. Permite registrar una o varias especialidades por empleado, con vigencia y observaciones. | Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-103';

COMMENT ON TABLE usuario IS 'USUARIO pertenece a PERFIL y puede vincularse a EMPLEADO. | Trazabilidad: RN-PB-001, RN-PB-002, RN-PB-006';

COMMENT ON TABLE recuperacion_contrasena IS 'RECUPERACION_CONTRASENA depende de USUARIO. | Trazabilidad: RN-PB-003';

COMMENT ON TABLE sesion_usuario IS 'SESION_USUARIO como entidad técnica opcional asociada a USUARIO. | Trazabilidad: RN-PB-002, RN-PB-109';

COMMENT ON TABLE evento_auditoria IS 'USUARIO 1:N EVENTO_AUDITORIA. | Trazabilidad: RN-PB-007, RN-PB-008, RN-PB-009, RN-PB-112';

COMMENT ON TABLE detalle_evento_auditoria IS 'EVENTO_AUDITORIA 1:N DETALLE_EVENTO_AUDITORIA. | Trazabilidad: RN-PB-007, RN-PB-008, RN-PB-019';

COMMENT ON TABLE documento_respaldo IS 'DOCUMENTO_RESPALDO como entidad transversal vinculable a múltiples orígenes. | Trazabilidad: RN-PB-010, RN-PB-034, RN-PB-048, RN-PB-051, RN-PB-084';

COMMENT ON TABLE tipo_cliente IS 'TIPO_CLIENTE 1:N CLIENTE. | Trazabilidad: RN-PB-011, RN-PB-012';

COMMENT ON TABLE cliente IS 'CLIENTE pertenece a TIPO_CLIENTE y se relaciona con contactos, obras, proyectos, ventas y pagos. | Trazabilidad: RN-PB-011, RN-PB-012, RN-PB-017, RN-PB-020';

COMMENT ON TABLE contacto_cliente IS 'Transformación de contacto multivaluado/dependiente de CLIENTE. | Trazabilidad: RN-PB-012, RN-PB-013';

COMMENT ON TABLE representante_legal IS 'REPRESENTANTE_LEGAL dependiente de CLIENTE empresa. | Trazabilidad: RN-PB-012, RN-PB-013';

COMMENT ON TABLE ficha_cliente IS 'FICHA_CLIENTE 1:1 CLIENTE como vista/ficha financiera conceptual. | Trazabilidad: RN-PB-016, RN-PB-017, RN-PB-092, RN-PB-108';

COMMENT ON TABLE obra IS 'CLIENTE 1:N OBRA. | Trazabilidad: RN-PB-014, RN-PB-015, RN-PB-039';

COMMENT ON TABLE proyecto_obra IS 'Transformación de PROYECTO 0:N OBRA y OBRA puede reutilizarse en distintos proyectos en el tiempo. | Trazabilidad: RN-PB-014, RN-PB-021, RN-PB-039';

COMMENT ON TABLE medicion_obra IS 'MEDICION_OBRA dependiente de OBRA, con vínculo opcional a servicio o especificación. | Trazabilidad: RN-PB-015, RN-PB-030, RN-PB-052';

COMMENT ON TABLE proyecto IS 'PROYECTO como eje integrador; CLIENTE 1:N PROYECTO. | Trazabilidad: RN-PB-021, RN-PB-022, RN-PB-023, RN-PB-085, RN-PB-091';

COMMENT ON TABLE cotizacion IS 'COTIZACION pertenece a CLIENTE y puede asociarse a PROYECTO. | Trazabilidad: RN-PB-024, RN-PB-025, RN-PB-026';

COMMENT ON TABLE detalle_cotizacion IS 'COTIZACION 1:N DETALLE_COTIZACION. | Trazabilidad: RN-PB-024, RN-PB-025, RN-PB-029';

COMMENT ON TABLE nota_venta IS 'NOTA_VENTA pertenece a CLIENTE/PROYECTO y puede originarse desde COTIZACION o duplicar otra nota. | Trazabilidad: RN-PB-027, RN-PB-028, RN-PB-032, RN-PB-033, RN-PB-036';

COMMENT ON TABLE item_comercial IS 'NOTA_VENTA 1:N ITEM_COMERCIAL. | Trazabilidad: RN-PB-029, RN-PB-030, RN-PB-037, RN-PB-039';

COMMENT ON TABLE tipo_producto_terminado IS 'TIPO_PRODUCTO_TERMINADO 1:N PRODUCTO_TERMINADO. | Trazabilidad: RN-PB-029, RN-PB-057';

COMMENT ON TABLE producto_terminado IS 'PRODUCTO_TERMINADO como producto ofertado, separado de MATERIAL e ITEM_COMERCIAL. | Trazabilidad: RN-PB-057, RN-PB-029, RN-PB-085';

COMMENT ON TABLE material_producto_terminado IS 'Transformación de PRODUCTO_TERMINADO N:M MATERIAL con atributos. | Trazabilidad: RN-PB-025, RN-PB-057, RN-PB-075, RN-PB-085';

COMMENT ON TABLE especificacion_puerta IS 'ITEM_COMERCIAL 0:1 ESPECIFICACION_PUERTA. | Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-052';

COMMENT ON TABLE herraje IS 'HERRAJE como catálogo técnico que puede referenciar un material de inventario. | Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-057';

COMMENT ON TABLE especificacion_puerta_herraje IS 'Transformación de ESPECIFICACION_PUERTA N:M HERRAJE con atributos. | Trazabilidad: RN-PB-030, RN-PB-031, RN-PB-052';

COMMENT ON TABLE documento_tributario IS 'DOCUMENTO_TRIBUTARIO pertenece a CLIENTE y puede asociarse a PROYECTO/NOTA_VENTA. | Trazabilidad: RN-PB-034, RN-PB-035, RN-PB-092, RN-PB-100';

COMMENT ON TABLE documento_nota_venta IS 'Transformación de DOCUMENTO_TRIBUTARIO N:M NOTA_VENTA cuando se requiere trazabilidad por monto/folio. | Trazabilidad: RN-PB-034, RN-PB-035';

COMMENT ON TABLE area_trabajo IS 'AREA_TRABAJO como catálogo de área operativa/productiva. | Trazabilidad: RN-PB-075, RN-PB-101, RN-PB-106';

COMMENT ON TABLE orden_trabajo IS 'ORDEN_TRABAJO generada desde proyecto/ítem/venta validada. | Trazabilidad: RN-PB-037, RN-PB-038, RN-PB-075, RN-PB-101';

COMMENT ON TABLE orden_trabajo_material IS 'Transformación de ORDEN_TRABAJO N:M MATERIAL con consumo estimado/real. | Trazabilidad: RN-PB-075, RN-PB-067, RN-PB-070';

COMMENT ON TABLE servicio_terreno IS 'SERVICIO_TERRENO vinculado a obra/proyecto y eventualmente ítem/orden. | Trazabilidad: RN-PB-039, RN-PB-040, RN-PB-041, RN-PB-048, RN-PB-055';

COMMENT ON TABLE tipo_servicio_terreno IS 'Catálogo de tipos de servicio en terreno, como medición, rectificación, instalación, visita técnica o servicio técnico. | Trazabilidad: RN-PB-040, RN-PB-046, RN-PB-048, RN-PB-050';

COMMENT ON TABLE ticket_servicio IS 'TICKET_SERVICIO asociado a SERVICIO_TERRENO y técnico asignado. | Trazabilidad: RN-PB-041, RN-PB-042, RN-PB-043, RN-PB-046, RN-PB-047';

COMMENT ON TABLE historial_asignacion_tecnico IS 'reasignación de técnico trazable. | Trazabilidad: RN-PB-043, RN-PB-044, RN-PB-045';

COMMENT ON TABLE receptor_servicio IS 'receptor distinto al cliente asociado al cierre. | Trazabilidad: RN-PB-049';

COMMENT ON TABLE checklist_servicio IS 'SERVICIO_TERRENO 0:N CHECKLIST_SERVICIO. | Trazabilidad: RN-PB-048, RN-PB-050';

COMMENT ON TABLE item_checklist IS 'ITEM_CHECKLIST como catálogo de preguntas/ítems de checklist. | Trazabilidad: RN-PB-048, RN-PB-050';

COMMENT ON TABLE item_checklist_tipo_servicio IS 'Relación asociativa que indica qué ítems de checklist aplican a cada tipo de servicio en terreno. | Trazabilidad: RN-PB-040, RN-PB-048, RN-PB-050';

COMMENT ON TABLE respuesta_checklist IS 'Transformación de CHECKLIST_SERVICIO N:M ITEM_CHECKLIST con valor de respuesta. | Trazabilidad: RN-PB-048, RN-PB-050';

COMMENT ON TABLE evidencia_terreno IS 'evidencia dependiente de servicio y registrada por usuario/técnico. | Trazabilidad: RN-PB-048, RN-PB-051, RN-PB-053';

COMMENT ON TABLE evidencia_metadata IS 'Detalle técnico de metadata asociada a una evidencia de terreno, como dispositivo, versión de app, geolocalización y hash de archivo. | Trazabilidad: RN-PB-010, RN-PB-051, RN-PB-053, RN-PB-109, RN-PB-112';

COMMENT ON TABLE tarea IS 'TAREA realizada por EMPLEADO y vinculable a proyecto/orden/servicio/ítem. | Trazabilidad: RN-PB-101, RN-PB-102, RN-PB-103, RN-PB-104';

COMMENT ON TABLE notificacion IS 'notificación transversal por tickets, alertas y cambios relevantes. | Trazabilidad: RN-PB-054, RN-PB-077, RN-PB-098';

COMMENT ON TABLE unidad_medida IS 'UNIDAD_MEDIDA como catálogo de materiales, productos y consumos. | Trazabilidad: RN-PB-059, RN-PB-066, RN-PB-075';

COMMENT ON TABLE categoria_general_material IS 'CATEGORIA_GENERAL_MATERIAL 1:N MATERIAL. | Trazabilidad: RN-PB-058, RN-PB-060';

COMMENT ON TABLE categoria_funcional_material IS 'CATEGORIA_FUNCIONAL_MATERIAL 1:N MATERIAL. | Trazabilidad: RN-PB-058';

COMMENT ON TABLE clasificacion_jerarquica_material IS 'clasificación jerárquica categoría-subcategoría-nivel específico. | Trazabilidad: RN-PB-058';

COMMENT ON TABLE material IS 'MATERIAL como entidad fuerte de inventario. | Trazabilidad: RN-PB-056, RN-PB-057, RN-PB-058, RN-PB-059, RN-PB-060, RN-PB-061';

COMMENT ON TABLE codigo_barras IS 'MATERIAL 1:N CODIGO_BARRAS. | Trazabilidad: RN-PB-062';

COMMENT ON TABLE bodega IS 'BODEGA como ubicación fuerte. | Trazabilidad: RN-PB-065, RN-PB-066';

COMMENT ON TABLE anaquel IS 'BODEGA 1:N ANAQUEL. | Trazabilidad: RN-PB-065, RN-PB-066';

COMMENT ON TABLE lote IS 'MATERIAL 1:N LOTE, con proveedor/factura cuando corresponda. | Trazabilidad: RN-PB-071, RN-PB-076, RN-PB-080';

COMMENT ON TABLE inventario_bodega IS 'Transformación de existencia por MATERIAL/BODEGA/ANAQUEL/LOTE. | Trazabilidad: RN-PB-066, RN-PB-067, RN-PB-077';

COMMENT ON TABLE movimiento_inventario IS 'MOVIMIENTO_INVENTARIO como evento central de stock. Usa id_tipo_movimiento para clasificar el movimiento mediante catálogo y motivo como justificación textual del movimiento. | Trazabilidad: RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070, RN-PB-072, RN-PB-073, RN-PB-076';

COMMENT ON TABLE reserva_inventario IS 'reserva de inventario para pedido, proyecto, orden o instalación. | Trazabilidad: RN-PB-074, RN-PB-091';

COMMENT ON TABLE alerta_inventario IS 'ALERTA_INVENTARIO asociada a MATERIAL y opcionalmente ubicación/proveedor. | Trazabilidad: RN-PB-060, RN-PB-061, RN-PB-077';

COMMENT ON TABLE historial_alerta_inventario IS 'ALERTA_INVENTARIO 1:N HISTORIAL_ALERTA_INVENTARIO. | Trazabilidad: RN-PB-008, RN-PB-077';

COMMENT ON TABLE proveedor IS 'PROVEEDOR como entidad transversal de inventario y finanzas. | Trazabilidad: RN-PB-063, RN-PB-078, RN-PB-079, RN-PB-082';

COMMENT ON TABLE documento_identidad_proveedor IS 'documento fiscal/identificador alternativo de proveedor. | Trazabilidad: RN-PB-078';

COMMENT ON TABLE tipo_movimiento_inventario IS 'Catálogo de tipos de movimiento de inventario para evitar texto libre y permitir filtros/reportes consistentes. | Trazabilidad: RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070, RN-PB-107';

COMMENT ON TABLE tipo_documento_compra_proveedor IS 'Catálogo de documentos asociados al flujo de compra de proveedor, incluyendo proforma, factura de compra, orden de compra, guía de despacho y documentos equivalentes. | Trazabilidad: RN-PB-010, RN-PB-078, RN-PB-079, RN-PB-082';

COMMENT ON TABLE documento_compra_proveedor IS 'Documento comercial o respaldo asociado a proveedor. Permite registrar proformas y documentos previos sin confundirlos con la factura de compra final. | Trazabilidad: RN-PB-010, RN-PB-078, RN-PB-079, RN-PB-082';

COMMENT ON TABLE documento_factura_compra IS 'Relaciona documentos de compra de proveedor, como proformas o respaldos, con una factura de compra final cuando corresponda. | Trazabilidad: RN-PB-010, RN-PB-079, RN-PB-080, RN-PB-082';

COMMENT ON TABLE proveedor_material IS 'Transformación de PROVEEDOR N:M MATERIAL con atributos propios. | Trazabilidad: RN-PB-063, RN-PB-064';

COMMENT ON TABLE precio_historico_material IS 'historial de precios de material por proveedor/compra. | Trazabilidad: RN-PB-064, RN-PB-025';

COMMENT ON TABLE categoria_gasto IS 'catálogo para facturas, costos y gastos. | Trazabilidad: RN-PB-083, RN-PB-084, RN-PB-085';

COMMENT ON TABLE factura_compra IS 'FACTURA_COMPRA pertenece a PROVEEDOR y categoría de gasto. | Trazabilidad: RN-PB-079, RN-PB-080, RN-PB-081, RN-PB-086';

COMMENT ON TABLE detalle_factura_compra IS 'FACTURA_COMPRA 1:N DETALLE_FACTURA_COMPRA para materiales o ítems comprados. | Trazabilidad: RN-PB-080, RN-PB-071';

COMMENT ON TABLE costo_proyecto IS 'COSTO_PROYECTO como costo asignado desde múltiples orígenes. | Trazabilidad: RN-PB-081, RN-PB-083, RN-PB-085, RN-PB-099';

COMMENT ON TABLE gasto_caja_chica IS 'GASTO_CAJA_CHICA con respaldo, categoría y validación. | Trazabilidad: RN-PB-084, RN-PB-093';

COMMENT ON TABLE medio_pago IS 'MEDIO_PAGO 1:N PAGO_CLIENTE y PAGO_PROVEEDOR. | Trazabilidad: RN-PB-088';

COMMENT ON TABLE pago_cliente IS 'PAGO_CLIENTE asociado a cliente, medio de pago y usuario. | Trazabilidad: RN-PB-087, RN-PB-088, RN-PB-089, RN-PB-093';

COMMENT ON TABLE asignacion_pago_cliente IS 'Transformación de pago puede cubrir varias obligaciones y una obligación recibir varios pagos. | Trazabilidad: RN-PB-087, RN-PB-089, RN-PB-090';

COMMENT ON TABLE hito_cobro IS 'PROYECTO 1:N HITO_COBRO. | Trazabilidad: RN-PB-090, RN-PB-091, RN-PB-092';

COMMENT ON TABLE pago_proveedor IS 'PAGO_PROVEEDOR asociado a proveedor y medio de pago. | Trazabilidad: RN-PB-082, RN-PB-093';

COMMENT ON TABLE asignacion_pago_proveedor IS 'Permite asignar pagos de proveedor a facturas de compra y, cuando corresponda, a documentos preliminares de compra como proformas o documentos equivalentes. | Trazabilidad: RN-PB-082';

COMMENT ON TABLE movimiento_financiero IS 'movimiento financiero generado por pagos, egresos, gastos o liquidaciones. | Trazabilidad: RN-PB-093, RN-PB-094';

COMMENT ON TABLE movimiento_bancario IS 'movimiento externo importado para conciliación. | Trazabilidad: RN-PB-094';

COMMENT ON TABLE conciliacion IS 'CONCILIACION como proceso realizado por usuario. | Trazabilidad: RN-PB-094, RN-PB-098';

COMMENT ON TABLE detalle_conciliacion IS 'Transformación de MOVIMIENTO_FINANCIERO N:M MOVIMIENTO_BANCARIO dentro de CONCILIACION. | Trazabilidad: RN-PB-094';

COMMENT ON TABLE parametro_riesgo_financiero IS 'parámetro de riesgo financiero para crédito. | Trazabilidad: RN-PB-095, RN-PB-096, RN-PB-097';

COMMENT ON TABLE limite_credito_cliente IS 'CLIENTE 1:N LIMITE_CREDITO_CLIENTE. | Trazabilidad: RN-PB-096, RN-PB-097';

COMMENT ON TABLE evaluacion_credito IS 'evaluación de crédito de cliente con parámetros y posible autorización excepcional. | Trazabilidad: RN-PB-096';

COMMENT ON TABLE credito_proyecto IS 'CREDITO_PROYECTO vincula cliente, proyecto y parámetros de riesgo. | Trazabilidad: RN-PB-095, RN-PB-096, RN-PB-097';

COMMENT ON TABLE alerta_financiera IS 'ALERTA_FINANCIERA con múltiples posibles orígenes. | Trazabilidad: RN-PB-092, RN-PB-098';

COMMENT ON TABLE historial_alerta_financiera IS 'ALERTA_FINANCIERA 1:N HISTORIAL_ALERTA_FINANCIERA. | Trazabilidad: RN-PB-008, RN-PB-098';

COMMENT ON TABLE catalogo_tarea IS 'catálogo de tareas remunerables/operativas. | Trazabilidad: RN-PB-102, RN-PB-103';

COMMENT ON TABLE tarifa_tarea IS 'CATALOGO_TAREA 1:N TARIFA_TAREA. | Trazabilidad: RN-PB-102, RN-PB-103, RN-PB-104';

COMMENT ON TABLE liquidacion_remuneracion IS 'EMPLEADO 1:N LIQUIDACION_REMUNERACION. | Trazabilidad: RN-PB-104, RN-PB-105, RN-PB-093';

COMMENT ON TABLE concepto_remuneracion IS 'LIQUIDACION_REMUNERACION 1:N CONCEPTO_REMUNERACION; TAREA 0:N CONCEPTO_REMUNERACION. | Trazabilidad: RN-PB-104, RN-PB-105';

COMMENT ON TABLE reporte IS 'REPORTE generado por USUARIO cuando se requiere trazabilidad de exportaciones. | Trazabilidad: RN-PB-106, RN-PB-107, RN-PB-108';

COMMENT ON TABLE parametro_reporte IS 'REPORTE 1:N PARAMETRO_REPORTE. | Trazabilidad: RN-PB-107, RN-PB-112';

COMMENT ON TABLE reporte_movimiento IS 'Transformación de MERE opcional: REPORTE N:M MOVIMIENTO_FINANCIERO si se requiere trazabilidad exacta del contenido. | Trazabilidad: RN-PB-106, RN-PB-107';

COMMENT ON TABLE reporte_movimiento_inventario IS 'Relación entre REPORTE y MOVIMIENTO_INVENTARIO para registrar qué movimientos de inventario forman parte de un reporte generado o exportado. | Trazabilidad: RN-PB-106, RN-PB-107, RN-PB-108';

COMMENT ON TABLE registro_respaldo_bd IS 'REGISTRO_RESPALDO_BD como soporte técnico de backups/restauración. | Trazabilidad: RN-PB-111';

COMMENT ON TABLE trazabilidad_modelado IS 'artefacto metodológico de trazabilidad del proyecto. | Trazabilidad: RN-PB-016, RN-PB-092, RN-PB-108';


-- =========================

-- 5. Vistas derivadas

-- =========================


CREATE OR REPLACE VIEW v_resumen_nota_venta AS
WITH item_totales AS (
    SELECT
        id_nota_venta,
        SUM(COALESCE(cantidad,0) * COALESCE(precio_unitario,0))::NUMERIC(14,2) AS monto_bruto_items,
        SUM(COALESCE(descuento,0))::NUMERIC(14,2) AS descuento_items
    FROM item_comercial
    GROUP BY id_nota_venta
), pagos AS (
    SELECT
        id_nota_venta,
        SUM(COALESCE(monto_asignado,0))::NUMERIC(14,2) AS monto_abonado
    FROM asignacion_pago_cliente
    WHERE id_nota_venta IS NOT NULL
    GROUP BY id_nota_venta
)
SELECT
    nv.id_nota_venta,
    nv.rut_cliente,
    nv.id_proyecto,
    nv.id_cotizacion_origen,
    nv.numero_nota_venta,
    nv.fecha_emision,
    nv.estado_pedido,
    COALESCE(it.monto_bruto_items,0)::NUMERIC(14,2) AS monto_bruto_items,
    (COALESCE(it.descuento_items,0) + COALESCE(nv.descuento,0))::NUMERIC(14,2) AS descuento_total,
    GREATEST(COALESCE(it.monto_bruto_items,0) - COALESCE(it.descuento_items,0) - COALESCE(nv.descuento,0), 0)::NUMERIC(14,2) AS monto_total,
    COALESCE(p.monto_abonado,0)::NUMERIC(14,2) AS monto_abonado,
    GREATEST(COALESCE(it.monto_bruto_items,0) - COALESCE(it.descuento_items,0) - COALESCE(nv.descuento,0) - COALESCE(p.monto_abonado,0), 0)::NUMERIC(14,2) AS saldo_pendiente
FROM nota_venta nv
LEFT JOIN item_totales it ON it.id_nota_venta = nv.id_nota_venta
LEFT JOIN pagos p ON p.id_nota_venta = nv.id_nota_venta;



CREATE OR REPLACE VIEW v_resumen_cotizacion AS
WITH detalle AS (
    SELECT
        id_cotizacion,
        SUM(COALESCE(cantidad,0) * COALESCE(precio_unitario,0) - COALESCE(descuento,0))::NUMERIC(14,2) AS subtotal,
        SUM(COALESCE(cantidad,0) * COALESCE(costo_estimado_unitario,0))::NUMERIC(14,2) AS costo_estimado_total
    FROM detalle_cotizacion
    GROUP BY id_cotizacion
)
SELECT
    c.id_cotizacion,
    c.rut_cliente,
    c.id_proyecto,
    c.numero_cotizacion,
    c.fecha_emision,
    c.fecha_vigencia,
    c.margen_pct,
    COALESCE(d.subtotal,0)::NUMERIC(14,2) AS subtotal,
    COALESCE(d.costo_estimado_total,0)::NUMERIC(14,2) AS costo_estimado_total,
    (COALESCE(d.subtotal,0) * (1 + COALESCE(c.margen_pct,0)/100))::NUMERIC(14,2) AS precio_sugerido
FROM cotizacion c
LEFT JOIN detalle d ON d.id_cotizacion = c.id_cotizacion;



CREATE OR REPLACE VIEW v_ficha_cliente_financiera AS
SELECT
    c.rut_cliente,
    c.razon_social,
    c.nombres_cliente,
    c.apellido_paterno_cliente,
    COUNT(rnv.id_nota_venta)::INTEGER AS total_notas_venta,
    COALESCE(SUM(rnv.monto_total),0)::NUMERIC(14,2) AS monto_total_ventas,
    COALESCE(SUM(rnv.monto_abonado),0)::NUMERIC(14,2) AS monto_total_abonado,
    COALESCE(SUM(rnv.saldo_pendiente),0)::NUMERIC(14,2) AS saldo_total_pendiente,
    CASE WHEN COALESCE(SUM(rnv.saldo_pendiente),0) > 0 THEN 'con_saldo' ELSE 'sin_saldo' END AS estado_financiero
FROM cliente c
LEFT JOIN v_resumen_nota_venta rnv ON rnv.rut_cliente = c.rut_cliente
GROUP BY c.rut_cliente, c.razon_social, c.nombres_cliente, c.apellido_paterno_cliente;



CREATE OR REPLACE VIEW v_semaforo_cobranza AS
WITH pagos_doc AS (
    SELECT
        id_documento_tributario,
        SUM(COALESCE(monto_asignado,0))::NUMERIC(14,2) AS monto_pagado
    FROM asignacion_pago_cliente
    WHERE id_documento_tributario IS NOT NULL
    GROUP BY id_documento_tributario
), doc_totales AS (
    SELECT
        dt.id_documento_tributario,
        dt.rut_cliente,
        dt.id_proyecto,
        dt.fecha_vencimiento,
        (COALESCE(dt.monto_neto,0) * CASE WHEN COALESCE(dt.es_exento,false) THEN 1 ELSE (1 + COALESCE(dt.tasa_iva_aplicada,0)/100) END)::NUMERIC(14,2) AS monto_total,
        COALESCE(pd.monto_pagado,0)::NUMERIC(14,2) AS monto_pagado
    FROM documento_tributario dt
    LEFT JOIN pagos_doc pd ON pd.id_documento_tributario = dt.id_documento_tributario
)
SELECT
    id_documento_tributario,
    rut_cliente,
    id_proyecto,
    fecha_vencimiento,
    monto_total,
    monto_pagado,
    GREATEST(monto_total - monto_pagado, 0)::NUMERIC(14,2) AS monto_vencido,
    GREATEST((CURRENT_DATE - fecha_vencimiento), 0)::INTEGER AS dias_atraso,
    CASE
        WHEN fecha_vencimiento IS NULL OR GREATEST(monto_total - monto_pagado, 0) = 0 THEN 'verde'
        WHEN CURRENT_DATE <= fecha_vencimiento THEN 'verde'
        WHEN CURRENT_DATE - fecha_vencimiento <= 15 THEN 'amarillo'
        ELSE 'rojo'
    END AS estado_semaforo
FROM doc_totales;



CREATE OR REPLACE VIEW v_resumen_factura_compra AS
WITH detalle AS (
    SELECT
        id_factura_compra,
        SUM(COALESCE(cantidad,0) * COALESCE(precio_unitario,0))::NUMERIC(14,2) AS subtotal_detalle
    FROM detalle_factura_compra
    GROUP BY id_factura_compra
), pagos AS (
    SELECT
        id_factura_compra,
        SUM(COALESCE(monto_asignado,0))::NUMERIC(14,2) AS monto_pagado
    FROM asignacion_pago_proveedor
    GROUP BY id_factura_compra
)
SELECT
    fc.id_factura_compra,
    fc.id_proveedor,
    fc.id_categoria_gasto,
    fc.numero_factura,
    fc.fecha_emision,
    fc.fecha_vencimiento,
    COALESCE(fc.monto_neto, d.subtotal_detalle, 0)::NUMERIC(14,2) AS monto_neto_calculado,
    (COALESCE(fc.monto_neto, d.subtotal_detalle, 0) * COALESCE(fc.tasa_iva_aplicada,0)/100)::NUMERIC(14,2) AS iva_calculado,
    (COALESCE(fc.monto_neto, d.subtotal_detalle, 0) * COALESCE(fc.tasa_retencion_aplicada,0)/100)::NUMERIC(14,2) AS retencion_calculada,
    (COALESCE(fc.monto_neto, d.subtotal_detalle, 0) * (1 + COALESCE(fc.tasa_iva_aplicada,0)/100) - (COALESCE(fc.monto_neto, d.subtotal_detalle, 0) * COALESCE(fc.tasa_retencion_aplicada,0)/100))::NUMERIC(14,2) AS monto_total_calculado,
    COALESCE(p.monto_pagado,0)::NUMERIC(14,2) AS monto_pagado
FROM factura_compra fc
LEFT JOIN detalle d ON d.id_factura_compra = fc.id_factura_compra
LEFT JOIN pagos p ON p.id_factura_compra = fc.id_factura_compra;



CREATE OR REPLACE VIEW v_deuda_proveedor AS
SELECT
    p.id_proveedor,
    p.nombre_proveedor,
    COUNT(rfc.id_factura_compra)::INTEGER AS total_facturas,
    COALESCE(SUM(rfc.monto_total_calculado),0)::NUMERIC(14,2) AS total_facturado,
    COALESCE(SUM(rfc.monto_pagado),0)::NUMERIC(14,2) AS total_pagado,
    GREATEST(COALESCE(SUM(rfc.monto_total_calculado - rfc.monto_pagado),0),0)::NUMERIC(14,2) AS deuda_pendiente
FROM proveedor p
LEFT JOIN v_resumen_factura_compra rfc ON rfc.id_proveedor = p.id_proveedor
GROUP BY p.id_proveedor, p.nombre_proveedor;



CREATE OR REPLACE VIEW v_stock_material AS
SELECT
    m.sku,
    m.nombre_material,
    COALESCE(SUM(ib.cantidad_fisica),0)::NUMERIC(12,4) AS cantidad_fisica_total,
    COALESCE(SUM(ib.cantidad_reservada),0)::NUMERIC(12,4) AS cantidad_reservada_total,
    GREATEST(COALESCE(SUM(ib.cantidad_fisica),0) - COALESCE(SUM(ib.cantidad_reservada),0), 0)::NUMERIC(12,4) AS cantidad_disponible_total,
    m.stock_minimo,
    m.stock_maximo,
    m.stock_critico,
    m.material_critico
FROM material m
LEFT JOIN inventario_bodega ib ON ib.sku = m.sku
GROUP BY m.sku, m.nombre_material, m.stock_minimo, m.stock_maximo, m.stock_critico, m.material_critico;



CREATE OR REPLACE VIEW v_valor_inventario AS
SELECT
    ib.sku,
    SUM(COALESCE(ib.cantidad_fisica,0) * COALESCE(l.precio_unitario,0))::NUMERIC(14,2) AS valor_inventario_estimado
FROM inventario_bodega ib
LEFT JOIN lote l ON l.id_lote = ib.id_lote
GROUP BY ib.sku;



CREATE OR REPLACE VIEW v_consumo_orden_trabajo AS
SELECT
    id_orden_trabajo,
    sku,
    COALESCE(consumo_estimado,0)::NUMERIC(12,4) AS consumo_estimado,
    COALESCE(consumo_real,0)::NUMERIC(12,4) AS consumo_real,
    (COALESCE(consumo_real,0) - COALESCE(consumo_estimado,0))::NUMERIC(12,4) AS desviacion_consumo
FROM orden_trabajo_material;



CREATE OR REPLACE VIEW v_rentabilidad_proyecto AS
WITH ingresos AS (
    SELECT id_proyecto, SUM(monto_total)::NUMERIC(14,2) AS ingreso_total
    FROM v_resumen_nota_venta
    WHERE id_proyecto IS NOT NULL
    GROUP BY id_proyecto
), costos AS (
    SELECT id_proyecto, SUM(COALESCE(monto_asignado,0))::NUMERIC(14,2) AS costo_total
    FROM costo_proyecto
    GROUP BY id_proyecto
)
SELECT
    p.id_proyecto,
    p.rut_cliente,
    p.codigo_proyecto,
    COALESCE(i.ingreso_total,0)::NUMERIC(14,2) AS ingreso_total,
    COALESCE(c.costo_total,0)::NUMERIC(14,2) AS costo_total,
    (COALESCE(i.ingreso_total,0) - COALESCE(c.costo_total,0))::NUMERIC(14,2) AS margen_real
FROM proyecto p
LEFT JOIN ingresos i ON i.id_proyecto = p.id_proyecto
LEFT JOIN costos c ON c.id_proyecto = p.id_proyecto;



CREATE OR REPLACE VIEW v_kpi_terreno AS
SELECT
    estado,
    prioridad,
    id_usuario_tecnico,
    fecha_visita,
    COUNT(*)::INTEGER AS total_tickets
FROM ticket_servicio
GROUP BY estado, prioridad, id_usuario_tecnico, fecha_visita;



CREATE OR REPLACE VIEW v_alertas_activas AS
SELECT
    'inventario'::TEXT AS origen_alerta,
    id_alerta_inventario AS id_alerta,
    tipo_alerta,
    nivel_prioridad AS prioridad,
    fecha_generacion,
    estado,
    mensaje
FROM alerta_inventario
WHERE estado IS NULL OR lower(estado) NOT IN ('resuelta','cerrada','anulada')
UNION ALL
SELECT
    'financiera'::TEXT AS origen_alerta,
    id_alerta_financiera AS id_alerta,
    tipo_alerta,
    prioridad,
    fecha_generacion,
    estado,
    mensaje
FROM alerta_financiera
WHERE estado IS NULL OR lower(estado) NOT IN ('resuelta','cerrada','anulada');



CREATE OR REPLACE VIEW v_resumen_liquidacion AS
SELECT
    lr.id_liquidacion,
    lr.rut_empleado,
    lr.periodo_inicio,
    lr.periodo_fin,
    COALESCE(SUM(CASE WHEN lower(cr.tipo_concepto) IN ('haber','sueldo') THEN cr.monto ELSE 0 END),0)::NUMERIC(14,2) AS total_haberes,
    COALESCE(SUM(CASE WHEN lower(cr.tipo_concepto) = 'bono' THEN cr.monto ELSE 0 END),0)::NUMERIC(14,2) AS total_bonos,
    COALESCE(SUM(CASE WHEN lower(cr.tipo_concepto) = 'descuento' THEN cr.monto ELSE 0 END),0)::NUMERIC(14,2) AS total_descuentos,
    (COALESCE(SUM(CASE WHEN lower(cr.tipo_concepto) IN ('haber','sueldo','bono') THEN cr.monto ELSE 0 END),0) - COALESCE(SUM(CASE WHEN lower(cr.tipo_concepto) = 'descuento' THEN cr.monto ELSE 0 END),0))::NUMERIC(14,2) AS liquido_estimado
FROM liquidacion_remuneracion lr
LEFT JOIN concepto_remuneracion cr ON cr.id_liquidacion = lr.id_liquidacion
GROUP BY lr.id_liquidacion, lr.rut_empleado, lr.periodo_inicio, lr.periodo_fin;



CREATE OR REPLACE VIEW v_conciliacion_resumen AS
SELECT
    c.id_conciliacion,
    c.fecha_conciliacion,
    c.estado,
    COUNT(dc.id_movimiento_financiero)::INTEGER AS total_cruces,
    COALESCE(SUM(dc.monto_conciliado),0)::NUMERIC(14,2) AS monto_conciliado
FROM conciliacion c
LEFT JOIN detalle_conciliacion dc ON dc.id_conciliacion = c.id_conciliacion
GROUP BY c.id_conciliacion, c.fecha_conciliacion, c.estado;



CREATE OR REPLACE VIEW v_trazabilidad_documental AS
SELECT
    id_respaldo,
    tipo_respaldo,
    archivo_url,
    fecha_carga,
    estado_validacion,
    COALESCE(
        'proyecto:' || id_proyecto::TEXT,
        'nota_venta:' || id_nota_venta::TEXT,
        'pago_cliente:' || id_pago_cliente::TEXT,
        'factura_compra:' || id_factura_compra::TEXT,
        'pago_proveedor:' || id_pago_proveedor::TEXT,
        'gasto_caja:' || id_gasto_caja::TEXT,
        'documento_tributario:' || id_documento_tributario::TEXT,
        'servicio_terreno:' || id_servicio_terreno::TEXT,
        'liquidacion:' || id_liquidacion::TEXT,
        'sin_contexto'
    ) AS contexto_documental
FROM documento_respaldo;




CREATE OR REPLACE VIEW v_empleado_datos_laborales AS
SELECT
    e.rut_empleado,
    e.nombres_empleado,
    e.apellido_paterno_empleado,
    e.apellido_materno_empleado,
    concat_ws(' ', e.nombres_empleado, e.apellido_paterno_empleado, e.apellido_materno_empleado) AS nombre_completo_empleado,
    e.fecha_nacimiento,
    CASE
        WHEN e.fecha_nacimiento IS NULL THEN NULL
        ELSE date_part('year', age(CURRENT_DATE, e.fecha_nacimiento))::INTEGER
    END AS edad_anios,
    e.fecha_ingreso,
    CASE
        WHEN e.fecha_ingreso IS NULL THEN NULL
        ELSE date_part('year', age(CURRENT_DATE, e.fecha_ingreso))::INTEGER
    END AS antiguedad_anios,
    CASE
        WHEN e.fecha_ingreso IS NULL THEN NULL
        ELSE (date_part('year', age(CURRENT_DATE, e.fecha_ingreso)) * 12 + date_part('month', age(CURRENT_DATE, e.fecha_ingreso)))::INTEGER
    END AS antiguedad_meses,
    e.tipo_vinculo_laboral,
    e.prevision_salud,
    e.afp,
    e.seguro_cesantia,
    e.sueldo_base,
    e.cargo,
    e.estado
FROM empleado e;


CREATE OR REPLACE VIEW v_reporte_movimientos_inventario AS
SELECT
    mi.id_movimiento_inventario,
    mi.fecha_hora,
    mi.sku,
    m.nombre_material,
    mi.id_tipo_movimiento,
    tmi.codigo_tipo_movimiento,
    tmi.nombre_tipo_movimiento,
    mi.cantidad,
    mi.id_bodega_origen,
    bo.nombre_bodega AS bodega_origen,
    mi.id_bodega_destino,
    bd.nombre_bodega AS bodega_destino,
    mi.id_lote,
    mi.id_orden_trabajo,
    mi.id_proyecto,
    mi.id_servicio_terreno,
    mi.id_factura_compra,
    mi.id_nota_venta,
    mi.id_usuario,
    u.username AS usuario_registra,
    mi.id_usuario_autorizador,
    ua.username AS usuario_autoriza,
    mi.motivo,
    mi.estado,
    mi.observacion
FROM movimiento_inventario mi
LEFT JOIN tipo_movimiento_inventario tmi ON tmi.id_tipo_movimiento = mi.id_tipo_movimiento
LEFT JOIN material m ON m.sku = mi.sku
LEFT JOIN bodega bo ON bo.id_bodega = mi.id_bodega_origen
LEFT JOIN bodega bd ON bd.id_bodega = mi.id_bodega_destino
LEFT JOIN usuario u ON u.id_usuario = mi.id_usuario
LEFT JOIN usuario ua ON ua.id_usuario = mi.id_usuario_autorizador;


CREATE OR REPLACE VIEW v_documentos_compra_proveedor AS
SELECT
    dcp.id_documento_compra_proveedor,
    dcp.id_proveedor,
    p.nombre_proveedor,
    p.razon_social,
    p.pais,
    dcp.id_tipo_documento_compra,
    tdcp.codigo_tipo_documento,
    tdcp.nombre_tipo_documento,
    tdcp.es_preliminar,
    tdcp.genera_obligacion_pago,
    dcp.numero_documento,
    dcp.fecha_emision,
    dcp.fecha_vencimiento,
    dcp.moneda,
    dcp.tipo_cambio,
    dcp.monto_neto_estimado,
    (COALESCE(dcp.monto_neto_estimado,0) * COALESCE(dcp.tasa_iva_aplicada,0)/100)::NUMERIC(14,2) AS iva_estimado,
    (COALESCE(dcp.monto_neto_estimado,0) * COALESCE(dcp.tasa_retencion_aplicada,0)/100)::NUMERIC(14,2) AS retencion_estimada,
    (COALESCE(dcp.monto_neto_estimado,0) * (1 + COALESCE(dcp.tasa_iva_aplicada,0)/100) - (COALESCE(dcp.monto_neto_estimado,0) * COALESCE(dcp.tasa_retencion_aplicada,0)/100))::NUMERIC(14,2) AS monto_total_estimado,
    dcp.estado_documento,
    dcp.archivo_url,
    dcp.observacion
FROM documento_compra_proveedor dcp
JOIN tipo_documento_compra_proveedor tdcp ON tdcp.id_tipo_documento_compra = dcp.id_tipo_documento_compra
JOIN proveedor p ON p.id_proveedor = dcp.id_proveedor;


CREATE OR REPLACE VIEW v_pagos_proveedor_documentos AS
SELECT
    app.id_asignacion_pago_proveedor,
    app.id_pago_proveedor,
    pp.id_proveedor,
    pp.fecha_pago,
    pp.monto_pago,
    pp.estado_pago,
    app.id_factura_compra,
    fc.numero_factura,
    app.id_documento_compra_proveedor,
    dcp.numero_documento AS numero_documento_compra,
    tdcp.codigo_tipo_documento,
    app.monto_asignado,
    app.observacion
FROM asignacion_pago_proveedor app
LEFT JOIN pago_proveedor pp ON pp.id_pago_proveedor = app.id_pago_proveedor
LEFT JOIN factura_compra fc ON fc.id_factura_compra = app.id_factura_compra
LEFT JOIN documento_compra_proveedor dcp ON dcp.id_documento_compra_proveedor = app.id_documento_compra_proveedor
LEFT JOIN tipo_documento_compra_proveedor tdcp ON tdcp.id_tipo_documento_compra = dcp.id_tipo_documento_compra;

COMMENT ON VIEW v_resumen_nota_venta IS 'Calcula monto neto, descuentos, monto total, monto abonado y saldo pendiente por nota de venta desde ITEM_COMERCIAL, PAGO_CLIENTE y ASIGNACION_PAGO_CLIENTE. | Trazabilidad: RN-PB-032, RN-PB-087, RN-PB-108';

COMMENT ON VIEW v_resumen_cotizacion IS 'Calcula subtotal y precio sugerido de cotizaciones desde DETALLE_COTIZACION y margen_pct. | Trazabilidad: RN-PB-024, RN-PB-025, RN-PB-108';

COMMENT ON VIEW v_ficha_cliente_financiera IS 'Resume ventas, pagos, saldos y estado financiero de cada cliente. | Trazabilidad: RN-PB-016, RN-PB-092, RN-PB-108';

COMMENT ON VIEW v_semaforo_cobranza IS 'Calcula estado de cobranza, días de atraso y monto vencido desde documentos, hitos y pagos. | Trazabilidad: RN-PB-092, RN-PB-108';

COMMENT ON VIEW v_resumen_factura_compra IS 'Calcula subtotal, IVA, retención y deuda pendiente por factura de compra. | Trazabilidad: RN-PB-079, RN-PB-082, RN-PB-108';

COMMENT ON VIEW v_deuda_proveedor IS 'Resume deuda consolidada por proveedor desde FACTURA_COMPRA, PAGO_PROVEEDOR y ASIGNACION_PAGO_PROVEEDOR. | Trazabilidad: RN-PB-082, RN-PB-098, RN-PB-108';

COMMENT ON VIEW v_stock_material IS 'Calcula stock físico, reservado y disponible por material desde INVENTARIO_BODEGA y reservas. | Trazabilidad: RN-PB-066, RN-PB-067, RN-PB-108';

COMMENT ON VIEW v_valor_inventario IS 'Calcula valorización de inventario desde lotes, inventario por bodega y precios/costos. | Trazabilidad: RN-PB-071, RN-PB-106, RN-PB-108';

COMMENT ON VIEW v_consumo_orden_trabajo IS 'Resume consumo estimado, consumo real y desviación por orden y material. | Trazabilidad: RN-PB-075, RN-PB-108';

COMMENT ON VIEW v_rentabilidad_proyecto IS 'Calcula ingresos, costos, margen estimado y margen real por proyecto. | Trazabilidad: RN-PB-085, RN-PB-099, RN-PB-108';

COMMENT ON VIEW v_kpi_terreno IS 'Resume tickets y servicios por estado, técnico, prioridad, fecha y cierre. | Trazabilidad: RN-PB-043, RN-PB-045, RN-PB-106';

COMMENT ON VIEW v_alertas_activas IS 'Consolida alertas de inventario y financieras activas para dashboards. | Trazabilidad: RN-PB-077, RN-PB-098, RN-PB-106';

COMMENT ON VIEW v_resumen_liquidacion IS 'Calcula haberes, descuentos, bonos y líquido de liquidación desde CONCEPTO_REMUNERACION. | Trazabilidad: RN-PB-104, RN-PB-105, RN-PB-108';

COMMENT ON VIEW v_conciliacion_resumen IS 'Calcula diferencias y estado de conciliación desde DETALLE_CONCILIACION. | Trazabilidad: RN-PB-094, RN-PB-108';

COMMENT ON VIEW v_trazabilidad_documental IS 'Resume documentos de respaldo por contexto para auditoría y consultas. | Trazabilidad: RN-PB-010, RN-PB-112';


COMMENT ON VIEW v_empleado_datos_laborales IS 'Calcula edad y antigüedad laboral desde fecha_nacimiento y fecha_ingreso, manteniendo esos datos como derivados y no como columnas base. | Trazabilidad: RN-PB-006, RN-PB-101, RN-PB-105, RN-PB-108';

COMMENT ON VIEW v_reporte_movimientos_inventario IS 'Vista de consulta para reportar movimientos de inventario con tipo parametrizado, material, bodegas y usuarios asociados. | Trazabilidad: RN-PB-067, RN-PB-068, RN-PB-069, RN-PB-070, RN-PB-106, RN-PB-107, RN-PB-108';

COMMENT ON VIEW v_documentos_compra_proveedor IS 'Vista de consulta para documentos comerciales de proveedor, incluyendo facturas proforma, órdenes de compra y documentos equivalentes. | Trazabilidad: RN-PB-010, RN-PB-078, RN-PB-079, RN-PB-082, RN-PB-108';

COMMENT ON VIEW v_pagos_proveedor_documentos IS 'Vista que permite consultar pagos de proveedor asignados a facturas de compra o a documentos preliminares de compra. | Trazabilidad: RN-PB-082, RN-PB-093, RN-PB-108';


COMMIT;