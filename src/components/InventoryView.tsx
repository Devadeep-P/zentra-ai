"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Product } from "@/types/zentra";
import { formatINR } from "@/lib/format";

interface InventoryViewProps {
  onDataChanged: () => void;
}

export function InventoryView({ onDataChanged }: InventoryViewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("Handicrafts");
  const [formUnit, setFormUnit] = useState("pcs");
  const [formCost, setFormCost] = useState("");
  const [formSell, setFormSell] = useState("");
  const [formStock, setFormStock] = useState("");
  const [formThreshold, setFormThreshold] = useState("5");
  const [formSupplier, setFormSupplier] = useState("");
  const [saving, setSaving] = useState(false);

  async function fetchProducts() {
    setLoading(true);
    try {
      const res = await fetch("/api/products");
      const data = await res.json();
      setProducts(data.products ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ["ALL", ...Array.from(set)];
  }, [products]);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
      if (lowStockOnly && p.stockQty > p.lowStockThreshold) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.supplier ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, categoryFilter, lowStockOnly, search]);

  const stats = useMemo(() => {
    const lowCount = products.filter((p) => p.stockQty <= p.lowStockThreshold).length;
    const valuation = products.reduce((s, p) => s + p.stockQty * p.costPrice, 0);
    return { total: products.length, lowCount, valuation };
  }, [products]);

  function openNewForm() {
    setEditingProduct(null);
    setFormName("");
    setFormCategory("Handicrafts");
    setFormUnit("pcs");
    setFormCost("");
    setFormSell("");
    setFormStock("10");
    setFormThreshold("5");
    setFormSupplier("");
    setShowForm(true);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
    setFormName(product.name);
    setFormCategory(product.category);
    setFormUnit(product.unit);
    setFormCost(String(product.costPrice));
    setFormSell(String(product.sellingPrice));
    setFormStock(String(product.stockQty));
    setFormThreshold(String(product.lowStockThreshold));
    setFormSupplier(product.supplier ?? "");
    setShowForm(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        category: formCategory.trim(),
        unit: formUnit.trim(),
        costPrice: Number(formCost || 0),
        sellingPrice: Number(formSell || 0),
        stockQty: Number(formStock || 0),
        lowStockThreshold: Number(formThreshold || 5),
        supplier: formSupplier.trim() || null,
      };
      const res = editingProduct
        ? await fetch(`/api/products/${editingProduct.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/products", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (res.ok) {
        setShowForm(false);
        await fetchProducts();
        onDataChanged();
      }
    } finally {
      setSaving(false);
    }
  }

  async function adjustStock(id: string, delta: number) {
    const res = await fetch(`/api/products/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stockDelta: delta }),
    });
    if (res.ok) {
      await fetchProducts();
      onDataChanged();
    }
  }

  async function deleteProduct(id: string) {
    const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
    if (res.ok) {
      await fetchProducts();
      onDataChanged();
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Godown &amp; Shelf Control
          </span>
          <h1 className="font-display text-[24px] font-semibold text-[#18181B]">
            Inventory &amp; Stock Insights
          </h1>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Add SKU</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            Total SKUs
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {stats.total}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#5A413A]">
            Stock Value
          </p>
          <p className="font-display text-[22px] font-semibold text-[#18181B] tabular-nums mt-1">
            {formatINR(stats.valuation)}
          </p>
        </div>
        <div className="bg-[#FFF5F2] border border-[#FED7CA] rounded-lg p-3">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#D84315]">
            Low Stock
          </p>
          <p className="font-display text-[22px] font-semibold text-[#D84315] tabular-nums mt-1">
            {stats.lowCount}
          </p>
        </div>
      </div>

      {/* Add / Edit Product Form */}
      {showForm && (
        <form
          onSubmit={handleSaveProduct}
          className="bg-[#FFFFFF] border border-[#D84315] rounded-lg p-4 space-y-3"
        >
          <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-2">
            <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
              {editingProduct ? `Edit ${editingProduct.name}` : "Add New Inventory Item"}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-[12px] font-semibold text-[#8D6E63] hover:text-[#18181B] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Product Name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
            <input
              placeholder="Category (e.g. Handicrafts, Textiles)"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Cost Price (₹)"
              value={formCost}
              onChange={(e) => setFormCost(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Selling Price (₹)"
              value={formSell}
              onChange={(e) => setFormSell(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
            />
            <input
              type="number"
              required
              min="0"
              placeholder="Stock Qty"
              value={formStock}
              onChange={(e) => setFormStock(e.target.value)}
              className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Unit (pcs/sets)"
                value={formUnit}
                onChange={(e) => setFormUnit(e.target.value)}
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
              />
              <input
                type="number"
                min="1"
                placeholder="Alert Threshold"
                value={formThreshold}
                onChange={(e) => setFormThreshold(e.target.value)}
                className="h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] tabular-nums focus:border-[#D84315] focus:outline-none"
              />
            </div>
            <input
              placeholder="Supplier / Karigar Name"
              value={formSupplier}
              onChange={(e) => setFormSupplier(e.target.value)}
              className="sm:col-span-2 h-10 px-3 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : editingProduct ? "Update Product" : "Save Product"}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-[18px] text-[#8D6E63] absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product, or supplier..."
              className="w-full h-10 pl-9 pr-3 rounded bg-[#FFFFFF] border border-[#EAE5DE] text-[13px] focus:border-[#D84315] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setLowStockOnly((v) => !v)}
            className={`h-10 px-3 rounded text-[12px] font-semibold border cursor-pointer shrink-0 ${
              lowStockOnly
                ? "bg-[#D84315] text-[#FAFAF7] border-[#D84315]"
                : "bg-[#FFFFFF] text-[#18181B] border-[#EAE5DE]"
            }`}
          >
            Low Stock Only
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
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
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Ledger List */}
      <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg divide-y divide-[#EAE5DE]">
        {loading ? (
          <div className="p-6 text-center text-[13px] text-[#8D6E63]">
            Loading inventory...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6 text-center text-[13px] text-[#8D6E63]">
            No matching inventory items.
          </div>
        ) : (
          filtered.map((p) => {
            const isLow = p.stockQty <= p.lowStockThreshold;
            const margin = p.sellingPrice - p.costPrice;
            return (
              <div
                key={p.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-[15px] font-semibold text-[#18181B]">
                      {p.name}
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[#5A413A] uppercase">
                      {p.sku}
                    </span>
                    {isLow && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFCCBC] text-[#D84315] uppercase">
                        Low: {p.stockQty} {p.unit}
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#5A413A] mt-1 tabular-nums">
                    {p.category} • Sell {formatINR(p.sellingPrice)} / Cost{" "}
                    {formatINR(p.costPrice)} • Margin +{formatINR(margin)}
                  </p>
                  {p.supplier && (
                    <p className="text-[11px] text-[#8D6E63] mt-0.5">
                      Supplier: {p.supplier}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <div className="flex items-center border border-[#EAE5DE] rounded bg-[#F5F4F0]">
                    <button
                      type="button"
                      onClick={() => adjustStock(p.id, -1)}
                      className="w-8 h-8 flex items-center justify-center text-[#18181B] hover:text-[#D84315] font-bold cursor-pointer"
                      aria-label={`Decrease ${p.name} stock`}
                    >
                      −
                    </button>
                    <span className="px-2.5 text-[13px] font-display font-bold tabular-nums text-[#18181B]">
                      {p.stockQty} {p.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustStock(p.id, 1)}
                      className="w-8 h-8 flex items-center justify-center text-[#18181B] hover:text-[#D84315] font-bold cursor-pointer"
                      aria-label={`Increase ${p.name} stock`}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => adjustStock(p.id, 5)}
                    className="h-8 px-2.5 rounded bg-[#FFF5F2] border border-[#FED7CA] text-[#D84315] text-[11px] font-bold cursor-pointer"
                  >
                    +5
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(p)}
                    className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#5A413A] hover:text-[#18181B] cursor-pointer"
                    aria-label={`Edit ${p.name}`}
                  >
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProduct(p.id)}
                    className="w-8 h-8 rounded border border-[#EAE5DE] flex items-center justify-center text-[#8D6E63] hover:text-[#ba1a1a] cursor-pointer"
                    aria-label={`Delete ${p.name}`}
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
