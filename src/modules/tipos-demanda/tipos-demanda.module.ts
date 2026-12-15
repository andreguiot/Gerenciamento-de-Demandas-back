import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { TiposDemandaController } from './tipos-demanda.controller';
import { TiposDemandaRepository } from './tipos-demanda.repository';
import { TiposDemandaService } from './tipos-demanda.service';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [TiposDemandaController],
  providers: [TiposDemandaService, TiposDemandaRepository],
  exports: [TiposDemandaRepository],
})
export class TiposDemandaModule {}
