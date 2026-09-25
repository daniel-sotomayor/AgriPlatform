import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '../../common/services/http.service';
import { CacheService } from '../../common/services/cache.service';
import { IrrigationRecommendationDto } from './dto/irrigation-recommendation.dto';

interface Et0Response {
  et0_mm_day: number;
  cached?: boolean;
}

interface KcResponse {
  kc: number;
  stage?: string;
}

interface EtcResponse {
  etc_mm_day: number;
  et0_mm_day: number;
  kc: number;
}

interface ScheduleResponse {
  schedule: any[];
  summary: {
    total_days: number;
    irrigation_days: number;
    total_etc_mm: number;
    total_rainfall_mm: number;
    total_irrigation_mm: number;
    total_irrigation_m3_ha: number;
    total_irrigation_liters_ha: number;
    application_efficiency: number;
    irrigation_method: string;
  };
  cached?: boolean;
}

@Injectable()
export class IrrigationService {
  private readonly logger = new Logger(IrrigationService.name);

  constructor(
    private httpService: HttpService,
    private cacheService: CacheService,
  ) {}

  async getRecommendation(dto: IrrigationRecommendationDto) {
    this.logger.log(`Getting irrigation recommendation for parcel ${dto.parcelId}`);

    // 1. Get ET0 from climate data
    const et0Data = await this.httpService.post<Et0Response>(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/et0`,
      {
        temperature: dto.temperature,
        humidity: dto.humidity,
        solar_radiation: dto.solarRadiation,
        wind_speed: dto.windSpeed,
        altitude_m: dto.altitude,
      }
    );

    // 2. Get crop Kc
    const kcData = await this.httpService.get<KcResponse>(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/crops/${dto.cropId}/kc`,
      { day_of_cycle: dto.dayOfCycle }
    );

    // 3. Calculate ETc
    const etcData = await this.httpService.post<EtcResponse>(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/etc`,
      {
        et0: et0Data.et0_mm_day,
        kc: kcData.kc,
      }
    );

    // 4. Generate irrigation schedule
    const scheduleData = await this.httpService.post<ScheduleResponse>(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/irrigation/schedule`,
      {
        crop_id: dto.cropId,
        etc_daily: [etcData.etc_mm_day],
        rainfall_forecast: dto.rainfallForecast || [0],
        field_capacity: dto.fieldCapacity,
        wilting_point: dto.wiltingPoint,
        current_moisture: dto.currentMoisture,
        root_depth_m: dto.rootDepth || 1.0,
        irrigation_method: dto.irrigationMethod || 'drip',
      }
    );

    // 5. Compile recommendation
    return {
      parcelId: dto.parcelId,
      cropId: dto.cropId,
      timestamp: new Date().toISOString(),
      et0: et0Data.et0_mm_day,
      kc: kcData.kc,
      etc: etcData.etc_mm_day,
      schedule: scheduleData.schedule,
      summary: scheduleData.summary,
      recommendation: this.generateRecommendationText(scheduleData),
    };
  }

  private generateRecommendationText(scheduleData: ScheduleResponse): string {
    const { summary } = scheduleData;

    if (summary.irrigation_days === 0) {
      return 'No irrigation needed in the forecast period. Rainfall should be sufficient.';
    }

    return `Irrigation recommended for ${summary.irrigation_days} of ${summary.total_days} days. ` +
           `Total water requirement: ${summary.total_irrigation_mm} mm ` +
           `(${summary.total_irrigation_m3_ha} m³/ha). ` +
           `Method: ${summary.irrigation_method} (${(summary.application_efficiency * 100).toFixed(0)}% efficiency).`;
  }

  async getCrops() {
    return this.httpService.get(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/crops`
    );
  }

  async getCropWaterRequirements(cropId: string) {
    return this.httpService.get(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/crops/${cropId}/kc`
    );
  }

  async getIrrigationMethods() {
    return this.httpService.get(
      `${this.httpService.getEvapotranspirationServiceUrl()}/api/v1/irrigation/efficiency`
    );
  }
}
