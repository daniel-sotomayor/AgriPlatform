import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentMethod } from './payment-method.entity';
import { validateCardNumber, validateExpiry, validateCvv } from './card-rules';

export interface CreatePaymentMethodInput {
  card_number: string;
  expiry: string;
  cvv: string;
  holder?: string;
}

@Injectable()
export class PaymentMethodsService {
  constructor(
    @InjectRepository(PaymentMethod) private repo: Repository<PaymentMethod>,
  ) {}

  async list(userId: string): Promise<PaymentMethod[]> {
    return this.repo.find({
      where: { user_id: userId },
      order: { created_at: 'ASC' },
    });
  }

  async create(userId: string, input: CreatePaymentMethodInput): Promise<PaymentMethod> {
    const digits = input.card_number.replace(/\D/g, '');

    const card = validateCardNumber(digits);
    if (!card.ok) throw new BadRequestException(card.message);

    const expiry = validateExpiry(input.expiry);
    if (!expiry.ok) throw new BadRequestException(expiry.message);

    const cvv = validateCvv(input.cvv.trim(), card.brand);
    if (!cvv.ok) throw new BadRequestException(cvv.message);

    const holder = (input.holder || '').trim();
    if (holder.length < 3) {
      throw new BadRequestException('El nombre del titular debe tener al menos 3 caracteres');
    }

    const existing = await this.repo.count({ where: { user_id: userId } });

    // Nunca se persiste el número completo ni el CVV: sólo marca + últimos 4.
    return this.repo.save(
      this.repo.create({
        user_id: userId,
        brand: card.brand,
        last4: digits.slice(-4),
        exp_month: expiry.month!,
        exp_year: expiry.year!,
        holder,
        is_default: existing === 0,
      }),
    );
  }

  async remove(userId: string, id: string): Promise<{ success: true }> {
    const method = await this.repo.findOne({ where: { id, user_id: userId } });
    if (!method) throw new NotFoundException('Método de pago no encontrado');
    await this.repo.delete({ id: method.id });
    return { success: true };
  }
}
