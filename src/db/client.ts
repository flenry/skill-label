import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

let database: ReturnType<typeof drizzle> | undefined;

export async function checkDatabase(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  database ??= drizzle(postgres(url, { max: 4, connect_timeout: 3, idle_timeout: 30 }));
  await database.execute(sql`select 1`);
}
