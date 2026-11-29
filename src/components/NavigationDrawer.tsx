"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnalyticsTab, DashboardSummary, NavSection } from "@/types/zentra";
import { formatINR } from "@/lib/format";

interface NavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  activeSection: NavSection;
  activeAnalyticsTab: AnalyticsTab;
  onSelectSection: (section: NavSection) => void;
  onSelectAnalyticsTab: (tab: AnalyticsTab) => void;
  onOpenReportModal?: () => void;
  summary: DashboardSummary | null;
  activeShopName: string;
  activeShopType: string;
  activeShopLocation: string;
  userName: string;
  onOpenProfileModal: () => void;
  onResetDemoData: () => void;
  onLogout: () => void;
}

export function NavigationDrawer({
  open,
  onClose,
  activeSection,
  activeAnalyticsTab,
  onSelectSection,
  onSelectAnalyticsTab,
  onOpenReportModal,
  summary,
  activeShopName,
  activeShopType,
  activeShopLocation,
  userName,
  onOpenProfileModal,
  onResetDemoData,
  onLogout,
}: NavigationDrawerProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const metrics = summary?.metrics;
  const userInitials = userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";
  const shopSubtitle = activeShopLocation
    ? `${activeShopLocation} • ${activeShopType}`
    : activeShopType || "Merchant Store";

  const navItems: {
    id: NavSection;
    label: string;
    subtitle: string;
    icon: string;
    badge?: string;
    badgeTone?: "terracotta" | "ink" | "bisque";
  }[] = [
    {
      id: "dashboard",
      label: "Dashboard & Voice Home",
      subtitle: `Today: ${formatINR(metrics?.todaySales ?? 0)} (${metrics?.todaySalesCount ?? 0} bills)`,
      icon: "storefront",
      badge: "HOME",
      badgeTone: "ink",
    },
    {
      id: "inventory",
      label: "Inventory & Stock Insights",
      subtitle: `Godown counts • ${metrics?.totalProducts ?? 0} SKUs`,
      icon: "inventory_2",
      badge:
        (metrics?.lowStockCount ?? 0) > 0
          ? `${metrics?.lowStockCount} Low`
          : "Healthy",
      badgeTone: (metrics?.lowStockCount ?? 0) > 0 ? "bisque" : "ink",
    },
    {
      id: "credit",
      label: "Credit Book (Khata)",
      subtitle: `${formatINR(metrics?.totalReceivableCredit ?? 0)} to collect • ${metrics?.openKhataCustomers ?? 0} accounts`,
      icon: "menu_book",
      badge: "Collect",
      badgeTone: "terracotta",
    },
    {
      id: "expenses",
      label: "Expense Tracker",
      subtitle: `Operating costs & petty cash`,
      icon: "receipt_long",
      badge: formatINR(metrics?.totalExpenses ?? 0),
      badgeTone: "ink",
    },
  ];

  const analyticsSubItems: {
    tab: AnalyticsTab;
    label: string;
    subtitle: string;
    icon: string;
    badge?: string;
  }[] = [
    {
      tab: "sales",
      label: "Sales Report",
      subtitle: `${metrics?.salesCount ?? 0} bills • ${formatINR(metrics?.totalSales ?? 0)}`,
      icon: "point_of_sale",
    },
    {
      tab: "profitability",
      label: "Profitability",
      subtitle: `Net ${formatINR(metrics?.netProfit ?? 0)} (${metrics?.profitMarginPct ?? 0}%)`,
      icon: "trending_up",
      badge: `${metrics?.profitMarginPct ?? 0}%`,
    },
    {
      tab: "stock",
      label: "Stock Trends",
      subtitle: `Velocity, days cover & reorder alerts`,
      icon: "analytics",
      badge:
        (metrics?.lowStockCount ?? 0) > 0
          ? `${metrics?.lowStockCount} Alert`
          : undefined,
    },
    {
      tab: "customers",
      label: "Customer Insights",
      subtitle: `Repeat buyers & Khata collection rate`,
      icon: "groups",
    },
  ];

  const handleSelect = (section: NavSection) => {
    onSelectSection(section);
    onClose();
  };

  const handleSelectAnalytics = (tab: AnalyticsTab) => {
    onSelectAnalyticsTab(tab);
    onSelectSection("analytics");
    onClose();
  };

  const isOpen = mounted && open;

  return (
    <div
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        isOpen ? "visible opacity-100 bg-[#18181B]/25" : "invisible opacity-0 pointer-events-none"
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-hidden={!isOpen}
    >
      <aside
        className={`w-[86%] max-w-[360px] h-full bg-[#FAFAF7] border-r border-[#EAE5DE] flex flex-col transition-transform duration-200 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Zentra AI Navigation Drawer"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-[#EAE5DE] bg-[#FFFFFF] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">storefront</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-display font-bold text-[18px] tracking-tight text-[#18181B] uppercase">
                ZENTRA AI
              </span>
              <span className="px-2 py-0.5 text-[10px] font-bold font-display uppercase tracking-wider text-[#FAFAF7] bg-[#D84315] rounded">
                MENU
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="w-10 h-10 rounded-lg border border-[#EAE5DE] bg-[#F5F4F0] flex items-center justify-center text-[#18181B] hover:border-[#D84315] hover:text-[#D84315] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 no-scrollbar">
          {/* Merchant Profile Card */}
          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg p-4">
            <div className="flex items-start gap-3">
              <div className="relative w-12 h-12 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center font-display font-bold text-[18px] shrink-0">
                {userInitials}
                <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#18181B] border-2 border-[#FFFFFF]" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[15px] font-bold text-[#18181B] truncate">
                    {userName}
                  </h3>
                  <span className="bg-[#FFCCBC] text-[#D84315] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider shrink-0">
                    VERIFIED
                  </span>
                </div>
                <p className="text-[12px] font-semibold text-[#5A413A] truncate mt-0.5">
                  {activeShopName}
                </p>
                <p className="text-[11px] text-[#8D6E63] truncate mt-0.5 tabular-nums">
                  {shopSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfileModal();
              }}
              className="mt-3.5 w-full px-3 py-2.5 bg-[#F5F4F0] hover:bg-[#EAE5DE]/60 border border-[#EAE5DE] rounded flex items-center justify-between text-[#18181B] hover:text-[#D84315] cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-[#D84315]">
                  badge
                </span>
                <span className="text-[12px] font-semibold">
                  Merchant KYC &amp; Shop Profile
                </span>
              </div>
              <span className="material-symbols-outlined text-[18px] text-[#8D6E63]">
                chevron_right
              </span>
            </button>
          </section>

          {/* What To Do Today Daily Brief Strip */}
          <button
            type="button"
            onClick={() => handleSelect("dashboard")}
            className="w-full bg-[#FFF5F2] border border-[#FED7CA] rounded-lg px-3.5 py-3 flex items-center justify-between hover:border-[#D84315] cursor-pointer text-left"
          >
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#D84315]">
                auto_awesome
              </span>
              <div>
                <p className="font-display text-[14px] font-semibold text-[#18181B] leading-tight">
                  What To Do Today
                </p>
                <p className="text-[11px] text-[#5A413A]">
                  {summary?.urgentAlerts.length ?? 0} priority shop actions
                </p>
              </div>
            </div>
            <span className="bg-[#D84315] text-[#FAFAF7] text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
              DAILY BRIEF
            </span>
          </button>

          {/* Core Operations & Ledgers */}
          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#F5F4F0] border-b border-[#EAE5DE] flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#5A413A]">
                Operations &amp; Ledgers
              </span>
              <span className="text-[10px] font-semibold text-[#8D6E63] uppercase">
                Vyapar v2.4
              </span>
            </div>
            <nav className="divide-y divide-[#EAE5DE]">
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isActive
                        ? "bg-[#FFF5F2] border-l-[3px] border-l-[#D84315]"
                        : "hover:bg-[#F5F4F0]"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[21px] mt-0.5 shrink-0 ${
                          isActive ? "text-[#D84315]" : "text-[#5A413A]"
                        }`}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-[14px] font-semibold truncate ${
                            isActive ? "text-[#D84315]" : "text-[#18181B]"
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className="text-[11px] text-[#8D6E63] truncate tabular-nums">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 tabular-nums uppercase tracking-wide ${
                          item.badgeTone === "terracotta"
                            ? "bg-[#D84315] text-[#FAFAF7]"
                            : item.badgeTone === "bisque"
                            ? "bg-[#FFCCBC] text-[#D84315]"
                            : "bg-[#F5F4F0] text-[#18181B] border border-[#EAE5DE]"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </section>

          {/* Business Analytics Section */}
          <section className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-lg overflow-hidden">
            <div className="px-3.5 py-2.5 bg-[#F5F4F0] border-b border-[#EAE5DE] flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#5A413A]">
                Business Analytics
              </span>
              <span className="text-[10px] font-bold text-[#D84315] uppercase">
                Live DB
              </span>
            </div>
            <nav className="divide-y divide-[#EAE5DE]">
              {analyticsSubItems.map((sub) => {
                const isActive =
                  activeSection === "analytics" && activeAnalyticsTab === sub.tab;
                return (
                  <button
                    key={sub.tab}
                    type="button"
                    onClick={() => handleSelectAnalytics(sub.tab)}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer ${
                      isActive
                        ? "bg-[#FFF5F2] border-l-[3px] border-l-[#D84315]"
                        : "hover:bg-[#F5F4F0]"
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[20px] mt-0.5 shrink-0 ${
                          isActive ? "text-[#D84315]" : "text-[#5A413A]"
                        }`}
                      >
                        {sub.icon}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-[13px] font-semibold truncate ${
                            isActive ? "text-[#D84315]" : "text-[#18181B]"
                          }`}
                        >
                          {sub.label}
                        </p>
                        <p className="text-[11px] text-[#8D6E63] truncate tabular-nums">
                          {sub.subtitle}
                        </p>
                      </div>
                    </div>
                    {sub.badge && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FFCCBC] text-[#D84315] shrink-0 tabular-nums uppercase">
                        {sub.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Download Reports Drawer Entry */}
              {onOpenReportModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReportModal();
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#FFF5F2] bg-[#FAFAF7]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="material-symbols-outlined text-[20px] mt-0.5 shrink-0 text-[#D84315]">
                      download
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-[#D84315] truncate">
                        Download Reports
                      </p>
                      <p className="text-[11px] text-[#8D6E63] truncate">
                        Custom PDF, Excel &amp; CSV export
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#D84315] text-[#FAFAF7] shrink-0 tracking-wider uppercase">
                    EXPORT
                  </span>
                </button>
              )}
            </nav>
          </section>
        </div>

        {/* Bottom Dock */}
        <footer className="px-4 py-3 border-t border-[#EAE5DE] bg-[#FFFFFF] flex flex-col gap-1 shrink-0">
          <Link
            href="/shops"
            onClick={onClose}
            className="flex items-center justify-between py-2 px-2 rounded hover:bg-[#F5F4F0] text-[#18181B]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="material-symbols-outlined text-[20px] text-[#D84315] shrink-0">
                store
              </span>
              <div className="min-w-0">
                <span className="text-[13px] font-semibold uppercase tracking-wide block">
                  Manage Shops
                </span>
                <span className="text-[10px] text-[#8D6E63] truncate block">
                  {activeShopName}
                </span>
              </div>
            </div>
            <span className="material-symbols-outlined text-[16px] text-[#8D6E63]">
              chevron_right
            </span>
          </Link>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfileModal();
            }}
            className="flex items-center justify-between py-2 px-2 rounded hover:bg-[#F5F4F0] text-[#18181B] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] text-[#5A413A]">
                settings
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Shop Preferences
              </span>
            </div>
            <span className="text-[11px] text-[#8D6E63] tabular-nums">{userName.split(" ")[0]}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              onClose();
            }}
            className="flex items-center justify-between py-2 px-2 rounded hover:bg-[#FFF5F2] text-[#D84315] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px]">
                restart_alt
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Reset Sample Data
              </span>
            </div>
            <span className="text-[11px] text-[#8D6E63]">2 Shops</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex items-center justify-between py-2 px-2 rounded hover:bg-[#FFF5F2] text-[#5A413A] hover:text-[#D84315] cursor-pointer border-t border-[#EAE5DE] mt-1 pt-2.5"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px]">
                logout
              </span>
              <span className="text-[13px] font-semibold uppercase tracking-wide">
                Logout
              </span>
            </div>
          </button>
        </footer>
      </aside>
    </div>
  );
}
