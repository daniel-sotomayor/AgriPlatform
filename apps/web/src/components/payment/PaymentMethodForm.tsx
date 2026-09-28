import { useState } from 'react';
import { CreditCard, Lock, CheckCircle } from 'lucide-react';
import { paymentAPI } from '@/services/api';
import {
  BRAND_LABELS,
  CardBrand,
  checkCardNumber,
  checkCvv,
  checkExpiry,
  checkHolder,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  maxDigitsFor,
  onlyDigits,
} from '@/lib/paymentCards';
import toast from 'react-hot-toast';

interface PaymentMethodFormProps {
  onSuccess?: () => void;
  submitLabel?: string;
  testIdPrefix?: string;
}

const ALL_BRANDS: CardBrand[] = ['visa', 'mastercard', 'amex', 'discover', 'diners'];

function axiosMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data;
  const message = data?.message;
  if (Array.isArray(message) && message.length > 0) return String(message[0]);
  if (typeof message === 'string' && message) return message;
  return fallback;
}

function FieldMessage({
  check,
  touched,
}: {
  check: { ok: boolean; message?: string; incomplete?: boolean };
  touched: boolean;
}) {
  if (!touched || !check.message) return null;
  const cls = check.ok ? 'text-green-600' : check.incomplete ? 'text-amber-600' : 'text-red-500';
  return (
    <p className={`mt-1 text-xs ${cls}`} data-testid="card-field-message">
      {check.ok ? `✓ ${check.message}` : check.message}
    </p>
  );
}

/**
 * Formulario de método de pago en MODO DEMO: valida en tiempo real
 * (marca, Luhn, vencimiento, CVV, titular) y el backend guarda sólo la
 * marca y los últimos 4 dígitos — nunca el número completo ni el CVV.
 */
export default function PaymentMethodForm({
  onSuccess,
  submitLabel = 'Guardar método de pago',
  testIdPrefix = 'card',
}: PaymentMethodFormProps) {
  const [numberDigits, setNumberDigits] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [holder, setHolder] = useState('');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const brand = detectBrand(numberDigits);
  const numberCheck = checkCardNumber(numberDigits);
  const expiryCheck = checkExpiry(expiry);
  const cvvCheck = checkCvv(cvv, brand);
  const holderCheck = checkHolder(holder);
  const allOk = numberCheck.ok && expiryCheck.ok && cvvCheck.ok && holderCheck.ok;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ number: true, expiry: true, cvv: true, holder: true });
    if (!allOk) {
      setFormError('Revisa los campos marcados');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await paymentAPI.create({
        card_number: numberDigits,
        expiry,
        cvv,
        holder: holder.trim(),
      });
      toast.success('Método de pago agregado');
      setNumberDigits('');
      setExpiry('');
      setCvv('');
      setHolder('');
      setTouched({});
      onSuccess?.();
    } catch (error) {
      const msg = axiosMessage(error, 'No se pudo guardar el método de pago');
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" data-testid={`${testIdPrefix}-form`}>
      <div className="flex items-center gap-2 flex-wrap">
        {ALL_BRANDS.map((b) => (
          <span
            key={b}
            className={`text-[10px] font-bold px-2 py-1 rounded border ${
              brand === b
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-gray-50 dark:bg-gray-900 text-gray-400 border-gray-200 dark:border-gray-700'
            }`}
          >
            {BRAND_LABELS[b]}
          </span>
        ))}
        <span className="text-[10px] text-gray-400 flex items-center gap-1 ml-auto">
          <Lock className="w-3 h-3" /> Modo demo — sin cobros reales
        </span>
      </div>

      <div>
        <label className="label">Número de Tarjeta</label>
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="cc-number"
            value={formatCardNumber(numberDigits, brand)}
            onChange={(e) => {
              const d = onlyDigits(e.target.value);
              const max = maxDigitsFor(detectBrand(d));
              setNumberDigits(d.slice(0, max));
            }}
            onBlur={() => setTouched((t) => ({ ...t, number: true }))}
            className="input-field pr-10"
            placeholder="4242 4242 4242 4242"
            data-testid={`${testIdPrefix}-number-input`}
          />
          <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        </div>
        <FieldMessage check={numberCheck} touched={Boolean(touched.number && numberDigits)} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Vencimiento</label>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="cc-exp"
            value={expiry}
            onChange={(e) => setExpiry(formatExpiry(onlyDigits(e.target.value)))}
            onBlur={() => setTouched((t) => ({ ...t, expiry: true }))}
            className="input-field"
            placeholder="MM/AA"
            maxLength={7}
            data-testid={`${testIdPrefix}-expiry-input`}
          />
          <FieldMessage check={expiryCheck} touched={Boolean(touched.expiry && expiry)} />
        </div>
        <div>
          <label className="label">CVV</label>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="cc-csc"
            value={cvv}
            onChange={(e) => setCvv(onlyDigits(e.target.value).slice(0, 4))}
            onBlur={() => setTouched((t) => ({ ...t, cvv: true }))}
            className="input-field"
            placeholder={brand === 'amex' ? '4 dígitos' : '3 dígitos'}
            maxLength={4}
            data-testid={`${testIdPrefix}-cvv-input`}
          />
          <FieldMessage check={cvvCheck} touched={Boolean(touched.cvv && cvv)} />
        </div>
      </div>

      <div>
        <label className="label">Titular de la Tarjeta</label>
        <input
          type="text"
          autoComplete="cc-name"
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          onBlur={() => setTouched((t) => ({ ...t, holder: true }))}
          className="input-field"
          placeholder="Nombre como aparece en la tarjeta"
          data-testid={`${testIdPrefix}-holder-input`}
        />
        <FieldMessage check={holderCheck} touched={Boolean(touched.holder && holder)} />
      </div>

      {formError && (
        <p className="text-sm text-red-500" data-testid={`${testIdPrefix}-form-error`}>
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full btn-primary py-3 disabled:opacity-50 flex items-center justify-center gap-2"
        data-testid={`${testIdPrefix}-form-submit`}
      >
        {submitting ? (
          'Guardando...'
        ) : (
          <>
            <CheckCircle className="w-4 h-4" />
            {submitLabel}
          </>
        )}
      </button>
    </form>
  );
}
