import { ArrowRight, Sparkles } from 'lucide-react';
import PaymentMethodForm from './PaymentMethodForm';

interface PaymentStepProps {
  onDone: () => void;
}

/**
 * Paso opcional de registro: agregar un método de pago (modo demo).
 * El usuario puede omitirlo y agregarlo después en Configuración.
 */
export default function PaymentStep({ onDone }: PaymentStepProps) {
  return (
    <div data-testid="payment-step">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">Método de pago (opcional)</h2>
      <div className="flex items-start gap-2 p-3 mb-4 bg-primary-50 dark:bg-primary-900/30 rounded-xl border border-primary-100">
        <Sparkles className="w-4 h-4 text-primary-600 mt-0.5 shrink-0" />
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Agrega una tarjeta para activar planes y suscripciones cuando quieras. Es un paso
          opcional: puedes omitirlo y agregarla después desde <b>Configuración</b>. Modo
          demostración, sin cobros reales.
        </p>
      </div>
      <PaymentMethodForm onSuccess={onDone} submitLabel="Guardar y continuar" testIdPrefix="regcard" />
      <button
        type="button"
        onClick={onDone}
        className="w-full mt-4 flex items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
        data-testid="payment-skip"
      >
        Omitir por ahora
        <ArrowRight className="w-4 h-4" />
      </button>
    </div>
  );
}
