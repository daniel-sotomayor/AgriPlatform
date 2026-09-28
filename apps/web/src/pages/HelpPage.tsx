import { Mail, Phone, MessageCircle, FileText, ExternalLink } from 'lucide-react';

const FAQ = [
  {
    question: '¿Cómo calcula el sistema la cantidad de agua necesaria?',
    answer: 'Utilizamos la fórmula científica FAO-56 Penman-Monteith, que considera temperatura, humedad, radiación solar, viento y tipo de cultivo para calcular la evapotranspiración precisa.',
  },
  {
    question: '¿Cuán precisos son los pronósticos del clima?',
    answer: 'Integramos datos de Open-Meteo y NASA POWER con modelos de alta resolución. Los pronósticos a 3 días tienen una precisión del 85%, y a 7 días del 70%.',
  },
  {
    question: '¿Puedo usar la app sin conexión a internet?',
    answer: 'Sí, la app guarda datos en caché. Puedes ver tu último pronóstico y calendario de riego sin conexión. Los datos se actualizan cuando recuperes la señal.',
  },
  {
    question: '¿Cómo registro mi parcela?',
    answer: 'Ve a "Mis Parcelas" y haz clic en "Nueva Parcela". Dibuja los límites en el mapa, selecciona tu cultivo y tipo de suelo. El sistema calculará el área automáticamente.',
  },
  {
    question: '¿Qué cultivos están soportados?',
    answer: 'Actualmente soportamos: Maíz, Arroz, Papa, Tomate, Frijol, Café, Cacao, Yuca, Plátano y Sorgo. Estamos trabajando en agregar más cultivos.',
  },
];

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Centro de Ayuda</h1>
        <p className="text-gray-600 dark:text-gray-400">Encuentra respuestas a tus preguntas</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card text-center hover:shadow-md transition-shadow">
            <Mail className="w-10 h-10 text-blue-500 mx-auto" />
            <h3 className="font-semibold mt-3">Email</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">soporte@agriplatform.com</p>
          </div>
          <div className="card text-center hover:shadow-md transition-shadow">
            <Phone className="w-10 h-10 text-green-500 mx-auto" />
            <h3 className="font-semibold mt-3">Teléfono</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">+58 800-AGRI</p>
          </div>
          <div className="card text-center hover:shadow-md transition-shadow">
            <MessageCircle className="w-10 h-10 text-purple-500 mx-auto" />
            <h3 className="font-semibold mt-3">Chat en Vivo</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400">Lun-Vie 8am-6pm</p>
          </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Preguntas Frecuentes</h2>
        <div className="space-y-4">
          {FAQ.map((item, i) => (
            <details key={i} className="group border border-gray-200 dark:border-gray-700 rounded-lg">
              <summary className="flex items-center justify-between p-4 cursor-pointer font-medium text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700">
                {item.question}
                <span className="text-gray-400 group-open:rotate-180 transition-transform">▼</span>
              </summary>
              <p className="px-4 pb-4 text-gray-600 dark:text-gray-400 text-sm">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Recursos</h2>
        <div className="space-y-2">
          <a
            href="/QUICK_START.md"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <FileText className="w-5 h-5 text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300">Guía de inicio rápido</span>
            <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
          </a>
          <a
            href="http://localhost:3000/api/v1"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <ExternalLink className="w-5 h-5 text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300">Documentación API</span>
            <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
          </a>
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <ExternalLink className="w-5 h-5 text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300">Fuente de datos climáticos (Open-Meteo)</span>
            <ExternalLink className="w-4 h-4 text-gray-400 ml-auto" />
          </a>
        </div>
      </div>
    </div>
  );
}
