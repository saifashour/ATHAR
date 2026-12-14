import { clinic } from '../clinic/client';
import { followId } from '../learn/impact';
import { parseDeepLink } from '../utils/atharLogic';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Experience, ImpactChain, Initiative, LearnerSession } from '../types.ts';
import {
  getCollectionName,
  sanitizeExperienceForFirestore,
  sanitizeImpactChainForFirestore,
  sanitizeInitiativeForFirestore,
  sanitizeSessionForFirestore,
} from '../utils/atharLogic.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

// Run startup connectivity probe once
void testConnection();

export function subscribeAtharCollections(
  testMode: boolean,
  callbacks: {
    onExperiences: (items: Experience[]) => void;
    onInitiatives: (items: Initiative[]) => void;
    onSessions: (items: LearnerSession[]) => void;
    onImpactChains: (items: ImpactChain[]) => void;
    onError: (err: Error) => void;
  },
  teamToken: string | null = null,
): () => void {
  const unsubscribers: Array<() => void> = [];

  const attach = <T extends { id: string; createdAt?: number }>(
    base: 'experiences' | 'initiatives' | 'sessions' | 'impactChains',
    onData: (items: T[]) => void,
  ) => {
    const colName = getCollectionName(base, testMode);
    const constraint =
      base === 'initiatives'
        ? teamToken
          ? where('status', 'in', ['pending_review', 'published'])
          : where('status', '==', 'published')
        : where('createdAt', '>', 0);
    const q = query(collection(db, colName), constraint, limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: T[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as T), id: d.id });
        });
        list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        onData(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, colName);
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      },
    );
    unsubscribers.push(unsub);
  };

  let generation = 0;
  attach<Initiative>('initiatives', callbacks.onInitiatives);
  if (teamToken) {
    const opened = new Map<string, { encrypted: string; exp: Experience }>();
    attach<Experience>('experiences', async (items) => {
      const current = ++generation;
      const ready: Experience[] = [];
      for (const item of items) {
        if (generation !== current) return;
        const encrypted = (item.facts as { encrypted?: string })?.encrypted;
        if (!encrypted) {
          ready.push(item);
          continue;
        }
        try {
          const cached = opened.get(item.id);
          const exp =
            cached?.encrypted === encrypted
              ? cached.exp
              : await clinic<Experience>(
                  'open-source',
                  { test: testMode, id: item.id, encrypted },
                  teamToken,
                );
          if (generation !== current) return;
          opened.set(item.id, { encrypted, exp });
          ready.push(exp);
        } catch {
          if (generation === current) callbacks.onError(new Error('Unable to open a private source'));
        }
      }
      if (generation === current) callbacks.onExperiences(ready);
    });
    attach<LearnerSession>('sessions', callbacks.onSessions);
    attach<ImpactChain>('impactChains', callbacks.onImpactChains);
  } else {
    // A private follow-up or referral only needs the exact documents named in the link.
    const loadLinked = () => {
      const current = ++generation;
      const { initiativeId, refChainId } = parseDeepLink(location.search, location.hash);
      const id = new URLSearchParams(location.hash.slice(1)).get('follow');
      callbacks.onSessions([]);
      callbacks.onImpactChains([]);
      if (!initiativeId) return;
      const linked = async <T extends { initiativeId: string }>(
        base: 'sessions' | 'impactChains',
        ids: string[],
        dispatch: (items: T[]) => void,
      ) => {
        try {
          const snaps = await Promise.all(
            ids.map((key) => getDocFromServer(doc(db, getCollectionName(base, testMode), key))),
          );
          const data = snaps
            .filter((s) => s.exists() && s.data()?.initiativeId === initiativeId)
            .map((s) => ({ ...s.data(), id: s.id }) as unknown as T);
          if (current === generation) dispatch(data);
        } catch (error) {
          if (current === generation) callbacks.onError(error as Error);
        }
      };
      if (id && /^[A-Za-z0-9_-]{1,128}$/.test(id))
        void linked('sessions', [id, followId(id)], callbacks.onSessions);
      if (refChainId) void linked('impactChains', [refChainId], callbacks.onImpactChains);
    };
    loadLinked();
    window.addEventListener('hashchange', loadLinked);
    window.addEventListener('popstate', loadLinked);
    unsubscribers.push(() => {
      window.removeEventListener('hashchange', loadLinked);
      window.removeEventListener('popstate', loadLinked);
    });
  }
  return () => {
    ++generation;
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch {
        // ignore unsubscribe cleanup errors
      }
    });
  };
}

