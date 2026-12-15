import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseRepository } from './database/database.repository';

@Injectable()
export class AppService {
  constructor(private readonly database: DatabaseRepository) {}

  async health(): Promise<{ status: 'ok' }> {
    try {
      await this.database.ping();
    } catch {
      throw new ServiceUnavailableException('PostgreSQL indisponível');
    }

    return { status: 'ok' };
  }
}
