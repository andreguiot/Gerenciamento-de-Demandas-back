import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, NotContains } from 'class-validator';

export class ConcluirSolicitacaoDto {
  @ApiProperty({ example: 'Contrato revisado. A minuta está aprovada para assinatura.', maxLength: 4000 })
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 4000)
  @NotContains('\0')
  respostaFinal!: string;
}
