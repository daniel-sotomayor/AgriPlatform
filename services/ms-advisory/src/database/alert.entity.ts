import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('alerts')
export class Alert {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64, nullable: true })
  user_id: string | null;

  @Index()
  @Column({ name: 'parcel_id', type: 'varchar', length: 64, nullable: true })
  parcel_id: string | null;

  @Column({ type: 'varchar', length: 100 })
  type: string;

  @Column({ type: 'varchar', length: 20, default: 'info' })
  severity: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ type: 'text', nullable: true })
  recommendation: string | null;

  @Column({ name: 'action_required', type: 'boolean', default: false })
  action_required: boolean;

  @Column({ name: 'is_read', type: 'boolean', default: false })
  is_read: boolean;

  @Column({ name: 'is_dismissed', type: 'boolean', default: false })
  is_dismissed: boolean;

  // Momento en que se envió el email de esta alerta (null = aún no notificada).
  // El cron usa esto como fuente de verdad para no reenviar la misma alerta.
  @Column({ name: 'notified_at', type: 'timestamptz', nullable: true })
  notified_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;
}
