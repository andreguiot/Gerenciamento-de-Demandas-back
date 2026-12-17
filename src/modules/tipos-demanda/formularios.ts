export const TIPO_REVISAO_FORNECEDOR = 'Revisão de contrato com fornecedor';
export const TIPO_CONTRATO_CLIENTE = 'Contrato com cliente';
export const TIPO_PARECER_TRABALHISTA = 'Parecer trabalhista / rescisão';
export const TIPO_ANALISE_REGULATORIA = 'Análise regulatória / LGPD';
export const TIPO_ATO_SOCIETARIO = 'Ato societário / procuração';

export type TipoCampo = 'texto' | 'cnpj' | 'valor' | 'data';

export interface CampoFormulario {
  codigo: string;
  rotulo: string;
  tipo: TipoCampo;
  tamanhoMaximo?: number;
}

export interface FormularioTipoDemanda {
  campos: CampoFormulario[];
  dataLimiteObrigatoria: boolean;
  anexoObrigatorio: boolean;
}

export const formulariosPorTipo = new Map<string, FormularioTipoDemanda>([
  [TIPO_REVISAO_FORNECEDOR, {
    campos: [
      { codigo: 'razao_social', rotulo: 'Razão social', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'cnpj', rotulo: 'CNPJ', tipo: 'cnpj' },
      { codigo: 'objeto_contrato', rotulo: 'Objeto do contrato', tipo: 'texto', tamanhoMaximo: 3000 },
      { codigo: 'valor', rotulo: 'Valor', tipo: 'valor' },
      { codigo: 'vigencia_inicio', rotulo: 'Início da vigência', tipo: 'data' },
      { codigo: 'vigencia_fim', rotulo: 'Fim da vigência', tipo: 'data' },
    ],
    dataLimiteObrigatoria: true,
    anexoObrigatorio: true,
  }],
  [TIPO_CONTRATO_CLIENTE, {
    campos: [
      { codigo: 'nome_cliente', rotulo: 'Nome do cliente', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'tipo_servico_contratado', rotulo: 'Tipo de serviço', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'condicoes_comerciais', rotulo: 'Condições comerciais', tipo: 'texto', tamanhoMaximo: 3000 },
      { codigo: 'assessor_responsavel', rotulo: 'Assessor responsável', tipo: 'texto', tamanhoMaximo: 200 },
    ],
    dataLimiteObrigatoria: false,
    anexoObrigatorio: false,
  }],
  [TIPO_PARECER_TRABALHISTA, {
    campos: [
      { codigo: 'colaborador', rotulo: 'Colaborador ou cargo', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'tipo_situacao', rotulo: 'Tipo de situação (rescisão, advertência, dúvida)', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'resumo_caso', rotulo: 'Resumo do caso', tipo: 'texto', tamanhoMaximo: 3000 },
      { codigo: 'data_prevista', rotulo: 'Data prevista da ação', tipo: 'data' },
    ],
    dataLimiteObrigatoria: false,
    anexoObrigatorio: false,
  }],
  [TIPO_ANALISE_REGULATORIA, {
    campos: [
      { codigo: 'processo_ou_norma', rotulo: 'Processo, sistema ou norma envolvida', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'descricao_risco', rotulo: 'Descrição do impacto ou dúvida regulatória', tipo: 'texto', tamanhoMaximo: 3000 },
      { codigo: 'responsavel_area', rotulo: 'Responsável pela área', tipo: 'texto', tamanhoMaximo: 200 },
    ],
    dataLimiteObrigatoria: false,
    anexoObrigatorio: false,
  }],
  [TIPO_ATO_SOCIETARIO, {
    campos: [
      { codigo: 'razao_social', rotulo: 'Razão social da empresa', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'cnpj', rotulo: 'CNPJ', tipo: 'cnpj' },
      { codigo: 'finalidade_ato', rotulo: 'Finalidade do ato ou poderes da procuração', tipo: 'texto', tamanhoMaximo: 3000 },
      { codigo: 'outorgado', rotulo: 'Outorgado ou representante', tipo: 'texto', tamanhoMaximo: 200 },
      { codigo: 'data_validade', rotulo: 'Validade desejada', tipo: 'data' },
    ],
    dataLimiteObrigatoria: false,
    anexoObrigatorio: false,
  }],
]);
