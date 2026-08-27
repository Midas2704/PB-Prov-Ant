// src/config/env.ts
// Validación y tipado centralizado de variables de entorno
// Se importa al inicio de main.ts ANTES que cualquier otro módulo

import dotenv from 'dotenv';
dotenv.config();

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `[Config] Variable de entorno requerida no definida: ${key}\n` +
        `Copia .env.example a .env y completa los valores.`
    );
  }
  return value;
}

export const config = {
  port:    parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isDev:   (process.env.NODE_ENV ?? 'development') === 'development',
  databaseUrl: requireEnv('DATABASE_URL'),
  jwt: {
    secret:    requireEnv('JWT_SECRET'),
    expiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  },
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  rasp: {
    host:     process.env.RASP_DB_HOST     ?? 'localhost',
    port:     parseInt(process.env.RASP_DB_PORT ?? '5432', 10),
    user:     process.env.RASP_DB_USER     ?? 'postgres',
    password: process.env.RASP_DB_PASSWORD ?? '',
    database: process.env.RASP_DB_NAME     ?? 'puertas_blindadas',
    ssl:      process.env.RASP_DB_SSL === 'true',
  },
} as const;
