import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PostListItem } from "../../read-model/post-list-item";
import { PostTable } from "./post-table";

const dummyPosts: PostListItem[] = [
  {
    id: "1",
    title: "テスト記事タイトル",
    content: "テスト本文",
    published: true,
    authorName: "テスト太郎",
    createdAt: new Date("2026-01-10"),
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
