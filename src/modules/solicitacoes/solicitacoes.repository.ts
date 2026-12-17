import { Inject, Injectable } from '@nestjs/common';
import type { Knex } from 'knex';
import { KNEX } from '../../database/database.module';
import {
  type AnexoSolicitacao,
  type AnexoArmazenado,
  type AtendimentoJuridico,
  type ComplementoSolicitante,
  type MensagemJuridico,
  type NovoAnexoArmazenado,
  type RespostaChecklist,
  type SolicitacaoDetalhe,
  type SolicitacaoDetalheJuridico,
  type SolicitacaoResumo,
  StatusSolicitacao,
} from './solicitacoes.entity';

interface DonoSolicitacao {
  usuarioId: string;
  escopoId: string;
}

interface NovaSolicitacao extends DonoSolicitacao {
  tipoDemandaId: string;
  dadosFormulario: Record<string, string>;
  respostasChecklist: RespostaChecklist[];
  dataLimite?: string;
  anexos: NovoAnexoArmazenado[];
}

type DetalheSemConteudo = Omit<SolicitacaoDetalhe, 'anexos' | 'complementos' | 'atendimento' | 'mensagensJuridico'>;

const COLUNAS_DETALHE = {
  conversaAberta: 's.conversa_aberta',
  dadosFormulario: 's.dados_formulario',
  respostasChecklist: 's.respostas_checklist',
  pendencia: 's.pendencia',
  canceladaEm: 's.cancelada_em',
};

@Injectable()
export class SolicitacoesRepository {
  constructor(@Inject(KNEX) private readonly database: Knex) {}

  get conexao(): Knex {
    return this.database;
  }

  emTransacao<T>(operacao: (trx: Knex.Transaction) => Promise<T>, config?: Knex.TransactionConfig): Promise<T> {
    return this.database.transaction(operacao, config);
  }

  async registrar(trx: Knex.Transaction, nova: NovaSolicitacao): Promise<string> {
    const [{ id }] = await trx('solicitacao').insert({
      tipo_demanda_id: nova.tipoDemandaId,
      solicitante_id: nova.usuarioId,
      escopo_id: nova.escopoId,
      dados_formulario: nova.dadosFormulario,
      respostas_checklist: JSON.stringify(nova.respostasChecklist),
      data_limite: nova.dataLimite ?? null,
    }).returning<{ id: string }[]>('id');

    await this.registrarAnexos(trx, { solicitacao_id: id }, nova.usuarioId, nova.anexos);
    return id;
  }

  async registrarComplemento(
    trx: Knex.Transaction, solicitacaoId: string, autorId: string, texto: string | null, anexos: NovoAnexoArmazenado[],
  ) {
    const [{ id }] = await trx('resposta_solicitante').insert({
      solicitacao_id: solicitacaoId, autor_id: autorId, texto, enviado_em: trx.raw('statement_timestamp()'),
    }).returning<{ id: string }[]>('id');
    await this.registrarAnexos(trx, { resposta_solicitante_id: id }, autorId, anexos);
  }

  private async registrarAnexos(
    trx: Knex.Transaction,
    vinculo: { solicitacao_id: string } | { resposta_solicitante_id: string },
    autorId: string,
    anexos: NovoAnexoArmazenado[],
  ) {
    if (anexos.length > 0) {
      await trx('anexo').insert(anexos.map((anexo) => ({
        ...vinculo,
        enviado_por_usuario_id: autorId,
        nome_arquivo: anexo.nomeArquivo,
        tipo_midia: anexo.tipoMidia,
        caminho_armazenamento: anexo.caminhoArmazenamento,
        tamanho_bytes: anexo.tamanhoBytes,
      })));
    }
  }

  listar(dono: DonoSolicitacao): Promise<SolicitacaoResumo[]> {
    return this.consultaSolicitacoes(this.database).where(this.filtroDono(dono))
      .orderBy([{ column: 's.criada_em', order: 'desc' }, { column: 's.id', order: 'desc' }]);
  }

  listarConversas(dono: DonoSolicitacao) {
    return this.consultaSolicitacoes(this.database).where(this.filtroDono(dono))
      .where((query) => query.where('s.conversa_aberta', true).orWhereExists(
        this.database('evento_solicitacao as e').select(this.database.raw('1'))
          .whereRaw('e.solicitacao_id = s.id').whereNotNull('e.mensagem'),
      ))
      .select('s.conversa_aberta as conversaAberta')
      .orderBy('s.id', 'desc');
  }

