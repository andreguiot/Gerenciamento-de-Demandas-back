import { Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import knex, { type Knex } from 'knex';
import { createKnexConfig } from './knexfile';

export const KNEX = Symbol('KNEX');

@Module({
  providers: [{ provide: KNEX, useFactory: () => knex(createKnexConfig()) }],
  exports: [KNEX],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  async onApplicationShutdown(): Promise<void> {
    await this.database.destroy();
  }
}
