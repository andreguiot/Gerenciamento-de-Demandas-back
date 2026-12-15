import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { UnauthorizedException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AppModule } from '../src/app.module';
import { AtribuicaoPapel, Papel } from '../src/modules/auth/auth.entity';
import { AuthRepository } from '../src/modules/auth/auth.repository';
import { AuthService } from '../src/modules/auth/auth.service';
import { gerarHashSenha } from '../src/modules/auth/password';

test('login valida credenciais e emite uma sessão com os vínculos vigentes', async (t) => {
  process.env.DATABASE_URL = 'postgresql://localhost/alocc_test';
  process.env.JWT_SECRET = randomBytes(32).toString('hex');

  const senha = 'credencial de teste';
  const usuario = { id: '1', nome: 'Pessoa de teste', email: 'pessoa@example.com' };
  const credencial = { ...usuario, senha_hash: await gerarHashSenha(senha) };
  const atribuicoes: AtribuicaoPapel[] = [
    { papel: Papel.Solicitante, escopoId: '2', escopoNome: 'RH', escopoTipo: 'RH' },
    { papel: Papel.AtendenteJuridico, escopoId: '3', escopoNome: 'Jurídico', escopoTipo: 'JURIDICO' },
  ];
  let contaAtiva = true;

  t.mock.method(AuthRepository.prototype, 'buscarCredencial', async (email: string) =>
    contaAtiva && email === usuario.email ? credencial : undefined,
  );
  t.mock.method(AuthRepository.prototype, 'buscarUsuarioAtivo', async () =>
    contaAtiva ? usuario : undefined,
  );
  t.mock.method(AuthRepository.prototype, 'listarAtribuicoesAtivas', async () => atribuicoes);

  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  t.after(async () => app.close());
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }));
  await app.listen(0, '127.0.0.1');
  const url = await app.getUrl();

  const login = (email: string, senhaInformada: string, campos = {}) =>
    fetch(`${url}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha: senhaInformada, ...campos }),
    });

  const resposta = await login('  PESSOA@example.com  ', senha);
  assert.equal(resposta.status, 200);
  assert.equal(resposta.headers.get('cache-control'), 'no-store');
  const sessao = await resposta.json();
  assert.deepEqual(sessao.usuario, { ...usuario, atribuicoes });
  assert.equal(sessao.tokenType, 'Bearer');
  assert.equal(sessao.expiresIn, 3600);

  await t.test('rejeita credenciais incorretas e dados inválidos', async () => {
    const senhaIncorreta = await login(usuario.email, 'senha incorreta');
    const contaInexistente = await login('outra@example.com', senha);
    assert.equal(senhaIncorreta.status, 401);
    assert.equal(contaInexistente.status, 401);
    assert.deepEqual(await senhaIncorreta.json(), await contaInexistente.json());
    assert.equal((await login('invalido', senha)).status, 400);
    assert.equal((await login(usuario.email, senha, { escopoId: '3' })).status, 400);
  });

  await t.test('valida o JWT e rejeita sessão expirada ou de conta inativa', async () => {
    const auth = app.get(AuthService);
    const expirado = await app.get(JwtService).signAsync({ sub: usuario.id }, { expiresIn: -1 });
    assert.deepEqual(await auth.autenticarToken(sessao.accessToken), { ...usuario, atribuicoes });
    await assert.rejects(auth.autenticarToken(expirado), UnauthorizedException);
    contaAtiva = false;
    await assert.rejects(auth.autenticarToken(sessao.accessToken), UnauthorizedException);
    assert.equal((await login(usuario.email, senha)).status, 401);
  });
});
