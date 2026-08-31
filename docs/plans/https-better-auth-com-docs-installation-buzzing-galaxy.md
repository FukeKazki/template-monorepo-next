# better-auth + Better Auth UI (shadcn) 導入プラン

## Context

このリポジトリはテンプレート用モノレポ（`apps/web` = Next.js 16 App Router、`packages/schema` = Prisma v7 + ローカル Supabase Postgres）で、現時点で認証機構は一切入っていない（`AGENTS.md` にも「better-auth などの認証ライブラリは導入していない」と明記されている）。

そこにテンプレートとしての「すぐ使える認証」を追加する。サーバー側は [better-auth](https://better-auth.com/docs/installation)、UI は [Better Auth UI の shadcn ディストリビューション](https://better-auth-ui.com/docs/shadcn/integrations/nextjs) を使う。

### 今回の決定事項（ユーザー確認済み）

| 項目               | 決定                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI 導入範囲        | `@better-auth-ui/auth` のみ（sign-in / sign-up / forgot-password / reset-password / verify-email / sign-out / auth-redirect）。settings・user-button は入れない |
| 認証方式           | メール + パスワードのみ（`emailAndPassword.enabled: true`）。OAuth は入れない                                                                                   |
| コンポーネント配置 | `app/features/auth/`（既存の `app/features/post/` 規約に合わせる）                                                                                              |

### 調査で判明した重要な事実

1. **Better Auth UI は npm パッケージではなく shadcn レジストリ配布**。ユーザー提示 URL のドキュメントは新方式（`@better-auth-ui/core` + `@better-auth-ui/react` v1.7.x）で、旧 `@daveyplate/better-auth-ui` とは別物。コンポーネント本体は shadcn CLI でリポジトリ内にコピーされる。
2. **`base-nova`（Base UI）版のレジストリが存在する**。`https://better-auth-ui.com/r/base-nova/{name}.json` が 200 を返し、中身は `examples/start-shadcn-baseui-example/` 由来 = Base UI 版。本リポジトリの `components.json` の `style` は `base-nova` なので完全に一致する。
   ただし **`/r/{name}.json`（スタイル無指定）は `radix-nova` に 301 リダイレクトする**ため、`registries` で base-nova を明示的に指定する必要がある。これを怠ると Radix 版が入り、`@radix-ui/*` の重複スタックを抱えることになる。
3. **better-auth の CLI は `auth` パッケージに移行済み**（`pnpm dlx auth@latest ...`）。旧 `@better-auth/cli` は 1.4.21 で止まっている。better-auth 本体の latest は `1.7.2`。
4. **`components.json` に 2 つの不備がある**：`"rsc": false`（shadcn CLI が `"use client"` を剥がしてしまう → 認証コンポーネントが壊れる）と `"tailwind.css": "src/index.css"`（実在しない。正しくは `app/globals.css`）。導入前に両方直す。
5. **`cacheComponents: true`** のため、`headers()` / `params` を読む Server Component は `<Suspense>` 境界の内側に置く必要がある（既存の `app/posts/page.tsx` + `app/features/post/post-list.tsx` と同じパターン）。CI の `pnpm build` は DB 接続なしで走るので、ここを外すとビルドが落ちる。
6. **`env.ts` は zod ではなく valibot**（`@t3-oss/env-nextjs` + `valibot`）。新しい環境変数は `server` と `runtimeEnv` の両方に追加が必要。

---

## 実装手順

### Step 0. 事前準備

作業前に現在の未コミット変更（`apps/web/app/features/`, `apps/web/app/posts/`, `packages/schema/prisma/migrations/` など）をコミットしておく。**Step 6 の shadcn CLI が既存の `app/ui/button.tsx` / `input.tsx` / `label.tsx` を上書きする可能性があるため、差分を後から確認できる状態が必須。**

ローカル DB を起動：

```bash
supabase start
```

### Step 1. `apps/web/components.json` を修正

```jsonc
{
  "style": "base-nova",
  "rsc": true,                        // ← false から変更。"use client" を保持させる
  "tailwind": {
    "css": "app/globals.css",         // ← "src/index.css" から修正（実在しないパス）
    ...
  },
  "aliases": {
    "components": "@/features",       // ← "@/components" から変更。app/features/ 規約に合わせる
    "utils": "@/lib/utils",
    "ui": "@/ui",                     // 既存のまま（app/ui/）
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "registries": {
    "@better-auth-ui": "https://better-auth-ui.com/r/base-nova/{name}.json"
  }
}
```

`aliases.components` を `@/features` にすることで、レジストリ側の `src/components/auth/*.tsx` が `app/features/auth/*.tsx` に、`src/lib/auth/*.ts` が `app/lib/auth/*.ts` に配置される。

### Step 2. better-auth をインストールし、auth インスタンスを作成

```bash
pnpm --filter @repo/web add better-auth
```

**`apps/web/app/lib/auth.ts`**（新規）

```ts
import { client } from "@repo/schema";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

import { env } from "../../env";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(client, { provider: "postgresql" }),
  emailAndPassword: { enabled: true },
  // nextCookies は必ず配列の最後に置く（Server Action で Set-Cookie を反映させるため）
  plugins: [nextCookies()],
});
```

- `packages/schema` の `client` は Prisma v7 の新 generator（`prisma-client`、出力先 `src/generated/prisma`）製。`prismaAdapter` の型が合わない場合は `prismaAdapter(client as never, ...)` ではなく、まず `@prisma/client` 型との差異を確認し、必要最小限のキャストに留める。
- パフォーマンス最適化 `advanced.database.joins: true` は、Prisma スキーマに `@relation` が正しく入っていることを確認してから任意で追加する（初回は入れない）。

### Step 3. 環境変数を追加

**`apps/web/env.ts`** — `server` と `runtimeEnv` の両方に追加：

```ts
server: {
  DATABASE_URL: v.string(),
  BETTER_AUTH_SECRET: v.pipe(v.string(), v.minLength(32)),
  BETTER_AUTH_URL: v.pipe(v.string(), v.url()),
},
runtimeEnv: {
  DATABASE_URL: process.env.DATABASE_URL,
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
},
```

**`apps/web/.env.local`**（gitignore 済み）に実値を、**`apps/web/.env.example`**（コミット対象）にプレースホルダを追記：

```bash
# .env.example
BETTER_AUTH_SECRET="" # openssl rand -base64 32 で生成
BETTER_AUTH_URL="http://localhost:3000"
```

シークレット生成：`openssl rand -base64 32`

### Step 4. Prisma スキーマに better-auth のモデルを生成

better-auth 1.7 のコアスキーマ（`user` / `session` / `account` / `verification`）は `account.issuer` や identity strategy 周りが最近変わっているため、**手書きせず CLI に生成させる**。

リポジトリルートから：

```bash
pnpm dlx auth@latest generate \
  --config apps/web/app/lib/auth.ts \
  --output packages/schema/prisma/schema.prisma \
  --adapter prisma --dialect postgresql -y
```

`--adapter prisma --dialect postgresql` を渡すことで DB 接続なしにスキーマだけ生成できる。

**CLI がモノレポの `@/*` / `@repo/schema` エイリアスを解決できず失敗した場合のフォールバック**：`packages/schema` 配下に一時的な最小 auth 設定（`betterAuth({ database: prismaAdapter({} as never, { provider: "postgresql" }), emailAndPassword: { enabled: true } })`）を置いて生成し、生成されたモデル定義だけを `schema.prisma` に取り込んで一時ファイルを削除する。

生成後：

```bash
pnpm --filter @repo/schema exec prisma format
pnpm --filter @repo/schema exec prisma migrate dev --name add_better_auth
pnpm --filter @repo/schema generate
```

- 既存の `Post` モデルは変更しない（ユーザーとのリレーションは今回のスコープ外）。
- `packages/schema/src/index.ts` に `User` / `Session` の型 re-export を追加してもよい（既存の `PostModel as Post` に倣う）。
- `supabase/config.toml` の `[db.migrations] enabled = false` は現状維持。`supabase db reset` 後は必ず `pnpm --filter @repo/schema exec prisma migrate deploy` が要ることを README に残す。

### Step 5. API ルートと auth クライアント

**`apps/web/app/api/auth/[...all]/route.ts`**（新規）

```ts
import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth);
```

**`apps/web/app/lib/auth-client.ts`**（新規）

```ts
"use client";

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();
```

`baseURL` は省略（同一オリジンにマウントするため）。

### Step 6. shadcn CLI で認証 UI を導入

```bash
pnpm dlx shadcn@latest add @better-auth-ui/auth --cwd apps/web
```

これで以下が入る：

- **npm 依存**: `@better-auth-ui/core`, `@better-auth-ui/react`, `@tanstack/react-query`, `class-variance-authority`(既存), `date-fns`, `lucide-react`(既存)
- **`app/ui/` に shadcn base-nova プリミティブ**: `badge`, `button`, `calendar`, `card`, `checkbox`, `combobox`, `field`, `input`, `input-group`, `popover`, `select`, `slider`, `sonner`, `spinner`, `switch`, `textarea`, `tooltip`（`sonner` は npm の `sonner` も引く）
- **`app/features/auth/` に認証コンポーネント**: `auth.tsx`, `auth-provider.tsx`, `auth-redirect.tsx`, `auth-result.tsx`, `sign-in.tsx`, `sign-up.tsx`, `sign-out.tsx`, `forgot-password.tsx`, `reset-password.tsx`, `reset-link-sent.tsx`, `verify-email.tsx`, `provider-button(s).tsx`, `password-strength-meter.tsx`, `additional-field.tsx`, `open-email-button.tsx`, `last-login-method/last-used-badge.tsx`, `use-is-hydrated.ts`
- **`app/lib/auth/`**: `two-factor-methods.ts`, `use-sign-in-continuation.ts`

**実行後に必ず確認すること**：

1. `git diff apps/web/app/ui/` — 既存の `button.tsx` / `input.tsx` / `label.tsx` / `table.tsx` が上書きされていないか。上書きされていて既存の見た目が壊れる場合は差分を取り込むか revert する。
2. `@better-auth-ui/react` の peer に `zod >= 4.4.3` があるが本リポジトリには `zod` が無い。better-auth が `zod ^4.3.6` を引くので hoist で解決される可能性が高いが、型エラーが出る場合は `pnpm --filter @repo/web add zod` で明示的に追加する。
3. pnpm の `minimumReleaseAgeExclude`（`pnpm-workspace.yaml`）— 公開直後のバージョンがブロックされたら該当パッケージ@バージョンを追記する。

### Step 7. QueryClient と Providers

**`apps/web/app/lib/query-client.ts`**（新規、公式ドキュメントの Next.js SSR パターンそのまま）

```ts
import { environmentManager, QueryClient } from "@tanstack/react-query";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { staleTime: 5000 } },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (environmentManager.isServer()) return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}
```

（`environmentManager` は `@tanstack/react-query` v5.102 系でエクスポートされていることを確認済み）

**`apps/web/app/features/auth/providers.tsx`**（新規）— ドキュメントの `components/providers.tsx` を、プラグイン無し・OAuth 無しに削ったもの：

```tsx
"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { AuthProvider } from "@/features/auth/auth-provider";
import { authClient } from "@/lib/auth-client";
import { getQueryClient } from "@/lib/query-client";
import { Toaster } from "@/ui/sonner";

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider
        authClient={authClient}
        redirectTo="/"
        emailAndPassword={{ requireEmailVerification: false }}
        navigate={({ to, replace }) => (replace ? router.replace(to) : router.push(to))}
        Link={Link}
      >
        {children}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}
```

※ `navigate` の `to` は `string` なので `typedRoutes: true` と衝突する可能性がある。`router.push(to as Route)` 等のキャストが必要になったら最小限で入れる。

### Step 8. `app/layout.tsx` に Providers を差し込む

既存の `layout.tsx` の `<body>` の中身を `<Providers>` で包むだけ。`next-themes` / `ThemeProvider` は今回入れない（ドキュメントの例には出てくるがオプション）。

```tsx
<body className={notoSansJp.variable}>
  <Providers>{children}</Providers>
</body>
```

### Step 9. 認証ページのルート

**`apps/web/app/auth/[path]/page.tsx`**（新規）

```tsx
import { viewPaths } from "@better-auth-ui/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Auth } from "@/features/auth/auth";

const validAuthPaths = new Set<string>(Object.values(viewPaths.auth));

async function AuthContent({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!validAuthPaths.has(path)) notFound();

  return <Auth path={path} />;
}

export default function AuthPage({ params }: { params: Promise<{ path: string }> }) {
  return (
    <div className="flex justify-center p-4 md:p-6">
      <Suspense fallback={<p>読み込み中...</p>}>
        <AuthContent params={params} />
      </Suspense>
    </div>
  );
}
```

**`cacheComponents: true` 下では `params` を await する箇所が `<Suspense>` の内側にある必要がある**ため、既存の `app/posts/page.tsx` と同じ「page が Suspense を張り、中の async コンポーネントが動的処理をする」構成に揃えている。

有効な path: `redirect`, `sign-in`, `sign-up`, `sign-out`, `forgot-password`, `reset-password`, `reset-link-sent`, `verify-email`

### Step 10. トップページに導線を追加

`app/page.tsx` に `/auth/sign-in` へのリンクを追加（既存の `/posts` リンクと同じスタイルで）。動作確認の入口になる。

### Step 11. ドキュメント更新

- **`CLAUDE.md` / `AGENTS.md`**: 「better-auth などの認証ライブラリは導入していない」の記述を削除し、以下を追記
  - 認証は better-auth（`app/lib/auth.ts`）+ Better Auth UI shadcn レジストリ（base-nova 版）
  - `components.json` の `registries` に base-nova を明示している理由（未指定だと radix-nova にリダイレクトされる）
  - スキーマ更新は `pnpm dlx auth@latest generate` → `prisma migrate dev` の順
  - `app/features/auth/` は shadcn CLI が生成したコピーであり、手で編集してよい（再実行すると上書きされる）
- **`apps/web/.env.example`**: Step 3 の変数
- **`README.md`**: `supabase start` → `prisma migrate deploy` → `pnpm dev` のセットアップ手順に認証まわりを追記

---

## 検証

### ローカル動作確認

```bash
supabase start
pnpm --filter @repo/schema exec prisma migrate deploy
pnpm dev
```

1. `http://localhost:3000/auth/sign-up` でアカウント作成 → `redirectTo` の `/` にリダイレクトされること
2. `pnpm --filter @repo/schema studio` で `user` / `session` / `account` テーブルに行が入っていることを確認
3. `http://localhost:3000/auth/sign-out` でサインアウトできること
4. `http://localhost:3000/auth/sign-in` で再ログインできること
5. `http://localhost:3000/auth/does-not-exist` が 404 になること
6. `curl -i http://localhost:3000/api/auth/ok` が 200 を返すこと（better-auth のヘルスチェックエンドポイント）
7. `http://localhost:3000/posts` が従来どおり動くこと（`app/ui/` 上書きによるデグレ確認）

### CI 相当のチェック（この順で通ること）

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit
pnpm build
```

**特に `pnpm build` が重要**。`cacheComponents: true` かつ CI には DB が無いので、`headers()` / `params` / DB アクセスが `<Suspense>` 境界の外に漏れていると必ずここで落ちる。落ちた場合は Step 9 の Suspense 構成を見直す。

生成されたコンポーネントは oxfmt / oxlint（`correctness: error`、`react-perf` プラグイン）と厳格 TS（`noUnusedLocals`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`）を通らない可能性が高い。`pnpm format` で整形したうえで、残った lint / 型エラーを個別に潰す。`app/features/auth/` 配下だけ `.oxlintrc.json` で緩めるのは最後の手段とし、まずは素直に修正する。

### スコープ外（今回やらないこと）

- OAuth プロバイダ（GitHub / Google）
- settings 画面 / UserButton
- メール送信（`requireEmailVerification: false` で運用。将来は `supabase/config.toml` の inbucket `:54324` でローカル受信可能）
- `Post` と `User` のリレーション
- `proxy.ts` によるルート保護（必要になった時点で追加）
