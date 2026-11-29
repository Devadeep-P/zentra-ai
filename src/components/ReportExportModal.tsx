"use client";

import React, { useEffect, useState } from "react";
import { formatINR } from "@/lib/format";

export interface ReportExportModalProps {
  open: boolean;
  onClose: () => void;
  shopName: string;
}

type Timeframe = "daily" | "weekly" | "monthly" | "yearly";
type ExportFormat = "pdf" | "csv" | "excel";

interface SectionOption {
  id: string;
  label: string;
  desc: string;
  icon: string;
}

const AVAILABLE_SECTIONS: SectionOption[] = [
  {
    id: "shop_details",
    label: "Shop & Owner Details",
    desc: "Shop name, owner name, location, store category & period details",
    icon: "storefront",
  },
  {
    id: "executive_summary",
    label: "Executive Summary",
    desc: "Total revenue, expenses, net profit, margin % & payment mode breakdown",
    icon: "monitoring",
  },
  {
    id: "sales",
    label: "Sales Report",
    desc: "Itemized transactions with product names, quantities, amounts & timestamps",
    icon: "point_of_sale",
  },
  {
    id: "inventory",
    label: "Inventory & Stock Status",
    desc: "Stock quantities, cost & selling prices, valuation & low-stock alerts",
    icon: "inventory_2",
  },
  {
    id: "khata",
    label: "Credit Book (Khata)",
    desc: "Customer-wise credit transactions, settled amounts & pending dues",
    icon: "menu_book",
  },
  {
    id: "expenses",
    label: "Expense Tracker",
    desc: "Categorized operating expenses and payment modes",
    icon: "receipt_long",
  },
];

