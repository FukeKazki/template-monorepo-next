import * as v from "valibot";

/**
 * 記事エンティティ（書き込み側のモデル）。
 *
 * 表示のための形は `read-model/` が持つため、ここでは表示都合のフィールド
 * （作者名など）を持たず、書き込み時に守るべき不変条件だけを表現する。
 */
export const PostSchema = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  title: v.pipe(v.string(), v.nonEmpty()),
  content: v.nullable(v.string()),
  published: v.boolean(),
  createdAt: v.date(),
  updatedAt: v.date(),
  authorId: v.pipe(v.string(), v.nonEmpty()),
});

export type Post = v.InferOutput<typeof PostSchema>;

/**
 * 新規作成時の入力。
 *
 * `id` / `createdAt` / `updatedAt` はDB側で採番・打刻されるため受け取らない
 * （packages/schema/prisma/schema.prisma の `@default` / `@updatedAt`）。
 */
export const NewPostSchema = v.object({
  ...v.omit(PostSchema, ["id", "createdAt", "updatedAt"]).entries,
  published: v.optional(v.boolean(), false),
});

export type NewPost = v.InferOutput<typeof NewPostSchema>;
export type NewPostInput = v.InferInput<typeof NewPostSchema>;

/**
 * 入力から新規記事を組み立てる。
 *
 * 不変条件を満たさない場合は `ValiError` を投げる。
 */
export function newPost(input: NewPostInput): NewPost {
  return v.parse(NewPostSchema, input);
}
