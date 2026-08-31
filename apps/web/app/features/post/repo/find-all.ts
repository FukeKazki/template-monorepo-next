import { client } from "@repo/schema";

import type { Post } from "../domain/entity/post";
import { reconstructPost } from "../domain/entity/post";

export async function findAll(): Promise<Post[]> {
  const rows = await client.post.findMany({
    orderBy: { createdAt: "desc" },
    include: { author: { select: { id: true, name: true } } },
  });

  return rows.map(reconstructPost);
}
