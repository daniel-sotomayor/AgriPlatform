import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ParcelsService, CreateParcelDto } from './parcels.service';

@ApiTags('parcels')
@Controller('parcels')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ParcelsController {
  constructor(private parcelsService: ParcelsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new parcel' })
  @ApiResponse({ status: 201, description: 'Parcel created' })
  async create(@Request() req: any, @Body() dto: CreateParcelDto) {
    return this.parcelsService.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all parcels for current user' })
  @ApiResponse({ status: 200, description: 'Parcels retrieved' })
  async findAll(@Request() req: any) {
    return this.parcelsService.findAllByUser(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get parcel by ID' })
  @ApiResponse({ status: 200, description: 'Parcel retrieved' })
  @ApiResponse({ status: 404, description: 'Parcel not found' })
  async findOne(@Param('id') id: string, @Request() req: any) {
    return this.parcelsService.findOne(id, req.user.id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update parcel' })
  @ApiResponse({ status: 200, description: 'Parcel updated' })
  @ApiResponse({ status: 404, description: 'Parcel not found' })
  async update(
    @Param('id') id: string,
    @Request() req: any,
    @Body() dto: Partial<CreateParcelDto>,
  ) {
    return this.parcelsService.update(id, req.user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete parcel' })
  @ApiResponse({ status: 200, description: 'Parcel deleted' })
  @ApiResponse({ status: 404, description: 'Parcel not found' })
  async remove(@Param('id') id: string, @Request() req: any) {
    await this.parcelsService.delete(id, req.user.id);
    return { message: 'Parcel deleted successfully' };
  }
}
