# Resumen Arquitectónico: ERP Puertas Blindadas (Módulos Finanzas y RRHH)

Este documento es una radiografía completa del software. Detalla qué es, qué contiene, cómo funciona y el "porqué" de cada archivo en el proyecto.

## 1. ¿Qué es y qué hace el software?
Es un **ERP (Enterprise Resource Planning)** corporativo diseñado específicamente para la empresa "Puertas Blindadas". Este sistema se encarga de digitalizar y centralizar dos grandes pilares de la empresa:
1. **Recursos Humanos (RRHH):** Gestión de operarios, catálogo de labores, registro de tratos diarios (productividad) y un motor complejo de cálculo de remuneraciones.
2. **Finanzas y Ventas (Order-to-Cash):** Directorio de clientes financieros, emisión de cotizaciones y notas de venta, gestión de tesorería (caja chica) y recaudación de pagos.

El software también actúa como puente (Capa Anticorrupción) comunicándose con microservicios externos (como Inventario y Terreno) para obtener catálogos de productos y validar stock sin acoplar las bases de datos.

---

## 2. ¿Cómo lo hace? (Stack Tecnológico)
La arquitectura está dividida en dos proyectos (Frontend y Backend) fuertemente tipados:

*   **Backend (API REST):** Construido en **Node.js** con **Express** y **TypeScript**. Utiliza **Prisma ORM** para mapear y consultar la base de datos relacional (PostgreSQL hosteada en Neon).
*   **Frontend (SPA):** Construido en **React** (empaquetado con Vite) y **TypeScript**. Utiliza **Tailwind CSS** para un diseño "Modern Enterprise" (corporativo, rígido y limpio) y **Axios** para consumir la API.
*   **Seguridad:** Basado en JWT (JSON Web Tokens) pasados a través de cookies HTTP-Only o Headers, con un middleware de RBAC (Role-Based Access Control) que verifica permisos por submódulo.

---

## 3. ¿Por qué de cada archivo? (Estructura de Directorios)

A continuación, se desglosa el propósito de cada archivo clave en el ecosistema:

### A. Capa de Datos (Base de Datos)
*   **`puertas_blindadas_integrado_v2_desde_cero.sql`**: Es el script DDL fundacional. Contiene la creación de tablas, relaciones y triggers originales de la base de datos PostgreSQL.

### B. Backend (`/backend`)
El servidor que procesa la lógica de negocio y protege los datos.

**Configuración Core:**
*   **`.env` / `.env.example`**: Variables de entorno (conexión a DB, secretos JWT, URLs de microservicios).
*   **`prisma/schema.prisma`**: El corazón de la base de datos en el código. Mapea las tablas SQL a modelos de TypeScript. Define cómo Prisma interactúa con PostgreSQL.
*   **`prisma/ERD.svg`**: Diagrama Entidad-Relación autogenerado visualmente a partir del schema.
*   **`src/main.ts`**: Punto de entrada de la aplicación. Levanta el servidor Express en el puerto designado.
*   **`src/app.ts`**: Configura la instancia de Express, inyecta middlewares globales (CORS, JSON parsers) y orquesta todas las rutas (`/api/v1/...`). Separado de `main.ts` para facilitar testing.
*   **`src/config/prisma.ts`**: Instancia un `PrismaClient` singleton para evitar agotar las conexiones a la base de datos.
*   **`src/config/env.ts`**: Valida que todas las variables de entorno requeridas existan antes de que la app arranque.

**Controladores (`src/controllers/`) - *La Lógica de Negocio***
*   `auth.controller.ts`: Lógica de inicio de sesión, encriptación de passwords y generación de tokens JWT.
*   `operario.controller.ts`: CRUD del personal, validación de RUTs y estados (Activo/Inactivo).
*   `tarea.controller.ts`: Gestiona el catálogo de labores (ej. pintar, soldar) y fija sus precios unitarios (tratos).
*   `productividad.controller.ts`: Registra el trabajo diario de los operarios. Usa transacciones atómicas para asegurar que no haya registros parciales.
*   `remuneracion.controller.ts`: El "Motor de Nómina". Cruza operarios activos con su productividad mensual, suma bonos y calcula el sueldo líquido.
*   `clients.controller.ts`: Directorio de clientes con historial de morosidad.
*   `billing.controller.ts`: Emite cotizaciones y Notas de Venta. Se comunica de forma transparente con el inventario para validar productos.
*   `payments.controller.ts`: Recibe pagos y abona dinero a las Notas de Venta (Conciliación bancaria).
*   `treasury.controller.ts`: Flujo de caja chica, permitiendo a los empleados solicitar fondos y a gerencia aprobarlos.

