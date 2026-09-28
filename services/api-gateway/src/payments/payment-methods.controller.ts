import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, Matches, MinLength, MaxLength, IsOptional } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PaymentMethodsService } from './payment-methods.service';

class CreatePaymentMethodDto {
  @IsString()
  @MinLength(12)
  card_number: string;

  @IsString()
  @Matches(/^\d{1,2}\/\d{2,4}$/)
  expiry: string;

  @IsString()
  @MinLength(3)
  @MaxLength(4)
  cvv: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  holder?: string;
}

@ApiTags('payment-methods')
@Controller('payment-methods')
export class PaymentMethodsController {
  constructor(private paymentMethodsService: PaymentMethodsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List the authenticated user payment methods' })
  @ApiResponse({ status: 200, description: 'Payment methods (never include full card number)' })
  async list(@Request() req: any) {
    return this.paymentMethodsService.list(req.user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a payment method (demo mode: only brand + last4 stored)' })
  @ApiResponse({ status: 201, description: 'Payment method created' })
  @ApiResponse({ status: 400, description: 'Invalid card, expired or bad CVV' })
  async create(@Request() req: any, @Body() dto: CreatePaymentMethodDto) {
    return this.paymentMethodsService.create(req.user.id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete one of the authenticated user payment methods' })
  @ApiResponse({ status: 200, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async remove(@Request() req: any, @Param('id') id: string) {
    return this.paymentMethodsService.remove(req.user.id, id);
  }
}
