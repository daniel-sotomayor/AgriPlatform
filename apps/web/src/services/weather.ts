import axios from 'axios';

const OPEN_METEO = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING = 'https://geocoding-api.open-meteo.com/v1/search';

export interface CurrentWeather {
  temperature: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  cloudCover: number;
  pressure: number;
  apparentTemperature: number;
  isDay: boolean;
  weatherCode: number;
  weatherDescription: string;
}

export interface DailyForecast {
  date: string;
  tempMax: number;
  tempMin: number;
  precipitation: number;
  precipitationProbability: number;
  windSpeed: number;
  humidity: number;
  uvIndex: number;
  weatherCode: number;
  weatherDescription: string;
}

export interface HourlyForecast {
  time: string;
  temperature: number;
  humidity: number;
  precipitation: number;
  windSpeed: number;
  weatherCode: number;
  weatherDescription: string;
}

export interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

const WEATHER_CODES: Record<number, string> = {
  0: 'Despejado',
  1: 'Principalmente despejado',
  2: 'Parcialmente nublado',
  3: 'Nublado',
  45: 'Niebla',
  48: 'Niebla con escarcha',
  51: 'Llovizna ligera',
  53: 'Llovizna moderada',
  55: 'Llovizna densa',
  56: 'Llovizna helada ligera',
  57: 'Llovizna helada densa',
  61: 'Lluvia ligera',
  63: 'Lluvia moderada',
  65: 'Lluvia intensa',
  66: 'Lluvia helada ligera',
  67: 'Lluvia helada intensa',
  71: 'Nieve ligera',
  73: 'Nieve moderada',
  75: 'Nieve intensa',
  77: 'Granos de nieve',
  80: 'Chubascos ligeros',
  81: 'Chubascos moderados',
  82: 'Chubascos violentos',
  85: 'Chubascos de nieve ligeros',
  86: 'Chubascos de nieve intensos',
  95: 'Tormenta eléctrica',
  96: 'Tormenta con granizo ligero',
  99: 'Tormenta con granizo intenso',
};

export function getWeatherDescription(code: number): string {
  return WEATHER_CODES[code] || 'Desconocido';
}

export function getWeatherIcon(code: number, isDay: boolean = true): string {
  if (code === 0) return isDay ? '☀️' : '🌙';
  if (code === 1 || code === 2) return isDay ? '🌤️' : '☁️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 57) return '🌧️';
  if (code >= 61 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '🌨️';
  if (code >= 80 && code <= 82) return '⛈️';
  if (code >= 85 && code <= 86) return '🌨️';
  if (code >= 95) return '⛈️';
  return '🌤️';
}

export const weatherAPI = {
  getCurrent: async (lat: number, lon: number): Promise<CurrentWeather> => {
    const { data } = await axios.get(OPEN_METEO, {
      params: {
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,is_day',
        timezone: 'auto',
      },
    });
    const c = data.current;
    return {
      temperature: c.temperature_2m,
      humidity: c.relative_humidity_2m,
      windSpeed: c.wind_speed_10m,
      precipitation: c.precipitation,
      cloudCover: c.cloud_cover,
      pressure: c.pressure_msl,
      apparentTemperature: c.apparent_temperature,
      isDay: c.is_day === 1,
      weatherCode: c.weather_code,
      weatherDescription: getWeatherDescription(c.weather_code),
    };
  },

  getForecast: async (lat: number, lon: number, days: number = 7): Promise<DailyForecast[]> => {
    const { data } = await axios.get(OPEN_METEO, {
      params: {
        latitude: lat,
        longitude: lon,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_mean,uv_index_max',
        forecast_days: days,
        timezone: 'auto',
      },
    });
    const d = data.daily;
    return d.time.map((date: string, i: number) => ({
      date,
      tempMax: d.temperature_2m_max[i],
      tempMin: d.temperature_2m_min[i],
      precipitation: d.precipitation_sum[i],
      precipitationProbability: d.precipitation_probability_max[i],
      windSpeed: d.wind_speed_10m_max[i],
      humidity: d.relative_humidity_2m_mean[i],
      uvIndex: d.uv_index_max[i],
      weatherCode: d.weather_code[i],
      weatherDescription: getWeatherDescription(d.weather_code[i]),
    }));
  },

  getHourly: async (lat: number, lon: number): Promise<HourlyForecast[]> => {
    const { data } = await axios.get(OPEN_METEO, {
      params: {
        latitude: lat,
        longitude: lon,
        hourly: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code',
        forecast_days: 2,
        timezone: 'auto',
      },
    });
    const h = data.hourly;
    const now = new Date().toISOString().slice(0, 13);
    return h.time
      .map((time: string, i: number) => ({
        time,
        temperature: h.temperature_2m[i],
        humidity: h.relative_humidity_2m[i],
        precipitation: h.precipitation[i],
        windSpeed: h.wind_speed_10m[i],
        weatherCode: h.weather_code[i],
        weatherDescription: getWeatherDescription(h.weather_code[i]),
      }))
      .filter((h: HourlyForecast) => h.time >= now)
      .slice(0, 24);
  },

  searchCity: async (query: string): Promise<GeocodingResult[]> => {
    const { data } = await axios.get(GEOCODING, {
      params: { name: query, count: 5, language: 'es', format: 'json' },
    });
    return data.results || [];
  },
};
