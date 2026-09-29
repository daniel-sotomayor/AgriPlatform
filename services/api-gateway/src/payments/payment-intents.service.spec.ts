import { BadRequestException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PaymentIntentsService } from './payment-intents.service';

jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('typeorm', () => ({
  Repository: class Repository {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
  UpdateDateColumn: () => () => undefined,
  Index: () => () => undefined,
}));

class FakeIntentRepo {
  items: any[] = [];
  create = jest.fn((obj: any) => ({ ...obj }));
  save = jest.fn(async (m: any) => {
    if (!m.id) m.id = randomUUID();
    if (!m.created_at) m.created_at = new Date();
    const i = this.items.findIndex((x) => x.id === m.id);
    if (i >= 0) this.items[i] = m;
    else this.items.push(m);
    return m;
  });
  update = jest.fn(async (where: any, patch: any) => {
    for (const it of this.items) {
      if (Object.entries(where).every(([k, v]) => it[k] === v)) Object.assign(it, patch);
    }
    return { affected: this.items.length };
  });
  find = jest.fn(async (opts: any) => {
    const filtered = this.items.filter((m) =>
      Object.entries(opts.where || {}).every(([k, v]) => m[k] === v),
    );
    if (opts.order?.created_at === 'DESC') filtered.reverse();
    return opts.take ? filtered.slice(0, opts.take) : filtered;
  });
  findOne = jest.fn(async (opts: any) => {
    const w = opts.where;
    return this.items.find((m) => Object.entries(w).every(([k, v]) => m[k] === v)) || null;
  });
}

class FakeUsersRepo {
  items: any[] = [];
  findOne = jest.fn(async (opts: any) => {
    const w = opts.where;
    return this.items.find((m) => Object.entries(w).every(([k, v]) => m[k] === v)) || null;
  });
  save = jest.fn(async (m: any) => m);
}

const DEMO_ADDRESS = '0x1111111111111111111111111111111111111111';
const LIVE_ADDRESS = '0x2222222222222222222222222222222222222222';

describe('PaymentIntentsService', () => {
  let service: PaymentIntentsService;
  let repo: FakeIntentRepo;
  let users: FakeUsersRepo;
  let verifier: { findPayment: jest.Mock };

  const makeService = () => {
    repo = new FakeIntentRepo();
    users = new FakeUsersRepo();
    verifier = { findPayment: jest.fn().mockResolvedValue(null) };
    return new PaymentIntentsService(
      repo as any,
      users as any,
      verifier as any,
    );
  };

  beforeEach(() => {
    delete process.env.PAYMENTS_MODE;
    delete process.env.RECEIVE_WALLET_ADDRESS;
    service = makeService();
    users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
  });

  afterEach(() => {
    delete process.env.PAYMENTS_MODE;
    delete process.env.RECEIVE_WALLET_ADDRESS;
  });

  describe('createIntent', () => {
    it('crea un intent pro con monto único de 4 decimales y expira en 60 min', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      expect(intent.status).toBe('pending');
      expect(intent.plan).toBe('pro');
      expect(intent.network).toBe('BSC');
      expect(intent.token_symbol).toBe('USDT');
      expect(intent.mode).toBe('demo');
      expect(Number(intent.amount_usd)).toBeGreaterThanOrEqual(9);
      expect(Number(intent.amount_usd)).toBeLessThan(10);
      // 4 decimales exactos
      expect(Number(intent.amount_usd).toFixed(4)).toBe(String(Number(intent.amount_usd)));
      const ttl = new Date(intent.expires_at).getTime() - Date.now();
      expect(ttl).toBeGreaterThan(59 * 60 * 1000);
      expect(ttl).toBeLessThanOrEqual(60 * 60 * 1000);
      expect(intent.to_address).toBe(DEMO_ADDRESS);
    });

    it('acepta business con monto de $29 y rechaza planes inválidos', async () => {
      const biz: any = await service.createIntent('user-1', 'business');
      expect(Number(biz.amount_usd)).toBeGreaterThanOrEqual(29);
      expect(Number(biz.amount_usd)).toBeLessThan(30);
      await expect(service.createIntent('user-1', 'free')).rejects.toThrow(BadRequestException);
      await expect(service.createIntent('user-1', 'gold')).rejects.toThrow(BadRequestException);
    });

    it('expira los intentos pendientes anteriores del usuario', async () => {
      const first: any = await service.createIntent('user-1', 'pro');
      const second: any = await service.createIntent('user-1', 'business');
      const old = repo.items.find((i) => i.id === first.id);
      expect(old.status).toBe('expired');
      expect(second.status).toBe('pending');
      expect(second.id).not.toBe(first.id);
    });

    it('en modo live exige RECEIVE_WALLET_ADDRESS válida', async () => {
      process.env.PAYMENTS_MODE = 'live';
      service = makeService();
      users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
      await expect(service.createIntent('user-1', 'pro')).rejects.toThrow(
        InternalServerErrorException,
      );
      process.env.RECEIVE_WALLET_ADDRESS = LIVE_ADDRESS;
      service = makeService();
      users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
      const live: any = await service.createIntent('user-1', 'pro');
      expect(live.to_address).toBe(LIVE_ADDRESS);
      expect(live.mode).toBe('live');
    });
  });

  describe('getStatus', () => {
    it('404 si el intent no existe o es de otro usuario', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      await expect(service.getStatus('user-2', intent.id)).rejects.toThrow(NotFoundException);
      await expect(service.getStatus('user-1', randomUUID())).rejects.toThrow(NotFoundException);
    });

    it('marca expirado si venció', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      repo.items.find((i) => i.id === intent.id).expires_at = new Date(Date.now() - 1000);
      const status: any = await service.getStatus('user-1', intent.id);
      expect(status.status).toBe('expired');
      expect(status.remaining_seconds).toBe(0);
    });

    it('modo demo: sigue pendiente sin consultar la cadena', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      const status: any = await service.getStatus('user-1', intent.id);
      expect(status.status).toBe('pending');
      expect(verifier.findPayment).not.toHaveBeenCalled();
      expect(status.remaining_seconds).toBeGreaterThan(59 * 60);
    });

    it('modo live: confirma con el verificador y activa el plan 30 días', async () => {
      process.env.PAYMENTS_MODE = 'live';
      process.env.RECEIVE_WALLET_ADDRESS = LIVE_ADDRESS;
      service = makeService();
      users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
      const intent: any = await service.createIntent('user-1', 'pro');

      verifier.findPayment.mockResolvedValue({
        tx_hash: '0xdeadbeef',
        value_wei: '94137000000000000000',
        block_number: 1,
      });
      const status: any = await service.getStatus('user-1', intent.id);
      expect(verifier.findPayment).toHaveBeenCalledWith(
        LIVE_ADDRESS,
        expect.any(BigInt),
        expect.any(Date),
      );
      expect(status.status).toBe('confirmed');
      expect(status.tx_hash).toBe('0xdeadbeef');

      const user = users.items.find((u) => u.id === 'user-1');
      expect(user.plan).toBe('pro');
      const days = (user.plan_expires_at.getTime() - Date.now()) / (24 * 3600 * 1000);
      expect(days).toBeGreaterThan(29.9);
      expect(days).toBeLessThanOrEqual(30);
    });

    it('modo live con error de RPC sigue pendiente (se reintenta)', async () => {
      process.env.PAYMENTS_MODE = 'live';
      process.env.RECEIVE_WALLET_ADDRESS = LIVE_ADDRESS;
      service = makeService();
      users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
      const intent: any = await service.createIntent('user-1', 'pro');
      verifier.findPayment.mockRejectedValue(new Error('RPC caído'));
      const status: any = await service.getStatus('user-1', intent.id);
      expect(status.status).toBe('pending');
      expect(users.items.find((u) => u.id === 'user-1').plan).toBe('free');
    });
  });

  describe('simulate (demo)', () => {
    it('confirma el intent y activa el plan por 30 días', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      const res: any = await service.simulate('user-1', intent.id);
      expect(res.status).toBe('confirmed');
      expect(res.tx_hash).toMatch(/^demo_/);
      const user = users.items.find((u) => u.id === 'user-1');
      expect(user.plan).toBe('pro');
      expect(user.plan_expires_at).toBeInstanceOf(Date);
    });

    it('rechaza repetir sobre un intent ya confirmado y ajenos', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      await service.simulate('user-1', intent.id);
      await expect(service.simulate('user-1', intent.id)).rejects.toThrow(BadRequestException);
      const second: any = await service.createIntent('user-1', 'pro');
      await expect(service.simulate('user-2', second.id)).rejects.toThrow(NotFoundException);
    });

    it('rechaza simular en modo live', async () => {
      process.env.PAYMENTS_MODE = 'live';
      process.env.RECEIVE_WALLET_ADDRESS = LIVE_ADDRESS;
      service = makeService();
      users.items.push({ id: 'user-1', plan: 'free', plan_expires_at: null });
      const intent: any = await service.createIntent('user-1', 'pro');
      await expect(service.simulate('user-1', intent.id)).rejects.toThrow(BadRequestException);
    });

    it('rechaza simular un intent expirado', async () => {
      const intent: any = await service.createIntent('user-1', 'pro');
      repo.items.find((i) => i.id === intent.id).expires_at = new Date(Date.now() - 1000);
      await expect(service.simulate('user-1', intent.id)).rejects.toThrow(BadRequestException);
      expect(repo.items.find((i) => i.id === intent.id).status).toBe('expired');
    });
  });

  describe('history', () => {
    it('lista sólo intents propios, del más reciente al más antiguo', async () => {
      const a: any = await service.createIntent('user-1', 'pro');
      await new Promise((r) => setTimeout(r, 5));
      const b: any = await service.createIntent('user-1', 'business');
      repo.items.push({ id: 'other', user_id: 'user-2', plan: 'pro', created_at: new Date() });
      const list: any[] = await service.history('user-1');
      expect(list).toHaveLength(2);
      expect(list[0].id).toBe(b.id);
      expect(list[1].id).toBe(a.id);
    });
  });
});
