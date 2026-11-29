"use client";

import { useCallback, useEffect, useState } from "react";
import { flushQueue, readQueue } from "@/lib/offline-queue";

export interface OnlineStatus {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  syncedCount: number;
  triggerFlush: () => void;
}

export function useOnlineStatus(
  shopId: string,
  onSyncComplete?: () => void
): OnlineStatus {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState(0);

  const refreshPendingCount = useCallback(() => {
    setPendingCount(readQueue(shopId).length);
  }, [shopId]);

  const triggerFlush = useCallback(async () => {
    if (isSyncing) return;
    const count = readQueue(shopId).length;
    if (count === 0) return;
    setIsSyncing(true);
    setSyncedCount(0);
    try {
      const n = await flushQueue(shopId, (done) => setSyncedCount(done));
      if (n > 0) {
        onSyncComplete?.();
      }
    } finally {
      setIsSyncing(false);
      refreshPendingCount();
    }
  }, [isSyncing, shopId, onSyncComplete, refreshPendingCount]);

  useEffect(() => {
    refreshPendingCount();

    function handleOnline() {
      setIsOnline(true);
    }
    function handleOffline() {
      setIsOnline(false);
      refreshPendingCount();
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refreshPendingCount]);

  useEffect(() => {
    if (isOnline && pendingCount > 0) {
      triggerFlush();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline, shopId]);

  return { isOnline, pendingCount, isSyncing, syncedCount, triggerFlush };
}
