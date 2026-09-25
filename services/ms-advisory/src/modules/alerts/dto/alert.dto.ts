import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, Min } from 'class-validator';

export class AlertCheckDto {
  @ApiProperty({ description: 'Parcel identifier' })
  @IsString()
  parcelId: string;

  @ApiPropertyOptional({ description: 'User identifier' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ description: 'Current soil moisture (%)' })
  @IsOptional()
  @IsNumber()
  soilMoisture?: number;

  @ApiPropertyOptional({ description: 'Field capacity (%)' })
  @IsOptional()
  @IsNumber()
  fieldCapacity?: number;

  @ApiPropertyOptional({ description: 'Wilting point (%)' })
  @IsOptional()
  @IsNumber()
  wiltingPoint?: number;

  @ApiPropertyOptional({ description: 'Temperature (°C)' })
  @IsOptional()
  @IsNumber()
  temperature?: number;

  @ApiPropertyOptional({ description: 'Wind speed (m/s)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  windSpeed?: number;

  @ApiPropertyOptional({ description: 'Current river flow (cfs)' })
  @IsOptional()
  @IsNumber()
  riverFlowCfs?: number;

  @ApiPropertyOptional({ description: 'Historical mean flow (cfs)' })
  @IsOptional()
  @IsNumber()
  historicalMeanFlowCfs?: number;

  @ApiPropertyOptional({ description: 'Rainfall forecast (mm)' })
  @IsOptional()
  @IsNumber()
  rainfallForecast?: number;

  @ApiPropertyOptional({ description: 'Relative humidity (%)' })
  @IsOptional()
  @IsNumber()
  humidity?: number;

  @ApiPropertyOptional({ description: 'Current precipitation in last 24h (mm)' })
  @IsOptional()
  @IsNumber()
  precipitation?: number;
}

export class AlertResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  severity: 'info' | 'warning' | 'critical';

  @ApiProperty()
  title: string;

  @ApiProperty()
  message: string;

  @ApiProperty()
  parcelId: string;

  @ApiProperty()
  timestamp: string;

  @ApiProperty()
  actionRequired: boolean;

  @ApiProperty()
  recommendation: string;
}
