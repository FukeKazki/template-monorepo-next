"use client";

import { DataTable } from "@/ui/data-table";

import type { PostListItem } from "../../read-model/post-list-item";
import { postColumns } from "./post-columns";

type PostTableProps = {
  posts: PostListItem[];
};

export function PostTable({ posts }: PostTableProps) {
  return <DataTable columns={postColumns} data={posts} />;
}
