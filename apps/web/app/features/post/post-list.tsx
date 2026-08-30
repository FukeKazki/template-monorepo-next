import { connection } from "next/server";

import { listPosts } from "./list-posts";
import { PostTable } from "./post-table";

export async function PostList() {
  await connection();
  const posts = await listPosts();

  return <PostTable posts={posts} />;
}
