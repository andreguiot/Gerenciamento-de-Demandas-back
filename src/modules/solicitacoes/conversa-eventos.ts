/* eslint-disable @typescript-eslint/triple-slash-reference */
/// <reference path="../../types/pg.d.ts" />
/* eslint-enable @typescript-eslint/triple-slash-reference */
import { MessageEvent } from '@nestjs/common';
import { Client } from 'pg';
import { Observable } from 'rxjs';

export function eventosConversa(id?: string): Observable<MessageEvent> {
  return new Observable((subscriber) => {
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    let encerrado = false;
    client.on('notification', (evento) => {
      if (!id || evento.payload === id) subscriber.next({ data: 'atualizar' });
    });
    client.on('error', (erro) => subscriber.error(erro));
    void client.connect().then(async () => {
      if (encerrado) return;
      await client.query('LISTEN alocc_conversa');
      if (!encerrado) subscriber.next({ data: 'atualizar' });
    }).catch((erro: unknown) => subscriber.error(erro));
    const timer = setInterval(() => subscriber.next({ data: 'manter' }), 25000);
    const renovacao = setTimeout(() => subscriber.complete(), 60000);
    return () => {
      encerrado = true;
      clearInterval(timer);
      clearTimeout(renovacao);
      void client.end().catch(() => undefined);
    };
  });
}
