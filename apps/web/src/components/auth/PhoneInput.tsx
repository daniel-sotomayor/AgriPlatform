import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import 'flag-icons/css/flag-icons.min.css';
import { PHONE_COUNTRIES, PhoneCountry, detectCountryIso, parseE164 } from './phone-countries';

interface PhoneInputProps {
  initialE164?: string;
  onChange: (e164: string) => void;
  label?: string;
}

const E164_REGEX = /^\+[1-9]\d{6,14}$/;

function Flag({ iso, className = '' }: { iso: string; className?: string }) {
  return (
    <span
      className={`fi fi-${iso.toLowerCase()} inline-block rounded-[2px] ring-1 ring-black/10 ${className}`}
      aria-hidden
    />
  );
}

/**
 * Selector de país con bandera (misma lista que usa WhatsApp) + campo
 * numérico solo dígitos con validación en tiempo real.
 * Emite siempre E.164: +584242987214 (código de país + número nacional
 * sin 0 inicial, sin letras, sin espacios).
 */
export default function PhoneInput({ initialE164 = '', onChange, label = 'Número de Teléfono' }: PhoneInputProps) {
  const initial = parseE164(initialE164);
  const [iso, setIso] = useState(initial?.iso || detectCountryIso());
  const [digits, setDigits] = useState(initial?.digits || '');
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const countries = useMemo(
    () => [...PHONE_COUNTRIES].sort((a, b) => a.n.localeCompare(b.n, 'es')),
    [],
  );
  const country: PhoneCountry = countries.find((c) => c.i === iso) || PHONE_COUNTRIES[0];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\+/, '');
    if (!q) return countries;
    return countries.filter(
      (c) => c.n.toLowerCase().includes(q) || c.d.startsWith(q) || c.i.toLowerCase() === q,
    );
  }, [countries, query]);

  const exact = country.l;
  const min = exact ?? 7;
  const max = exact ?? 14;
  const e164 = digits ? `+${country.d}${digits}` : '';
  const valid = Boolean(digits) && digits.length >= min && digits.length <= max && E164_REGEX.test(e164);

  // Cierra el panel al hacer clic fuera o con Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Al abrir, enfoca el buscador
  useEffect(() => {
    if (open) {
      setQuery('');
      const id = setTimeout(() => searchRef.current?.focus(), 30);
      return () => clearTimeout(id);
    }
  }, [open]);

  const selectCountry = (nextIso: string) => {
    setOpen(false);
    setTouched(true);
    const next = countries.find((c) => c.i === nextIso) || country;
    if (nextIso === iso) return;
    setIso(nextIso);
    if (!digits) {
      onChange('');
      return;
    }
    // Si el nuevo país tiene longitud máxima menor, se recorta
    const nextMax = next.l ?? 14;
    const d = digits.length > nextMax ? digits.slice(0, nextMax) : digits;
    setDigits(d);
    onChange(d ? `+${next.d}${d}` : '');
  };

  const handleDigits = (raw: string) => {
    // Tiempo real: solo dígitos (las letras ni siquiera se capturan) y sin
    // 0 inicial (el 0 es de marcación local, no va en E.164).
    let d = raw.replace(/\D/g, '').replace(/^0+/, '');
    if (d.length > max) d = d.slice(0, max);
    setDigits(d);
    setTouched(true);
    onChange(d ? `+${country.d}${d}` : '');
  };

  const hint = `${country.n} +${country.d} — ${
    exact ? `${exact} dígitos` : 'entre 7 y 14 dígitos'
  }, sin letras ni 0 inicial`;

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex gap-2" ref={wrapRef}>
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label="Código de país"
            aria-expanded={open}
            className="h-[42px] flex items-center gap-2 pl-2.5 pr-2 bg-white dark:bg-gray-800 border border-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 focus:ring-2 focus:ring-primary-500 focus:border-primary-500 outline-none transition-all"
            data-testid="phone-country-select"
          >
            <Flag iso={country.i} className="text-2xl" />
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">+{country.d}</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </button>

          {open && (
            <div className="absolute z-40 left-0 top-full mt-1.5 w-80 max-w-[85vw] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden">
              <div className="p-2 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar país o código…"
                    className="w-full pl-8 pr-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg focus:ring-1 focus:ring-primary-500 focus:border-primary-500 outline-none"
                    data-testid="phone-country-search"
                  />
                </div>
              </div>
              <div className="max-h-64 overflow-y-auto py-1">
                {filtered.map((c) => {
                  const selected = c.i === iso;
                  return (
                    <button
                      key={c.i}
                      type="button"
                      onClick={() => selectCountry(c.i)}
                      className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors ${
                        selected ? 'bg-primary-50 dark:bg-primary-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-700'
                      }`}
                      data-testid="phone-country-option"
                    >
                      <span className="w-7 flex justify-center shrink-0">
                        <Flag iso={c.i} className="text-lg" />
                      </span>
                      <span className={`text-sm flex-1 truncate ${selected ? 'text-primary-800 dark:text-primary-200 font-medium' : 'text-gray-800 dark:text-gray-100'}`}>
                        {c.n}
                      </span>
                      <span className="text-sm text-gray-500 dark:text-gray-400 font-semibold shrink-0">+{c.d}</span>
                      {selected && <Check className="w-4 h-4 text-primary-600 shrink-0" />}
                    </button>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="px-3 py-5 text-sm text-gray-400 text-center">
                    Ningún país coincide con "{query}"
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={digits}
          onChange={(e) => handleDigits(e.target.value)}
          onFocus={() => setOpen(false)}
          onBlur={() => setTouched(true)}
          className={`input-field flex-1 min-w-0 ${
            touched && digits && !valid ? 'border-red-400 focus:border-red-500' : ''
          }`}
          placeholder={exact ? `${exact} dígitos` : 'Sólo números'}
          maxLength={max}
          aria-invalid={Boolean(touched && digits && !valid)}
          data-testid="phone-national-input"
        />
      </div>

      <p
        className={`mt-1 text-xs ${!touched ? 'text-gray-400' : !digits ? 'text-gray-400' : valid ? 'text-green-600' : 'text-red-500'}`}
        data-testid="phone-validation"
      >
        {!digits
          ? hint
          : valid
            ? `✓ Se guardará como ${e164}`
            : `${country.n}: ${exact ? `${exact} dígitos exactos` : 'entre 7 y 14 dígitos'} (llevas ${digits.length})`}
      </p>
    </div>
  );
}

export { E164_REGEX };
