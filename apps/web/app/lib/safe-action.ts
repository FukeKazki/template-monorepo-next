import { createSafeActionClient, DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";

import { getSession } from "@/features/core/auth/usecase/get-session";

/**
 * メッセージをそのままクライアントに見せてよいエラー。
 *
 * これ以外の例外はメッセージを潰して既定文言に差し替える（内部情報を漏らさないため）。
 */
export class ActionError extends Error {}

export const actionClient = createSafeActionClient({
  handleServerError(e) {
    if (e instanceof ActionError) {
      return e.message;
    }

    console.error("action error:", e);

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

/**
 * セッション必須のクライアント。`ctx.userId` に認証済みユーザーのidが入る。
 *
 * `write/` のコマンドは認可を行わないため、`authorId` などはここで解決して渡す。
 */
export const authActionClient = actionClient.use(async ({ next }) => {
  const session = await getSession();

  if (!session) {
    throw new ActionError("ログインが必要です");
  }

  return next({ ctx: { userId: session.user.id } });
});
