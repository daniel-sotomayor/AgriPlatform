import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Único declarado solo en @Column (unique: true). El @Index({unique:true})
  // anterior creaba un segundo índice redundante con el mismo criterio.
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255, nullable: true })
  password_hash: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 255 })
  full_name: string;

  @Column({ type: 'varchar', length: 50, default: 'farmer' })
  role: string;

  @Column({ name: 'google_id', type: 'varchar', length: 64, nullable: true, unique: true })
  google_id: string | null;

  @Column({ name: 'phone', type: 'varchar', length: 30, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 20, default: 'free' })
  plan: string;

  // Vencimiento de la suscripción (30 días tras confirmar un pago cripto).
  // Si vence, el usuario vuelve a 'free' automáticamente en validateUser().
  @Column({ name: 'plan_expires_at', type: 'timestamptz', nullable: true })
  plan_expires_at: Date | null;

  @Column({ type: 'varchar', length: 512, nullable: true })
  avatar: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  is_active: boolean;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  email_verified: boolean;

  // Token aleatorio de verificación de correo (caduca en 24 h).
  // Se limpia al verificar (o al regenerar uno nuevo).
  @Column({ name: 'verification_token', type: 'varchar', length: 128, nullable: true })
  verification_token: string | null;

  @Column({ name: 'verification_expires_at', type: 'timestamptz', nullable: true })
  verification_expires_at: Date | null;

  // Token aleatorio de restablecimiento de contraseña (caduca en 1 h).
  @Column({ name: 'reset_token', type: 'varchar', length: 128, nullable: true })
  reset_token: string | null;

  @Column({ name: 'reset_expires_at', type: 'timestamptz', nullable: true })
  reset_expires_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;
}
