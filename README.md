# template-monorepo-next

pnpm workspaces によるモノレポの最小構成テンプレート。

## 構成

```
apps/
  web/    Next.js + React + TypeScript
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

## ローカルでの動かし方

```bash
pnpm install
pnpm dev
```

- `pnpm lint` — oxlintでlint
- `pnpm format` / `pnpm format:check` — oxfmtでフォーマット / チェック
- `pnpm typecheck` — 各ワークスペースの型チェック
- `pnpm build` — 各ワークスペースのビルド
- `pnpm test` — 各ワークスペースのテスト（Vitestの `unit` + `storybook` プロジェクトを実行。CIでは `unit` のみ実行）
- `pnpm --filter @repo/web storybook` — Storybookの起動
