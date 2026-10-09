import { Controller, Get, Post, Patch, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AlertsService } from './alerts.service';
import { AlertsScheduler } from './alerts.scheduler';
import { AlertCheckDto, AlertResponseDto } from './dto/alert.dto';

@ApiTags('alerts')
@Controller('api/v1/alerts')
export class AlertsController {
  constructor(
    private readonly alertsService: AlertsService,
    private readonly alertsScheduler: AlertsScheduler,
  ) {}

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

  @Patch(':alertId/read')
  @ApiOperation({ summary: 'Mark an alert as read (updates the unread badge)' })
  async markAsRead(@Param('alertId') alertId: string) {
    return this.alertsService.markAsRead(alertId);
  }

  @Post('check-all')
  @ApiOperation({
    summary: 'Run one full alert cycle manually (all parcels → weather → alerts → email)',
  })
  async checkAll() {
    return this.alertsScheduler.runOnce();
  }
}
