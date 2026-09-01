# 記事作成フォームの実装（next-safe-action + react-hook-form）

## Context

`apps/web/app/features/post/` の書き込み経路（`write/create-post.ts` → `write/repo/create.ts` → `write/domain/entity/post.ts`）は CQRS リアーキで既に整備済みだが、**まだどこからも呼ばれていない**。`createPost` の参照はゼロで、UI から記事を作る手段がない。

このリポジトリには Server Action がまだ1つも存在しない（`"use server"` の grep ヒット0件）。書き込み系 UI は better-auth の設定画面が `authClient` + TanStack Query mutation で行っているだけ。

今回、`createPost` を呼ぶ入口として next-safe-action による Server Action を導入し、`/posts/new` に react-hook-form ベースの作成フォームを作る。これがこのリポジトリにおける「フォーム → Server Action → write コマンド」のリファレンス実装になる。

決定事項（ユーザー確認済み）:

- Server Action と共有スキーマは `features/post/action/` を新設して置く
- next-safe-action は base `actionClient` + セッション必須の `authActionClient` の2段構成
- フォーム項目は `title` / `content` のみ（`published` は entity 既定の `false` = 下書き。公開は将来 `publish-post` コマンドで行う）
- 成功時は `revalidatePath("/posts")` → `redirect("/posts")`

## 前提の確認結果

- `apps/web/app/ui/form.tsx` は**存在しない**。shadcn の現行推奨は `Field` + `Controller` で、`app/ui/field.tsx` は既に導入済み（`FieldError` が `errors?: Array<{ message?: string }>` を受ける = RHF の `fieldState.error` をそのまま渡せる）。**`shadcn add form` を実行する必要はない。**
- 既存の auth 設定画面（[change-email.tsx](apps/web/app/features/core/auth/components/settings/account/change-email.tsx)）が既に `Field` / `FieldLabel` / `FieldError` / `Input` / `Spinner` / `toast`（sonner）で組まれている。このハウススタイルに合わせる。
- `valibot ^1.4.1` がバリデーションの正（`zod` も dependencies にあるがアプリコードでは未使用）。next-safe-action v8 は Standard Schema 対応なので valibot スキーマをそのまま `.inputSchema()` に渡せる。
- セッションのサーバー取得は [get-session.ts](apps/web/app/features/core/auth/usecase/get-session.ts) の `getSession()` を再利用する（`auth.api.getSession` の直接呼び出しは既存コードに無い）。`nextCookies()` プラグインは [auth.ts](apps/web/app/features/core/auth/auth.ts) に導入済みで Server Action 対応済み。
- `(personal)/layout.tsx` が未ログインを `/auth/sign-in` にリダイレクトするので、`/posts/new` を `(personal)` 配下に置けばページ側のガードは不要。

## 実装

### 1. 依存追加

```bash
pnpm --filter @repo/web add next-safe-action react-hook-form @hookform/resolvers
```

- `next-safe-action` ^8.6.1（peer: next >=14 / react >=18 → Next 16.2.9 + React 19.2.7 で OK）
- `@hookform/resolvers` ^5.9.1（`./valibot` export あり、valibot v1 対応）

### 2. `apps/web/app/lib/safe-action.ts`（新規）

```ts
import { createSafeActionClient, DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";

import { getSession } from "@/features/core/auth/usecase/get-session";

/** handleServerError でメッセージをそのままクライアントに返してよいエラー。 */
export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleServerError(e) {
    if (e instanceof ActionError) return e.message;
    console.error("action error:", e);
    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

/** セッション必須のクライアント。`ctx.userId` に認証済みユーザーのidが入る。 */
export const authActionClient = actionClient.use(async ({ next }) => {
  const session = await getSession();
  if (!session) throw new ActionError("ログインが必要です");
  return next({ ctx: { userId: session.user.id } });
});
```

`getSession()` は `getServerQueryClient()`（`react` の `cache()` でリクエストスコープ）に載るので、Server Action 内から呼んでも安全。

### 3. `apps/web/app/features/post/action/create-post-schema.ts`（新規）

`"use server"` ファイルは async 関数しか export できないため、クライアント（resolver）とサーバー（`inputSchema`）で共有するスキーマは必ず別ファイルに置く。

