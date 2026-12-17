import { Body, Controller, Get, Header, Param, Patch, Post, Sse, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiCreatedResponse, ApiForbiddenResponse, ApiNotFoundResponse,
  ApiOkResponse, ApiOperation,
  ApiProduces, ApiServiceUnavailableResponse, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../../common/decorators/usuario-atual.decorator';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import type { UsuarioAutenticado } from '../auth/auth.entity';
import { AndamentoJuridicoService } from './andamento-juridico.service';
import { PedirComplementoDto } from './dto/complemento-solicitante.dto';
import { ConcluirSolicitacaoDto } from './dto/concluir-solicitacao.dto';
import { RegistrarDependenciaDto, ResolverDependenciaDto } from './dto/dependencia-outra-area.dto';
import { SolicitacaoDetalheJuridicoDto } from './dto/solicitacao-resposta.dto';
import { respostaAnexo } from './resposta-anexo';
import { SolicitacoesService } from './solicitacoes.service';
import { eventosConversa } from './conversa-eventos';

@Controller('juridico/solicitacoes')
@UseGuards(AutenticacaoGuard)
@ApiTags('Andamento jurídico')
@ApiBearerAuth()
@ApiBadRequestResponse({ description: 'Identificador ou dados da operação inválidos.' })
@ApiUnauthorizedResponse({ description: 'Token Bearer ausente, inválido ou expirado.' })
@ApiForbiddenResponse({ description: 'A conta precisa de um vínculo ativo de Atendente jurídico.' })
export class AndamentoJuridicoController {
  constructor(
    private readonly solicitacoes: SolicitacoesService,
    private readonly andamento: AndamentoJuridicoService,
  ) {}

  @Sse('conversas/eventos')
  acompanharConversas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    this.andamento.validarAtendente(usuario);
    return eventosConversa({});
  }

  @Get('conversas')
  @Header('Cache-Control', 'no-store')
  listarConversas(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.andamento.listarConversas(usuario);
  }

  @Get('notificacoes/mensagens')
  @Header('Cache-Control', 'no-store')
  listarMensagens(@UsuarioAtual() usuario: UsuarioAutenticado) {
    return this.andamento.listarMensagens(usuario);
  }

  @Patch('notificacoes/mensagens/:mensagemId')
  @Header('Cache-Control', 'no-store')
  lerMensagem(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('mensagemId') id: string) {
    return this.andamento.lerMensagem(usuario, id);
  }

  @Sse(':id/conversa/eventos')
  async acompanharConversa(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    await this.andamento.detalhar(usuario, id);
    return eventosConversa({ id });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Consultar o detalhe de uma demanda pelo Jurídico' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  detalhar(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.andamento.detalhar(usuario, id);
  }

  @Patch(':id/analise')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Iniciar a análise de uma demanda recebida' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'O status da solicitação impede o início da análise.' })
  iniciarAnalise(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.andamento.iniciarAnalise(usuario, id);
  }

  @Patch(':id/pedido-complemento')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Pedir um complemento ao solicitante' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'A solicitação precisa estar em análise.' })
  pedirComplemento(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: PedirComplementoDto,
  ) {
    return this.andamento.pedirComplemento(usuario, id, dto.pendencia);
  }

  @Post(':id/conversa/mensagens')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Enviar mensagem em uma conversa aberta' })
  @ApiCreatedResponse({ type: SolicitacaoDetalheJuridicoDto })
  enviarMensagem(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: PedirComplementoDto) {
    return this.andamento.enviarMensagem(usuario, id, dto.pendencia);
  }

  @Patch(':id/conversa/encerramento')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Encerrar a conversa do ticket' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  encerrarConversa(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string) {
    return this.andamento.encerrarConversa(usuario, id);
  }

  @Post(':id/dependencias')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Registrar uma pendência de outra área' })
  @ApiCreatedResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'A solicitação precisa estar em análise.' })
  registrarDependencia(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: RegistrarDependenciaDto,
  ) {
    return this.andamento.registrarDependencia(usuario, id, dto);
  }

  @Patch(':id/dependencias/:dependenciaId/resolucao')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Registrar a resposta da outra área e retomar a análise' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação ou dependência aberta não encontrada.' })
  @ApiConflictResponse({ description: 'A solicitação precisa estar aguardando outra área.' })
  resolverDependencia(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string,
    @Param('dependenciaId') dependenciaId: string, @Body() dto: ResolverDependenciaDto,
  ) {
    return this.andamento.resolverDependencia(usuario, id, dependenciaId, dto);
  }

  @Patch(':id/conclusao')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Registrar a resposta final e concluir a demanda' })
  @ApiOkResponse({ type: SolicitacaoDetalheJuridicoDto })
  @ApiNotFoundResponse({ description: 'Solicitação não encontrada.' })
  @ApiConflictResponse({ description: 'A solicitação precisa estar em análise.' })
  concluir(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Body() dto: ConcluirSolicitacaoDto) {
    return this.andamento.concluir(usuario, id, dto.respostaFinal);
  }

  @Get(':id/anexos/:anexoId')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Baixar um anexo da demanda pelo Jurídico' })
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse({ description: 'Anexo não encontrado na solicitação.' })
  @ApiServiceUnavailableResponse({ description: 'Armazenamento de anexos indisponível.' })
  async baixarAnexo(
    @UsuarioAtual() usuario: UsuarioAutenticado, @Param('id') id: string, @Param('anexoId') anexoId: string,
  ) {
    return respostaAnexo(await this.solicitacoes.baixarAnexoParaJuridico(usuario, id, anexoId));
  }
}

