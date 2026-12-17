import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Knex } from 'knex';
import { AppModule } from '../src/app.module';
import { Papel, type UsuarioAutenticado } from '../src/modules/auth/auth.entity';
import { AuthService } from '../src/modules/auth/auth.service';
import { type NovoAnexoArmazenado, StatusSolicitacao } from '../src/modules/solicitacoes/solicitacoes.entity';
import { SolicitacoesRepository } from '../src/modules/solicitacoes/solicitacoes.repository';

test('complemento só aceita o autor do pedido em espera e registra texto ou anexo na mesma transação', async (t) => {
  const diretorio = await mkdtemp(join(tmpdir(), 'alocc-complemento-'));
  t.after(async () => {
    for (const nome of await readdir(diretorio)) {
      await unlink(join(diretorio, nome));
    }
    await rmdir(diretorio);
  });
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  process.env.ANEXOS_STORAGE = 'local';
  process.env.ANEXOS_LOCAL_DIR = diretorio;

  const usuario: UsuarioAutenticado = {
    id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com',
    atribuicoes: [{ papel: Papel.Solicitante, escopoId: '2', escopoNome: 'RH', escopoTipo: 'RH' }],
  };
  const trx = {} as Knex.Transaction;
  let status = StatusSolicitacao.Recebida;
  let conversaAberta = false;
  t.mock.method(AuthService.prototype, 'autenticarToken', async () => usuario);
  t.mock.method(
    SolicitacoesRepository.prototype, 'emTransacao', (operacao: (trx: Knex.Transaction) => unknown) => operacao(trx),
  );
  const bloquear = t.mock.method(
    SolicitacoesRepository.prototype, 'bloquearStatus',
    async (_trx: Knex.Transaction, _id: string, dono: { usuarioId: string; escopoId: string }) =>
      dono.usuarioId === '1' && dono.escopoId === '2' ? { status, conversaAberta } : undefined,
  );
  t.mock.method(SolicitacoesRepository.prototype, 'detalhar', async () => ({ id: '5', status }));
  const novaResposta = t.mock.method(
    SolicitacoesRepository.prototype, 'registrarComplemento',
    async (
      _trx: Knex.Transaction, _id: string, _autorId: string, _texto: string | null, _anexos: NovoAnexoArmazenado[],
    ) => {},
  );
  const atualizar = t.mock.method(
    SolicitacoesRepository.prototype, 'atualizarAndamento',
    async (_trx: Knex.Transaction, _id: string, novoStatus: StatusSolicitacao) => { status = novoStatus; },
  );

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(0, '127.0.0.1');
  const url = `${await app.getUrl()}/solicitacoes/5/complementos`;
  const complementar = (texto?: string, arquivo?: string, autenticado = true) => {
    const body = new FormData();
    if (texto !== undefined) {
      body.set('texto', texto);
    }
    if (arquivo !== undefined) {
      if (arquivo === '') {
        body.append('anexos', '');
      } else {
        body.append('anexos', new Blob([arquivo]), 'documento.pdf');
      }
    }
    return fetch(url, { method: 'POST', body, headers: autenticado ? { Authorization: 'Bearer sessao-teste' } : {} });
  };

  assert.equal((await complementar('Texto', undefined, false)).status, 401);
  assert.equal((await complementar('   ')).status, 400);
  assert.equal((await complementar('Texto')).status, 409);
  status = StatusSolicitacao.AguardandoSolicitante;
  conversaAberta = true;
  usuario.id = '2';
  assert.equal((await complementar(undefined, '%PDF-1.7')).status, 404);
  assert.deepEqual(await readdir(diretorio), []);
  usuario.id = '1';
  assert.equal((await complementar(undefined, 'inválido')).status, 415);
  assert.equal(novaResposta.mock.callCount(), 0);

  assert.equal((await complementar(undefined, '')).status, 400);
  assert.equal((await complementar('  Confirmação em texto.  ', '')).status, 201);
  assert.deepEqual(novaResposta.mock.calls[0].arguments, [trx, '5', '1', 'Confirmação em texto.', []]);
  assert.deepEqual(atualizar.mock.calls[0].arguments, [trx, '5', StatusSolicitacao.EmAnalise, null]);
  assert.deepEqual(bloquear.mock.calls.at(-1)?.arguments, [trx, '5', { usuarioId: '1', escopoId: '2' }]);
  assert.equal((await complementar('Envio repetido')).status, 201);
  conversaAberta = false;
  assert.equal((await complementar('Conversa encerrada')).status, 409);

  status = StatusSolicitacao.AguardandoSolicitante;
  conversaAberta = true;
  assert.equal((await complementar(undefined, '%PDF-1.7')).status, 201);
  const [transacao, id, autor, mensagem, anexos] = novaResposta.mock.calls[2].arguments;
  assert.deepEqual([transacao, id, autor, mensagem], [trx, '5', '1', null]);
  assert.equal(anexos[0].nomeArquivo, 'documento.pdf');
  assert.equal(anexos[0].tamanhoBytes, 8);
  assert.deepEqual(await readdir(diretorio), [encodeURIComponent(anexos[0].caminhoArmazenamento)]);
});
