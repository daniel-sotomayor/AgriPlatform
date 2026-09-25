import { Injectable, Logger } from '@nestjs/common';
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
    frostTemperature: 2,         // °C
    windSpeedHigh: 10,           // m/s
    lowFlowRatio: 0.5,          // 50% of normal flow
    highFlowRatio: 1.5,         // 150% of normal flow
  };

  constructor(
    private httpService: HttpService,
    private cacheService: CacheService,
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
          severity: 'warning',
          title: 'Heat Stress Risk',
          message: `Temperature ${dto.temperature}°C exceeds threshold. Crop stress likely.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Consider increasing irrigation frequency or applying afternoon shade.',
        });
      }

      if (dto.temperature < this.thresholds.frostTemperature) {
        alerts.push({
          id: `alert-${dto.parcelId}-${Date.now()}-frost`,
          type: 'frost_risk',
          severity: 'critical',
          title: 'Frost Risk',
          message: `Temperature ${dto.temperature}°C below frost threshold. Crops at risk.`,
          parcelId: dto.parcelId,
          timestamp: new Date().toISOString(),
          actionRequired: true,
          recommendation: 'Activate frost protection systems (sprinklers, wind machines, covers).',
        });
      }
    }

    // 3. Check wind speed
    if (dto.windSpeed !== undefined && dto.windSpeed > this.thresholds.windSpeedHigh) {
      alerts.push({
        id: `alert-${dto.parcelId}-${Date.now()}-wind`,
        type: 'wind_risk',
        severity: 'info',
        title: 'High Wind Speed',
        message: `Wind speed ${dto.windSpeed} m/s. Avoid overhead irrigation.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: false,
        recommendation: 'Postpone sprinkler irrigation until wind subsides.',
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
        title: 'Rain Expected',
        message: `${dto.rainfallForecast} mm rainfall forecasted. Consider postponing irrigation.`,
        parcelId: dto.parcelId,
        timestamp: new Date().toISOString(),
        actionRequired: false,
        recommendation: 'Delay irrigation to save water if rainfall is imminent.',
      });
    }

    return alerts;
  }

  async getParcelAlerts(parcelId: string): Promise<AlertResponseDto[]> {
    // In production, fetch from database
    // For now, return cached alerts
    const cacheKey = `alerts:parcel:${parcelId}`;
    return (await this.cacheService.get<AlertResponseDto[]>(cacheKey)) || [];
  }

  async getUserAlerts(userId: string): Promise<AlertResponseDto[]> {
    const cacheKey = `alerts:user:${userId}`;
    return (await this.cacheService.get<AlertResponseDto[]>(cacheKey)) || [];
  }

  async dismissAlert(alertId: string): Promise<{ success: boolean }> {
    // In production, update database
    this.logger.log(`Alert ${alertId} dismissed`);
    return { success: true };
  }
}
