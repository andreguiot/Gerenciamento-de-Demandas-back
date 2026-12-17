import knex from 'knex';
import { FilaJuridicoRepository } from '../modules/fila-juridico/fila-juridico.repository';
import { SituacaoPrazo } from '../modules/fila-juridico/fila-juridico.entity';
import { STATUS_SOLICITACAO_EM_ABERTO } from '../modules/solicitacoes/solicitacoes.entity';
import { TIPO_CONTRATO_CLIENTE } from '../modules/tipos-demanda/formularios';
import type { PerguntaChecklist } from '../modules/tipos-demanda/tipos-demanda.entity';
import { createKnexConfig } from './knexfile';

const casos = [
  { dias: -1, situacao: SituacaoPrazo.Vencida, titulo: 'Vencido' },
  { dias: 0, situacao: SituacaoPrazo.VenceHoje, titulo: 'Vence hoje' },
  { dias: 1, situacao: SituacaoPrazo.VenceNestaSemana, titulo: 'Vence esta semana' },
];

async function prepararDemonstracao() {
  const config = createKnexConfig();
  const banco = new URL(String(config.connection));
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(banco.hostname);
  const destino = `${banco.hostname}${banco.pathname}`;
  if (!local && process.env.DEMO_PRAZOS_DESTINO !== destino) {
    throw new Error('Para executar no banco remoto de demonstração, confirme host/nome-do-banco em DEMO_PRAZOS_DESTINO.');
  }

  const db = knex(config);
  try {
    await db.transaction(async (trx) => {
      const { hoje, diaSemana } = (await trx.select(
        trx.raw(`to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as hoje`),
        trx.raw(`extract(isodow from now() at time zone 'America/Sao_Paulo')::int as "diaSemana"`),
      ).first()) as { hoje: string; diaSemana: number };

      if (diaSemana === 7) {
        throw new Error('Domingo é o último dia da semana. Rode de segunda a sábado para demonstrar também “Vence esta semana”.');
      }

      const conta = await trx('usuario as u')
        .join('atribuicao_papel as a', 'a.usuario_id', 'u.id')
        .join('escopo as e', 'e.id', 'a.escopo_id')
        .join('tipo_demanda_escopo as te', 'te.escopo_id', 'e.id')
        .join('tipo_demanda as t', 't.id', 'te.tipo_demanda_id')
        .where({
          'u.email': 'financeiro@gmail.com', 'u.ativo': true,
          'a.papel': 'SOLICITANTE', 'e.ativo': true, 'e.tipo': 'FINANCEIRO',
          't.nome': TIPO_CONTRATO_CLIENTE, 't.ativo': true,
        })
        .whereNull('a.revogado_em')
        .where('a.vinculado_em', '<=', trx.fn.now())
        .forUpdate('u')
        .first<{ usuarioId: string; escopoId: string; tipoId: string; checklist: PerguntaChecklist[]; dias: number } | undefined>({
          usuarioId: 'u.id', escopoId: 'a.escopo_id', tipoId: 't.id',
          checklist: 't.checklist', dias: 't.prazo_dias_uteis',
        });
      if (!conta) throw new Error('Execute o seed padrão para preparar a conta de demonstração do Financeiro.');

      const ids = new Map<string, SituacaoPrazo>();
      for (const caso of casos) {
        const nome = `Cliente fictício — demo de prazo: ${caso.titulo}`;
        const existente = await trx('solicitacao')
          .where({ solicitante_id: conta.usuarioId, escopo_id: conta.escopoId, tipo_demanda_id: conta.tipoId })
          .whereIn('status', STATUS_SOLICITACAO_EM_ABERTO)
          .whereRaw(`dados_formulario->>'nome_cliente' = ?`, [nome])
          .first<{ id: string } | undefined>('id');

        const dataPrevista = trx.raw('?::date + ?::int', [hoje, caso.dias]);
        const abertura = trx.raw(`(
          select ((?::date + ?::int - n)::timestamp + interval '12 hours') at time zone 'America/Sao_Paulo'
          from generate_series(1, ?) as g(n)
          where extract(isodow from ?::date + ?::int - n) <= 5
          order by n offset ? limit 1
        )`, [hoje, caso.dias, conta.dias * 2 + 7, hoje, caso.dias, conta.dias - 1]);

        let id = existente?.id;
        if (!id) {
          const [novo] = await trx('solicitacao').insert({
            solicitante_id: conta.usuarioId,
            escopo_id: conta.escopoId,
            tipo_demanda_id: conta.tipoId,
            criada_em: abertura,
            dados_formulario: JSON.stringify({
              nome_cliente: nome,
              tipo_servico_contratado: 'Consultoria de demonstração',
              condicoes_comerciais: 'Dados fictícios para apresentação do Alocc.',
              assessor_responsavel: 'Equipe de demonstração',
            }),
            respostas_checklist: JSON.stringify(conta.checklist.map((item) => ({ ...item, resposta: true }))),
          }).returning<{ id: string }[]>('id');
          id = novo.id;
        }

        // A apresentação também precisa sinalizar o fim de semana quando a execução é na sexta ou no sábado.
        await trx('solicitacao').where({ id }).update({ criada_em: abertura, prazo_atendimento: dataPrevista });
        ids.set(id, caso.situacao);
      }

      const fila = (await new FilaJuridicoRepository(trx).listar()).filter(({ id }) => ids.has(id));
      if (fila.length !== casos.length || fila.some(({ id, situacaoPrazo }) => ids.get(id) !== situacaoPrazo)) {
        throw new Error('A fila não retornou os três indicadores esperados.');
      }
      console.table(fila.map(({ id, prazoAtendimento, situacaoPrazo }) => ({ id, prazoAtendimento, situacaoPrazo })));
    });
  } finally {
    await db.destroy();
  }
}

void prepararDemonstracao().catch((erro: unknown) => {
  console.error(erro instanceof Error ? erro.message : 'Falha ao preparar os chamados de demonstração.');
  process.exitCode = 1;
});
