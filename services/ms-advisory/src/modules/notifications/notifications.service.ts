import { Injectable, Logger } from '@nestjs/common';
import { CacheService } from '../../common/services/cache.service';
import { SendNotificationDto, NotificationResponseDto } from './dto/notification.dto';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private cacheService: CacheService) {}

  async sendNotification(dto: SendNotificationDto): Promise<NotificationResponseDto> {
    this.logger.log(`Sending notification to user ${dto.userId}: ${dto.title}`);

    const notification: NotificationResponseDto = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId: dto.userId,
      type: dto.type || 'irrigation',
      title: dto.title,
      message: dto.message,
      severity: dto.severity || 'info',
      timestamp: new Date().toISOString(),
      read: false,
      data: dto.data,
    };

    // Store notification
    const cacheKey = `notifications:${dto.userId}`;
    const existing = await this.cacheService.get<NotificationResponseDto[]>(cacheKey) || [];
    existing.unshift(notification);
    await this.cacheService.set(cacheKey, existing.slice(0, 100), 86400);

    // In production: send push notification, email, SMS
    this.logger.log(`Notification sent: ${notification.id}`);

    return notification;
  }

  async getUserNotifications(userId: string): Promise<NotificationResponseDto[]> {
    const cacheKey = `notifications:${userId}`;
    return (await this.cacheService.get<NotificationResponseDto[]>(cacheKey)) || [];
  }
}
