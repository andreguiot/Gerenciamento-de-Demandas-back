import { ApiProperty } from '@nestjs/swagger';
import { AtribuicaoPapel, Papel, UsuarioAutenticado } from '../auth.entity';
import type { Sessao } from '../auth.service';

class AtribuicaoPapelDto implements AtribuicaoPapel {
  @ApiProperty({ enum: Papel, example: Papel.Solicitante })
  papel!: Papel;

  @ApiProperty({ example: '1' })
  escopoId!: string;

  @ApiProperty({ example: 'RH' })
  escopoNome!: string;

  @ApiProperty({ example: 'RH' })
  escopoTipo!: string;
}

class UsuarioAutenticadoDto implements UsuarioAutenticado {
  @ApiProperty({ example: '1' })
  id!: string;

  @ApiProperty({ example: 'Solicitante RH' })
  nome!: string;

  @ApiProperty({ format: 'email', example: 'rh@gmail.com' })
  email!: string;

  @ApiProperty({ type: [AtribuicaoPapelDto] })
  atribuicoes!: AtribuicaoPapelDto[];
}

export class SessaoRespostaDto implements Sessao {
  @ApiProperty({ description: 'JWT de acesso retornado após o login.' })
  accessToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType!: 'Bearer';

  @ApiProperty({ description: 'Duração em segundos.', example: 3600 })
  expiresIn!: number;

  @ApiProperty({ type: UsuarioAutenticadoDto })
  usuario!: UsuarioAutenticadoDto;
}
