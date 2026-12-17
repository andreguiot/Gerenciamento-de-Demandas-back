import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import type { Knex } from 'knex';
import { AppModule } from '../src/app.module';
import { Papel, type UsuarioAutenticado } from '../src/modules/auth/auth.entity';
import { AuthService } from '../src/modules/auth/auth.service';
import { type SolicitacaoDetalhe, StatusSolicitacao } from '../src/modules/solicitacoes/solicitacoes.entity';
import { SolicitacoesRepository } from '../src/modules/solicitacoes/solicitacoes.repository';

test('cancelamento usa o vínculo de Solicitante e devolve o detalhe ou o erro previsto', async (t) => {
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');

  const solicitante = { papel: Papel.Solicitante, escopoId: '2', escopoNome: 'RH', escopoTipo: 'RH' };
  const atendente = { papel: Papel.AtendenteJuridico, escopoId: '3', escopoNome: 'Jurídico', escopoTipo: 'JURIDICO' };
  const usuario: UsuarioAutenticado = {
    id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com', atribuicoes: [atendente, solicitante],
  };
  const data = new Date('2026-12-15T12:00:00Z');
  const cancelada: SolicitacaoDetalhe = {
    id: '4', tipoDemandaId: '5', tipoDemandaNome: 'Contrato',
    status: StatusSolicitacao.CanceladaPeloSolicitante,
    criadaEm: data, atualizadaEm: data, canceladaEm: data, dataLimite: null, prazoAtendimento: '2026-12-28', pendencia: null,
    dadosFormulario: { nome_cliente: 'Cliente de teste' }, respostasChecklist: [],
    anexos: [{ id: '6', nomeArquivo: 'minuta.pdf', tipoMidia: 'application/pdf', tamanhoBytes: 8 }],
    complementos: [], mensagensJuridico: [], conversaAberta: false,
    atendimento: null,
  };

  t.mock.method(AuthService.prototype, 'autenticarToken', async () => usuario);
  const trx = {} as Knex.Transaction;
  t.mock.method(SolicitacoesRepository.prototype, 'emTransacao', (operacao: (trx: Knex.Transaction) => unknown) =>
    operacao(trx),
  );
  const atualizar = t.mock.method(SolicitacoesRepository.prototype, 'cancelar', async () => {});
  const detalhar = t.mock.method(
    SolicitacoesRepository.prototype, 'detalhar',
    async (...[, id]: Parameters<SolicitacoesRepository['detalhar']>) => {
      if (id === '4') return cancelada;
      if (id === '7') return { ...cancelada, id, status: StatusSolicitacao.Concluida, canceladaEm: null };
      return undefined;
    },
  );

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(() => app.close());
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();
  const cancelar = (id: string, autenticado = true) =>
    fetch(`${url}/solicitacoes/${id}/cancelamento`, {
      method: 'PATCH', headers: autenticado ? { Authorization: 'Bearer sessao-teste' } : {},
    });

  assert.equal((await cancelar('4', false)).status, 401);
  assert.equal((await cancelar('id-invalido')).status, 400);
  assert.equal(atualizar.mock.callCount(), 0);

  const primeira = await cancelar('4');
  assert.equal(primeira.status, 200);
  const pedido = await primeira.json();
  assert.equal(pedido.status, StatusSolicitacao.CanceladaPeloSolicitante);
  assert.equal(pedido.canceladaEm, data.toISOString());
  assert.deepEqual(pedido.anexos, cancelada.anexos);
  const dono = { usuarioId: usuario.id, escopoId: solicitante.escopoId };
  assert.deepEqual(atualizar.mock.calls[0].arguments, [trx, dono, '4', [
    StatusSolicitacao.Recebida, StatusSolicitacao.EmAnalise,
    StatusSolicitacao.AguardandoSolicitante, StatusSolicitacao.AguardandoOutraArea,
  ]]);
  assert.deepEqual(detalhar.mock.calls[0].arguments, [dono, '4', trx]);

  assert.equal((await cancelar('7')).status, 409);
  assert.equal((await cancelar('8')).status, 404);
  usuario.atribuicoes = [atendente];
  assert.equal((await cancelar('4')).status, 403);
  assert.equal(atualizar.mock.callCount(), 3);
});
