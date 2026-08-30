# template-monorepo-next

pnpm workspaces によるモノレポの最小構成テンプレート。

## 構成

```
apps/
  web/            Next.js + React + TypeScript
packages/
  schema/         Prisma スキーマ（Supabase ローカルのPostgresに接続）
supabase/         Supabase CLI のローカル開発設定
```

- パッケージマネージャ: pnpm
- Lint / Format: [oxlint](https://oxc.rs/) / [oxfmt](https://oxc.rs/)

### apps/web

- [Next.js](https://nextjs.org/)（App Router、Turbopack） + [React](https://react.dev/) + TypeScript
- 環境変数: [@t3-oss/env-nextjs](https://env.t3.gg/) + [valibot](https://valibot.dev/) によるスキーマ検証
- テーブル: [TanStack Table](https://tanstack.com/table)（`shadcn/ui` のDataTableパターンで利用）
- スタイリング: [Tailwind CSS](https://tailwindcss.com/) v4
- UIコンポーネント: [shadcn/ui](https://ui.shadcn.com/)（[Base UI](https://base-ui.com/) ベース）
- テスト: [Vitest](https://vitest.dev/)（`unit` プロジェクトはjsdom、`storybook` プロジェクトは[Playwright](https://playwright.dev/)経由の実Chromiumで実行） + [Testing Library](https://testing-library.com/)
- コンポーネントカタログ: [Storybook](https://storybook.js.org/)（`@storybook/nextjs-vite`、a11y / vitest / docs アドオン導入済み）

### packages/schema (`@repo/schema`)

- [Prisma](https://www.prisma.io/)（v7、Driver Adapters必須）によるDBスキーマ・マイグレーション管理
- 接続先は [Supabase](https://supabase.com/) CLI のローカルPostgres（`supabase start` で起動、`127.0.0.1:54322`）
- マイグレーションはPrismaが管理するため、Supabase CLI側のマイグレーション適用は無効化している（[supabase/config.toml](supabase/config.toml) の `[db.migrations]`）
- `apps/web` から `@repo/schema` を参照してPrisma Clientを利用する

## ローカルでの動かし方

```bash
pnpm install
supabase start                 # ローカルSupabase（Postgres）を起動
cp packages/schema/.env.example packages/schema/.env
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

- `pnpm lint` — oxlintでlint
- `pnpm format` / `pnpm format:check` — oxfmtでフォーマット / チェック
- `pnpm typecheck` — 各ワークスペースの型チェック
- `pnpm build` — 各ワークスペースのビルド
- `pnpm test` — 各ワークスペースのテスト（Vitestの `unit` + `storybook` プロジェクトを実行。CIでは `unit` のみ実行）
- `pnpm --filter @repo/web storybook` — Storybookの起動
- `pnpm --filter @repo/schema migrate` — Prismaマイグレーションの作成・適用（要 `supabase start`）
- `pnpm --filter @repo/schema seed` — サンプルデータの投入
- `pnpm --filter @repo/schema studio` — Prisma Studioの起動
