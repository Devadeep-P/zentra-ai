"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Expense } from "@/types/zentra";
import {
  EXPENSE_CATEGORY_LABELS,
  formatINR,
  formatRelativeTime,
} from "@/lib/format";

interface ExpenseTrackerViewProps {
  onDataChanged: () => void;
}

const CATEGORIES = [
  "ALL",
  "INVENTORY_RESTOCK",
  "RENT",
  "PACKAGING",
  "TRANSPORT",
  "UTILITIES",
  "SALARY",
  "OTHER",
];

export function ExpenseTrackerView({ onDataChanged }: ExpenseTrackerViewProps) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("OTHER");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [vendor, setVendor] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function fetchExpenses() {
    setLoading(true);
    try {
      const res = await fetch("/api/expenses");
      const data = await res.json();
      setExpenses(data.expenses ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchExpenses();
  }, []);

  const filtered = useMemo(() => {
    if (categoryFilter === "ALL") return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [expenses, categoryFilter]);

  const stats = useMemo(() => {
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const cash = expenses
      .filter((e) => e.paymentMode === "CASH")
      .reduce((s, e) => s + e.amount, 0);
    const digital = total - cash;
    return { total, cash, digital };
  }, [expenses]);

  function openNew() {
    setEditingExpense(null);
    setTitle("");
    setCategory("OTHER");
    setAmount("");
    setPaymentMode("CASH");
    setVendor("");
    setNotes("");
    setShowForm(true);
  }

  function openEdit(exp: Expense) {
    setEditingExpense(exp);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setPaymentMode(exp.paymentMode);
    setVendor(exp.vendor ?? "");
    setNotes(exp.notes ?? "");
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !amount || Number(amount) <= 0) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        amount: Number(amount),
        paymentMode,
        vendor: vendor.trim() || null,
        notes: notes.trim() || null,
      };
      const res = editingExpense
        ? await fetch(`/api/expenses/${editingExpense.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/expenses", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (res.ok) {
        setShowForm(false);
        await fetchExpenses();
        onDataChanged();
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(id: string) {
    const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchExpenses();
      onDataChanged();
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Operating Costs &amp; Till Outflow
          </span>
          <h1 className="font-display text-[24px] font-semibold text-[#18181B]">
            Expense Tracker
          </h1>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Log Expense</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Total Outflow
          </p>
          <p className="font-display text-[22px] font-semibold text-[#D84315] tabular-nums mt-1">
            {formatINR(stats.total)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            Cash Till
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {formatINR(stats.cash)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            UPI / Bank
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {formatINR(stats.digital)}
          </p>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFFFF] border border-[#D84315] rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-2">
            <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
              {editingExpense ? "Edit Expense" : "Log New Shop Expense"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-[12px] text-[#8D6E63] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Expense Title (e.g. Kraft Boxes)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Amount (₹)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            >
              {CATEGORIES.filter((c) => c !== "ALL").map((cat) => (
                <option key={cat} value={cat}>
                  {EXPENSE_CATEGORY_LABELS[cat] ?? cat}
                </option>
              ))}
            </select>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK">Bank</option>
            </select>
            <input
              placeholder="Vendor / Payee"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            />
            <input
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : editingExpense ? "Update Expense" : "Save Expense"}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1 rounded text-[12px] font-semibold shrink-0 cursor-pointer ${
              categoryFilter === cat
                ? "bg-[#18181B] text-[#FAFAF7]"
                : "bg-[#F5F4F0] text-[#18181B] border border-[#EAE5DE]"
            }`}
          >
            {cat === "ALL" ? "All" : EXPENSE_CATEGORY_LABELS[cat] ?? cat}
          </button>
        ))}
      </div>

      {/* Expense List */}
      <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
        {loading ? (
          <div className="p-6 text-center text-[13px] text-[#8D6E63]">
            Loading expenses...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-[13px] text-[#8D6E63]">
            No expenses in this category.
          </div>
        ) : (
          filtered.map((exp) => (
            <div
              key={exp.id}
              className="p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFCCBC] text-[#D84315] uppercase">
                    {EXPENSE_CATEGORY_LABELS[exp.category] ?? exp.category}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[#5A413A] uppercase">
                    {exp.paymentMode}
                  </span>
                </div>
                <h3 className="font-display text-[15px] font-semibold text-[#18181B] mt-1">
                  {exp.title}
                </h3>
                <p className="text-[12px] text-[#8D6E63] mt-0.5">
                  {exp.vendor ? `${exp.vendor} • ` : ""}
                  {formatRelativeTime(exp.expenseDate)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-display text-[17px] font-semibold text-[#18181B] tabular-nums mr-1">
                  −{formatINR(exp.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(exp)}
                  className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#5A413A] hover:text-[#18181B] cursor-pointer"
                  aria-label="Edit expense"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteExpense(exp.id)}
                  className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#8D6E63] hover:text-[#ba1a1a] cursor-pointer"
                  aria-label="Delete expense"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
