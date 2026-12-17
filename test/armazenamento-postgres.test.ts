import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Knex } from 'knex';
import { abrirArmazenamentoAnexos } from '../src/common/storage/armazenamento-anexos';

function criarBancoEmMemoria(): Knex {
  const registros = new Map<string, { chave: string; tipo_midia: string; conteudo: Buffer }>();

  return ((tabela: string) => {
    assert.equal(tabela, 'anexo_conteudo');
    return {
      insert(registro: { chave: string; tipo_midia: string; conteudo: Buffer }) {
        const inserir = async () => {
          if (registros.has(registro.chave)) {
            throw new Error('duplicate key value violates unique constraint');
          }
          registros.set(registro.chave, { ...registro });
        };
        return {
          then<TResult1 = void, TResult2 = never>(
            onfulfilled?: ((value: void) => TResult1 | PromiseLike<TResult1>) | null,
            onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
          ) {
            return inserir().then(onfulfilled, onrejected);
          },
          onConflict(coluna: string) {
            assert.equal(coluna, 'chave');
            return {
              async merge() {
                registros.set(registro.chave, { ...registro });
              },
            };
          },
        };
      },
      where(filtro: { chave: string }) {
        return {
          async first() {
            const registro = registros.get(filtro.chave);
            return registro ? { conteudo: registro.conteudo } : undefined;
          },
        };
      },
      whereIn(coluna: string, chaves: string[]) {
        assert.equal(coluna, 'chave');
        return {
          async del() {
            for (const chave of chaves) {
              registros.delete(chave);
            }
          },
        };
      },
    };
  }) as unknown as Knex;
}

test('grava, lê e remove anexos no PostgreSQL por chave via ANEXOS_STORAGE=postgres', async () => {
  const anterior = process.env.ANEXOS_STORAGE;
  try {
    process.env.ANEXOS_STORAGE = 'postgres';
    await assert.rejects(abrirArmazenamentoAnexos(), /Conexão PostgreSQL necessária/);

    const storage = await abrirArmazenamentoAnexos(criarBancoEmMemoria());
    const chave = 'solicitacoes/arquivo-123';
    const original = Buffer.from('%PDF-1.7');
    const substituto = Buffer.from('%PDF-2.0');

    await storage.enviar(chave, original, 'application/pdf');
    assert.deepEqual(await storage.baixar(chave), original);
    await assert.rejects(storage.enviar(chave, substituto, 'application/pdf'), /duplicate key/);
    assert.deepEqual(await storage.baixar(chave), original);
    await assert.rejects(storage.enviar('../fora', original, 'application/pdf'), /Chave de armazenamento PostgreSQL inválida/);

    await storage.enviar(chave, substituto, 'application/pdf', true);
    assert.deepEqual(await storage.baixar(chave), substituto);

    await storage.remover([chave]);
    await storage.remover([]);
    await assert.rejects(storage.baixar(chave), /Anexo não encontrado no armazenamento PostgreSQL/);
  } finally {
    if (anterior === undefined) {
      delete process.env.ANEXOS_STORAGE;
    } else {
      process.env.ANEXOS_STORAGE = anterior;
    }
  }
});
