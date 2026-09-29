import {
  BscVerifierService,
  TRANSFER_TOPIC,
  USDT_BEP20_CONTRACT,
} from './bsc-verifier.service';

const TO = '0x2222222222222222222222222222222222222222';
const TOPIC_TO = '0x0000000000000000000000002222222222222222222222222222222222222222';

const AMOUNT_WEI = BigInt('94137000000000000000'); // 9.4137 USDT

type RpcReply = { result?: unknown; error?: { message: string } };

function mockFetchWith(handlers: (method: string, params: any[]) => RpcReply) {
  const fetchMock = jest.fn(async (_url: any, opts: any) => {
    const payload = JSON.parse(opts.body);
    const reply = handlers(payload.method, payload.params);
    return {
      ok: true,
      status: 200,
      json: async () => ({ jsonrpc: '2.0', id: 1, ...reply }),
    };
  });
  (globalThis as any).fetch = fetchMock;
  return fetchMock;
}

describe('BscVerifierService', () => {
  let service: BscVerifierService;
  let originalFetch: any;

  beforeEach(() => {
    originalFetch = (globalThis as any).fetch;
    service = new BscVerifierService();
  });

  afterEach(() => {
    (globalThis as any).fetch = originalFetch;
  });

  const nowHex = () => '0x' + Math.floor(Date.now() / 1000).toString(16);

  it('encuentra una transferencia USDT válida y devuelve el tx_hash', async () => {
    const fetchMock = mockFetchWith((method) => {
      if (method === 'eth_blockNumber') return { result: '0x1000000' };
      if (method === 'eth_getLogs')
        return {
          result: [
            {
              address: USDT_BEP20_CONTRACT,
              topics: [TRANSFER_TOPIC, '0x' + '0'.repeat(64), TOPIC_TO],
              data: '0x' + AMOUNT_WEI.toString(16),
              blockNumber: '0x1000000',
              transactionHash: '0xabc123',
            },
          ],
        };
      if (method === 'eth_getBlockByNumber') return { result: { timestamp: nowHex() } };
      return { error: { message: `método ${method}` } };
    });

    const found = await service.findPayment(TO, AMOUNT_WEI, new Date(Date.now() - 30_000));
    expect(found).not.toBeNull();
    expect(found!.tx_hash).toBe('0xabc123');
    expect(found!.value_wei).toBe(AMOUNT_WEI.toString());

    // El filtro usa la dirección destino como topic y el contrato USDT
    const getLogsCall = fetchMock.mock.calls.find(([_, opts]) =>
      String(opts.body).includes('eth_getLogs'),
    );
    const body = JSON.parse(getLogsCall![1].body);
    expect(body.params[0].address).toBe(USDT_BEP20_CONTRACT);
    expect(body.params[0].topics[0]).toBe(TRANSFER_TOPIC);
    expect(body.params[0].topics[2]).toBe(TOPIC_TO);
  });

  it('devuelve null si el valor es insuficiente', async () => {
    mockFetchWith((method) => {
      if (method === 'eth_blockNumber') return { result: '0x1000000' };
      if (method === 'eth_getLogs')
        return {
          result: [
            {
              data: '0x' + (AMOUNT_WEI - 1n).toString(16),
              blockNumber: '0x1000000',
              transactionHash: '0xchico',
            },
          ],
        };
      if (method === 'eth_getBlockByNumber') return { result: { timestamp: nowHex() } };
      return { error: { message: '?' } };
    });
    expect(await service.findPayment(TO, AMOUNT_WEI, new Date())).toBeNull();
  });

  it('devuelve null si el bloque es anterior al intent (pago viejo)', async () => {
    mockFetchWith((method) => {
      if (method === 'eth_blockNumber') return { result: '0x1000000' };
      if (method === 'eth_getLogs')
        return {
          result: [
            {
              data: '0x' + AMOUNT_WEI.toString(16),
              blockNumber: '0x1000000',
              transactionHash: '0xviejo',
            },
          ],
        };
      if (method === 'eth_getBlockByNumber') return { result: { timestamp: '0x10000000' } };
      return { error: { message: '?' } };
    });
    const since = new Date(Date.now() - 10 * 60 * 1000); // intent de hace 10 min
    expect(await service.findPayment(TO, AMOUNT_WEI, since)).toBeNull();
  });

  it('devuelve null cuando no hay logs', async () => {
    mockFetchWith((method) => {
      if (method === 'eth_blockNumber') return { result: '0x1000000' };
      if (method === 'eth_getLogs') return { result: [] };
      return { error: { message: '?' } };
    });
    expect(await service.findPayment(TO, AMOUNT_WEI, new Date())).toBeNull();
  });

  it('propaga el error cuando el RPC falla (el caller reintenta)', async () => {
    (globalThis as any).fetch = jest.fn(async () => ({
      ok: false,
      status: 429,
      json: async () => ({}),
    }));
    await expect(service.findPayment(TO, AMOUNT_WEI, new Date())).rejects.toThrow('RPC HTTP 429');

    mockFetchWith(() => ({ error: { message: 'rate limited' } }));
    await expect(service.findPayment(TO, AMOUNT_WEI, new Date())).rejects.toThrow('rate limited');
  });
});
