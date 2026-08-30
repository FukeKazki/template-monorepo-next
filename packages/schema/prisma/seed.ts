import "dotenv/config";

import { client } from "../src/client";

async function main() {
  await client.post.deleteMany();
  await client.post.createMany({
    data: [
      {
        title: "Prisma + Next.jsで縦の1本を通す",
        content: "packages/schemaのモデル定義からapp/featuresでの表示までの雛形サンプルです。",
        published: true,
      },
      {
        title: "Supabaseローカル環境のセットアップ",
        content:
          "supabase startでローカルPostgresを起動し、Prisma経由でマイグレーションを適用します。",
        published: true,
      },
      {
        title: "下書き中の記事",
        content: null,
        published: false,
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
