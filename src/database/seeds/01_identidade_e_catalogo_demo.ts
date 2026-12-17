import type { Knex } from 'knex';
import { Papel } from '../../modules/auth/auth.entity';
import { gerarHashSenha } from '../../modules/auth/password';
import { TIPO_CONTRATO_CLIENTE, TIPO_REVISAO_FORNECEDOR } from '../../modules/tipos-demanda/formularios';
import type { PerguntaChecklist } from '../../modules/tipos-demanda/tipos-demanda.entity';

const escopos = {
  RH: { tipo: 'RH', nome: 'RH' },
  FINANCEIRO: { tipo: 'FINANCEIRO', nome: 'Financeiro' },
  JURIDICO: { tipo: 'JURIDICO', nome: 'Jurídico' },
  COMPLIANCE: { tipo: 'COMPLIANCE', nome: 'Compliance' },
  COMERCIAL: { tipo: 'COMERCIAL', nome: 'Comercial' },
  OPERACOES: { tipo: 'OPERACOES', nome: 'Operações' },
  EMPRESA: { tipo: 'EMPRESA', nome: 'Empresa de teste' },
} as const;

type EscopoDemo = keyof typeof escopos;

const contas: {
  nome: string;
  email: string;
  escopo: EscopoDemo;
  papeis: Papel[];
}[] = [
  {
    nome: 'Solicitante RH',
    email: 'rh@gmail.com',
    escopo: 'RH',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante Financeiro',
    email: 'financeiro@gmail.com',
    escopo: 'FINANCEIRO',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Atendente Jurídico',
    email: 'juridico@gmail.com',
    escopo: 'JURIDICO',
    papeis: [Papel.AtendenteJuridico],
  },
  {
    nome: 'Jurídico com dois papéis',
    email: 'juridico.duplo@example.com',
    escopo: 'JURIDICO',
    papeis: [Papel.Solicitante, Papel.AtendenteJuridico],
  },
  {
    nome: 'Solicitante de teste · Compliance',
    email: 'compliance.teste@example.com',
    escopo: 'COMPLIANCE',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante de teste · Comercial',
    email: 'comercial.teste@example.com',
    escopo: 'COMERCIAL',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante de teste · Operações',
    email: 'operacoes.teste@example.com',
    escopo: 'OPERACOES',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante de teste · Empresa de teste',
    email: 'empresa.teste@example.com',
    escopo: 'EMPRESA',
    papeis: [Papel.Solicitante],
  },
];

const tipos: {
  nome: string;
  escoposAutorizados: EscopoDemo[];
  checklist: PerguntaChecklist[];
}[] = [
  {
    nome: TIPO_REVISAO_FORNECEDOR,
    escoposAutorizados: ['RH', 'FINANCEIRO', 'JURIDICO'],
    checklist: [
      {
        codigo: 'aprovacao_gestor',
        texto: 'O gestor da área aprovou a contratação?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
      {
        codigo: 'contrato_anterior',
        texto: 'Já existe contrato anterior com este fornecedor?',
        obrigatoria: true,
        exigeConfirmacao: false,
      },
    ],
  },
  {
    nome: TIPO_CONTRATO_CLIENTE,
    escoposAutorizados: ['FINANCEIRO'],
    checklist: [
      {
        codigo: 'condicoes_aprovadas',
        texto: 'As condições comerciais foram aprovadas?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
    ],
  },
];

async function buscarId(
  trx: Knex.Transaction,
  tabela: 'escopo' | 'usuario' | 'tipo_demanda',
  filtro: Record<string, string>,
): Promise<string> {
  const registro = await trx(tabela).where(filtro).first<{ id: string }>('id');
  if (!registro) {
    throw new Error(`Registro de demonstração ausente na tabela ${tabela}.`);
  }

  return registro.id;
}

export async function seed(knex: Knex): Promise<void> {
  const senha = process.env.DEMO_SEED_PASSWORD;
  if (!senha || senha.trim().length < 12 || senha.length > 256) {
    throw new Error('Configure DEMO_SEED_PASSWORD com 12 a 256 caracteres para criar as contas locais.');
  }

  const usuarios = await Promise.all(contas.map(async ({ nome, email }) => ({
    nome,
    email,
    senha_hash: await gerarHashSenha(senha),
  })));

  await knex.transaction(async (trx) => {
    await trx('escopo').insert(Object.values(escopos)).onConflict(['tipo', 'nome']).ignore();
    await trx('usuario').insert(usuarios).onConflict('email').ignore();
    for (const conta of contas) {
      const usuario_id = await buscarId(trx, 'usuario', { email: conta.email });
      const escopo_id = await buscarId(trx, 'escopo', escopos[conta.escopo]);
      await trx('atribuicao_papel')
        .insert(conta.papeis.map((papel) => ({ usuario_id, escopo_id, papel })))
        .onConflict(['usuario_id', 'escopo_id', 'papel'])
        .ignore();
    }

    for (const { nome, escoposAutorizados, checklist } of tipos) {
      await trx('tipo_demanda')
        .insert({ nome, checklist: JSON.stringify(checklist), prazo_dias_uteis: nome === TIPO_CONTRATO_CLIENTE ? 7 : 10 })
        .onConflict('nome')
        .ignore();
      const tipo_demanda_id = await buscarId(trx, 'tipo_demanda', { nome });
      for (const escopo of escoposAutorizados) {
        const escopo_id = await buscarId(trx, 'escopo', escopos[escopo]);
        await trx('tipo_demanda_escopo')
          .insert({ tipo_demanda_id, escopo_id })
          .onConflict(['tipo_demanda_id', 'escopo_id'])
          .ignore();
      }
    }
  });
}
