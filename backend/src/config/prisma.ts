// src/config/prisma.ts
// Singleton de PrismaClient — reutilizado en toda la app para evitar múltiples conexiones

import { PrismaClient } from '@prisma/client';

declare global {
  // Previene la creación de múltiples instancias en hot-reload de desarrollo
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const prisma: PrismaClient =
  global.__prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'info', 'warn', 'error']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}

export default prisma;
