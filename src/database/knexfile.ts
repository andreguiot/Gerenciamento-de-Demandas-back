import 'dotenv/config';
import { join } from 'node:path';
import type { Knex } from 'knex';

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
