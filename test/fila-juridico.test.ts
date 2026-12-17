import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Knex } from 'knex';
import { AppModule } from '../src/app.module';
import { Papel, type UsuarioAutenticado } from '../src/modules/auth/auth.entity';
import { AuthService } from '../src/modules/auth/auth.service';
import { NivelPrioridade, type PosicaoFila, type Priorizacao } from '../src/modules/fila-juridico/fila-juridico.entity';
import { FilaJuridicoRepository } from '../src/modules/fila-juridico/fila-juridico.repository';
import { StatusSolicitacao } from '../src/modules/solicitacoes/solicitacoes.entity';

test('fila exige vínculo jurídico e registra as posições alteradas em uma única transação', async (t) => {
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  const solicitante = { papel: Papel.Solicitante, escopoId: '2', escopoNome: 'RH', escopoTipo: 'RH' };
  const atendente = { papel: Papel.AtendenteJuridico, escopoId: '3', escopoNome: 'Jurídico', escopoTipo: 'JURIDICO' };
  const usuario: UsuarioAutenticado = {
    id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com', atribuicoes: [solicitante],
  };
  t.mock.method(AuthService.prototype, 'autenticarToken', async () => usuario);

  const trx = {} as Knex.Transaction;
  const instante = new Date('2026-12-15T12:00:00Z');
  let status = StatusSolicitacao.EmAnalise;
  const posicoes: PosicaoFila[] = [
    { solicitacaoId: '5', prioridade: NivelPrioridade.P2, ordemNoNivel: 1, esforcoEstimadoHoras: 3 },
    { solicitacaoId: '6', prioridade: NivelPrioridade.P2, ordemNoNivel: 2, esforcoEstimadoHoras: 1 },
    { solicitacaoId: '7', prioridade: NivelPrioridade.P1, ordemNoNivel: 1, esforcoEstimadoHoras: 2 },
  ];
  const listar = t.mock.method(FilaJuridicoRepository.prototype, 'listar', async () => []);
  const reordenar = t.mock.method(
    FilaJuridicoRepository.prototype, 'reordenar', (operacao: (trx: Knex.Transaction) => unknown) => operacao(trx),
  );
  t.mock.method(FilaJuridicoRepository.prototype, 'buscarParaPriorizar', async () =>
    ({ prioridade: NivelPrioridade.P2, status }),
  );
  const listarPosicoes = t.mock.method(FilaJuridicoRepository.prototype, 'listarPosicoes', async () => posicoes);
  const registrar = t.mock.method(
    FilaJuridicoRepository.prototype, 'registrar',
    async (_trx: Knex.Transaction, atendenteId: string, decisao: Priorizacao) =>
      ({ ...decisao, atendenteId, registradaEm: instante }),
  );

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  const auth = { Authorization: 'Bearer sessao-teste' };
  const nova = {
    prioridade: NivelPrioridade.P1, ordemNoNivel: 1, esforcoEstimadoHoras: 1.25, justificativa: '  Prazo curto.  ',
  };
  const priorizar = (dados: object) =>
    fetch(`${url}/juridico/fila/5/priorizacoes`, {
      method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(dados),
    });

  assert.equal((await fetch(`${url}/juridico/fila`)).status, 401);
  assert.equal((await fetch(`${url}/juridico/fila`, { headers: auth })).status, 403);
  assert.equal((await priorizar(nova)).status, 403);
  usuario.atribuicoes = [solicitante, { ...atendente, escopoTipo: 'RH' }];
  assert.equal((await priorizar(nova)).status, 403);
  usuario.atribuicoes = [solicitante, atendente];
  assert.equal((await fetch(`${url}/juridico/fila?escopoId=9`, { headers: auth })).status, 200);
  assert.deepEqual(listar.mock.calls[0].arguments, ['9']);
  assert.equal((await fetch(`${url}/juridico/fila?escopoId=0`, { headers: auth })).status, 400);
  assert.equal((await priorizar({ ...nova, justificativa: '  ' })).status, 400);
  assert.equal((await priorizar({ ...nova, esforcoEstimadoHoras: 1e-8 })).status, 400);
  assert.equal((await priorizar({ ...nova, esforcoEstimadoHoras: 1.234 })).status, 400);
  assert.equal(reordenar.mock.callCount(), 0);

  assert.equal((await priorizar({ ...nova, ordemNoNivel: 3 })).status, 409);
  status = StatusSolicitacao.CanceladaPeloSolicitante;
  assert.equal((await priorizar(nova)).status, 409);
  assert.equal(registrar.mock.callCount(), 0);

  status = StatusSolicitacao.AguardandoSolicitante;
  const resposta = await priorizar(nova);
  assert.equal(resposta.status, 201);
  const decisao = { ...nova, solicitacaoId: '5', justificativa: nova.justificativa.trim() };
  assert.deepEqual(await resposta.json(), { ...decisao, atendenteId: '1', registradaEm: instante.toISOString() });
  assert.deepEqual(listarPosicoes.mock.calls.at(-1)?.arguments, [trx, [NivelPrioridade.P2, NivelPrioridade.P1]]);
  const justificativa = 'Posição ajustada pela priorização da solicitação #5. Motivo: Prazo curto.';
  assert.deepEqual(registrar.mock.calls[0].arguments, [trx, '1', decisao, [
    { ...posicoes[2], ordemNoNivel: 2, justificativa },
    { ...posicoes[1], ordemNoNivel: 1, justificativa },
  ]]);
  assert.equal(registrar.mock.callCount(), 1);

  const { justificativa: _justificativa, ...semJustificativa } = nova;
  assert.equal((await priorizar(semJustificativa)).status, 201);
  assert.equal(registrar.mock.calls.at(-1)?.arguments[2].justificativa, '');
});
