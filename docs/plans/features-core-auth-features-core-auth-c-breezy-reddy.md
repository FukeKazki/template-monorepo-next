# 認証ファイルを `features/core/auth` に集約する

## Context

現状、認証関連のファイルは3か所に散らばっている。

- `app/features/auth/**` — Better Auth UI の shadcn 生成コンポーネント（34ファイル）
- `app/lib/auth.ts` / `app/lib/auth-client.ts` — サーバーの `betterAuth()` 設定とクライアント
- `app/lib/auth/two-factor-methods.ts` / `use-sign-in-continuation.ts` — 認証専用のロジック

`app/lib/` は本来アプリ横断のユーティリティ置き場（`utils.ts` / `query-client.ts`）であり、そこに認証固有のモジュールが混ざっている。認証は「業務機能」ではなく基盤機能なので、`app/features/core/auth/` という1つの境界にまとめ、その中で「UIコンポーネント（`components/`）」と「ロジック・設定（直下）」を分ける。

App Router のルーティングファイル（`page.tsx`）は feature の中に入れない方針を維持する。現状すでに `app/auth/[path]/page.tsx` / `app/settings/[path]/page.tsx` として features の外にあるので、これらは移動せず import 先だけ差し替える。あわせて、認証専用ではない `providers.tsx`（QueryClientProvider + Toaster を含むアプリ全体の Provider ツリー）を `app/providers.tsx` へ切り出す。

`app/features/post/` と `app/features/dashboard/` は今回動かさない。

## 変更後のディレクトリ構造

```
apps/web/app/
├── layout.tsx                        # import { Providers } from "./providers"
├── providers.tsx                     # ★新規（features/auth/providers.tsx を移設）
├── auth/[path]/page.tsx              # 据え置き・import先のみ変更
├── settings/[path]/page.tsx          # 据え置き・import先のみ変更
├── api/auth/[...all]/route.ts        # 据え置き・import先のみ変更
├── lib/
│   ├── utils.ts                      # 残る
│   └── query-client.ts               # 残る（app/lib/auth/ ディレクトリは消える）
└── features/
    ├── core/
    │   └── auth/
    │       ├── auth.ts                       # ← app/lib/auth.ts
    │       ├── auth-client.ts                # ← app/lib/auth-client.ts
    │       ├── two-factor-methods.ts         # ← app/lib/auth/two-factor-methods.ts
    │       ├── use-sign-in-continuation.ts   # ← app/lib/auth/use-sign-in-continuation.ts
    │       └── components/                   # ← app/features/auth/** （providers.tsx を除く全部）
    │           ├── auth.tsx / auth-provider.tsx / auth-redirect.tsx / auth-result.tsx
    │           ├── sign-in.tsx / sign-up.tsx / sign-out.tsx / forgot-password.tsx
    │           ├── reset-password.tsx / reset-link-sent.tsx / verify-email.tsx
    │           ├── additional-field.tsx / open-email-button.tsx / password-strength-meter.tsx
    │           ├── provider-button.tsx / provider-buttons.tsx / error-toaster.tsx
    │           ├── use-is-hydrated.ts
    │           ├── last-login-method/last-used-badge.tsx
    │           ├── user/user-avatar.tsx
    │           └── settings/…（settings.tsx, account/**, security/**）
    ├── dashboard/                    # 据え置き
    └── post/                         # 据え置き
```

## 手順

### 1. ファイル移動（`git mv` で履歴を保つ）

```bash
cd apps/web
mkdir -p app/features/core/auth
git mv app/features/auth app/features/core/auth/components
git mv app/features/core/auth/components/providers.tsx app/providers.tsx
git mv app/lib/auth.ts        app/features/core/auth/auth.ts
git mv app/lib/auth-client.ts app/features/core/auth/auth-client.ts
git mv app/lib/auth/two-factor-methods.ts       app/features/core/auth/two-factor-methods.ts
git mv app/lib/auth/use-sign-in-continuation.ts app/features/core/auth/use-sign-in-continuation.ts
rmdir app/lib/auth
```

`components/` 内部の相対 import（`./error-toaster`, `../../additional-field`, `./account/account-settings` など多数）は**階層関係が変わらないためすべてそのまま**動く。`use-sign-in-continuation.ts` の `./two-factor-methods` も同様。

### 2. import 書き換え（これだけ）

