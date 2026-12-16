import { createHash } from 'node:crypto';
import type { Knex } from 'knex';
import { abrirArmazenamentoAnexos, type ArmazenamentoAnexos } from '../../common/storage/armazenamento-anexos';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('anexo', (table) => {
    table.text('caminho_armazenamento');
    table.integer('tamanho_bytes');
  });

  let storage: ArmazenamentoAnexos | undefined;
  let ultimoId = '0';
  while (true) {
    const anexo = await knex('anexo').where('id', '>', ultimoId).orderBy('id').first<{
      id: string;
      conteudo: Buffer;
      tipo_midia: string;
    } | undefined>('id', 'conteudo', 'tipo_midia');
    if (!anexo) {
      break;
    }

    storage ??= await abrirArmazenamentoAnexos();
    const hash = createHash('sha256').update(anexo.conteudo).digest('hex');
    const chave = `solicitacoes/legado/${anexo.id}-${hash}`;
    // Uma tentativa interrompida pode ter enviado o mesmo arquivo antes do rollback do banco.
    await storage.enviar(chave, anexo.conteudo, anexo.tipo_midia, true);
    await knex('anexo').where('id', anexo.id).update({
      caminho_armazenamento: chave,
      tamanho_bytes: anexo.conteudo.length,
    });
    ultimoId = anexo.id;
  }

  await knex.schema.alterTable('anexo', (table) => {
    table.text('caminho_armazenamento').notNullable().alter();
    table.unique(['caminho_armazenamento']);
    table.integer('tamanho_bytes').notNullable().alter();
    table.dropColumn('conteudo');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('anexo', (table) => {
    table.binary('conteudo');
  });

  let storage: ArmazenamentoAnexos | undefined;
  let ultimoId = '0';
  while (true) {
    const anexo = await knex('anexo').where('id', '>', ultimoId).orderBy('id').first<{
      id: string;
      caminho_armazenamento: string;
      tamanho_bytes: number;
    } | undefined>('id', 'caminho_armazenamento', 'tamanho_bytes');
    if (!anexo) {
      break;
    }

    storage ??= await abrirArmazenamentoAnexos();
    const conteudo = await storage.baixar(anexo.caminho_armazenamento);
    if (conteudo.length !== anexo.tamanho_bytes) {
      throw new Error(`O tamanho do anexo ${anexo.id} diverge do registro no banco.`);
    }
    await knex('anexo').where('id', anexo.id).update({ conteudo });
    ultimoId = anexo.id;
  }

  await knex.schema.alterTable('anexo', (table) => {
    table.binary('conteudo').notNullable().alter();
    table.dropColumns('caminho_armazenamento', 'tamanho_bytes');
  });
}
