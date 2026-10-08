import { Request, Response, NextFunction } from 'express';

// Prefijos cuyas respuestas nunca deben cachearse en el cliente
// (sesión, tokens, planes y pagos siempre frescos).
const NO_CACHE_PREFIXES = ['/api/v1/auth', '/api/v1/payments', '/api/v1/payment-methods'];

/**
 * Nivel "HTTP" de la caché multinivel: los GET exitosos de lectura
 * (parcelas, health, orquestador) se cachean 5 s en el navegador.
 * `private` porque las respuestas dependen del JWT de por medio.
 * Los prefijos sensibles quedan fuera y las respuestas de error no
 * se cachean.
 */
export function cacheControlMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (req.method === 'GET' && !NO_CACHE_PREFIXES.some((p) => req.path.startsWith(p))) {
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        res.setHeader('Cache-Control', 'private, max-age=5, must-revalidate');
      }
      return originalJson(body);
    };
  }
  next();
}
