import { createApp } from '../backend/dist/app.js';
import { loadEnv } from '../backend/dist/config/env.js';
import { createDbClient } from '../backend/dist/db/client.js';
import { initializeSchema } from '../backend/dist/db/schema.js';
import { seedDemoUser } from '../backend/dist/db/seed.js';

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const env = loadEnv();
      const db = await createDbClient({
        databaseUrl: env.databaseUrl,
        sqlitePath: env.sqlitePath,
      });
      await initializeSchema(db);
      if (env.seedDemoUser) {
        await seedDemoUser(db);
      }
      return createApp(db, env);
    })();
  }
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  return app(req, res);
}
