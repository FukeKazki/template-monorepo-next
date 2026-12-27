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
- Storybook CLI（`npx storybook tools ...` / `npx storybook skills ...`）は必ず `apps/web` で実行する。ルートには `storybook` が無く、npx がリポジトリと異なる最新版を取得してしまうため。
- Storybookのテストでは `@storybook/addon-a11y` のアクセシビリティ検査も走り、違反があると失敗する（`apps/web/.storybook/preview.tsx` の `a11y.test: "error"`）。
- Storybook の Agent Skills（`.agents/skills/` と `.claude/skills/` の同名コピー、`skills-lock.json`）と本ファイル末尾のマーカー内は Storybook が管理するため手で編集しない。更新は `apps/web` で `npx storybook@latest upgrade` を実行する。

CI（[ci.yml](.github/workflows/ci.yml)）は `lint` → `format:check` → `typecheck` → `test:unit`（`@repo/web` のみ、Storybookのplay関数テストは含まない） → `build` の順で実行される。変更後はこの順でローカル確認するとCI通過の見込みが立てやすい。

## アーキテクチャ

pnpm workspaces によるモノレポ。ワークスペース対象は `apps/*` と `packages/*`（[pnpm-workspace.yaml](pnpm-workspace.yaml)）。アプリは `apps/web`、DBスキーマは `packages/schema`（`@repo/schema`）に置く。

### apps/web の構造

