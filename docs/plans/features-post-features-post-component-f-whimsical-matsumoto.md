# features/post を component / usecase / repo に分割する

## Context

現在の `apps/web/app/features/post/` はフラット構成で、DBアクセス（`list-posts.ts`）・表示ロジック（`post-columns.tsx` / `post-table.tsx`）・Server Component（`post-list.tsx`）が同じ階層に並んでいる。ファイル数が少ないうちは読めるが、層の境界がファイル名の慣習だけに依存していて、feature が育つと「どれがDBを触るか」が一目で分からなくなる。

すでに `app/features/core/auth/usecase/get-session.ts` で `usecase/` ディレクトリが導入されているので、業務 feature 側も同じ方向に揃える。`features/post` を **repo（永続化） → usecase（アプリケーションロジック） → component（表示）** の3層に分け、依存が一方向に流れる形にするのがゴール。

今回のスコープは `features/post` のみ（`features/dashboard` は現状維持）。ロジックの変更は行わず、ファイル配置と import パスの整理に限定する。

## 変更後のディレクトリ構成

```
apps/web/app/features/post/
├── repo/
│   └── find-all.ts              # Prisma アクセス + PostWithAuthor 型定義
├── usecase/
│   └── get-post-list.ts         # repo を呼ぶアプリケーションロジック
└── component/
    ├── post-list.tsx            # async Server Component（await connection()）
    ├── post-table.tsx           # "use client"
    ├── post-columns.tsx         # "use client"
    ├── post-table.spec.tsx
    └── post-table.stories.tsx
```

依存の向き: `component → usecase → repo`。`component` から `repo` へは**型のみ** `import type` で参照する（`import type` はコンパイル時に完全に消えるため、`"use client"` ファイルから Prisma を含むモジュールを型参照しても実行時グラフには入らない）。

## 実装ステップ

### 1. `repo/find-all.ts` を新規作成（`list-posts.ts` を移動・改名）

`app/features/post/list-posts.ts` を `app/features/post/repo/find-all.ts` へ移動し、関数名を `listPosts` → `findAll` に変更。あわせて `post-columns.tsx` にあった `PostWithAuthor` 型の定義をここへ移す（取得結果の形は repo が決めるため）。

```ts
import { client } from "@repo/schema";
import type { Post, User } from "@repo/schema";

export type PostWithAuthor = Post & { author: Pick<User, "id" | "name"> };

export function findAll(): Promise<PostWithAuthor[]> {
  return client.post.findMany({
    orderBy: { createdAt: "desc" },
    include: { author: { select: { id: true, name: true } } },
  });
}
```

`orderBy` / `include` の中身は現行 [list-posts.ts](apps/web/app/features/post/list-posts.ts) から変更しない。

### 2. `usecase/get-post-list.ts` を新規作成

```ts
import { findAll } from "../repo/find-all";

export function getPostList() {
  return findAll();
}
```

現時点では repo への薄い委譲だが、`core/auth/usecase/get-session.ts` と同じく「component が直接 repo を呼ばない」境界として置く。

### 3. `component/` 配下へ4ファイルを移動し import を書き換え

- `post-columns.tsx` → `component/post-columns.tsx`
  - `PostWithAuthor` の**定義を削除**し、`import type { PostWithAuthor } from "../repo/find-all";` に置き換える。`postColumns` からこの型を再 export しない（参照元は repo に一本化）。
- `post-table.tsx` → `component/post-table.tsx`
  - `@/ui/data-table` はそのまま。`./post-columns` から `postColumns` を値 import、`PostWithAuthor` は `../repo/find-all` から型 import に変更。
- `post-list.tsx` → `component/post-list.tsx`
  - `listPosts()` の呼び出しを `getPostList()`（`../usecase/get-post-list`）に変更。`await connection()`（`next/server`）は**そのまま先頭に残す** — [AGENTS.md](AGENTS.md) 記載のとおり、これが無いとDB接続の無いCI環境で `next build` が落ちる。
- `post-table.spec.tsx` / `post-table.stories.tsx` → `component/` 配下へ
  - `PostWithAuthor` の import 元を `../repo/find-all` に変更。ダミーデータの中身と Storybook の `title: "features/post/PostTable"` は変更しない（Storybook 上の並びを維持するため）。

### 4. 呼び出し側の import 更新

[apps/web/app/(personal)/posts/page.tsx](<apps/web/app/(personal)/posts/page.tsx>) の1行のみ:

```diff
-import { PostList } from "@/features/post/post-list";
+import { PostList } from "@/features/post/component/post-list";
```

`features/post` を参照している箇所は grep 上ここだけ。`features/dashboard/dashboard-content.tsx` は `<Link href="/posts">` でルートを指しているだけでコード依存は無いので変更不要。

### 5. `AGENTS.md` の規約記述を更新

`AGENTS.md:36`（`CLAUDE.md` はこのファイルへの symlink）の「feature単位のディレクトリ規約」を、フラット同居ではなく `repo/` / `usecase/` / `component/` の3層構成に書き換える。記載すべき点:

- `repo/` — Prisma（`@repo/schema`）にアクセスする関数と、取得結果の型を置く（`repo/find-all.ts`）
- `usecase/` — repo を組み合わせるアプリケーションロジック（`usecase/get-post-list.ts`）。`core/auth/usecase/get-session.ts` と同じ位置づけ
- `component/` — 表示コンポーネント・Story・テストを同居させる。DBアクセスを行う async Server Component の先頭で `await connection()` を呼び、呼び出し側で `<Suspense>` に包む、という既存の注意書きはここに残す
- 参照実装は引き続き `app/features/post/`
- `features/dashboard` は今回未変更なので、規約の例外として存在する点は書かない（追って揃える前提）

## 検証

CI（[.github/workflows/ci.yml](.github/workflows/ci.yml)）と同じ順でルートから実行する:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit   # post-table.spec.tsx の3ケースが通ること
pnpm build
```

`pnpm build` は移動後も `await connection()` が残っていることの実質的なチェックになる（DB接続なしで通る必要がある）。

加えて実画面の確認:

```bash
supabase start && pnpm --filter @repo/schema seed
pnpm dev
```

ログイン後 `/posts` を開き、記事一覧テーブル（タイトル・本文・作者・公開状態・作成日）がリファクタ前と同じ内容で表示されることを確認する。Storybook 側は `pnpm --filter @repo/web storybook` で `features/post/PostTable` の `Default` / `Empty` が従来どおり表示されること。
