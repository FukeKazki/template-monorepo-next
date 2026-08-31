# AGENTS.md

This file provides guidance to AI coding agents (Claude Code, etc.) when working with code in this repository.

## Commands

すべて pnpm workspaces のルートから実行する（各コマンドは `-r` / `--filter` で全ワークスペースまたは個別ワークスペースに委譲される）。

```bash
pnpm install              # 依存関係のインストール
pnpm dev                  # apps/web の Next.js dev server（Turbopack）を起動
pnpm build                # 全ワークスペースをビルド（apps/web は next build）
pnpm typecheck             # 全ワークスペースの型チェック（apps/web は next typegen && tsc --noEmit）
pnpm test                  # 全ワークスペースのテスト（vitest run。unit + storybook 両プロジェクト）
pnpm lint                  # oxlint によるlint（ルート実行、ワークスペース横断）
pnpm format                # oxfmt によるフォーマット
pnpm format:check          # oxfmt のフォーマットチェック（CI相当）
```

- 単一テストの実行: `pnpm --filter @repo/web exec vitest run <path>` または `pnpm --filter @repo/web exec vitest <pattern>`（watchモード）
- unitテストのみ実行（CIと同等）: `pnpm --filter @repo/web run test:unit`
- Storybookの起動: `pnpm --filter @repo/web storybook`（ポート6006）
- Storybookのビルド: `pnpm --filter @repo/web build-storybook`

CI（[ci.yml](.github/workflows/ci.yml)）は `lint` → `format:check` → `typecheck` → `test:unit`（`@repo/web` のみ、Storybookのplay関数テストは含まない） → `build` の順で実行される。変更後はこの順でローカル確認するとCI通過の見込みが立てやすい。

## アーキテクチャ

pnpm workspaces によるモノレポ。ワークスペース対象は `apps/*` と `packages/*`（[pnpm-workspace.yaml](pnpm-workspace.yaml)）。アプリは `apps/web`、DBスキーマは `packages/schema`（`@repo/schema`）に置く。

### apps/web の構造

