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

interface SolicitacaoDemo {
  emailSolicitante: string;
  escopo: EscopoDemo;
  tipoNome: string;
  status: 'RECEBIDA' | 'EM_ANALISE' | 'AGUARDANDO_SOLICITANTE' | 'CONCLUIDA' | 'CANCELADA_PELO_SOLICITANTE';
  offsetPrazoDias: number;
  offsetDataLimite?: number;
  dadosFormulario: Record<string, string>;
  respostas: Record<string, boolean>;
  pendencia?: string;
  respostaFinal?: string;
  ajusteAntecipado?: string;
}

const solicitacoesDemo: SolicitacaoDemo[] = [
  {
    emailSolicitante: 'rh@gmail.com',
    escopo: 'RH',
    tipoNome: TIPO_PARECER_TRABALHISTA,
    status: 'RECEBIDA',
    offsetPrazoDias: -3,
    offsetDataLimite: -1,
    dadosFormulario: {
      colaborador: 'Analista de Operações Pleno',
      tipo_situacao: 'Rescisão sem justa causa',
      resumo_caso: 'Avaliação de aviso prévio indenizado e quitação de verbas em acordo de desligamento.',
      data_prevista: '2026-12-22',
    },
    respostas: { aprovacao_lideranca: true, historico_disciplinar: false },
  },
  {
    emailSolicitante: 'comercial@gmail.com',
    escopo: 'COMERCIAL',
    tipoNome: TIPO_CONTRATO_CLIENTE,
    status: 'EM_ANALISE',
    offsetPrazoDias: 0,
    offsetDataLimite: 0,
    dadosFormulario: {
      nome_cliente: 'Grupo Horizonte Participações S.A.',
      tipo_servico_contratado: 'Consultoria financeira recorrente',
      condicoes_comerciais: 'Mensalidade de R$ 18.000,00 com reajuste anual pelo IPCA e vigência de 24 meses.',
      assessor_responsavel: 'Mariana Costa',
    },
    respostas: { condicoes_aprovadas: true },
  },
  {
    emailSolicitante: 'compliance@gmail.com',
    escopo: 'COMPLIANCE',
    tipoNome: TIPO_ANALISE_REGULATORIA,
    status: 'AGUARDANDO_SOLICITANTE',
    offsetPrazoDias: 1,
    offsetDataLimite: 3,
    dadosFormulario: {
      processo_ou_norma: 'Integração de onboarding via bureau de crédito (LGPD)',
      descricao_risco: 'Validação de base legal, retenção de logs e cláusulas de operador no fluxo de KYC.',
      responsavel_area: 'Lucas Almeida',
    },
    respostas: { envolve_dados_pessoais: true, avaliacao_inicial_area: true },
    pendencia: 'Informe o prazo de retenção definido para os documentos de KYC antes de concluirmos o parecer.',
  },
  {
    emailSolicitante: 'financeiro@gmail.com',
    escopo: 'FINANCEIRO',
    tipoNome: TIPO_REVISAO_FORNECEDOR,
    status: 'RECEBIDA',
    offsetPrazoDias: 8,
    offsetDataLimite: 2,
    dadosFormulario: {
      razao_social: 'Nuvem Segura Tecnologia Ltda.',
      cnpj: '27.865.757/0001-02',
      objeto_contrato: 'Licenciamento de plataforma de conciliação bancária e suporte corporativo.',
      valor: '42500.00',
      vigencia_inicio: '2027-01-01',
      vigencia_fim: '2027-12-31',
    },
    respostas: { aprovacao_gestor: true, contrato_anterior: false },
    ajusteAntecipado: 'Fechamento orçamentário anual antecipado pela diretoria financeira.',
  },
  {
    emailSolicitante: 'operacoes@gmail.com',
    escopo: 'OPERACOES',
    tipoNome: TIPO_REVISAO_FORNECEDOR,
    status: 'EM_ANALISE',
    offsetPrazoDias: 2,
    offsetDataLimite: 5,
    dadosFormulario: {
      razao_social: 'Expresso Atlas Logística S.A.',
      cnpj: '45.997.416/0001-11',
      objeto_contrato: 'Prestação de serviços de transporte de documentos e malote entre unidades.',
      valor: '15800.00',
      vigencia_inicio: '2027-01-15',
      vigencia_fim: '2028-01-14',
    },
    respostas: { aprovacao_gestor: true, contrato_anterior: true },
  },
  {
    emailSolicitante: 'empresa@gmail.com',
    escopo: 'EMPRESA',
    tipoNome: TIPO_ATO_SOCIETARIO,
    status: 'RECEBIDA',
    offsetPrazoDias: 9,
    offsetDataLimite: 10,
    dadosFormulario: {
      razao_social: 'Alocc Holding Participações Ltda.',
      cnpj: '12.345.678/0001-95',
      finalidade_ato: 'Procuração para representação junto a instituições financeiras e assinatura de câmbio.',
      outorgado: 'Carlos Eduardo Mendes',
      data_validade: '2027-12-31',
    },
    respostas: { aprovacao_diretoria: true, procuracao_vigente: false },
  },
  {
    emailSolicitante: 'comercial@gmail.com',
    escopo: 'COMERCIAL',
    tipoNome: TIPO_CONTRATO_CLIENTE,
    status: 'RECEBIDA',
    offsetPrazoDias: 6,
    dadosFormulario: {
      nome_cliente: 'Vértice Empreendimentos Ltda.',
      tipo_servico_contratado: 'Assessoria em estruturação societária e patrimonial',
      condicoes_comerciais: 'Taxa de adesão de R$ 25.000,00 mais remuneração variável conforme entrega.',
      assessor_responsavel: 'Rafael Nogueira',
    },
    respostas: { condicoes_aprovadas: true },
  },
  {
    emailSolicitante: 'rh@gmail.com',
    escopo: 'RH',
    tipoNome: TIPO_REVISAO_FORNECEDOR,
    status: 'CONCLUIDA',
    offsetPrazoDias: -5,
    offsetDataLimite: -2,
    dadosFormulario: {
      razao_social: 'Vitalis Benefícios Corporativos Ltda.',
      cnpj: '33.000.167/0001-01',
      objeto_contrato: 'Aditivo de reajuste e inclusão de plano odontológico para colaboradores.',
      valor: '28900.00',
      vigencia_inicio: '2026-12-01',
      vigencia_fim: '2027-11-30',
    },
    respostas: { aprovacao_gestor: true, contrato_anterior: true },
    respostaFinal: 'Aditivo revisado com ajuste na cláusula de rescisão sem multa após 12 meses. Liberado para assinatura.',
  },
  {
    emailSolicitante: 'empresa@gmail.com',
    escopo: 'EMPRESA',
    tipoNome: TIPO_ATO_SOCIETARIO,
    status: 'CANCELADA_PELO_SOLICITANTE',
    offsetPrazoDias: 4,
    dadosFormulario: {
      razao_social: 'Alocc Holding Participações Ltda.',
      cnpj: '12.345.678/0001-95',
      finalidade_ato: 'Alteração cadastral de endereço da filial administrativa.',
      outorgado: 'Diretoria Executiva',
      data_validade: '2027-06-30',
    },
    respostas: { aprovacao_diretoria: true, procuracao_vigente: false },
  },
];

