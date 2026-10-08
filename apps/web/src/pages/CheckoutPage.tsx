import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import toast from 'react-hot-toast';
import { ArrowLeft, CheckCircle2, Clock, Copy, CreditCard, RefreshCw, Wallet } from 'lucide-react';
import { paymentsAPI } from '@/services/api';
import { planDef } from '@/lib/plans';
import { useAuthStore } from '@/stores/authStore';

interface IntentData {
  id: string;
  plan: string;
  amount_usd: number;
  to_address: string;
  network: string;
  token_symbol: string;
  status: 'pending' | 'confirmed' | 'expired';
  tx_hash: string | null;
  expires_at: string;
  remaining_seconds: number;
  mode: 'demo' | 'live';
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function CheckoutPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [intent, setIntent] = useState<IntentData | null>(null);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const confirmedRef = useRef(false);

  const applyPlanToSession = (plan: string) => {
    try {
      const raw = localStorage.getItem('user');
      if (!raw) return;
      const user = JSON.parse(raw);
      user.plan = plan;
      localStorage.setItem('user', JSON.stringify(user));
      useAuthStore.setState({ user });
    } catch {
      /* sesión corrupta: se ignora, el backend es la fuente de verdad */
    }
  };

  const handleIntent = useCallback((data: IntentData) => {
    setIntent(data);
    setCountdown(data.remaining_seconds);
    if (data.status === 'confirmed' && !confirmedRef.current) {
      confirmedRef.current = true;
      applyPlanToSession(data.plan);
      toast.success(`¡Pago confirmado! Plan ${planDef(data.plan).name} activo`);
    }
  }, []);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    paymentsAPI
      .getIntent(id)
      .then((r) => alive && handleIntent(r.data))
      .catch(() => alive && setError('No se encontró el intento de pago'));
    const poll = setInterval(() => {
      paymentsAPI
        .getIntent(id)
        .then((r) => alive && handleIntent(r.data))
        .catch(() => undefined);
    }, 5000);
    const tick = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => {
      alive = false;
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [id, handleIntent]);

  useEffect(() => {
    if (!intent?.to_address) return;
    QRCode.toDataURL(intent.to_address, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQr)
      .catch(() => setQr(''));
  }, [intent?.to_address]);