```ts
import * as v from "valibot";

/** 作成フォームの入力。entityの `NewPostSchema` とは別物（authorIdはセッション由来、contentは空文字を許す）。 */
export const CreatePostInputSchema = v.object({
  title: v.pipe(v.string(), v.trim(), v.nonEmpty("タイトルを入力してください")),
  content: v.pipe(v.string(), v.trim()),
});

export type CreatePostInput = v.InferOutput<typeof CreatePostInputSchema>;
```

- `write/domain/entity/post.ts` の `NewPostSchema` を直接フォームに使わないのは、`authorId`（セッション由来で UI に出さない）を含み、`content` が `v.nullable(v.string())` で空文字を許さないため。空文字 → `null` の変換は action 側で行う。

### 4. `apps/web/app/features/post/action/create-post.ts`（新規）

```ts
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { authActionClient } from "@/lib/safe-action";

import { createPost } from "../write/create-post";
import { CreatePostInputSchema } from "./create-post-schema";

export const createPostAction = authActionClient
  .inputSchema(CreatePostInputSchema)
  .action(async ({ parsedInput, ctx }) => {
    await createPost({
      title: parsedInput.title,
      content: parsedInput.content === "" ? null : parsedInput.content,
      authorId: ctx.userId,
    });

    revalidatePath("/posts");
    redirect("/posts");
  });
```

- [write/create-post.ts](apps/web/app/features/post/write/create-post.ts) の docstring どおり、`authorId` は呼び出し側（この action）がセッションから解決して渡す。`write/` 側は一切変更しない。
- `redirect()` は next-safe-action が正しく扱う（クライアント側では status が `hasNavigated` になる）。

### 5. `apps/web/app/features/post/component/post-form/`（新規）

`post-list/` と同じ「外部から使うのは `index.tsx`、表示専用の子は同ディレクトリ」構成にする。**action を import する層と、フォーム本体（表示・バリデーション）を分ける**のが要点 — 分けないと Story / spec が `"use server"` 経由で Prisma を引き込んでしまい、jsdom / Storybook で動かせない。

#### `post-form/post-form.tsx` — `"use client"` 表示専用

- props: `{ onSubmit: (values: CreatePostInput) => Promise<void>; isPending?: boolean }`
- `useForm<CreatePostInput>({ resolver: valibotResolver(CreatePostInputSchema), defaultValues: { title: "", content: "" } })`
- `<form onSubmit={form.handleSubmit(onSubmit)}>` の中を `FieldGroup` で包み、各項目を `Controller` で:

```tsx
<Controller
  name="title"
  control={form.control}
  render={({ field, fieldState }) => (
    <Field data-invalid={fieldState.invalid}>
      <FieldLabel htmlFor="title">タイトル</FieldLabel>
      <Input {...field} id="title" disabled={isPending} aria-invalid={fieldState.invalid} />
      <FieldError errors={[fieldState.error]} />
    </Field>
  )}
/>
```

- `content` は同じ形で `<Textarea>`（`@/ui/textarea`）+ `FieldDescription` に「任意」と添える
- 送信ボタンは change-email.tsx と同じ `<Button type="submit" disabled={isPending}>{isPending && <Spinner />}作成する</Button>`
- import 元: `@/ui/field`, `@/ui/input`, `@/ui/textarea`, `@/ui/button`, `@/ui/spinner`

#### `post-form/index.tsx` — `"use client"`、action との配線のみ

```tsx
"use client";

import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";

import { createPostAction } from "../../action/create-post";
import { PostForm as PostFormFields } from "./post-form";

export function PostForm() {
  const { executeAsync, isPending } = useAction(createPostAction, {
    onError: ({ error }) => toast.error(error.serverError ?? "記事の作成に失敗しました"),
  });

  return (
    <PostFormFields
      onSubmit={async (values) => void (await executeAsync(values))}
      isPending={isPending}
    />
  );
}
```

（`post-form.tsx` 側の export 名は `PostFormFields` にして `index.tsx` の `PostForm` と衝突させないほうが読みやすい。命名はどちらでもよいが1ディレクトリ内で一意にすること。）

#### `post-form/post-form.stories.tsx` / `post-form/post-form.spec.tsx`

既存の [post-table.stories.tsx](apps/web/app/features/post/component/post-list/post-table.stories.tsx) / [post-table.spec.tsx](apps/web/app/features/post/component/post-list/post-table.spec.tsx) に倣う（`satisfies Meta<typeof X>` + `StoryObj<typeof meta>`、title は `features/post/PostForm`）。

