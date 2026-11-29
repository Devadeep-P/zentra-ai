"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CreditEntry, CustomerWithBalance } from "@/types/zentra";
import { formatINR, formatRelativeTime } from "@/lib/format";

interface CreditBookViewProps {
  onDataChanged: () => void;
}

export function CreditBookView({ onDataChanged }: CreditBookViewProps) {
  const [customers, setCustomers] = useState<CustomerWithBalance[]>([]);
  const [entries, setEntries] = useState<CreditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEntryForm, setShowEntryForm] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Entry form
  const [customerId, setCustomerId] = useState("");
  const [entryType, setEntryType] = useState<"CREDIT_GIVEN" | "PAYMENT_RECEIVED">(
    "CREDIT_GIVEN"
  );
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMode, setPaymentMode] = useState("UPI");

  // New customer form
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custAddress, setCustAddress] = useState("");

  async function fetchKhata() {
    setLoading(true);
    try {
      const [cRes, eRes] = await Promise.all([
        fetch("/api/customers"),
        fetch("/api/credits"),
      ]);
      const cData = await cRes.json();
      const eData = await eRes.json();
      const custs = (cData.customers ?? []) as CustomerWithBalance[];
      setCustomers(custs);
      setEntries(eData.entries ?? []);
      if (!customerId && custs.length > 0) {
        setCustomerId(custs[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchKhata();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totals = useMemo(() => {
    const receivable = customers.reduce((s, c) => s + c.balance, 0);
    const collected = entries
      .filter((e) => e.type === "PAYMENT_RECEIVED")
      .reduce((s, e) => s + e.amount, 0);
    const openAccounts = customers.filter((c) => c.balance > 0).length;
    return { receivable, collected, openAccounts };
  }, [customers, entries]);

  async function handleAddCustomer(e: React.FormEvent) {
    e.preventDefault();
    if (!custName.trim()) return;
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: custName.trim(),
        phone: custPhone.trim() || null,
        address: custAddress.trim() || null,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setCustName("");
      setCustPhone("");
      setCustAddress("");
      setShowCustomerForm(false);
      if (data.customer?.id) setCustomerId(data.customer.id);
      await fetchKhata();
      onDataChanged();
    }
  }

  async function handleRecordEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!customerId || !amount || Number(amount) <= 0) return;
    const res = await fetch("/api/credits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId,
        type: entryType,
        amount: Number(amount),
        description:
          description.trim() ||
          (entryType === "PAYMENT_RECEIVED"
            ? "Khata UPI settlement"
            : "Goods taken on Udhar"),
        paymentMode: entryType === "PAYMENT_RECEIVED" ? paymentMode : "UDHAR",
      }),
    });
    if (res.ok) {
      setAmount("");
      setDescription("");
      setShowEntryForm(false);
      await fetchKhata();
      onDataChanged();
    }
  }

  async function quickCollect(cust: CustomerWithBalance) {
    setCustomerId(cust.id);
    setEntryType("PAYMENT_RECEIVED");
    setAmount(String(cust.balance));
    setDescription(`Settlement from ${cust.name}`);
    setShowEntryForm(true);
  }

  async function quickGiveCredit(cust: CustomerWithBalance) {
    setCustomerId(cust.id);
    setEntryType("CREDIT_GIVEN");
    setAmount("");
    setDescription("");
    setShowEntryForm(true);
  }

  async function deleteEntry(id: string) {
    const res = await fetch(`/api/credits/${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchKhata();
      onDataChanged();
    }
  }

  function copyWhatsAppNudge(cust: CustomerWithBalance) {
    const msg = `Namaste ${cust.name} ji, gentle reminder from Sharma Handloom & Crafts: your Khata balance of ${formatINR(cust.balance)} is due. You can settle anytime via UPI. Thank you!`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    setCopiedId(cust.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Udhar / Digital Bahi
          </span>
          <h1 className="font-display text-[24px] font-semibold text-[#18181B]">
            Credit Book (Khata)
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCustomerForm((v) => !v)}
            className="h-10 px-3 rounded border border-[#18181B] bg-[#FAFAF7] text-[#18181B] text-[12px] font-semibold cursor-pointer"
          >
            + Customer
          </button>
          <button
            type="button"
            onClick={() => setShowEntryForm((v) => !v)}
            className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer"
          >
            + Khata Entry
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            To Collect
          </p>
          <p className="font-display text-[22px] font-semibold text-[#D84315] tabular-nums mt-1">
            {formatINR(totals.receivable)}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            Open Parties
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {totals.openAccounts}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            Collected
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {formatINR(totals.collected)}
          </p>
        </div>
      </div>

      {/* Add Customer Form */}
      {showCustomerForm && (
        <form
          onSubmit={handleAddCustomer}
          className="bg-[#FFFFFF] border border-[#18181B] rounded-lg p-4 space-y-3"
        >
          <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
            Add Khata Customer
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              required
              placeholder="Customer Name"
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
            <input
              placeholder="Phone (+91 ...)"
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
            <input
              placeholder="Locality / Address"
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomerForm(false)}
              className="h-9 px-3 text-[12px] text-[#5A413A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded bg-[#18181B] text-[#FAFAF7] text-[12px] font-semibold cursor-pointer"
            >
              Save Customer
            </button>
          </div>
        </form>
      )}

      {/* Record Khata Entry Form */}
      {showEntryForm && (
        <form
          onSubmit={handleRecordEntry}
          className="bg-[#FFFFFF] border border-[#D84315] rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-2">
            <h2 className="font-display text-[15px] font-semibold text-[#18181B]">
              Record Khata Transaction
            </h2>
            <button
              type="button"
              onClick={() => setShowEntryForm(false)}
              className="text-[12px] text-[#8D6E63] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] font-semibold"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Due: {formatINR(c.balance)})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEntryType("CREDIT_GIVEN")}
                className={`h-10 rounded text-[12px] font-bold uppercase cursor-pointer ${
                  entryType === "CREDIT_GIVEN"
                    ? "bg-[#D84315] text-[#FAFAF7]"
                    : "bg-[#F5F4F0] text-[#18181B] border border-[#EAE5DE]"
                }`}
              >
                Give Udhar
              </button>
              <button
                type="button"
                onClick={() => setEntryType("PAYMENT_RECEIVED")}
                className={`h-10 rounded text-[12px] font-bold uppercase cursor-pointer ${
                  entryType === "PAYMENT_RECEIVED"
                    ? "bg-[#18181B] text-[#FAFAF7]"
                    : "bg-[#F5F4F0] text-[#18181B] border border-[#EAE5DE]"
                }`}
              >
                Receive Payment
              </button>
            </div>

            <input
              type="number"
              required
              min="1"
              placeholder="Amount (₹)"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
            />
            {entryType === "PAYMENT_RECEIVED" ? (
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px]"
              >
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="BANK">Bank Transfer</option>
              </select>
            ) : (
              <input
                placeholder="Items / Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
              />
            )}
            {entryType === "PAYMENT_RECEIVED" && (
              <input
                placeholder="Payment note (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="sm:col-span-2 h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
              />
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="h-10 px-5 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer"
            >
              Save Khata Entry
            </button>
          </div>
        </form>
      )}

      {/* Customer Balances */}
      <section className="space-y-2.5">
        <h2 className="font-display text-[17px] font-semibold text-[#18181B]">
          Customer Accounts
        </h2>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
          {loading ? (
            <div className="p-6 text-center text-[13px] text-[#8D6E63]">
              Loading Khata accounts...
            </div>
          ) : (
            customers.map((c) => (
              <div
                key={c.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-[15px] font-semibold text-[#18181B]">
                      {c.name}
                    </h3>
                    {c.balance > 0 ? (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          c.hasOverdue
                            ? "bg-[#D84315] text-[#FAFAF7]"
                            : "bg-[#FFCCBC] text-[#D84315]"
                        }`}
                      >
                        {c.hasOverdue ? "Overdue" : "Due"}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5F4F0] text-[#5A413A] uppercase">
                        Settled
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#8D6E63] mt-0.5">
                    {c.phone || "No phone"} {c.address ? `• ${c.address}` : ""}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2">
                  <div className="text-left sm:text-right mr-2">
                    <p className="font-display text-[18px] font-semibold tabular-nums text-[#18181B]">
                      {formatINR(c.balance)}
                    </p>
                    <p className="text-[10px] text-[#8D6E63] uppercase">Balance</p>
                  </div>
                  {c.balance > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => quickCollect(c)}
                        className="h-8 px-2.5 rounded bg-[#D84315] text-[#FAFAF7] text-[11px] font-bold uppercase cursor-pointer"
                      >
                        Collect
                      </button>
                      <button
                        type="button"
                        onClick={() => copyWhatsAppNudge(c)}
                        className="h-8 px-2.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[#18181B] text-[11px] font-semibold cursor-pointer"
                      >
                        {copiedId === c.id ? "Copied!" : "Nudge"}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => quickGiveCredit(c)}
                    className="h-8 px-2.5 rounded border border-[#18181B] text-[#18181B] text-[11px] font-semibold cursor-pointer"
                  >
                    + Udhar
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Ledger Entries History */}
      <section className="space-y-2.5">
        <h2 className="font-display text-[17px] font-semibold text-[#18181B]">
          Recent Credit Ledger Entries
        </h2>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
          {entries.map((entry) => {
            const isPayment = entry.type === "PAYMENT_RECEIVED";
            return (
              <div
                key={entry.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                        isPayment
                          ? "bg-[#18181B] text-[#FAFAF7]"
                          : "bg-[#FFCCBC] text-[#D84315]"
                      }`}
                    >
                      {isPayment ? "Received" : "Udhar Given"}
                    </span>
                    <span className="text-[13px] font-semibold text-[#18181B] truncate">
                      {entry.customer?.name ?? "Customer"}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#5A413A] mt-1 truncate">
                    {entry.description}
                  </p>
                  <p className="text-[11px] text-[#8D6E63] mt-0.5">
                    {formatRelativeTime(entry.entryDate)} • {entry.paymentMode || "UDHAR"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-display text-[16px] font-semibold tabular-nums ${
                      isPayment ? "text-[#18181B]" : "text-[#D84315]"
                    }`}
                  >
                    {isPayment ? "−" : "+"}
                    {formatINR(entry.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteEntry(entry.id)}
                    className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#8D6E63] hover:text-[#ba1a1a] cursor-pointer"
                    aria-label="Delete credit entry"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
