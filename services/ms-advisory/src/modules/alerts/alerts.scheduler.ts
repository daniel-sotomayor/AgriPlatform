import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Parcel } from '../../database/parcel.entity';
import { User } from '../../database/user.entity';
import { Alert } from '../../database/alert.entity';
import { AlertsService } from '../alerts/alerts.service';
import { EmailService } from '../../email/email.service';
import { HttpService } from '../../common/services/http.service';

interface WeatherForAlerts {
  temperature?: number;
  humidity?: number;
  windSpeed?: number;
  precipitation?: number;
  rainfallForecast?: number;
}

/**
 * Cron de alertas automáticas (Fase D2).
 *
 * Cada 6 h (o manualmente vía `runOnce()`): para cada parcela activa con un
 * usuario activo, calcula el centroide, pide el clima a ms-climate, genera las
 * alertas (reutilizando AlertsService.checkAlerts con su dedupe de 6 h) y
 * envía UN email por usuario con las alertas críticas/advertencia nuevas
 * (dedupe por `notified_at`). Así el agricultor recibe avisos de helada/calor
 * sin tener que abrir la app.
 */
@Injectable()
export class AlertsScheduler {
  private readonly logger = new Logger(AlertsScheduler.name);

  constructor(
    private config: ConfigService,
    private httpService: HttpService,
    private alertsService: AlertsService,
    private emailService: EmailService,
    @InjectRepository(Parcel) private parcelsRepo: Repository<Parcel>,
    @InjectRepository(User) private usersRepo: Repository<User>,
  ) {}

  @Cron(CronExpression.EVERY_6_HOURS)
  async handleCron(): Promise<void> {
    if (this.config.get('ALERTS_CRON_ENABLED', 'true') === 'false') {
      this.logger.log('Cron de alertas deshabilitado (ALERTS_CRON_ENABLED=false)');
      return;
    }
    await this.runOnce();
  }

  /** Ejecuta un ciclo completo. Devuelve un resumen (útil para pruebas/manuales). */
  async runOnce(): Promise<{
    parcels: number;
    processed: number;
    failed: number;
    newAlerts: number;
    emailsSent: number;
  }> {
    this.logger.log('Ciclo de alertas automáticas iniciado');

    const parcels = await this.parcelsRepo.find();
    const activeUsers = await this.usersRepo.find({ where: { is_active: true } });
    const userById = new Map(activeUsers.map((u) => [u.id, u]));

    let processed = 0;
    let failed = 0;

    for (const parcel of parcels) {
      const user = userById.get(parcel.user_id);
      if (!user) continue; // usuario inactivo o no existe → no procesar
      try {
        const center = centroid(parcel.geometry);
        if (!center) {
          this.logger.warn(`Parcela ${parcel.id} sin geometría válida; se omite`);
          continue;
        }
        const weather = await this.fetchWeather(center.lat, center.lon);
        if (!weather) continue;
        await this.alertsService.checkAlerts({
          parcelId: parcel.id,
          userId: parcel.user_id,
          ...weather,
        });
        processed += 1;
      } catch (error) {
        failed += 1;
        this.logger.warn(
          `No se pudo procesar la parcela ${parcel.id}: ${(error as Error).message}`,
        );
      }
    }

    // Alertas críticas/warning nuevas (ventana 24 h, notificadas solo una vez)
    // → email. getUnnotifiedAlerts ya filtra notified_at IS NULL + severidad.
    const unnotified = await this.alertsService.getUnnotifiedAlerts();
    const emailsSent = await this.sendAlertEmails(unnotified, userById, parcels);

    this.logger.log(
      `Ciclo completado: ${processed}/${parcels.length} parcelas, ` +
        `${failed} fallos, ${unnotified.length} alertas nuevas, ${emailsSent} emails enviados`,
    );

    return {
      parcels: parcels.length,
      processed,
      failed,
      newAlerts: unnotified.length,
      emailsSent,
    };
  }

