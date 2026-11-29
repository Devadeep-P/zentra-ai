"use client";

import React, { useMemo, useState } from "react";
import { DashboardSummary, NavSection, VoiceLog } from "@/types/zentra";
import { formatINR, formatRelativeTime } from "@/lib/format";
import { speakText } from "@/lib/tts";

interface DashboardViewProps {
  summary: DashboardSummary;
  shopName: string;
  ownerName: string;
  onOpenVoiceModal: (initialPhrase?: string, editingLog?: VoiceLog | null) => void;
  onNavigate: (section: NavSection) => void;
  onRefresh: () => void;
}

type FeedFilter = "ALL" | "SALE" | "INVENTORY" | "CREDIT" | "EXPENSE" | "NOTE";

function extractLogLanguage(log: VoiceLog): string | null {
  try {
    const parsed = JSON.parse(log.parsedPayload);
    return typeof parsed.detected_language === "string"
      ? parsed.detected_language.toUpperCase()
      : null;
  } catch {
    return null;
  }
}

export function DashboardView({
  summary,
  shopName,
  ownerName,
  onOpenVoiceModal,
  onNavigate,
  onRefresh,
}: DashboardViewProps) {
  const [filter, setFilter] = useState<FeedFilter>("ALL");
  const [busyLogId, setBusyLogId] = useState<string | null>(null);
  const { metrics, urgentAlerts, recentVoiceLogs } = summary;

  const filterCounts = useMemo(() => {
    const counts: Record<FeedFilter, number> = {
      ALL: recentVoiceLogs.length,
      SALE: 0,
      INVENTORY: 0,
      CREDIT: 0,
      EXPENSE: 0,
      NOTE: 0,
    };
    for (const log of recentVoiceLogs) {
      const key = log.detectedIntent as FeedFilter;
      if (key in counts) counts[key] += 1;
    }
    return counts;
  }, [recentVoiceLogs]);

  const filteredLogs = useMemo(() => {
    if (filter === "ALL") return recentVoiceLogs;
    return recentVoiceLogs.filter((l) => l.detectedIntent === filter);
  }, [recentVoiceLogs, filter]);

  async function handleVoiceAction(
    log: VoiceLog,
    action: "undo" | "confirm" | "cancel"
  ) {
    setBusyLogId(log.id);
    try {
      if (action === "confirm") {
        const res = await fetch("/api/transactions/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logId: log.id }),
        });
        const data = await res.json();
        if (data.status === "NEEDS_FOLLOWUP") {
          onOpenVoiceModal("", data.log ?? log);
          return;
        }
        if (data.tts_text) {
          speakText(data.tts_text, data.tts_locale || "en-IN", true);
        }
        onRefresh();
        return;
      }

      if (action === "cancel") {
        const res = await fetch("/api/transactions/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ logId: log.id }),
        });
        const data = await res.json();
        if (data.tts_text) {
          speakText(data.tts_text, data.tts_locale || "en-IN", true);
        }
        onRefresh();
        return;
      }

      const res = await fetch(`/api/voice-logs/${log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "undo" }),
      });
      if (res.ok) {
        onRefresh();
      }
    } finally {
      setBusyLogId(null);
    }
  }

  function speakDailySummary() {
    // Determine language from most recent voice log if available
    const lastLang = recentVoiceLogs.length > 0 ? extractLogLanguage(recentVoiceLogs[0]) : null;
    const lang = lastLang?.toLowerCase();

    const sales = metrics.totalSales.toLocaleString("en-IN");
    const profit = metrics.netProfit.toLocaleString("en-IN");
    const expenses = metrics.totalExpenses.toLocaleString("en-IN");
    const bills = metrics.salesCount;
    const khata = metrics.totalReceivableCredit.toLocaleString("en-IN");

    const firstName = ownerName.trim().split(/\s+/)[0] || "Merchant";
    let text: string;
    let locale: "te-IN" | "hi-IN" | "en-IN";

    if (lang === "te" || lang === "tenglish") {
      text = `Namaste ${firstName} gaaru. Meeru ivvaala ${bills} bills lo mottam rupees ${sales} ammina. Neta laabham rupees ${profit}, kharchu rupees ${expenses}. Khata bakaya rupees ${khata} undi.`;
      locale = "te-IN";
    } else if (lang === "hi" || lang === "hinglish") {
      text = `Namaste ${firstName} ji. Aaj ${bills} bills mein kul ₹${sales} ki bikri hui. Net profit ₹${profit}, kharcha ₹${expenses}. Khata mein ₹${khata} baaki hai.`;
      locale = "hi-IN";
    } else {
      text = `Namaste ${firstName} ji. Today's summary: ${bills} bills totalling ₹${sales} in sales. Net profit is ₹${profit} after ₹${expenses} in expenses. Khata receivable is ₹${khata}.`;
      locale = "en-IN";
    }

    speakText(text, locale, true);
  }

  const presetPhrases = [
    {
      icon: "shopping_bag",
      tone: "text-[#D84315]",
      tag: "EN • Sale",
      label: "“Sold 3 brass diyas to Priya for ₹1,860 via UPI”",
      phrase: "Sold 3 brass diyas to Priya for ₹1,860 via UPI",
    },
    {
      icon: "translate",
      tone: "text-[#18181B]",
      tag: "Hinglish",
      label: "“Ramesh ko 2,400 rupaye udhar khata mein likh do”",
      phrase: "Ramesh ko 2,400 rupaye udhar khata mein likh do",
    },
    {
      icon: "record_voice_over",
      tone: "text-[#8D6E63]",
      tag: "Tenglish",
      label: "“Rendu brass diyas Priya ki 1240 UPI ammanu”",
      phrase: "Rendu brass diyas Priya ki 1240 UPI ammanu",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Top Greeting & Shop Identity */}
      <section className="flex items-start justify-between gap-2 pt-1">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D84315] inline-block shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A] truncate">
              {shopName}
            </span>
          </div>
          <h1 className="font-display text-[22px] sm:text-[28px] font-semibold tracking-tight text-[#18181B] leading-tight">
            Namaste, {ownerName.split(" ")[0]} ji
          </h1>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
          <button
            type="button"
            onClick={speakDailySummary}
            className="h-9 w-9 sm:w-auto sm:px-3 rounded bg-[#FFFFFF] border border-[#EAE5DE] hover:border-[#D84315] text-[12px] font-semibold text-[#18181B] flex items-center justify-center sm:gap-1.5 cursor-pointer"
            title="Speak today's summary"
          >
            <span className="material-symbols-outlined text-[16px] text-[#D84315]">
              volume_up
            </span>
            <span className="hidden sm:inline">Summary</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("analytics")}
            className="h-9 w-9 sm:w-auto sm:px-3 rounded bg-[#F5F4F0] border border-[#EAE5DE] hover:border-[#D84315] text-[12px] font-semibold text-[#18181B] flex items-center justify-center sm:gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[#D84315]">
              query_stats
            </span>
            <span className="hidden sm:inline">Analytics</span>
          </button>
        </div>
      </section>

      {/* Hero Financial Cards: Total Sales & Net Profit */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A413A]">
              Total Sales (7D)
            </span>
            <span className="bg-[#FFCCBC] text-[#D84315] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider tabular-nums">
              {metrics.salesCount} Bills
            </span>
          </div>
          <div>
            <p className="font-display text-[32px] font-semibold tracking-[-0.03em] text-[#18181B] tabular-nums leading-none">
              {formatINR(metrics.totalSales)}
            </p>
            <p className="text-[12px] text-[#5A413A] mt-2 tabular-nums">
              Today:{" "}
              <span className="font-semibold text-[#18181B]">
                {formatINR(metrics.todaySales)}
              </span>{" "}
              ({metrics.todaySalesCount} sales)
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#EAE5DE] flex items-center justify-between text-[11px] text-[#8D6E63] tabular-nums">
            <span>UPI: {formatINR(metrics.upiTotal)}</span>
            <span>Cash: {formatINR(metrics.cashTotal)}</span>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A413A]">
              Net Profit
            </span>
            <span className="bg-[#18181B] text-[#FAFAF7] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider tabular-nums">
              {metrics.profitMarginPct}% Margin
            </span>
          </div>
          <div>
            <p
              className={`font-display text-[32px] font-semibold tracking-[-0.03em] tabular-nums leading-none ${
                metrics.netProfit >= 0 ? "text-[#D84315]" : "text-[#ba1a1a]"
              }`}
            >
              {formatINR(metrics.netProfit)}
            </p>
            <p className="text-[12px] text-[#5A413A] mt-2 tabular-nums">
              Gross Profit{" "}
              <span className="font-semibold text-[#18181B]">
                {formatINR(metrics.totalGrossProfit)}
              </span>{" "}
              − Expenses{" "}
              <span className="font-semibold text-[#18181B]">
                {formatINR(metrics.totalExpenses)}
              </span>
            </p>
          </div>
          <div className="pt-2.5 border-t border-[#EAE5DE] flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => onNavigate("credit")}
              className="text-[#D84315] font-semibold hover:underline cursor-pointer tabular-nums"
            >
              Khata Due: {formatINR(metrics.totalReceivableCredit)}
            </button>
            <button
              type="button"
              onClick={() => onNavigate("inventory")}
              className="text-[#5A413A] font-semibold hover:text-[#D84315] cursor-pointer tabular-nums"
            >
              {metrics.lowStockCount} Low Stock SKUs
            </button>
          </div>
        </div>
      </section>

      {/* Voice AI Mic Section (The Core Stage) */}
      <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-6 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 bg-[#F5F4F0] border border-[#EAE5DE] px-3 py-1 rounded mb-5">
          <span className="w-2 h-2 rounded-full bg-[#D84315] animate-pulse" />
          <span className="text-[10px] font-bold text-[#5A413A] tracking-wider uppercase">
            Telugu • Hindi • English • Hinglish / Tenglish Ready
          </span>
        </div>

        <div className="relative flex items-center justify-center my-2 w-36 h-36">
          <div className="absolute w-36 h-36 rounded-full bg-[#FED7CA]/45" />
          <div className="absolute w-28 h-28 rounded-full bg-[#FED7CA]" />
          <button
            type="button"
            onClick={() => onOpenVoiceModal("")}
            aria-label="Activate voice AI transaction entry"
            className="relative z-10 w-20 h-20 rounded-full bg-[#D84315] hover:bg-[#BF360C] active:scale-95 text-[#FAFAF7] flex items-center justify-center transition-transform cursor-pointer"
          >
            <span
              className="material-symbols-outlined text-[36px]"
              style={{ fontVariationSettings: '"FILL" 1' }}
            >
              mic
            </span>
          </button>
        </div>

        <div className="mt-4 max-w-sm">
          <p className="font-display text-[18px] font-semibold text-[#18181B]">
            Tap or hold to speak anything
          </p>
          <p className="text-[12px] text-[#5A413A] mt-1">
            Speak in Telugu, Hindi, or English to log sales, record Khata credit, track expenses, or check stock.
          </p>
        </div>

        <div className="w-full mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
              Try saying (Multilingual AI)
            </span>
            <span className="material-symbols-outlined text-[16px] text-[#8D6E63]">
              keyboard_double_arrow_right
            </span>
          </div>
          <div className="flex flex-col gap-2 text-left">
            {presetPhrases.map((preset) => (
              <button
                key={preset.tag}
                type="button"
                onClick={() => onOpenVoiceModal(preset.phrase)}
                className="flex items-center justify-between px-3 py-2.5 rounded bg-[#F5F4F0] hover:bg-[#EAE5DE]/60 border border-[#EAE5DE] text-[#18181B] w-full cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span
                    className={`material-symbols-outlined text-[18px] shrink-0 ${preset.tone}`}
                  >
                    {preset.icon}
                  </span>
                  <span className="text-[13px] truncate">{preset.label}</span>
                </div>
                <span
                  className={`text-[10px] uppercase font-bold shrink-0 tracking-wider ${preset.tone}`}
                >
                  {preset.tag}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* What To Do Today AI Priority Action Card */}
      <section className="bg-[#F5F4F0] border border-[#EAE5DE] rounded-lg p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[#D84315] text-[#FAFAF7] flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]">
                priority_high
              </span>
            </div>
            <h2 className="font-display text-[17px] font-semibold text-[#18181B]">
              What To Do Today AI
            </h2>
          </div>
          <span className="text-[10px] bg-[#D84315] text-[#FAFAF7] px-2 py-0.5 rounded font-bold uppercase tracking-wider">
            {urgentAlerts.length} Urgent
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {urgentAlerts.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] p-3 rounded text-[13px] text-[#5A413A]">
              All stock levels and customer Khata accounts are healthy today.
            </div>
          ) : (
            urgentAlerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                onClick={() => onNavigate(alert.targetView)}
                className="bg-[#FFFFFF] border border-[#EAE5DE] hover:border-[#D84315] p-3 rounded flex items-start gap-3 text-left cursor-pointer"
              >
                <span className="material-symbols-outlined text-[#D84315] text-[20px] mt-0.5 shrink-0">
                  {alert.type === "stock" ? "inventory" : "account_balance_wallet"}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#18181B] truncate">
                      {alert.title}
                    </span>
                    <span className="text-[10px] font-bold text-[#D84315] bg-[#FFCCBC] px-2 py-0.5 rounded uppercase shrink-0">
                      {alert.badge}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#5A413A] mt-0.5">{alert.detail}</p>
                </div>
              </button>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate(urgentAlerts[0]?.targetView ?? "analytics")}
          className="w-full h-11 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <span>Open Morning Action Plan</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </section>

      {/* Lower Feed: Recent Voice & AI Notes */}
      <section className="flex flex-col gap-3 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#18181B]">
              Recent Voice &amp; AI Notes
            </h2>
            <p className="text-[12px] text-[#5A413A]">
              Auto-parsed, confirmed, and reversible ledger actions
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVoiceModal("")}
            className="h-9 px-3 rounded bg-[#FFFFFF] border border-[#EAE5DE] hover:border-[#D84315] text-[12px] font-semibold text-[#18181B] flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-[#D84315]">
              add
            </span>
            <span>New Voice Note</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto py-1 no-scrollbar">
          {(
            [
              ["ALL", `All (${filterCounts.ALL})`],
              ["SALE", `Sales (${filterCounts.SALE})`],
              ["INVENTORY", `Inventory (${filterCounts.INVENTORY})`],
              ["CREDIT", `Udhar / Khata (${filterCounts.CREDIT})`],
              ["EXPENSE", `Expenses (${filterCounts.EXPENSE})`],
              ["NOTE", `Ideas (${filterCounts.NOTE})`],
            ] as [FeedFilter, string][]
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded text-[12px] font-semibold shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#18181B] text-[#FAFAF7]"
                    : "bg-[#F5F4F0] text-[#18181B] border border-[#EAE5DE] hover:border-[#D84315]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3">
          {filteredLogs.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-6 text-center text-[13px] text-[#5A413A]">
              No voice logs in this category yet. Tap the mic above to record one.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const isUndone = log.status === "UNDONE";
              const isCancelled = log.status === "CANCELLED";
              const isPending = log.status === "PENDING";
              const isBusy = busyLogId === log.id;
              const langBadge = extractLogLanguage(log);

              return (
                <article
                  key={log.id}
                  className={`bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 flex flex-col gap-3 ${
                    isUndone || isCancelled ? "opacity-65" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 bg-[#FED7CA] px-2 py-0.5 rounded text-[#5A413A] text-[10px] font-bold uppercase tracking-wider">
                        <span className="material-symbols-outlined text-[13px] text-[#D84315]">
                          {log.detectedIntent === "SALE"
                            ? "point_of_sale"
                            : log.detectedIntent === "CREDIT"
                            ? "menu_book"
                            : log.detectedIntent === "EXPENSE"
                            ? "receipt_long"
                            : log.detectedIntent === "INVENTORY"
                            ? "inventory_2"
                            : "lightbulb"}
                        </span>
                        {log.executionBadge}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                          log.status === "CONFIRMED"
                            ? "bg-[#18181B] text-[#FAFAF7]"
                            : log.status === "CORRECTED"
                            ? "bg-[#FFCCBC] text-[#D84315]"
                            : log.status === "PENDING"
                            ? "bg-[#FFF5F2] border border-[#D84315] text-[#D84315]"
                            : "bg-[#F5F4F0] text-[#8D6E63] border border-[#EAE5DE]"
                        }`}
                      >
                        {log.status}
                      </span>
                      {langBadge && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[#5A413A]">
                          {langBadge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-[#8D6E63]">
                      {formatRelativeTime(log.createdAt)} • {log.source}
                    </span>
                  </div>

                  <p className="text-[14px] text-[#18181B] leading-snug">
                    “{log.rawTranscript}”
                  </p>

                  <div className="bg-[#F5F4F0] border-l-[3px] border-l-[#D84315] p-3 rounded-r flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-[#18181B] uppercase tracking-wider">
                        {isPending
                          ? "Awaiting Confirmation"
                          : isCancelled
                          ? "Draft Cancelled"
                          : isUndone
                          ? "Action Reversed"
                          : "AI Execution Complete"}
                      </p>
                      <p className="text-[12px] text-[#5A413A] truncate mt-0.5">
                        {log.executionDetail}
                      </p>
                    </div>
                    {log.amount !== null && log.amount > 0 && (
                      <span className="font-display text-[17px] font-semibold text-[#18181B] tabular-nums shrink-0">
                        {log.detectedIntent === "EXPENSE" ? "-" : "+"}
                        {formatINR(log.amount)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {isPending && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleVoiceAction(log, "cancel")}
                          className="h-8 px-3 rounded bg-[#FAFAF7] border border-[#EAE5DE] hover:border-[#18181B] text-[#5A413A] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleVoiceAction(log, "confirm")}
                          className="h-8 px-3 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[11px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                        >
                          Confirm &amp; Execute
                        </button>
                      </>
                    )}
                    {!isUndone && !isCancelled && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onOpenVoiceModal("", log)}
                        className="h-8 px-3 rounded bg-[#FAFAF7] border border-[#EAE5DE] hover:border-[#18181B] text-[#18181B] text-[11px] font-semibold cursor-pointer"
                      >
                        {isPending ? "Review / Edit" : "Correct"}
                      </button>
                    )}
                    {!isUndone && !isCancelled && log.linkedEntityId && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleVoiceAction(log, "undo")}
                        className="h-8 px-3 rounded bg-[#FFF5F2] border border-[#FED7CA] hover:border-[#D84315] text-[#D84315] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? "Working..." : "Undo"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
