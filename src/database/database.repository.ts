import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from './database.module';

@Injectable()
export class DatabaseRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  async ping(): Promise<void> {
    await this.database.raw('select 1').timeout(3000, { cancel: true });
  }
}
