import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

// Modo demo: aquí NUNCA se almacena el PAN completo ni el CVV, sólo la
// marca, los últimos 4 dígitos y la fecha de vencimiento.
@Entity('payment_methods')
export class PaymentMethod {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  @Column({ type: 'varchar', length: 32 })
  brand: string;

  @Column({ name: 'last4', type: 'varchar', length: 4 })
  last4: string;

  @Column({ name: 'exp_month', type: 'int' })
  exp_month: number;

  @Column({ name: 'exp_year', type: 'int' })
  exp_year: number;

  @Column({ type: 'varchar', length: 128, default: 'Titular' })
  holder: string;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  is_default: boolean;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;
}
