/** The home as the server tells it: a snapshot, then live changes. No library needed. */
import { useSyncExternalStore } from 'react';

export type Value = boolean | number | string | null;

export interface Item {
  id: string;
  name: string;
  value: Value;
}

interface Sent {
  id: string;
  name?: string;
  on?: boolean;
  number?: number;
  text?: string;
}

export type Link = 'connecting' | 'up' | 'down';

export interface Home {
  items: ReadonlyMap<string, Item>;
  /** What was just asked for. It counts as true until the home answers, so a touch shows at once. */
  asked: ReadonlyMap<string, Value>;
  link: Link;
  notice: string;
  /** Counts how often everything was read afresh. */
  loads: number;
}

let home: Home = { items: new Map(), asked: new Map(), link: 'connecting', notice: '', loads: 0 };
const listeners = new Set<() => void>();
const set = (change: Partial<Home>) => {
  home = { ...home, ...change };
  for (const tell of listeners) tell();
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
export const useHome = () => useSyncExternalStore(subscribe, () => home);
export const useLoads = () => useSyncExternalStore(subscribe, () => home.loads);
export const useNotice = () => useSyncExternalStore(subscribe, () => home.notice);

let noticeTimer = 0;
export function say(notice: string, stay = false) {
  clearTimeout(noticeTimer);
  if (notice !== home.notice) set({ notice });
  if (notice && !stay) noticeTimer = window.setTimeout(() => set({ notice: '' }), 5000);
}

// ---- asking for something

const patience = new Map<string, number>();
const forget = (ids: Iterable<string>) => {
  const asked = new Map(home.asked);
  for (const id of ids) {
    clearTimeout(patience.get(id));
    patience.delete(id);
    asked.delete(id);
  }
  set({ asked });
};

export type Hope = [id: string, value: Value];

/** Sends a command. `hopes` are what it should change, shown until the home confirms them. */
export async function send(path: string, body: object = {}, hopes: Hope[] = []): Promise<boolean> {
  if (hopes.length) {
    const asked = new Map(home.asked);
    for (const [id, value] of hopes) {
      asked.set(id, value);
      clearTimeout(patience.get(id));
      patience.set(id, window.setTimeout(() => forget([id]), 4000));
    }
    set({ asked });
  }
  try {
    const answer = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Emberline': '1' },
      body: JSON.stringify(body),
    });
    if (answer.ok) return true;
    say(`That did not work: ${(await answer.text()).trim() || answer.status}`);
  } catch {
    say('The server did not answer. Check that this phone is on your Tailscale network.');
  }
  forget(hopes.map(([id]) => id));
  return false;
}

// ---- hearing what changed

function take(list: Sent[], fresh = false) {
  const items = fresh ? new Map<string, Item>() : new Map(home.items);
  const asked = new Map(home.asked);
  for (const { id, name, on, number, text } of list) {
    const value = on ?? number ?? text ?? null;
    items.set(id, { id, name: name ?? items.get(id)?.name ?? id, value });
    const hope = asked.get(id);
    const met =
      typeof hope === 'number' && typeof value === 'number' ? Math.abs(hope - value) < 1 : hope === value;
    if (asked.has(id) && (met || typeof hope !== typeof value)) {
      clearTimeout(patience.get(id));
      patience.delete(id);
      asked.delete(id);
    }
  }
  set({ items, asked, link: 'up', loads: home.loads + (fresh ? 1 : 0) });
}

let source: EventSource | null = null;
let retry = 0;
let again = 0;
const LOST = 'No connection to your home. Trying again.';
const lost = (why: string) => {
  set({ link: 'down' });
  say(why, true);
};

async function start() {
  clearTimeout(again);
  source?.close();
  let seq: number;
  try {
    const answer = await fetch('/api/home');
    if (!answer.ok) {
      throw new Error(answer.status === 403 ? 'This account may not control this home.' : 'The server had a problem.');
    }
    const all = (await answer.json()) as { seq: number; items: Sent[] };
    seq = all.seq;
    take(all.items, true);
    say('');
    retry = 0;
  } catch (e) {
    if (document.hidden) return;
    lost(e instanceof TypeError ? LOST : (e as Error).message);
    again = window.setTimeout(start, Math.min(30000, 1000 * 2 ** retry++));
    return;
  }
  source = new EventSource(`/api/changes/${seq}`);
  source.addEventListener('change', (e) => {
    if (home.link !== 'up') say('');
    take(JSON.parse(e.data).items);
  });
  source.addEventListener('reload', start);
  source.onopen = () => {
    if (home.link !== 'up') {
      set({ link: 'up' });
      say('');
    }
  };
  source.onerror = () => {
    lost(LOST);
    if (source?.readyState === EventSource.CLOSED) again = window.setTimeout(start, 3000);
  };
}

export function connect() {
  // Nothing is sent to a page that nobody sees. It reads everything afresh when it is seen again.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return void start();
    clearTimeout(again);
    source?.close();
  });
  void start();
}
