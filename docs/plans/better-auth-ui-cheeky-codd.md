# Better Auth UI によるアカウント設定ページの追加

## Context

このリポジトリでは既に better-auth（サーバ）+ Better Auth UI（`base-nova` レジストリのコピー生成）で
サインイン / サインアップ / パスワードリセットまでが動いている。一方で **アカウント設定画面が未実装**で、
以下の問題がある。

- ログイン後のユーザーが、表示名・アバター・メールアドレス・パスワードを変更する手段が無い。
- アクティブセッションの一覧・失効ができない。
- `@better-auth-ui/core` のデフォルト `basePaths.settings = "/settings"` /
  `viewPaths.settings = { account: "account", security: "security" }` は既に有効なのに、
  対応するページが無いため **既存のリンクが 404 になっている**
  （[auth-result.tsx](apps/web/app/features/auth/auth-result.tsx) の `accountSettings` アクションが
  `/settings/security` へ遷移する）。

ゴール: Better Auth UI の `settings` レジストリを既存の auth と同じ流儀でコピー生成し、
`/settings/account`（プロフィール・アバター・メール変更）と `/settings/security`（パスワード変更・
アクティブセッション）をタブ構成で提供する。リンク切れも同時に解消する。

## 方針

- ルートは**ライブラリ既定の `/settings/[path]` をそのまま使う**（`basePaths` / `viewPaths` は上書きしない）。
  既存の [app/auth/[path]/page.tsx](apps/web/app/auth/[path]/page.tsx) と対称な構成になる。
- UI コンポーネントは手書きせず **shadcn CLI で `@better-auth-ui/settings` を生成**する
  （[AGENTS.md](AGENTS.md) に記載の運用に従う。`base-nova` スタイル指定は `components.json` の
  `registries` で既に固定済み）。

## 手順

### 1. shadcn CLI で settings コンポーネント一式を生成

リポジトリルートから実行:

```bash
pnpm dlx shadcn@latest add @better-auth-ui/settings --cwd apps/web
```

`components.json` の `aliases.components = "@/features"` により、以下に生成される:

- `apps/web/app/features/auth/settings/settings.tsx` — `path` / `view` から
  タブ（Account / Security）を解決するルータ。内部で `useAuthenticate()` を呼ぶため、
  未ログイン時は自動でサインインへリダイレクトされる（ページ側のガードは不要）。
- `apps/web/app/features/auth/settings/account/` — `account-settings.tsx` /
  `user-profile.tsx` / `change-avatar.tsx` / `change-email.tsx`
- `apps/web/app/features/auth/settings/security/` — `security-settings.tsx` /
  `change-password.tsx` / `active-sessions.tsx` / `active-session.tsx` /
  `session-actions.tsx` / `linked-accounts.tsx` / `linked-account.tsx` /
  `fresh-session-prompt.tsx`
- `apps/web/app/features/auth/user/user-avatar.tsx`（新規）

**既存ファイルへの上書き確認プロンプトが出る**（`additional-field.tsx`、`open-email-button.tsx`、
`password-strength-meter.tsx`、`app/lib/auth/two-factor-methods.ts`、
`app/lib/auth/use-sign-in-continuation.ts` は auth レジストリと共通）。これらは手編集していないため
上書きで問題ないが、実行後に `git diff` で意図しない差分が入っていないか確認する。

同時に shadcn 既定レジストリから未導入の UI プリミティブが `apps/web/app/ui/` に追加される:
**`avatar` / `dialog` / `dropdown-menu` / `item` / `skeleton` / `tabs`**
（`alert-dialog` `badge` `button` `calendar` `card` `checkbox` `combobox` `field` `input`
`input-group` `popover` `select` `slider` `sonner` `spinner` `switch` `textarea` `tooltip` は導入済み）。

npm 依存として `bowser`（セッションの UA パース）、`date-fns`、`class-variance-authority` が追加される。

### 2. ページを追加: `apps/web/app/settings/[path]/page.tsx`

既存の [app/auth/[path]/page.tsx](apps/web/app/auth/[path]/page.tsx) と同じ形にする
（`viewPaths.settings` に列挙された path のみ許可し、それ以外は `notFound()`）。

