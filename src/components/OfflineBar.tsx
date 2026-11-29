"use client";

import React from "react";

interface OfflineBarProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  syncedCount: number;
  onSyncNow: () => void;
}

/**
 * Non-intrusive connectivity status bar — Terracotta & Ink design system.
 * Sits below the sticky header; only renders when offline or when there are
 * pending queued transactions waiting to sync.
 */
export function OfflineBar({
  isOnline,
  pendingCount,
  isSyncing,
  syncedCount,
  onSyncNow,
}: OfflineBarProps) {
  // Hide bar when online and nothing pending
  if (isOnline && pendingCount === 0) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="sticky top-16 z-30 w-full bg-[#FAFAF7] border-b border-[#D84315]/40"
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-5 h-9 flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[16px] text-[#D84315] shrink-0"
            aria-hidden="true"
          >
            signal_wifi_off
          </span>
          <span className="text-[12px] font-semibold text-[#D84315] flex-1 truncate">
            Offline — entries will sync automatically when reconnected
          </span>
          {pendingCount > 0 && (
            <span className="text-[11px] font-bold bg-[#FFCCBC] text-[#D84315] px-2 py-0.5 rounded tabular-nums shrink-0">
              {pendingCount} queued
            </span>
          )}
        </div>
      </div>
    );
  }

  // Online but still have items to sync (came back online)
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-16 z-30 w-full bg-[#FAFAF7] border-b border-[#EAE5DE]"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-5 h-9 flex items-center gap-2.5">
        {isSyncing ? (
          <>
            <span
              className="material-symbols-outlined text-[16px] text-[#5A413A] shrink-0 animate-spin"
              aria-hidden="true"
            >
              sync
            </span>
            <span className="text-[12px] font-semibold text-[#5A413A] flex-1 truncate">
              Syncing {syncedCount}/{pendingCount} offline entries…
            </span>
          </>
        ) : (
          <>
            <span
              className="material-symbols-outlined text-[16px] text-[#5A413A] shrink-0"
              aria-hidden="true"
            >
              cloud_sync
            </span>
            <span className="text-[12px] font-semibold text-[#5A413A] flex-1 truncate">
              Back online — {pendingCount} entr{pendingCount === 1 ? "y" : "ies"} waiting to sync
            </span>
            <button
              type="button"
              onClick={onSyncNow}
              className="text-[11px] font-bold text-[#D84315] hover:underline shrink-0 cursor-pointer"
            >
              Sync now
            </button>
          </>
        )}
      </div>
    </div>
  );
}
