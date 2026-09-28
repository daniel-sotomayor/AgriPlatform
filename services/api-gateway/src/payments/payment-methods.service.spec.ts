import { BadRequestException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentMethodsService } from './payment-methods.service';

jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('typeorm', () => ({
  Repository: class Repository {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
  Index: () => () => undefined,
}));

class FakePaymentRepo {
  items: any[] = [];
  create = jest.fn((obj: any) => ({ ...obj }));
  save = jest.fn(async (m: any) => {
    if (!m.id) m.id = randomUUID();
    const i = this.items.findIndex((x) => x.id === m.id);
    if (i >= 0) this.items[i] = m;
    else this.items.push(m);
    return m;
  });
  count = jest.fn(async (opts: any) => this.items.filter((m) => m.user_id === opts.where.user_id).length);
  find = jest.fn(async (opts: any) =>
    this.items.filter((m) => m.user_id === opts.where.user_id),
  );
  findOne = jest.fn(async (opts: any) => {
    const w = opts.where;
    return this.items.find((m) => Object.entries(w).every(([k, v]) => m[k] === v)) || null;
  });
  delete = jest.fn(async (opts: any) => {
    this.items = this.items.filter((m) => m.id !== opts.id);
    return { affected: 1 };
  });
}

const validInput = (overrides: any = {}) => ({
  card_number: '4242 4242 4242 4242',
  expiry: '12/29',
  cvv: '123',
  holder: 'Daniel Perez',
  ...overrides,
});

describe('PaymentMethodsService', () => {
  let service: PaymentMethodsService;
  let repo: FakePaymentRepo;

  beforeEach(() => {
    repo = new FakePaymentRepo();
    service = new PaymentMethodsService(repo as any);
  });

  it('crea una tarjeta Visa válida guardando sólo marca y últimos 4', async () => {
    const pm: any = await service.create('user-1', validInput());
    expect(pm.brand).toBe('visa');
    expect(pm.last4).toBe('4242');
    expect(pm.exp_month).toBe(12);
    expect(pm.exp_year).toBe(2029);
    expect(pm.is_default).toBe(true);
    expect(pm.user_id).toBe('user-1');
    // Nunca se persiste el PAN completo ni el CVV
    expect(pm.card_number).toBeUndefined();
    expect(pm.cvv).toBeUndefined();
    expect(JSON.stringify(pm)).not.toContain('4242424242424242');
  });

  it('la primera tarjeta es default y las demás no', async () => {
    await service.create('user-1', validInput());
    const second: any = await service.create(
      'user-1',
      validInput({ card_number: '5555 5555 5555 4444', cvv: '321' }),
    );
    expect(second.brand).toBe('mastercard');
    expect(second.is_default).toBe(false);
    expect(repo.items).toHaveLength(2);
  });

  it('detecta American Express y exige CVV de 4 dígitos', async () => {
    const pm: any = await service.create(
      'user-1',
      validInput({ card_number: '3782 822463 10005', cvv: '1234' }),
    );
    expect(pm.brand).toBe('amex');
    expect(pm.last4).toBe('0005');
    await expect(
      service.create('user-1', validInput({ card_number: '3782 822463 10005', cvv: '123' })),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza número que no pasa Luhn', async () => {
    await expect(
      service.create('user-1', validInput({ card_number: '4242 4242 4242 4241' })),
    ).rejects.toThrow(BadRequestException);
  });

  it('rechaza tarjetas vencidas y formatos de vencimiento malos', async () => {
    await expect(service.create('user-1', validInput({ expiry: '01/20' }))).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.create('user-1', validInput({ expiry: '13/29' }))).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.create('user-1', validInput({ expiry: '29-12' }))).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rechaza marcas desconocidas y titulares cortos', async () => {
    await expect(service.create('user-1', validInput({ card_number: '9999 9999 9999 9999' }))).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.create('user-1', validInput({ holder: 'An' }))).rejects.toThrow(
      BadRequestException,
    );
  });

  it('lista sólo los métodos del usuario', async () => {
    await service.create('user-1', validInput());
    repo.items.push({ id: 'x', user_id: 'user-2', brand: 'visa', last4: '1111' });
    const list = await service.list('user-1');
    expect(list).toHaveLength(1);
    expect(list[0].user_id).toBe('user-1');
  });

  it('elimina sólo métodos propios (ajenos → 404)', async () => {
    const pm: any = await service.create('user-1', validInput());
    await expect(service.remove('user-2', pm.id)).rejects.toThrow(NotFoundException);
    const res = await service.remove('user-1', pm.id);
    expect(res.success).toBe(true);
    expect(repo.items).toHaveLength(0);
    await expect(service.remove('user-1', pm.id)).rejects.toThrow(NotFoundException);
  });
});
