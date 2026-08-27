# Resumen Arquitectónico: ERP Puertas Blindadas

Este documento describe la arquitectura, stack tecnológico y estructura del software ERP para "Puertas Blindadas", abarcando los módulos de Finanzas y Recursos Humanos (RRHH).

## 1. Propósito del Sistema
El sistema centraliza y digitaliza los procesos operativos de la empresa mediante dos pilares principales:
*   **Recursos Humanos (RRHH):** Gestión de operarios, catálogo de labores, registro de productividad y cálculo de remuneraciones.
*   **Finanzas y Ventas (Order-to-Cash):** Directorio de clientes, emisión de cotizaciones, notas de venta, tesorería y conciliación de pagos.

Actúa como una capa que orquesta transacciones y se integra con microservicios externos (ej. Inventario y Terreno) minimizando el acoplamiento directo entre bases de datos.

## 2. Stack Tecnológico
La aplicación se compone de un entorno full-stack:
*   **Backend:** Desarrollado en Node.js, Express y TypeScript. Utiliza Prisma ORM para interactuar con una base de datos PostgreSQL.
*   **Frontend:** Aplicación de Página Única (SPA) en React (Vite) y TypeScript, estilizada mediante Tailwind CSS. Utiliza Axios para las comunicaciones HTTP.
*   **Seguridad:** Implementación de JSON Web Tokens (JWT) con un sistema de Control de Acceso Basado en Roles (RBAC).

## 3. Estructura del Repositorio

### Base de Datos
*   `puertas_blindadas_integrado_v2_desde_cero.sql`: Archivo DDL principal que contiene el esquema de tablas, relaciones y triggers.

### Backend (`/backend`)
Encargado de la lógica de negocio, integración y persistencia de datos.
*   **Configuración:** 
    *   `.env` / `.env.example`: Variables de entorno.
    *   `prisma/schema.prisma`: Mapeo de la base de datos para el ORM.
    *   `src/main.ts` y `src/app.ts`: Inicialización del servidor Express y enrutamiento.
    *   `src/config/`: Conexiones a bases de datos y validaciones de entorno.
*   **Controladores (`src/controllers/`):** Contienen las reglas de negocio (ej. `auth.controller.ts`, `remuneracion.controller.ts`, `billing.controller.ts`).
*   **Rutas (`src/routes/`):** Definición de endpoints y asociación con sus respectivos controladores y middlewares.
*   **Middlewares (`src/middlewares/`):** 
    *   Autenticación (`auth.middleware.ts`), Control de Roles (`rbac.middleware.ts`) y registro de Auditoría (`audit.middleware.ts`).
*   **Servicios (`src/services/`):** Capa de abstracción para microservicios externos, incorporando estrategias de "fallback".

### Frontend (`/frontend`)
Interfaz de usuario de consumo final.
*   **Configuración:** `vite.config.ts`, `tailwind.config.js`.
*   **Infraestructura API (`src/api/`):** 
    *   `axios.ts`: Configuración base y manejo de intercepciones.
    *   `services.ts`: Centralización de peticiones al backend.
*   **Vistas (`src/pages/`):** Interfaces para cada módulo (ej. `DashboardPage.tsx`, `BillingPage.tsx`, `PayrollPage.tsx`).

## 4. Patrones y Decisiones de Diseño
*   **Interfaz de Usuario Optimista:** Implementación de retroalimentación inmediata, indicadores de carga y notificaciones.
*   **Precisión Financiera:** Empleo de tipos numéricos precisos (`Decimal` y `BigInt` en Prisma) serializados para el consumo del frontend.
*   **Resiliencia:** Tolerancia a fallos en servicios externos, permitiendo continuidad operativa de la plataforma mediante mecanismos de respaldo.
