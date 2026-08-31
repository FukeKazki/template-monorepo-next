import { findAll } from "../repo/find-all";

export function getPostList() {
  return findAll();
}
