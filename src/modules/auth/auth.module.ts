import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AutenticacaoGuard } from '../../common/guards/autenticacao.guard';
import { DatabaseModule } from '../../database/database.module';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { AuthService, JWT_EXPIRACAO_SEGUNDOS } from './auth.service';

const emissor = 'alocc-backend';
const audiencia = 'alocc-api';

@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET?.trim();
        if (!secret || Buffer.byteLength(secret) < 32) {
          throw new Error('Configure JWT_SECRET com pelo menos 32 bytes.');
        }

        return {
          secret,
          signOptions: {
            algorithm: 'HS256',
            issuer: emissor,
            audience: audiencia,
            expiresIn: JWT_EXPIRACAO_SEGUNDOS,
          },
          verifyOptions: {
            algorithms: ['HS256'],
            issuer: emissor,
            audience: audiencia,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, AutenticacaoGuard],
  exports: [AuthService, AutenticacaoGuard],
})
export class AuthModule {}
