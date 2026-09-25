import { Controller, Post, Get, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { IsString, IsOptional, IsObject } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrchestratorService, OrchestratorRequest } from './orchestrator.service';

class ProcessQueryDto {
  @IsString()
  query: string;

  @IsOptional()
  @IsObject()
  context?: Record<string, any>;
}

@ApiTags('orchestrator')
@Controller('orchestrator')
export class OrchestratorController {
  constructor(private orchestratorService: OrchestratorService) {}

  @Post('process')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Process a user query through the orchestrator' })
  @ApiResponse({ status: 200, description: 'Query processed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async processQuery(@Request() req: any, @Body() dto: ProcessQueryDto) {
    const request: OrchestratorRequest = {
      query: dto.query,
      user_id: req.user.id,
      context: dto.context,
    };
    return this.orchestratorService.processRequest(request);
  }

  @Get('status/:requestId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get status of a processed request' })
  @ApiResponse({ status: 200, description: 'Status retrieved' })
  async getStatus(@Param('requestId') requestId: string) {
    return this.orchestratorService.getRequestStatus(requestId);
  }

  @Get('agents')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get status of all agents' })
  @ApiResponse({ status: 200, description: 'Agent status retrieved' })
  async getAgentStatus() {
    return this.orchestratorService.getAgentStatus();
  }
}
