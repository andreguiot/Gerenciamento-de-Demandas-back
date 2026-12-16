import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { abrirArmazenamentoAnexos } from '../src/common/storage/armazenamento-anexos';

test('grava, lê e remove anexos locais sem acesso ao Supabase', async (t) => {
  const pasta = await mkdtemp(join(tmpdir(), 'alocc-anexos-'));
  t.after(() => rm(pasta, { recursive: true, force: true }));
  process.env.ANEXOS_STORAGE = 'local';
  process.env.ANEXOS_LOCAL_DIR = pasta;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SECRET_KEY;

  const storage = await abrirArmazenamentoAnexos();
  const chave = 'solicitacoes/arquivo-123';
  const original = Buffer.from('%PDF-1.7');
  const substituto = Buffer.from('%PDF-2.0');

  await storage.enviar(chave, original, 'application/pdf');
  assert.deepEqual(await storage.baixar(chave), original);
  await assert.rejects(storage.enviar(chave, substituto, 'application/pdf'), { code: 'EEXIST' });
  assert.deepEqual(await storage.baixar(chave), original);
  await assert.rejects(storage.enviar('../fora', original, 'application/pdf'), /Chave de armazenamento local inválida/);
  await storage.enviar(chave, substituto, 'application/pdf', true);
  assert.deepEqual(await storage.baixar(chave), substituto);
  await storage.remover([chave]);
  await storage.remover([chave]);
  assert.deepEqual(await readdir(pasta), []);
});