function montarRespostasChecklist(tipoNome: string, respostas: Record<string, boolean>) {
  const tipo = tipos.find((item) => item.nome === tipoNome);
  if (!tipo) {
    throw new Error(`Tipo de demanda ausente no seed: ${tipoNome}`);
  }
  return tipo.checklist.map((pergunta) => ({
    ...pergunta,
    resposta: respostas[pergunta.codigo] ?? false,
  }));
}

async function popularSolicitacoesDemo(trx: Knex.Transaction): Promise<void> {
  const atendenteId = await buscarId(trx, 'usuario', { email: 'juridico@gmail.com' });
  const prazoPorTipo = new Map(tipos.map((item) => [item.nome, item.prazoDiasUteis]));

  for (const item of solicitacoesDemo) {
    const solicitanteId = await buscarId(trx, 'usuario', { email: item.emailSolicitante });
    const escopoId = await buscarId(trx, 'escopo', escopos[item.escopo]);
    const tipoDemandaId = await buscarId(trx, 'tipo_demanda', { nome: item.tipoNome });
    const prazoDias = prazoPorTipo.get(item.tipoNome) ?? 10;

    // Escolhe a data de abertura para que o trigger de prazo gere cenários distribuídos na fila.
    const criadaEm = trx.raw(
      `(
        select (d::timestamp + time '10:00') at time zone 'America/Sao_Paulo'
        from generate_series(
          (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date - 35,
          (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date,
          interval '1 day'
        ) as g(d)
        order by abs(data_apos_dias_uteis(d::date, ?::integer) - ((CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date + ?::integer)), d desc
        limit 1
      )`,
      [prazoDias, item.offsetPrazoDias],
    );
    const dataLimite = item.offsetDataLimite !== undefined
      ? trx.raw("(CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date + ?::integer", [item.offsetDataLimite])
      : null;

    const atualizadaEm = item.status === 'EM_ANALISE'
      ? trx.raw("CURRENT_TIMESTAMP - interval '2 days'")
      : item.status === 'AGUARDANDO_SOLICITANTE'
        ? trx.raw("CURRENT_TIMESTAMP - interval '6 hours'")
        : criadaEm;

    const [{ id }] = await trx('solicitacao').insert({
      tipo_demanda_id: tipoDemandaId,
      solicitante_id: solicitanteId,
      escopo_id: escopoId,
      dados_formulario: JSON.stringify(item.dadosFormulario),
      respostas_checklist: JSON.stringify(montarRespostasChecklist(item.tipoNome, item.respostas)),
      status: item.status,
      data_limite: dataLimite,
      pendencia: item.pendencia ?? null,
      conversa_aberta: item.status === 'AGUARDANDO_SOLICITANTE',
      criada_em: criadaEm,
      atualizada_em: atualizadaEm,
      cancelada_em: item.status === 'CANCELADA_PELO_SOLICITANTE' ? trx.fn.now() : null,
    }).returning<{ id: string }[]>('id');

    if (item.status === 'AGUARDANDO_SOLICITANTE' && item.pendencia) {
      await trx('evento_solicitacao').insert({
        solicitacao_id: id,
        status: item.status,
        mensagem: item.pendencia,
        ocorrido_em: trx.fn.now(),
      });
    }

    if (item.status === 'CONCLUIDA' && item.respostaFinal) {
      await trx('atendimento_juridico').insert({
        solicitacao_id: id,
        atendente_id: atendenteId,
        resposta_final: item.respostaFinal,
      });
    }

    if (item.ajusteAntecipado) {
      await trx('ajuste_fila').insert({
        solicitacao_id: id,
        atendente_id: atendenteId,
        antecipado: true,
        motivo: item.ajusteAntecipado,
      });
    }
  }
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

    const existente = await trx('solicitacao').count<{ total: string }>('* as total').first();
    if (Number(existente?.total ?? 0) === 0) {
      await popularSolicitacoesDemo(trx);
    }
  });
}
