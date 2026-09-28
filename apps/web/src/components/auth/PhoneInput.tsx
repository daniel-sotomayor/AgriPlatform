import { useMemo, useState } from 'react';
import { PHONE_COUNTRIES, PhoneCountry, detectCountryIso, flagOf, parseE164 } from './phone-countries';

interface PhoneInputProps {
  initialE164?: string;
  onChange: (e164: string) => void;
  label?: string;
}

const E164_REGEX = /^\+[1-9]\d{6,14}$/;

/**
 * Selector de país con código de marcación (misma lista que usa WhatsApp)
 * + campo numérico solo dígitos con validación en tiempo real.
 * Emite siempre E.164: +584242987214 (código de país + número nacional
 * sin 0 inicial, sin letras, sin espacios).
 */
export default function PhoneInput({ initialE164 = '', onChange, label = 'Número de Teléfono' }: PhoneInputProps) {
  const initial = parseE164(initialE164);
  const [iso, setIso] = useState(initial?.iso || detectCountryIso());
  const [digits, setDigits] = useState(initial?.digits || '');
  const [touched, setTouched] = useState(false);

  const countries = useMemo(
    () => [...PHONE_COUNTRIES].sort((a, b) => a.n.localeCompare(b.n, 'es')),
    [],
  );
  const country: PhoneCountry = countries.find((c) => c.i === iso) || PHONE_COUNTRIES[0];

  const exact = country.l;
  const min = exact ?? 7;
  const max = exact ?? 14;
  const e164 = digits ? `+${country.d}${digits}` : '';
  const valid = Boolean(digits) && digits.length >= min && digits.length <= max && E164_REGEX.test(e164);

  const handleCountry = (nextIso: string) => {
    setIso(nextIso);
    setTouched(true);
    const next = countries.find((c) => c.i === nextIso) || country;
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

  const hint = `${flagOf(country.i)} ${country.n} +${country.d} — ${
    exact ? `${exact} dígitos` : 'entre 7 y 14 dígitos'
  }, sin letras ni 0 inicial`;

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex gap-2">
        <select
          value={iso}
          onChange={(e) => handleCountry(e.target.value)}
          className="input-field w-[54%] max-w-[220px] shrink-0"
          aria-label="Código de país"
          data-testid="phone-country-select"
        >
          {countries.map((c) => (
            <option key={c.i} value={c.i}>
              {`${flagOf(c.i)} ${c.n} +${c.d}`}
            </option>
          ))}
        </select>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={digits}
          onChange={(e) => handleDigits(e.target.value)}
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
