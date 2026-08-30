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
- `app/features/<feature名>/` — feature単位のディレクトリ規約。サーバー専用の取得関数（例: `list-posts.ts`）、`"use client"` の表示コンポーネント（`*-columns.tsx` / `*-table.tsx`）、DBアクセスを行うasync Server Component（`*-list.tsx`）、Story（`*.stories.tsx`）、テスト（`*.spec.tsx`）を同じディレクトリに同居させる（`app/features/post/` 参照）。`cacheComponents: true`（[next.config.mjs](apps/web/next.config.mjs)）下では、DBアクセスを含むServer Componentの先頭で `await connection()`（`next/server`）を呼んで動的レンダリングに倒し、呼び出し側で `<Suspense>` に包むこと。これを怠るとDB接続の無い環境（CIなど）での `next build` が失敗する。
- `app/lib/utils.ts` — `cn()`（`clsx` + `tailwind-merge`）などの共通ユーティリティ。
- `app/globals.css` — Tailwind CSS v4のエントリーポイントとCSS変数ベースのテーマ定義（`app/layout.tsx` からimport）。
- `app/test/setup.ts` — Vitestの `unit` プロジェクト向けグローバルセットアップ（Testing Libraryの `cleanup`）。
- `env.ts` — `@t3-oss/env-nextjs` + valibot によるサーバー/クライアント環境変数の定義・検証。
- パスエイリアス `@/*` は `app/*` を指す（[tsconfig.json](apps/web/tsconfig.json) で定義）。

### packages/schema の構造

- [Prisma](https://www.prisma.io/) v7（Driver Adapters必須）によるスキーマ定義とマイグレーション管理。better-authなどの認証ライブラリは導入していない。
- `prisma/schema.prisma` — モデル定義（generatorは `prisma-client`、出力先は `src/generated/prisma`）。
- `prisma.config.ts` — `DIRECT_URL`（マイグレーション用の直接接続文字列）を読み込む設定。`dotenv/config` を明示importして `.env` を読み込む。
- `src/client.ts` — `@prisma/adapter-pg` を使ったPrisma Clientのシングルトン（`DATABASE_URL` を使用）。
- 接続先は [Supabase](https://supabase.com/) CLI のローカルPostgres（`supabase start` で起動、既定で `127.0.0.1:54322`）。Supabase CLI側のマイグレーション適用は [supabase/config.toml](supabase/config.toml) の `[db.migrations] enabled = false` で無効化しており、マイグレーションは必ずPrisma（`pnpm --filter @repo/schema migrate`）経由で行う。
- `apps/web` は `@repo/schema` をworkspace依存として参照する（ビルド成果物を持たず `.ts` を直接公開するため、`apps/web/next.config.mjs` で `transpilePackages: ["@repo/schema"]` を設定している）。
- サンプルデータ投入: `pnpm --filter @repo/schema seed`（`prisma/seed.ts` を `tsx` で実行。冪等にするため先に `deleteMany()` してから投入する）。`prisma.config.ts` の `migrations.seed` にも同じコマンドを設定しているため `prisma migrate reset` からも実行される。

### UIコンポーネントの追加

[components.json](apps/web/components.json) の設定により、shadcn CLI（`shadcn` パッケージ）経由でコンポーネントを追加する運用。style は `base-nova`（Base UIベース）、baseColorは `neutral`、アイコンは `lucide-react`。CSS変数ベースのテーマを `app/globals.css` に定義。テーブルはshadcn/uiのDataTableパターンで `@tanstack/react-table`（v8系）を利用する（`app/ui/data-table.tsx` 参照）。

### ビルド構成

- `tsconfig.base.json` がルートで共通のTypeScript設定（`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` など厳格めの設定）を定義し、各ワークスペースの `tsconfig.json` がこれを `extends` する。
- Vitest設定（[vitest.config.ts](apps/web/vitest.config.ts)）は `test.projects` で `unit`（jsdom、`app/**/*.spec.{ts,tsx}`）と `storybook`（`@storybook/addon-vitest` + Playwright経由の実Chromiumで各Storyをテストとして実行）の2プロジェクトに分割している。Storybook自体は `@storybook/nextjs-vite`（Vite製ビルダー）で構成（[.storybook/main.ts](apps/web/.storybook/main.ts)）。
- Tailwind CSS v4は `@tailwindcss/postcss`（[postcss.config.mjs](apps/web/postcss.config.mjs)）経由で導入（別途のtailwind.config.jsは存在しない）。
- `next.config.mjs` で `reactCompiler: true`（React Compiler有効化。`babel-plugin-react-compiler` に依存）、`cacheComponents: true` を設定。

### Lint/Format

[oxlint](https://oxc.rs/) と [oxfmt](https://oxc.rs/) を使用（ESLint/Prettier/Biomeではない）。設定は [.oxlintrc.json](.oxlintrc.json)（`react`, `react-perf` プラグイン、`correctness`カテゴリをerror化）と [.oxfmtrc.json](.oxfmtrc.json)。
