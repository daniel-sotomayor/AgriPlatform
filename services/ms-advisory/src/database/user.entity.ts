import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

// Lectura sola de la tabla `users` (dueño: api-gateway). El cron solo necesita
// id, email, nombre y si está activo/verificado para enviar alertas por correo.
// NO se escribe desde aquí (evita que synchronize de advisory toque users).
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ name: 'full_name', type: 'varchar', length: 255 })
  full_name: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  is_active: boolean;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  email_verified: boolean;
}
