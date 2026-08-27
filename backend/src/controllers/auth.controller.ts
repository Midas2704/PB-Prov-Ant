import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import prisma from '../config/prisma';
import { JwtPayload } from '../types/jwt.types';
import { Prisma } from '@prisma/client';
const BCRYPT_SALT_ROUNDS = 12;
const PERMISOS_POR_PERFIL: Record<string, string[]> = {
  Gerencia: [
    'finanzas:leer', 'finanzas:crear', 'finanzas:editar', 'finanzas:eliminar', 'finanzas:aprobar',
    'rrhh:leer',     'rrhh:crear',     'rrhh:editar',     'rrhh:eliminar',
    'tesoreria:leer','tesoreria:crear','tesoreria:editar','tesoreria:validar',
    'admin:leer',    'admin:crear',    'admin:editar',
  ],
  Administrador: [
    'finanzas:leer', 'finanzas:crear', 'finanzas:editar', 'finanzas:eliminar', 'finanzas:aprobar',
    'rrhh:leer',     'rrhh:crear',     'rrhh:editar',     'rrhh:eliminar',
    'tesoreria:leer','tesoreria:crear','tesoreria:editar','tesoreria:validar',
    'admin:leer',    'admin:crear',    'admin:editar',
  ],
  Secretaría: [
    'finanzas:leer', 'finanzas:crear',
    'tesoreria:leer',
  ],
  Contador: [
    'finanzas:leer', 'finanzas:crear', 'finanzas:editar',
    'tesoreria:leer','tesoreria:crear','tesoreria:editar','tesoreria:validar',
  ],
  'Jefe RRHH': [
    'rrhh:leer', 'rrhh:crear', 'rrhh:editar',
    'finanzas:leer',
  ],
  Operador: [
    'finanzas:leer',
    'rrhh:leer',
  ],
};
function resolvePermisos(nombrePerfil: string): string[] {
  return PERMISOS_POR_PERFIL[nombrePerfil] ?? [];
}
export function isGerencial(nombrePerfil: string): boolean {
  return ['Gerencia', 'Administrador'].includes(nombrePerfil);
}
const serialize = (data: any): any =>
  JSON.parse(JSON.stringify(data, (_k, v) =>
    typeof v === 'bigint' ? v.toString() : v
  ));
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { identificador, password } = req.body as {
      identificador: string;
      password: string;
    };
    if (!identificador?.trim() || !password?.trim()) {
      res.status(400).json({
        success: false,
        code: 'AUTH_MISSING_CREDENTIALS',
        message: 'El identificador (RUT o correo) y la contraseña son requeridos.',
      });
      return;
    }
    const usuario = await prisma.usuario.findFirst({
      where: {
        OR: [
          { rut_usuario: identificador.trim().toUpperCase() },
          { correo:      identificador.trim().toLowerCase() },
        ],
      },
      include: {
        perfil: {
          select: { id_perfil: true, nombre_perfil: true, activo: true },
        },
      },
    });
    if (!usuario || !usuario.password_hash) {
      res.status(401).json({
        success: false,
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Credenciales incorrectas.',
      });
      return;
    }
    if (!usuario.activo) {
      res.status(401).json({
        success: false,
        code: 'AUTH_ACCOUNT_INACTIVE',
        message: 'La cuenta está inactiva. Contacta al administrador.',
      });
      return;
    }
    if (usuario.perfil && !usuario.perfil.activo) {
      res.status(403).json({
        success: false,
        code: 'PROFILE_INACTIVE',
        message: 'El perfil asociado a la cuenta está inactivo.',
      });
      return;
    }
    const passwordValida = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValida) {
      res.status(401).json({
        success: false,
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Credenciales incorrectas.',
      });
      return;
    }
    const permisos = resolvePermisos(usuario.perfil?.nombre_perfil ?? '');
    const payload: JwtPayload = {
      id_usuario: Number(usuario.id_usuario),
      username:   usuario.rut_usuario,   
      id_perfil:  Number(usuario.id_perfil),
      nombre_perfil: usuario.perfil?.nombre_perfil ?? '',
      permisos,
    };
    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });
    const { exp } = jwt.decode(token) as { exp: number };
    const expiracion = new Date(exp * 1000);
    res.status(200).json({
      success: true,
      message: 'Login exitoso.',
      data: {
        token,
        expira_en: expiracion.toISOString(),
        usuario: serialize({
          id_usuario:     usuario.id_usuario,
          rut_usuario:    usuario.rut_usuario,
          nombre_completo: usuario.nombre_completo,
          correo:         usuario.correo,
          id_perfil:      usuario.id_perfil,
          nombre_perfil:  usuario.perfil?.nombre_perfil ?? null,
          permisos,
        }),
      },
    });
  } catch (error) {
    console.error('[AuthController.login]', error);
    res.status(500).json({ success: false, code: 'SERVER_ERROR', message: 'Error interno del servidor.' });
  }
}
export async function logout(_req: Request, res: Response): Promise<void> {
  res.status(200).json({
    success: true,
    message: 'Sesión cerrada. Descarta el token localmente.',
  });
}
export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id_usuario: BigInt(req.user!.id_usuario) },
      select: {
        id_usuario:      true,
        rut_usuario:     true,
        nombre_completo: true,
        correo:          true,
        activo:          true,
        perfil: {
          select: { id_perfil: true, nombre_perfil: true },
        },
      },
    });
    if (!usuario) {
      res.status(404).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Usuario no encontrado.',
      });
      return;
    }
    res.status(200).json({
      success: true,
      data: serialize({
        ...usuario,
        permisos: req.user!.permisos,
      }),
    });
  } catch (error) {
    console.error('[AuthController.getMe]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}
export async function createUser(req: Request, res: Response): Promise<void> {
  try {
    const { rut_usuario, nombre_completo, correo, password, id_perfil } = req.body;
    const camposFaltantes: string[] = [];
    if (!rut_usuario)     camposFaltantes.push('rut_usuario');
    if (!nombre_completo) camposFaltantes.push('nombre_completo');
    if (!correo)          camposFaltantes.push('correo');
    if (!password)        camposFaltantes.push('password');
    if (!id_perfil)       camposFaltantes.push('id_perfil');
    if (camposFaltantes.length > 0) {
      res.status(400).json({
        success: false,
        code: 'MISSING_FIELDS',
        message: 'Faltan campos obligatorios.',
        fields: camposFaltantes,
      });
      return;
    }
    if (String(password).length < 8) {
      res.status(400).json({
        success: false,
        code: 'WEAK_PASSWORD',
        message: 'La contraseña debe tener al menos 8 caracteres.',
      });
      return;
    }
    const passwordHash = await bcrypt.hash(String(password), BCRYPT_SALT_ROUNDS);
    const nuevoUsuario = await prisma.usuario.create({
      data: {
        rut_usuario:     String(rut_usuario).trim().toUpperCase(),
        nombre_completo: String(nombre_completo).trim(),
        correo:          String(correo).trim().toLowerCase(),
        password_hash:   passwordHash,
        id_perfil:       BigInt(id_perfil),
        activo:          true,
      },
      select: {
        id_usuario:      true,
        rut_usuario:     true,
        nombre_completo: true,
        correo:          true,
        activo:          true,
        id_perfil:       true,
      },
    });
    res.status(201).json({
      success: true,
      message: 'Usuario creado correctamente.',
      data: serialize(nuevoUsuario),
    });
  } catch (error: any) {
    console.error('[AuthController.createUser]', error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      res.status(409).json({
        success: false,
        code: 'RUT_OR_CORREO_DUPLICADO',
        message: 'Ya existe un usuario con ese RUT o correo.',
      });
      return;
    }
    res.status(500).json({ success: false, message: 'Error interno al crear usuario.' });
  }
}
export async function listUsers(req: Request, res: Response): Promise<void> {
  try {
    const usuarios = await prisma.usuario.findMany({
      orderBy: { nombre_completo: 'asc' },
      select: {
        id_usuario:      true,
        rut_usuario:     true,
        nombre_completo: true,
        correo:          true,
        activo:          true,
        perfil: { select: { nombre_perfil: true } },
      },
    });
    res.status(200).json({ success: true, data: serialize(usuarios) });
  } catch (error) {
    console.error('[AuthController.listUsers]', error);
    res.status(500).json({ success: false, message: 'Error interno.' });
  }
}
export async function forgotPassword(_req: Request, res: Response): Promise<void> {
  res.status(410).json({
    success: false,
    code: 'FEATURE_REMOVED',
    message: 'La recuperación de contraseña por token no existe en el schema pb_finanzas_rrhh. Un administrador debe resetear la contraseña directamente.',
  });
}
export async function resetPassword(_req: Request, res: Response): Promise<void> {
  res.status(410).json({
    success: false,
    code: 'FEATURE_REMOVED',
    message: 'La recuperación de contraseña por token no existe en el schema pb_finanzas_rrhh.',
  });
}
