import { todayYMD, validateMeasurement } from './validation';
import type { Child, Measurement } from './types';

const BOM = '﻿';
const HEADER = 'fecha;peso_kg;longitud_cm';

export interface CsvRow {
  /** 1-based physical line in the file */
  line: number;
  /** YYYY-MM-DD (not yet checked against the calendar) */
  date: string;
  weightKg?: number;
  lengthCm?: number;
}
export interface CsvError {
  line: number;
  message: string;
}
export interface ParsedCsv {
  rows: CsvRow[];
  errors: CsvError[];
}
export interface NewMeasurement {
  date: string;
  weightKg?: number;
  lengthCm?: number;
}
export interface ImportPlan {
  toAdd: NewMeasurement[];
  skippedDuplicates: number;
  invalid: CsvError[];
}

const fmt = (n: number | undefined) => (n == null ? '' : String(n).replace('.', ','));

export function measurementsToCsv(_child: Child, measurements: Measurement[]): string {
  const rows = [...measurements]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => `${m.date};${fmt(m.weightKg)};${fmt(m.lengthCm)}`);
  return BOM + [HEADER, ...rows].join('\r\n') + '\r\n';
}

/** `baby-metrics_<nombre-sin-acentos-ni-espacios>_<YYYY-MM-DD>.csv` */
export function csvFilename(child: Child, today: string = todayYMD()): string {
  const name =
    child.name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '') || 'nino';
  return `baby-metrics_${name}_${today}.csv`;
}

/** Splits one line, honoring double quotes ("" is an escaped quote). */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const DATE_NAMES = ['fecha', 'date'];
const WEIGHT_NAMES = ['peso_kg', 'peso', 'weight'];
const LENGTH_NAMES = ['longitud_cm', 'longitud', 'talla', 'length'];

const findCol = (header: string[], names: string[]) => header.findIndex((h) => names.includes(h));

function normalizeDate(s: string): string | null {
  let y: string, mo: string, d: string;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (m) [, y, mo, d] = m;
  else if ((m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s))) [, d, mo, y] = m;
  else return null;
  return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
}

/** undefined when empty, null when invalid. */
function parseNumber(s: string): number | undefined | null {
  if (s === '') return undefined;
  if (!/^\d+([.,]\d+)?$/.test(s)) return null;
  return Number(s.replace(',', '.'));
}

export function parseMeasurementsCsv(text: string): ParsedCsv {
  const lines = text.replace(/^﻿/, '').split(/\r\n|\n|\r/);
  const rows: CsvRow[] = [];
  const errors: CsvError[] = [];

  const headerIdx = lines.findIndex((l) => l.trim() !== '');
  if (headerIdx < 0) return { rows, errors: [{ line: 1, message: 'El archivo está vacío' }] };

  const headerLine = lines[headerIdx];
  const sep = headerLine.includes(';') ? ';' : ',';
  const header = splitLine(headerLine, sep).map((h) => h.toLowerCase());
  const dateCol = findCol(header, DATE_NAMES);
  const weightCol = findCol(header, WEIGHT_NAMES);
  const lengthCol = findCol(header, LENGTH_NAMES);
  if (dateCol < 0 || (weightCol < 0 && lengthCol < 0)) {
    errors.push({
      line: headerIdx + 1,
      message: 'Encabezado inválido: se esperan las columnas fecha, peso_kg y/o longitud_cm',
    });
    return { rows, errors };
  }

  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (lines[i].trim() === '') continue;
    const line = i + 1;
    const cells = splitLine(lines[i], sep);
    const rawDate = cells[dateCol] ?? '';
    const date = normalizeDate(rawDate);
    if (!date) {
      errors.push({ line, message: `Fecha inválida "${rawDate}"` });
      continue;
    }
    const weight = weightCol >= 0 ? parseNumber(cells[weightCol] ?? '') : undefined;
    const length = lengthCol >= 0 ? parseNumber(cells[lengthCol] ?? '') : undefined;
    if (weight === null) {
      errors.push({ line, message: `Peso inválido "${cells[weightCol]}"` });
      continue;
    }
    if (length === null) {
      errors.push({ line, message: `Longitud inválida "${cells[lengthCol]}"` });
      continue;
    }
    const row: CsvRow = { line, date };
    if (weight !== undefined) row.weightKg = weight;
    if (length !== undefined) row.lengthCm = length;
    rows.push(row);
  }
  return { rows, errors };
}

export function planImport(
  child: Child,
  existing: Measurement[],
  parsed: ParsedCsv,
  today: string = todayYMD(),
): ImportPlan {
  const seen = new Set(existing.filter((m) => m.childId === child.id).map((m) => m.date));
  const toAdd: NewMeasurement[] = [];
  const invalid: CsvError[] = [];
  let skippedDuplicates = 0;

  for (const r of parsed.rows) {
    if (seen.has(r.date)) {
      skippedDuplicates++;
      continue;
    }
    const errs = validateMeasurement(r, child.birthDate, today);
    if (Object.keys(errs).length > 0) {
      invalid.push({ line: r.line, message: Object.values(errs).join('. ') });
      continue;
    }
    seen.add(r.date);
    const item: NewMeasurement = { date: r.date };
    if (r.weightKg !== undefined) item.weightKg = r.weightKg;
    if (r.lengthCm !== undefined) item.lengthCm = r.lengthCm;
    toAdd.push(item);
  }
  return { toAdd, skippedDuplicates, invalid };
}
