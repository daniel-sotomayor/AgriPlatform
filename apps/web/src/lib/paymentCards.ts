export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'diners' | 'unknown';

export const BRAND_LABELS: Record<CardBrand, string> = {
  visa: 'VISA',
  mastercard: 'MASTERCARD',
  amex: 'AMEX',
  discover: 'DISCOVER',
  diners: 'DINERS',
  unknown: 'TARJETA',
};

interface BrandSpec {
  lengths: number[];
  cvvLength: number;
}

const BRAND_RULES: Array<{ brand: CardBrand; spec: BrandSpec; test: (d: string) => boolean }> = [
  { brand: 'amex', spec: { lengths: [15], cvvLength: 4 }, test: (d) => /^3[47]/.test(d) },
  { brand: 'diners', spec: { lengths: [14], cvvLength: 3 }, test: (d) => /^3(?:0[0-5]|[68])/.test(d) },
  { brand: 'discover', spec: { lengths: [16], cvvLength: 3 }, test: (d) => /^6(?:011|5[0-9]{2})/.test(d) },
  {
    brand: 'mastercard',
    spec: { lengths: [16], cvvLength: 3 },
    test: (d) => /^5[1-5]/.test(d) || /^2(2[2-9]|[3-6][0-9]|7[01]|720)/.test(d),
  },
  { brand: 'visa', spec: { lengths: [13, 16, 19], cvvLength: 3 }, test: (d) => /^4/.test(d) },
];

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function detectBrand(digits: string): CardBrand {
  const found = BRAND_RULES.find((r) => r.test(digits));
  return found ? found.brand : 'unknown';
}

export function specOfBrand(brand: CardBrand): BrandSpec {
  return BRAND_RULES.find((r) => r.brand === brand)?.spec || { lengths: [16], cvvLength: 3 };
}

export function maxDigitsFor(brand: CardBrand): number {
  return Math.max(...specOfBrand(brand).lengths);
}

export function luhnValid(digits: string): boolean {
  if (!/^\d{10,}$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function formatCardNumber(digits: string, brand: CardBrand): string {
  const groups = brand === 'amex' ? [4, 6, 5] : brand === 'diners' ? [4, 6, 4] : [4, 4, 4, 4, 3];
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= digits.length) break;
    parts.push(digits.slice(i, i + g));
    i += g;
  }
  if (i < digits.length) parts.push(digits.slice(i));
  return parts.join(' ');
}

export function formatExpiry(digits: string): string {
  const d = digits.slice(0, 6);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}

export interface FieldCheck {
  ok: boolean;
  message?: string;
  incomplete?: boolean;
}

export function checkCardNumber(digits: string): FieldCheck {
  const brand = detectBrand(digits);
  if (brand === 'unknown') {
    if (digits.length < 4) return { ok: false, message: '', incomplete: true };
    return { ok: false, message: 'Tarjeta no soportada (Visa, Mastercard, Amex, Discover o Diners)' };
  }
  const spec = specOfBrand(brand);
  const maxLength = Math.max(...spec.lengths);
  const minLength = Math.min(...spec.lengths);
  if (digits.length > maxLength) {
    return { ok: false, message: `${BRAND_LABELS[brand]}: máximo ${maxLength} dígitos` };
  }
  if (spec.lengths.includes(digits.length)) {
    return luhnValid(digits)
      ? { ok: true, message: `${BRAND_LABELS[brand]} válida` }
      : { ok: false, message: 'Número de tarjeta inválido' };
  }
  if (digits.length < minLength) {
    return {
      ok: false,
      incomplete: true,
      message: `Faltan ${minLength - digits.length} dígitos (${BRAND_LABELS[brand]} ${spec.lengths.join('/')})`,
    };
  }
  const next = spec.lengths.find((l) => l > digits.length) || maxLength;
  return {
    ok: false,
    incomplete: true,
    message: `Faltan ${next - digits.length} dígitos (${BRAND_LABELS[brand]} ${spec.lengths.join('/')})`,
  };
}

export function checkExpiry(formatted: string, now = new Date()): FieldCheck {
  const m = /^(\d{1,2})\/(\d{2,4})$/.exec(formatted);
  if (!m) return { ok: false, message: 'Vencimiento con formato MM/AA' };
  const month = Number(m[1]);
  let year = Number(m[2]);
  if (m[2].length === 2) year += 2000;
  if (month < 1 || month > 12) return { ok: false, message: 'Mes inválido (01-12)' };
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  if (year < curYear || (year === curYear && month < curMonth)) {
    return { ok: false, message: 'Tarjeta vencida' };
  }
  if (year > curYear + 20) return { ok: false, message: 'Año fuera de rango' };
  return { ok: true, message: 'Vencimiento válido' };
}

export function checkCvv(cvv: string, brand: CardBrand): FieldCheck {
  const expected = specOfBrand(brand).cvvLength;
  if (cvv.length !== expected) {
    return { ok: false, message: `CVV: ${expected} dígitos` };
  }
  return { ok: true, message: 'CVV válido' };
}

export function checkHolder(holder: string): FieldCheck {
  const clean = holder.trim();
  if (clean.length < 3) return { ok: false, message: 'Nombre del titular (mín. 3 caracteres)' };
  if (!/^[\p{L}\s.'-]+$/u.test(clean)) return { ok: false, message: 'Sólo letras en el nombre' };
  return { ok: true, message: 'Titular válido' };
}
