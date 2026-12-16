import { StreamableFile } from '@nestjs/common';
import type { ConteudoAnexo } from './solicitacoes.entity';

export function respostaAnexo(anexo: ConteudoAnexo) {
  const nome = encodeURIComponent(anexo.nomeArquivo).replace(/['()*]/g, (caractere) =>
    `%${caractere.charCodeAt(0).toString(16)}`,
  );
  return new StreamableFile(anexo.conteudo, {
    type: 'application/octet-stream',
    length: anexo.tamanhoBytes,
    disposition: `attachment; filename*=UTF-8''${nome}`,
  });
}
