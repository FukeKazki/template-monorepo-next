"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authActionClient } from "@/lib/safe-action";

import { createPost } from "../write/create-post";
import { CreatePostInputSchema } from "./create-post-schema";

export const createPostAction = authActionClient
  .inputSchema(CreatePostInputSchema)
  .action(async ({ parsedInput, ctx }) => {
    await createPost({
      title: parsedInput.title,
      content: parsedInput.content === "" ? null : parsedInput.content,
      authorId: ctx.userId,
    });

    revalidatePath("/posts");
    redirect("/posts");
  });
