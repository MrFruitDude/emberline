import { useEffect, useState } from 'react';

/** Reads an address, and again whenever `version` changes. `null` until the first answer. What was
 * read stays while a newer version is on its way. */
export function useFetched<T>(address: string | null, version?: unknown): { data: T | null; failed: boolean } {
  const [state, setState] = useState<{ data: T | null; failed: boolean }>({ data: null, failed: false });
  useEffect(() => {
    if (!address) return;
    let gone = false;
    fetch(address)
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => !gone && setState({ data, failed: false }))
      .catch(() => !gone && setState((s) => ({ ...s, failed: true })));
    return () => {
      gone = true;
    };
  }, [address, version]);
  return state;
}
