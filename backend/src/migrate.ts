import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pool, transaction } from './db.js';

const migrationDir = new URL('../migrations/', import.meta.url);

async function main() {
  const files = (await readdir(migrationDir)).filter((file) => file.endsWith('.sql')).sort();
  await transaction(async (client) => {
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const appliedRows = await client.query<{ version: string }>('SELECT version FROM schema_migrations');
    const applied = new Set<string>(appliedRows.rows.map((row: { version: string }) => row.version));
    for (const file of files) {
      if (applied.has(file)) continue;
      await client.query(await readFile(join(migrationDir.pathname, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations(version) VALUES ($1)', [file]);
      console.info(`Applied ${file}`);
    }
  });
  await pool.end();
}

void main().catch(async (error) => { console.error(error); await pool.end(); process.exit(1); });
