import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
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
  @ApiOperation({
    summary: 'Get parcels for current user',
    description:
      'Sin parámetros devuelve el array completo (contrato histórico). ' +
      'Con ?page= y/o ?limit= pagina (limit máximo 200) y devuelve ' +
      '{ items, total, page, limit, pages }.',
  })
  @ApiResponse({ status: 200, description: 'Parcels retrieved' })
  async findAll(
    @Request() req: any,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const options: { page?: number; limit?: number } = {};
    if (page !== undefined) {
      const p = parseInt(page, 10);
      options.page = Number.isNaN(p) ? 1 : p;
    }
    if (limit !== undefined) {
      const l = parseInt(limit, 10);
      options.limit = Number.isNaN(l) ? 50 : l;
    }
    return this.parcelsService.findAllByUser(req.user.id, options);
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
