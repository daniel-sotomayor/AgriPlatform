import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CreateTestimonialDto,
  TestimonialsService,
} from './testimonials.service';

@Controller()
export class TestimonialsController {
  constructor(
    private readonly service: TestimonialsService,
    private readonly jwt: JwtService,
  ) {}

  // Público: sin datos privados; `mine` se marca solo si el visitante
  // envía un JWT válido (para poder borrar los propios desde la landing).
  @Get('public/testimonials')
  async listPublic(@Req() req: any) {
    const header: string = req?.headers?.authorization ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    let viewerId: string | null = null;
    if (token) {
      try {
        const payload = await this.jwt.verifyAsync(token);
        viewerId = payload?.sub ?? null;
      } catch {
        viewerId = null;
      }
    }
    return this.service.listPublic(viewerId);
  }

  @Post('testimonials')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 3 } })
  create(@Req() req: any, @Body() dto: CreateTestimonialDto) {
    return this.service.create(req.user.id, dto);
  }

  @Delete('testimonials/:id')
  @UseGuards(JwtAuthGuard)
  remove(@Req() req: any, @Param('id') id: string) {
    return this.service.remove(req.user.id, id);
  }
}
