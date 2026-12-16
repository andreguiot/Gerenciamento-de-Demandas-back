import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class FiltroFilaDto {
  @ApiPropertyOptional({ example: '2', description: 'Filtra o escopo de origem e preserva a ordem da fila geral.' })
  @IsOptional()
  @IsString()
  escopoId?: string;
}
