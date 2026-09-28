export type CardBrand = 'visa' | 'mastercard' | 'amex' | 'discover' | 'diners' | 'unknown';

export interface BrandSpec {
  brand: CardBrand;
  label: string;
  lengths: number[];
  cvvLength: number;
}

const BRANDS: Array<{ spec: BrandSpec; test: (d: string) => boolean }> = [
  {
    spec: { brand: 'amex', label: 'American Express', lengths: [15], cvvLength: 4 },
    test: (d) => /^3[47]/.test(d),
  },
  {
    spec: { brand: 'diners', label: 'Diners Club', lengths: [14], cvvLength: 3 },
    test: (d) => /^3(?:0[0-5]|[68])/.test(d),
  },
  {
    spec: { brand: 'discover', label: 'Discover', lengths: [16], cvvLength: 3 },
    test: (d) => /^6(?:011|5[0-9]{2})/.test(d),
  },
  {
    spec: { brand: 'mastercard', label: 'Mastercard', lengths: [16], cvvLength: 3 },
    test: (d) => /^5[1-5]/.test(d) || /^2(2[2-9]|[3-6][0-9]|7[01]|720)/.test(d),
  },
  {
    spec: { brand: 'visa', label: 'Visa', lengths: [13, 16, 19], cvvLength: 3 },
    test: (d) => /^4/.test(d),
  },
];

export function detectBrand(digits: string): CardBrand {
  const found = BRANDS.find((b) => b.test(digits));
  return found ? found.spec.brand : 'unknown';
}

export function brandSpec(brand: CardBrand): BrandSpec | undefined {
  return BRANDS.find((b) => b.spec.brand === brand)?.spec;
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

export interface CardValidation {
  ok: boolean;
  brand: CardBrand;
  message?: string;
}

export function validateCardNumber(raw: string): CardValidation {
  const digits = raw.replace(/\D/g, '');
  const brand = detectBrand(digits);
  if (brand === 'unknown') {
    return { ok: false, brand, message: 'Tarjeta no soportada (Visa, Mastercard, Amex, Discover o Diners)' };
  }
  const spec = BRANDS.find((b) => b.spec.brand === brand)!.spec;
  if (!spec.lengths.includes(digits.length)) {
    return { ok: false, brand, message: `${spec.label} debe tener ${spec.lengths.join(' o ')} dígitos` };
  }
  if (!luhnValid(digits)) {
    return { ok: false, brand, message: 'Número de tarjeta inválido' };
  }
  return { ok: true, brand };
}

export interface ExpiryValidation {
  ok: boolean;
  month?: number;
  year?: number;
  message?: string;
}

export function validateExpiry(raw: string, now = new Date()): ExpiryValidation {
  const m = /^(\d{1,2})\/(\d{2,4})$/.exec(raw.trim());
  if (!m) {
    return { ok: false, message: 'Vencimiento con formato MM/AA' };
  }
  const month = Number(m[1]);
  let year = Number(m[2]);
  if (m[2].length === 2) year += 2000;
  if (month < 1 || month > 12) {
    return { ok: false, message: 'Mes de vencimiento inválido' };
  }
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  if (year < curYear || (year === curYear && month < curMonth)) {
    return { ok: false, message: 'La tarjeta está vencida' };
  }
  if (year > curYear + 20) {
    return { ok: false, message: 'Año de vencimiento fuera de rango' };
  }
  return { ok: true, month, year };
}

export function validateCvv(cvv: string, brand: CardBrand): { ok: boolean; message?: string } {
  const expected = brand === 'amex' ? 4 : 3;
  if (!new RegExp(`^\\d{${expected}}$`).test(cvv)) {
    return { ok: false, message: `El CVV debe tener ${expected} dígitos` };
  }
  return { ok: true };
}
