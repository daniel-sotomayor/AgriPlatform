export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'farmer' | 'government' | 'researcher' | 'admin';
  phone?: string;
  locale?: string;
  has_password?: boolean;
  plan?: string;
  plan_expires_at?: string | null;
  email_verified?: boolean;
}

export interface Parcel {
  id: string;
  user_id: string;
  name: string;
  geometry: GeoJSON.Polygon;
  area_ha: number;
  crop_id: string;
  soil_type?: string;
  irrigation_method?: string;
  planting_date?: string;
  created_at: string;
  updated_at: string;
  // G7: origen (importada de una capa GIS) y atributos originales
  layer_id?: string | null;
  layer_name?: string | null;
  properties?: Record<string, any> | null;
}

export interface Crop {
  crop_id: string;
  name: string;
  kc_initial: number;
  kc_mid: number;
  kc_late: number;
  cycle_days: number;
}

export interface WeatherData {
  temperature: number;
  humidity: number;
  solar_radiation: number;
  wind_speed: number;
  precipitation: number;
  date: string;
}

export interface ET0Result {
  et0_mm_day: number;
  inputs: Record<string, number>;
  intermediate: Record<string, number>;
  method: string;
}

export interface ETcResult {
  etc_mm_day: number;
  et0_mm_day: number;
  kc: number;
  ke: number;
  method: string;
}

export interface IrrigationScheduleDay {
  day: number;
  etc_mm: number;
  rainfall_mm: number;
  soil_moisture_mm: number;
  depletion_mm: number;
  irrigation_needed: boolean;
  irrigation_mm: number;
  irrigation_liters_ha: number;
}

export interface IrrigationSchedule {
  schedule: IrrigationScheduleDay[];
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
}

export interface Alert {
  id: string;
  type: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  parcel_id?: string;
  timestamp: string;
  action_required: boolean;
  recommendation: string;
}

export interface RiverFlowStatistics {
  site_id: string;
  site_name: string;
  count: number;
  mean_cfs: number;
  median_cfs: number;
  std_cfs: number;
  min_cfs: number;
  max_cfs: number;
  percentiles: Record<string, number>;
}

export interface IrrigationClassification {
  current_flow_cfs: number;
  mean_flow_cfs: number;
  ratio_to_mean: number;
  status: 'Abundant' | 'Normal' | 'Below Normal' | 'Low' | 'Critical';
  irrigation_availability: string;
  restriction_level: number;
  recommendation: string;
}