  listarConversasJuridico() {
    return this.consultaSolicitacoes(this.database)
      .join('usuario as u', 'u.id', 's.solicitante_id')
      .where((query) => query.where('s.conversa_aberta', true).orWhereExists(
        this.database('evento_solicitacao as e').select(this.database.raw('1'))
          .whereRaw('e.solicitacao_id = s.id').whereNotNull('e.mensagem'),
      ))
      .select('s.conversa_aberta as conversaAberta', 'u.nome as solicitanteNome')
      .orderBy('s.id', 'desc');
  }

  listarNotificacoes(dono: DonoSolicitacao) {
    return this.database('evento_solicitacao as ev')
      .join('solicitacao as s', 's.id', 'ev.solicitacao_id').where(this.filtroDono(dono))
      .whereNull('ev.lido_em').orderBy('ev.id', 'desc').limit(50)
      .select('ev.id', 'ev.solicitacao_id as solicitacaoId', 'ev.status',
        'ev.mensagem', 'ev.ocorrido_em as ocorridoEm');
  }

  listarMensagensJuridico(usuarioId: string) {
    return this.database('resposta_solicitante as r')
      .joinRaw('left join leitura_mensagem_juridico as l on l.resposta_id = r.id and l.usuario_id = ?', [usuarioId])
      .whereNull('l.usuario_id').orderBy('r.id', 'desc').limit(50)
      .select('r.id', 'r.solicitacao_id as solicitacaoId', 'r.texto as mensagem', 'r.enviado_em as ocorridoEm');
  }

  async lerMensagemJuridico(usuarioId: string, respostaId: string) {
    await this.database('leitura_mensagem_juridico')
      .insert({ usuario_id: usuarioId, resposta_id: respostaId })
      .onConflict(['resposta_id', 'usuario_id']).ignore();
  }

  async lerNotificacao(dono: DonoSolicitacao, id: string) {
    await this.database('evento_solicitacao').where({ id }).whereNull('lido_em')
      .whereIn('solicitacao_id', this.database('solicitacao as s').where(this.filtroDono(dono)).select('s.id'))
      .update({ lido_em: this.database.fn.now() });
  }

  async cancelar(trx: Knex.Transaction, dono: DonoSolicitacao, id: string, statusEmAberto: StatusSolicitacao[]) {
    const agora = trx.fn.now();
    await trx('solicitacao as s')
      .where(this.filtroDono(dono))
      .where('s.id', id)
      .whereIn('s.status', statusEmAberto)
      .update({
        status: StatusSolicitacao.CanceladaPeloSolicitante,
        cancelada_em: agora,
        atualizada_em: agora,
      });
  }

  bloquearStatus(trx: Knex.Transaction, id: string, dono?: DonoSolicitacao) {
    const consulta = trx('solicitacao as s').where('s.id', id).forNoKeyUpdate();
    if (dono) {
      consulta.where(this.filtroDono(dono));
    }
    return consulta.first<{ status: StatusSolicitacao; conversaAberta: boolean } | undefined>('s.status', 's.conversa_aberta as conversaAberta');
  }

  async definirConversa(trx: Knex.Transaction, id: string, aberta: boolean) {
    await trx('solicitacao').where({ id }).update({ conversa_aberta: aberta });
  }

  async registrarMensagemJuridica(trx: Knex.Transaction, id: string, status: StatusSolicitacao, mensagem: string) {
    await trx('evento_solicitacao').insert({
      solicitacao_id: id, status, mensagem, ocorrido_em: trx.raw('statement_timestamp()'),
    });
  }

  async atualizarAndamento(trx: Knex.Transaction, id: string, status: StatusSolicitacao, pendencia: string | null) {
    await trx('solicitacao').where({ id })
      .update({ status, pendencia, atualizada_em: trx.raw('statement_timestamp()') });
  }

  async detalhar(
    dono: DonoSolicitacao,
    id: string,
    banco: Knex = this.database,
  ): Promise<SolicitacaoDetalhe | undefined> {
    const solicitacao = await this.consultaSolicitacoes(banco).where(this.filtroDono(dono))
      .where('s.id', id)
      .first<DetalheSemConteudo | undefined>(COLUNAS_DETALHE);
    return this.carregarConteudo(banco, solicitacao);
  }

  async detalharParaJuridico(id: string, banco: Knex) {
    const solicitacao = await this.consultaSolicitacoes(banco)
      .join('usuario as u', 'u.id', 's.solicitante_id')
      .join('escopo as e', 'e.id', 's.escopo_id')
      .where('s.id', id)
      .first<(DetalheSemConteudo & Pick<SolicitacaoDetalheJuridico, 'solicitanteNome' | 'escopoId' | 'escopoNome'>)
        | undefined>({
        ...COLUNAS_DETALHE, solicitanteNome: 'u.nome', escopoId: 'e.id', escopoNome: 'e.nome',
      });
    return this.carregarConteudo(banco, solicitacao);
  }

