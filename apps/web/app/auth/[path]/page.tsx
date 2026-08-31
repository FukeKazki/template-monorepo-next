import { viewPaths } from "@better-auth-ui/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Auth } from "@/features/core/auth/components/auth";

const validAuthPaths = new Set<string>(Object.values(viewPaths.auth));

async function AuthContent({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!validAuthPaths.has(path)) notFound();

  return <Auth path={path} />;
}

export default function AuthPage({ params }: { params: Promise<{ path: string }> }) {
  return (
    <div className="flex justify-center p-4 md:p-6">
      <Suspense fallback={<p>読み込み中...</p>}>
        <AuthContent params={params} />
      </Suspense>
    </div>
  );
}
