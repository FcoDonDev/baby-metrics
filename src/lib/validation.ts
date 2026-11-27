import { ageInDays } from './age';

export type Errors = Record<string, string>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function todayYMD(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function isValidDate(s: unknown): s is string {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function validateChild(
  input: { name?: string; birthDate?: string },
  today: string = todayYMD(),
): Errors {
  const errors: Errors = {};
  if (!input.name || !input.name.trim()) errors.name = 'El nombre es obligatorio';
  if (!isValidDate(input.birthDate)) errors.birthDate = 'Fecha de nacimiento inválida';
  else if (input.birthDate > today) errors.birthDate = 'La fecha no puede ser futura';
  return errors;
}

export function validateMeasurement(
  input: { date?: string; weightKg?: number; lengthCm?: number },
  birthDate: string,
  today: string = todayYMD(),
): Errors {
  const errors: Errors = {};
  if (!isValidDate(input.date)) errors.date = 'Fecha inválida';
  else if (input.date > today) errors.date = 'La fecha no puede ser futura';
  else if (input.date < birthDate) errors.date = 'La fecha es anterior al nacimiento';
  else if (ageInDays(birthDate, input.date) > 730) errors.date = 'La edad no puede superar los 2 años';

  const { weightKg, lengthCm } = input;
  if (weightKg == null && lengthCm == null) {
    errors.form = 'Ingresá peso o longitud';
  }
  if (weightKg != null && !(weightKg >= 0.5 && weightKg <= 30)) {
    errors.weightKg = 'El peso debe estar entre 0,5 y 30 kg';
  }
  if (lengthCm != null && !(lengthCm >= 40 && lengthCm <= 120)) {
    errors.lengthCm = 'La longitud debe estar entre 40 y 120 cm';
  }
  return errors;
}
