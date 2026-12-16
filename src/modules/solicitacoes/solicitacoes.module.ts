import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { TiposDemandaModule } from '../tipos-demanda/tipos-demanda.module';
import { AndamentoJuridicoController } from './andamento-juridico.controller';
import { AndamentoJuridicoRepository } from './andamento-juridico.repository';
import { AndamentoJuridicoService } from './andamento-juridico.service';
import { SolicitacoesController } from './solicitacoes.controller';
import { SolicitacoesRepository } from './solicitacoes.repository';
import { SolicitacoesService } from './solicitacoes.service';

@Module({
  imports: [AuthModule, DatabaseModule, TiposDemandaModule],
  controllers: [SolicitacoesController, AndamentoJuridicoController],
  providers: [SolicitacoesRepository, SolicitacoesService, AndamentoJuridicoRepository, AndamentoJuridicoService],
})
export class SolicitacoesModule {}
