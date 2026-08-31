import { Suspense } from "react";

import { PostList } from "@/features/post/component/post-list";

export default function PostsPage() {
  return (
    <div className="flex flex-col gap-4 p-8">
      <h1 className="text-2xl font-bold">記事一覧</h1>
      <Suspense fallback={<p>読み込み中...</p>}>
        <PostList />
      </Suspense>
    </div>
  );
}
