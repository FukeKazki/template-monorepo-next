import * as v from "valibot";

/** 記事の作者（表示に必要な最小限の情報のみ持つ）。 */
const PostAuthorSchema = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  name: v.pipe(v.string(), v.nonEmpty()),
});

/** 記事エンティティ。永続化層の形ではなく、アプリケーションが扱う形を定義する。 */
export const PostSchema = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  title: v.pipe(v.string(), v.nonEmpty()),
  content: v.nullable(v.string()),
  published: v.boolean(),
  createdAt: v.date(),
  updatedAt: v.date(),
  authorId: v.pipe(v.string(), v.nonEmpty()),
  author: PostAuthorSchema,
});

export type Post = v.InferOutput<typeof PostSchema>;

/**
 * 永続化済みのデータから Post エンティティを再構築する。
 *
 * repo が Prisma から取得した行をそのまま渡す想定で、
 * スキーマを満たさない場合は `ValiError` を投げる。
 */
export function reconstructPost(input: v.InferInput<typeof PostSchema>): Post {
  return v.parse(PostSchema, input);
}
