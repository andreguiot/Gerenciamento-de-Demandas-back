export const TIPO_REVISAO_FORNECEDOR = 'Revisão de contrato com fornecedor';
export const TIPO_CONTRATO_CLIENTE = 'Contrato com cliente';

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
]);
