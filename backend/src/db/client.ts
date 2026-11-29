import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync as SqliteDatabaseSync, SQLInputValue } from 'node:sqlite';
import { Pool, type PoolClient } from 'pg';

export interface DbClient {
  readonly dialect: 'sqlite' | 'postgres';
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
  execRaw(sql: string): Promise<void>;
  transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Converts PostgreSQL-style numbered placeholders ($1, $2, ...) into SQLite positional '?'
 * placeholders and reorders parameters accordingly.
 */
function toSqliteQuery(sql: string, params: unknown[] = []): { sql: string; params: SQLInputValue[] } {
  const orderedParams: SQLInputValue[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_match, indexStr: string) => {
    const idx = Number(indexStr) - 1;
    const value = params[idx];
    orderedParams.push((value === undefined ? null : value) as SQLInputValue);
    return '?';
  });
  return { sql: converted, params: orderedParams };
}

class SqliteDbClient implements DbClient {
  readonly dialect = 'sqlite' as const;
  private readonly db: SqliteDatabaseSync;
  private inTransaction = false;

  constructor(db: SqliteDatabaseSync, sqlitePath: string) {
    this.db = db;
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (sqlitePath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const converted = toSqliteQuery(sql, params);
    const stmt = this.db.prepare(converted.sql);
    return stmt.all(...converted.params) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const converted = toSqliteQuery(sql, params);
    const stmt = this.db.prepare(converted.sql);
    const row = stmt.get(...converted.params) as T | undefined;
    return row ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const converted = toSqliteQuery(sql, params);
    const stmt = this.db.prepare(converted.sql);
    const result = stmt.run(...converted.params);
    return { rowCount: Number(result.changes ?? 0) };
  }

  async execRaw(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    if (this.inTransaction) {
      return fn(this);
    }
    this.inTransaction = true;
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const result = await fn(this);
      this.db.exec('COMMIT;');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK;');
      } catch {
        // Ignore rollback errors if transaction was already closed
      }
      throw error;
    } finally {
      this.inTransaction = false;
    }
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

class PostgresClientWrapper implements DbClient {
  readonly dialect = 'postgres' as const;
  private readonly runner: Pool | PoolClient;
  private readonly pool?: Pool;

  constructor(runner: Pool | PoolClient, pool?: Pool) {
    this.runner = runner;
    this.pool = pool;
  }

  async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.runner.query(sql, params);
    return result.rows as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const result = await this.runner.query(sql, params);
    return (result.rows[0] as T | undefined) ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
    const result = await this.runner.query(sql, params);
    return { rowCount: result.rowCount ?? 0 };
  }

  async execRaw(sql: string): Promise<void> {
    await this.runner.query(sql);
  }

  async transaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
    if (!this.pool) {
      return fn(this);
    }
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const txClient = new PostgresClientWrapper(client);
      const result = await fn(txClient);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

export async function createDbClient(options: {
  databaseUrl?: string;
  sqlitePath: string;
}): Promise<DbClient> {
  if (options.databaseUrl) {
    const useSsl =
      !options.databaseUrl.includes('localhost') && !options.databaseUrl.includes('127.0.0.1');
    const pool = new Pool({
      connectionString: options.databaseUrl,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    });
    return new PostgresClientWrapper(pool, pool);
  }

  if (options.sqlitePath !== ':memory:') {
    const dir = path.dirname(path.resolve(options.sqlitePath));
    fs.mkdirSync(dir, { recursive: true });
  }
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(options.sqlitePath);
  return new SqliteDbClient(db, options.sqlitePath);
}
