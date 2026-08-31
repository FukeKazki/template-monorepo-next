import { viewPaths } from "@better-auth-ui/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Settings } from "@/features/core/auth/components/settings/settings";

const validSettingsPaths = new Set<string>(Object.values(viewPaths.settings));

async function SettingsContent({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;

  if (!validSettingsPaths.has(path)) notFound();

  return <Settings path={path} />;
}

export default function SettingsPage({ params }: { params: Promise<{ path: string }> }) {
  return (
    <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
      <Suspense fallback={<p>読み込み中...</p>}>
        <SettingsContent params={params} />
      </Suspense>
    </div>
  );
}
