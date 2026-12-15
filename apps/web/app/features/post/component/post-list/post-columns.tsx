"use client";

import type { DataTableColumnDef } from "@/ui/data-table";

import type { PostListItem } from "../../read-model/post-list-item";

export const postColumns: DataTableColumnDef<PostListItem>[] = [
  {
    accessorKey: "title",
    header: "タイトル",
  },
  {
    accessorKey: "content",
    header: "本文",
    cell: ({ row }) => row.original.content ?? "-",
  },
  {
    accessorKey: "authorName",
    header: "作者",
  },
  {
    accessorKey: "published",
    header: "公開状態",
    cell: ({ row }) => (row.original.published ? "公開" : "下書き"),
  },
  {
    accessorKey: "createdAt",
    header: "作成日",
    cell: ({ row }) => row.original.createdAt.toLocaleDateString("ja-JP"),
  },
];
