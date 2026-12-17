import {
  Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Sse, UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiBody, ApiConflictResponse, ApiConsumes, ApiCreatedResponse,
  ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiProduces,
  ApiResponse, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { ArquivoRecebido, MAX_ANEXOS, MAX_BYTES_ANEXO } from './anexos-abertura';
import { AbrirSolicitacaoDto } from './dto/abrir-solicitacao.dto';
import { EnviarComplementoDto } from './dto/complemento-solicitante.dto';
import { SolicitacaoDetalheDto, SolicitacaoResumoDto } from './dto/solicitacao-resposta.dto';
import { respostaAnexo } from './resposta-anexo';
import { SolicitacoesService } from './solicitacoes.service';
import { obterEscopoSolicitante } from '../auth/escopo-solicitante';
import { eventosConversa } from './conversa-eventos';

@Controller('solicitacoes')
@UseGuards(AutenticacaoGuard)
@ApiTags('Solicitações')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Token Bearer ausente, inválido ou expirado.' })
@ApiForbiddenResponse({ description: 'A conta precisa de um vínculo ativo de Solicitante e acesso ao tipo.' })
export class SolicitacoesController {
  constructor(private readonly solicitacoes: SolicitacoesService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FilesInterceptor('anexos', MAX_ANEXOS, {
    limits: { fileSize: MAX_BYTES_ANEXO + 1, files: MAX_ANEXOS, fields: 4, fieldSize: 32768 },
  }))
  @ApiOperation({ summary: 'Abrir uma demanda jurídica' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: {
    type: 'object',
    required: ['tipoDemandaId', 'dadosFormulario', 'respostasChecklist'],
    properties: {
      tipoDemandaId: { type: 'string', description: 'ID retornado em GET /tipos-demanda' },
      dadosFormulario: { type: 'string', description: 'Objeto JSON com os campos do tipo.' },
      respostasChecklist: { type: 'string', example: '{"aprovacao_gestor":true,"contrato_anterior":false}' },
      dataLimite: { type: 'string', format: 'date', description: 'Obrigatória para revisão com fornecedor.' },
      anexos: { type: 'array', items: { type: 'string', format: 'binary' }, maxItems: MAX_ANEXOS },
    },
  } })
  @ApiCreatedResponse({ type: SolicitacaoDetalheDto })
  @ApiBadRequestResponse({ description: 'Formulário, checklist ou anexos obrigatórios inválidos.' })
  @ApiResponse({ status: 413, description: 'Arquivo acima do limite de 5 MiB.' })
  @ApiResponse({ status: 415, description: 'Formato de anexo incompatível.' })
  @ApiServiceUnavailableResponse({ description: 'Armazenamento de anexos indisponível.' })
  abrir(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: AbrirSolicitacaoDto,
    @UploadedFiles() arquivos: ArquivoRecebido[] = [],
  ) {
    return this.solicitacoes.abrir(usuario, dto, arquivos);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Listar os próprios pedidos' })
  @ApiOkResponse({ type: [SolicitacaoResumoDto] })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.solicitacoes.listar(usuario);
  }

  @Sse('conversas/eventos')
  acompanharConversas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    this.solicitacoes.validarSolicitante(usuario);
    return eventosConversa({ usuarioId: usuario.id, escopoId: obterEscopoSolicitante(usuario) });
  }

  @Get('conversas')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Listar conversas dos próprios pedidos' })
  listarConversas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.solicitacoes.listarConversas(usuario);
  }

  @Get('notificacoes')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Listar mudanças de status ainda não lidas nos próprios pedidos' })
  listarNotificacoes(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.solicitacoes.listarNotificacoes(usuario);
  }

  @Patch('notificacoes/:id')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Marcar uma notificação própria como lida' })
  lerNotificacao(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.solicitacoes.lerNotificacao(usuario, id);
  }

  @Sse(':id/conversa/eventos')
  async acompanharConversa(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    await this.solicitacoes.detalhar(usuario, id);
    return eventosConversa({ id, usuarioId: usuario.id, escopoId: obterEscopoSolicitante(usuario) });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Consultar um pedido próprio' })
  @ApiOkResponse({ type: SolicitacaoDetalheDto })
  @ApiNotFoundResponse({ description: 'Pedido não encontrado no escopo da conta.' })
  detalhar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.solicitacoes.detalhar(usuario, id);
  }

  @Patch(':id/cancelamento')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Cancelar um pedido próprio em aberto' })
  @ApiOkResponse({
    type: SolicitacaoDetalheDto,
    description: 'Pedido cancelado. Repetir a operação preserva a data original.',
  })
  @ApiBadRequestResponse({ description: 'Identificador do pedido inválido.' })
  @ApiForbiddenResponse({ description: 'A conta precisa de um vínculo ativo de Solicitante em um único escopo.' })
  @ApiNotFoundResponse({ description: 'Pedido não encontrado no escopo da conta.' })
  @ApiConflictResponse({ description: 'O pedido já foi concluído.' })
  cancelar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.solicitacoes.cancelar(usuario, id);
  }

  @Post(':id/complementos')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FilesInterceptor('anexos', MAX_ANEXOS, {
    limits: { fileSize: MAX_BYTES_ANEXO + 1, files: MAX_ANEXOS, fields: 2, fieldSize: 32768 },
  }))
  @ApiOperation({ summary: 'Enviar um complemento para um pedido próprio' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: {
    type: 'object',
    description: 'Envie texto, anexos ou ambos.',
    properties: {
      texto: { type: 'string', maxLength: 4000, example: 'O prazo de entrega é 30 dias.' },
      anexos: { type: 'array', items: { type: 'string', format: 'binary' }, maxItems: MAX_ANEXOS },
    },
  } })
  @ApiCreatedResponse({ type: SolicitacaoDetalheDto })
  @ApiBadRequestResponse({ description: 'Envie texto ou anexo em formato válido.' })
  @ApiNotFoundResponse({ description: 'Pedido não encontrado no escopo da conta.' })
  @ApiConflictResponse({ description: 'O pedido precisa estar aguardando o solicitante.' })
  @ApiResponse({ status: 413, description: 'Arquivo acima do limite de 5 MiB.' })
  @ApiResponse({ status: 415, description: 'Formato de anexo incompatível.' })
  @ApiServiceUnavailableResponse({ description: 'Armazenamento de anexos indisponível.' })
  complementar(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: EnviarComplementoDto,
    @UploadedFiles() arquivos: ArquivoRecebido[] = [],
  ) {
    return this.solicitacoes.complementar(usuario, id, dto.texto, arquivos);
  }

  @Get(':id/anexos/:anexoId')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Baixar um anexo de pedido próprio' })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'Anexo não encontrado no pedido da conta.' })
  @ApiServiceUnavailableResponse({ description: 'Armazenamento de anexos indisponível.' })
  async baixarAnexo(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id') id: string,
    @Param('anexoId') anexoId: string,
  ) {
    const anexo = await this.solicitacoes.baixarAnexo(usuario, id, anexoId);
    return respostaAnexo(anexo);
  }
}