**Rutas (`src/routes/`) - *Los Endpoints***
*   Mapean URLs HTTP (ej. `POST /api/v1/finance/payments`) a la función correspondiente en el controlador. Aquí se inyectan los middlewares de seguridad.

**Middlewares (`src/middlewares/`) - *Los Guardias de Seguridad***
*   `auth.middleware.ts`: Verifica que el usuario tenga un token JWT válido.
*   `rbac.middleware.ts`: (Role-Based Access Control) Bloquea solicitudes si el usuario no tiene permisos (ej. `finanzas:crear`).
*   `audit.middleware.ts`: Deja un registro en la base de datos de quién hizo qué y cuándo (Logs de auditoría).

**Servicios Externos (`src/services/`) - *La Capa Anticorrupción***
*   `inventario.service.ts`: Cliente HTTP (Axios) interno del backend que consulta productos a un microservicio de otra área. Si el otro servicio se cae, retorna datos "Fallback" para que finanzas nunca deje de vender.

### C. Frontend (`/frontend`)
La interfaz gráfica (SPA) que utilizan los usuarios finales.

**Configuración Core:**
*   **`vite.config.ts`**: Configura el empaquetador ultrarrápido Vite (reemplazo moderno de Webpack).
*   **`tailwind.config.js`**: Define el sistema de diseño (colores corporativos, fuentes, breakpoints) usando clases utilitarias.
*   **`src/main.tsx` / `App.tsx`**: Puntos de entrada de React. Configuran React Router para la navegación entre páginas.
*   **`src/index.css`**: Hoja de estilos global, importa Tailwind y define el fondo gris corporativo de la app.

**API y Comunicación (`src/api/`)**
*   **`axios.ts`**: Configura el cliente Axios base, inyectando el token JWT en las cabeceras de cada petición y manejando intercepciones (ej. si el token expira, desloguea al usuario).
*   **`services.ts`**: Contiene TODAS las funciones que hacen peticiones al backend (`getPayments`, `createClient`, etc.). Centraliza las URLs y las interfaces de TypeScript (Payloads) para asegurar que el frontend envíe exactamente lo que el backend espera.

**Páginas / Vistas (`src/pages/`) - *La Interfaz de Usuario***
*   `LoginPage.tsx`: Pantalla de autenticación inicial.
*   `DashboardPage.tsx`: Vista general o panel de bienvenida tras iniciar sesión.
*   `EmployeesPage.tsx`: Directorio de operarios (RRHH). Modal para crear personal.
*   `TasksPage.tsx`: Catálogo de tareas y precios.
*   `ProductivityPage.tsx`: Matriz donde los capataces ingresan cuántas tareas hizo cada operario al día.
*   `PayrollPage.tsx`: Interfaz del motor de remuneraciones. Permite "Simular" la nómina antes de "Aprobarla" y cerrar el mes.
*   `ClientsPage.tsx`: Directorio de clientes con buscador y panel lateral (Drawer) para ver el historial financiero.
*   `BillingPage.tsx`: Sistema POS/Cotizador. Interfaz dinámica donde se agregan ítems al carrito, se calcula IVA, descuentos, y se emite la Venta.
*   `PaymentsPage.tsx`: Interfaz de tesorería para registrar que un cliente pagó (cruzando el RUT del cliente con una Nota de Venta adeudada).
*   `TreasuryPage.tsx`: Panel de control de caja chica y rendiciones de gastos corporativos.

**Componentes (`src/components/`)**
*   `ProtectedRoute.tsx`: Un componente envoltorio que expulsa al usuario al `/login` si intenta entrar a una URL por tipeo directo y no está autenticado.

---

## 4. Filosofía de Diseño del Sistema

*   **Optimistic UI (Frontend):** Las pantallas nunca se "congelan" toscamente. Usan spinners (`Loader2`), transiciones suaves y `Toasts` de colores (notificaciones emergentes) para mantener al usuario informado si algo guarda con éxito o falla.
*   **Manejo Financiero Estricto (Backend):** Los tipos de datos de dinero usan `Decimal` y `BigInt` en Prisma para evitar errores de coma flotante de JavaScript. Antes de enviar JSONs al frontend, el backend serializa estos valores a `strings` de forma segura.
*   **Resiliencia (Backend):** Si un servicio de un tercero se cae (Inventario), el bloque `try/catch` del servicio lo captura y levanta una bandera `is_fallback`. El frontend lee esta bandera y avisa al usuario, pero permite seguir trabajando.
