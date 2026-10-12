import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Body,
  Param,
  Patch,
  Post,
  Query,
  Request,
  Res,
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
  IsBoolean,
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
import type { Response } from 'express';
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

  // Sub-capa del archivo a importar (un .gpkg puede traer varias)
  @IsOptional()
  @IsString()
  @MaxLength(255)
  layer?: string;
}

class UpdateLayerDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsBoolean()
  hidden?: boolean;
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
    summary: 'Confirmar importacion: crea las parcelas de la capa',
    description:
      'Procesa el primer lote (<=5000) de forma sincrona; si quedan features ' +
      'devuelve 200 {status:"importing"} y el resto corre en background ' +
      '(progreso via GET /planning/layers).',
  })
  async confirm(@Param('id') id: string, @Request() req: any, @Body() dto: ConfirmLayerDto) {
    return this.layersService.confirm(req.user.id, id, (dto ?? {}) as ConfirmOptions);
  }

  @Get(':id/preview')
  @ApiOperation({
    summary: 'Preview de una sub-capa del archivo (sin importar)',
    description:
      'Devuelve hasta 200 features de la sub-capa indicada en ?layer= ' +
      '(por defecto la primera). Disponible mientras la capa no se haya importado.',
  })
  async preview(
    @Param('id') id: string,
    @Request() req: any,
    @Query('layer') layer?: string,
  ) {
    return this.layersService.preview(req.user.id, id, layer);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Renombrar capa y/u ocultarla del mapa' })
  async update(@Param('id') id: string, @Request() req: any, @Body() dto: UpdateLayerDto) {
    return this.layersService.update(req.user.id, id, dto ?? {});
  }

  @Get(':id/export')
  @ApiOperation({
    summary: 'Exportar la capa (sus parcelas) como GeoJSON',
    description:
      'FeatureCollection en streaming con geometry + properties de cada ' +
      'parcela; descarga con Content-Disposition.',
  })
  async exportLayer(
    @Param('id') id: string,
    @Request() req: any,
    @Res() res: Response,
  ): Promise<void> {
    // Validacion ANTES de tocar la respuesta: los errores 404/403 siguen
    // manejados por el exception filter de Nest.
    const { filename } = await this.layersService.prepareExport(req.user.id, id);
    res.setHeader('Content-Type', 'application/geo+json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    try {
      for await (const chunk of this.layersService.streamExport(req.user.id, id)) {
        if (res.writableEnded || res.destroyed) return;
        if (!res.write(chunk)) {
          await new Promise<void>((resolve) => res.once('drain', () => resolve()));
        }
      }
    } finally {
      if (!res.writableEnded && !res.destroyed) res.end();
    }
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar capa y sus parcelas importadas' })
  async remove(@Param('id') id: string, @Request() req: any) {
    return this.layersService.remove(req.user.id, id);
  }
}
