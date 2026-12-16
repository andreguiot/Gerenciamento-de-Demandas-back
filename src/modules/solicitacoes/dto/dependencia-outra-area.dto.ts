import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, NotContains } from 'class-validator';
import type { DependenciaOutraArea } from '../solicitacoes.entity';

export class RegistrarDependenciaDto {
  @ApiProperty({ example: 'Financeiro', maxLength: 200 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 200)
  @NotContains('\0')
  area!: string;

  @ApiProperty({ example: 'Validar as condições de pagamento.', maxLength: 2000 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 2000)
  @NotContains('\0')
  pendencia!: string;
}

export class ResolverDependenciaDto {
  @ApiProperty({ example: 'Condições de pagamento validadas pelo Financeiro.', maxLength: 2000 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 2000)
  @NotContains('\0')
  resposta!: string;
}

export class DependenciaOutraAreaDto implements DependenciaOutraArea {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'Financeiro' })
  area!: string;

  @ApiProperty({ example: 'Validar as condições de pagamento.' })
  pendencia!: string;

  @ApiProperty({ type: String, nullable: true })
  resposta!: string | null;

  @ApiProperty()
  registradaEm!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  resolvidaEm!: Date | null;
}
