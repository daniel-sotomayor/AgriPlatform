import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('testimonials')
export class Testimonial {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  @Column({ name: 'author_name', type: 'varchar', length: 120, nullable: true })
  author_name: string | null;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text' })
  content: string;

  @Column({ name: 'is_anonymous', type: 'boolean', default: false })
  is_anonymous: boolean;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;
}
