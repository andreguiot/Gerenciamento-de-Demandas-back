import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength, NotContains } from 'class-validator';

export class PedirComplementoDto {
  @ApiProperty({ example: 'Confirme o prazo de entrega ou envie o documento revisado.', maxLength: 2000 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 2000)
  @NotContains('\0')
  pendencia!: string;
}

export class EnviarComplementoDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  @NotContains('\0')
  texto?: string;
}
