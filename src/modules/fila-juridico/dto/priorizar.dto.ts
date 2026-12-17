import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Max, Min, NotContains } from 'class-validator';
import { NivelPrioridade } from '../fila-juridico.entity';

export class PriorizarDto {
  @ApiProperty({ enum: NivelPrioridade, example: NivelPrioridade.P1 })
  @IsEnum(NivelPrioridade)
  prioridade!: NivelPrioridade;

  @ApiProperty({ minimum: 1, example: 1, description: 'Posição dentro do nível da fila geral.' })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  ordemNoNivel!: number;

  @ApiProperty({ minimum: 0.01, maximum: 99999999.99, multipleOf: 0.01, example: 2.5 })
  @IsNumber()
  @Min(0.01)
  @Max(99999999.99)
  esforcoEstimadoHoras!: number;

  @ApiPropertyOptional({ example: 'Prazo nesta semana e espaço na fila para concluir a revisão.', maxLength: 2000 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  @NotContains('\0')
  justificativa?: string;
}

export class PriorizacaoRegistradaDto extends PriorizarDto {
  @ApiProperty({ example: '5' })
  solicitacaoId!: string;

  @ApiProperty({ example: '3' })
  atendenteId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  registradaEm!: Date;
}
