// src/controllers/auth.controller.ts
// ============================================================
// AuthController — Autenticación adaptada al schema pb_finanzas_rrhh
//
// Tablas del nuevo schema:
//   - usuario  (rut_usuario, nombre_completo, correo, password_hash, activo, id_perfil)
//   - perfil   (nombre_perfil, descripcion, activo)
//
// Tablas ELIMINADAS del schema anterior (no migradas):
//   - sesion_usuario        → Sesiones stateless por JWT
//   - recuperacion_contrasena → No existe en el nuevo schema
//   - perfil_permiso / permiso → Los permisos se hardcodean por perfil
//
// DECISIÓN DE ARQUITECTURA:
// En el nuevo schema desacoplado, los permisos no tienen tabla propia.
// Se resuelven en el login por nombre de perfil (Administrador, Contador, etc.)
// y se embeben en el JWT como arreglo de strings "modulo:accion".
// ============================================================

import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import prisma from '../config/prisma';
import { JwtPayload } from '../types/jwt.types';
import { Prisma } from '@prisma/client';

const BCRYPT_SALT_ROUNDS = 12;

// ─── Mapa de permisos por nombre de perfil ───────────────────
// Dado que perfil_permiso no existe en el nuevo schema,
// resolvemos los permisos de forma declarativa aquí.
const PERMISOS_POR_PERFIL: Record<string, string[]> = {
  Gerencia: [
    'finanzas:leer', 'finanzas:crear', 'finanzas:editar', 'finanzas:eliminar',
    'rrhh:leer',     'rrhh:crear',     'rrhh:editar',     'rrhh:eliminar',
    'tesoreria:leer','tesoreria:crear','tesoreria:editar','tesoreria:validar',
    'admin:leer',    'admin:crear',    'admin:editar',
  ],
  Administrador: [
    'finanzas:leer', 'finanzas:crear', 'finanzas:editar', 'finanzas:eliminar',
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

/** Resuelve permisos desde el nombre del perfil */
function resolvePermisos(nombrePerfil: string): string[] {
  return PERMISOS_POR_PERFIL[nombrePerfil] ?? ['finanzas:leer'];
}

/** Verifica si un perfil tiene rol gerencial (puede aprobar y aplicar descuentos) */
export function isGerencial(nombrePerfil: string): boolean {
  return ['Gerencia', 'Administrador'].includes(nombrePerfil);
}

// ─── Helper: serializa BigInt ─────────────────────────────────
const serialize = (data: any): any =>
  JSON.parse(JSON.stringify(data, (_k, v) =>
    typeof v === 'bigint' ? v.toString() : v
  ));

// ============================================================
// POST /api/v1/auth/login
// Body: { identificador: string (rut_usuario O correo), password: string }
// ============================================================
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

    // Buscar usuario por rut_usuario OR correo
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

    // Verificar existencia — respuesta genérica intencionalmente
    if (!usuario || !usuario.password_hash) {
      res.status(401).json({
        success: false,
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Credenciales incorrectas.',
      });
      return;
    }

    // Verificar que la cuenta esté activa
    if (!usuario.activo) {
      res.status(401).json({
        success: false,
        code: 'AUTH_ACCOUNT_INACTIVE',
        message: 'La cuenta está inactiva. Contacta al administrador.',
      });
      return;
    }

    // Verificar contraseña con bcrypt
    const passwordValida = await bcrypt.compare(password, usuario.password_hash);
    if (!passwordValida) {
      res.status(401).json({
        success: false,
        code: 'AUTH_INVALID_CREDENTIALS',
        message: 'Credenciales incorrectas.',
      });
      return;
    }

    // Resolver permisos desde el nombre del perfil
    const permisos = resolvePermisos(usuario.perfil?.nombre_perfil ?? '');

    // Firmar el JWT
    const payload: JwtPayload = {
      id_usuario: Number(usuario.id_usuario),
      username:   usuario.rut_usuario,   // usamos rut_usuario como identificador único
      id_perfil:  Number(usuario.id_perfil),
      permisos,
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn as `${number}${'s' | 'm' | 'h' | 'd'}`,
    });

    const expiracion = new Date(Date.now() + 8 * 60 * 60 * 1000); // 8h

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

// ============================================================
// POST /api/v1/auth/logout
// Stateless — simplemente confirma el cierre de sesión.
// El cliente debe descartar el JWT localmente.
// ============================================================
export async function logout(_req: Request, res: Response): Promise<void> {
  res.status(200).json({
    success: true,
    message: 'Sesión cerrada. Descarta el token localmente.',
  });
}

// ============================================================
// GET /api/v1/auth/me
// Headers: Authorization: Bearer <token>
// ============================================================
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

// ============================================================
// POST /api/v1/auth/users   (Gestión de usuarios internos)
// Body: { rut_usuario, nombre_completo, correo, password, id_perfil }
// ============================================================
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

// ============================================================
// GET /api/v1/auth/users
// Lista todos los usuarios del sistema
// ============================================================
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

// ============================================================
// Stubs 410 — Funcionalidades del schema anterior no migradas
// ============================================================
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
