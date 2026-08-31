import { ensureSessionServer } from "@better-auth-ui/core/server";
import { headers } from "next/headers";

import { getServerQueryClient } from "@/lib/server-query-client";

import { auth } from "../auth";

/**
 * サーバー側で現在のセッションを取得する（未ログインなら null）。
 *
 * クライアントの `useSession` と同じ query key のキャッシュに載せるため、
 * layout で `dehydrate` すれば client component 側はローディングなしで解決する。
 * 重複排除は `ensureQueryData` が担うので、同一リクエスト内で何度呼んでもDBアクセスは1回。
 */
export async function getSession() {
  return ensureSessionServer(getServerQueryClient(), auth, { headers: await headers() });
}
