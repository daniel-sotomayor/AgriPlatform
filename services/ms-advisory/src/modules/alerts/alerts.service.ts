import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
import { Alert } from '../../database/alert.entity';
import { HttpService } from '../../common/services/http.service';
import { CacheService } from '../../common/services/cache.service';
import { AlertCheckDto, AlertResponseDto } from './dto/alert.dto';

@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  // Alert thresholds
  private readonly thresholds = {
    soilMoistureCritical: 0.2,   // 20% available water
    soilMoistureWarning: 0.35,   // 35% available water
    heatStressTemperature: 35,   // °C
    heatWarningTemperature: 30,  // °C
    frostTemperature: 2,         // °C
    windSpeedHigh: 10,           // m/s
    lowFlowRatio: 0.5,          // 50% of normal flow
    highFlowRatio: 1.5,         // 150% of normal flow
    humidityLow: 30,            // %
    precipitationHeavy: 20,     // mm/24h
  };

  constructor(
    private httpService: HttpService,
    private cacheService: CacheService,
    @InjectRepository(Alert) private alertsRepo: Repository<Alert>,
  ) {}

  async checkAlerts(dto: AlertCheckDto): Promise<AlertResponseDto[]> {
    const alerts: AlertResponseDto[] = [];

    // 1. Check soil moisture
    if (dto.soilMoisture !== undefined && dto.fieldCapacity && dto.wiltingPoint) {
      const availableWater = dto.fieldCapacity - dto.wiltingPoint;
      const currentAvailable = dto.soilMoisture - dto.wiltingPoint;
      const availableRatio = currentAvailable / availableWater;

      if (availableRatio < this.thresholds.soilMoistureCritical) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-soil-critical`,
          type: 'soil_moisture',
          severity: 'critical',
          title: 'Soil Moisture Critical',
          message: `Soil moisture at ${(availableRatio * 100).toFixed(0)}% available water. Immediate irrigation required.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Apply irrigation immediately to prevent crop stress and yield loss.',
        });
      } else if (availableRatio < this.thresholds.soilMoistureWarning) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-soil-warning`,
          type: 'soil_moisture',
          severity: 'warning',
          title: 'Soil Moisture Low',
          message: `Soil moisture at ${(availableRatio * 100).toFixed(0)}% available water. Plan irrigation within 24-48 hours.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Schedule irrigation in the next 24-48 hours.',
        });
      }
    }

    // 2. Check temperature alerts
    if (dto.temperature !== undefined) {
      if (dto.temperature > this.thresholds.heatStressTemperature) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-heat`,
          type: 'heat_stress',
          severity: 'critical',
          title: 'Estrés por Calor Extremo',
          message: `Temperatura de ${dto.temperature}°C supera el umbral. Riesgo alto de estrés en el cultivo.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Aumente la frecuencia de riego y evite labores al mediodía.',
        });
      } else if (dto.temperature > this.thresholds.heatWarningTemperature) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-heat-warning`,
          type: 'heat_warning',
          severity: 'warning',
          title: 'Temperatura Elevada',
          message: `Temperatura de ${dto.temperature}°C. Estrés por calor probable.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Considere aumentar el riego y aplicar sombra en las horas de mayor calor.',
        });
      }

      if (dto.temperature < this.thresholds.frostTemperature) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-frost`,
          type: 'frost_risk',
          severity: 'critical',
          title: 'Riesgo de Helada',
          message: `Temperatura de ${dto.temperature}°C bajo el umbral de helada. Cultivos en riesgo.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Active sistemas de protección contra heladas (aspersores, cubiertas).',
        });
      }
    }

    // 3. Check wind speed
    if (dto.windSpeed !== undefined && dto.windSpeed > this.thresholds.windSpeedHigh) {
      alerts.push({
        id: `alert-${dto.parcelId}-${Date.now()}-wind`,
        type: 'wind_risk',
        severity: 'info',
        title: 'Viento Fuerte',
        message: `Velocidad del viento de ${dto.windSpeed} m/s. Evite el riego por aspersión.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: false,
        recommendation: 'Posponga el riego por aspersión hasta que baje el viento.',
      });
    }

    // 4. Check river flow (if available)
    if (dto.riverFlowCfs !== undefined && dto.historicalMeanFlowCfs) {
      const flowRatio = dto.riverFlowCfs / dto.historicalMeanFlowCfs;

      if (flowRatio < this.thresholds.lowFlowRatio) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-low-flow`,
          type: 'water_scarcity',
          severity: flowRatio < 0.3 ? 'critical' : 'warning',
          title: 'Low River Flow',
          message: `River flow at ${(flowRatio * 100).toFixed(0)}% of normal. Water restrictions may apply.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Implement water conservation measures. Prioritize essential irrigation.',
        });
      }
    }

    // 5. Rain forecast (no irrigation needed)
    if (dto.rainfallForecast && dto.rainfallForecast > 10) {
      alerts.push({
        id: `alert-${dto.parcelId}-${Date.now()}-rain`,
        type: 'rain_expected',
        severity: 'info',
        title: 'Lluvia Esperada',
        message: `Se pronostican ${dto.rainfallForecast} mm de lluvia. Considere posponer el riego.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: false,
        recommendation: 'Retrasue el riego para ahorrar agua si la lluvia es inminente.',
      });
    }

    // 6. Humidity
    if (dto.humidity !== undefined && dto.humidity < this.thresholds.humidityLow) {
      alerts.push({
        id: `alert-${dto.parcelId}-${Date.now()}-humidity`,
        type: 'low_humidity',
        severity: 'warning',
        title: 'Humedad Baja',
        message: `Humedad relativa de ${dto.humidity}%. Riesgo de estrés hídrico.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: true,
        recommendation: 'Revise la humedad del suelo y programe riego si es necesario.',
      });
    }

    // 7. Heavy rain in last 24h (do not irrigate)
    if (dto.precipitation !== undefined && dto.precipitation > this.thresholds.precipitationHeavy) {
      alerts.push({
        id: `alert-${dto.parcelId}-${Date.now()}-heavy-rain`,
        type: 'heavy_rain',
        severity: 'warning',
        title: 'Lluvia Intensa',
        message: `${dto.precipitation} mm de lluvia en las últimas 24 horas. No riegue.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: true,
        recommendation: 'No irrigue hasta que el suelo drene el exceso de agua.',
      });
    }

    return this.persistAlerts(dto.userId || null, alerts);
  }

  /** Guarda alertas en PostgreSQL evitando duplicados recientes (6 h). */
  private async persistAlerts(
    userId: string | null,
    alerts: AlertResponseDto[],
  ): Promise<AlertResponseDto[]> {
    const saved: AlertResponseDto[] = [];
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);

    for (const dto of alerts) {
      const existing = await this.alertsRepo.findOne({
        where: [
          { parcel_id: dto.parcelId, type: dto.type, created_at: MoreThan(sixHoursAgo) },
          { parcel_id: dto.parcelId, type: dto.type, is_dismissed: false, user_id: userId },
        ],
      });

      if (existing) {
        saved.push(this.toResponse(existing));
        continue;
      }

      const entity = this.alertsRepo.create({
        user_id: userId,
        parcel_id: dto.parcelId,
        type: dto.type,
        severity: dto.severity,
        title: dto.title,
        message: dto.message,
        recommendation: dto.recommendation ?? null,
        action_required: dto.actionRequired,
        is_read: false,
        is_dismissed: false,
      });
      const persisted = await this.alertsRepo.save(entity);
      saved.push(this.toResponse(persisted));
    }

    return saved;
  }

  private toResponse(alert: Alert): AlertResponseDto {
    return {
      id: alert.id,
      type: alert.type,
      severity: alert.severity as 'info' | 'warning' | 'critical',
      title: alert.title,
      message: alert.message,
      parcelId: alert.parcel_id || '',
      timestamp: alert.created_at.toISOString(),
      actionRequired: alert.action_required,
      recommendation: alert.recommendation || '',
    };
  }

  async getParcelAlerts(parcelId: string): Promise<AlertResponseDto[]> {
    const rows = await this.alertsRepo.find({
      where: { parcel_id: parcelId, is_dismissed: false },
      order: { created_at: 'DESC' },
      take: 100,
    });
    return rows.map((r) => this.toResponse(r));
  }

  async getUserAlerts(userId: string): Promise<AlertResponseDto[]> {
    const rows = await this.alertsRepo.find({
      where: { user_id: userId, is_dismissed: false },
      order: { created_at: 'DESC' },
      take: 100,
    });
    return rows.map((r) => this.toResponse(r));
  }

  async dismissAlert(alertId: string): Promise<{ success: boolean }> {
    const alert = await this.alertsRepo.findOne({ where: { id: alertId } });
    if (!alert) {
      this.logger.warn(`Alert ${alertId} not found for dismiss`);
      return { success: false };
    }
    alert.is_dismissed = true;
    await this.alertsRepo.save(alert);
    this.logger.log(`Alert ${alertId} dismissed`);
    return { success: true };
  }

  /** Marca una alerta como leída (alimenta el badge de "no leídas" real). */
  async markAsRead(alertId: string): Promise<{ success: boolean }> {
    const alert = await this.alertsRepo.findOne({ where: { id: alertId } });
    if (!alert) {
      return { success: false };
    }
    if (!alert.is_read) {
      alert.is_read = true;
      await this.alertsRepo.save(alert);
    }
    return { success: true };
  }

  /**
   * Alertas críticas/advertencia que aún no se han notificado por correo
   * (notified_at IS NULL) dentro de una ventana de lookback (por defecto 24 h
   * desde ahora). El cron las usa para enviar.
   *
   * NOTA: persistAlerts nunca recrea una alerta no dismisseada (dedupe), así
   * que `created_at` queda fijo en la primera aparición. Por eso la ventana se
   * mide desde `now` (no desde el inicio del ciclo): una alerta creada hace 1 h
   * y aún no notificada sí entra, pero evitamos spamear historia antigua en el
   * primer arranque tras configurar SMTP.
   */
  async getUnnotifiedAlerts(lookbackMs: number = 24 * 60 * 60 * 1000): Promise<Alert[]> {
    const since = new Date(Date.now() - lookbackMs);
    return this.alertsRepo
      .createQueryBuilder('a')
      .where('a.created_at >= :since', { since })
      .andWhere('a.notified_at IS NULL')
      .andWhere('a.severity IN (:...severities)', { severities: ['critical', 'warning'] })
      .andWhere('a.is_dismissed = false')
      .orderBy('a.created_at', 'DESC')
      .getMany();
  }

  /** Marca alertas como notificadas (para no reenviar el mismo correo). */
  async markNotified(alertIds: string[]): Promise<void> {
    if (alertIds.length === 0) return;
    await this.alertsRepo
      .createQueryBuilder()
      .update(Alert)
      .set({ notified_at: () => 'now()' })
      .whereInIds(alertIds)
      .execute();
  }
}
