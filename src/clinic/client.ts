import { apiPath } from '../services/endpoint';
import { useEffect, useState } from 'react';
import type { Listing } from './core';
export async function clinic<T>(
  op: string,
  body: object,
  token?: string | null,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch(apiPath('/api/clinic/' + op), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: signal || AbortSignal.timeout(65000),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export function useCatalog(test: boolean, token?: string | null, change = 0, learning = false) {
  const [list, set] = useState<Listing[]>([]);
  useEffect(() => {
    let live = true;
    set([]);
    clinic<Listing[]>(learning ? 'learn/catalog' : 'catalog', { test }, token)
      .then((v) => {
        if (live) set(v);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [test, token, change, learning]);
  return list;
}
export function useStatus() {
  const [state, set] = useState<{
    configured: boolean;
    revision: string;
    storage?: string;
    renderLocal?: boolean;
    failure?: string;
  }>();
  useEffect(() => {
    if (import.meta.env?.MODE === 'practice') {
      set({ configured: false, revision: '—', storage: 'practice' });
      return;
    }
    fetch(apiPath('/api/clinic/status'), { cache: 'no-store', signal: AbortSignal.timeout(15000) })
      .then((r) => {
        if (!r.ok) throw Error('HTTP ' + r.status);
        return r.json();
      })
      .then(set)
      .catch((err) =>
        set({
          configured: false,
          revision: '—',
          failure: /^HTTP [0-9]{3}$/.test(err.message) ? err.message : 'offline',
        }),
      );
  }, []);
  return state;
}
export function download(text: string, name = 'ATHAR-plan.txt') {
  const href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
export const linkTo = (id: string) =>
  location.origin + location.pathname + '?lesson=' + encodeURIComponent(id);
