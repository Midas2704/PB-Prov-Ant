import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { JwtPayload } from '../types/jwt.types';
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        code: 'AUTH_MISSING_TOKEN',
        message: 'Token de autenticación requerido.',
      });
      return;
    }
    const token = authHeader.substring(7); 
    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;
    } catch (jwtError) {
      const isExpired = jwtError instanceof jwt.TokenExpiredError;
      res.status(401).json({
        success: false,
        code: isExpired ? 'AUTH_TOKEN_EXPIRED' : 'AUTH_TOKEN_INVALID',
        message: isExpired
          ? 'La sesión ha expirado. Inicia sesión nuevamente.'
          : 'Token inválido o malformado.',
      });
      return;
    }
    req.user = decoded;
    next();
  } catch (error) {
    console.error('[authMiddleware] Error inesperado:', error);
    res.status(500).json({
      success: false,
      code: 'AUTH_INTERNAL_ERROR',
      message: 'Error interno en autenticación.',
    });
  }
}
