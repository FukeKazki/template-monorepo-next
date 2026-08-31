import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Post } from "../../domain/entity/post";
import { PostTable } from "./post-table";

const dummyPosts: Post[] = [
  {
    id: "1",
    title: "テスト記事タイトル",
    content: "テスト本文",
    published: true,
    createdAt: new Date("2026-01-10"),
    updatedAt: new Date("2026-01-10"),
    authorId: "user-1",
    author: { id: "user-1", name: "テスト太郎" },
  },
];

describe("PostTable", () => {
  it("記事のタイトルが表示される", () => {
    render(<PostTable posts={dummyPosts} />);
    expect(screen.getByText("テスト記事タイトル")).toBeTruthy();
  });

  it("記事の作者名が表示される", () => {
    render(<PostTable posts={dummyPosts} />);
    expect(screen.getByText("テスト太郎")).toBeTruthy();
  });

  it("記事が0件のとき「データがありません」が表示される", () => {
    render(<PostTable posts={[]} />);
    expect(screen.getByText("データがありません")).toBeTruthy();
  });
});
