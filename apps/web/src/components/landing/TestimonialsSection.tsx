import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Quote, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { testimonialsAPI } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import Reveal from './Reveal';

interface Testimonial {
  id: string;
  rating: number;
  content: string;
  is_anonymous: boolean;
  author_name: string | null;
  created_at: string;
  mine: boolean;
}

const ratingLabel = (r: number) => {
  if (r >= 9) return 'Excelente';
  if (r >= 7) return 'Muy buena';
  if (r >= 5) return 'Buena';
  if (r >= 3) return 'Aceptable';
  return 'Mala';
};

function StarRatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? value;
  return (
    <div
      className="flex items-center gap-1"
      data-testid="testimonial-rating"
      data-value={value}
      onMouseLeave={() => setHover(null)}
    >
      {[1, 2, 3, 4, 5].map((i) => {
        const full = active >= i * 2;
        const half = !full && active >= i * 2 - 1;
        const fillPct = full ? '100%' : half ? '50%' : '0%';
        return (
          <span key={i} className="relative inline-block">
            <Star className="h-8 w-8 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
            <span
              className="pointer-events-none absolute inset-0 overflow-hidden transition-[width] duration-100"
              style={{ width: fillPct }}
              aria-hidden="true"
            >
              <Star className="h-8 w-8 text-amber-400 fill-amber-400" strokeWidth={1.5} />
            </span>
            <button
              type="button"
              aria-label={`${i * 2 - 1} estrellas`}
              className="absolute left-0 top-0 h-full w-1/2 cursor-pointer"
              onMouseEnter={() => setHover(i * 2 - 1)}
              onFocus={() => setHover(i * 2 - 1)}
              onClick={() => onChange(i * 2 - 1)}
            />
            <button
              type="button"
              aria-label={`${i * 2} estrellas`}
              className="absolute right-0 top-0 h-full w-1/2 cursor-pointer"
              onMouseEnter={() => setHover(i * 2)}
              onFocus={() => setHover(i * 2)}
              onClick={() => onChange(i * 2)}
            />
          </span>
        );
      })}
      <span className="ml-2 text-sm font-semibold text-amber-500">{ratingLabel(active)}</span>
      <span className="ml-1 text-xs text-slate-400">{active}/10</span>
    </div>
  );
}

function StarRatingDisplay({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" title={`${rating}/10 — ${ratingLabel(rating)}`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const full = rating >= i * 2;
        const half = !full && rating >= i * 2 - 1;
        return (
          <span key={i} className="relative inline-block">
            <Star className="h-3.5 w-3.5 text-amber-300 dark:text-amber-700" strokeWidth={2} />
            <span
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ width: full ? '100%' : half ? '50%' : '0%' }}
              aria-hidden="true"
            >
              <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" strokeWidth={2} />
            </span>
          </span>
        );
      })}
      <span className="ml-1 font-bold">{rating}/10</span>
    </span>
  );
}

export default function TestimonialsSection() {
  const { isAuthenticated } = useAuthStore();
  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [content, setContent] = useState('');
  const [rating, setRating] = useState(9);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [authorName, setAuthorName] = useState('');

  useEffect(() => {
    let alive = true;
    testimonialsAPI
      .list()
      .then((res) => {
        if (alive) setItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const submit = async () => {
    if (submitting) return;
    if (!isAuthenticated) {
      toast.error('Inicia sesión para publicar tu testimonio');
      return;
    }
    if (content.trim().length < 10) {
      toast.error('Cuéntanos un poco más (mínimo 10 caracteres)');
      return;
    }
    setSubmitting(true);
    try {
      await testimonialsAPI.create({
        content: content.trim(),
        rating,
        is_anonymous: isAnonymous,
        author_name: isAnonymous ? undefined : authorName.trim() || undefined,
      });
      toast.success('¡Gracias! Tu testimonio ya está publicado');
      setContent('');
      setAuthorName('');
      const res = await testimonialsAPI.list();
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'No se pudo publicar el testimonio');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await testimonialsAPI.remove(id);
      setItems((prev) => prev.filter((t) => t.id !== id));
      toast.success('Testimonio eliminado');
    } catch {
      toast.error('No se pudo eliminar');
    }
  };

  return (
    <section id="testimonios" className="border-y border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40" data-testid="landing-testimonials">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            Lo que dicen los productores
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
            Experiencias reales de la comunidad. Publica la tuya en un minuto.
          </p>
        </Reveal>

        {/* Formulario */}
        <Reveal delay={0.08} className="mx-auto mt-10 max-w-2xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900" data-testid="testimonial-form">
            <h3 className="font-semibold text-slate-900 dark:text-white">Comparte tu experiencia</h3>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="¿Cómo te ayuda AgriPlatform en el campo?"
              className="mt-3 w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              data-testid="testimonial-content"
            />
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <div>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Calificación
                </p>
                <StarRatingInput value={rating} onChange={setRating} />
              </div>
              <label className="flex items-center gap-2 self-end pb-1 text-sm text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                  data-testid="testimonial-anonymous"
                />
                Publicar como anónimo
              </label>
              <input
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                disabled={isAnonymous}
                maxLength={120}
                placeholder="Tu nombre (opcional)"
                className="ml-auto w-44 self-end rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                data-testid="testimonial-name"
              />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAuthenticated ? (
                  'Máximo 3 testimonios por cuenta'
                ) : (
                  <>
                    Necesitas una cuenta para publicar ·{' '}
                    <Link to="/login" className="font-medium text-primary-600 hover:text-primary-500">Inicia sesión</Link>
                  </>
                )}
              </p>
              <button
                onClick={submit}
                disabled={submitting}
                className="btn-primary text-sm disabled:opacity-60"
                data-testid="testimonial-submit"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Publicar'}
              </button>
            </div>
          </div>
        </Reveal>

        {/* Lista */}
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading && (
            <div className="col-span-full flex justify-center py-10 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
          {!loading && items.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 py-12 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400" data-testid="testimonials-empty">
              Sé el primero en contar tu experiencia con AgriPlatform.
            </div>
          )}
          {!loading &&
            items.map((t, i) => (
              <Reveal key={t.id} delay={(i % 3) * 0.06} y={16} className="h-full">
                <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900" data-testid="testimonial-item">
                  <div className="flex items-center justify-between">
                    <StarRatingDisplay rating={t.rating} />
                    {t.mine && (
                      <button
                        onClick={() => remove(t.id)}
                        className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
                        aria-label="Eliminar mi testimonio"
                        data-testid="testimonial-delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Quote className="mt-4 h-5 w-5 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 flex-1 text-justify text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t.content}</p>
                  <footer className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <span className="font-medium">{t.is_anonymous ? 'Anónimo' : t.author_name || 'Productor'}</span>
                    <time dateTime={t.created_at}>
                      {new Date(t.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </time>
                  </footer>
                </div>
              </Reveal>
            ))}
        </div>
      </div>
    </section>
  );
}
