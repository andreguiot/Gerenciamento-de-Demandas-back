import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { AtribuicaoPapel, Papel } from '../src/modules/auth/auth.entity';
import { AuthRepository } from '../src/modules/auth/auth.repository';
import { gerarHashSenha } from '../src/modules/auth/password';
import { TiposDemandaRepository } from '../src/modules/tipos-demanda/tipos-demanda.repository';

test('login e catálogo aplicam as permissões vigentes do solicitante', async (t) => {
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');

  const senha = 'credencial de teste';
  const usuario = { id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com' };
  const credencial = { ...usuario, senha_hash: await gerarHashSenha(senha) };
  const solicitante: AtribuicaoPapel = {
    papel: Papel.Solicitante,
    escopoId: '2',
    escopoNome: 'RH',
    escopoTipo: 'RH',
  };
  const atendente: AtribuicaoPapel = {
    papel: Papel.AtendenteJuridico,
    escopoId: '3',
    escopoNome: 'Jurídico',
    escopoTipo: 'JURIDICO',
  };
  let atribuicoes = [solicitante, atendente];
  let contaAtiva = true;

  t.mock.method(AuthRepository.prototype, 'buscarCredencial', async (email: string) =>
    contaAtiva && email === usuario.email ? credencial : undefined,
  );
  t.mock.method(AuthRepository.prototype, 'buscarUsuarioAtivo', async () =>
    contaAtiva ? usuario : undefined,
  );
  t.mock.method(AuthRepository.prototype, 'listarAtribuicoesAtivas', async () => atribuicoes);
  const tipo = { id: '4', nome: 'Revisão de contrato', checklist: [] };
  const catalogo = t.mock.method(
    TiposDemandaRepository.prototype,
    'listarAtivosPorEscopo',
    async () => [tipo],
  );

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(async () => app.close());
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();

  const resposta = await fetch(`${url}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: usuario.email, senha }),
  });
  assert.equal(resposta.status, 200);
  const sessao = await resposta.json();

  const consultarCatalogo = (token?: string) =>
    fetch(`${url}/tipos-demanda?escopoId=3`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  await t.test('exige JWT e deriva o escopo do vínculo de Solicitante', async () => {
    assert.equal((await consultarCatalogo()).status, 401);
    assert.equal((await consultarCatalogo('token-invalido')).status, 401);
    const respostaCatalogo = await consultarCatalogo(sessao.accessToken);
    assert.equal(respostaCatalogo.status, 200);
    assert.deepEqual(await respostaCatalogo.json(), [{ ...tipo, formulario: null }]);
    assert.equal(catalogo.mock.callCount(), 1);
    assert.deepEqual(catalogo.mock.calls[0].arguments, ['2']);
  });

  await t.test('consulta os vínculos novamente e nega acesso sem Solicitante', async () => {
    atribuicoes = [atendente];
    assert.equal((await consultarCatalogo(sessao.accessToken)).status, 403);

    contaAtiva = false;
    assert.equal((await consultarCatalogo(sessao.accessToken)).status, 401);
    assert.equal(catalogo.mock.callCount(), 1);
  });
});
