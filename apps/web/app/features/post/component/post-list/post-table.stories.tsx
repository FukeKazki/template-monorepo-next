import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import type { PostListItem } from "../../read-model/post-list-item";
import { PostTable } from "./post-table";

const dummyPosts: PostListItem[] = [
  {
    id: "1",
    title: "Prisma + Next.jsで縦の1本を通す",
    content: "packages/schemaのモデル定義からapp/featuresでの表示までの雛形サンプルです。",
    published: true,
    authorName: "サンプル太郎",
    createdAt: new Date("2026-01-10"),
  },
  {
    id: "2",
    title: "下書き中の記事",
    content: null,
    published: false,
    authorName: "サンプル花子",
    createdAt: new Date("2026-01-15"),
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
