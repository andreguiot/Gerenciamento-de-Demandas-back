import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';
import { AppService } from '../src/app.service';
import { DatabaseRepository } from '../src/database/database.repository';

test('reporta que a API está pronta quando o banco responde', async (context) => {
  context.mock.method(DatabaseRepository.prototype, 'ping', async () => {});
  const database = Object.create(DatabaseRepository.prototype) as DatabaseRepository;

  assert.deepEqual(await new AppService(database).health(), { status: 'ok' });
});

test('reporta indisponibilidade sem expor detalhes da conexão', async (context) => {
  context.mock.method(DatabaseRepository.prototype, 'ping', async () => {
    throw new Error('Falha interna na conexão');
  });
  const database = Object.create(DatabaseRepository.prototype) as DatabaseRepository;

  await assert.rejects(new AppService(database).health(), {
    name: ServiceUnavailableException.name,
    message: 'PostgreSQL indisponível',
  });
});
