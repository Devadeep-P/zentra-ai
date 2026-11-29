"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/format";

interface ShopWithMetrics {
  id: string;
  shopName: string;
  shopType: string;
  location: string;
  metrics: {
    totalSales: number;
    netProfit: number;
    salesCount: number;
    productCount: number;
    khataDue: number;
  };
}

interface ShopsManagerViewProps {
  userName: string;
  initialActiveShopId: string;
}

const SHOP_TYPES = [
  "Kirana & General Store",
  "Handloom & Crafts",
  "Textiles & Apparel",
  "Hardware & Electrical",
  "Pharmacy & Medical",
  "Bakery & Dairy",
  "Other Retail",
];

export function ShopsManagerView({
  userName,
  initialActiveShopId,
}: ShopsManagerViewProps) {
  const router = useRouter();
  const [shops, setShops] = useState<ShopWithMetrics[]>([]);
  const [activeShopId, setActiveShopId] = useState(initialActiveShopId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState(SHOP_TYPES[0]);
  const [newLocation, setNewLocation] = useState("");
  const [saving, setSaving] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("");
  const [editLocation, setEditLocation] = useState("");

  const loadShops = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/shops", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setShops(data.shops || []);
      if (data.activeShopId) setActiveShopId(data.activeShopId);
    } catch {
      setError("Failed to load shops");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadShops();
  }, [loadShops]);

  async function handleSwitch(shopId: string) {
    setError(null);
    const res = await fetch("/api/shops/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId }),
    });
    if (res.ok) {
      setActiveShopId(shopId);
      router.push("/");
      router.refresh();
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: newName.trim(),
          shopType: newType,
          location: newLocation.trim(),
          switchToNew: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      setNewName("");
      setNewLocation("");
      setShowCreate(false);
      await loadShops();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create shop");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(id: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/shops/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopName: editName.trim(),
          shopType: editType.trim(),
          location: editLocation.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setEditingId(null);
      await loadShops();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update shop");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" and all its shop records?`)) return;
    setError(null);
    const res = await fetch(`/api/shops/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Cannot delete shop");
      return;
    }
    await loadShops();
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#18181B]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF7] border-b border-[#EAE5DE]">
        <div className="max-w-3xl mx-auto h-16 px-4 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-10 h-10 rounded-lg bg-[#FFFFFF] border border-[#EAE5DE] hover:border-[#D84315] flex items-center justify-center text-[#18181B]"
              aria-label="Back to dashboard"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </Link>
            <div>
              <h1 className="font-display text-[18px] font-bold uppercase tracking-tight text-[#18181B] leading-none">
                Manage Shops
              </h1>
              <p className="text-[11px] font-semibold text-[#5A413A] mt-0.5">
                {userName} • {shops.length} active store{shops.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="h-10 px-3.5 rounded-lg bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              {showCreate ? "close" : "add_business"}
            </span>
            <span>{showCreate ? "Close" : "New Shop"}</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-5 py-5 space-y-4">
        {error && (
          <div className="bg-[#FFF5F2] border border-[#D84315] rounded-lg px-3.5 py-2.5 text-[12px] font-semibold text-[#D84315]">
            {error}
          </div>
        )}

        {/* Create New Shop Card */}
        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="bg-[#FFFFFF] border border-[#D84315] rounded-xl p-4 sm:p-5 space-y-3"
          >
            <h2 className="font-display text-[16px] font-semibold text-[#18181B]">
              Add a New Shop / Branch
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Shop Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Balaji Kirana"
                  className="w-full h-10 px-3 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Shop Type
                </label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full h-10 px-3 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px]"
                >
                  {SHOP_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="City / Market"
                  className="w-full h-10 px-3 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={saving}
                className="h-10 px-4 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[12px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create & Switch"}
              </button>
            </div>
          </form>
        )}

        {/* Shops List */}
        {loading ? (
          <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl p-6 text-center text-[13px] text-[#5A413A]">
            Loading your shops...
          </div>
        ) : (
          <div className="space-y-3">
            {shops.map((shop) => {
              const isActive = shop.id === activeShopId;
              const isEditing = editingId === shop.id;

              return (
                <div
                  key={shop.id}
                  className={`bg-[#FFFFFF] rounded-xl p-4 sm:p-5 border space-y-3 ${
                    isActive ? "border-[#D84315]" : "border-[#EAE5DE]"
                  }`}
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-9 px-2.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px] font-semibold"
                        />
                        <select
                          value={editType}
                          onChange={(e) => setEditType(e.target.value)}
                          className="h-9 px-2.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px]"
                        >
                          {SHOP_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="Location"
                          className="h-9 px-2.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] text-[13px]"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="h-8 px-3 rounded border border-[#EAE5DE] text-[12px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveEdit(shop.id)}
                          className="h-8 px-3 rounded bg-[#18181B] text-[#FAFAF7] text-[12px] font-semibold cursor-pointer"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-display text-[18px] font-semibold text-[#18181B]">
                              {shop.shopName}
                            </h2>
                            {isActive && (
                              <span className="bg-[#D84315] text-[#FAFAF7] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                                Active Shop
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-[#5A413A] mt-0.5">
                            {shop.shopType}
                            {shop.location ? ` • ${shop.location}` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => handleSwitch(shop.id)}
                              className="h-8 px-3 rounded bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[11px] font-bold uppercase tracking-wider cursor-pointer"
                            >
                              Switch
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(shop.id);
                              setEditName(shop.shopName);
                              setEditType(shop.shopType);
                              setEditLocation(shop.location);
                            }}
                            className="h-8 px-2.5 rounded bg-[#F5F4F0] border border-[#EAE5DE] hover:border-[#18181B] text-[11px] font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          {shops.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDelete(shop.id, shop.shopName)}
                              className="h-8 px-2.5 rounded bg-[#FFF5F2] border border-[#FED7CA] hover:border-[#D84315] text-[#D84315] text-[11px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#EAE5DE]">
                        <div className="bg-[#F5F4F0] rounded p-2.5">
                          <span className="text-[10px] font-bold uppercase text-[#5A413A] block">
                            Total Sales
                          </span>
                          <span className="font-display text-[15px] font-semibold tabular-nums">
                            {formatINR(shop.metrics.totalSales)}
                          </span>
                        </div>
                        <div className="bg-[#F5F4F0] rounded p-2.5">
                          <span className="text-[10px] font-bold uppercase text-[#5A413A] block">
                            Net Profit
                          </span>
                          <span className="font-display text-[15px] font-semibold text-[#D84315] tabular-nums">
                            {formatINR(shop.metrics.netProfit)}
                          </span>
                        </div>
                        <div className="bg-[#F5F4F0] rounded p-2.5">
                          <span className="text-[10px] font-bold uppercase text-[#5A413A] block">
                            Inventory
                          </span>
                          <span className="font-display text-[15px] font-semibold tabular-nums">
                            {shop.metrics.productCount} SKUs
                          </span>
                        </div>
                        <div className="bg-[#F5F4F0] rounded p-2.5">
                          <span className="text-[10px] font-bold uppercase text-[#5A413A] block">
                            Khata Due
                          </span>
                          <span className="font-display text-[15px] font-semibold tabular-nums">
                            {formatINR(shop.metrics.khataDue)}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
