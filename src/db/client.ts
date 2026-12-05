import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

let database: ReturnType<typeof drizzle> | undefined;

/** Shared connection pool for the running app. */
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  database ??= drizzle(postgres(url, { max: 8, connect_timeout: 3, idle_timeout: 30 }));
  return database;
}

export async function checkDatabase(): Promise<void> {
  await db().execute(sql`select 1`);
}
