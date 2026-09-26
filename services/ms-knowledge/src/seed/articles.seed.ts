export interface Article {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  date: string;
  readTime: string;
}

export const ARTICLES: Article[] = [
  {
    id: 1,
    title: 'Mejores Prácticas para el Cultivo de Maíz',
    excerpt: 'Descubre las técnicas más efectivas para maximizar el rendimiento de tu cultivo de maíz.',
    content:
      'El maíz requiere suelos profundos con buena capacidad de retención y un riego oportuno entre floración y llenado de granos, las fases más sensibles a la sequía. ' +
      'Aplica el 40-50% del nitrógeno total a la siembra y el resto en sidedressing para evitar lavados. ' +
      'Monitorea el cultivo con el balance hídrico de AgriPlatform: agotamientos superiores al 50% de la capacidad disponible reducen el rendimiento de forma irreversible.',
    category: 'Buenas Prácticas',
    date: '2026-08-28',
    readTime: '5 min',
  },
  {
    id: 2,
    title: 'Sistema de Riego por Goteo: Guía Completa',
    excerpt: 'Todo lo que necesitas saber para implementar un sistema de riego eficiente con FAO-56.',
    content:
      'El riego por goteo alcanza eficiencias del 90-95% frente al 60-70 del riego por inundación, con menor evaporación y posibilidad de fertirrigación. ' +
      'Dimensiona el sistema con la demanda máxima del cultivo (ETc = ETo × Kc) y la presión de trabajo del gotero (1-2 bar). ' +
      'Limpia filtros mensualmente y revisa goteros obstruidos: una caudalometría uniforme >90% es la clave del ahorro.',
    category: 'Riego Técnico',
    date: '2026-08-25',
    readTime: '8 min',
  },
  {
    id: 3,
    title: 'Manejo Integrado de Plagas en Tomate',
    excerpt: 'Estrategias de control biológico y químico para proteger tu cultivo.',
    content:
      'El manejo integrado combina monitoreo semanal con trampas, control biológico (Trichogramma para polilla, Adalia bipunctata para pulgón) y umbrales de intervención. ' +
      'Registra las poblaciones en el cuaderno de campo de AgriPlatform y solo aplica insecticida cuando supere el umbral económico. ' +
      'Alterna modos de acción químicos para evitar resistencia y mantene los corredores de biodiversidad en los linderos.',
    category: 'Plagas',
    date: '2026-08-20',
    readTime: '6 min',
  },
  {
    id: 4,
    title: 'Nuevas Tecnologías en Agricultura de Precisión',
    excerpt: 'Cómo los drones, NDVI y sensores están revolucionando el monitoreo de cultivos.',
    content:
      'El índice NDVI detecta estrés vegetal 1-2 semanas antes de que sea visible a simple vista, permitiendo riego o fertilización de precisión por zonas. ' +
      'Los drones multiespectrales mapean parcelas completas en minutos; los sensores de humedad de suelo validan el mapa con datos in situ. ' +
      'AgriPlatform integra zonas de manejo con ponderación AHP para priorizar las intervenciones más rentables.',
    category: 'Tecnología',
    date: '2026-08-18',
    readTime: '4 min',
  },
  {
    id: 5,
    title: 'Balance Hídrico: Cómo Evaluar la Humedad del Suelo',
    excerpt: 'Aprende a interpretar el campo de capacidad, punto de marchitez permanente y el déficit hídrico.',
    content:
      'La capacidad de campo (CC) es el agua máxima retenida tras drenar y el punto de marchitez (PM) el límite donde las plantas no pueden extraer agua útil. ' +
      'La humedad útil entre CC y PM, dividida por la profundidad de raíz, define la capacidad disponible por centímetro de raíz (≈10-15 mm/cm según textura). ' +
      'El déficit hídrico en milímetros te dice cuánto regar para volver a CC; el agotamiento porcentual define cuándo iniciar el riego (umbral típico: 40-60%).',
    category: 'Riego Técnico',
    date: '2026-08-15',
    readTime: '7 min',
  },
  {
    id: 6,
    title: 'Zonificación Territorial con Ponderación AHP',
    excerpt: 'Cómo priorizar parcelas usando criterios climáticos, de suelo, hídricos y de cultivo.',
    content:
      'El Proceso Analítico Jerárquico (AHP) compara criterios de a pares con una escala 1-9 y valida la consistencia con un índice menor a 0.10. ' +
      'En agricultura, los criterios típicos son: disponibilidad hídrica, aptitud del suelo, régimen térmico, pendiente y acceso a mercado. ' +
      'AgriPlatform ejecuta el módulo AHP automáticamente y devuelve un ranking de parcelas con su puntaje ponderado.',
    category: 'Planificación',
    date: '2026-08-10',
    readTime: '6 min',
  },
  {
    id: 7,
    title: 'Lectura de Alertas Climáticas: De la Predicción a la Acción',
    excerpt: 'Cómo interpretar lluvias previstas, heladas y olas de calor para decidir el riego.',
    content:
      'Una probabilidad de lluvia del 70% sobre 5 mm no justifica suspender el riego de un cultivo con raíces profundas; sí conviene retrasarlo 24-48 h. ' +
      'Para heladas, el riego por aspersión libera calor latente de solidificación y puede elevar la temperatura del aire hasta 2 °C. ' +
      'Configura alertas por parcela en AgriPlatform para recibir avisos cuando la combinación de temperatura, lluvia y ETc cruce tus umbrales.',
    category: 'Tecnología',
    date: '2026-08-05',
    readTime: '5 min',
  },
  {
    id: 8,
    title: 'Cómo Interpretar los Datos de Suelo de SoilGrids y Open-Meteo',
    excerpt: 'Textura, pH, materia orgánica y humedad en tiempo real: qué significa cada número.',
    content:
      'SoilGrids (ISRIC) modela textura, pH y materia orgánica a 250 m de resolución usando machine learning sobre muestras de todo el mundo; en zonas sin calibración local puede devolver vacíos, y AgriPlatform cae automáticamente a la clasificación USDA por tipo de suelo. ' +
      'Open-Meteo provee la humedad volumétrica por capas (0-1, 1-3, 3-9, 9-27 y 27-81 cm) actualizada por hora sin costo de API. ' +
      'Combina ambos: la textura define la franja útil (FC–PM) y la humedad te dice dónde estás dentro de esa franja hoy.',
    category: 'Tecnología',
    date: '2026-07-30',
    readTime: '6 min',
  },
  {
    id: 9,
    title: 'Fertirrigación: Dosificación Correcta en Sistemas de Goteo',
    excerpt: 'Cálculo de concentraciones, compatibilidad de fertilizantes y pH del agua de riego.',
    content:
      'La fertirrigación exige fertilizantes solubles sin sulfato de calcio ni fosfato con calcio en la misma tanque para evitar precipitados. ' +
      'Dosifica por agua de riego (kg/ha = g/m³ × caudal × tiempo) y controla el pH de la solución entre 5.5 y 6.5 para maximizar la absorción. ' +
      'Haz primero una prueba de compatibilidad en frasco: si aparece turbidez, separa los fertilizantes en dos tanques.',
    category: 'Buenas Prácticas',
    date: '2026-07-22',
    readTime: '7 min',
  },
  {
    id: 10,
    title: 'Suelos Salinos: Prevención y Manejo con Riego Deficitario Controlado',
    excerpt: 'Diagnóstico de salinidad y estrategias de lavado de sales sin desperdiciar agua.',
    content:
      'La salinidad se diagnostica con conductividad eléctrica (CEe): por encima de 4 dS/m la productividad de maíz cae de forma apreciable. ' +
      'El lavado de sales requiere aplicar 1.2-1.5 veces la capacidad de campo con drenaje adecuado; en suelos con napa alta solo funciona en temporada seca. ' +
      'El riego deficitario controlado (RDC) en cultivos tolerantes ahorra 20-30% de agua y reduce la ascensión capilar de sales al ras.',
    category: 'Buenas Prácticas',
    date: '2026-07-15',
    readTime: '8 min',
  },
];
