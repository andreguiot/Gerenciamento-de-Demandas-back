import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { MAX_BYTES_ANEXO, validarAnexos } from '../src/modules/solicitacoes/anexos-abertura';
import { validarChecklist, validarFormulario, validarId } from '../src/modules/solicitacoes/validar-abertura';
import {
  formulariosPorTipo, TIPO_ANALISE_REGULATORIA, TIPO_ATO_SOCIETARIO, TIPO_CONTRATO_CLIENTE,
  TIPO_PARECER_TRABALHISTA, TIPO_REVISAO_FORNECEDOR,
} from '../src/modules/tipos-demanda/formularios';

const fornecedor = {
  razao_social: 'Fornecedor de teste',
  cnpj: '12.ABC.345/01DE-99',
  objeto_contrato: 'Prestação de serviços',
  valor: '1250.50',
  vigencia_inicio: '2027-01-01',
  vigencia_fim: '2027-12-31',
};

test('formulário de fornecedor exige campos, datas coerentes e prazo', () => {
  const formulario = formulariosPorTipo.get(TIPO_REVISAO_FORNECEDOR)!;
  assert.equal(validarFormulario(formulario, fornecedor, '2026-12-31').cnpj, '12ABC34501DE99');
  assert.throws(() => validarFormulario(formulario, fornecedor), BadRequestException);
  assert.throws(() => validarFormulario(formulario, fornecedor, '2026-02-30'), BadRequestException);
  assert.throws(() => validarFormulario(formulario, {
    ...fornecedor, vigencia_fim: '2026-12-31',
  }, '2026-12-31'), BadRequestException);
  assert.throws(() => validarFormulario(formulario, {
    ...fornecedor, valor: '1250.123',
  }, '2026-12-31'), BadRequestException);
});

test('formulário de cliente permite envio sem prazo e rejeita campos de outro tipo', () => {
  const formulario = formulariosPorTipo.get(TIPO_CONTRATO_CLIENTE)!;
  const dados = {
    nome_cliente: 'Cliente de teste',
    tipo_servico_contratado: 'Consultoria',
    condicoes_comerciais: 'Valor aprovado',
    assessor_responsavel: 'Pessoa de teste',
  };
  assert.deepEqual(validarFormulario(formulario, dados), dados);
  assert.throws(() => validarFormulario(formulario, fornecedor), BadRequestException);
});

test('novos tipos por escopo validam campos específicos, datas e CNPJ', () => {
  const trabalhista = formulariosPorTipo.get(TIPO_PARECER_TRABALHISTA)!;
  assert.deepEqual(validarFormulario(trabalhista, {
    colaborador: 'Analista Pleno',
    tipo_situacao: 'Rescisão sem justa causa',
    resumo_caso: 'Revisão de verbas e aviso prévio.',
    data_prevista: '2026-12-28',
  }), {
    colaborador: 'Analista Pleno',
    tipo_situacao: 'Rescisão sem justa causa',
    resumo_caso: 'Revisão de verbas e aviso prévio.',
    data_prevista: '2026-12-28',
  });

  const regulatoria = formulariosPorTipo.get(TIPO_ANALISE_REGULATORIA)!;
  assert.deepEqual(validarFormulario(regulatoria, {
    processo_ou_norma: 'Fluxo de onboarding · LGPD',
    descricao_risco: 'Compartilhamento de dados cadastrais com parceiro.',
    responsavel_area: 'Coordenação de Compliance',
  }), {
    processo_ou_norma: 'Fluxo de onboarding · LGPD',
    descricao_risco: 'Compartilhamento de dados cadastrais com parceiro.',
    responsavel_area: 'Coordenação de Compliance',
  });

  const societario = formulariosPorTipo.get(TIPO_ATO_SOCIETARIO)!;
  assert.equal(validarFormulario(societario, {
    razao_social: 'Empresa do Grupo Ltda',
    cnpj: '12.ABC.345/01DE-99',
    finalidade_ato: 'Outorga de poderes bancários.',
    outorgado: 'Diretoria Financeira',
    data_validade: '2027-12-31',
  }).cnpj, '12ABC34501DE99');
});

test('checklist preserva texto e o valor falso quando a pergunta admite não', () => {
  const aprovacao = { codigo: 'aprova', texto: 'Gestor aprovou?', obrigatoria: true, exigeConfirmacao: true };
  const anterior = { codigo: 'anterior', texto: 'Já tem contrato?', obrigatoria: true, exigeConfirmacao: false };
  const opcional = { codigo: 'opcional', texto: 'Há observações?', obrigatoria: false, exigeConfirmacao: false };
  const perguntas = [aprovacao, anterior, opcional];

  assert.deepEqual(validarChecklist(perguntas, { aprova: true, anterior: false }), [
    { ...aprovacao, resposta: true },
    { ...anterior, resposta: false },
  ]);
  assert.throws(() => validarChecklist(perguntas, { aprova: false, anterior: false }), BadRequestException);
  assert.throws(() => validarChecklist(perguntas, { aprova: true }), BadRequestException);
  assert.throws(() => validarChecklist(perguntas, { aprova: true, anterior: 'false' }), BadRequestException);
  assert.throws(() => validarChecklist(perguntas, { aprova: true, anterior: false, extra: true }), BadRequestException);
});

test('anexos exigem o arquivo previsto e restringem assinatura e tamanho', () => {
  assert.throws(() => validarAnexos([], true), BadRequestException);
  assert.deepEqual(validarAnexos([], false), []);
  const pdf = Buffer.from('%PDF-1.7');
  assert.deepEqual(validarAnexos([{ originalname: 'minuta.pdf', buffer: pdf }], true), [
    { nomeArquivo: 'minuta.pdf', tipoMidia: 'application/pdf', conteudo: pdf },
  ]);
  assert.throws(() => validarAnexos([
    { originalname: 'minuta.pdf', buffer: Buffer.from('não é PDF') },
  ], true), UnsupportedMediaTypeException);
  assert.throws(() => validarAnexos([
    { originalname: 'minuta.pdf', buffer: Buffer.alloc(MAX_BYTES_ANEXO + 1) },
  ], true), PayloadTooLargeException);
});

test('identificadores precisam caber em um bigint positivo', () => {
  assert.equal(validarId('9223372036854775807'), '9223372036854775807');
  assert.throws(() => validarId('9223372036854775808'), BadRequestException);
  assert.throws(() => validarId('0'), BadRequestException);
});
