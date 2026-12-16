import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { DatabaseModule } from './database/database.module';
import { DatabaseRepository } from './database/database.repository';
import { AuthModule } from './modules/auth/auth.module';
import { FilaJuridicoModule } from './modules/fila-juridico/fila-juridico.module';
import { SolicitacoesModule } from './modules/solicitacoes/solicitacoes.module';
import { TiposDemandaModule } from './modules/tipos-demanda/tipos-demanda.module';

@Module({
  imports: [DatabaseModule, AuthModule, TiposDemandaModule, SolicitacoesModule, FilaJuridicoModule],
  controllers: [AppController],
  providers: [AppService, DatabaseRepository],
})
export class AppModule {}
