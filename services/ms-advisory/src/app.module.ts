import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { IrrigationModule } from './modules/irrigation/irrigation.module';
import { AlertsModule } from './modules/alerts/alerts.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { CommonModule } from './common/common.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    CommonModule,
    IrrigationModule,
    AlertsModule,
    NotificationsModule,
  ],
})
export class AppModule {}
