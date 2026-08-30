"use client";

import type { Post } from "@repo/schema";

import { DataTable } from "@/ui/data-table";

import { postColumns } from "./post-columns";

type PostTableProps = {
  posts: Post[];
};

export function PostTable({ posts }: PostTableProps) {
  return <DataTable columns={postColumns} data={posts} />;
}
