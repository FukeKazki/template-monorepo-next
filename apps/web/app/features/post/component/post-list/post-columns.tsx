"use client";

import type { ColumnDef } from "@tanstack/react-table";

import type { Post } from "../../domain/entity/post";

export const postColumns: ColumnDef<Post>[] = [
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
    accessorKey: "author.name",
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
