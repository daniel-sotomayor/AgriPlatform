import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';

@Injectable()
export class HttpService {
  private readonly logger = new Logger(HttpService.name);
  private readonly axiosInstance: AxiosInstance;

  constructor(private configService: ConfigService) {
    this.axiosInstance = axios.create({
      timeout: 30000,
    });
  }

  async get<T>(url: string, params?: any): Promise<T> {
    try {
      const response = await this.axiosInstance.get(url, { params });
      return response.data;
    } catch (error) {
      this.logger.error(`HTTP GET error: ${url}`, error.message);
      throw error;
    }
  }

  async post<T>(url: string, data: any): Promise<T> {
    try {
      const response = await this.axiosInstance.post(url, data);
      return response.data;
    } catch (error) {
      this.logger.error(`HTTP POST error: ${url}`, error.message);
      throw error;
    }
  }

  getClimateServiceUrl(): string {
    return this.configService.get('CLIMATE_SERVICE_URL', 'http://localhost:8001');
  }

  getEvapotranspirationServiceUrl(): string {
    return this.configService.get('ET_SERVICE_URL', 'http://localhost:8011');
  }

  getHydrologyServiceUrl(): string {
    return this.configService.get('HYDROLOGY_SERVICE_URL', 'http://localhost:8004');
  }
}