  /** Agrupa alertas por usuario y envía UN email por usuario (máx 5 alertas). */
  private async sendAlertEmails(
    alerts: Alert[],
    userById: Map<string, User>,
    parcels: Parcel[],
  ): Promise<number> {
    if (alerts.length === 0) return 0;
    const parcelById = new Map(parcels.map((p) => [p.id, p]));

    const byUser = new Map<string, Alert[]>();
    for (const alert of alerts) {
      if (!alert.user_id) continue;
      const list = byUser.get(alert.user_id) || [];
      list.push(alert);
      byUser.set(alert.user_id, list);
    }

    let sent = 0;
    for (const [userId, userAlerts] of byUser) {
      const user = userById.get(userId);
      if (!user?.email) continue;

      // Un solo email por usuario; si tiene muchas parcelas, agrupa por parcela
      // tomando la primera como título (evita un email por alerta).
      const byParcel = new Map<string, Alert[]>();
      for (const a of userAlerts) {
        if (!a.parcel_id) continue;
        const list = byParcel.get(a.parcel_id) || [];
        list.push(a);
        byParcel.set(a.parcel_id, list);
      }

      const notifiedIds: string[] = [];
      for (const [parcelId, parcelAlerts] of byParcel) {
        const parcel = parcelById.get(parcelId);
        const ok = await this.emailService.sendAlertEmail({
          to: user.email,
          fullName: user.full_name,
          parcelName: parcel?.name || 'tu parcela',
          alerts: parcelAlerts.slice(0, 5).map((a) => ({
            title: a.title,
            message: a.message,
            severity: a.severity,
            recommendation: a.recommendation,
          })),
        });
        if (ok) {
          sent += 1;
          notifiedIds.push(...parcelAlerts.map((a) => a.id));
        }
      }
      // Marca como notificadas solo las que sí se enviaron (si SMTP no está
      // configurado, quedan NULL y se reintentarán en el próximo ciclo).
      await this.alertsService.markNotified(notifiedIds);
    }
    return sent;
  }

  /** Pide clima actual + pronóstico a ms-climate y lo mapea al DTO de alertas. */
  private async fetchWeather(lat: number, lon: number): Promise<WeatherForAlerts | null> {
    const base = this.httpService.getClimateServiceUrl().replace(/\/$/, '');
    try {
      const current = await this.httpService.get<any>(`${base}/api/v1/weather/current`, {
        lat,
        lon,
      });
      const c = current?.current;
      if (!c) return null;

      let rainfallForecast = 0;
      try {
        const forecast = await this.httpService.get<any>(`${base}/api/v1/weather/forecast`, {
          lat,
          lon,
          days: 2,
        });
        rainfallForecast =
          forecast?.forecasts?.[1]?.precipitation_mm ??
          forecast?.forecasts?.[0]?.precipitation_mm ??
          0;
      } catch {
        // el pronóstico es opcional; si falla, la alerta solo usa el actual
      }

      return {
        temperature: c.temperature_2m,
        humidity: c.humidity_2m,
        windSpeed: c.wind_speed_2m,
        precipitation: c.precipitation_mm,
        rainfallForecast,
      };
    } catch (error) {
      this.logger.warn(
        `No se pudo obtener clima para (${lat},${lon}): ${(error as Error).message}`,
      );
      return null;
    }
  }
}

/**
 * Centroide simple de un GeoJSON Polygon/MultiPolygon (promedio de los vértices
 * del anillo exterior, ignorando el punto de cierre duplicado).
 */
export function centroid(geometry: any): { lat: number; lon: number } | null {
  try {
    if (!geometry) return null;
    let ring: number[][] | null = null;
    if (geometry.type === 'Polygon') {
      ring = geometry.coordinates?.[0];
    } else if (geometry.type === 'MultiPolygon') {
      ring = geometry.coordinates?.[0]?.[0];
    }
    if (!ring || ring.length === 0) return null;

    // el último punto del anillo suele repetir al primero → exclúyelo
    const points =
      ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
        ? ring.slice(0, -1)
        : ring;

    let lon = 0;
    let lat = 0;
    for (const p of points) {
      lon += p[0];
      lat += p[1];
    }
    return { lat: lat / points.length, lon: lon / points.length };
  } catch {
    return null;
  }
}
