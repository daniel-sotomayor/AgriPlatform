import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Testimonial } from '../database/testimonial.entity';

export interface CreateTestimonialDto {
  content?: string;
  rating?: number;
  is_anonymous?: boolean;
  author_name?: string;
}

const MAX_PER_USER = 3;
const MIN_CONTENT = 10;
const MAX_CONTENT = 600;

@Injectable()
export class TestimonialsService {
  constructor(
    @InjectRepository(Testimonial)
    private readonly repo: Repository<Testimonial>,
  ) {}

  async create(userId: string, dto: CreateTestimonialDto) {
    const content = (dto.content ?? '').trim();
    if (content.length < MIN_CONTENT || content.length > MAX_CONTENT) {
      throw new BadRequestException(
        `El testimonio debe tener entre ${MIN_CONTENT} y ${MAX_CONTENT} caracteres`,
      );
    }
    if (!Number.isInteger(dto.rating) || dto.rating! < 1 || dto.rating! > 10) {
      throw new BadRequestException('La calificación debe estar entre 1 y 10');
    }
    const count = await this.repo.count({ where: { user_id: userId } });
    if (count >= MAX_PER_USER) {
      throw new BadRequestException(
        `Puedes publicar hasta ${MAX_PER_USER} testimonios`,
      );
    }
    const authorName = dto.is_anonymous
      ? null
      : ((dto.author_name ?? '').trim().slice(0, 120) || null);
    const saved = await this.repo.save(
      this.repo.create({
        user_id: userId,
        rating: dto.rating!,
        content,
        is_anonymous: !!dto.is_anonymous,
        author_name: authorName,
      }),
    );
    return {
      id: saved.id,
      rating: saved.rating,
      content: saved.content,
      is_anonymous: saved.is_anonymous,
      author_name: saved.author_name,
      created_at: saved.created_at,
    };
  }

  async listPublic(viewerId: string | null) {
    const rows = await this.repo.find({
      order: { created_at: 'DESC' },
      take: 30,
    });
    return rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      content: r.content,
      is_anonymous: r.is_anonymous,
      author_name: r.is_anonymous ? null : r.author_name,
      created_at: r.created_at,
      mine: viewerId != null && r.user_id === viewerId,
    }));
  }

  async remove(userId: string, id: string) {
    const row = await this.repo.findOne({ where: { id, user_id: userId } });
    if (!row) throw new NotFoundException('Testimonio no encontrado');
    await this.repo.delete({ id, user_id: userId });
    return { deleted: true };
  }
}