export function ReportExportModal({ open, onClose, shopName }: ReportExportModalProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>("daily");
  const [format, setFormat] = useState<ExportFormat>("pdf");

  // Date controls
  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7); // YYYY-MM
  const currentYearStr = String(new Date().getFullYear()); // YYYY

  const [dailyDate, setDailyDate] = useState(todayStr);
  const [weeklyStart, setWeeklyStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().slice(0, 10);
  });
  const [weeklyEnd, setWeeklyEnd] = useState(todayStr);
  const [monthlyDate, setMonthlyDate] = useState(currentMonthStr);
  const [yearlyDate, setYearlyDate] = useState(currentYearStr);

  // Sections selection
  const [selectedSections, setSelectedSections] = useState<string[]>([
    "shop_details",
    "executive_summary",
    "sales",
    "inventory",
    "khata",
    "expenses",
  ]);

  // Preview counts
  const [previewData, setPreviewData] = useState<{
    counts: { sales: number; expenses: number; products: number; khataCustomers: number };
    summary: { totalSales: number; totalExpenses: number; netProfit: number; stockValuation: number };
    period: { formattedLabel: string };
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Fetch preview when timeframe or date params change
  useEffect(() => {
    if (!open) return;

    let startDate = "";
    let endDate = "";

    if (timeframe === "daily") {
      startDate = dailyDate;
    } else if (timeframe === "weekly") {
      startDate = weeklyStart;
      endDate = weeklyEnd;
    } else if (timeframe === "monthly") {
      startDate = monthlyDate;
    } else if (timeframe === "yearly") {
      startDate = yearlyDate;
    }

    const params = new URLSearchParams({
      timeframe,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    });

    setLoadingPreview(true);
    fetch(`/api/reports/preview?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setPreviewData(data);
        }
      })
      .catch((err) => console.error("Preview fetch error:", err))
      .finally(() => setLoadingPreview(false));
  }, [open, timeframe, dailyDate, weeklyStart, weeklyEnd, monthlyDate, yearlyDate]);

  if (!open) return null;

  const allSelected = selectedSections.length === AVAILABLE_SECTIONS.length;

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedSections([]);
    } else {
      setSelectedSections(AVAILABLE_SECTIONS.map((s) => s.id));
    }
  }

  function toggleSection(id: string) {
    if (selectedSections.includes(id)) {
      setSelectedSections(selectedSections.filter((s) => s !== id));
    } else {
      setSelectedSections([...selectedSections, id]);
    }
  }

  async function handleDownload() {
    if (selectedSections.length === 0) return;
    setExporting(true);
    setDownloadSuccess(false);

    try {
      let startDate = "";
      let endDate = "";
      if (timeframe === "daily") startDate = dailyDate;
      else if (timeframe === "weekly") {
        startDate = weeklyStart;
        endDate = weeklyEnd;
      } else if (timeframe === "monthly") startDate = monthlyDate;
      else if (timeframe === "yearly") startDate = yearlyDate;

      const res = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timeframe,
          startDate,
          endDate,
          sections: selectedSections,
          format,
        }),
      });

      if (!res.ok) {
        throw new Error("Export failed");
      }

      // Read filename from response header or compute
      const disposition = res.headers.get("Content-Disposition");
      let filename = `ZentraAI_${shopName}_Report.${format === "pdf" ? "html" : "csv"}`;
      if (disposition && disposition.includes("filename=")) {
        const matches = disposition.match(/filename="?([^"]+)"?/);
        if (matches && matches[1]) {
          filename = matches[1];
        }
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 4000);
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to download report. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#18181B]/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EAE5DE] bg-[#FAFAF7] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center shadow-xs">
              <span className="material-symbols-outlined text-[22px]">download</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-[17px] font-bold text-[#18181B]">
                  Download Business Report
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-bold font-display uppercase tracking-wider bg-[#FFCCBC] text-[#D84315] rounded">
                  {shopName}
                </span>
              </div>
              <p className="text-[12px] text-[#5A413A]">
                Customizable, print-ready reports &amp; CSV / Excel export
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg border border-[#EAE5DE] bg-[#FFFFFF] flex items-center justify-center text-[#18181B] hover:border-[#D84315] hover:text-[#D84315] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 1. Timeframe Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-bold uppercase tracking-wider text-[#5A413A] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#D84315]">
                  calendar_today
                </span>
                1. Select Timeframe
              </label>
              {previewData && (
                <span className="text-[11px] font-medium text-[#8D6E63]">
                  {previewData.period.formattedLabel}
                </span>
              )}
            </div>

            {/* Timeframe Tabs */}
            <div className="grid grid-cols-4 gap-2 p-1 bg-[#F5F4F0] rounded-lg border border-[#EAE5DE]">
              {(["daily", "weekly", "monthly", "yearly"] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setTimeframe(tf)}
                  className={`py-2 text-[12px] font-bold uppercase tracking-wide rounded-md transition-all cursor-pointer ${
                    timeframe === tf
                      ? "bg-[#D84315] text-[#FAFAF7] shadow-xs"
                      : "text-[#5A413A] hover:text-[#18181B] hover:bg-[#FFFFFF]/60"
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>

            {/* Date Pickers based on Timeframe */}
            <div className="mt-3 p-3 bg-[#FAFAF7] border border-[#EAE5DE] rounded-lg">
              {timeframe === "daily" && (
                <div className="flex items-center gap-3">
                  <span className="text-[12px] font-semibold text-[#18181B] shrink-0">
                    Specific Date:
                  </span>
                  <input
                    type="date"
                    value={dailyDate}
                    max={todayStr}
                    onChange={(e) => setDailyDate(e.target.value)}
                    className="px-3 py-1.5 text-[13px] bg-[#FFFFFF] border border-[#EAE5DE] rounded font-medium text-[#18181B] focus:border-[#D84315] outline-none"
                  />
                  {dailyDate === todayStr && (
                    <span className="text-[11px] font-bold text-[#D84315] bg-[#FFCCBC] px-2 py-0.5 rounded">
                      TODAY
                    </span>
                  )}
                </div>
              )}

              {timeframe === "weekly" && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[12px] font-semibold text-[#18181B] shrink-0">
                    Week Range:
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={weeklyStart}
                      max={weeklyEnd}
                      onChange={(e) => setWeeklyStart(e.target.value)}
                      className="px-2.5 py-1.5 text-[12px] bg-[#FFFFFF] border border-[#EAE5DE] rounded font-medium text-[#18181B] focus:border-[#D84315] outline-none"
                    />
                    <span className="text-[#8D6E63] text-[12px]">to</span>
                    <input
                      type="date"
                      value={weeklyEnd}
                      max={todayStr}
                      onChange={(e) => setWeeklyEnd(e.target.value)}
                      className="px-2.5 py-1.5 text-[12px] bg-[#FFFFFF] border border-[#EAE5DE] rounded font-medium text-[#18181B] focus:border-[#D84315] outline-none"
                    />
                  </div>
                  <span className="text-[11px] text-[#8D6E63]">
                    (Default: Past 7 days)
                  </span>
                </div>
              )}

              {timeframe === "monthly" && (
                <div className="flex items-center gap-3">
                  <span className="text-[12px] font-semibold text-[#18181B] shrink-0">
                    Select Month:
                  </span>
                  <input
                    type="month"
                    value={monthlyDate}
                    max={currentMonthStr}
                    onChange={(e) => setMonthlyDate(e.target.value)}
                    className="px-3 py-1.5 text-[13px] bg-[#FFFFFF] border border-[#EAE5DE] rounded font-medium text-[#18181B] focus:border-[#D84315] outline-none"
                  />
                </div>
              )}

              {timeframe === "yearly" && (
                <div className="flex items-center gap-3">
                  <span className="text-[12px] font-semibold text-[#18181B] shrink-0">
                    Select Year:
                  </span>
                  <select
                    value={yearlyDate}
                    onChange={(e) => setYearlyDate(e.target.value)}
                    className="px-3 py-1.5 text-[13px] bg-[#FFFFFF] border border-[#EAE5DE] rounded font-medium text-[#18181B] focus:border-[#D84315] outline-none cursor-pointer"
                  >
                    {[0, 1, 2, 3].map((offset) => {
                      const yr = String(new Date().getFullYear() - offset);
                      return (
                        <option key={yr} value={yr}>
                          Calendar Year {yr}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* 2. Choose Sections (Checkboxes) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-bold uppercase tracking-wider text-[#5A413A] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#D84315]">
                  checklist
                </span>
                2. Include Sections ({selectedSections.length}/{AVAILABLE_SECTIONS.length})
              </label>
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-[11px] font-bold text-[#D84315] hover:underline cursor-pointer uppercase"
              >
                {allSelected ? "Deselect All" : "Select All"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {AVAILABLE_SECTIONS.map((sec) => {
                const checked = selectedSections.includes(sec.id);
                return (
                  <label
                    key={sec.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer ${
                      checked
                        ? "bg-[#FFF5F2] border-[#FED7CA]"
                        : "bg-[#FAFAF7] border-[#EAE5DE] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSection(sec.id)}
                      className="mt-1 h-4 w-4 accent-[#D84315] rounded cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`material-symbols-outlined text-[16px] ${
                            checked ? "text-[#D84315]" : "text-[#71717A]"
                          }`}
                        >
                          {sec.icon}
                        </span>
                        <p
                          className={`text-[13px] font-bold ${
                            checked ? "text-[#18181B]" : "text-[#5A413A]"
                          }`}
                        >
                          {sec.label}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#8D6E63] mt-0.5 leading-snug">
                        {sec.desc}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
            {selectedSections.length === 0 && (
              <p className="text-[12px] text-[#B91C1C] font-semibold mt-2 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">warning</span>
                Please select at least one section to export.
              </p>
            )}
          </div>

          {/* 3. Export Format */}
          <div>
            <label className="text-[12px] font-bold uppercase tracking-wider text-[#5A413A] mb-2 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#D84315]">
                description
              </span>
              3. File Format
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setFormat("pdf")}
                className={`p-3 rounded-lg border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                  format === "pdf"
                    ? "bg-[#FFF5F2] border-[#D84315] text-[#D84315] font-bold"
                    : "bg-[#FAFAF7] border-[#EAE5DE] text-[#5A413A] hover:bg-[#F5F4F0]"
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">picture_as_pdf</span>
                <span className="text-[12px] uppercase">PDF Document</span>
                <span className="text-[10px] text-[#8D6E63] font-normal">Formatted &amp; Printable</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat("excel")}
                className={`p-3 rounded-lg border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                  format === "excel"
                    ? "bg-[#FFF5F2] border-[#D84315] text-[#D84315] font-bold"
                    : "bg-[#FAFAF7] border-[#EAE5DE] text-[#5A413A] hover:bg-[#F5F4F0]"
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">table_view</span>
                <span className="text-[12px] uppercase">Excel Compatible</span>
                <span className="text-[10px] text-[#8D6E63] font-normal">Spreadsheet Ready</span>
              </button>

              <button
                type="button"
                onClick={() => setFormat("csv")}
                className={`p-3 rounded-lg border flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                  format === "csv"
                    ? "bg-[#FFF5F2] border-[#D84315] text-[#D84315] font-bold"
                    : "bg-[#FAFAF7] border-[#EAE5DE] text-[#5A413A] hover:bg-[#F5F4F0]"
                }`}
              >
                <span className="material-symbols-outlined text-[24px]">dataset</span>
                <span className="text-[12px] uppercase">CSV Data</span>
                <span className="text-[10px] text-[#8D6E63] font-normal">Raw Tabular Export</span>
              </button>
            </div>
          </div>

          {/* 4. Live Preview Summary Box */}
          <div className="bg-[#F5F4F0] border border-[#EAE5DE] rounded-lg p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#5A413A] flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px] text-[#D84315]">
                  visibility
                </span>
                Period Records Preview
              </span>
              {loadingPreview ? (
                <span className="text-[11px] text-[#8D6E63] animate-pulse">Calculating live data...</span>
              ) : (
                <span className="text-[10px] font-bold uppercase text-[#D84315] bg-[#FFCCBC] px-2 py-0.5 rounded">
                  Live Snapshot
                </span>
              )}
            </div>

            {previewData ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="bg-[#FFFFFF] border border-[#EAE5DE] p-2 rounded">
                  <p className="text-[10px] text-[#8D6E63] uppercase font-bold">Sales Bills</p>
                  <p className="text-[15px] font-bold text-[#18181B] tabular-nums mt-0.5">
                    {previewData.counts.sales} bills
                  </p>
                  <p className="text-[11px] text-[#D84315] font-semibold tabular-nums">
                    {formatINR(previewData.summary.totalSales)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#EAE5DE] p-2 rounded">
                  <p className="text-[10px] text-[#8D6E63] uppercase font-bold">Expenses</p>
                  <p className="text-[15px] font-bold text-[#18181B] tabular-nums mt-0.5">
                    {previewData.counts.expenses} items
                  </p>
                  <p className="text-[11px] text-[#5A413A] font-semibold tabular-nums">
                    {formatINR(previewData.summary.totalExpenses)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#EAE5DE] p-2 rounded">
                  <p className="text-[10px] text-[#8D6E63] uppercase font-bold">Stock SKUs</p>
                  <p className="text-[15px] font-bold text-[#18181B] tabular-nums mt-0.5">
                    {previewData.counts.products} SKUs
                  </p>
                  <p className="text-[11px] text-[#15803D] font-semibold tabular-nums">
                    Val: {formatINR(previewData.summary.stockValuation)}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#EAE5DE] p-2 rounded">
                  <p className="text-[10px] text-[#8D6E63] uppercase font-bold">Khata Customers</p>
                  <p className="text-[15px] font-bold text-[#18181B] tabular-nums mt-0.5">
                    {previewData.counts.khataCustomers} accounts
                  </p>
                  <p className="text-[11px] text-[#C2410C] font-semibold tabular-nums">
                    Net: {formatINR(previewData.summary.netProfit)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[#8D6E63] text-center py-2">Loading snapshot...</p>
            )}
          </div>

          {/* Success banner */}
          {downloadSuccess && (
            <div className="p-3 bg-[#DCFCE7] border border-[#86EFAC] rounded-lg text-[#15803D] text-[13px] font-semibold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              Report downloaded successfully! Ready to print or share with your CA.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-[#EAE5DE] bg-[#FAFAF7] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg border border-[#EAE5DE] bg-[#FFFFFF] text-[#18181B] text-[13px] font-bold hover:bg-[#F5F4F0] cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={selectedSections.length === 0 || exporting}
            onClick={handleDownload}
            className={`px-5 py-2.5 rounded-lg text-[13px] font-bold flex items-center gap-2 cursor-pointer transition-all ${
              selectedSections.length === 0 || exporting
                ? "bg-[#EAE5DE] text-[#A1A1AA] cursor-not-allowed"
                : "bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] shadow-sm"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {exporting ? "hourglass_empty" : "download"}
            </span>
            {exporting ? "Generating Report..." : `Download ${format.toUpperCase()} Report`}
          </button>
        </div>
      </div>
    </div>
  );
}
