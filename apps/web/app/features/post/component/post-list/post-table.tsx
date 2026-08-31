"use client";

import { DataTable } from "@/ui/data-table";

import type { Post } from "../../domain/entity/post";
import { postColumns } from "./post-columns";

type PostTableProps = {
  posts: Post[];
};

export function PostTable({ posts }: PostTableProps) {
  return <DataTable columns={postColumns} data={posts} />;
}
