import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { FilaJuridicoController } from './fila-juridico.controller';
import { FilaJuridicoRepository } from './fila-juridico.repository';
import { FilaJuridicoService } from './fila-juridico.service';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [FilaJuridicoController],
  providers: [FilaJuridicoRepository, FilaJuridicoService],
})
export class FilaJuridicoModule {}
