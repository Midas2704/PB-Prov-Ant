import { Request, Response, NextFunction, RequestHandler } from 'express';
export function requirePermission(
  modulo: string,
  accion: string
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        code: 'RBAC_UNAUTHENTICATED',
        message: 'Usuario no autenticado.',
      });
      return;
    }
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
