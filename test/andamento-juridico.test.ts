import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Knex } from 'knex';
import { AppModule } from '../src/app.module';
import { Papel, type UsuarioAutenticado } from '../src/modules/auth/auth.entity';
import { AuthService } from '../src/modules/auth/auth.service';
import { AndamentoJuridicoRepository } from '../src/modules/solicitacoes/andamento-juridico.repository';
import { StatusSolicitacao } from '../src/modules/solicitacoes/solicitacoes.entity';
import { SolicitacoesRepository } from '../src/modules/solicitacoes/solicitacoes.repository';

test('o Jurídico controla as transições entre recebimento, análise e espera por outra área', async (t) => {
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
  const solicitante = { papel: Papel.Solicitante, escopoId: '2', escopoNome: 'RH', escopoTipo: 'RH' };
  const atendente = { papel: Papel.AtendenteJuridico, escopoId: '3', escopoNome: 'Jurídico', escopoTipo: 'JURIDICO' };
  const usuario: UsuarioAutenticado = {
    id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com', atribuicoes: [solicitante],
  };
  const trx = {} as Knex.Transaction;
  let status = StatusSolicitacao.Recebida;
  let pendencia: string | null = null;
  let atendimento: { atendenteId: string; respostaFinal: string; concluidoEm: Date } | null = null;

  t.mock.method(AuthService.prototype, 'autenticarToken', async () => usuario);
  const transacao = t.mock.method(
    SolicitacoesRepository.prototype, 'emTransacao', (operacao: (trx: Knex.Transaction) => unknown) => operacao(trx),
  );
  t.mock.method(SolicitacoesRepository.prototype, 'bloquearStatus', async () => ({ status }));
  t.mock.method(SolicitacoesRepository.prototype, 'detalharParaJuridico', async () =>
    ({ id: '5', escopoId: '2', status, pendencia, anexos: [], atendimento }),
  );
  const atualizar = t.mock.method(
    SolicitacoesRepository.prototype, 'atualizarAndamento',
    async (_trx: Knex.Transaction, _id: string, novoStatus: StatusSolicitacao, novaPendencia: string | null) => {
      status = novoStatus;
      pendencia = novaPendencia;
    },
  );
  t.mock.method(AndamentoJuridicoRepository.prototype, 'listarDependencias', async () => []);
  const registrar = t.mock.method(AndamentoJuridicoRepository.prototype, 'registrarDependencia', async () => {});
  const resolver = t.mock.method(AndamentoJuridicoRepository.prototype, 'resolverDependencia',
    async (_trx: Knex.Transaction, _solicitacaoId: string, id: string) => id === '6',
  );
  const registrarConclusao = t.mock.method(
    AndamentoJuridicoRepository.prototype, 'registrarConclusao',
    async (_trx: Knex.Transaction, _id: string, atendenteId: string, respostaFinal: string) => {
      atendimento = { atendenteId, respostaFinal, concluidoEm: new Date('2026-12-16T12:00:00Z') };
    },
  );

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  await app.listen(0, '127.0.0.1');
  const url = `${await app.getUrl()}/juridico/solicitacoes/5`;
  const chamar = (rota: string, method = 'GET', dados?: object) => fetch(url + rota, {
    method, headers: { Authorization: 'Bearer sessao-teste', 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  const abrirPendencia = (area: string) =>
    chamar('/dependencias', 'POST', { area, pendencia: ' Validar pagamento. ' });
  const resolverPendencia = (id: string) =>
    chamar(`/dependencias/${id}/resolucao`, 'PATCH', { resposta: ' Validado. ' });
  const concluir = (respostaFinal: string) => chamar('/conclusao', 'PATCH', { respostaFinal });

  assert.equal((await fetch(url)).status, 401);
  assert.equal((await chamar('')).status, 403);
  assert.equal((await chamar('/analise', 'PATCH')).status, 403);
  assert.equal((await concluir('Aprovado.')).status, 403);
  assert.equal(transacao.mock.callCount(), 0);

  usuario.atribuicoes = [solicitante, atendente];
  const detalhe = await chamar('');
  assert.equal(detalhe.status, 200);
  assert.equal((await detalhe.json()).escopoId, '2');
  assert.equal((await abrirPendencia('Financeiro')).status, 409);
  assert.equal((await chamar('/analise', 'PATCH')).status, 200);
  assert.equal((await chamar('/analise', 'PATCH')).status, 200);
  assert.equal(atualizar.mock.callCount(), 1);
  assert.equal((await abrirPendencia('  ')).status, 400);
  assert.equal((await abrirPendencia(' Financeiro ')).status, 201);
  assert.deepEqual(registrar.mock.calls[0].arguments, [trx, '5', 'Financeiro', 'Validar pagamento.']);
  assert.equal(status, StatusSolicitacao.AguardandoOutraArea);
  assert.equal(pendencia, 'Validar pagamento.');
  assert.equal((await abrirPendencia('RH')).status, 409);
  assert.equal((await concluir('Aprovado.')).status, 409);
  assert.equal((await resolverPendencia('7')).status, 404);
  assert.equal(atualizar.mock.callCount(), 2);
  assert.equal((await resolverPendencia('6')).status, 200);
  assert.deepEqual(resolver.mock.calls[1].arguments, [trx, '5', '6', 'Validado.']);
  assert.equal(status, StatusSolicitacao.EmAnalise);
  assert.equal(pendencia, null);

  status = StatusSolicitacao.CanceladaPeloSolicitante;
  assert.equal((await chamar('/analise', 'PATCH')).status, 409);
  assert.equal((await resolverPendencia('6')).status, 409);
  assert.equal(atualizar.mock.callCount(), 3);
  assert.equal((await concluir('Aprovado.')).status, 409);
  assert.equal(registrarConclusao.mock.callCount(), 0);

  status = StatusSolicitacao.EmAnalise;
  assert.equal((await concluir('  ')).status, 400);
  const concluida = await concluir(' Aprovado. ');
  assert.equal(concluida.status, 200);
  assert.deepEqual(registrarConclusao.mock.calls[0].arguments, [trx, '5', '1', 'Aprovado.']);
  assert.deepEqual(atualizar.mock.calls[3].arguments, [trx, '5', StatusSolicitacao.Concluida, null]);
  const resultado = await concluida.json();
  assert.equal(resultado.status, StatusSolicitacao.Concluida);
  assert.equal(resultado.atendimento.respostaFinal, 'Aprovado.');
  assert.equal((await concluir('Atualização indevida.')).status, 409);
  assert.equal(registrarConclusao.mock.callCount(), 1);
});
