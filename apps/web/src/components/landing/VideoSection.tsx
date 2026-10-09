import { Play } from 'lucide-react';
import { useRef, useState } from 'react';
import Reveal from './Reveal';

export default function VideoSection() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <section id="video" className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <Reveal>
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-300">
            <Play className="h-3.5 w-3.5 fill-current" />
            Video explicativo
          </span>
          <h2 className="mt-4 text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            Mira AgriPlatform en acción
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-justify text-slate-600 dark:text-slate-400">
            En pocos minutos descubre qué es la plataforma, cómo usa datos satelitales y de
            clima, y todo lo que puede hacer por tu campo.
          </p>
        </div>
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <div
          data-testid="landing-video"
          className="group relative mx-auto aspect-video w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-black shadow-2xl dark:border-slate-800"
        >
          <video
            ref={videoRef}
            poster="/AgriPlatform-poster.jpg"
            preload="metadata"
            playsInline
            controls={playing}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            className="h-full w-full object-cover"
          >
            <source src="/AgriPlatform.webm" type="video/webm" />
            <source src="/AgriPlatform.mp4" type="video/mp4" />
            Tu navegador no soporta la reproducción de video.
          </video>
          {!playing && (
            <button
              onClick={toggle}
              aria-label="Reproducir video"
              data-testid="landing-video-play"
              className="absolute inset-0 flex items-center justify-center bg-slate-950/40 transition-colors hover:bg-slate-950/30"
            >
              <span className="grid h-16 w-16 place-items-center rounded-full bg-primary-600 text-white shadow-xl transition-transform group-hover:scale-110 sm:h-20 sm:w-20">
                <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />
              </span>
            </button>
          )}
        </div>
      </Reveal>
    </section>
  );
}
