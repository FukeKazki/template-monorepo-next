import { describe, expect, it } from "vitest";

import { newPost } from "./post";

describe("newPost", () => {
  it("publishedを省略すると下書きになる", () => {
    const post = newPost({ title: "タイトル", content: null, authorId: "user-1" });
    expect(post.published).toBe(false);
  });

  it("タイトルが空文字なら組み立てに失敗する", () => {
    expect(() => newPost({ title: "", content: null, authorId: "user-1" })).toThrow();
  });

  it("authorIdが空文字なら組み立てに失敗する", () => {
    expect(() => newPost({ title: "タイトル", content: null, authorId: "" })).toThrow();
  });
});
