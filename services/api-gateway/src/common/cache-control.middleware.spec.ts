import { cacheControlMiddleware } from './cache-control.middleware';

const makeRes = (status = 200) => {
  const headers: Record<string, string> = {};
  const res: any = {
    statusCode: status,
    headers,
    setHeader: (k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    },
    json: (body: unknown) => body,
  };
  res.json = res.json.bind(res);
  return res;
};

const run = (method: string, path: string, status = 200) => {
  const req: any = { method, path };
  const res = makeRes(status);
  let nextCalled = false;
  cacheControlMiddleware(req, res, () => {
    nextCalled = true;
  });
  res.json({ ok: true });
  return { nextCalled, header: res.headers['cache-control'] };
};

describe('cacheControlMiddleware', () => {
  it('GET de lectura exitoso → private max-age=5', () => {
    const { nextCalled, header } = run('GET', '/api/v1/parcels');
    expect(nextCalled).toBe(true);
    expect(header).toBe('private, max-age=5, must-revalidate');
  });

  it('GET a auth/payments NO se cachea', () => {
    expect(run('GET', '/api/v1/auth/profile').header).toBeUndefined();
    expect(run('GET', '/api/v1/payments/intent/1').header).toBeUndefined();
    expect(run('GET', '/api/v1/payment-methods').header).toBeUndefined();
  });

  it('POST y otros métodos NO se cachean', () => {
    expect(run('POST', '/api/v1/parcels').header).toBeUndefined();
    expect(run('DELETE', '/api/v1/parcels/1').header).toBeUndefined();
  });

  it('respuestas de error no se cachean', () => {
    expect(run('GET', '/api/v1/parcels', 404).header).toBeUndefined();
    expect(run('GET', '/api/v1/parcels', 500).header).toBeUndefined();
  });
});
