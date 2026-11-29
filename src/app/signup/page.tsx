"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const SHOP_TYPES = [
  "Kirana & General Store",
  "Handloom & Crafts",
  "Textiles & Apparel",
  "Hardware & Electrical",
  "Pharmacy & Medical",
  "Bakery & Dairy",
  "Other Retail",
];

export default function SignupPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Merchant account
  const [fullName, setFullName] = useState("");
  const [phoneOrEmail, setPhoneOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"te" | "hi" | "en">("hi");

  // Step 2: First shop onboarding
  const [shopName, setShopName] = useState("");
  const [shopType, setShopType] = useState(SHOP_TYPES[0]);
  const [location, setLocation] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !phoneOrEmail.trim() || password.length < 4) {
      setError("Please fill name, phone/email, and a password (min 4 characters).");
      return;
    }
    setStep(2);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!shopName.trim()) {
      setError("Please enter your shop name.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phoneOrEmail: phoneOrEmail.trim(),
          password,
          preferredLanguage,
          shopName: shopName.trim(),
          shopType,
          location: location.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Signup failed");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#18181B] flex flex-col justify-center px-4 py-8">
      <div className="w-full max-w-md mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#D84315] text-[#FAFAF7] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">storefront</span>
            </div>
            <div>
              <h1 className="font-display text-[20px] font-bold tracking-tight uppercase text-[#18181B] leading-none">
                ZENTRA AI
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A413A] mt-0.5">
                Merchant Onboarding • Step {step} of 2
              </p>
            </div>
          </div>
          <span className="bg-[#FED7CA] text-[#D84315] text-[10px] font-bold px-2.5 py-1 rounded uppercase tracking-wider">
            {step === 1 ? "Account" : "First Shop"}
          </span>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-2 gap-2">
          <div
            className={`h-1.5 rounded ${step >= 1 ? "bg-[#D84315]" : "bg-[#EAE5DE]"}`}
          />
          <div
            className={`h-1.5 rounded ${step === 2 ? "bg-[#D84315]" : "bg-[#EAE5DE]"}`}
          />
        </div>

        <div className="bg-[#FFFFFF] border border-[#EAE5DE] rounded-xl p-5 sm:p-6 space-y-4">
          {step === 1 ? (
            <form onSubmit={handleNextStep} className="space-y-3.5">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-[#18181B]">
                  Create Merchant Account
                </h2>
                <p className="text-[12px] text-[#5A413A] mt-0.5">
                  Choose your voice language for Telugu, Hindi, or English billing.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Srinivas Rao"
                  className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Phone or Email
                </label>
                <input
                  type="text"
                  required
                  value={phoneOrEmail}
                  onChange={(e) => setPhoneOrEmail(e.target.value)}
                  placeholder="e.g. 9849012345 or shop@domain.com"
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
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1.5">
                  Preferred Voice Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["te", "తెలుగు (TE)"],
                      ["hi", "हिन्दी (HI)"],
                      ["en", "English (EN)"],
                    ] as const
                  ).map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setPreferredLanguage(code)}
                      className={`h-10 rounded-lg text-[12px] font-semibold border cursor-pointer ${
                        preferredLanguage === code
                          ? "bg-[#18181B] text-[#FAFAF7] border-[#18181B]"
                          : "bg-[#F5F4F0] text-[#5A413A] border-[#EAE5DE]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="bg-[#FFF5F2] border border-[#D84315] rounded-lg px-3 py-2 text-[12px] font-semibold text-[#D84315]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[13px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Continue to Shop Setup →
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3.5">
              <div>
                <h2 className="font-display text-[19px] font-semibold text-[#18181B]">
                  Set Up Your First Shop
                </h2>
                <p className="text-[12px] text-[#5A413A] mt-0.5">
                  You can add more branches or stores anytime from Manage Shops.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Shop Name
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g. Sri Venkateswara Kirana"
                  className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Shop Type
                </label>
                <select
                  value={shopType}
                  onChange={(e) => setShopType(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
                >
                  {SHOP_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5A413A] mb-1">
                  Location / Market
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Jubilee Hills, Hyderabad"
                  className="w-full h-11 px-3 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] focus:border-[#D84315] focus:outline-none text-[14px]"
                />
              </div>

              {error && (
                <div className="bg-[#FFF5F2] border border-[#D84315] rounded-lg px-3 py-2 text-[12px] font-semibold text-[#D84315]">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="h-11 px-4 rounded-lg bg-[#F5F4F0] border border-[#EAE5DE] text-[#5A413A] text-[13px] font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 h-11 rounded-lg bg-[#D84315] hover:bg-[#BF360C] text-[#FAFAF7] text-[13px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {loading ? "Creating Shop..." : "Launch Dashboard"}
                </button>
              </div>
            </form>
          )}
        </div>

        <p className="text-center text-[13px] text-[#5A413A]">
          Already registered?{" "}
          <Link href="/login" className="font-bold text-[#D84315] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
