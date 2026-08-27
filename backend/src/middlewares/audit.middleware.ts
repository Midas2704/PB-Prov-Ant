import { Request, Response, NextFunction } from 'express';
import prisma from '../config/prisma';
const AUDIT_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
function resolveOperacion(method: string): string {
  const map: Record<string, string> = {
    POST:   'INSERT',
    PUT:    'UPDATE',
    PATCH:  'UPDATE',
    DELETE: 'DELETE',
  };
  return map[method] ?? method;
}
function resolveEntidad(path: string): string {
  const segments = path.split('/').filter(Boolean);
  for (let i = segments.length - 1; i >= 0; i--) {
    if (!/^\d+$/.test(segments[i]) && !['toggle', 'status', 'validate', 'pay', 'assign', 'convert'].includes(segments[i])) {
      return segments[i].toUpperCase();
    }
  }
  return path;
}
export async function auditMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!AUDIT_METHODS.has(req.method)) {
    next();
    return;
  }
  const originalJson = res.json.bind(res);
  res.json = function (body: unknown): Response {
    const statusCode = res.statusCode;
    if (statusCode >= 200 && statusCode < 300 && req.user) {
      setImmediate(async () => {
        try {
          const nombreUsuario: string =
            (req.user as any)?.username ??
            (req.user as any)?.nombre_completo ??
            `id:${(req.user as any)?.id_usuario ?? 'desconocido'}`;
          await prisma.logAuditoria.create({
            data: {
              usuario_implicado: nombreUsuario,
              tabla_afectada:    resolveEntidad(req.path),
              operacion:         resolveOperacion(req.method),
            },
          });
        } catch (auditError) {
          console.error('[auditMiddleware] Error al registrar log:', auditError);
        }
      });
    }
    return originalJson(body);
  };
  next();
}
