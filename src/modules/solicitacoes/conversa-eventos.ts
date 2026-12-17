/* eslint-disable @typescript-eslint/triple-slash-reference */
/// <reference path="../../types/pg.d.ts" />
/* eslint-enable @typescript-eslint/triple-slash-reference */
import { MessageEvent } from '@nestjs/common';
import { Client } from 'pg';
import { Observable, share } from 'rxjs';

type Aviso = { id: string; usuarioId: string; escopoId: string };
const avisos = new Observable<Aviso | null>((subscriber) => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  let encerrado = false;
  client.on('notification', (evento) => {
    try {
      const aviso = JSON.parse(evento.payload ?? '') as Aviso;
      if (typeof aviso.id === 'string' && typeof aviso.usuarioId === 'string' && typeof aviso.escopoId === 'string') subscriber.next(aviso);
    } catch { /* Ignora mensagens inválidas. */ }
  });
  client.on('error', (erro) => subscriber.error(erro));
  void client.connect().then(async () => {
    if (encerrado) return;
    await client.query('LISTEN alocc_conversa');
    if (!encerrado) subscriber.next(null);
  }).catch((erro: unknown) => subscriber.error(erro));
  return () => { encerrado = true; void client.end().catch(() => undefined); };
}).pipe(share());

export function eventosConversa(filtro: { id?: string; usuarioId?: string; escopoId?: string }): Observable<MessageEvent> {
  return new Observable((subscriber) => {
    const inscricao = avisos.subscribe({
      next: (aviso) => {
        if (!aviso || ((!filtro.id || filtro.id === aviso.id) && (!filtro.usuarioId || (filtro.usuarioId === aviso.usuarioId && filtro.escopoId === aviso.escopoId)))) subscriber.next({ data: 'atualizar' });
      },
      error: (erro: unknown) => subscriber.error(erro),
    });
    subscriber.next({ data: 'atualizar' });
    const timer = setInterval(() => subscriber.next({ data: 'manter' }), 25000);
    const renovacao = setTimeout(() => subscriber.complete(), 60000);
    return () => { inscricao.unsubscribe(); clearInterval(timer); clearTimeout(renovacao); };
  });
}
