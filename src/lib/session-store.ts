"use client";

import { useSyncExternalStore, useCallback } from "react";
import { api } from "@/lib/client-api";
import type { PublicUser } from "@/lib/auth";

type Snapshot = { user: PublicUser | null; loading: boolean };

let snapshot: Snapshot = { user: null, loading: true };
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export async function loadSession(force = false) {
  if (inflight && !force) return inflight;
  inflight = (async () => {
    try {
      const user = await api<{ user: PublicUser | null }>("/api/auth/me");
      snapshot = { user: user.user, loading: false };
    } catch {
      snapshot = { user: null, loading: false };
    } finally {
      inflight = null;
      emit();
    }
  })();
  return inflight;
}

export function setSessionUser(user: PublicUser | null) {
  snapshot = { user, loading: false };
  emit();
}

export function useSession() {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => ({ user: null, loading: true }));

  const refresh = useCallback(() => loadSession(true), []);
  const start = useCallback(() => {
    loadSession(false);
  }, []);

  return { user: state.user, loading: state.loading, refresh, start };
}
