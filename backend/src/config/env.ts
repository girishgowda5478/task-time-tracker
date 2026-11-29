import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
dotenv.config();

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  isProduction: boolean;
  jwtSecret: string;
  jwtExpiresIn: string;
  databaseUrl?: string;
  sqlitePath: string;
  clientOrigins: string[];
  geminiApiKey?: string;
  openaiApiKey?: string;
  seedDemoUser: boolean;
}

export function loadEnv(): EnvConfig {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';
  const jwtSecret =
    process.env.JWT_SECRET ??
    (isProduction ? '' : 'dev-local-jwt-secret-change-in-production-32chars');

  if (isProduction && jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be configured (at least 16 chars) in production.');
  }

  const rawOrigin = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
  const clientOrigins = rawOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const defaultSqlitePath = process.env.VERCEL ? '/tmp/taskflow.db' : './data/app.db';

  return {
    port: Number(process.env.PORT ?? 4000),
    nodeEnv,
    isProduction,
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
    databaseUrl: process.env.DATABASE_URL?.trim() || undefined,
    sqlitePath: process.env.SQLITE_PATH?.trim() || defaultSqlitePath,
    clientOrigins,
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
    openaiApiKey: process.env.OPENAI_API_KEY?.trim() || undefined,
    seedDemoUser: (process.env.SEED_DEMO_USER ?? 'true').toLowerCase() !== 'false',
  };
}
