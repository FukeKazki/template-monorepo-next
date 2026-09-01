import * as v from "valibot";

/**
 * 記事作成フォームの入力。
 *
 * entityの `NewPostSchema` とは別物にしている。`authorId` はセッション由来でUIに出さず、
 * 空の本文はフォーム上では空文字になる（`null` への変換はaction側で行う）ため。
 *
 * `"use server"` のファイルはasync関数しかexportできないので、
 * クライアントのresolverとactionの `inputSchema` で共有するためにこのファイルへ切り出している。
 */
export const CreatePostInputSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.nonEmpty("タイトルを入力してください")),
  content: v.pipe(v.string(), v.trim()),
});

export type CreatePostInput = v.InferOutput<typeof CreatePostInputSchema>;
