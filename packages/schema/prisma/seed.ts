import "dotenv/config";

import { client } from "../src/client";

const SEED_USER_ID = "seed-user";

async function main() {
  // Account を作らないため、このユーザーではログインできない（表示確認用のダミー）
  const author = await client.user.upsert({
    where: { id: SEED_USER_ID },
    update: {},
    create: {
      id: SEED_USER_ID,
      name: "サンプル太郎",
      email: "seed@example.com",
    },
  });

  await client.post.deleteMany();
  await client.post.createMany({
    data: [
      {
        title: "Prisma + Next.jsで縦の1本を通す",
        content: "packages/schemaのモデル定義からapp/featuresでの表示までの雛形サンプルです。",
        published: true,
        authorId: author.id,
      },
      {
        title: "Supabaseローカル環境のセットアップ",
        content:
          "supabase startでローカルPostgresを起動し、Prisma経由でマイグレーションを適用します。",
        published: true,
        authorId: author.id,
      },
      {
        title: "下書き中の記事",
        content: null,
        published: false,
        authorId: author.id,
      },
    ],
  });
}

main()
  .then(async () => {
    await client.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await client.$disconnect();
    process.exit(1);
  });
