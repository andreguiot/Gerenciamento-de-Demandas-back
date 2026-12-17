import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { CampoFormulario, FormularioTipoDemanda, TipoCampo } from '../formularios';
import type { PerguntaChecklist, TipoDemandaCatalogo } from '../tipos-demanda.entity';

class PerguntaChecklistDto implements PerguntaChecklist {
  @ApiProperty({ example: 'contrato_anterior' })
  codigo!: string;

  @ApiProperty({ example: 'Já existe contrato anterior com este fornecedor?' })
  texto!: string;

  @ApiProperty({ example: true })
  obrigatoria!: boolean;

  @ApiProperty({ example: false })
  exigeConfirmacao!: boolean;
}

class CampoFormularioDto implements CampoFormulario {
  @ApiProperty({ example: 'razao_social' })
  codigo!: string;

  @ApiProperty({ example: 'Razão social' })
  rotulo!: string;

  @ApiProperty({ enum: ['texto', 'cnpj', 'valor', 'data'] })
  tipo!: TipoCampo;

  @ApiPropertyOptional({ example: 200 })
  tamanhoMaximo?: number;
}

class FormularioTipoDemandaDto implements FormularioTipoDemanda {
  @ApiProperty({ type: [CampoFormularioDto] })
  campos!: CampoFormularioDto[];

  @ApiProperty()
  dataLimiteObrigatoria!: boolean;

  @ApiProperty()
  anexoObrigatorio!: boolean;
}

export class TipoDemandaRespostaDto implements TipoDemandaCatalogo {
  @ApiProperty({ example: 10, description: 'Prazo de atendimento em dias úteis' })
  prazoDiasUteis!: number;

  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'Revisão de contrato com fornecedor' })
  nome!: string;

  @ApiProperty({ type: [PerguntaChecklistDto] })
  checklist!: PerguntaChecklistDto[];

  @ApiProperty({ type: FormularioTipoDemandaDto, nullable: true })
  formulario!: FormularioTipoDemandaDto | null;
}
