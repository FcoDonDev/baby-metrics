import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { emptyState, loadState, newId, saveState } from './storage';
import type { AppState, Child, Measurement } from './types';

// Pure state transitions (exported for tests).
export const addChildTo = (s: AppState, c: Child): AppState => ({ ...s, children: [...s.children, c] });
export const updateChildIn = (s: AppState, c: Child): AppState => ({
  ...s,
  children: s.children.map((x) => (x.id === c.id ? c : x)),
});
export const deleteChildFrom = (s: AppState, id: string): AppState => ({
  ...s,
  children: s.children.filter((c) => c.id !== id),
  measurements: s.measurements.filter((m) => m.childId !== id),
});
export const addMeasurementTo = (s: AppState, m: Measurement): AppState => ({
  ...s,
  measurements: [...s.measurements, m],
});
export const addMeasurementsTo = (s: AppState, items: Measurement[]): AppState => ({
  ...s,
  measurements: [...s.measurements, ...items],
});
export const updateMeasurementIn = (s: AppState, m: Measurement): AppState => ({
  ...s,
  measurements: s.measurements.map((x) => (x.id === m.id ? m : x)),
});
export const deleteMeasurementFrom = (s: AppState, id: string): AppState => ({
  ...s,
  measurements: s.measurements.filter((m) => m.id !== id),
});

interface Store {
  ready: boolean;
  children: Child[];
  measurements: Measurement[];
  addChild: (c: Omit<Child, 'id'>) => Child;
  updateChild: (c: Child) => void;
  deleteChild: (id: string) => void;
  addMeasurement: (m: Omit<Measurement, 'id'>) => Measurement;
  addMeasurements: (childId: string, items: Omit<Measurement, 'id' | 'childId'>[]) => void;
  updateMeasurement: (m: Measurement) => void;
  deleteMeasurement: (id: string) => void;
  measurementsFor: (childId: string) => Measurement[];
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children: node }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [ready, setReady] = useState(false);
  const stateRef = useRef(state);

  useEffect(() => {
    let alive = true;
    loadState().then((s) => {
      if (!alive) return;
      stateRef.current = s;
      setState(s);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const apply = useCallback((fn: (s: AppState) => AppState) => {
    const next = fn(stateRef.current);
    stateRef.current = next;
    setState(next);
    void saveState(next);
  }, []);

  const value = useMemo<Store>(
    () => ({
      ready,
      children: state.children,
      measurements: state.measurements,
      addChild: (c) => {
        const child = { ...c, id: newId() };
        apply((s) => addChildTo(s, child));
        return child;
      },
      updateChild: (c) => apply((s) => updateChildIn(s, c)),
      deleteChild: (id) => apply((s) => deleteChildFrom(s, id)),
      addMeasurement: (m) => {
        const meas = { ...m, id: newId() };
        apply((s) => addMeasurementTo(s, meas));
        return meas;
      },
      addMeasurements: (childId, items) => {
        if (items.length === 0) return;
        const metas = items.map((i) => ({ ...i, childId, id: newId() }));
        apply((s) => addMeasurementsTo(s, metas));
      },
      updateMeasurement: (m) => apply((s) => updateMeasurementIn(s, m)),
      deleteMeasurement: (id) => apply((s) => deleteMeasurementFrom(s, id)),
      measurementsFor: (childId) =>
        state.measurements.filter((m) => m.childId === childId).sort((a, b) => a.date.localeCompare(b.date)),
    }),
    [ready, state, apply],
  );

  return <StoreContext.Provider value={value}>{node}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
