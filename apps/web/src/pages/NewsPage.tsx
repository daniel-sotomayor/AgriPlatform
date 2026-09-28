import { useEffect, useState } from 'react';
import { BookOpen, Clock, Tag } from 'lucide-react';
import { knowledgeAPI } from '../services/api';

interface Article {
  id: number;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readTime: string;
}

const OFFLINE_ARTICLES: Article[] = [
  {
    id: 1,
    title: 'Mejores Prácticas para el Cultivo de Maíz',
    excerpt: 'Descubre las técnicas más efectivas para maximizar el rendimiento de tu cultivo de maíz.',
    category: 'Buenas Prácticas',
    date: '2026-08-28',
    readTime: '5 min',
  },
  {
    id: 2,
    title: 'Sistema de Riego por Goteo: Guía Completa',
    excerpt: 'Todo lo que necesitas saber para implementar un sistema de riego eficiente con FAO-56.',
    category: 'Riego Técnico',
    date: '2026-08-25',
    readTime: '8 min',
  },
  {
    id: 3,
    title: 'Manejo Integrado de Plagas en Tomate',
    excerpt: 'Estrategias de control biológico y químico para proteger tu cultivo.',
    category: 'Plagas',
    date: '2026-08-20',
    readTime: '6 min',
  },
  {
    id: 4,
    title: 'Nuevas Tecnologías en Agricultura de Precisión',
    excerpt: 'Cómo los drones, NDVI y sensores están revolucionando el monitoreo de cultivos.',
    category: 'Tecnología',
    date: '2026-08-18',
    readTime: '4 min',
  },
  {
    id: 5,
    title: 'Balance Hídrico: Cómo Evaluar la Humedad del Suelo',
    excerpt: 'Aprende a interpretar el campo de capacidad, punto de marchitez permanente y el déficit hídrico.',
    category: 'Riego Técnico',
    date: '2026-08-15',
    readTime: '7 min',
  },
  {
    id: 6,
    title: 'Zonificación Territorial con Ponderación AHP',
    excerpt: 'Cómo priorizar parcelas usando criterios climáticos, de suelo, hídricos y de cultivo.',
    category: 'Planificación',
    date: '2026-08-10',
    readTime: '6 min',
  },
];

export default function NewsPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let mounted = true;
    knowledgeAPI
      .getArticles()
      .then((res) => {
        if (!mounted) return;
        setArticles(res.data?.data || []);
        setOffline(false);
      })
      .catch(() => {
        if (!mounted) return;
        setArticles(OFFLINE_ARTICLES);
        setOffline(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Noticias y Capacitación</h1>
          {offline && (
            <span className="badge-success text-xs" data-testid="news-offline">
              Fuente local (servicio no disponible)
            </span>
          )}
        </div>
        <p className="text-gray-600 dark:text-gray-400">Artículos y guías para mejorar tu producción</p>
      </div>

      {loading && (
        <div className="card text-gray-500 dark:text-gray-400" data-testid="news-loading">
          Cargando artículos...
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {articles.map((article) => (
            <div key={article.id} className="card hover:shadow-md transition-shadow cursor-pointer">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 bg-primary-100 dark:bg-primary-900/40 rounded-xl flex items-center justify-center flex-shrink-0">
                  <BookOpen className="w-8 h-8 text-primary-600" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="badge-success text-xs">{article.category}</span>
                  </div>
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">{article.title}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{article.excerpt}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {article.readTime}
                    </div>
                    <div className="flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      {article.date}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
