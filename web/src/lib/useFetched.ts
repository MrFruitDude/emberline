import { useCallback, useEffect, useState } from 'react';
import { useLoads } from './home';

export interface Fetched<T> {
  /** `null` until the first answer. What was read stays while a newer version is on its way. */
  data: T | null;
  failed: boolean;
  /** Another version is being read. */
  busy: boolean;
  again: () => void;
}

/** Reads an address, and again whenever `version` changes or the home was out of reach. */
export function useFetched<T>(address: string | null, version?: unknown): Fetched<T> {
  const loads = useLoads();
  const [state, setState] = useState<{ data: T | null; failed: boolean; busy: boolean }>({ data: null, failed: false, busy: false });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!address) return;
    const stop = new AbortController();
    setState((s) => ({ ...s, busy: true }));
    fetch(address, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => setState({ data, failed: false, busy: false }))
      .catch(() => !stop.signal.aborted && setState((s) => ({ ...s, failed: true, busy: false })));
    return () => stop.abort();
  }, [address, version, loads, tries]);
  return { ...state, again: useCallback(() => setTries((n) => n + 1), []) };
}
