import * as v from "valibot";

/**
 * 記事一覧の1行を表す read model。
 *
 * entity（`write/domain/entity/post`）の構造ではなく、一覧表示が必要とする形だけを持つ。
 * ネストした author は表示に使う名前だけに畳み、参照されないフィールドは持たない。
 */
export const PostListItemSchema = v.object({
  id: v.pipe(v.string(), v.nonEmpty()),
  title: v.pipe(v.string(), v.nonEmpty()),
  content: v.nullable(v.string()),
  published: v.boolean(),
  authorName: v.pipe(v.string(), v.nonEmpty()),
  createdAt: v.date(),
});

export type PostListItem = v.InferOutput<typeof PostListItemSchema>;

/**
 * read model を組み立てる。
 *
 * query が entity から詰め替える際に使う想定で、
 * スキーマを満たさない場合は `ValiError` を投げる。
 */
export function toPostListItem(input: v.InferInput<typeof PostListItemSchema>): PostListItem {
  return v.parse(PostListItemSchema, input);
}
