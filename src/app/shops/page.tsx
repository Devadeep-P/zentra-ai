import React from "react";
import { redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth";
import { ShopsManagerView } from "@/components/ShopsManagerView";

export const dynamic = "force-dynamic";

export default async function ShopsPage() {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  return (
    <ShopsManagerView
      userName={auth.user.fullName}
      initialActiveShopId={auth.activeShop.id}
    />
  );
}
