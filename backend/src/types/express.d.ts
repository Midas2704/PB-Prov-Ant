// src/types/express.d.ts
// Extiende el tipo Request de Express para incluir el usuario autenticado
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
