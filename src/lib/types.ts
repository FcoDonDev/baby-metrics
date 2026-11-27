export type Sex = 'M' | 'F';

export interface Child {
  id: string;
  name: string;
  sex: Sex;
  /** YYYY-MM-DD */
  birthDate: string;
}

export interface Measurement {
  id: string;
  childId: string;
  /** YYYY-MM-DD */
  date: string;
  weightKg?: number;
  lengthCm?: number;
}

export interface AppState {
  version: 1;
  children: Child[];
  measurements: Measurement[];
}
