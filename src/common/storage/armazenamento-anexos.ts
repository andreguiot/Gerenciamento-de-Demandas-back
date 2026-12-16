import { ArmazenamentoLocal } from './armazenamento-local';
import { SupabaseStorage } from './supabase-storage';

export interface ArmazenamentoAnexos {
  enviar(chave: string, conteudo: Buffer, tipoMidia: string, substituir?: boolean): Promise<void>;
  baixar(chave: string): Promise<Buffer>;
  remover(chaves: string[]): Promise<void>;
}

export async function abrirArmazenamentoAnexos(): Promise<ArmazenamentoAnexos> {
  switch (process.env.ANEXOS_STORAGE ?? 'supabase') {
    case 'local':
      return new ArmazenamentoLocal();
    case 'supabase':
      return SupabaseStorage.abrirBucketPrivado();
    default:
      throw new Error('Configure ANEXOS_STORAGE como local ou supabase.');
  }
}
