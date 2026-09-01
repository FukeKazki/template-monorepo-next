import { client } from "@repo/schema";

import type { NewPost } from "../domain/entity/post";

/** 新規記事を永続化し、採番されたidを返す。 */
export async function create(post: NewPost): Promise<string> {
  const created = await client.post.create({
    data: post,
    select: { id: true },
  });

  return created.id;
}
