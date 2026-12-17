import { ApiProperty } from '@nestjs/swagger';
import { SolicitacaoResumoDto } from '../../solicitacoes/dto/solicitacao-resposta.dto';
import { type ItemFilaJuridico, NivelPrioridade, SituacaoPrazo } from '../fila-juridico.entity';

export class ItemFilaDto extends SolicitacaoResumoDto implements ItemFilaJuridico {
  @ApiProperty()
  posicaoFila!: number;

  @ApiProperty({ type: Object, nullable: true })
  ajusteFila!: ItemFilaJuridico['ajusteFila'];
  @ApiProperty()
  solicitanteNome!: string;

  @ApiProperty({ example: '2' })
  escopoId!: string;

  @ApiProperty({ example: 'Financeiro' })
  escopoNome!: string;

  @ApiProperty({ enum: SituacaoPrazo })
  situacaoPrazo!: SituacaoPrazo;

  @ApiProperty({ enum: NivelPrioridade, nullable: true, description: 'Nulo enquanto aguarda priorização.' })
  prioridade!: NivelPrioridade | null;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  ordemNoNivel!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 2.5 })
  esforcoEstimadoHoras!: number | null;

  @ApiProperty({ type: String, nullable: true })
  justificativa!: string | null;

  @ApiProperty({ type: String, nullable: true })
  atendenteId!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  priorizadaEm!: Date | null;
}
