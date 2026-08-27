// src/types/jwt.types.ts
// Tipos para el payload del JWT y el contexto de usuario autenticado

export interface JwtPayload {
  /** ID del usuario en la tabla `usuario` */
  id_usuario: number;
  /** Nombre de usuario (username) */
  username: string;
  /** ID del perfil asignado (tabla `perfil`) */
  id_perfil: number;
  /** Lista de permisos pre-cargados en formato "modulo:accion" */
  permisos: string[];
  /** Timestamp de emisión */
  iat?: number;
  /** Timestamp de expiración */
  exp?: number;
}

export interface AuthenticatedRequest extends Express.Request {
  user: JwtPayload;
}
