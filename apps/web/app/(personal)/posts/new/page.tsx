import { PostForm } from "@/features/post/component/post-form";

export default function NewPostPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-4 p-8">
      <h1 className="text-2xl font-bold">記事を作成</h1>
      <PostForm />
    </div>
  );
}
