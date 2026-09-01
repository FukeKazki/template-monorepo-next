"use client";

import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

import { createPostAction } from "../../action/create-post";
import { PostFormFields } from "./post-form";

export function PostForm() {
  const { executeAsync, isPending } = useAction(createPostAction, {
    onError: ({ error }) => {
      toast.error(error.serverError ?? "記事の作成に失敗しました");
    },
  });

  return (
    <PostFormFields
      onSubmit={async (values) => {
        await executeAsync(values);
      }}
      isPending={isPending}
    />
  );
}
