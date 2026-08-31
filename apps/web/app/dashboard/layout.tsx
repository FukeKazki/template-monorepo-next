import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getSession } from "@/features/core/auth/usecase/get-session";
import { getServerQueryClient } from "@/lib/server-query-client";

// children をこのコンポーネントの戻り値として描画することで、
// セッションが解決するまで配下ページをレンダリングさせない。
async function DashboardGuard({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) redirect("/auth/sign-in");

  return (
    <HydrationBoundary state={dehydrate(getServerQueryClient())}>{children}</HydrationBoundary>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p>読み込み中...</p>}>
      <DashboardGuard>{children}</DashboardGuard>
    </Suspense>
  );
}
