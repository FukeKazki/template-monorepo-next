import { newPost } from "./domain/entity/post";
import type { NewPostInput } from "./domain/entity/post";
import { create } from "./repo/create";

/**
 * 記事を新規作成し、採番されたidを返す。
 *
 * `authorId` は呼び出し側（Server Actionなど）がセッションから解決して渡す。
 * この関数自体は認可を行わない。
 */
export async function createPost(input: NewPostInput): Promise<string> {
  const post = newPost(input);

  return create(post);
}
