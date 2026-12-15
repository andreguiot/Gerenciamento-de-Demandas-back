import { Transform } from 'class-transformer';
import { IsObject, IsString, Matches, ValidateIf } from 'class-validator';

function lerJson(valor: unknown): unknown {
  if (typeof valor !== 'string') {
    return valor;
  }
  try {
    return JSON.parse(valor) as unknown;
  } catch {
    return undefined;
  }
}

export class AbrirSolicitacaoDto {
  @IsString()
  @Matches(/^[1-9]\d{0,18}$/)
  tipoDemandaId!: string;

  @Transform(({ value }) => lerJson(value))
  @IsObject()
  dadosFormulario!: Record<string, unknown>;

  @Transform(({ value }) => lerJson(value))
  @IsObject()
  respostasChecklist!: Record<string, unknown>;

  @ValidateIf((_dto, valor) => valor !== undefined)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dataLimite?: string;
}