  const copyAddress = async () => {
    if (!intent) return;
    try {
      await navigator.clipboard.writeText(intent.to_address);
      setCopied(true);
      toast.success('Dirección copiada');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const verifyPayment = async () => {
    if (!id) return;
    setChecking(true);
    try {
      const r = await paymentsAPI.getIntent(id);
      handleIntent(r.data);
      if (r.data.status === 'pending') {
        toast('Aún no se ve el pago en la red. Espera unos segundos.', { icon: '⏳' });
      }
    } catch {
      toast.error('No se pudo verificar el pago');
    } finally {
      setChecking(false);
    }
  };

  const simulatePayment = async () => {
    if (!id) return;
    setChecking(true);
    try {
      const r = await paymentsAPI.simulate(id);
      handleIntent(r.data);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'No se pudo simular el pago');
    } finally {
      setChecking(false);
    }
  };

  const renewIntent = async () => {
    if (!intent) return;
    try {
      const r = await paymentsAPI.createIntent(intent.plan as 'pro' | 'business');
      navigate(`/checkout/${r.data.id}`, { replace: true });
      confirmedRef.current = false;
    } catch {
      toast.error('No se pudo generar un nuevo intento de pago');
    }
  };

  if (error) {
    return (
      <div className="space-y-6" data-testid="checkout-page">
        <div className="card text-center py-10">
          <Wallet className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="text-xl font-semibold mt-4 text-gray-900 dark:text-gray-100">{error}</h1>
          <Link to="/settings" className="btn-secondary inline-flex mt-4" data-testid="checkout-back-btn">
            <ArrowLeft className="w-4 h-4" /> Volver a Configuración
          </Link>
        </div>
      </div>
    );
  }

  if (!intent) {
    return (
      <div className="space-y-6" data-testid="checkout-page">
        <div className="card text-center py-10">
          <RefreshCw className="w-6 h-6 text-primary-600 animate-spin mx-auto" />
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-3">Cargando el pago…</p>
        </div>
      </div>
    );
  }

  const def = planDef(intent.plan);
  const status = intent.status;
  const isDemo = intent.mode === 'demo';

  return (
    <div className="space-y-6 max-w-3xl" data-testid="checkout-page">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Pago con cripto</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Plan {def.name} · pago único en USDT, activación por 30 días
          </p>
        </div>
        <span
          data-testid="checkout-mode"
          className={`text-xs font-bold px-2 py-1 rounded-full ${
            isDemo ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300' : 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300'
          }`}
        >
          {isDemo ? 'MODO DEMO' : 'PAGO REAL'}
        </span>
      </div>

      {/* Resumen del pedido */}
      <div className="card" data-testid="checkout-summary">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">Vas a comprar</p>
            <p className="text-lg font-semibold text-gray-900 dark:text-gray-100" data-testid="checkout-plan">
              Plan {def.name}
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-500 dark:text-gray-400">Monto exacto</p>
            <p className="text-2xl font-bold text-primary-700 dark:text-primary-300" data-testid="checkout-amount">
              {Number(intent.amount_usd).toFixed(4)} {intent.token_symbol}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 mt-3 text-xs text-gray-500 dark:text-gray-400">
          <span data-testid="checkout-network">Red: {intent.network} (BEP-20)</span>
          {status === 'pending' && (
            <span className="flex items-center gap-1" data-testid="checkout-countdown">
              <Clock className="w-3.5 h-3.5" /> Expira en {formatCountdown(countdown)}
            </span>
          )}
        </div>
      </div>

      {status === 'pending' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card">
            <h2 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">1. Envía el pago</h2>
            <div className="flex justify-center mb-3">
              {qr ? (
                <img
                  src={qr}
                  alt="QR con la dirección de pago"
                  className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white p-2"
                  data-testid="checkout-qr"
                />
              ) : (
                <div className="w-[220px] h-[220px] bg-gray-100 dark:bg-gray-700 rounded-lg" />
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Dirección de destino</p>
            <button
              type="button"
              onClick={copyAddress}
              data-testid="checkout-address"
              className="w-full text-left font-mono text-xs break-all bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-2 hover:border-primary-400 transition-colors"
            >
              {intent.to_address}
            </button>
            <button type="button" onClick={copyAddress} className="btn-secondary w-full mt-2" data-testid="checkout-copy-btn">
              <Copy className="w-4 h-4" /> {copied ? '¡Copiada!' : 'Copiar dirección'}
            </button>
          </div>

          <div className="card">
            <h2 className="font-semibold mb-3 text-gray-900 dark:text-gray-100">2. Instrucciones</h2>
            <ol className="space-y-3 text-sm text-gray-700 dark:text-gray-300 list-decimal list-inside">
              <li>
                Abre <strong>Binance</strong> (u otro wallet) y envía{' '}
                <strong className="text-primary-700 dark:text-primary-300" data-testid="checkout-amount-inline">
                  {Number(intent.amount_usd).toFixed(4)} {intent.token_symbol}
                </strong>{' '}
                exactos a la dirección anterior.
              </li>
              <li>
                Elige la red <strong>BEP-20 (BNB Smart Chain)</strong>. Otros networks pierden el
                pago.
              </li>
              <li>Espera la confirmación (~5 s). Aquí verás el estado en vivo.</li>
            </ol>
            <div
              className="mt-4 flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 rounded-lg p-3"
              data-testid="checkout-status"
            >
              <RefreshCw className="w-4 h-4 animate-spin" /> Esperando el pago…
            </div>

            {isDemo ? (
              <button
                type="button"
                onClick={simulatePayment}
                disabled={checking}
                className="btn-primary w-full mt-4"
                data-testid="checkout-simulate-btn"
              >
                <CreditCard className="w-4 h-4" /> Simular pago (demo)
              </button>
            ) : (
              <button
                type="button"
                onClick={verifyPayment}
                disabled={checking}
                className="btn-primary w-full mt-4"
                data-testid="checkout-verify-btn"
              >
                <CheckCircle2 className="w-4 h-4" />
                {checking ? 'Verificando…' : 'Ya pagué — verificar'}
              </button>
            )}
          </div>
        </div>
      )}

      {status === 'confirmed' && (
        <div className="card text-center" data-testid="checkout-confirmed">
          <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
          <h2 className="text-xl font-semibold mt-3 text-gray-900 dark:text-gray-100">
            ¡Pago confirmado!
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Plan <strong data-testid="checkout-confirmed-plan">{def.name}</strong> activo por 30
            días
          </p>
          {intent.tx_hash && (
            <a
              href={`https://bscscan.com/tx/${intent.tx_hash}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-primary-600 hover:underline break-all inline-block mt-2"
              data-testid="checkout-tx"
            >
              {intent.tx_hash}
            </a>
          )}
          <div className="flex gap-3 justify-center mt-5 flex-wrap">
            <Link to="/settings" className="btn-primary" data-testid="checkout-settings-btn">
              Ver mi plan en Configuración
            </Link>
            <Link to="/dashboard" className="btn-secondary" data-testid="checkout-dashboard-btn">
              Ir al panel
            </Link>
          </div>
        </div>
      )}

      {status === 'expired' && (
        <div className="card text-center" data-testid="checkout-expired">
          <Clock className="w-12 h-12 text-red-500 mx-auto" />
          <h2 className="text-xl font-semibold mt-3 text-gray-900 dark:text-gray-100">
            El intento de pago expiró
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Los pagos cripto tienen 60 minutos. Genera uno nuevo con el mismo monto.
          </p>
          <button type="button" onClick={renewIntent} className="btn-primary mt-4" data-testid="checkout-renew-btn">
            <RefreshCw className="w-4 h-4" /> Generar nuevo pago
          </button>
        </div>
      )}

      <div className="flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
        <Link to="/settings" className="inline-flex items-center gap-1 hover:text-primary-600" data-testid="checkout-back-btn">
          <ArrowLeft className="w-4 h-4" /> Volver a Configuración
        </Link>
        <span>·</span>
        <span>
          Usa exclusivamente la red {intent.network} (BEP-20). En modo demo no se realiza ningún
          cobro real.
        </span>
      </div>
    </div>
  );
}
