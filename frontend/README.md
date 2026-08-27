# ERP Puertas Blindadas (Módulo Finanzas y RRHH)

Este proyecto corresponde a un ERP corporativo de uso interno para la gestión operativa, financiera y de recursos humanos de la empresa "Puertas Blindadas". 

## Estado Actual del Proyecto: ~30%
El sistema se encuentra en una fase de desarrollo inicial/iterativa. Para facilitar la revisión de la interfaz gráfica y ciertos flujos (Demo), partes de la aplicación están simuladas intencionalmente (*mockeadas*).

### Declaración de Módulos
- **Ventas y Facturación:** *Integración Parcial*. El flujo de cotizaciones y conversión a Notas de Venta (NV) está conectado al backend.
- **Proveedores y Compras:** *Mock*. Totalmente simulado en el frontend, sin persistencia real.
- **Caja Chica (Tesorería):** *Mock*. Lógica simulada en el frontend.
- **Recursos Humanos:** *Backend Parcial*. Permite la visualización y gestión básica de operarios y captura de productividad, apoyado por simulaciones en la interfaz de remuneraciones.

## Instrucciones para Levantar (Modo Demo Local)
Para correr el proyecto rápidamente en modo demostrativo (sin necesidad de conectarse a la base de datos de producción real):

1. Clona el repositorio e instala las dependencias:
   ```bash
   cd frontend
   npm install
   ```
2. Ejecuta el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. En la pantalla de Login, haz clic en **"Entrar en modo Demo (sin backend)"**.
   - Esto inyecta un token JWT falso y un usuario simulado, además de habilitar interceptores de Axios (`mockAdapter.ts`) que simulan las respuestas de los endpoints.

## Decisiones Técnicas: Prisma vs Consultas Crudas (SQL)
Si exploras el código del backend, notarás una mezcla entre el ORM Prisma y consultas SQL en crudo (vía `rasp-pool`). **Esto es una decisión de diseño intencional:**
- **Prisma:** Se utiliza para administrar, leer y escribir sobre las tablas que han sido migradas al nuevo esquema propio (`pb_finanzas_rrhh`), proporcionando validación de tipos y robustez.
- **Consultas Crudas (Rasp-Pool):** Se utilizan exclusivamente para acceder en modo lectura a bases de datos o esquemas *legacy* de otros microservicios (por ejemplo, obtener el catálogo de materiales del módulo de inventario). Esto actúa como una **capa anticorrupción**, evitando que el esquema de Prisma quede estrictamente acoplado a las bases de datos de otros departamentos.
