-- Post に必須の作者リレーションを追加する。
-- 既存の Post 行は作者を持たず authorId を埋められないため削除する
-- （投入済みのデータは seed のサンプルのみ。`pnpm --filter @repo/schema seed` で作り直せる）。
DELETE FROM "Post";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "authorId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Post_authorId_idx" ON "Post"("authorId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
