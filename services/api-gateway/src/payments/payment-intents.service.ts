import {
  Injectable,
  BadRequestException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentIntent } from './payment-intent.entity';
import { BscVerifierService } from './bsc-verifier.service';
import { User } from '../database/user.entity';

export type IntentStatus = 'pending' | 'confirmed' | 'expired';

const PLAN_AMOUNTS: Record<string, number> = { pro: 9, business: 29 };
const INTENT_TTL_MS = 60 * 60 * 1000; // 60 minutos para pagar
const SUBSCRIPTION_MS = 30 * 24 * 60 * 60 * 1000; // 30 días de suscripción

// Dirección usada cuando no hay RECEIVE_WALLET_ADDRESS configurada (modo demo)
const DEMO_ADDRESS = '0x1111111111111111111111111111111111111111';

@Injectable()
export class PaymentIntentsService {
  constructor(
    @InjectRepository(PaymentIntent) private repo: Repository<PaymentIntent>,
    @InjectRepository(User) private usersRepo: Repository<User>,
    private verifier: BscVerifierService,
  ) {}

  static readonly VALID_PLANS = ['pro', 'business'];

  get mode(): 'demo' | 'live' {
    return (process.env.PAYMENTS_MODE || 'demo').trim().toLowerCase() === 'live'
      ? 'live'
      : 'demo';
  }

  private resolveAddress(): string {
    const addr = (process.env.RECEIVE_WALLET_ADDRESS || '').trim();
    const valid = /^0x[a-fA-F0-9]{40}$/.test(addr);
    if (this.mode === 'live' && !valid) {
      throw new InternalServerErrorException(
        'RECEIVE_WALLET_ADDRESS no está configurada (Render → Environment)',
      );
    }
    return valid ? addr : DEMO_ADDRESS;
  }

  // Monto con decimales únicos (ej. 9.4137) para identificar el pago en cadena
  private buildAmount(plan: string): number {
    const base = PLAN_AMOUNTS[plan];
    const noise = Math.floor(Math.random() * 9000); // 0.0000 – 0.8999
    return Number((base + noise / 10000).toFixed(4));
  }

  private toWei(amountUsd: number): bigint {
    // USDT/BEP-20 tiene 18 decimales; amount_usd llega con 4
    return BigInt(Math.round(Number(amountUsd) * 1e4)) * 10n ** 14n;
  }

  async createIntent(userId: string, plan: string): Promise<Record<string, any>> {
    if (!PaymentIntentsService.VALID_PLANS.includes(plan)) {
      throw new BadRequestException(
        `Plan inválido: use uno de ${PaymentIntentsService.VALID_PLANS.join(', ')}`,
      );
    }
    // Un solo intento pendiente por usuario
    await this.repo.update({ user_id: userId, status: 'pending' }, { status: 'expired' });

    const intent = await this.repo.save(
      this.repo.create({
        user_id: userId,
        plan,
        amount_usd: this.buildAmount(plan),
        to_address: this.resolveAddress(),
        network: 'BSC',
        token_symbol: 'USDT',
        status: 'pending',
        expires_at: new Date(Date.now() + INTENT_TTL_MS),
      }),
    );
    return this.present(intent);
  }

  async getStatus(userId: string, id: string): Promise<Record<string, any>> {
    const intent = await this.repo.findOne({ where: { id } });
    if (!intent || intent.user_id !== userId) {
      throw new NotFoundException('Intento de pago no encontrado');
    }

    if (intent.status === 'pending' && intent.expires_at.getTime() < Date.now()) {
      intent.status = 'expired';
      await this.repo.save(intent);
    }

    if (intent.status === 'pending' && this.mode === 'live') {
      await this.tryConfirmOnChain(intent);
    }

    return this.present(intent);
  }

  // Sólo en modo demo: confirma sin pagar (para probar el flujo en Render)
  async simulate(userId: string, id: string): Promise<Record<string, any>> {
    if (this.mode !== 'demo') {
      throw new BadRequestException('La simulación de pago sólo está disponible en modo demo');
    }
    const intent = await this.repo.findOne({ where: { id } });
    if (!intent || intent.user_id !== userId) {
      throw new NotFoundException('Intento de pago no encontrado');
    }
    if (intent.status !== 'pending') {
      throw new BadRequestException(`El intento ya está ${intent.status}`);
    }
    if (intent.expires_at.getTime() < Date.now()) {
      intent.status = 'expired';
      await this.repo.save(intent);
      throw new BadRequestException('El intento de pago expiró; genere uno nuevo');
    }
    intent.status = 'confirmed';
    intent.confirmed_at = new Date();
    intent.tx_hash = intent.tx_hash || `demo_${intent.id.slice(0, 8)}`;
    await this.repo.save(intent);
    await this.activatePlan(intent);
    return this.present(intent);
  }

  async history(userId: string): Promise<Record<string, any>[]> {
    const items = await this.repo.find({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
      take: 20,
    });
    return items.map((i) => this.present(i));
  }

  private async tryConfirmOnChain(intent: PaymentIntent): Promise<void> {
    try {
      const found = await this.verifier.findPayment(
        intent.to_address,
        this.toWei(Number(intent.amount_usd)),
        intent.created_at,
      );
      if (!found) return;
      intent.status = 'confirmed';
      intent.tx_hash = found.tx_hash;
      intent.confirmed_at = new Date();
      await this.repo.save(intent);
      await this.activatePlan(intent);
    } catch {
      // RPC no disponible → sigue pendiente; el frontend reintenta en el
      // siguiente polling
    }
  }

  private async activatePlan(intent: PaymentIntent): Promise<void> {
    const user = await this.usersRepo.findOne({ where: { id: intent.user_id } });
    if (!user) return;
    user.plan = intent.plan;
    user.plan_expires_at = new Date(Date.now() + SUBSCRIPTION_MS);
    await this.usersRepo.save(user);
  }

  private present(intent: PaymentIntent): Record<string, any> {
    const amount = Number(intent.amount_usd);
    const now = Date.now();
    const expires = intent.expires_at?.getTime?.() ?? new Date(intent.expires_at).getTime();
    return {
      id: intent.id,
      plan: intent.plan,
      amount_usd: amount,
      to_address: intent.to_address,
      network: intent.network || 'BSC',
      token_symbol: intent.token_symbol || 'USDT',
      status: intent.status as IntentStatus,
      tx_hash: intent.tx_hash,
      created_at: intent.created_at,
      expires_at: intent.expires_at,
      confirmed_at: intent.confirmed_at,
      remaining_seconds: intent.status === 'pending' ? Math.max(0, Math.floor((expires - now) / 1000)) : 0,
      mode: this.mode,
    };
  }
}