```tsx
import { viewPaths } from "@better-auth-ui/core";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Settings } from "@/features/auth/settings/settings";

const validSettingsPaths = new Set<string>(Object.values(viewPaths.settings));

async function SettingsContent({ params }: { params: Promise<{ path: string }> }) {
  const { path } = await params;
  if (!validSettingsPaths.has(path)) notFound();
  return <Settings path={path} />;
}

export default function SettingsPage({ params }: { params: Promise<{ path: string }> }) {
  return (
    <div className="mx-auto w-full max-w-2xl p-4 md:p-6">
      <Suspense fallback={<p>読み込み中...</p>}>
        <SettingsContent params={params} />
      </Suspense>
    </div>
  );
}
```

### 3. better-auth サーバ設定でメール変更を有効化

[apps/web/app/lib/auth.ts](apps/web/app/lib/auth.ts) に `user.changeEmail` を追加する。
これが無いと `/settings/account` のメール変更カードは表示されるのに API が
`400 CHANGE_EMAIL_DISABLED` を返す。

```ts
export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(client, { provider: "postgresql" }),
  emailAndPassword: { enabled: true },
  user: {
    changeEmail: {
      enabled: true,
      // メール送信基盤が未導入のため、未認証メールのユーザーは検証なしで即時変更する。
      // メール送信を導入したら sendChangeEmailConfirmation に切り替える。
      updateEmailWithoutVerification: true,
    },
  },
  plugins: [nextCookies()],
});
```

- 本プロジェクトは `emailVerification` 未設定で、サインアップ直後の `emailVerified` は `false`。
  そのため上記 2 フラグの組み合わせで検証メールなしに変更が反映される
  （better-auth 1.7.2 の `api/routes/update-user.mjs` の `canUpdateWithoutVerification` 分岐）。
- **Prisma スキーマの変更は不要**。`User.image` / `Session.userAgent` / `Session.ipAddress` は
  既に [packages/schema/prisma/schema.prisma](packages/schema/prisma/schema.prisma) に存在する。

### 4. ダッシュボードから設定ページへの導線を追加

[apps/web/app/features/dashboard/dashboard-content.tsx](apps/web/app/features/dashboard/dashboard-content.tsx)
の「ログアウト」ボタンの隣に設定へのリンクを追加する。既存の Base UI の `render` prop パターンを踏襲:

```tsx
<Button
  variant="outline"
  nativeButton={false}
  render={<Link href="/settings/account">アカウント設定</Link>}
/>
```

### 5. AGENTS.md の更新

[AGENTS.md](AGENTS.md)（`CLAUDE.md` はそのシンボリックリンク）の「認証」セクションに、
`app/features/auth/settings/` も shadcn CLI 生成物である旨と生成コマンド
（`pnpm dlx shadcn@latest add @better-auth-ui/settings --cwd apps/web`）、
および `user.changeEmail` を有効化している理由を追記する。

## 補足（今回スコープ外）

- `LinkedAccounts` は `socialProviders` が未設定のため描画されない（OAuth 導入時に自動で有効になる）。
- アカウント削除カードは better-auth UI の `deleteUser` プラグイン側の機能で、`settings` レジストリには含まれない。
- アバターは `avatar.upload` 未指定のため、256px PNG にリサイズした **base64 data URL が `User.image` に保存**される。
  外部ストレージに載せたい場合は `AuthProvider` に `avatar={{ upload, delete }}` を渡す
  （[apps/web/app/features/auth/providers.tsx](apps/web/app/features/auth/providers.tsx)）。

## 検証

```bash
supabase start                         # ローカル Postgres（未起動なら）
pnpm dev                               # apps/web
```

ブラウザで確認（Playwright MCP でも可）:

1. `/auth/sign-up` でユーザー作成 → `/dashboard` に「アカウント設定」リンクが出ること。
2. `/settings/account`
   - Account / Security のタブが表示される。
   - 表示名を変更して保存 → トースト成功、リロード後も保持。
   - 画像を選択してアバター変更 → ヘッダのアバターに反映。
   - メールアドレスを変更 → トースト成功（`user` テーブルの `email` が更新されている。
     `supabase` の Postgres で `select email from "user";` で確認）。
3. `/settings/security`
   - パスワード変更が成功する。変更後に新パスワードで再ログインできる。
   - 「アクティブセッション」に現在のセッションが表示され、別ブラウザのセッションを失効できる。
4. `/settings/unknown` が 404 になる。
5. 未ログイン状態で `/settings/account` にアクセス → `/auth/sign-in` にリダイレクトされる。

CI 相当のチェック（この順で通す）:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit
pnpm build
```

`pnpm build` は DB 接続なしで通る必要がある。今回追加するページはすべてクライアント側でセッションを
取得する（`useAuthenticate` / `useSession`）ため、`app/features/post/post-list.tsx` のような
`await connection()` は不要。
