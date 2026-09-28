export interface PlanDef {
  id: 'free' | 'pro' | 'business';
  name: string;
  price: string;
  period: string;
  tagline: string;
  features: string[];
  popular?: boolean;
}

export const PLANS: PlanDef[] = [
  {
    id: 'free',
    name: 'Gratuito',
    price: '$0',
    period: 'para siempre',
    tagline: 'Para probar la plataforma',
    features: [
      'Hasta 3 parcelas',
      'Pronóstico a 7 días',
      'Riego FAO-56',
      'Alertas básicas',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: '$9',
    period: '/mes',
    tagline: 'Para productores serios',
    popular: true,
    features: [
      'Parcelas ilimitadas',
      'Reportes PDF exportables',
      'Análisis avanzado',
      'Alertas ilimitadas',
      'Soporte prioritario',
    ],
  },
  {
    id: 'business',
    name: 'Empresarial',
    price: '$29',
    period: '/mes',
    tagline: 'Para equipos y consultoras',
    features: [
      'Todo el plan Pro',
      'Multiusuario y roles',
      'Acceso a API',
      'Planificación territorial',
      'Gestor de cuenta dedicado',
    ],
  },
];

export const PLAN_LABELS: Record<string, string> = {
  free: 'Gratuito',
  pro: 'Pro',
  business: 'Empresarial',
};

export function planDef(id: string | undefined | null): PlanDef {
  return PLANS.find((p) => p.id === id) || PLANS[0];
}
