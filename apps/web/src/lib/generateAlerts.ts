import { CurrentWeather, DailyForecast } from '@/services/weather';
import { Alert } from '@/types';

export function generateAlerts(
  weather: CurrentWeather,
  forecast: DailyForecast[],
  parcels: any[]
): Alert[] {
  const alerts: Alert[] = [];
  const now = new Date().toISOString();

  if (weather.temperature > 35) {
    alerts.push({
      id: `heat-${Date.now()}`,
      type: 'heat_stress',
      severity: 'critical',
      title: '🌡️ Estrés por Calor Extremo',
      message: `Temperatura actual: ${Math.round(weather.temperature)}°C. Riesgo alto de estrés térmico en cultivos.`,
      timestamp: now,
      action_required: true,
      recommendation:
        'Aumentar riego, usar sombra temporal si es posible, regar temprano en la mañana o tarde en la noche.',
    });
  } else if (weather.temperature > 30) {
    alerts.push({
      id: `heat-${Date.now()}`,
      type: 'heat_warning',
      severity: 'warning',
      title: '🌡️ Temperatura Elevada',
      message: `Temperatura actual: ${Math.round(weather.temperature)}°C. Monitorear cultivos sensibles.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Verificar humedad del suelo y considerar riego adicional.',
    });
  }

  if (weather.temperature < 2) {
    alerts.push({
      id: `frost-${Date.now()}`,
      type: 'frost_risk',
      severity: 'critical',
      title: '❄️ Riesgo de Helada',
      message: `Temperatura actual: ${Math.round(weather.temperature)}°C. Riesgo de helada en cultivos.`,
      timestamp: now,
      action_required: true,
      recommendation:
        'Proteger cultivos sensibles, considerar riego por aspersión para formar capa de hielo protectora.',
    });
  }

  if (weather.windSpeed > 40) {
    alerts.push({
      id: `wind-${Date.now()}`,
      type: 'high_wind',
      severity: 'warning',
      title: '💨 Viento Fuerte',
      message: `Velocidad del viento: ${Math.round(weather.windSpeed)} km/h. Riesgo de daño en cultivos.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Posponer aplicaciones de pesticidas, verificar soportes de cultivos altos.',
    });
  }

  if (weather.windSpeed > 60) {
    alerts.push({
      id: `wind-critical-${Date.now()}`,
      type: 'wind_critical',
      severity: 'critical',
      title: '💨 Viento Severo',
      message: `Velocidad del viento: ${Math.round(weather.windSpeed)} km/h. Riesgo alto de daño estructural.`,
      timestamp: now,
      action_required: true,
      recommendation: 'Suspender actividades agrícolas, asegurar estructuras y cultivos altos.',
    });
  }

  if (weather.precipitation > 20) {
    alerts.push({
      id: `rain-${Date.now()}`,
      type: 'heavy_rain',
      severity: 'warning',
      title: '🌧️ Lluvia Intensa',
      message: `Precipitación actual: ${weather.precipitation} mm. Posible encharcamiento.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Verificar drenaje de parcelas, posponer riego programado.',
    });
  }

  const rainTomorrow = forecast.length > 1 ? forecast[1].precipitation : 0;
  if (rainTomorrow > 10) {
    alerts.push({
      id: `rain-tomorrow-${Date.now()}`,
      type: 'rain_expected',
      severity: 'info',
      title: '🌧️ Lluvia Esperada Mañana',
      message: `Se esperan ${rainTomorrow} mm de lluvia mañana. Considere posponer riego.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Posponer riego programado para mañana, la lluvia cubrirá necesidades hídricas.',
    });
  }

  if (weather.humidity < 30) {
    alerts.push({
      id: `low-humidity-${Date.now()}`,
      type: 'low_humidity',
      severity: 'warning',
      title: '🏜️ Baja Humedad Ambiental',
      message: `Humedad relativa: ${weather.humidity}%. Riesgo de estrés hídrico.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Aumentar frecuencia de riego, considerar riego por aspersión para humidificar.',
    });
  }

  const maxUv = forecast.length > 0 ? Math.max(...forecast.map((d) => d.uvIndex)) : 0;
  if (maxUv >= 8) {
    alerts.push({
      id: `uv-${Date.now()}`,
      type: 'high_uv',
      severity: 'warning',
      title: '☀️ Radiación UV Extrema',
      message: `Índice UV máximo esperado: ${maxUv}. Riesgo de quemadura solar en plantas jóvenes.`,
      timestamp: now,
      action_required: false,
      recommendation: 'Proporcionar sombra a plántulas jóvenes, evitar trasplantes en horas pico.',
    });
  }

  if (parcels.length === 0) {
    alerts.push({
      id: `no-parcels-${Date.now()}`,
      type: 'setup',
      severity: 'info',
      title: '📋 Crea tu Primera Parcela',
      message: 'No tienes parcelas registradas. Crea una para comenzar a monitorear.',
      timestamp: now,
      action_required: true,
      recommendation: 'Ve a la sección de Parcelas y crea tu primera parcela.',
    });
  }

  return alerts;
}
