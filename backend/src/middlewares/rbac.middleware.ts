// src/middlewares/rbac.middleware.ts
// ============================================================
// rbacMiddleware — Control de Acceso Basado en Roles
//
// Usa las tablas: `perfil`, `perfil_permiso`, `permiso`
//
// Uso en rutas:
//   router.get('/cotizaciones', authMiddleware, requirePermission('finanzas', 'leer'), handler)
//
// El permiso se busca en el JWT (permisos pre-cargados en login) para evitar
// una consulta a BD en cada request. En tokens nuevos siempre están frescos.
// ============================================================

import { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * Factory que retorna un middleware que verifica si el usuario autenticado
 * tiene el permiso `modulo:accion` requerido para acceder al endpoint.
 *
 * @param modulo  - Valor del campo `permiso.modulo` (ej: 'finanzas', 'inventario')
 * @param accion  - Valor del campo `permiso.accion` (ej: 'leer', 'crear', 'eliminar')
 */
export function requirePermission(
  modulo: string,
  accion: string
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    // authMiddleware debe ejecutarse ANTES que este middleware
    if (!req.user) {
      res.status(401).json({
        success: false,
        code: 'RBAC_UNAUTHENTICATED',
        message: 'Usuario no autenticado.',
      });
      return;
    }

    // Verificar si el permiso "modulo:accion" está en la lista del JWT
    const permisoRequerido = `${modulo}:${accion}`;
    const tienePermiso = req.user.permisos.includes(permisoRequerido);

    if (!tienePermiso) {
      console.warn(
        `[rbacMiddleware] Acceso denegado. Usuario: ${req.user.username} | ` +
          `Permiso requerido: ${permisoRequerido} | ` +
          `Permisos del usuario: [${req.user.permisos.join(', ')}]`
      );

      res.status(403).json({
        success: false,
        code: 'RBAC_FORBIDDEN',
        message: `No tienes permiso para realizar esta acción (${permisoRequerido}).`,
      });
      return;
    }

    next();
  };
}

/**
 * Verifica si el usuario tiene AL MENOS UNO de los permisos dados.
 * Útil para endpoints que permiten acceso a múltiples roles distintos.
 *
 * @example requireAnyPermission(['finanzas:leer', 'admin:leer'])
 */
export function requireAnyPermission(permisos: string[]): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        code: 'RBAC_UNAUTHENTICATED',
        message: 'Usuario no autenticado.',
      });
      return;
    }

    const tieneAlguno = permisos.some((p) => req.user!.permisos.includes(p));

    if (!tieneAlguno) {
      res.status(403).json({
        success: false,
        code: 'RBAC_FORBIDDEN',
        message: 'No tienes los permisos necesarios para esta acción.',
      });
      return;
    }

    next();
  };
}
