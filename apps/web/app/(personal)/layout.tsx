import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getSession } from "@/features/core/auth/usecase/get-session";
import { getServerQueryClient } from "@/lib/server-query-client";

/**
 * セッションを検証し、無効なら sign-in へ飛ばす。表示するものは持たない。
 *
 * proxy.ts がクッキーの有無で先に足切りしているため、ここに到達するのは
 * 「クッキーはあるがセッションが無効（期限切れ・失効）」なケースに限られる。
 *
 * client の `useSession` と同じ query key のキャッシュを dehydrate して渡すが、
 * `children` は包まない。包むと配下ページ全体がPPRの動的ホールに入ってしまい、
 * ページ側の静的なJSXが静的シェルに残らなくなるため。
 */
async function PersonalGuard() {
  const session = await getSession();

  if (!session) redirect("/auth/sign-in");

  return <HydrationBoundary state={dehydrate(getServerQueryClient())} />;
}

export default function PersonalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <PersonalGuard />
      </Suspense>
      {children}
    </>
  );
}
