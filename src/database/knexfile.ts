import { join } from 'node:path';
import { config } from 'dotenv';
import type { Knex } from 'knex';

config({ path: join(__dirname, '..', '..', '.env'), quiet: true });

export function createKnexConfig(): Knex.Config {
  const connection = process.env.DATABASE_URL;
  if (!connection) {
    throw new Error('Configure a variável DATABASE_URL.');
  }

  return {
    client: 'pg',
    connection,
    acquireConnectionTimeout: 3000,
    migrations: {
      directory: join(__dirname, 'migrations'),
      extension: 'ts',
      loadExtensions: ['.ts'],
    },
    seeds: {
      directory: join(__dirname, 'seeds'),
      extension: 'ts',
      loadExtensions: ['.ts'],
    },
  };
}
