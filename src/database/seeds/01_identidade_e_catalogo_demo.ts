import type { Knex } from 'knex';
import { Papel } from '../../modules/auth/auth.entity';
import { gerarHashSenha } from '../../modules/auth/password';
import {
  TIPO_ANALISE_REGULATORIA,
  TIPO_ATO_SOCIETARIO,
  TIPO_CONTRATO_CLIENTE,
  TIPO_PARECER_TRABALHISTA,
  TIPO_REVISAO_FORNECEDOR,
} from '../../modules/tipos-demanda/formularios';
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
    nome: 'Solicitante Compliance',
    email: 'compliance@gmail.com',
    escopo: 'COMPLIANCE',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante Comercial',
    email: 'comercial@gmail.com',
    escopo: 'COMERCIAL',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante Operações',
    email: 'operacoes@gmail.com',
    escopo: 'OPERACOES',
    papeis: [Papel.Solicitante],
  },
  {
    nome: 'Solicitante Empresa',
    email: 'empresa@gmail.com',
    escopo: 'EMPRESA',
    papeis: [Papel.Solicitante],
  },
];

const tipos: {
  nome: string;
  prazoDiasUteis: number;
  escoposAutorizados: EscopoDemo[];
  checklist: PerguntaChecklist[];
}[] = [
  {
    nome: TIPO_REVISAO_FORNECEDOR,
    prazoDiasUteis: 10,
    escoposAutorizados: ['RH', 'FINANCEIRO', 'OPERACOES', 'EMPRESA', 'JURIDICO'],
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
    prazoDiasUteis: 7,
    escoposAutorizados: ['COMERCIAL', 'FINANCEIRO'],
    checklist: [
      {
        codigo: 'condicoes_aprovadas',
        texto: 'As condições comerciais foram aprovadas?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
    ],
  },
  {
    nome: TIPO_PARECER_TRABALHISTA,
    prazoDiasUteis: 5,
    escoposAutorizados: ['RH'],
    checklist: [
      {
        codigo: 'aprovacao_lideranca',
        texto: 'A liderança da área está ciente da solicitação?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
      {
        codigo: 'historico_disciplinar',
        texto: 'Há advertências ou histórico disciplinar registrado?',
        obrigatoria: true,
        exigeConfirmacao: false,
      },
    ],
  },
  {
    nome: TIPO_ANALISE_REGULATORIA,
    prazoDiasUteis: 7,
    escoposAutorizados: ['COMPLIANCE', 'OPERACOES'],
    checklist: [
      {
        codigo: 'envolve_dados_pessoais',
        texto: 'O processo envolve tratamento de dados pessoais (LGPD)?',
        obrigatoria: true,
        exigeConfirmacao: false,
      },
      {
        codigo: 'avaliacao_inicial_area',
        texto: 'A área já mapeou o fluxo operacional antes de acionar o Jurídico?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
    ],
  },
  {
    nome: TIPO_ATO_SOCIETARIO,
    prazoDiasUteis: 10,
    escoposAutorizados: ['EMPRESA', 'FINANCEIRO'],
    checklist: [
      {
        codigo: 'aprovacao_diretoria',
        texto: 'A diretoria ou sócio administrador aprovou a solicitação?',
        obrigatoria: true,
        exigeConfirmacao: true,
      },
      {
        codigo: 'procuracao_vigente',
        texto: 'Já existe procuração vigente para esta finalidade?',
        obrigatoria: true,
        exigeConfirmacao: false,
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
  if (!senha || senha.trim().length < 8 || senha.length > 256) {
    throw new Error('Configure DEMO_SEED_PASSWORD com 8 a 256 caracteres para criar as contas de demonstração.');
  }

  const usuarios = await Promise.all(contas.map(async ({ nome, email }) => ({
    nome,
    email,
    senha_hash: await gerarHashSenha(senha),
  })));

  await knex.transaction(async (trx) => {
    await trx('escopo').insert(Object.values(escopos)).onConflict(['tipo', 'nome']).ignore();
    await trx('usuario').insert(usuarios).onConflict('email').merge(['nome', 'senha_hash']);
    for (const conta of contas) {
      const usuario_id = await buscarId(trx, 'usuario', { email: conta.email });
      const escopo_id = await buscarId(trx, 'escopo', escopos[conta.escopo]);
      await trx('atribuicao_papel')
        .insert(conta.papeis.map((papel) => ({ usuario_id, escopo_id, papel })))
        .onConflict(['usuario_id', 'escopo_id', 'papel'])
        .ignore();
    }

    for (const { nome, prazoDiasUteis, escoposAutorizados, checklist } of tipos) {
      await trx('tipo_demanda')
        .insert({ nome, checklist: JSON.stringify(checklist), prazo_dias_uteis: prazoDiasUteis })
        .onConflict('nome')
        .merge({ checklist: JSON.stringify(checklist), prazo_dias_uteis: prazoDiasUteis });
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