- Story: `Default`（`onSubmit: async () => {}`）と `Pending`（`isPending: true`）
- spec（jsdom / unit）:
  - ラベル「タイトル」「本文」と送信ボタンが描画される
  - タイトル空で submit → `onSubmit` が呼ばれず「タイトルを入力してください」が出る（RHF のバリデーションは非同期なので `findByText` を使う）
  - タイトル入力 → submit → `onSubmit` が `{ title, content }` で呼ばれる
- 注意: `app/test/setup.ts` には `@testing-library/jest-dom` が無いので `toBeTruthy()` 系で書く。`@testing-library/user-event` も未導入なので `fireEvent`（`@testing-library/react` に含まれる）で入力・送信する。

### 6. `apps/web/app/(personal)/posts/new/page.tsx`（新規）

```tsx
import { PostForm } from "@/features/post/component/post-form";

export default function NewPostPage() {
  return (
    <div className="flex flex-col gap-4 p-8">
      <h1 className="text-2xl font-bold">記事を作成</h1>
      <PostForm />
    </div>
  );
}
```

DB アクセスが無いので `connection()` / `<Suspense>` は不要（`(personal)/layout.tsx` が既に Suspense + セッションガードを持つ）。

### 7. `apps/web/app/(personal)/posts/page.tsx` に導線を追加

`<h1>` の隣に dashboard-content.tsx と同じ形で:

```tsx
<Button nativeButton={false} render={<Link href="/posts/new">記事を作成</Link>} />
```

`typedRoutes: true` なので新ルートは型で検証される。

### 8. `AGENTS.md` を更新

`CLAUDE.md` は `AGENTS.md` へのシンボリックリンクなので **AGENTS.md だけを編集する**。feature ディレクトリ規約（現行36-47行目あたり）に以下を追記:

- `action/` — Server Action（`"use server"`）を1操作1ファイルで置く層。`app/lib/safe-action.ts` の `authActionClient` でセッションを解決し、`ctx.userId` を `write/` のコマンドに渡す。フォームと共有する入力スキーマは `"use server"` ファイルから export できないため `action/<操作>-schema.ts` に分ける。
- `component/` の説明に「action を import するのは `index.tsx` だけに留め、フォーム本体は props で `onSubmit` を受け取る表示専用コンポーネントにする（Story / spec を Prisma 抜きで動かすため）」を追記。
- 「### フォーム」節を新設し、`react-hook-form` + `@hookform/resolvers/valibot` + `app/ui/field.tsx` の `Field` / `FieldError` を使う（shadcn の `form.tsx` は入れない）ことを明記。

## 検証

```bash
pnpm install
pnpm lint                                  # oxlint
pnpm format                                # oxfmt（新規ファイルを整形）
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit      # CI相当
pnpm --filter @repo/web run test           # storybook プロジェクト含む
pnpm build                                 # cacheComponents 下でビルドが通るか
```

手動確認（DB が要る）:

```bash
supabase start
pnpm --filter @repo/schema seed
pnpm dev
```

1. `/auth/sign-in` でログイン
2. `/posts` → 「記事を作成」ボタン → `/posts/new`
3. タイトル空のまま送信 → クライアント側でエラーメッセージが出て送信されない
4. タイトルを入れて送信 → `/posts` にリダイレクトし、一覧の先頭に下書き（「下書き」バッジ・作者名が自分）として現れる
5. 本文を空にして作成した記事は一覧の本文列が `-` になる（`content` が `null` で保存されている）
6. ログアウト状態で `/posts/new` に直接アクセス → `(personal)/layout.tsx` により `/auth/sign-in` にリダイレクト

## 変更ファイル一覧

新規:

- `apps/web/app/lib/safe-action.ts`
- `apps/web/app/features/post/action/create-post-schema.ts`
- `apps/web/app/features/post/action/create-post.ts`
- `apps/web/app/features/post/component/post-form/index.tsx`
- `apps/web/app/features/post/component/post-form/post-form.tsx`
- `apps/web/app/features/post/component/post-form/post-form.stories.tsx`
- `apps/web/app/features/post/component/post-form/post-form.spec.tsx`
- `apps/web/app/(personal)/posts/new/page.tsx`

変更:

- `apps/web/package.json`（依存3つ追加）
- `apps/web/app/(personal)/posts/page.tsx`（作成ページへの導線）
- `AGENTS.md`（`action/` 層とフォーム規約）

変更しない: `features/post/write/**`、`features/post/query/**`、`features/post/read-model/**`、`packages/schema/**`