export async function saveExperience(
  exp: Experience,
  testMode: boolean,
  teamToken: string,
): Promise<Experience> {
  const clean = sanitizeExperienceForFirestore(exp);
  const colName = getCollectionName('experiences', testMode);
  const docPath = `${colName}/${clean.id}`;
  try {
    const packed = await clinic<Experience>(
      'pack-source',
      { test: testMode, experience: clean },
      teamToken,
    );
    await setDoc(doc(db, colName, clean.id), packed);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function saveInitiative(init: Initiative, testMode: boolean): Promise<Initiative> {
  const clean = sanitizeInitiativeForFirestore(init);
  const colName = getCollectionName('initiatives', testMode);
  const docPath = `${colName}/${clean.id}`;
  try {
    await setDoc(doc(db, colName, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function publishInitiative(id: string, testMode: boolean): Promise<void> {
  const colName = getCollectionName('initiatives', testMode);
  const docPath = `${colName}/${id}`;
  try {
    await updateDoc(doc(db, colName, id), {
      status: 'published',
      publishedAt: Date.now(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function saveLearnerSession(
  session: LearnerSession,
  testMode: boolean,
): Promise<LearnerSession> {
  const clean = sanitizeSessionForFirestore(session);
  const colName = getCollectionName('sessions', testMode);
  const docPath = `${colName}/${clean.id}`;
  try {
    await setDoc(doc(db, colName, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function saveImpactChain(chain: ImpactChain, testMode: boolean): Promise<ImpactChain> {
  const clean = sanitizeImpactChainForFirestore(chain);
  const colName = getCollectionName('impactChains', testMode);
  const docPath = `${colName}/${clean.id}`;
  try {
    await setDoc(doc(db, colName, clean.id), clean);
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function markImpactChainOpened(id: string, testMode: boolean): Promise<void> {
  const colName = getCollectionName('impactChains', testMode);
  const docPath = `${colName}/${id}`;
  try {
    await updateDoc(doc(db, colName, id), { opened: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function wipeIsolatedTestData(): Promise<number> {
  const bases: Array<'experiences' | 'initiatives' | 'sessions' | 'impactChains'> = [
    'experiences',
    'initiatives',
    'sessions',
    'impactChains',
  ];
  let deleted = 0;
  for (const base of bases) {
    const colName = getCollectionName(base, true); // Strictly isolated test collections ONLY
    try {
      const constraint =
        base === 'initiatives'
          ? where('status', 'in', ['pending_review', 'published'])
          : where('createdAt', '>', 0);
      const snap = await getDocs(query(collection(db, colName), constraint, limit(100)));
      for (const d of snap.docs) {
        await deleteDoc(d.ref);
        deleted += 1;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colName);
    }
  }
  return deleted;
}

export async function runIsolatedDbReadWriteCheck(): Promise<{ ok: boolean; detail: string }> {
  const colName = getCollectionName('diagnostics', true);
  const diagId = `diag_${Date.now()}`;
  const ref = doc(db, colName, diagId);
  try {
    const payload = {
      id: diagId,
      createdAt: Date.now(),
      probe: 'athar-isolated-rw-check',
    };
    await setDoc(ref, payload);
    const snap = await getDocFromServer(ref);
    const readOk = snap.exists() && snap.data()?.probe === 'athar-isolated-rw-check';
    await deleteDoc(ref);
    if (!readOk) {
      return { ok: false, detail: 'Write succeeded but read-back mismatch' };
    }
    return { ok: true, detail: `Read, write & cleanup verified in ${colName}` };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : 'Isolated Firestore R/W failed',
    };
  }
}
