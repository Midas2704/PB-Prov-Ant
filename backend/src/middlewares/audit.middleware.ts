// src/middlewares/audit.middleware.ts
// ============================================================
// auditMiddleware — Interceptor de Auditoría Pasiva
//
// Escribe en la tabla `log_auditoria` (schema pb_finanzas_rrhh)
// cualquier solicitud mutante (POST, PUT, PATCH, DELETE)
// que pase por las rutas protegidas con usuario autenticado.
//
// Diferencia con el schema anterior:
//   Antes: tabla `evento_auditoria` (schema integrado)
//   Ahora: tabla `log_auditoria`    (schema pb_finanzas_rrhh)
//     - usuario_implicado  VARCHAR(255)  — nombre del usuario
//     - tabla_afectada     VARCHAR(100)  — entidad del request
//     - operacion          VARCHAR(20)   — INSERT | UPDATE | DELETE
// ============================================================

import { Request, Response, NextFunction } from 'express';
import prisma from '../config/prisma';

/** Métodos HTTP que generan eventos de auditoría */
const AUDIT_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Mapea el método HTTP a operación SQL equivalente para log_auditoria.operacion
 */
function resolveOperacion(method: string): string {
  const map: Record<string, string> = {
    POST:   'INSERT',
    PUT:    'UPDATE',
    PATCH:  'UPDATE',
    DELETE: 'DELETE',
  };
  return map[method] ?? method;
}

/**
 * Extrae el nombre de la entidad de la URL
 * /api/v1/finance/sales-orders/123 → sales-orders
 */
function resolveEntidad(path: string): string {
  const segments = path.split('/').filter(Boolean);
  for (let i = segments.length - 1; i >= 0; i--) {
    // Ignorar segmentos puramente numéricos o verbos de acción conocidos
    if (!/^\d+$/.test(segments[i]) && !['toggle', 'status', 'validate', 'pay', 'assign', 'convert'].includes(segments[i])) {
      return segments[i].toUpperCase();
    }
  }
  return path;
}

/**
 * Interceptor de auditoría pasiva.
 * Debe colocarse DESPUÉS de authMiddleware en las rutas protegidas.
 *
 * @example
 * router.use(authMiddleware, auditMiddleware);
 */
export async function auditMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Solo auditar métodos mutantes
  if (!AUDIT_METHODS.has(req.method)) {
    next();
    return;
  }

  // Guardar referencia al método original res.json
  const originalJson = res.json.bind(res);

  // Wrapping de res.json para interceptar la respuesta
  res.json = function (body: unknown): Response {
    const statusCode = res.statusCode;

    // Solo registrar si la respuesta fue exitosa (2xx) y hay usuario autenticado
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
              // fecha_registro tiene DEFAULT now() en la BD
            },
          });
        } catch (auditError) {
          // NUNCA bloquear la respuesta por un fallo de auditoría
          console.error('[auditMiddleware] Error al registrar log:', auditError);
        }
      });
    }

    return originalJson(body);
  };

  next();
}