  private async carregarConteudo<T extends DetalheSemConteudo>(banco: Knex, solicitacao: T | undefined) {
    if (!solicitacao) {
      return undefined;
    }
    const anexos = await banco('anexo as a').where('a.solicitacao_id', solicitacao.id)
      .select<AnexoSolicitacao[]>(...this.colunasAnexo()).orderBy('a.id');

    const complementos = await this.listarComplementos(banco, solicitacao.id);
    const mensagensJuridico = await banco('evento_solicitacao').where('solicitacao_id', solicitacao.id)
      .whereNotNull('mensagem').orderBy('id')
      .select<MensagemJuridico[]>('id', 'mensagem as texto', 'ocorrido_em as enviadoEm');
    const atendimento = solicitacao.status === StatusSolicitacao.Concluida
      ? await banco('atendimento_juridico').where('solicitacao_id', solicitacao.id)
        .first<AtendimentoJuridico | undefined>({
          atendenteId: 'atendente_id', respostaFinal: 'resposta_final', concluidoEm: 'concluido_em',
        })
      : null;
    return { ...solicitacao, anexos, complementos, mensagensJuridico, atendimento: atendimento ?? null };
  }

  private async listarComplementos(banco: Knex, solicitacaoId: string) {
    const respostas = await banco('resposta_solicitante').where('solicitacao_id', solicitacaoId).orderBy('id')
      .select<Omit<ComplementoSolicitante, 'anexos'>[]>('id', 'autor_id as autorId', 'texto', 'enviado_em as enviadoEm');
    const complementos = new Map(respostas.map((resposta): [string, ComplementoSolicitante] =>
      [resposta.id, { ...resposta, anexos: [] }],
    ));
    if (complementos.size > 0) {
      const anexos = await banco('anexo as a').whereIn('a.resposta_solicitante_id', Array.from(complementos.keys()))
        .select<(AnexoSolicitacao & { respostaId: string })[]>(
          ...this.colunasAnexo(), 'a.resposta_solicitante_id as respostaId',
        )
        .orderBy('a.id');
      for (const { respostaId, ...anexo } of anexos) {
        complementos.get(respostaId)?.anexos.push(anexo);
      }
    }
    return Array.from(complementos.values());
  }

  buscarAnexo(dono: DonoSolicitacao, solicitacaoId: string, anexoId: string) {
    return this.consultaAnexos(solicitacaoId, anexoId)
      .join('solicitacao as s', 's.id', this.database.raw('coalesce(a.solicitacao_id, r.solicitacao_id)'))
      .where(this.filtroDono(dono))
      .first<AnexoArmazenado | undefined>('a.caminho_armazenamento as caminhoArmazenamento');
  }

  buscarAnexoParaJuridico(solicitacaoId: string, anexoId: string) {
    return this.consultaAnexos(solicitacaoId, anexoId)
      .first<AnexoArmazenado | undefined>('a.caminho_armazenamento as caminhoArmazenamento');
  }

  private consultaAnexos(solicitacaoId: string, anexoId: string) {
    return this.database('anexo as a')
      .leftJoin('resposta_solicitante as r', 'r.id', 'a.resposta_solicitante_id')
      .where('a.id', anexoId)
      .whereRaw('coalesce(a.solicitacao_id, r.solicitacao_id) = ?', [solicitacaoId])
      .select(...this.colunasAnexo());
  }

  listarChavesRegistradas(chaves: string[]): Promise<string[]> {
    return this.database('anexo').whereIn('caminho_armazenamento', chaves).pluck('caminho_armazenamento');
  }

  private consultaSolicitacoes(banco: Knex) {
    return banco('solicitacao as s')
      .join('tipo_demanda as t', 't.id', 's.tipo_demanda_id')
      .select<SolicitacaoResumo[]>(
        's.id',
        's.tipo_demanda_id as tipoDemandaId',
        't.nome as tipoDemandaNome',
        's.status',
        banco.raw(`to_char(s.data_limite, 'YYYY-MM-DD') as "dataLimite"`),
        banco.raw(`to_char(s.prazo_atendimento, 'YYYY-MM-DD') as "prazoAtendimento"`),
        's.criada_em as criadaEm',
        's.atualizada_em as atualizadaEm',
      );
  }

  private filtroDono(dono: DonoSolicitacao) {
    return { 's.solicitante_id': dono.usuarioId, 's.escopo_id': dono.escopoId };
  }

  private colunasAnexo() {
    return [
      'a.id',
      'a.nome_arquivo as nomeArquivo',
      'a.tipo_midia as tipoMidia',
      'a.tamanho_bytes as tamanhoBytes',
    ];
  }
}