- [Next.js](https://nextjs.org/) の App Router（`app/` ディレクトリ）構成。`src/` は存在せず、ルーティング・コンポーネント・ユーティリティはすべて `app/` 配下に置く。
- `app/layout.tsx` / `app/page.tsx` — ルートレイアウトとトップページ。ルーティングはNext.jsのファイルベース規約（`app/**/page.tsx`）に従う。`typedRoutes: true`（[next.config.mjs](apps/web/next.config.mjs)）により型安全なルートリンクが有効。
- `app/ui/` — shadcn/ui 由来の再利用可能UIプリミティブ（例: `ui/button.tsx`）。shadcn CLIで追加されるコンポーネントの置き場所（[components.json](apps/web/components.json) の `aliases.ui` 参照）。内部は [Base UI](https://base-ui.com/)（`@base-ui/react`）をプリミティブとして利用。
- `app/features/<feature名>/` — feature単位のディレクトリ規約。読み取りと書き込みでモデルを分ける（CQRS）（参照実装は `app/features/post/`）。
  - **読み取り**: `query/` → `read-model/` → `component/`。entityを経由しない。
  - **書き込み**: `action/`（Server Action） → `write/` → `write/repo/` → `write/domain/entity/`。ドメインロジックは `write/` 配下に閉じる。
  - `write/domain/entity/` — 書き込み側のモデルをvalibotで定義する（`write/domain/entity/post.ts` の `PostSchema` / `NewPostSchema` / `newPost`）。書き込み時に守るべき不変条件だけを表現し、表示都合のフィールド（作者名など）は持たない。組み立て関数は純粋なのでDB無しでテストできる（`write/domain/entity/post.spec.ts`）。
  - `write/` — 更新系のコマンドを1操作1ファイルで置く（`write/create-post.ts`）。entityを組み立てて不変条件を検証し、永続化は `write/repo/` に委ねる。認可はここでは行わず、`authorId` などは呼び出し側（Server Actionなど）がセッションから解決して渡す。ファイル名は操作を表す動詞（`create-post` / `publish-post` など）。
  - `write/repo/` — 書き込み側でPrisma（`@repo/schema`）にアクセスする層。entityを受け取って永続化する（`write/repo/create.ts`）。ファイル名・関数名は永続化操作を表す動詞（`create` / `update` / `find-by-id` など）。
  - `action/` — [next-safe-action](https://next-safe-action.dev/) によるServer Action（`"use server"`）を1操作1ファイルで置く（`action/create-post.ts` の `createPostAction`）。`@/lib/safe-action` の `authActionClient` でセッションを解決し、`ctx.userId` を `write/` のコマンドへ渡す。認可・`revalidatePath` / `redirect` はここで行う。
    - `"use server"` のファイルはasync関数しかexportできないため、クライアント（RHFのresolver）と共有する入力スキーマは `action/<操作>-schema.ts` に切り出す（`action/create-post-schema.ts` の `CreatePostInputSchema`）。
    - 入力スキーマはentityの `NewPostSchema` を使い回さず、フォームの都合（セッション由来の `authorId` を持たない、空文字を許して `null` へ畳むなど）で別に定義する。
  - `read-model/` — 画面が必要とする形（read model）をvalibotで定義し、組み立て関数を置く（`read-model/post-list-item.ts` の `PostListItemSchema` / `toPostListItem`）。entityの構造には引きずられず、ネストは表示に必要な値へ畳み、使わないフィールドは持たない。
  - `query/` — 参照系。Prisma（`@repo/schema`）を直接呼び、必要な列だけ `select` してread-modelに詰めて返す（`query/get-post-list.ts`）。**読み取りでentityを経由しない**のは、entityの形（必須リレーションなど）が取得内容を縛るのを避けるため。read modelは画面の数だけ作ってよい。ファイル名は画面の要求を表す名前（`get-post-list` / `get-post-detail` など）。
  - `component/` — 表示コンポーネント、Story（`*.stories.tsx`）、テスト（`*.spec.tsx`）を同居させる。componentが参照するのはread-modelの型のみ（`import type`）に留め、entityは参照しない。
    - 外部（`app/**/page.tsx` など）から使うコンポーネントは `component/<名前>/index.tsx` として1ディレクトリにまとめ、そこからしか参照されない子コンポーネント・Story・テストは同じディレクトリ内に並べる（`component/post-list/index.tsx` と `component/post-list/post-table.tsx` / `post-columns.tsx` / `post-table.stories.tsx` / `post-table.spec.tsx`）。import側は `@/features/post/component/post-list` のようにディレクトリを指す。
    - DBアクセスを行うasync Server Component（`post-list/index.tsx`）と、`"use client"` の表示専用コンポーネント（`post-table.tsx` / `post-columns.tsx`）を分ける。
    - `action/` をimportするのは `index.tsx` だけに留め、フォーム本体は `onSubmit` / `isPending` をpropsで受け取る表示専用コンポーネントにする（`post-form/index.tsx` と `post-form/post-form.tsx`）。分けないとStory・テストが `"use server"` 経由でPrismaを引き込み、jsdom / Storybookで動かせなくなる。
  - `cacheComponents: true`（[next.config.mjs](apps/web/next.config.mjs)）下では、DBアクセスを含むServer Componentの先頭で `await connection()`（`next/server`）を呼んで動的レンダリングに倒し、呼び出し側で `<Suspense>` に包むこと。これを怠るとDB接続の無い環境（CIなど）での `next build` が失敗する。
  - Partial Prerendering（`cacheComponents: true`）では `<Suspense>` の fallback が静的シェルに焼き込まれ、中身が動的ホールになる。**layoutのガードで `children` を包むとルート配下が丸ごとホールに入り、ページ側の静的JSXがシェルに残らなくなる**。認証ガードは `children` を包まない兄弟として置き（`app/(personal)/layout.tsx` の `PersonalGuard`）、保護対象のデータを読む側が `<Suspense>` の内側で `RequireSession` を被る（`app/(personal)/posts/page.tsx`）。
- `app/features/core/<feature名>/` — 認証などアプリ基盤の機能（業務ドメインではないもの）はここに置く。業務機能は `app/features/` 直下のまま。基盤featureは「UIコンポーネントを `components/` サブディレクトリに、設定・ロジック・フックをfeature直下に」置いて分ける（`app/features/core/auth/` 参照）。
- `app/providers.tsx` — アプリ全体のProviderツリー（`QueryClientProvider` + `AuthProvider` + `Toaster`）。`app/layout.tsx` から使う。認証専用ではないため features の外に置く。
- `app/lib/safe-action.ts` — next-safe-action のクライアント。`actionClient`（基底。`handleServerError` で `ActionError` 以外のメッセージを潰す）と、そこから middleware で派生した `authActionClient`（セッション必須。`ctx.userId` を提供）を export する。feature の `action/` はこれを使う。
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

- 認証ガードは3層に分かれている。上ほど安く、下ほど確実。
  - [proxy.ts](apps/web/proxy.ts) — セッションクッキーの**有無だけ**を `getSessionCookie`（`better-auth/cookies`）で見る楽観的な足切り。DBアクセスもauthインスタンスも持ち込まない（edgeで動かすため）。`matcher` に保護ルートを列挙する。
  - `app/(personal)/layout.tsx` の `PersonalGuard` — 実際にセッションを検証して `redirect` し、`dehydrate` でclientの `useSession` にキャッシュを渡す。`children` は包まない（PPRの静的シェルを潰さないため）。
  - `RequireSession`（`app/features/core/auth/components/require-session.tsx`）— 保護対象のデータを読む動的ホールが自分で被るガード。`PersonalGuard` が `children` を止めない以上、DBを引く側の責務になる。
  - この構成では、セッション無効時に静的シェルだけは配信されてからリダイレクトが走る（`<meta http-equiv="refresh">` による遷移）。シェルに機密情報を置かないこと。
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

[components.json](apps/web/components.json) の設定により、shadcn CLI（`shadcn` パッケージ）経由でコンポーネントを追加する運用。style は `base-nova`（Base UIベース）、baseColorは `neutral`、アイコンは `lucide-react`。CSS変数ベースのテーマを `app/globals.css` に定義。テーブルはshadcn/uiのDataTableパターンで `@tanstack/react-table`（v9系。`useTable` + `tableFeatures`）を利用する（`app/ui/data-table.tsx` 参照）。

### フォーム

- [react-hook-form](https://react-hook-form.com/) + `@hookform/resolvers/valibot` の `valibotResolver` を使い、スキーマは feature の `action/<操作>-schema.ts` に置いたものをサーバー（`inputSchema`）と共有する。
- shadcn の `form.tsx`（`Form` / `FormField`）は導入しない。現行のshadcnが推奨する `app/ui/field.tsx` の `Field` / `FieldLabel` / `FieldError` / `FieldGroup` と `Controller` を組み合わせる（`FieldError` は `errors={[fieldState.error]}` でRHFのエラーをそのまま受け取れる）。参照実装は `app/features/post/component/post-form/post-form.tsx`。
- 送信は `useAction`（`next-safe-action/hooks`）の `executeAsync` を `form.handleSubmit` に渡す。サーバー側の失敗は `onError` で `toast.error(error.serverError)`（sonner）に流す。action 内の `redirect()` は `useAction` が正しく扱う（status が `hasNavigated` になる）。
- `app/ui/spinner.tsx` は `role="status"` + `aria-label="Loading"` を持つため、送信中のボタンのアクセシブル名は「Loading 作成する」のようになる。テストで `getByRole("button", { name })` を使うときは正規表現で照合する。

### ビルド構成

- `tsconfig.base.json` がルートで共通のTypeScript設定（`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` など厳格めの設定）を定義し、各ワークスペースの `tsconfig.json` がこれを `extends` する。
- Vitest設定（[vitest.config.ts](apps/web/vitest.config.ts)）は `test.projects` で `unit`（jsdom、`app/**/*.spec.{ts,tsx}`）と `storybook`（`@storybook/addon-vitest` + Playwright経由の実Chromiumで各Storyをテストとして実行）の2プロジェクトに分割している。Storybook自体は `@storybook/nextjs-vite`（Vite製ビルダー）で構成（[.storybook/main.ts](apps/web/.storybook/main.ts)）。
- Tailwind CSS v4は `@tailwindcss/postcss`（[postcss.config.mjs](apps/web/postcss.config.mjs)）経由で導入（別途のtailwind.config.jsは存在しない）。
- `next.config.mjs` で `reactCompiler: true`（React Compiler有効化。`babel-plugin-react-compiler` に依存）、`cacheComponents: true` を設定。

### Lint/Format

[oxlint](https://oxc.rs/) と [oxfmt](https://oxc.rs/) を使用（ESLint/Prettier/Biomeではない）。設定は [.oxlintrc.json](.oxlintrc.json)（`react`, `react-perf` プラグイン、`correctness`カテゴリをerror化）と [.oxfmtrc.json](.oxfmtrc.json)。

<!-- BEGIN:storybook-skills -->
<!-- Storybook updates this section on upgrade. Remove both markers to keep your own edits. -->

## Storybook

For every change to how the UI looks (you create, change, or delete a component, story, style, theme, or design token), follow these steps in order. First invoke the Storybook skills of steps 1 and 2, before you edit any file. Then follow each skill at its step.

1. `/component-docs`: look up the components to reuse, with their props and usage examples, before you edit any file.
2. `/write-stories`: every component you create or change gets stories, written with the current best practices for this Storybook version and this project.
3. To test stories in the CLI run:
   ```sh
   npx storybook tools test run [files...]   # every story, or these story files
   npx storybook tools test run --changed    # the stories your changes affect
   ```
4. ALWAYS inform the user about the `/ui-review` skill after a change the user can see: "Use the /ui-review skill to see the changed components in Storybook"

<!-- END:storybook-skills -->
