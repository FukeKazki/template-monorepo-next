# Post を User に紐づける（作者リレーションの追加）

## Context

`Post` は現在どのユーザーにも属していない独立したモデルで、better-auth 導入で追加された
`User` / `Session` / `Account` とは完全に切り離されている
（[schema.prisma](packages/schema/prisma/schema.prisma)）。そのため「誰が書いた記事か」を
表現できず、将来の「自分の記事だけ表示」「投稿の作成・編集権限」といった機能に進めない。

このプランでは `Post` に **必須の作者リレーション**（`authorId` / `author`）を追加し、
DB スキーマから `/posts` の一覧表示まで縦の1本を通す。ゴールは記事一覧テーブルに
「作者」列が表示され、seed データがサンプルユーザーに紐づいている状態。

決定事項（ユーザー確認済み）:

- `authorId` は **必須**（`onDelete: Cascade`。ユーザー削除で記事も消える）
- スコープは **一覧に作者名を表示するところまで**（ダッシュボードの「自分の記事」は今回やらない）
- seed の作者は **`User` 行を直接作成**する（`Account` を作らないためログインはできない表示確認用ダミー）

## 変更内容

### 1. スキーマ — [packages/schema/prisma/schema.prisma](packages/schema/prisma/schema.prisma)

`Post` に作者を追加し、`User` に逆リレーションを生やす。

```prisma
model Post {
  id        String   @id @default(uuid())
  title     String
  content   String?
  published Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  authorId  String
  author    User     @relation(fields: [authorId], references: [id], onDelete: Cascade)

  @@index([authorId])
}

model User {
  // ...既存フィールドはそのまま
  sessions      Session[]
  accounts      Account[]
  posts         Post[]
}
```

> 注意: AGENTS.md にある better-auth の CLI 再生成コマンド
> （`pnpm dlx auth@latest generate --output packages/schema/prisma/schema.prisma`）は
> スキーマファイル全体を書き出すため、`Post` モデルと `User.posts` を落とす可能性がある。
> 今後 CLI を回した後は `git diff` で両者が残っているか必ず確認する。この注意書きは
> AGENTS.md の「better-auth の Prisma スキーマ更新」の項にも1行追記しておく。

### 2. seed — [packages/schema/prisma/seed.ts](packages/schema/prisma/seed.ts)

作者ユーザーを固定 ID で `upsert` してから、既存の `createMany` に `authorId` を渡す。
`User.id` は `@default` を持たないので ID を明示する必要がある。冪等性のため
`post.deleteMany()` は現状どおり先に実行する。

```ts
const SEED_USER_ID = "seed-user";

const author = await client.user.upsert({
  where: { id: SEED_USER_ID },
  update: {},
  // Account を作らないため、このユーザーではログインできない（表示確認用）
  create: { id: SEED_USER_ID, name: "サンプル太郎", email: "seed@example.com" },
});

await client.post.deleteMany();
await client.post.createMany({
  data: [
    { title: "...", content: "...", published: true, authorId: author.id },
    // 残り2件も同様に authorId を追加
  ],
});
```

### 3. 型のエクスポート — [packages/schema/src/index.ts](packages/schema/src/index.ts)

作者名を表示する側で `User` の型が必要になるため追加する。

```ts
export type { PostModel as Post, UserModel as User } from "./generated/prisma/models";
```

### 4. 取得関数 — [apps/web/app/features/post/list-posts.ts](apps/web/app/features/post/list-posts.ts)

作者を join して返す。表示に使うのは名前だけなので `select` で絞る。

```ts
return client.post.findMany({
  orderBy: { createdAt: "desc" },
  include: { author: { select: { id: true, name: true } } },
});
```

### 5. 表示 — [post-columns.tsx](apps/web/app/features/post/post-columns.tsx) / [post-table.tsx](apps/web/app/features/post/post-table.tsx)

`Post` そのままではなく作者を含んだ型を定義し、`post-columns.tsx` から export して
`post-table.tsx`・テスト・Story で共有する（現在 `Post` を import している箇所を置き換え）。

```ts
export type PostWithAuthor = Post & { author: Pick<User, "id" | "name"> };
export const postColumns: ColumnDef<PostWithAuthor>[] = [ ... ];
```

列は「タイトル / 本文 / 作者 / 公開状態 / 作成日」の順で、公開状態の前に1列挿入する:

```tsx
{
  accessorKey: "author.name",
  header: "作者",
}
```

`app/ui/data-table.tsx` はジェネリックなので変更不要。`/posts` ページ・`post-list.tsx` も
そのまま（`listPosts` の戻り値型が変わるだけで型は通る）。

### 6. テスト / Story — [post-table.spec.tsx](apps/web/app/features/post/post-table.spec.tsx) / [post-table.stories.tsx](apps/web/app/features/post/post-table.stories.tsx)

ダミーデータの型を `PostWithAuthor[]` に変え、各要素に `authorId` と
`author: { id, name }` を追加する。spec には「作者名が表示される」ケースを1件追加する。

## 実行手順

```bash
# 1. Supabase ローカルを起動（未起動なら）
supabase start

# 2. スキーマと seed.ts を編集した後、マイグレーション作成
pnpm --filter @repo/schema migrate --name add_post_author
#   → 既存 Post 行に authorId を埋められないため Prisma がリセット確認を出す。
#     承諾すると DB 再作成 → 全マイグレーション適用 → seed 自動実行
#     （prisma.config.ts の migrations.seed 設定による）まで一気に走る。

# 3. Prisma Client 再生成（migrate dev が走らせるが念のため）
pnpm --filter @repo/schema generate
```

## 検証

CI と同じ順で確認する（[ci.yml](.github/workflows/ci.yml)）:

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm --filter @repo/web run test:unit
pnpm build
```

加えて手元での動作確認:

- `pnpm dev` → http://localhost:3000/posts に「作者」列が出て、seed の3件すべてに
  「サンプル太郎」が表示される
- `pnpm --filter @repo/schema studio` で `Post.authorId` が全行埋まっていること、
  `user` テーブルに `seed-user` が居ることを確認
- `pnpm --filter @repo/web storybook` で `features/post/PostTable` の Default / Empty が
  崩れていないこと（Storybook の play テストは CI 対象外なのでローカル確認）
