import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { AlertCheckDto, AlertResponseDto } from './dto/alert.dto';

@ApiTags('alerts')
@Controller('api/v1/alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post('check')
  @ApiOperation({ summary: 'Check irrigation alerts for a parcel' })
  async checkAlerts(@Body() dto: AlertCheckDto): Promise<AlertResponseDto[]> {
    return this.alertsService.checkAlerts(dto);
  }

  @Get('parcel/:parcelId')
  @ApiOperation({ summary: 'Get active alerts for a parcel' })
  async getParcelAlerts(@Param('parcelId') parcelId: string) {
    return this.alertsService.getParcelAlerts(parcelId);
  }

  @Get('user/:userId')
  @ApiOperation({ summary: 'Get all alerts for a user' })
  async getUserAlerts(@Param('userId') userId: string) {
    return this.alertsService.getUserAlerts(userId);
  }

  @Post('dismiss/:alertId')
  @ApiOperation({ summary: 'Dismiss an alert' })
  async dismissAlert(@Param('alertId') alertId: string) {
    return this.alertsService.dismissAlert(alertId);
  }
}
