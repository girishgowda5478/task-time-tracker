import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { EnvConfig } from '../config/env.js';
import type { DbClient } from '../db/client.js';
import { signAuthToken } from '../middleware/auth.js';
import type { PublicUser, UserRecord } from '../types/models.js';
import { conflict, unauthorized } from '../utils/errors.js';

function toPublicUser(record: UserRecord): PublicUser {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    createdAt: record.created_at,
  };
}

export class AuthService {
  constructor(
    private readonly db: DbClient,
    private readonly env: EnvConfig
  ) {}

  async signup(input: { name: string; email: string; password: string }): Promise<{
    user: PublicUser;
    token: string;
  }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.db.queryOne<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (existing) {
      throw conflict('An account with this email already exists');
    }

    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(input.password, 10);
    const createdAt = new Date().toISOString();

    await this.db.execute(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, input.name.trim(), normalizedEmail, passwordHash, createdAt]
    );

    const user: PublicUser = {
      id: userId,
      name: input.name.trim(),
      email: normalizedEmail,
      createdAt,
    };

    const token = signAuthToken({ id: user.id, email: user.email }, this.env);
    return { user, token };
  }

  async login(input: { email: string; password: string }): Promise<{
    user: PublicUser;
    token: string;
  }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const record = await this.db.queryOne<UserRecord>(
      'SELECT id, name, email, password_hash, created_at FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (!record) {
      throw unauthorized('Invalid email or password');
    }

    const valid = await bcrypt.compare(input.password, record.password_hash);
    if (!valid) {
      throw unauthorized('Invalid email or password');
    }

    const user = toPublicUser(record);
    const token = signAuthToken({ id: user.id, email: user.email }, this.env);
    return { user, token };
  }
}
