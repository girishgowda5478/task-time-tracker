import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createDbClient } from './db/client.js';
import { initializeSchema } from './db/schema.js';
import { seedDemoUser } from './db/seed.js';

async function bootstrap() {
  const env = loadEnv();
  const db = await createDbClient({
    databaseUrl: env.databaseUrl,
    sqlitePath: env.sqlitePath,
  });

  await initializeSchema(db);
  if (env.seedDemoUser) {
    await seedDemoUser(db);
  }

  const app = createApp(db, env);

  const server = app.listen(env.port, () => {
    console.log(
      `[TaskFlow API] Running on http://localhost:${env.port} (${env.nodeEnv}, db=${db.dialect})`
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[TaskFlow API] Received ${signal}, shutting down...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('[TaskFlow API] Failed to start:', error);
  process.exit(1);
});
