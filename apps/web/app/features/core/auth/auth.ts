import { client } from "@repo/schema";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";

import { env } from "../../../../env";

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
  // nextCookies は必ず配列の最後に置く（Server Action で Set-Cookie を反映させるため）
  plugins: [nextCookies()],
});
