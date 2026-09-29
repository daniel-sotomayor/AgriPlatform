import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

// Intento de pago cripto (USDT en BSC → cuenta Binance del propietario).
// Nunca se almacena información de tarjetas ni llaves privadas: sólo la
// dirección pública de destino, el monto y el estado de la transacción.
@Entity('payment_intents')
export class PaymentIntent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'varchar', length: 64 })
  user_id: string;

  // 'pro' | 'business'
  @Column({ type: 'varchar', length: 20 })
  plan: string;

  // Monto con 4 decimales: los decimales únicos evitan colisiones entre pagos
  @Column({ name: 'amount_usd', type: 'numeric', precision: 12, scale: 4 })
  amount_usd: number;

  @Column({ name: 'to_address', type: 'varchar', length: 64 })
  to_address: string;

  @Column({ type: 'varchar', length: 16, default: 'BSC' })
  network: string;

  @Column({ name: 'token_symbol', type: 'varchar', length: 10, default: 'USDT' })
  token_symbol: string;

  // pending | confirmed | expired
  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status: string;

  @Column({ name: 'tx_hash', type: 'varchar', length: 80, nullable: true })
  tx_hash: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expires_at: Date;

  @Column({ name: 'confirmed_at', type: 'timestamptz', nullable: true })
  confirmed_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;
}
