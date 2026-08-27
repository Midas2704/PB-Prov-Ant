export interface JwtPayload {
  id_usuario: number;
  username: string;
  id_perfil: number;
  nombre_perfil?: string;
  permisos: string[];
  iat?: number;
  exp?: number;
}
export interface AuthenticatedRequest extends Express.Request {
  user: JwtPayload;
}
