"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [phoneOrEmail, setPhoneOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneOrEmail, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setDemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Demo login failed");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#18181B] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-md mx-auto space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">storefront</span>
          </div>
          <div>
            <h1 className="font-display text-[22px] font-bold tracking-tight uppercase text-[#18181B] leading-none">
              ZENTRA AI
            </h1>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A413A] mt-1">
              Voice-First Merchant Ledger
            </p>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#18181B]">
              Sign in to your shop
            </h2>
            <p className="text-[13px] text-[#5A413A] mt-0.5">
              Access sales, Khata credit book, inventory, and voice notes.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Phone or Email
              </label>
              <input
                type="text"
                required
                value={phoneOrEmail}
                onChange={(e) => setPhoneOrEmail(e.target.value)}
                placeholder="ramesh@zentra.ai or +91 98..."
                className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
              />
            </div>

            {error && (
              <div className="bg-[#FFF5F2] border border-[#D84315] rounded-lg px-3 py-2 text-[12px] font-semibold text-[#D84315]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-lg bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[13px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="pt-3 border-t border-[#EAE5DE] space-y-2.5">
            <button
              type="button"
              disabled={demoLoading}
              onClick={handleDemoLogin}
              className="w-full h-11 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] hover:border-[#D84315] text-[#18181B] text-[12px] font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px] text-[#D84315]">
                bolt
              </span>
              <span>
                {demoLoading
                  ? "Opening Demo Shop..."
                  : "1-Tap Demo Login (Ramesh • 2 Sample Shops)"}
              </span>
            </button>
            <p className="text-[11px] text-[#8D6E63] text-center">
              Demo credentials: <span className="font-semibold text-[#5A413A]">ramesh@zentra.ai</span> /{" "}
              <span className="font-semibold text-[#5A413A]">demo1234</span>
            </p>
          </div>
        </div>

        <p className="text-center text-[13px] text-[#5A413A]">
          New merchant?{" "}
          <Link href="/signup" className="font-bold text-[#D84315] hover:underline">
            Create account &amp; add first shop
          </Link>
        </p>
      </div>
    </div>
  );
}