- [Next.js](https://nextjs.org/) の App Router（`app/` ディレクトリ）構成。`src/` は存在せず、ルーティング・コンポーネント・ユーティリティはすべて `app/` 配下に置く。
- `app/layout.tsx` / `app/page.tsx` — ルートレイアウトとトップページ。ルーティングはNext.jsのファイルベース規約（`app/**/page.tsx`）に従う。`typedRoutes: true`（[next.config.mjs](apps/web/next.config.mjs)）により型安全なルートリンクが有効。
- `app/ui/` — shadcn/ui 由来の再利用可能UIプリミティブ（例: `ui/button.tsx`）。shadcn CLIで追加されるコンポーネントの置き場所（[components.json](apps/web/components.json) の `aliases.ui` 参照）。内部は [Base UI](https://base-ui.com/)（`@base-ui/react`）をプリミティブとして利用。
- `app/features/<feature名>/` — feature単位のディレクトリ規約。feature内を `repo/` → `usecase/` → `component/` の3層に分け、依存はこの一方向に流す（参照実装は `app/features/post/`）。
  - `repo/` — Prisma（`@repo/schema`）にアクセスする関数と、その取得結果の型を置く（`repo/find-all.ts`）。ファイル名は永続化操作を表す動詞（`find-all` / `find-by-id` など）。
  - `usecase/` — repoを組み合わせるアプリケーションロジック（`usecase/get-post-list.ts`）。`app/features/core/auth/usecase/get-session.ts` と同じ位置づけで、componentからrepoを直接呼ばないための境界。
  - `component/` — 表示コンポーネント、Story（`*.stories.tsx`）、テスト（`*.spec.tsx`）を同居させる。componentがrepoを参照するのは型のみ（`import type`）に留める。
    - 外部（`app/**/page.tsx` など）から使うコンポーネントは `component/<名前>/index.tsx` として1ディレクトリにまとめ、そこからしか参照されない子コンポーネント・Story・テストは同じディレクトリ内に並べる（`component/post-list/index.tsx` と `component/post-list/post-table.tsx` / `post-columns.tsx` / `post-table.stories.tsx` / `post-table.spec.tsx`）。import側は `@/features/post/component/post-list` のようにディレクトリを指す。
    - DBアクセスを行うasync Server Component（`post-list/index.tsx`）と、`"use client"` の表示専用コンポーネント（`post-table.tsx` / `post-columns.tsx`）を分ける。
  - `cacheComponents: true`（[next.config.mjs](apps/web/next.config.mjs)）下では、DBアクセスを含むServer Componentの先頭で `await connection()`（`next/server`）を呼んで動的レンダリングに倒し、呼び出し側で `<Suspense>` に包むこと。これを怠るとDB接続の無い環境（CIなど）での `next build` が失敗する。
- `app/features/core/<feature名>/` — 認証などアプリ基盤の機能（業務ドメインではないもの）はここに置く。業務機能は `app/features/` 直下のまま。基盤featureは「UIコンポーネントを `components/` サブディレクトリに、設定・ロジック・フックをfeature直下に」置いて分ける（`app/features/core/auth/` 参照）。
- `app/providers.tsx` — アプリ全体のProviderツリー（`QueryClientProvider` + `AuthProvider` + `Toaster`）。`app/layout.tsx` から使う。認証専用ではないため features の外に置く。
- `app/lib/utils.ts` — `cn()`（`clsx` + `tailwind-merge`）などの共通ユーティリティ。
- `app/globals.css` — Tailwind CSS v4のエントリーポイントとCSS変数ベースのテーマ定義（`app/layout.tsx` からimport）。
- `app/test/setup.ts` — Vitestの `unit` プロジェクト向けグローバルセットアップ（Testing Libraryの `cleanup`）。
- `env.ts` — `@t3-oss/env-nextjs` + valibot によるサーバー/クライアント環境変数の定義・検証。
- パスエイリアス `@/*` は `app/*` を指す（[tsconfig.json](apps/web/tsconfig.json) で定義）。

### packages/schema の構造

- [Prisma](https://www.prisma.io/) v7（Driver Adapters必須）によるスキーマ定義とマイグレーション管理。
- `prisma/schema.prisma` — モデル定義（generatorは `prisma-client`、出力先は `src/generated/prisma`）。`User` / `Session` / `Account` / `Verification` は better-auth のコアスキーマ（後述）。
- `prisma.config.ts` — `DIRECT_URL`（マイグレーション用の直接接続文字列）を読み込む設定。`dotenv/config` を明示importして `.env` を読み込む。
- `src/client.ts` — `@prisma/adapter-pg` を使ったPrisma Clientのシングルトン（`DATABASE_URL` を使用）。
- 接続先は [Supabase](https://supabase.com/) CLI のローカルPostgres（`supabase start` で起動、既定で `127.0.0.1:54322`）。Supabase CLI側のマイグレーション適用は [supabase/config.toml](supabase/config.toml) の `[db.migrations] enabled = false` で無効化しており、マイグレーションは必ずPrisma（`pnpm --filter @repo/schema migrate`）経由で行う。
- `apps/web` は `@repo/schema` をworkspace依存として参照する（ビルド成果物を持たず `.ts` を直接公開するため、`apps/web/next.config.mjs` で `transpilePackages: ["@repo/schema"]` を設定している）。
- サンプルデータ投入: `pnpm --filter @repo/schema seed`（`prisma/seed.ts` を `tsx` で実行。冪等にするため先に `deleteMany()` してから投入する）。`prisma.config.ts` の `migrations.seed` にも同じコマンドを設定しているため `prisma migrate reset` からも実行される。

### 認証

- 認証関連のファイルは `apps/web/app/features/core/auth/` に集約している（UIは `components/` 配下、サーバー設定・クライアント・フックはfeature直下）。App Routerの `page.tsx` / `route.ts` は features の外（`app/auth/[path]/`, `app/settings/[path]/`, `app/api/auth/[...all]/`）に置く。
- サーバー側は [better-auth](https://better-auth.com/)（`apps/web/app/features/core/auth/auth.ts`）、UIは [Better Auth UI](https://better-auth-ui.com/) の shadcn レジストリ配布（`base-nova` スタイル）を使用。メール + パスワード認証のみ（`emailAndPassword.enabled: true`）、OAuthは未導入。
- `apps/web/app/features/core/auth/components/` は shadcn CLI が生成したコピー。手で編集してよい。生成コマンドは2種類:
  - サインイン/サインアップ等: `pnpm dlx shadcn@latest add @better-auth-ui/auth --cwd apps/web`
  - アカウント設定（`components/settings/`, `components/user/`）: `pnpm dlx shadcn@latest add @better-auth-ui/settings --cwd apps/web`
  - 両者は `additional-field.tsx` / `open-email-button.tsx` / `password-strength-meter.tsx` / `two-factor-methods.ts` / `use-sign-in-continuation.ts` を共有するため、どちらを再実行しても互いに上書きし合う。
  - **CLIの出力先は本リポジトリの配置と一致しない**。レジストリ側のパスが `src/components/auth/*.tsx` / `src/lib/auth/*.ts` 固定で、[components.json](apps/web/components.json) の `aliases` をどう変えても `features/core/auth/components/` には着地させられないため、`aliases` は既定のまま（`components: "@/features"`, `lib: "@/lib"`）にしてある。よって再実行すると `app/features/auth/` と `app/lib/auth/` に**新規生成**される。手順は「生成 → `git status` で差分確認 → `app/features/auth/**` を `app/features/core/auth/components/` へ、`app/lib/auth/*.ts` を `app/features/core/auth/` へ移し替え → 空になった `app/features/auth/` と `app/lib/auth/` を削除 → `@/lib/auth/...` / `@/features/auth/...` の import を新パスに書き換え → `pnpm format` → `pnpm typecheck`」。
  - `pnpm format` はshadcn実行後に必ず掛けること（shadcnの出力はoxfmt準拠ではないため、整形しないと差分が実質すべてのUIファイルに広がって見える）。
- [components.json](apps/web/components.json) の `registries` に `@better-auth-ui` を `https://better-auth-ui.com/r/base-nova/{name}.json` として明示している。スタイル無指定（`/r/{name}.json`）は `radix-nova` にリダイレクトされ、本リポジトリの `base-nova`（Base UI）と食い違ってしまうため。
- APIルートは `apps/web/app/api/auth/[...all]/route.ts`（`toNextJsHandler`）、クライアントは `apps/web/app/features/core/auth/auth-client.ts`（`createAuthClient`）。認証ページは `apps/web/app/auth/[path]/page.tsx` で `viewPaths.auth` に列挙されたpathのみ許可し、それ以外は404にする。
- アカウント設定ページは `apps/web/app/settings/[path]/page.tsx`（`viewPaths.settings` = `account` / `security` のみ許可）。`<Settings>` は内部で `useAuthenticate()` を呼ぶため、未ログイン時は自動で `/auth/sign-in` にリダイレクトされる（ページ側でのセッションガードは不要）。`basePaths` / `viewPaths` はライブラリ既定値のまま上書きしていない。
- `auth.ts` の `user.changeEmail` は `enabled: true` + `updateEmailWithoutVerification: true`。この2つが揃っていないと設定画面のメール変更が `400 CHANGE_EMAIL_DISABLED` もしくは `Verification email isn't enabled` で失敗する。メール送信基盤を導入したら `sendChangeEmailConfirmation` に切り替えて `updateEmailWithoutVerification` を外すこと。
- アバターは `AuthProvider` に `avatar.upload` を渡していないため、リサイズ後の画像がdata URLとして `User.image` に直接保存される。外部ストレージに載せる場合は `avatar={{ upload, delete }}` を渡す（`apps/web/app/providers.tsx`）。
- better-authのPrismaスキーマ更新は手書きせず、CLIで再生成する: `pnpm dlx auth@latest generate --config apps/web/app/features/core/auth/auth.ts --output packages/schema/prisma/schema.prisma --adapter prisma --dialect postgresql -y`（ルートから実行。`apps/web/.env.local` の環境変数読み込みが必要なため `set -a && source apps/web/.env.local && set +a` を前置する）。その後 `pnpm --filter @repo/schema exec prisma format` → `prisma migrate dev` → `pnpm --filter @repo/schema generate` の順で反映する。**このCLIはスキーマファイル全体を書き出すため、業務モデル（`Post`）や `User.posts` のような逆リレーションを落とすことがある。実行後は必ず `git diff` でそれらが残っているか確認する。**
- 環境変数 `BETTER_AUTH_SECRET`（32文字以上） / `BETTER_AUTH_URL` が必須（`apps/web/env.ts`）。

### UIコンポーネントの追加

[components.json](apps/web/components.json) の設定により、shadcn CLI（`shadcn` パッケージ）経由でコンポーネントを追加する運用。style は `base-nova`（Base UIベース）、baseColorは `neutral`、アイコンは `lucide-react`。CSS変数ベースのテーマを `app/globals.css` に定義。テーブルはshadcn/uiのDataTableパターンで `@tanstack/react-table`（v8系）を利用する（`app/ui/data-table.tsx` 参照）。

### ビルド構成

- `tsconfig.base.json` がルートで共通のTypeScript設定（`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` など厳格めの設定）を定義し、各ワークスペースの `tsconfig.json` がこれを `extends` する。
- Vitest設定（[vitest.config.ts](apps/web/vitest.config.ts)）は `test.projects` で `unit`（jsdom、`app/**/*.spec.{ts,tsx}`）と `storybook`（`@storybook/addon-vitest` + Playwright経由の実Chromiumで各Storyをテストとして実行）の2プロジェクトに分割している。Storybook自体は `@storybook/nextjs-vite`（Vite製ビルダー）で構成（[.storybook/main.ts](apps/web/.storybook/main.ts)）。
- Tailwind CSS v4は `@tailwindcss/postcss`（[postcss.config.mjs](apps/web/postcss.config.mjs)）経由で導入（別途のtailwind.config.jsは存在しない）。
- `next.config.mjs` で `reactCompiler: true`（React Compiler有効化。`babel-plugin-react-compiler` に依存）、`cacheComponents: true` を設定。

### Lint/Format

[oxlint](https://oxc.rs/) と [oxfmt](https://oxc.rs/) を使用（ESLint/Prettier/Biomeではない）。設定は [.oxlintrc.json](.oxlintrc.json)（`react`, `react-perf` プラグイン、`correctness`カテゴリをerror化）と [.oxfmtrc.json](.oxfmtrc.json)。
