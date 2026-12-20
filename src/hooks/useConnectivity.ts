import { useCallback, useEffect, useRef, useState } from 'react';

export type ConnectivityTransition = 'went-online' | 'went-offline' | null;

export interface ConnectivityState {
  isOnline: boolean;
  isChecking: boolean;
  connectionType: string | null;
  lastChangedAt: number;
  lastTransition: ConnectivityTransition;
  clearTransition: () => void;
  recheck: () => Promise<boolean>;
}

interface NetworkInfo {
  type?: string;
  effectiveType?: string;
  addEventListener?: (name: string, fn: () => void) => void;
  removeEventListener?: (name: string, fn: () => void) => void;
}

function readNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine;
}

function readConnectionType(): string | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as unknown as { connection?: NetworkInfo };
  const conn = nav.connection;
  if (!conn) return null;
  return conn.type || conn.effectiveType || null;
}

type ProbeOutcome = 'online' | 'offline' | 'inconclusive';

/**
 * Real active HTTP probe bypassing browser/SW caches.
 * Distinguishes true network failure (offline / Airplane Mode) from proxy/server/auth responses
 * so we do not falsely confirm "Modo Avião ativo" when the server is simply redirecting or slow.
 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      cache: 'no-store',
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

async function probeRealNetwork(timeoutMs = 3500): Promise<ProbeOutcome> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return readNavigatorOnline() ? 'online' : 'offline';
  }

  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  try {
    const res = await fetchWithTimeout(
      `${import.meta.env.BASE_URL}ping.txt?t=${nonce}`,
      { method: 'GET' },
      timeoutMs
    );
    if (res.ok) {
      const body = (await res.text()).trim();
      if (body === 'ok') return 'online';
      // Non-'ok' 200 (e.g. HTML from a proxy/auth gate or old SW fallback) is NOT proof of Airplane Mode
      return 'inconclusive';
    }
    if (res.status === 0) {
      return 'offline';
    }
    return 'inconclusive';
  } catch (err) {
    // AbortError means timeout (slow network), not necessarily Airplane Mode
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'inconclusive';
    }
    // TypeError (e.g. Failed to fetch) indicates actual network unavailability
    if (navigator.onLine === false) return 'offline';
    return 'offline';
  }
}

async function resolveProbeForManualCheck(): Promise<boolean> {
  const outcome = await probeRealNetwork(3500);
  if (outcome === 'online') return true;
  if (outcome === 'offline') return false;

  // Inconclusive (timeout or a non-'ok' response): give the network one more,
  // longer chance via the SAME no-cache, network-only endpoint. Do not fall
  // back to fetching "/" or any other app page — those are precached by the
  // service worker and can be answered from local cache while fully offline,
  // which would wrongly report "online" and give false certainty of a
  // connection.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  const retryOutcome = await probeRealNetwork(6000);
  if (retryOutcome === 'online') return true;
  if (retryOutcome === 'offline') return false;
  // Still inconclusive after retrying (e.g. a slow proxy that never fully
  // times out nor answers "ok"): err on the side of "still connected".
  // Declaring "offline" here, when the device may truly still have
  // internet, would wrongly unlock the Modo Avião gate — exactly the
  // false certainty this check must avoid.
  return readNavigatorOnline();
}

export function useConnectivity(): ConnectivityState {
  const [isOnline, setIsOnline] = useState<boolean>(readNavigatorOnline);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [connectionType, setConnectionType] = useState<string | null>(
    readConnectionType
  );
  const [lastChangedAt, setLastChangedAt] = useState<number>(() => Date.now());
  const [lastTransition, setLastTransition] =
    useState<ConnectivityTransition>(null);

  const isOnlineRef = useRef<boolean>(readNavigatorOnline());
  const probeInFlightRef = useRef<Promise<boolean> | null>(null);
  const consecutiveOfflineRef = useRef<number>(0);

  const applyStatus = useCallback((nextOnline: boolean) => {
    const prev = isOnlineRef.current;
    isOnlineRef.current = nextOnline;
    setIsOnline(nextOnline);
    setConnectionType(readConnectionType());
    if (nextOnline) {
      consecutiveOfflineRef.current = 0;
    }
    if (prev !== nextOnline) {
      setLastChangedAt(Date.now());
      setLastTransition(nextOnline ? 'went-online' : 'went-offline');
    }
  }, []);

  const clearTransition = useCallback(() => {
    setLastTransition(null);
  }, []);

  // Auto-dismiss transient "Conexão restabelecida" banner so it doesn't linger forever
  useEffect(() => {
    if (lastTransition !== 'went-online') return;
    const id = window.setTimeout(() => setLastTransition(null), 6000);
    return () => window.clearTimeout(id);
  }, [lastTransition, lastChangedAt]);

  const runProbe = useCallback(
    async (manual = false): Promise<boolean> => {
      if (probeInFlightRef.current) {
        return probeInFlightRef.current;
      }
      if (manual) setIsChecking(true);

      const promise = (
        manual
          ? resolveProbeForManualCheck().then((reachable) => {
              applyStatus(reachable);
              return reachable;
            })
          : probeRealNetwork(3500).then((outcome) => {
              if (outcome === 'online') {
                applyStatus(true);
                return true;
              }
              if (outcome === 'offline') {
                // Trust browser offline immediately; on background polls while navigator.onLine is true,
                // require 2 consecutive failures to avoid false Airplane Mode flashes.
                consecutiveOfflineRef.current += 1;
                if (
                  navigator.onLine === false ||
                  !isOnlineRef.current ||
                  consecutiveOfflineRef.current >= 2
                ) {
                  applyStatus(false);
                  return false;
                }
                return isOnlineRef.current;
              }
              // Inconclusive (proxy/auth redirect or timeout): do NOT falsely confirm Airplane Mode
              consecutiveOfflineRef.current = 0;
              return isOnlineRef.current;
            })
      ).finally(() => {
        probeInFlightRef.current = null;
        if (manual) setIsChecking(false);
      });

      probeInFlightRef.current = promise;
      return promise;
    },
    [applyStatus]
  );

  const recheck = useCallback((): Promise<boolean> => {
    return runProbe(true);
  }, [runProbe]);

  useEffect(() => {
    // Immediate probe on mount to catch stale initial navigator.onLine
    runProbe(false);

    const handleOnline = () => {
      // Confirm via real probe quickly without falsely flapping offline
      applyStatus(true);
      runProbe(false);
    };
    const handleOffline = () => {
      // Browser explicitly reported offline
      consecutiveOfflineRef.current = 2;
      applyStatus(false);
      runProbe(false);
    };
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        runProbe(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocusOrVisible);
    window.addEventListener('pageshow', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    const nav = navigator as unknown as { connection?: NetworkInfo };
    const conn = nav.connection;
    const handleConnChange = () => {
      runProbe(false);
    };
    if (conn?.addEventListener) {
      conn.addEventListener('change', handleConnChange);
    }

    // Active polling every 3s so disabling/enabling Airplane Mode is detected promptly
    // even on mobile browsers that do not fire 'online'/'offline' reliably.
    const pollId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        runProbe(false);
      }
    }, 3000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocusOrVisible);
      window.removeEventListener('pageshow', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      if (conn?.removeEventListener) {
        conn.removeEventListener('change', handleConnChange);
      }
      window.clearInterval(pollId);
    };
  }, [applyStatus, runProbe]);

  return {
    isOnline,
    isChecking,
    connectionType,
    lastChangedAt,
    lastTransition,
    clearTransition,
    recheck,
  };
}
