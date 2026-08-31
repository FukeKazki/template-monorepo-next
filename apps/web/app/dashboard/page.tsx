import { Suspense } from "react";

import { DashboardContent } from "@/features/dashboard/dashboard-content";

export default function DashboardPage() {
  return (
    <div className="flex min-h-svh items-center justify-center p-4 md:p-6">
      <Suspense fallback={<p>読み込み中...</p>}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
