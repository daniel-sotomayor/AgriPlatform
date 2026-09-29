import { Controller, Get, Post, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentIntentsService } from './payment-intents.service';

class CreateIntentDto {
  @IsIn(['pro', 'business'])
  plan: 'pro' | 'business';
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private intentsService: PaymentIntentsService) {}

  @Post('intent')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a crypto checkout intent (USDT/BSC → account)' })
  @ApiResponse({ status: 201, description: 'Intent created (unique-amount, expires in 60 min)' })
  @ApiResponse({ status: 400, description: 'Invalid plan' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createIntent(@Request() req: any, @Body() dto: CreateIntentDto) {
    return this.intentsService.createIntent(req.user.id, dto.plan);
  }

  @Get('intent/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get intent status (verifies on-chain payment when mode=live)' })
  @ApiResponse({ status: 200, description: 'pending | confirmed | expired' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async getIntent(@Request() req: any, @Param('id') id: string) {
    return this.intentsService.getStatus(req.user.id, id);
  }

  @Post('intent/:id/simulate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm an intent without paying (demo mode only)' })
  @ApiResponse({ status: 200, description: 'Confirmed and plan activated' })
  @ApiResponse({ status: 400, description: 'Not in demo mode, already confirmed or expired' })
  async simulate(@Request() req: any, @Param('id') id: string) {
    return this.intentsService.simulate(req.user.id, id);
  }

  @Get('history')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Last 20 payment intents of the authenticated user' })
  @ApiResponse({ status: 200, description: 'Payment history' })
  async history(@Request() req: any) {
    return this.intentsService.history(req.user.id);
  }
}