| ファイル                                                                                                   | 旧                                                    | 新                                                                                   |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [app/layout.tsx:6](apps/web/app/layout.tsx#L6)                                                             | `./features/auth/providers`                           | `./providers`                                                                        |
| [app/api/auth/[...all]/route.ts:3](apps/web/app/api/auth/[...all]/route.ts#L3)                             | `@/lib/auth`                                          | `@/features/core/auth/auth`                                                          |
| [app/features/dashboard/dashboard-content.tsx:5](apps/web/app/features/dashboard/dashboard-content.tsx#L5) | `@/lib/auth`                                          | `@/features/core/auth/auth`                                                          |
| [app/auth/[path]/page.tsx:5](apps/web/app/auth/[path]/page.tsx#L5)                                         | `@/features/auth/auth`                                | `@/features/core/auth/components/auth`                                               |
| [app/settings/[path]/page.tsx:4](apps/web/app/settings/[path]/page.tsx#L4)                                 | `@/features/auth/settings/settings`                   | `@/features/core/auth/components/settings/settings`                                  |
| `app/providers.tsx` (旧 providers.tsx:9-10)                                                                | `@/features/auth/auth-provider` / `@/lib/auth-client` | `@/features/core/auth/components/auth-provider` / `@/features/core/auth/auth-client` |
| `…/components/sign-in.tsx:27`                                                                              | `@/lib/auth/use-sign-in-continuation`                 | `@/features/core/auth/use-sign-in-continuation`                                      |
| `…/components/settings/security/fresh-session-prompt.tsx:10`                                               | `@/lib/auth/use-sign-in-continuation`                 | `@/features/core/auth/use-sign-in-continuation`                                      |
| `…/components/settings/account/change-avatar.tsx:8`                                                        | `@/features/auth/user/user-avatar`                    | `@/features/core/auth/components/user/user-avatar`                                   |

加えて **`app/features/core/auth/auth.ts`** の env 参照を階層に合わせて修正する（`env.ts` は `apps/web/` 直下で `@/*` = `app/*` の外にあるため相対パスのまま）:

```diff
-import { env } from "../../env";
+import { env } from "../../../../env";
```

### 3. `AGENTS.md` の「認証」節を更新

`AGENTS.md:55-65` はパスをすべて旧構成で書いているため実態と乖離する。以下を反映する。

- パス表記の一括更新: `app/lib/auth.ts` → `app/features/core/auth/auth.ts`、`app/lib/auth-client.ts` → `app/features/core/auth/auth-client.ts`、`app/features/auth/` → `app/features/core/auth/components/`、`app/lib/auth/*.ts` → `app/features/core/auth/*.ts`
- `AGENTS.md:65` の better-auth CLI コマンドの `--config apps/web/app/lib/auth.ts` → `--config apps/web/app/features/core/auth/auth.ts`
- **shadcn 再生成との差分**を明記する（下記）
- 「アーキテクチャ」節の feature ディレクトリ規約に `features/core/` の位置づけ（認証などアプリ基盤の機能。業務機能は `features/` 直下）を1行追記

#### shadcn 再生成についての注意（AGENTS.md に書く内容）

[components.json](apps/web/components.json) の `aliases` は **変更しない**（`components: "@/features"`, `lib: "@/lib"`）。レジストリ側のパスは `src/components/auth/*.tsx` / `src/lib/auth/*.ts` 固定で、alias をどう変えても `features/core/auth/components/` には着地させられないため、alias をいじっても得がなく `@/ui` や `@/lib/utils` の解決に副作用が出るだけ。

したがって `pnpm dlx shadcn@latest add @better-auth-ui/auth --cwd apps/web` を再実行すると **`app/features/auth/` と `app/lib/auth/` に新規生成される**。運用は「生成 → 差分を確認 → `app/features/core/auth/components/` と `app/features/core/auth/` に手で移し替え → `app/features/auth/` と `app/lib/auth/` を削除 → `pnpm format`」とする。この手順を AGENTS.md の生成コマンドの直後に書く。

## 検証

ルートから CI と同じ順で流す。

```bash
pnpm lint
pnpm format:check
pnpm typecheck        # 移動漏れ・import漏れはここで全部落ちる（最重要）
pnpm --filter @repo/web run test:unit
pnpm build            # cacheComponents 下で features/core/auth が解決できるか
```

さらに、`app/lib/auth` を指す参照が残っていないことを grep で確認する:

```bash
grep -rn "features/auth\|lib/auth" apps/web --include="*.ts" --include="*.tsx" --include="*.json"
# → ヒット0 が期待値
```

最後に dev サーバーで実際の導線を通す（`supabase start` 済みの前提）:

```bash
pnpm dev
```

1. `/auth/sign-up` でユーザー登録 → `/` にリダイレクトされる
2. `/auth/sign-in` でサインイン
3. `/dashboard` がセッションを読めている（未ログイン時は `/auth/sign-in` に飛ぶ）
4. `/settings/account` でメールアドレス・名前・アバターを変更できる
5. `/settings/security` でパスワード変更・セッション一覧の表示ができる
6. `/auth/sign-out` でサインアウトできる
7. トースト（`Toaster` / `ErrorToaster`）が表示される = `app/providers.tsx` の切り出しが効いている
