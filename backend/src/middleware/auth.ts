import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { EnvConfig } from '../config/env.js';
import type { DbClient } from '../db/client.js';
import type { PublicUser, UserRecord } from '../types/models.js';
import { unauthorized } from '../utils/errors.js';

export const AUTH_COOKIE_NAME = 'taskflow_token';

export interface AuthPayload {
  sub: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export function signAuthToken(user: { id: string; email: string }, env: EnvConfig): string {
  return jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function setAuthCookie(res: Response, token: string, env: EnvConfig): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookie(res: Response, env: EnvConfig): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  });
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim() || null;
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

export function createAuthMiddleware(db: DbClient, env: EnvConfig) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractToken(req);
      if (!token) {
        throw unauthorized('Authentication required. Please sign in.');
      }

      let payload: AuthPayload;
      try {
        payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
      } catch {
        throw unauthorized('Session expired or invalid token. Please sign in again.');
      }

      if (!payload?.sub) {
        throw unauthorized('Invalid authentication token.');
      }

      const user = await db.queryOne<UserRecord>(
        'SELECT id, name, email, password_hash, created_at FROM users WHERE id = $1',
        [payload.sub]
      );

      if (!user) {
        throw unauthorized('User account no longer exists.');
      }

      req.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.created_at,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}
