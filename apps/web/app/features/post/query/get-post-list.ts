import { client } from "@repo/schema";

import type { PostListItem } from "../read-model/post-list-item";
import { toPostListItem } from "../read-model/post-list-item";

export async function getPostList(): Promise<PostListItem[]> {
  const rows = await client.post.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      content: true,
      published: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  });

  return rows.map((row) => toPostListItem({ ...row, authorName: row.author.name }));
}
