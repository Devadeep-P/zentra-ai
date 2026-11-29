"use client";

/**
 * ZENTRA AI — Shop-Scoped Offline Transaction Queue
 * Persists pending voice/manual transactions to localStorage scoped by shopId
 * when the network is unavailable. On reconnect, flushes them to /api/transactions/confirm.
 */

export interface QueuedTransaction {
  id: string;
  shopId: string;
  createdAt: string;
  transcript: string;
  intent: string;
  detected_language: string;
  entities: Record<string, unknown>;
  retries: number;
}

const QUEUE_KEY = "zentra_offline_queue_v2";

export function readQueue(shopId?: string): QueuedTransaction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return shopId ? parsed.filter((q) => q.shopId === shopId) : parsed;
  } catch {
    return [];
  }
}

export function enqueueTransaction(
  tx: Omit<QueuedTransaction, "id" | "createdAt" | "retries">
): QueuedTransaction {
  const item: QueuedTransaction = {
    ...tx,
    id: `offline_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    retries: 0,
  };
  const queue = readQueue();
  queue.push(item);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export function removeFromQueue(id: string): void {
  const queue = readQueue().filter((q) => q.id !== id);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export function incrementRetry(id: string): void {
  const queue = readQueue().map((q) =>
    q.id === id ? { ...q, retries: q.retries + 1 } : q
  );
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

export async function flushQueue(
  shopId?: string,
  onProgress?: (synced: number, total: number) => void
): Promise<number> {
  const queue = readQueue(shopId);
  if (queue.length === 0) return 0;

  let synced = 0;
  for (const item of queue) {
    try {
      const res = await fetch("/api/transactions/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopId: item.shopId,
          transcript: item.transcript,
          intent: item.intent,
          detected_language: item.detected_language,
          entities: item.entities,
        }),
      });
      if (res.ok) {
        removeFromQueue(item.id);
        synced++;
        onProgress?.(synced, queue.length);
      } else {
        incrementRetry(item.id);
      }
    } catch {
      incrementRetry(item.id);
    }
  }
  return synced;
}
