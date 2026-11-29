"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnalyticsTab,
  DashboardSummary,
  NavSection,
  VoiceLog,
} from "@/types/zentra";
import type { AuthUserDTO, ShopDTO } from "@/lib/auth";
import { NavigationDrawer } from "./NavigationDrawer";
import { DashboardView } from "./DashboardView";
import { InventoryView } from "./InventoryView";
import { CreditBookView } from "./CreditBookView";
import { ExpenseTrackerView } from "./ExpenseTrackerView";
import { AnalyticsView } from "./AnalyticsView";
import { VoiceAssistantModal } from "./VoiceAssistantModal";
import { ReportExportModal } from "./ReportExportModal";
import { OfflineBar } from "./OfflineBar";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";

interface ZentraAppProps {
  initialSummary: DashboardSummary;
  initialUser: AuthUserDTO;
  initialShops: ShopDTO[];
  initialActiveShop: ShopDTO;
}

export function ZentraApp({
  initialSummary,
  initialUser,
  initialShops,
  initialActiveShop,
}: ZentraAppProps) {
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardSummary>(initialSummary);
  const [user] = useState<AuthUserDTO>(initialUser);
  const [shops] = useState<ShopDTO[]>(initialShops);
  const [activeShop, setActiveShop] = useState<ShopDTO>(initialActiveShop);
  const [shopSwitcherOpen, setShopSwitcherOpen] = useState(false);

  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [analyticsTab, setAnalyticsTab] = useState<AnalyticsTab>("sales");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voicePhrase, setVoicePhrase] = useState("");
  const [editingVoiceLog, setEditingVoiceLog] = useState<VoiceLog | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [reportExportOpen, setReportExportOpen] = useState(false);

  const refreshDashboard = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setSummary(data);
      }
    } catch (err) {
      console.error("Failed to refresh dashboard:", err);
    }
  }, [router]);

  const { isOnline, pendingCount, isSyncing, syncedCount, triggerFlush } =
    useOnlineStatus(activeShop.id, refreshDashboard);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard, activeShop.id]);

  function openVoiceModal(initialPhrase = "", editingLog: VoiceLog | null = null) {
    setVoicePhrase(initialPhrase);
    setEditingVoiceLog(editingLog);
    setVoiceOpen(true);
  }

  async function handleSwitchShop(shop: ShopDTO) {
    setShopSwitcherOpen(false);
    if (shop.id === activeShop.id) return;
    const res = await fetch("/api/shops/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopId: shop.id }),
    });
    if (res.ok) {
      setActiveShop(shop);
      await refreshDashboard();
      router.refresh();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleResetDemoData() {
    const res = await fetch("/api/seed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force: true }),
    });
    if (res.ok) {
      await fetch("/api/auth/demo", { method: "POST" });
      window.location.href = "/";
    }
  }

  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const bottomNavItems: {
    id: NavSection;
    label: string;
    icon: string;
  }[] = [
    { id: "dashboard", label: "Home", icon: "storefront" },
    { id: "inventory", label: "Inventory", icon: "inventory_2" },
    { id: "expenses", label: "Expenses", icon: "receipt_long" },
    { id: "analytics", label: "Analytics", icon: "query_stats" },
    { id: "credit", label: "Khata", icon: "menu_book" },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#18181B] flex flex-col">
      {/* Fixed Top Header Bar */}
      <header className="sticky top-0 z-40 bg-[#FAFAF7] border-b border-[#EAE5DE]">
        <div className="max-w-3xl mx-auto h-16 px-3 sm:px-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex items-center justify-center text-[#18181B] hover:bg-[#F5F4F0] hover:text-[#D84315] cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">menu</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("dashboard")}
              className="flex items-center gap-2 text-left cursor-pointer min-w-0"
            >
              <div className="w-8 h-8 rounded bg-[#D84315] text-[#FAFAF7] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[19px]">
                  storefront
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-display text-[15px] sm:text-[17px] font-bold tracking-tight uppercase text-[#18181B] leading-none">
                  ZENTRA AI
                </span>
                <span className="text-[9px] sm:text-[10px] font-semibold text-[#5A413A] tracking-wider uppercase leading-tight mt-0.5 truncate">
                  {activeShop.shopType}
                </span>
              </div>
            </button>
          </div>

          {/* Active Shop Switcher & Profile */}
          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setShopSwitcherOpen((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#FED7CA] text-[#5A413A] hover:bg-[#FFCCBC] cursor-pointer max-w-[140px] sm:max-w-[200px]"
              title="Switch active shop"
            >
              <span className="w-2 h-2 rounded-full bg-[#D84315] inline-block shrink-0" />
              <span className="text-[11px] font-bold tracking-wide truncate">
                {activeShop.shopName}
              </span>
              <span className="material-symbols-outlined text-[14px] shrink-0">
                expand_more
              </span>
            </button>

            {shopSwitcherOpen && (
              <div className="absolute right-0 top-12 w-64 bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl p-2 z-50">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#8D6E63]">
                  Switch Active Shop
                </p>
                <div className="space-y-1 my-1">
                  {shops.map((s) => {
                    const isActive = s.id === activeShop.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSwitchShop(s)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2 cursor-pointer ${
                          isActive
                            ? "bg-[#FFF5F2] border border-[#D84315]"
                            : "hover:bg-[#F5F4F0]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold text-[#18181B] truncate">
                            {s.shopName}
                          </p>
                          <p className="text-[10px] text-[#8D6E63] truncate">
                            {s.location || s.shopType}
                          </p>
                        </div>
                        {isActive && (
                          <span className="material-symbols-outlined text-[16px] text-[#D84315] shrink-0">
                            check_circle
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <Link
                  href="/shops"
                  onClick={() => setShopSwitcherOpen(false)}
                  className="mt-1 pt-2 border-t border-[#EAE5DE] px-2.5 py-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#D84315] hover:underline"
                >
                  <span>Manage All Shops</span>
                  <span className="material-symbols-outlined text-[15px]">
                    arrow_forward
                  </span>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Open merchant profile"
              className="w-9 h-9 rounded-full bg-[#18181B] text-[#FAFAF7] font-display text-[12px] font-bold flex items-center justify-center shrink-0 cursor-pointer"
            >
              {initials || "RS"}
            </button>
          </div>
        </div>
      </header>

      {/* Offline / Connectivity Status Bar */}
      <OfflineBar
        isOnline={isOnline}
        pendingCount={pendingCount}
        isSyncing={isSyncing}
        syncedCount={syncedCount}
        onSyncNow={triggerFlush}
      />

      {/* Left Sandwich Menu / Navigation Drawer */}
      <NavigationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeSection={activeSection}
        activeAnalyticsTab={analyticsTab}
        onSelectSection={setActiveSection}
        onSelectAnalyticsTab={setAnalyticsTab}
        onOpenReportModal={() => setReportExportOpen(true)}
        summary={summary}
        activeShopName={activeShop.shopName}
        activeShopType={activeShop.shopType}
        activeShopLocation={activeShop.location}
        userName={user.fullName}
        onOpenProfileModal={() => setProfileOpen(true)}
        onResetDemoData={handleResetDemoData}
        onLogout={handleLogout}
      />

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-5 pt-4 pb-24">
        {activeSection === "dashboard" && (
          <DashboardView
            summary={summary}
            shopName={activeShop.shopName}
            ownerName={user.fullName}
            onOpenVoiceModal={openVoiceModal}
            onNavigate={setActiveSection}
            onRefresh={refreshDashboard}
          />
        )}
        {activeSection === "inventory" && (
          <InventoryView onDataChanged={refreshDashboard} />
        )}
        {activeSection === "credit" && (
          <CreditBookView onDataChanged={refreshDashboard} />
        )}
        {activeSection === "expenses" && (
          <ExpenseTrackerView onDataChanged={refreshDashboard} />
        )}
        {activeSection === "analytics" && (
          <AnalyticsView
            summary={summary}
            activeTab={analyticsTab}
            onChangeTab={setAnalyticsTab}
            onDataChanged={refreshDashboard}
            onOpenReportModal={() => setReportExportOpen(true)}
          />
        )}
      </main>

      {/* Bottom Navigation Bar */}
      <nav
        aria-label="Primary Bottom Navigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-[#FFFFFF] border-t border-[#EAE5DE]"
      >
        <div className="max-w-3xl mx-auto flex items-center justify-around h-18 px-2">
          {bottomNavItems.slice(0, 2).map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[48px] cursor-pointer ${
                  active ? "text-[#D84315] font-bold" : "text-[#5A413A] hover:text-[#18181B]"
                }`}
              >
                <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
                <span className="text-[10px] font-semibold tracking-wide">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => openVoiceModal("")}
            className="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] -mt-4 cursor-pointer"
            aria-label="Quick Voice Action"
          >
            <div className="w-12 h-12 rounded-lg bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] flex items-center justify-center border-2 border-[#FAFAF7]">
              <span className="material-symbols-outlined text-[25px]">mic</span>
            </div>
            <span className="text-[10px] font-bold text-[#18181B] mt-0.5">
              Voice
            </span>
          </button>

          {bottomNavItems.slice(2).map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[48px] cursor-pointer ${
                  active ? "text-[#D84315] font-bold" : "text-[#5A413A] hover:text-[#18181B]"
                }`}
              >
                <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
                <span className="text-[10px] font-semibold tracking-wide">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Voice AI Capture & Confirmation Modal */}
      <VoiceAssistantModal
        open={voiceOpen}
        initialPhrase={voicePhrase}
        editingLog={editingVoiceLog}
        isOnline={isOnline}
        activeShopId={activeShop.id}
        onClose={() => {
          setVoiceOpen(false);
          setEditingVoiceLog(null);
        }}
        onSaved={refreshDashboard}
      />

      {/* Customizable Business Reports & Export Modal */}
      <ReportExportModal
        open={reportExportOpen}
        onClose={() => setReportExportOpen(false)}
        shopName={activeShop.shopName}
      />

      {/* Merchant KYC & Shop Preferences Modal */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#18181B]/25 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProfileOpen(false);
          }}
        >
          <div className="w-full max-w-md bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAE5DE] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center font-display font-bold">
                  {initials || "RS"}
                </div>
                <div>
                  <h2 className="font-display text-[17px] font-bold text-[#18181B]">
                    {user.fullName}
                  </h2>
                  <p className="text-[12px] text-[#5A413A]">
                    {activeShop.shopName} • {user.phoneOrEmail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="w-8 h-8 rounded bg-[#F5F4F0] flex items-center justify-center text-[#18181B] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="bg-[#F5F4F0] border border-[#EAE5DE] rounded-lg p-3.5 space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#5A413A]">Active Shop</span>
                <span className="font-semibold text-[#18181B]">{activeShop.shopName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A413A]">Location</span>
                <span className="font-semibold text-[#18181B]">
                  {activeShop.location || "India"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A413A]">Preferred Voice</span>
                <span className="font-semibold text-[#D84315] uppercase">
                  {user.preferredLanguage} • Multilingual AI
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5A413A]">Total Shops</span>
                <span className="font-semibold text-[#18181B]">{shops.length} active</span>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href="/shops"
                onClick={() => setProfileOpen(false)}
                className="h-10 px-3.5 rounded border border-[#EAE5DE] bg-[#FAFAF7] text-[#18181B] text-[12px] font-semibold flex items-center"
              >
                Manage Shops
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="h-10 px-3.5 rounded border border-[#FED7CA] bg-[#FFF5F2] text-[#D84315] text-[12px] font-semibold cursor-pointer"
              >
                Logout
              </button>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="h-10 px-4 rounded bg-[#18181B] text-[#FAFAF7] text-[12px] font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
