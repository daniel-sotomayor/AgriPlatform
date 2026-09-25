import { Module } from '@nestjs/common';
import { OrchestratorController } from './orchestrator.controller';
import { OrchestratorService } from './orchestrator.service';
import { IntentClassifier } from './intent-classifier';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [OrchestratorController],
  providers: [OrchestratorService, IntentClassifier],
})
export class OrchestratorModule {}
