import Link from "next/link";
import { Suspense } from "react";

import { RequireSession } from "@/features/core/auth/components/require-session";
import { PostList } from "@/features/post/component/post-list";
import { Button } from "@/ui/button";

export default function PostsPage() {
  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">記事一覧</h1>
        <Button nativeButton={false} render={<Link href="/posts/new">記事を作成</Link>} />
      </div>
      <Suspense fallback={<p>読み込み中...</p>}>
        <RequireSession>
          <PostList />
        </RequireSession>
      </Suspense>
    </div>
  );
}
