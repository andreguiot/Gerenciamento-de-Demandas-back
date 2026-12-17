import { ApiProperty } from '@nestjs/swagger';
import {
  AnexoSolicitacao,
  AtendimentoJuridico,
  ComplementoSolicitante,
  MensagemJuridico,
  RespostaChecklist,
  SolicitacaoDetalhe,
  SolicitacaoDetalheJuridico,
  SolicitacaoResumo,
  StatusSolicitacao,
} from '../solicitacoes.entity';
import { DependenciaOutraAreaDto } from './dependencia-outra-area.dto';

class AnexoSolicitacaoDto implements AnexoSolicitacao {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'minuta.pdf' })
  nomeArquivo!: string;

  @ApiProperty({ example: 'application/pdf' })
  tipoMidia!: string;

  @ApiProperty({ example: 2048 })
  tamanhoBytes!: number;
}

class RespostaChecklistDto implements RespostaChecklist {
  @ApiProperty({ example: 'contrato_anterior' })
  codigo!: string;

  @ApiProperty({ example: 'Já existe contrato anterior com este fornecedor?' })
  texto!: string;

  @ApiProperty()
  obrigatoria!: boolean;

  @ApiProperty()
  exigeConfirmacao!: boolean;

  @ApiProperty({ example: false })
  resposta!: boolean;
}

class ComplementoSolicitanteDto implements ComplementoSolicitante {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: '2' })
  autorId!: string;

  @ApiProperty({ type: String, nullable: true })
  texto!: string | null;

  @ApiProperty()
  enviadoEm!: Date;

  @ApiProperty({ type: [AnexoSolicitacaoDto] })
  anexos!: AnexoSolicitacaoDto[];
}

export class SolicitacaoResumoDto implements SolicitacaoResumo {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: '1' })
  tipoDemandaId!: string;

  @ApiProperty({ example: 'Revisão de contrato com fornecedor' })
  tipoDemandaNome!: string;

  @ApiProperty({ enum: StatusSolicitacao, example: StatusSolicitacao.Recebida })
  status!: StatusSolicitacao;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  dataLimite!: string | null;

  @ApiProperty({ type: String, format: 'date' })
  prazoAtendimento!: string;

  @ApiProperty()
  criadaEm!: Date;
}

class AtendimentoJuridicoDto implements AtendimentoJuridico {
  @ApiProperty({ example: '3' })
  atendenteId!: string;

  @ApiProperty({ example: 'Contrato revisado. A minuta está aprovada para assinatura.' })
  respostaFinal!: string;

  @ApiProperty()
  concluidoEm!: Date;
}

class MensagemJuridicoDto implements MensagemJuridico {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  texto!: string;

  @ApiProperty()
  enviadoEm!: Date;
}

export class SolicitacaoDetalheDto extends SolicitacaoResumoDto implements SolicitacaoDetalhe {
  @ApiProperty()
  conversaAberta!: boolean;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  dadosFormulario!: Record<string, string>;

  @ApiProperty({ type: [RespostaChecklistDto] })
  respostasChecklist!: RespostaChecklistDto[];

  @ApiProperty({ type: String, nullable: true })
  pendencia!: string | null;

  @ApiProperty()
  atualizadaEm!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  canceladaEm!: Date | null;

  @ApiProperty({ type: [AnexoSolicitacaoDto] })
  anexos!: AnexoSolicitacaoDto[];

  @ApiProperty({ type: [ComplementoSolicitanteDto] })
  complementos!: ComplementoSolicitanteDto[];

  @ApiProperty({ type: [MensagemJuridicoDto] })
  mensagensJuridico!: MensagemJuridicoDto[];

  @ApiProperty({ type: AtendimentoJuridicoDto, nullable: true })
  atendimento!: AtendimentoJuridicoDto | null;
}

export class SolicitacaoDetalheJuridicoDto extends SolicitacaoDetalheDto implements SolicitacaoDetalheJuridico {
  @ApiProperty()
  solicitanteNome!: string;

  @ApiProperty({ example: '2' })
  escopoId!: string;

  @ApiProperty({ example: 'Financeiro' })
  escopoNome!: string;

  @ApiProperty({ type: [DependenciaOutraAreaDto] })
  dependencias!: DependenciaOutraAreaDto[];
}
