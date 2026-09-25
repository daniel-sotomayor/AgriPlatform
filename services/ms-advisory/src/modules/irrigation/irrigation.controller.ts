import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IrrigationService } from './irrigation.service';
import { IrrigationRecommendationDto } from './dto/irrigation-recommendation.dto';

@ApiTags('irrigation')
@Controller('api/v1/irrigation')
export class IrrigationController {
  constructor(private readonly irrigationService: IrrigationService) {}

  @Post('recommendation')
  @ApiOperation({ summary: 'Get irrigation recommendation for a parcel' })
  async getRecommendation(@Body() dto: IrrigationRecommendationDto) {
    return this.irrigationService.getRecommendation(dto);
  }

  @Get('crops')
  @ApiOperation({ summary: 'List available crops with water requirements' })
  async getCrops() {
    return this.irrigationService.getCrops();
  }

  @Get('crops/:cropId')
  @ApiOperation({ summary: 'Get crop water requirements' })
  async getCropWaterRequirements(@Param('cropId') cropId: string) {
    return this.irrigationService.getCropWaterRequirements(cropId);
  }

  @Get('methods')
  @ApiOperation({ summary: 'Get irrigation methods and efficiencies' })
  async getIrrigationMethods() {
    return this.irrigationService.getIrrigationMethods();
  }
}
