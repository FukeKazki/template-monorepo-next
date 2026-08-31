# dashboard のセッション取得を getSession() に切り出し、layout でガードする

## Context

現在 [dashboard-content.tsx](apps/web/app/features/dashboard/dashboard-content.tsx#L10-L12) が
`auth.api.getSession({ headers: await headers() })` を直接呼び、未ログイン時の
`redirect("/auth/sign-in")` も同じコンポーネント内で行っている。

この形だと、

- セッション取得のボイラープレート（`headers()` の await と `auth.api` の直接参照）が
  取得したいコンポーネントごとに散らばる
- `/dashboard` 配下にページを増やすたびに、各ページで認証ガードを書き直す必要がある
- サーバーで取ったセッションが client component の `useSession()` と共有されず、
  将来ヘッダーにアバターなどを置くと同じセッションを二重取得することになる

そこでセッション取得を `features/core/auth/usecase/get-session.ts` の `getSession()` に切り出し、
未ログイン時のリダイレクトは新設する `app/dashboard/layout.tsx` のガードに寄せて、
`/dashboard` 配下全体を一箇所で保護する。

### 決定事項（ユーザー確認済み）

| 論点                 | 決定                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 未ログイン時の戻り値 | `getSession()` は `session \| null` を返すだけ。`redirect` は呼び出し側（layout の Guard）が行う                        |
| `"use server"`       | 付けない。Server Component から直接呼ぶだけなので HTTP エンドポイントとして公開する必要がない                           |
| 取得方式             | Better Auth UI の `ensureSessionServer` を使い、`<HydrationBoundary>` でクライアントの React Query キャッシュに引き継ぐ |
| 配置                 | `features/core/auth/usecase/`（`actions/` は Server Action を連想させるため避ける）                                     |

`ensureSessionServer` は
[@better-auth-ui/core/server](node_modules/.pnpm/@better-auth-ui+core@1.7.14_379a0c71fe5af85164dac08d12800be9/node_modules/@better-auth-ui/core/src/server/queries/auth/session-query-server.ts#L55)
が提供する、サーバー側で `auth.api.getSession` を呼んで結果を TanStack Query のキャッシュに
入れるヘルパー。クライアントの `useSession` と**同じ query key**（`authQueryKeys.session`）を
使うため、dehydrate/hydrate すれば client component 側がローディングなしで即解決する。

## 変更内容

### 1. 変更: `apps/web/app/lib/query-client.ts` — `makeQueryClient` を export

現状 `getQueryClient()` はサーバーでは**呼ぶたびに新しい QueryClient を返す**ため、layout の
Guard と `DashboardContent` が別インスタンスを掴んでしまい、キャッシュ共有も dehydrate も成立しない。
リクエストスコープで同一インスタンスを返す口を別途用意する。

```ts
export function makeQueryClient() {
  /* 既存の中身をそのまま export に変える */
}
```

`getQueryClient()` の既存の挙動（ブラウザではシングルトン）は変更しない。

### 2. 新規: `apps/web/app/lib/server-query-client.ts`

```ts
import { cache } from "react";

import { makeQueryClient } from "./query-client";

// React の cache() でリクエストスコープの単一インスタンスにする。
// Server Component 同士（layout の Guard と page 配下）でキャッシュを共有し、
// dehydrate 時に取得済みのセッションが確実に含まれるようにする。
export const getServerQueryClient = cache(makeQueryClient);
```

`query-client.ts` は `"use client"` の [providers.tsx](apps/web/app/providers.tsx) から import
されているため、`cache` の import はこの**サーバー専用の別ファイル**に隔離する
（クライアントバンドルに `react` の `cache` を持ち込まないため）。

### 3. 新規: `apps/web/app/features/core/auth/usecase/get-session.ts`

```ts
import { ensureSessionServer } from "@better-auth-ui/core/server";
import { headers } from "next/headers";

import { getServerQueryClient } from "@/lib/server-query-client";

import { auth } from "../auth";

export async function getSession() {
  return ensureSessionServer(getServerQueryClient(), auth, { headers: await headers() });
}
```

- 戻り値は `{ session, user } | null`
- 重複排除は `queryClient.ensureQueryData` が担うので、React の `cache()` で包む必要はない
  （同一リクエスト内で何度呼んでも DB アクセスは 1 回）

### 4. 新規: `apps/web/app/dashboard/layout.tsx`

```tsx
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { getSession } from "@/features/core/auth/usecase/get-session";
import { getServerQueryClient } from "@/lib/server-query-client";

async function DashboardGuard({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session) redirect("/auth/sign-in");

  return (
    <HydrationBoundary state={dehydrate(getServerQueryClient())}>{children}</HydrationBoundary>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p>読み込み中...</p>}>
      <DashboardGuard>{children}</DashboardGuard>
    </Suspense>
  );
}
```

- `cacheComponents: true`（[next.config.mjs](apps/web/next.config.mjs)）下では `headers()` を触る
  非同期コンポーネントを `<Suspense>` の下に置く必要があるため、
  **同期の default export + 非同期の中身** という既存パターンに合わせる
  （[app/auth/[path]/page.tsx](apps/web/app/auth/[path]/page.tsx),
  [app/settings/[path]/page.tsx](apps/web/app/settings/[path]/page.tsx),
  [app/dashboard/page.tsx](apps/web/app/dashboard/page.tsx) と同じ形）
- `children` を Guard の戻り値として描画することで、セッション解決前に配下ページが
  レンダリングされないようにする
- `await connection()` は不要。`headers()` 自体が動的APIなのでこれで動的レンダリングに倒れる
- `dehydrate` は `getSession()` の解決後に評価されるので、セッションは必ずキャッシュに載っている

### 5. 変更: `apps/web/app/features/dashboard/dashboard-content.tsx`

- `next/headers` の `headers` と `@/features/core/auth/auth` の import を削除
- `getSession()` を import して 10 行目を差し替える

```tsx
const session = await getSession();

if (!session) redirect("/auth/sign-in");
```

`redirect` はここにも残す。layout の Guard で既に弾かれているため実際には到達しないが、
`session` を非 null に型で絞り込むために必要で、単体でも正しい防御として機能する。
`ensureQueryData` により DB クエリは Guard 側と共有されるので追加コストは発生しない。

`app/dashboard/page.tsx` は変更不要（既存の `<Suspense>` はそのままで問題ない）。

## 注意点

- Next.js App Router の layout は、同じ layout を共有するルート間のクライアントサイド遷移では
  再実行されない。したがってこのガードは「UI レベルの入口ガード」であり、
  データアクセスの認可の代替にはならない。`/dashboard` 配下でユーザー固有データを扱う場合は、
  データ取得関数側でも `getSession()` によるチェックを行うこと
- タブ間同期やトークン失効へのリアクティブな追従が必要になったら、クライアント側で
  `useAuthenticate()` を併用する（今回のスコープ外。`/settings` の `<Settings>` は既に内部で使用）
- 全ルート横断のガードが必要になった場合は middleware への移行を検討する（今回のスコープ外）

## 検証

CI と同じ順で確認する（[CLAUDE.md](CLAUDE.md) の記載どおり）:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit
pnpm build
```

加えて手動確認:

1. `supabase start` → `pnpm dev`
2. ログアウト状態で `/dashboard` にアクセス → HTML が描画される前に `/auth/sign-in` へ
   リダイレクトされること（ダッシュボードの中身が一瞬も見えないこと）
3. サインイン後に `/dashboard` にアクセス → ユーザー名・メールアドレスが従来どおり表示されること
4. `/dashboard` 表示時の better-auth のセッション取得クエリが 1 回だけであること
   （Prisma のクエリログ、または Supabase のログで確認）
5. DevTools の Network で `/dashboard` の初期表示時に `/api/auth/get-session` への
   クライアントフェッチが飛んでいないこと（hydration が効いている確認）
