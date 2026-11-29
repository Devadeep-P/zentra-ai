"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AnalyticsTab,
  CustomerInsightsData,
  DashboardSummary,
  Product,
  ProfitabilityData,
  SalesReportData,
  StockTrendsData,
} from "@/types/zentra";
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatRelativeTime,
} from "@/lib/format";

interface AnalyticsViewProps {
  summary: DashboardSummary;
  activeTab: AnalyticsTab;
  onChangeTab: (tab: AnalyticsTab) => void;
  onDataChanged: () => void;
  onOpenReportModal?: () => void;
}

const TABS: { id: AnalyticsTab; label: string; icon: string }[] = [
  { id: "sales", label: "Sales Report", icon: "point_of_sale" },
  { id: "profitability", label: "Profitability", icon: "trending_up" },
  { id: "stock", label: "Stock Trends", icon: "analytics" },
  { id: "customers", label: "Customer Insights", icon: "groups" },
];

export function AnalyticsView({
  summary,
  activeTab,
  onChangeTab,
  onDataChanged,
  onOpenReportModal,
}: AnalyticsViewProps) {
  const [salesReport, setSalesReport] = useState<SalesReportData | null>(null);
  const [profitability, setProfitability] = useState<ProfitabilityData | null>(null);
  const [stockTrends, setStockTrends] = useState<StockTrendsData | null>(null);
  const [customerInsights, setCustomerInsights] =
    useState<CustomerInsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [productId, setProductId] = useState("");
  const [customItemName, setCustomItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [totalAmount, setTotalAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");
  const [customerName, setCustomerName] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchAnalyticsData = useCallback(async () => {
    setLoading(true);
    try {
      const [srRes, prRes, stRes, ciRes, prodRes] = await Promise.all([
        fetch("/api/analytics/sales-report", { cache: "no-store" }),
        fetch("/api/analytics/profitability", { cache: "no-store" }),
        fetch("/api/analytics/stock-trends", { cache: "no-store" }),
        fetch("/api/analytics/customer-insights", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
      ]);
      const [sr, pr, st, ci, pd] = await Promise.all([
        srRes.json(),
        prRes.json(),
        stRes.json(),
        ciRes.json(),
        prodRes.json(),
      ]);
      setSalesReport(sr);
      setProfitability(pr);
      setStockTrends(st);
      setCustomerInsights(ci);
      const prods = (pd.products ?? []) as Product[];
      setProducts(prods);
      if (!productId && prods.length > 0) {
        setProductId(prods[0].id);
        setTotalAmount(String(prods[0].sellingPrice));
      }
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [fetchAnalyticsData, summary.metrics.salesCount, summary.metrics.totalExpenses]);

  function handleProductChange(nextId: string) {
    setProductId(nextId);
    const found = products.find((p) => p.id === nextId);
    if (found) {
      setTotalAmount(
        String(found.sellingPrice * Math.max(1, Number(quantity || 1)))
      );
    }
  }

  function handleQtyChange(nextQty: string) {
    setQuantity(nextQty);
    const found = products.find((p) => p.id === productId);
    if (found) {
      setTotalAmount(
        String(found.sellingPrice * Math.max(1, Number(nextQty || 1)))
      );
    }
  }

  async function handleCreateSale(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: productId || null,
          itemName: customItemName.trim() || undefined,
          quantity: Number(quantity || 1),
          totalAmount: Number(totalAmount || 0),
          paymentMode,
          customerName: customerName.trim() || "Walk-in Customer",
        }),
      });
      if (res.ok) {
        setShowSaleForm(false);
        setCustomItemName("");
        setCustomerName("");
        await fetchAnalyticsData();
        onDataChanged();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSale(id: string) {
    const res = await fetch(`/api/sales/${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchAnalyticsData();
      onDataChanged();
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Live Database Aggregations
          </span>
          <h1 className="font-display text-[24px] font-semibold text-[#18181B]">
            Business Analytics
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {onOpenReportModal && (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="h-10 px-3.5 rounded border border-[#FED7CA] bg-[#FFF5F2] hover:bg-[#FFCCBC]/50 text-[#D84315] text-[12px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">download</span>
              <span>Export Report</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSaleForm((v) => !v)}
            className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
            <span>Record Sale</span>
          </button>
        </div>
      </div>

      {/* Sub-view Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeTab(t.id)}
              className={`h-9 px-3 rounded text-[12px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                active
                  ? "bg-[#18181B] text-[#FAFAF7]"
                  : "bg-[#FFFFFF] text-[#18181B] border border-[#EAE5DE] hover:border-[#D84315]"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Record Direct Sale Form */}
      {showSaleForm && (
        <form
          onSubmit={handleCreateSale}
          className="bg-[#FFFFFF] border border-[#D84315] rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-2">
            <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
              Record Direct Counter Sale
            </h2>
            <button
              type="button"
              onClick={() => setShowSaleForm(false)}
              className="text-[12px] text-[#8D6E63] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={productId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] font-semibold"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatINR(p.sellingPrice)} • {p.stockQty} left)
                </option>
              ))}
              <option value="">Custom Item (Manual)</option>
            </select>
            {!productId ? (
              <input
                required
                placeholder="Custom Item Name"
                value={customItemName}
                onChange={(e) => setCustomItemName(e.target.value)}
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
              />
            ) : (
              <input
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => handleQtyChange(e.target.value)}
                placeholder="Quantity"
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums"
              />
            )}
            <input
              type="number"
              required
              min="1"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder="Total Amount (₹)"
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums"
            />
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="CREDIT">Credit (Udhar)</option>
            </select>
            <input
              placeholder="Customer Name (optional)"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="sm:col-span-2 h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {saving ? "Recording..." : "Complete Sale"}
            </button>
          </div>
        </form>
      )}

      {loading && !salesReport ? (
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-6 text-center text-[13px] text-[#8D6E63]">
          Loading analytics aggregations...
        </div>
      ) : null}

      {/* TAB 1: SALES REPORT */}
      {activeTab === "sales" && salesReport && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Total Revenue</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {formatINR(salesReport.summary.totalRevenue)}
              </p>
            </div>
            <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#D84315]">Today Sales</p>
              <p className="font-display text-[20px] font-semibold text-[#D84315] tabular-nums mt-1">
                {formatINR(salesReport.summary.todayRevenue)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Avg Bill Value</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {formatINR(salesReport.summary.avgOrderValue)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Units Sold</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {salesReport.summary.totalUnits}
              </p>
            </div>
          </div>

          {/* 7-Day Revenue Bar Chart */}
          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-3">
            <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
              7-Day Sales Revenue Trend
            </h2>
            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3 border-b border-[#EAE5DE] pb-2">
              {(() => {
                const maxRev = Math.max(
                  1,
                  ...salesReport.dailySeries.map((d) => d.revenue)
                );
                return salesReport.dailySeries.map((d) => {
                  const pct = Math.max(4, Math.round((d.revenue / maxRev) * 100));
                  return (
                    <div
                      key={d.date}
                      className="flex flex-col items-center justify-end h-full gap-1"
                    >
                      <span className="text-[9px] font-bold text-[#5A413A] tabular-nums">
                        {d.revenue > 0 ? `${Math.round(d.revenue / 100) / 10}k` : "0"}
                      </span>
                      <div className="w-full flex justify-center items-end h-20">
                        <div
                          className="w-4 sm:w-5 bg-[#D84315] rounded-t-xs"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[#5A413A]">
                        {d.label.split(" ")[0]}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </section>

          {/* Payment Mode Split & Top Items */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-3">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                Payment Channels
              </h2>
              {salesReport.paymentModes.map((pm) => (
                <div key={pm.mode} className="space-y-1">
                  <div className="flex justify-between text-[12px] tabular-nums">
                    <span className="font-semibold text-[#18181B]">
                      {pm.mode} ({pm.count} bills)
                    </span>
                    <span className="text-[#5A413A]">
                      {formatINR(pm.amount)} ({pm.sharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F5F4F0] rounded-xs overflow-hidden">
                    <div
                      className={`h-full ${
                        pm.mode === "UPI"
                          ? "bg-[#D84315]"
                          : pm.mode === "CASH"
                          ? "bg-[#18181B]"
                          : "bg-[#8D6E63]"
                      }`}
                      style={{ width: `${pm.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-2.5">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                Top Selling Items
              </h2>
              {salesReport.topItems.slice(0, 5).map((item) => (
                <div
                  key={item.itemName}
                  className="flex items-center justify-between text-[12px] py-1 border-b border-[#EAE5DE] last:border-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-[#18181B] truncate">{item.itemName}</p>
                    <p className="text-[11px] text-[#8D6E63]">
                      {item.units} units • {item.orders} bills
                    </p>
                  </div>
                  <span className="font-display font-semibold text-[#D84315] tabular-nums shrink-0">
                    {formatINR(item.revenue)}
                  </span>
                </div>
              ))}
            </section>
          </div>

          {/* Sales Ledger */}
          <section className="space-y-2">
            <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
              Sales Ledger ({salesReport.recentSales.length})
            </h2>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
              {salesReport.recentSales.map((s) => (
                <div key={s.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[#18181B]">
                        {s.invoiceNo}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFCCBC] text-[#D84315]">
                        {s.paymentMode}
                      </span>
                    </div>
                    <p className="font-display text-[14px] font-semibold text-[#18181B] mt-1">
                      {s.quantity}× {s.itemName}
                    </p>
                    <p className="text-[11px] text-[#8D6E63]">
                      {s.customerName || "Walk-in"} • {formatRelativeTime(s.soldAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display text-[16px] font-semibold text-[#18181B] tabular-nums">
                      {formatINR(s.totalAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSale(s.id)}
                      className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#8D6E63] hover:text-[#ba1a1a] cursor-pointer"
                      aria-label={`Delete sale ${s.invoiceNo}`}
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: PROFITABILITY */}
      {activeTab === "profitability" && profitability && (
        <div className="space-y-4">
          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-2.5">
              <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
                Profit &amp; Loss Breakdown
              </h2>
              <span className="bg-[#18181B] text-[#FAFAF7] text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                {profitability.summary.netMarginPct}% Net Margin
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Revenue</p>
                <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums">
                  {formatINR(profitability.summary.revenue)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[#8D6E63]">COGS</p>
                <p className="font-display text-[20px] font-semibold text-[#5A413A] tabular-nums">
                  −{formatINR(profitability.summary.cogs)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Expenses</p>
                <p className="font-display text-[20px] font-semibold text-[#5A413A] tabular-nums">
                  −{formatINR(profitability.summary.operatingExpenses)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-[#D84315]">Net Profit</p>
                <p className="font-display text-[20px] font-semibold text-[#D84315] tabular-nums">
                  {formatINR(profitability.summary.netProfit)}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-2.5">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                Product Profit Ranking
              </h2>
              {profitability.productMargins.map((pm) => (
                <div
                  key={pm.name}
                  className="flex items-center justify-between text-[12px] py-1.5 border-b border-[#EAE5DE] last:border-0"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-[#18181B] truncate">{pm.name}</p>
                    <p className="text-[11px] text-[#8D6E63]">
                      {pm.units} sold • {pm.marginPct}% gross margin
                    </p>
                  </div>
                  <span className="font-display font-semibold text-[#D84315] tabular-nums shrink-0">
                    +{formatINR(pm.profit)}
                  </span>
                </div>
              ))}
            </section>

            <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4 space-y-2.5">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                Expense Cost Centers
              </h2>
              {profitability.expensesByCategory.map((ex) => (
                <div key={ex.category} className="space-y-1">
                  <div className="flex justify-between text-[12px] tabular-nums">
                    <span className="font-semibold text-[#18181B]">
                      {EXPENSE_CATEGORY_LABELS[ex.category] ?? ex.category}
                    </span>
                    <span className="text-[#5A413A]">
                      {formatINR(ex.amount)} ({ex.sharePct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F5F4F0] rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-[#18181B]"
                      style={{ width: `${ex.sharePct}%` }}
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: STOCK TRENDS */}
      {activeTab === "stock" && stockTrends && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Total Units</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {stockTrends.summary.totalUnitsOnHand}
              </p>
            </div>
            <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#D84315]">Reorder Needed</p>
              <p className="font-display text-[20px] font-semibold text-[#D84315] tabular-nums mt-1">
                {stockTrends.summary.lowStockCount} SKUs
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Cost Value</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {formatINR(stockTrends.summary.totalCostValue)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Retail Value</p>
              <p className="font-display text-[20px] font-semibold text-[#D84315] tabular-nums mt-1">
                {formatINR(stockTrends.summary.totalRetailValue)}
              </p>
            </div>
          </div>

          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
            <div className="p-3.5 bg-[#F5F4F0] flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                SKU Sell-Through &amp; Days Cover
              </h2>
              <span className="text-[11px] font-semibold text-[#5A413A]">7D Velocity</span>
            </div>
            {stockTrends.skuTrends.map((sku) => (
              <div
                key={sku.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-[14px] font-semibold text-[#18181B]">
                      {sku.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        sku.status === "CRITICAL"
                          ? "bg-[#D84315] text-[#FAFAF7]"
                          : sku.status === "LOW"
                          ? "bg-[#FFCCBC] text-[#D84315]"
                          : "bg-[#F5F4F0] text-[#5A413A]"
                      }`}
                    >
                      {sku.status}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#5A413A] mt-0.5 tabular-nums">
                    On hand: {sku.stockQty} {sku.unit} • Sold 7d: {sku.unitsSold7d} •
                    Cover: {sku.daysCover >= 99 ? "30+ days" : `${sku.daysCover} days`}
                  </p>
                </div>
                {sku.reorderSuggestedQty > 0 && (
                  <span className="text-[11px] font-bold text-[#D84315] bg-[#FFF5F2] border border-[#FED7CA] px-2.5 py-1 rounded shrink-0">
                    Reorder +{sku.reorderSuggestedQty}
                  </span>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TAB 4: CUSTOMER INSIGHTS */}
      {activeTab === "customers" && customerInsights && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Customers</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {customerInsights.summary.totalCustomers}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Repeat Buyers</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {customerInsights.summary.repeatBuyers}
              </p>
            </div>
            <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#D84315]">Khata Due</p>
              <p className="font-display text-[20px] font-semibold text-[#D84315] tabular-nums mt-1">
                {formatINR(customerInsights.summary.totalOutstanding)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
              <p className="text-[10px] font-bold uppercase text-[#8D6E63]">Collection Rate</p>
              <p className="font-display text-[20px] font-semibold text-[#18181B] tabular-nums mt-1">
                {customerInsights.summary.collectionRatePct}%
              </p>
            </div>
          </div>

          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
            <div className="p-3.5 bg-[#F5F4F0] flex items-center justify-between">
              <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
                Top Buyers &amp; Khata Exposure
              </h2>
              <span className="text-[11px] font-semibold text-[#5A413A]">LTV &amp; Due</span>
            </div>
            {customerInsights.topCustomers.map((c) => (
              <div
                key={c.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-[14px] font-semibold text-[#18181B]">
                      {c.name}
                    </span>
                    {c.hasOverdue && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#D84315] text-[#FAFAF7] uppercase">
                        Overdue
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#5A413A] mt-0.5 tabular-nums">
                    {c.orderCount} orders • Avg ticket {formatINR(c.avgTicket)} •{" "}
                    {c.address || "Chandni Chowk"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display text-[15px] font-semibold text-[#18181B] tabular-nums">
                    {formatINR(c.totalSpend)}
                  </p>
                  <p className="text-[11px] font-semibold text-[#D84315] tabular-nums">
                    {c.khataBalance > 0
                      ? `Due: ${formatINR(c.khataBalance)}`
                      : "Khata Clear"}
                  </p>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
