import { JwtPayload } from './jwt.types';
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      auditContext?: {
        entidad: string;
        idRegistro?: string | number;
      };
    }
  }
}
