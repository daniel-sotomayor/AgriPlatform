import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsArray, Min, Max } from 'class-validator';

export class IrrigationRecommendationDto {
  @ApiProperty({ description: 'Parcel identifier' })
  @IsString()
  parcelId: string;

  @ApiProperty({ description: 'Crop identifier (e.g., maiz, arroz)' })
  @IsString()
  cropId: string;

  @ApiProperty({ description: 'Day in growth cycle', required: false })
  @IsOptional()
  @IsNumber()
  dayOfCycle?: number;

  @ApiProperty({ description: 'Mean temperature (°C)' })
  @IsNumber()
  @Min(-20)
  @Max(60)
  temperature: number;

  @ApiProperty({ description: 'Relative humidity (%)' })
  @IsNumber()
  @Min(0)
  @Max(100)
  humidity: number;

  @ApiProperty({ description: 'Solar radiation (MJ/m2/day)' })
  @IsNumber()
  @Min(0)
  @Max(40)
  solarRadiation: number;

  @ApiProperty({ description: 'Wind speed (m/s)' })
  @IsNumber()
  @Min(0)
  @Max(50)
  windSpeed: number;

  @ApiProperty({ description: 'Altitude (m)', required: false })
  @IsOptional()
  @IsNumber()
  altitude?: number;

  @ApiProperty({ description: 'Field capacity (%)', required: false })
  @IsOptional()
  @IsNumber()
  fieldCapacity?: number;

  @ApiProperty({ description: 'Wilting point (%)', required: false })
  @IsOptional()
  @IsNumber()
  wiltingPoint?: number;

  @ApiProperty({ description: 'Current soil moisture (%)', required: false })
  @IsOptional()
  @IsNumber()
  currentMoisture?: number;

  @ApiProperty({ description: 'Root depth (m)', required: false })
  @IsOptional()
  @IsNumber()
  rootDepth?: number;

  @ApiProperty({ description: 'Irrigation method', required: false })
  @IsOptional()
  @IsString()
  irrigationMethod?: string;

  @ApiProperty({ description: 'Rainfall forecast (mm/day)', required: false })
  @IsOptional()
  @IsArray()
  rainfallForecast?: number[];
}
