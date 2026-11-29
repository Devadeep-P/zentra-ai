import React from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { ensureSeeded } from "@/lib/seed-data";
import { getDashboardSummary } from "@/lib/dashboard-service";
import { ZentraApp } from "@/components/ZentraApp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureSeeded(false);
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  const rawSummary = await getDashboardSummary(auth.activeShop.id);
  const initialSummary = JSON.parse(JSON.stringify(rawSummary));

  return (
    <ZentraApp
      initialSummary={initialSummary}
      initialUser={auth.user}
      initialShops={auth.shops}
      initialActiveShop={auth.activeShop}
    />
  );
}
