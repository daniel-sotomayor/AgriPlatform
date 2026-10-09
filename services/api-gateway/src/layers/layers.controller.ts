import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Body,
  Param,
  Post,
  Request,
  UnsupportedMediaTypeException,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
// MulterOptions no se re-exporta desde la raíz del paquete (interfaces/index
// solo exporta files-upload-module.interface): import profundo soportado.
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import * as os from 'node:os';
import * as path from 'node:path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PlanGuard, RequirePlan } from '../auth/plan.guard';
import { LayersService, SUPPORTED_EXTENSIONS, ConfirmOptions } from './layers.service';

// Límite del parser de multer: se lee de process.env al cargar el módulo
// (en Render las env vars de plataforma ya existen; en local el servicio
// re-valida con ConfigService en LayersService.upload, que sí ve .env).
const MAX_FILE_MB = Math.max(1, Number(process.env.LAYER_MAX_FILE_MB || 512));

const multerOptions: MulterOptions = {
  storage: diskStorage({
    destination: os.tmpdir(),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `layer-${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      cb(
        new UnsupportedMediaTypeException(
          `Formato no soportado: ${ext || '(sin extensión)'}. Use ${SUPPORTED_EXTENSIONS.join(', ')}`,
        ),
        false,
      );
      return;
    }
    cb(null, true);
  },
};

class ConfirmLayerDto {
  // Máximo de polígonos a importar (se recorta a LAYER_MAX_FEATURES)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  limit?: number;

  // Atributo del feature a usar como nombre de parcela (opcional)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name_field?: string;

  // Prefijo forzado para los nombres ("Lote" → "Lote 1", "Lote 2", ...)
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name_prefix?: string;
}

@ApiTags('planning-layers')
@ApiBearerAuth()
@Controller('planning/layers')
@UseGuards(JwtAuthGuard, PlanGuard)
@RequirePlan('business')
export class LayersController {
  constructor(private readonly layersService: LayersService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', multerOptions))
  @ApiOperation({
    summary: 'Subir capa GIS (.gpkg/.geojson/.zip) para el Plan Territorial',
    description:
      'Parsea el archivo con ms-gis y devuelve metadata + preview GeoJSON. ' +
      'Requiere plan business. El archivo NO se importa hasta /confirm.',
  })
  @ApiResponse({ status: 201, description: 'Capa parseada (preview lista)' })
  @ApiResponse({ status: 403, description: 'PLAN_REQUIRED (plan libre/pro)' })
  async upload(@Request() req: any, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Falta el archivo (campo "file")');
    return this.layersService.upload(req.user.id, {
      path: file.path,
      originalname: file.originalname,
      size: file.size,
    });
  }

  @Get()
  @ApiOperation({ summary: 'Listar capas subidas por el usuario' })
  async list(@Request() req: any) {
    const items = await this.layersService.list(req.user.id);
    return { items };
  }

  @Post(':id/confirm')
  @ApiOperation({
    summary: 'Confirmar importación: crea las parcelas de la capa',
    description: 'Exporta hasta `limit` polígonos desde ms-gis y los crea en bulk.',
  })
  async confirm(@Param('id') id: string, @Request() req: any, @Body() dto: ConfirmLayerDto) {
    return this.layersService.confirm(req.user.id, id, (dto ?? {}) as ConfirmOptions);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar capa y sus parcelas importadas' })
  async remove(@Param('id') id: string, @Request() req: any) {
    return this.layersService.remove(req.user.id, id);
  }
}
