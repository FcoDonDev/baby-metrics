import { csvFilename, measurementsToCsv, parseMeasurementsCsv, planImport } from '../csv';
import type { Child, Measurement } from '../types';

const child: Child = { id: 'c1', name: 'José Ángel', sex: 'M', birthDate: '2025-01-01' };
const m = (id: string, date: string, weightKg?: number, lengthCm?: number, childId = 'c1'): Measurement => ({
  id,
  childId,
  date,
  weightKg,
  lengthCm,
});
const today = '2025-12-31';

describe('measurementsToCsv', () => {
  it('writes BOM, header, sorted rows, decimal comma and empty cells', () => {
    const csv = measurementsToCsv(child, [m('2', '2025-03-01', 5.25), m('1', '2025-02-01', 4, 55.5)]);
    expect(csv).toBe('﻿fecha;peso_kg;longitud_cm\r\n2025-02-01;4;55,5\r\n2025-03-01;5,25;\r\n');
  });
  it('round-trips through the parser', () => {
    const csv = measurementsToCsv(child, [m('1', '2025-02-01', 4.1, 55.5), m('2', '2025-03-01', undefined, 60)]);
    expect(parseMeasurementsCsv(csv).rows).toEqual([
      { line: 2, date: '2025-02-01', weightKg: 4.1, lengthCm: 55.5 },
      { line: 3, date: '2025-03-01', lengthCm: 60 },
    ]);
  });
});

describe('csvFilename', () => {
  it('strips accents and spaces', () => {
    expect(csvFilename(child, '2025-06-15')).toBe('baby-metrics_JoseAngel_2025-06-15.csv');
  });
});

describe('parseMeasurementsCsv', () => {
  it('handles ; with CRLF, BOM and decimal comma', () => {
    const r = parseMeasurementsCsv('﻿fecha;peso_kg;longitud_cm\r\n2025-02-01;4,5;55\r\n');
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([{ line: 2, date: '2025-02-01', weightKg: 4.5, lengthCm: 55 }]);
  });
  it('handles , separator with quoted decimal comma and aliases', () => {
    const r = parseMeasurementsCsv('Date,Weight,Talla\n2025-02-01,"3,5",\n2025-03-01,4.2,58.5\n');
    expect(r.rows).toEqual([
      { line: 2, date: '2025-02-01', weightKg: 3.5 },
      { line: 3, date: '2025-03-01', weightKg: 4.2, lengthCm: 58.5 },
    ]);
  });
  it('converts DD-MM-YYYY and DD/MM/YYYY', () => {
    const r = parseMeasurementsCsv('fecha;peso\n05-02-2025;4\n6/3/2025;5');
    expect(r.rows.map((x) => x.date)).toEqual(['2025-02-05', '2025-03-06']);
  });
  it('reports row errors with line numbers and skips blank lines', () => {
    const r = parseMeasurementsCsv('fecha;peso_kg\n\nhola;4\n2025-02-01;abc\n');
    expect(r.rows).toEqual([]);
    expect(r.errors.map((e) => e.line)).toEqual([3, 4]);
    expect(r.errors[0].message).toMatch(/Fecha/);
    expect(r.errors[1].message).toMatch(/Peso/);
  });
  it('rejects a bad header and empty files', () => {
    expect(parseMeasurementsCsv('a;b\n1;2').errors).toHaveLength(1);
    expect(parseMeasurementsCsv('').errors).toHaveLength(1);
  });
});

describe('planImport', () => {
  it('adds valid rows, skips existing and in-file duplicates, reports invalid', () => {
    const parsed = parseMeasurementsCsv(
      [
        'fecha;peso_kg;longitud_cm',
        '2025-02-01;4;', // existing
        '2025-03-01;5;',
        '2025-03-01;5,1;', // dup in file
        '2025-04-01;99;', // invalid weight
        '2024-12-01;4;', // before birth
        '2025-05-01;;', // no values
        '2025-06-01;6;62',
      ].join('\n'),
    );
    const plan = planImport(child, [m('1', '2025-02-01', 4), m('x', '2025-03-01', 1, undefined, 'other')], parsed, today);
    expect(plan.toAdd).toEqual([{ date: '2025-03-01', weightKg: 5 }, { date: '2025-06-01', weightKg: 6, lengthCm: 62 }]);
    expect(plan.skippedDuplicates).toBe(2);
    expect(plan.invalid.map((e) => e.line)).toEqual([5, 6, 7]);
  });
});
