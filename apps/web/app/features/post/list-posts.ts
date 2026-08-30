import { client } from "@repo/schema";

export function listPosts() {
  return client.post.findMany({ orderBy: { createdAt: "desc" } });
}
