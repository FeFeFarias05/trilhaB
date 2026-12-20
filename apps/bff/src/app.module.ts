import { AssistenteController } from './assistente/assistente.controller';
import { AssistenteService } from './assistente/assistente.service';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AClientModule } from './a-client/a-client.module';
import { AuthModule } from './auth/auth.module';
import { ContratosModule } from './contratos/contratos.module';
import { validateEnv } from './config/env.validation';
import { DecisoesController } from './decisoes/decisoes.controller';
import { SugestoesController } from './sugestoes/sugestoes.controller';
import { MinutaService } from './workspace/minuta.service';
import { WorkspaceController } from './workspace/workspace.controller';
import { ExcecoesController } from './excecoes/excecoes.controller';
import { HealthController } from './health/health.controller';
import { UpstreamService } from './health/upstream.service';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ validate: validateEnv, isGlobal: true }),
    PrismaModule,
    AuthModule,
    AClientModule,
    ContratosModule,
  ],
  controllers: [
    HealthController,
    ExcecoesController,
    DecisoesController,
    WorkspaceController,
    SugestoesController,
    AssistenteController,
  ],
  providers: [UpstreamService, MinutaService, AssistenteService],
})
export class AppModule {}
