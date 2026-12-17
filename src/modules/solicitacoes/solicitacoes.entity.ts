import type { PerguntaChecklist } from '../tipos-demanda/tipos-demanda.entity';

export enum StatusSolicitacao {
  Recebida = 'RECEBIDA',
  EmAnalise = 'EM_ANALISE',
  AguardandoSolicitante = 'AGUARDANDO_SOLICITANTE',
  AguardandoOutraArea = 'AGUARDANDO_OUTRA_AREA',
  Concluida = 'CONCLUIDA',
  CanceladaPeloSolicitante = 'CANCELADA_PELO_SOLICITANTE',
}

export const STATUS_SOLICITACAO_EM_ABERTO = [
  StatusSolicitacao.Recebida,
  StatusSolicitacao.EmAnalise,
  StatusSolicitacao.AguardandoSolicitante,
  StatusSolicitacao.AguardandoOutraArea,
];

export interface RespostaChecklist extends PerguntaChecklist {
  resposta: boolean;
}

export interface AnexoSolicitacao {
  id: string;
  nomeArquivo: string;
  tipoMidia: string;
  tamanhoBytes: number;
}

export interface ConteudoAnexo extends AnexoSolicitacao {
  conteudo: Buffer;
}

export type NovoAnexo = Pick<ConteudoAnexo, 'nomeArquivo' | 'tipoMidia' | 'conteudo'>;

export interface AnexoArmazenado extends AnexoSolicitacao {
  caminhoArmazenamento: string;
}

export type NovoAnexoArmazenado = Omit<AnexoArmazenado, 'id'>;

export interface SolicitacaoResumo {
  id: string;
  tipoDemandaId: string;
  tipoDemandaNome: string;
  status: StatusSolicitacao;
  dataLimite: string | null;
  prazoAtendimento: string;
  criadaEm: Date;
  atualizadaEm: Date;
}

export interface ComplementoSolicitante {
  id: string;
  autorId: string;
  texto: string | null;
  enviadoEm: Date;
  anexos: AnexoSolicitacao[];
}

export interface AtendimentoJuridico {
  atendenteId: string;
  respostaFinal: string;
  concluidoEm: Date;
}

export interface SolicitacaoDetalhe extends SolicitacaoResumo {
  conversaAberta: boolean;
  dadosFormulario: Record<string, string>;
  respostasChecklist: RespostaChecklist[];
  pendencia: string | null;
  canceladaEm: Date | null;
  anexos: AnexoSolicitacao[];
  complementos: ComplementoSolicitante[];
  mensagensJuridico: MensagemJuridico[];
  atendimento: AtendimentoJuridico | null;
}

export interface DependenciaOutraArea {
  id: string;
  area: string;
  pendencia: string;
  resposta: string | null;
  registradaEm: Date;
  resolvidaEm: Date | null;
}

export interface SolicitacaoDetalheJuridico extends SolicitacaoDetalhe {
  solicitanteNome: string;
  escopoId: string;
  escopoNome: string;
  dependencias: DependenciaOutraArea[];
}

export interface MensagemJuridico {
  id: string;
  texto: string;
  enviadoEm: Date;
}
