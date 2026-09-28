import { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { PLANS, PlanDef } from '@/lib/plans';

interface PlanPickerProps {
  onSelect: (plan: PlanDef) => void | Promise<void>;
  loading?: boolean;
}

/**
 * Paso de selección de plan durante el registro: tres planes visibles
 * (Gratuito / Pro / Empresarial). El plan elegido se guarda en el perfil.
 */
export default function PlanPicker({ onSelect, loading = false }: PlanPickerProps) {
  const [selected, setSelected] = useState<string | null>(null);

  const handle = async (plan: PlanDef) => {
    if (loading) return;
    setSelected(plan.id);
    await onSelect(plan);
  };

  return (
    <div data-testid="plan-step">
      <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-1">Elige tu plan</h2>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Selecciona el plan que mejor se adapte a ti. Puedes cambiarlo después en
        Configuración.
      </p>

      <div className="space-y-3">
        {PLANS.map((plan) => {
          const isSelected = selected === plan.id;
          return (
            <button
              key={plan.id}
              type="button"
              disabled={loading}
              onClick={() => handle(plan)}
              data-testid={`plan-card-${plan.id}`}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all disabled:opacity-60 ${
                isSelected
                  ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/30 ring-1 ring-primary-500'
                  : 'border-gray-200 dark:border-gray-700 hover:border-primary-300 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-900 dark:text-gray-100">{plan.name}</span>
                    {plan.popular && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 px-2 py-0.5 rounded-full">
                        <Sparkles className="w-3 h-3" /> Más popular
                      </span>
                    )}
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-primary-600" data-testid="plan-selected" />
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{plan.tagline}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xl font-bold text-gray-900 dark:text-gray-100">{plan.price}</span>
                  <span className="block text-[10px] text-gray-400">{plan.period}</span>
                </div>
              </div>
              <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-1.5 text-xs text-gray-600 dark:text-gray-400">
                    <span className="text-primary-600 mt-px">✓</span>
                    <span className="truncate">{f}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-gray-400 text-center" data-testid="plan-hint">
        {loading ? 'Guardando tu plan…' : 'Sin cargos ocultos · cancela cuando quieras'}
      </p>
    </div>
  );
}
