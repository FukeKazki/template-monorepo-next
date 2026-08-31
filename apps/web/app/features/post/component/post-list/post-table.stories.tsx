import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { Post } from "../../domain/entity/post";
import { PostTable } from "./post-table";

const dummyPosts: Post[] = [
  {
    id: "1",
    title: "Prisma + Next.jsで縦の1本を通す",
    content: "packages/schemaのモデル定義からapp/featuresでの表示までの雛形サンプルです。",
    published: true,
    createdAt: new Date("2026-01-10"),
    updatedAt: new Date("2026-01-10"),
    authorId: "user-1",
    author: { id: "user-1", name: "サンプル太郎" },
  },
  {
    id: "2",
    title: "下書き中の記事",
    content: null,
    published: false,
    createdAt: new Date("2026-01-15"),
    updatedAt: new Date("2026-01-15"),
    authorId: "user-2",
    author: { id: "user-2", name: "サンプル花子" },
  },
];

const meta = {
  title: "features/post/PostTable",
  component: PostTable,
} satisfies Meta<typeof PostTable>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    posts: dummyPosts,
  },
};

export const Empty: Story = {
  args: {
    posts: [],
  },
};
