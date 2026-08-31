import { connection } from "next/server";

import { getPostList } from "../../usecase/get-post-list";
import { PostTable } from "./post-table";

export async function PostList() {
  await connection();
  const posts = await getPostList();

  return <PostTable posts={posts} />;
}
