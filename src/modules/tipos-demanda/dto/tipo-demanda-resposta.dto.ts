import { ApiProperty } from '@nestjs/swagger';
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

export class TipoDemandaRespostaDto implements TipoDemandaCatalogo {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'Revisão de contrato com fornecedor' })
  nome!: string;

  @ApiProperty({ type: [PerguntaChecklistDto] })
  checklist!: PerguntaChecklistDto[];
}
